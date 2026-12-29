import { Router, type Request, type Response } from 'express';
import { z } from 'zod';
import {
  ACCOMMODATIONS,
  DATA_UPDATED_TIMESTAMP,
  DESTINATIONS,
  LOCAL_SPOTS,
  TRANSPORT_OPTIONS,
  TREK_PACKAGES,
} from '../src/data/seedData';
import { TRAVEL_HUBS } from '../src/data/travelHubs';
import { calculateBudget, calculateTripDurationDays } from '../src/utils/budget';
import {
  generateAssistantText,
  generateStructuredJson,
  isGeminiConfigured,
} from './gemini';

export const apiRouter = Router();

const BudgetAmountsSchema = z.object({
  outboundTransport: z.number().nonnegative(),
  returnTransport: z.number().nonnegative(),
  localTransport: z.number().nonnegative(),
  accommodation: z.number().nonnegative(),
  food: z.number().nonnegative(),
  trekPackage: z.number().nonnegative(),
  adventureActivities: z.number().nonnegative(),
  sightseeingFees: z.number().nonnegative(),
  shoppingMisc: z.number().nonnegative(),
  contingency: z.number().nonnegative(),
});

const ItineraryResponseSchema = z.object({
  tripTitle: z.string().min(3),
  overview: z.string().min(10),
  budgetAssessment: z.string().min(5),
  disclaimer: z.string().min(5),
  days: z
    .array(
      z.object({
        dayNumber: z.number().int().min(1),
        title: z.string().min(2),
        dayType: z.enum(['transit', 'sightseeing', 'trek', 'leisure']).optional(),
        morning: z.string().min(2),
        afternoon: z.string().min(2),
        evening: z.string().min(2),
        placesToVisit: z.array(z.string()).default([]),
        transportationSuggestion: z.string().min(2),
        foodSuggestion: z.string().min(2),
        estimatedDailyExpenseInr: z.number().nonnegative(),
        practicalNotes: z.string().min(2),
      })
    )
    .min(1),
});

const RecommendationResponseSchema = z.object({
  recommendations: z
    .array(
      z.object({
        destinationId: z.string(),
        destinationName: z.string(),
        fitSummary: z.string(),
        estimatedTotalPerPersonInr: z.number().nonnegative(),
        whyItMatches: z.array(z.string()).min(1),
        tradeOffs: z.string(),
      })
    )
    .min(1),
  overallAdvice: z.string(),
});

const BudgetExplanationResponseSchema = z.object({
  summary: z.string().min(10),
  keyDrivers: z.array(z.string()).min(1),
  savingSuggestions: z.array(z.string()).min(1),
  alternativeDestinationIds: z.array(z.string()).default([]),
  disclaimer: z.string().min(5),
});

function handleApiError(res: Response, err: unknown) {
  const error = err as Error & { status?: number; code?: string };
  const status = error.status && error.status >= 400 && error.status < 600 ? error.status : 500;
  const code = error.code ?? 'INTERNAL_ERROR';
  const message = error.message || 'An unexpected server error occurred.';

  if (
    message.includes('403') ||
    message.includes('API_KEY_INVALID') ||
    message.includes('PERMISSION_DENIED')
  ) {
    res.status(400).json({
      error: 'Gemini API key appears invalid or lacks permission. Please verify it in Settings > Secrets.',
      code: 'API_KEY_INVALID',
    });
    return;
  }

  if (message.includes('429') || message.includes('RESOURCE_EXHAUSTED')) {
    res.status(429).json({
      error: 'Gemini API quota reached temporarily. Please wait a moment or check your billing settings in Settings > Secrets.',
      code: 'RATE_LIMITED',
    });
    return;
  }

  res.status(status).json({ error: message, code });
}

apiRouter.get('/health', (_req: Request, res: Response) => {
  res.json({
    ok: true,
    aiConfigured: isGeminiConfigured(),
    dataUpdatedAt: DATA_UPDATED_TIMESTAMP,
    persistenceMode: 'local-demo',
  });
});

apiRouter.get('/data/bootstrap', (_req: Request, res: Response) => {
  res.json({
    travelHubs: TRAVEL_HUBS,
    destinations: DESTINATIONS,
    trekPackages: TREK_PACKAGES,
    transportOptions: TRANSPORT_OPTIONS,
    accommodations: ACCOMMODATIONS,
    localSpots: LOCAL_SPOTS,
    disclaimer:
      'All fares, package prices, operator names, and accommodation listings in this starter dataset are SAMPLE DATA for demonstration and planning estimates only.',
    persistenceMode: 'local-demo',
  });
});

apiRouter.get('/hubs', (_req: Request, res: Response) => {
  res.json({ travelHubs: TRAVEL_HUBS });
});

apiRouter.get('/destinations', (_req: Request, res: Response) => {
  res.json({ destinations: DESTINATIONS });
});

apiRouter.get('/destinations/:id', (req: Request, res: Response) => {
  const destination = DESTINATIONS.find((d) => d.id === req.params.id);
  if (!destination) {
    res.status(404).json({ error: 'Destination not found', code: 'NOT_FOUND' });
    return;
  }
  res.json({
    destination,
    packages: TREK_PACKAGES.filter((p) => p.destinationId === destination.id),
    transportOptions: TRANSPORT_OPTIONS.filter((t) => t.destinationId === destination.id),
    accommodations: ACCOMMODATIONS.filter((a) => a.destinationId === destination.id),
    localSpots: LOCAL_SPOTS.filter((l) => l.destinationId === destination.id),
  });
});

const BudgetCalcSchema = z.object({
  totalBudgetInr: z.number().nonnegative(),
  travellers: z.number().int().min(1).max(30),
  durationDays: z.number().int().min(1).max(30).optional(),
  amounts: BudgetAmountsSchema,
});

apiRouter.post('/budget/calculate', (req: Request, res: Response) => {
  const parsed = BudgetCalcSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({
      error: 'Invalid budget calculation input.',
      code: 'VALIDATION_ERROR',
      details: parsed.error.flatten(),
    });
    return;
  }
  const result = calculateBudget(
    parsed.data.amounts,
    parsed.data.totalBudgetInr,
    parsed.data.travellers,
    parsed.data.durationDays ?? 5
  );
  res.json(result);
});

// 1. AI Destination Recommendations
const RecommendInputSchema = z.object({
  startingCity: z.string().min(2).max(80).default('Jaipur'),
  budgetPerPersonInr: z.number().min(2000).max(500000),
  durationDays: z.number().int().min(1).max(20),
  travellers: z.number().int().min(1).max(30).default(2),
  interests: z.array(z.string()).default(['Trekking']),
  preferredSeason: z.string().max(60).optional(),
});

apiRouter.post('/ai/recommendations', async (req: Request, res: Response) => {
  const parsed = RecommendInputSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({
      error: 'Please provide valid budget, duration, and traveller details.',
      code: 'VALIDATION_ERROR',
    });
    return;
  }

  try {
    const context = DESTINATIONS.map((d) => {
      const cheapestPkg = TREK_PACKAGES.filter((p) => p.destinationId === d.id).sort(
        (a, b) => a.pricePerPersonInr - b.pricePerPersonInr
      )[0];
      return {
        id: d.id,
        hubId: d.hubId,
        name: d.name,
        state: d.state,
        durationDays: d.durationDays,
        difficulty: d.difficulty,
        bestSeason: d.bestSeason,
        altitudeFt: d.altitudeFt,
        startingEstimatePerPersonInr: d.startingEstimateInr,
        cheapestSamplePackageInr: cheapestPkg?.pricePerPersonInr ?? null,
        summary: d.summary,
      };
    });

    const raw = await generateStructuredJson({
      systemInstruction:
        'You are an analytical Indian travel and trekking advisor for AI Data Travel Planner. ONLY recommend destinations from the provided dataset JSON. Never invent confirmed live prices, schedules, or bookings. Clearly note figures are sample estimates in INR. Return valid JSON matching the schema.',
      prompt: `User request:
- Starting city: ${parsed.data.startingCity}
- Budget per person: ₹${parsed.data.budgetPerPersonInr}
- Available duration: ${parsed.data.durationDays} days
- Travellers: ${parsed.data.travellers}
- Interests: ${parsed.data.interests.join(', ')}
- Preferred season: ${parsed.data.preferredSeason || 'Flexible'}

Grounded Destination Dataset (SAMPLE DATA):
${JSON.stringify(context, null, 2)}

Rank the top 3 best-matching destinations from the dataset and explain fit, approximate per-person estimate based on the dataset, why each matches, and realistic trade-offs.`,
      schema: {
        type: 'object',
        properties: {
          recommendations: {
            type: 'array',
            items: {
              type: 'object',
              properties: {
                destinationId: { type: 'string' },
                destinationName: { type: 'string' },
                fitSummary: { type: 'string' },
                estimatedTotalPerPersonInr: { type: 'number' },
                whyItMatches: { type: 'array', items: { type: 'string' } },
                tradeOffs: { type: 'string' },
              },
              required: [
                'destinationId',
                'destinationName',
                'fitSummary',
                'estimatedTotalPerPersonInr',
                'whyItMatches',
                'tradeOffs',
              ],
            },
          },
          overallAdvice: { type: 'string' },
        },
        required: ['recommendations', 'overallAdvice'],
      },
    });

    const validated = RecommendationResponseSchema.safeParse(raw);
    if (!validated.success) {
      res.status(502).json({
        error: 'The AI returned an unexpected recommendation format. Please retry.',
        code: 'AI_PARSE_ERROR',
      });
      return;
    }

    const validIds = new Set(DESTINATIONS.map((d) => d.id));
    const filtered = validated.data.recommendations.filter((r) => validIds.has(r.destinationId));

    res.json({
      recommendations: filtered.length > 0 ? filtered : validated.data.recommendations.slice(0, 3),
      overallAdvice: validated.data.overallAdvice,
      source: 'gemini-ai',
      disclaimer: 'Based on SAMPLE DATA estimates. Verify live fares, permits, and weather before booking.',
    });
  } catch (err) {
    handleApiError(res, err);
  }
});

// 2. Smart Multi-Mode AI Itinerary Generator (destination | trek | combined)
const ItineraryInputSchema = z.object({
  mode: z.enum(['destination', 'trek', 'combined']).default('combined'),
  startingCity: z.string().min(2).max(80),
  hubId: z.string().optional(),
  destinationId: z.string().min(2),
  departureDate: z.string().min(4),
  returnDate: z.string().min(4),
  travellers: z.number().int().min(1).max(30),
  adults: z.number().int().min(1).max(30).optional(),
  children: z.number().int().min(0).max(20).optional(),
  totalBudgetInr: z.number().min(2000).max(2000000),
  interests: z.array(z.string()).default(['Sightseeing']),
  selectedAttractionIds: z.array(z.string()).default([]),
  foodPreference: z.string().default('Pure vegetarian'),
  accommodationPreference: z.string().default('Standard Hotel'),
  selectedPackageId: z.string().optional(),
  selectedTransportId: z.string().optional(),
  selectedAccommodationId: z.string().optional(),
  customInstruction: z.string().max(400).optional(),
});

apiRouter.post('/ai/itinerary', async (req: Request, res: Response) => {
  const parsed = ItineraryInputSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({
      error: 'Please complete the trip planning form with valid dates, budget, and destination.',
      code: 'VALIDATION_ERROR',
    });
    return;
  }

  const hub =
    TRAVEL_HUBS.find((h) => h.id === parsed.data.hubId) ??
    TRAVEL_HUBS.find((h) => h.linkedTrekIds.includes(parsed.data.destinationId)) ??
    TRAVEL_HUBS[0];

  const trekDestination =
    DESTINATIONS.find((d) => d.id === parsed.data.destinationId) ??
    DESTINATIONS.find((d) => d.hubId === hub.id) ??
    DESTINATIONS[0];

  const selectedAttractions =
    parsed.data.selectedAttractionIds.length > 0
      ? hub.attractions.filter((a) => parsed.data.selectedAttractionIds.includes(a.id))
      : hub.attractions.slice(0, 6);

  const packagesForTrek = TREK_PACKAGES.filter((p) => p.destinationId === trekDestination.id);
  const selectedPkg =
    packagesForTrek.find((p) => p.id === parsed.data.selectedPackageId) ?? packagesForTrek[0];

  const transports = TRANSPORT_OPTIONS.filter((t) => t.destinationId === trekDestination.id);
  const selectedTr =
    transports.find((t) => t.id === parsed.data.selectedTransportId) ?? transports[0];

  const stays = ACCOMMODATIONS.filter((a) => a.destinationId === trekDestination.id);
  const selectedStay =
    stays.find((a) => a.id === parsed.data.selectedAccommodationId) ?? stays[0];

  const requestedDays = Math.min(
    12,
    Math.max(2, calculateTripDurationDays(parsed.data.departureDate, parsed.data.returnDate))
  );

  const modeRules =
    parsed.data.mode === 'destination'
      ? `MODE: DESTINATION SIGHTSEEING ONLY (${hub.name}). CRITICAL: Do NOT include or force any multi-day high-altitude trekking into the itinerary. Schedule ONLY sightseeing places, local food, cafés, culture, nearby excursions, and transit days. Mark dayType as 'sightseeing', 'transit', or 'leisure'.`
      : parsed.data.mode === 'trek'
        ? `MODE: DEDICATED TREK EXPEDITION (${trekDestination.name}). Focus strictly on the approach journey from ${parsed.data.startingCity}, trek base check-in, trek expedition days grounded in the selected package duration (${selectedPkg?.durationDays ?? trekDestination.durationDays} days), summit/pass day, and return journey. Mark dayType appropriately.`
        : `MODE: COMBINED DESTINATION + TREK (${hub.name} sightseeing + ${trekDestination.name} trek). Separate sightseeing days cleanly from trek days. CRITICAL: Do NOT schedule town sightseeing during remote trail/camp days! Dedicate early or buffer days to the user's selected attractions in ${hub.name}, and contiguous trail days to ${trekDestination.name}.`;

  try {
    const perPersonBudget = Math.round(parsed.data.totalBudgetInr / parsed.data.travellers);
    const raw = await generateStructuredJson({
      systemInstruction: `You are a practical Indian travel & Himalayan trip planner for AI Data Travel Planner.
${modeRules}
Rules:
1. Use ONLY the grounded hub attractions, sample trek packages, sample transport, and stays provided.
2. Never claim a booking is confirmed or invent verified live prices.
3. Frame estimatedDailyExpenseInr strictly as per-person daily planning estimates in INR.
4. Return strictly valid JSON matching the schema.`,
      prompt: `Generate a realistic ${requestedDays}-day itinerary:
- Planning mode: ${parsed.data.mode}
- Starting city: ${parsed.data.startingCity}
- Destination hub: ${hub.name} (${hub.state})
${parsed.data.mode !== 'destination' ? `- Selected trek: ${trekDestination.name} (${trekDestination.altitudeFt} ft, ${trekDestination.durationDays} days)` : '- Trek included: NO (sightseeing only)'}
- Dates: ${parsed.data.departureDate} to ${parsed.data.returnDate}
- Group: ${parsed.data.travellers} travellers (${parsed.data.adults ?? parsed.data.travellers} adults, ${parsed.data.children ?? 0} children)
- Total group budget: ₹${parsed.data.totalBudgetInr} (~₹${perPersonBudget}/person)
- Interests: ${parsed.data.interests.join(', ')}
- Food preference: ${parsed.data.foodPreference}
- Accommodation preference: ${parsed.data.accommodationPreference}
${parsed.data.customInstruction ? `- Custom instruction: ${parsed.data.customInstruction}` : ''}

Selected Attractions & Local Experiences (SAMPLE DATA):
${JSON.stringify(selectedAttractions.map((a) => ({ name: a.name, category: a.category, distance: a.distanceFromCenter, travelTime: a.estimatedTravelTime, estFeeInr: a.estimatedFeeInr })))}

${parsed.data.mode !== 'destination' ? `Grounded Trek Details & Selected Package (ONLY for ${trekDestination.name}):\n${JSON.stringify({ trek: trekDestination, package: selectedPkg })}` : ''}

Grounded Sample Transport: ${JSON.stringify(selectedTr)}
Grounded Sample Stay: ${JSON.stringify(selectedStay)}

Provide exactly ${requestedDays} day objects.`,
      schema: {
        type: 'object',
        properties: {
          tripTitle: { type: 'string' },
          overview: { type: 'string' },
          budgetAssessment: { type: 'string' },
          disclaimer: { type: 'string' },
          days: {
            type: 'array',
            items: {
              type: 'object',
              properties: {
                dayNumber: { type: 'number' },
                title: { type: 'string' },
                dayType: { type: 'string' },
                morning: { type: 'string' },
                afternoon: { type: 'string' },
                evening: { type: 'string' },
                placesToVisit: { type: 'array', items: { type: 'string' } },
                transportationSuggestion: { type: 'string' },
                foodSuggestion: { type: 'string' },
                estimatedDailyExpenseInr: { type: 'number' },
                practicalNotes: { type: 'string' },
              },
              required: [
                'dayNumber',
                'title',
                'morning',
                'afternoon',
                'evening',
                'placesToVisit',
                'transportationSuggestion',
                'foodSuggestion',
                'estimatedDailyExpenseInr',
                'practicalNotes',
              ],
            },
          },
        },
        required: ['tripTitle', 'overview', 'budgetAssessment', 'disclaimer', 'days'],
      },
    });

    const validated = ItineraryResponseSchema.safeParse(raw);
    if (!validated.success) {
      res.status(502).json({
        error: 'The AI returned an incomplete itinerary structure. Please try generating again.',
        code: 'AI_PARSE_ERROR',
      });
      return;
    }

    res.json({
      id: `itin-${Date.now()}`,
      destinationId: trekDestination.id,
      hubId: hub.id,
      mode: parsed.data.mode,
      generatedAt: new Date().toISOString(),
      source: 'gemini-ai',
      ...validated.data,
    });
  } catch (err) {
    handleApiError(res, err);
  }
});

// 3. AI Budget Explanation (10-category math engine)
const BudgetExplainInputSchema = z.object({
  destinationId: z.string().min(2),
  hubId: z.string().optional(),
  startingCity: z.string().default('Jaipur'),
  travellers: z.number().int().min(1).max(30),
  durationDays: z.number().int().min(1).max(30).default(6),
  totalBudgetInr: z.number().nonnegative(),
  amounts: BudgetAmountsSchema,
});

apiRouter.post('/ai/budget-explain', async (req: Request, res: Response) => {
  const parsed = BudgetExplainInputSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Invalid budget explanation request.', code: 'VALIDATION_ERROR' });
    return;
  }

  const hub = TRAVEL_HUBS.find((h) => h.id === parsed.data.hubId);
  const destination = DESTINATIONS.find((d) => d.id === parsed.data.destinationId) ?? DESTINATIONS[0];
  const calc = calculateBudget(
    parsed.data.amounts,
    parsed.data.totalBudgetInr,
    parsed.data.travellers,
    parsed.data.durationDays
  );

  const cheaperAlternatives = DESTINATIONS.filter((d) => d.id !== destination.id).map((d) => ({
    id: d.id,
    name: d.name,
    durationDays: d.durationDays,
    difficulty: d.difficulty,
    startingEstimatePerPersonInr: d.startingEstimateInr,
  }));

  try {
    const raw = await generateStructuredJson({
      systemInstruction:
        'You are a quantitative travel budget advisor. Use ONLY the exact 10-category calculated INR figures supplied by our backend math engine — do NOT recompute or contradict those totals. Provide practical Indian travel/trek cost-saving suggestions.',
      prompt: `Explain this calculated trip budget for ${parsed.data.startingCity} -> ${hub?.name || destination.baseTown} / ${destination.name} (${parsed.data.travellers} travellers, ${parsed.data.durationDays} days):
Calculated Summary (Authoritative Math):
- Total Group Budget: ₹${calc.effectiveGroupBudgetInr}
- Total Estimated Group Cost: ₹${calc.totalGroupCostInr}
- Per-Person Cost: ₹${calc.totalPerPersonCostInr}
- Per-Day Cost: ₹${calc.costPerDayInr}
- Remaining Budget: ₹${calc.remainingBudgetInr}
- Utilization: ${calc.utilizationPercent}% (${calc.statusLabel})
- 10 Categories: ${JSON.stringify(calc.categories)}

Alternative Treks in Dataset (SAMPLE DATA):
${JSON.stringify(cheaperAlternatives)}`,
      schema: {
        type: 'object',
        properties: {
          summary: { type: 'string' },
          keyDrivers: { type: 'array', items: { type: 'string' } },
          savingSuggestions: { type: 'array', items: { type: 'string' } },
          alternativeDestinationIds: { type: 'array', items: { type: 'string' } },
          disclaimer: { type: 'string' },
        },
        required: [
          'summary',
          'keyDrivers',
          'savingSuggestions',
          'alternativeDestinationIds',
          'disclaimer',
        ],
      },
    });

    const validated = BudgetExplanationResponseSchema.safeParse(raw);
    if (!validated.success) {
      res.status(502).json({
        error: 'The AI budget explanation could not be parsed cleanly. Please try again.',
        code: 'AI_PARSE_ERROR',
      });
      return;
    }

    const validIds = new Set(DESTINATIONS.map((d) => d.id));
    res.json({
      ...validated.data,
      alternativeDestinationIds: validated.data.alternativeDestinationIds.filter((id) =>
        validIds.has(id)
      ),
      calculatedSummary: calc,
    });
  } catch (err) {
    handleApiError(res, err);
  }
});

// 4. Conversational AI Travel Assistant with validated itinerary & budget actions
const ChatActionSchema = z.object({
  type: z.enum(['add_place', 'remove_place', 'set_budget_per_person', 'switch_stay_type']),
  dayNumber: z.number().int().min(1).max(21).optional(),
  placeName: z.string().min(2).max(120).optional(),
  budgetPerPersonInr: z.number().min(2000).max(500000).optional(),
  stayType: z
    .enum([
      'Hostel / Dormitory',
      'Budget hotel',
      'Standard hotel',
      'Premium hotel',
      'Luxury hotel',
      'Homestay',
      'Camp',
    ])
    .optional(),
  summary: z.string().min(3).max(200),
});

const ChatStructuredResponseSchema = z.object({
  reply: z.string().min(2),
  action: ChatActionSchema.nullable().optional(),
});

const ChatInputSchema = z.object({
  message: z.string().min(1).max(1200),
  history: z
    .array(
      z.object({
        role: z.enum(['user', 'assistant']),
        text: z.string().max(4000),
      })
    )
    .default([]),
  activeContext: z
    .object({
      destinationId: z.string().optional(),
      hubId: z.string().optional(),
      mode: z.string().optional(),
      startingCity: z.string().optional(),
      travellers: z.number().int().min(1).max(30).optional(),
      totalBudgetInr: z.number().nonnegative().optional(),
      estimatedCostInr: z.number().nonnegative().optional(),
      itinerarySummary: z.string().max(1500).optional(),
      itineraryDaysCount: z.number().int().min(0).max(21).optional(),
    })
    .optional(),
});

apiRouter.post('/ai/chat', async (req: Request, res: Response) => {
  const parsed = ChatInputSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Please enter a valid message.', code: 'VALIDATION_ERROR' });
    return;
  }

  const activeDest =
    DESTINATIONS.find((d) => d.id === parsed.data.activeContext?.destinationId) ?? null;
  const activeHub =
    TRAVEL_HUBS.find((h) => h.id === parsed.data.activeContext?.hubId) ??
    (activeDest ? TRAVEL_HUBS.find((h) => h.id === activeDest.hubId) : null);

  const knowledgeSummary = {
    hubs: TRAVEL_HUBS.map((h) => ({
      id: h.id,
      name: h.name,
      state: h.state,
      linkedTreks: h.linkedTrekIds,
      attractionsCount: h.attractions.length,
    })),
    activeHubDetails: activeHub
      ? {
          name: activeHub.name,
          attractions: activeHub.attractions.map((a) => ({
            name: a.name,
            category: a.category,
            distance: a.distanceFromCenter,
            travelTime: a.estimatedTravelTime,
          })),
        }
      : null,
    treks: DESTINATIONS.map((d) => ({
      id: d.id,
      hubId: d.hubId,
      name: d.name,
      durationDays: d.durationDays,
      difficulty: d.difficulty,
      bestSeason: d.bestSeason,
      startingEstimateInr: d.startingEstimateInr,
    })),
    activeTrekPackages: activeDest
      ? TREK_PACKAGES.filter((p) => p.destinationId === activeDest.id).map((p) => ({
          operator: p.operatorName,
          package: p.packageName,
          priceInr: p.pricePerPersonInr,
          days: p.durationDays,
          pickupDrop: p.pickupDropLocation,
        }))
      : [],
    activeTripPlan: parsed.data.activeContext ?? null,
  };

  try {
    const recentHistory = parsed.data.history
      .slice(-6)
      .map((t) => `${t.role.toUpperCase()}: ${t.text}`)
      .join('\n');

    const raw = await generateStructuredJson({
      systemInstruction: `You are the conversational AI Travel Assistant inside "AI Data Travel Planner".
You understand General Destination Travel and Himalayan Trekking.
Rules:
1. Ground all factual references strictly in the dataset JSON below. Never mix trek packages across different treks.
2. Briefly note when quoting prices that they are SAMPLE DATA estimates in INR.
3. Never claim a booking has been completed or invent live schedules/availability.
4. ONLY emit a non-null "action" object when the user explicitly asks to modify their trip (e.g., "add <place> on day 2", "remove <place> from day 3", "reduce my budget to ₹12000 per person", or "switch stay to budget hotel / hostel / homestay / camp / luxury hotel"). Otherwise set action to null.
5. Return valid JSON matching the schema.`,
      prompt: `Recent conversation:\n${recentHistory || 'None'}\n\nUser message: "${parsed.data.message}"\n\nGrounded Dataset Context:\n${JSON.stringify(knowledgeSummary)}`,
      schema: {
        type: 'object',
        properties: {
          reply: { type: 'string' },
          action: {
            type: ['object', 'null'],
            properties: {
              type: {
                type: 'string',
                enum: ['add_place', 'remove_place', 'set_budget_per_person', 'switch_stay_type'],
              },
              dayNumber: { type: 'number' },
              placeName: { type: 'string' },
              budgetPerPersonInr: { type: 'number' },
              stayType: { type: 'string' },
              summary: { type: 'string' },
            },
            required: ['type', 'summary'],
          },
        },
        required: ['reply'],
      },
    });

    const validated = ChatStructuredResponseSchema.safeParse(raw);
    if (validated.success) {
      res.json({
        reply: validated.data.reply,
        action: validated.data.action ?? null,
        groundingNote: activeHub
          ? `Grounded with ${activeHub.name} & ${activeDest?.name || 'linked'} data (${TRAVEL_HUBS.length} hubs, ${DESTINATIONS.length} treks)`
          : `Grounded with all ${TRAVEL_HUBS.length} travel hubs & ${DESTINATIONS.length} treks (SAMPLE DATA)`,
      });
      return;
    }

    // Fallback plain text path
    const reply = await generateAssistantText({
      systemInstruction: `You are the AI Travel Assistant for AI Data Travel Planner. Ground facts in the dataset and note SAMPLE DATA estimates.`,
      history: parsed.data.history,
      userMessage: parsed.data.message,
    });

    res.json({
      reply,
      action: null,
      groundingNote: activeHub
        ? `Grounded with ${activeHub.name} & ${activeDest?.name || 'linked'} data`
        : 'Grounded with catalogue data (SAMPLE DATA)',
    });
  } catch (err) {
    handleApiError(res, err);
  }
});

// 5. Real Weather Integration via Open-Meteo (honest unavailable fallback)
function describeWmoCode(code: number): string {
  if (code === 0) return 'Clear sky';
  if (code <= 2) return 'Partly cloudy';
  if (code === 3) return 'Overcast';
  if (code === 45 || code === 48) return 'Misty / Foggy';
  if (code >= 51 && code <= 57) return 'Light drizzle';
  if (code >= 61 && code <= 67) return 'Rain showers';
  if (code >= 71 && code <= 77) return 'Snowfall';
  if (code >= 80 && code <= 82) return 'Passing rain showers';
  if (code >= 85 && code <= 86) return 'Snow showers';
  if (code >= 95) return 'Thunderstorm risk';
  return 'Variable mountain weather';
}

apiRouter.get('/weather', async (req: Request, res: Response) => {
  const lat = Number(req.query.lat);
  const lng = Number(req.query.lng);
  const name = typeof req.query.name === 'string' ? req.query.name.slice(0, 80) : 'Destination';
  const start = typeof req.query.start === 'string' ? req.query.start : undefined;
  const end = typeof req.query.end === 'string' ? req.query.end : undefined;

  if (!Number.isFinite(lat) || !Number.isFinite(lng) || lat < -90 || lat > 90 || lng < -180 || lng > 180) {
    res.status(400).json({ error: 'Valid latitude and longitude are required.' });
    return;
  }

  try {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 5500);
    const url = `https://api.open-meteo.com/v1/forecast?latitude=${encodeURIComponent(lat)}&longitude=${encodeURIComponent(lng)}&current=temperature_2m,relative_humidity_2m,weather_code,wind_speed_10m&daily=weather_code,temperature_2m_max,temperature_2m_min,precipitation_probability_max&timezone=Asia%2FKolkata&forecast_days=7`;
    const response = await fetch(url, { signal: controller.signal });
    clearTimeout(timeout);

    if (!response.ok) {
      throw new Error(`Open-Meteo returned HTTP ${response.status}`);
    }

    const data = (await response.json()) as {
      current?: {
        temperature_2m: number;
        relative_humidity_2m?: number;
        weather_code: number;
        wind_speed_10m: number;
      };
      daily?: {
        time: string[];
        weather_code: number[];
        temperature_2m_max: number[];
        temperature_2m_min: number[];
        precipitation_probability_max: number[];
      };
    };

    const forecast = (data.daily?.time || []).map((date, idx) => ({
      date,
      tempMinC: Math.round(data.daily?.temperature_2m_min?.[idx] ?? 0),
      tempMaxC: Math.round(data.daily?.temperature_2m_max?.[idx] ?? 0),
      precipitationProb: Math.round(data.daily?.precipitation_probability_max?.[idx] ?? 0),
      condition: describeWmoCode(data.daily?.weather_code?.[idx] ?? 0),
    }));

    const selectedDateOutOfRange = (() => {
      if (!start) return false;
      const startMs = new Date(start).getTime();
      const maxForecastDate = forecast.length > 0 ? new Date(forecast[forecast.length - 1].date).getTime() : 0;
      return Number.isFinite(startMs) && startMs > maxForecastDate;
    })();

    const rainyDays = forecast.filter((d) => d.precipitationProb >= 50).length;
    const travelAdvisory = selectedDateOutOfRange
      ? `Selected travel dates (${start}${end ? ` to ${end}` : ''}) are beyond the live 7-day meteorological forecast window. Showing current conditions & next 7 days as seasonal context only — re-check forecasts closer to departure. Weather data is never a guarantee of trail or road safety.`
      : rainyDays >= 3
        ? 'High precipitation probability on multiple days. Keep indoor café, monastery, or market backup options handy and verify local road advisories before mountain drives.'
        : 'Conditions appear generally manageable on several upcoming days, though mountain microclimates shift rapidly. Always verify official advisories before trekking.';

    res.json({
      locationName: name,
      available: true,
      source: 'open-meteo',
      current: data.current
        ? {
            tempC: Math.round(data.current.temperature_2m),
            windKmh: Math.round(data.current.wind_speed_10m),
            condition: describeWmoCode(data.current.weather_code),
            humidityPercent: data.current.relative_humidity_2m,
          }
        : undefined,
      forecast,
      travelAdvisory,
      updatedAt: new Date().toISOString(),
    });
  } catch {
    res.json({
      locationName: name,
      available: false,
      source: 'unavailable',
      message:
        'Live weather forecast is currently unavailable for this destination or the external weather service could not be reached. Please check official meteorological updates before travelling.',
      forecast: [],
      travelAdvisory: 'Weather cannot be verified right now. Never treat unavailable weather as safe trekking conditions.',
      updatedAt: new Date().toISOString(),
    });
  }
});

// 6. Smart Trip Comparison AI Explanation
const CompareInputSchema = z.object({
  optionA: z.object({
    name: z.string(),
    type: z.enum(['hub', 'trek']),
    totalGroupCostInr: z.number(),
    perPersonCostInr: z.number(),
    durationDays: z.number(),
    difficulty: z.string().optional(),
    attractionsCount: z.number(),
    budgetSuitability: z.string(),
  }),
  optionB: z.object({
    name: z.string(),
    type: z.enum(['hub', 'trek']),
    totalGroupCostInr: z.number(),
    perPersonCostInr: z.number(),
    durationDays: z.number(),
    difficulty: z.string().optional(),
    attractionsCount: z.number(),
    budgetSuitability: z.string(),
  }),
  userPreferences: z.object({
    totalBudgetInr: z.number(),
    durationDays: z.number(),
    travellers: z.number(),
    interests: z.array(z.string()).default([]),
  }),
});

const CompareResponseSchema = z.object({
  preferenceMatchSummary: z.string(),
  budgetFriendlyOption: z.string(),
  activityFitComparison: z.string(),
  tradeOffs: z.array(z.string()).min(2),
  disclaimer: z.string(),
});

apiRouter.post('/ai/compare', async (req: Request, res: Response) => {
  const parsed = CompareInputSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Invalid trip comparison input.', code: 'VALIDATION_ERROR' });
    return;
  }

  try {
    const raw = await generateStructuredJson({
      systemInstruction:
        'You are an objective Indian travel analyst comparing two trips side by side. NEVER declare one destination universally better. Base every statement on the supplied calculated INR costs, user preferences, and trade-offs. Return strictly valid JSON matching the schema.',
      prompt: `Compare Option A vs Option B using these authoritative calculated values (do not invent different totals):
Option A: ${JSON.stringify(parsed.data.optionA)}
Option B: ${JSON.stringify(parsed.data.optionB)}
User Preferences: ${JSON.stringify(parsed.data.userPreferences)}

Explain:
1. preferenceMatchSummary: Which better aligns with the stated interests/duration and why.
2. budgetFriendlyOption: Which option stretches the ₹${parsed.data.userPreferences.totalBudgetInr} group budget further.
3. activityFitComparison: How sightseeing, food, and trekking compare.
4. tradeOffs: 3 crisp bullet trade-offs between the two options.
5. disclaimer: Note figures are SAMPLE DATA estimates.`,
      schema: {
        type: 'object',
        properties: {
          preferenceMatchSummary: { type: 'string' },
          budgetFriendlyOption: { type: 'string' },
          activityFitComparison: { type: 'string' },
          tradeOffs: { type: 'array', items: { type: 'string' } },
          disclaimer: { type: 'string' },
        },
        required: [
          'preferenceMatchSummary',
          'budgetFriendlyOption',
          'activityFitComparison',
          'tradeOffs',
          'disclaimer',
        ],
      },
    });

    const validated = CompareResponseSchema.safeParse(raw);
    if (!validated.success) {
      res.status(502).json({ error: 'AI comparison response format invalid. Please retry.' });
      return;
    }
    res.json(validated.data);
  } catch (err) {
    handleApiError(res, err);
  }
});

// 7. Single-Day Itinerary Regeneration
const RegenDayInputSchema = z.object({
  hubId: z.string(),
  destinationId: z.string(),
  mode: z.enum(['destination', 'trek', 'combined']).default('combined'),
  dayNumber: z.number().int().min(1).max(21),
  currentTitle: z.string(),
  instruction: z.string().max(300).default('Suggest a refreshed balanced plan for this day.'),
  foodPreference: z.string().default('Pure vegetarian'),
});

const SingleDaySchema = z.object({
  dayNumber: z.number().int().min(1),
  title: z.string().min(2),
  dayType: z.enum(['transit', 'sightseeing', 'trek', 'leisure']).optional(),
  durationHours: z.string().optional(),
  morning: z.string().min(2),
  afternoon: z.string().min(2),
  evening: z.string().min(2),
  placesToVisit: z.array(z.string()).default([]),
  transportationSuggestion: z.string().min(2),
  foodSuggestion: z.string().min(2),
  estimatedDailyExpenseInr: z.number().nonnegative(),
  practicalNotes: z.string().min(2),
});

apiRouter.post('/ai/itinerary-day', async (req: Request, res: Response) => {
  const parsed = RegenDayInputSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Invalid day regeneration request.' });
    return;
  }

  const hub = TRAVEL_HUBS.find((h) => h.id === parsed.data.hubId) ?? TRAVEL_HUBS[0];
  const trek = DESTINATIONS.find((d) => d.id === parsed.data.destinationId) ?? DESTINATIONS[0];

  try {
    const raw = await generateStructuredJson({
      systemInstruction:
        'You are regenerating a SINGLE day inside an existing travel itinerary. Respect the planning mode (do not force trekking in destination-only mode). Use grounded attractions from the provided hub. Return valid JSON matching the schema.',
      prompt: `Regenerate Day ${parsed.data.dayNumber} (previous title: "${parsed.data.currentTitle}") for ${hub.name} (${parsed.data.mode} mode${parsed.data.mode !== 'destination' ? `, trek: ${trek.name}` : ''}).
Food preference: ${parsed.data.foodPreference}
User instruction: ${parsed.data.instruction}
Available attractions: ${JSON.stringify(hub.attractions.map((a) => ({ name: a.name, category: a.category, fee: a.estimatedFeeInr })))}`,
      schema: {
        type: 'object',
        properties: {
          dayNumber: { type: 'number' },
          title: { type: 'string' },
          dayType: { type: 'string' },
          durationHours: { type: 'string' },
          morning: { type: 'string' },
          afternoon: { type: 'string' },
          evening: { type: 'string' },
          placesToVisit: { type: 'array', items: { type: 'string' } },
          transportationSuggestion: { type: 'string' },
          foodSuggestion: { type: 'string' },
          estimatedDailyExpenseInr: { type: 'number' },
          practicalNotes: { type: 'string' },
        },
        required: [
          'dayNumber',
          'title',
          'morning',
          'afternoon',
          'evening',
          'placesToVisit',
          'transportationSuggestion',
          'foodSuggestion',
          'estimatedDailyExpenseInr',
          'practicalNotes',
        ],
      },
    });

    const validated = SingleDaySchema.safeParse(raw);
    if (!validated.success) {
      res.status(502).json({ error: 'Unable to parse regenerated day.' });
      return;
    }

    res.json({ ...validated.data, dayNumber: parsed.data.dayNumber });
  } catch (err) {
    handleApiError(res, err);
  }
});
