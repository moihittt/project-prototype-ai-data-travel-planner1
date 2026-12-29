import { BUDGET_CATEGORY_META } from '../data/seedData';
import type {
  BudgetCalculationResult,
  BudgetCategoryAmounts,
  BudgetCategoryKey,
  BudgetOptimizationSuggestion,
  BudgetPlannerPreferences,
  FoodBudgetTier,
  StayTypePreference,
  TransportModePreference,
  TravelComfortLevel,
  TrekPackage,
} from '../types/travel';

export function formatInr(amount: number): string {
  const safe = Number.isFinite(amount) ? Math.round(amount) : 0;
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    maximumFractionDigits: 0,
  }).format(safe);
}

/**
 * Per-person one-way estimated fare lookup table (SAMPLE DATA estimates in INR).
 */
const BASE_ONE_WAY_FARES: Record<string, Record<'Bus' | 'Train' | 'Flight', number>> = {
  manali: { Bus: 1850, Train: 1650, Flight: 6800 },
  kasol: { Bus: 1750, Train: 1550, Flight: 6500 },
  spiti: { Bus: 2950, Train: 2700, Flight: 7800 },
  kashmir: { Bus: 2600, Train: 2100, Flight: 6200 },
  'chopta-tungnath': { Bus: 1350, Train: 1050, Flight: 4400 },
  'valley-of-flowers': { Bus: 1600, Train: 1250, Flight: 4800 },
  shimla: { Bus: 1550, Train: 1300, Flight: 4900 },
  'dehradun-sankri': { Bus: 1200, Train: 950, Flight: 3900 },
  'kathgodam-lohajung': { Bus: 1150, Train: 890, Flight: 4600 },
  'dharamshala-mcleodganj': { Bus: 1650, Train: 1200, Flight: 5400 },
};

const COMFORT_MULTIPLIER: Record<TravelComfortLevel, number> = {
  Budget: 0.88,
  Standard: 1,
  'Premium / Luxury': 1.45,
};

export const STAY_DEFAULT_NIGHTLY_RATES: Record<StayTypePreference, number> = {
  'Hostel / Dormitory': 800,
  'Budget hotel': 1800,
  'Standard hotel': 3200,
  'Premium hotel': 5800,
  'Luxury hotel': 9800,
  Homestay: 2100,
  Camp: 1650,
};

export const FOOD_DAILY_PER_PERSON_RATES: Record<Exclude<FoodBudgetTier, 'Custom'>, number> = {
  'Budget meals': 400,
  'Standard meals': 750,
  'Premium dining': 1450,
};

/**
 * Computes exact 10-category budget breakdown from comprehensive user preferences.
 * Strictly deterministic arithmetic — zero AI involvement.
 */
export function calculateDetailedBudgetAmounts(
  prefs: BudgetPlannerPreferences,
  selectedPackage?: TrekPackage
): BudgetCategoryAmounts {
  const adults = Math.max(1, Math.floor(prefs.adults || 1));
  const children = Math.max(0, Math.floor(prefs.children || 0));
  const totalPax = adults + children;
  const effectiveFarePax = adults + children * 0.65;
  const days = Math.max(1, Math.floor(prefs.durationDays || 1));
  const nights = Math.max(0, days - 1);

  const hubFares = BASE_ONE_WAY_FARES[prefs.hubId] ?? BASE_ONE_WAY_FARES.manali;
  const comfortMult = COMFORT_MULTIPLIER[prefs.travelComfort] ?? 1;

  // 1 & 2. Outbound & return transportation
  let oneWayGroup = 0;
  if (prefs.transportMode === 'Private cab') {
    const cabsNeeded = Math.max(1, Math.ceil(totalPax / 4));
    oneWayGroup = 6500 * cabsNeeded * (prefs.travelComfort === 'Premium / Luxury' ? 1.35 : 1);
  } else if (prefs.transportMode === 'Self-drive') {
    const carsNeeded = Math.max(1, Math.ceil(totalPax / 4));
    oneWayGroup = 4200 * carsNeeded; // Estimated fuel + toll one way
  } else if (prefs.transportMode === 'Flexible') {
    const cheapest = Math.min(hubFares.Bus, hubFares.Train);
    oneWayGroup = cheapest * effectiveFarePax;
  } else {
    oneWayGroup = hubFares[prefs.transportMode] * effectiveFarePax * comfortMult;
  }
  const outboundTransport = Math.round(oneWayGroup);
  const returnTransport = Math.round(oneWayGroup);

  // 3. Local transportation
  const wantsLocal = prefs.activities.includes('Local transportation');
  const wantsSightseeing = prefs.activities.includes('Sightseeing');
  const baseLocalPerDay = wantsLocal || wantsSightseeing ? 1100 : 450;
  const vehicleGroups = Math.max(1, Math.ceil(totalPax / 4));
  const localTransportDays = prefs.includeTrekPackage ? Math.max(2, Math.ceil(days / 2)) : days;
  const localTransport = Math.round(
    baseLocalPerDay * localTransportDays * vehicleGroups * (prefs.travelComfort === 'Premium / Luxury' ? 1.3 : 1)
  );

  // 4. Hotel / accommodation (avoids double-counting when trek package includes stay)
  const nightlyRate =
    prefs.customNightlyRateInr && prefs.customNightlyRateInr > 0
      ? prefs.customNightlyRateInr
      : STAY_DEFAULT_NIGHTLY_RATES[prefs.stayType];

  let stayNights = nights;
  if (prefs.includeTrekPackage && selectedPackage && selectedPackage.accommodationIncluded) {
    // Only charge base-town buffer nights not already covered by the trek package
    stayNights = Math.max(1, nights - Math.max(0, selectedPackage.durationDays - 2));
  }
  const billableUnits =
    prefs.stayType === 'Hostel / Dormitory' || prefs.roomSharing === 'Dorm bed'
      ? totalPax
      : Math.max(1, prefs.rooms);
  const accommodation = Math.round(nightlyRate * billableUnits * stayNights);

  // 5. Food expenses
  const perPersonDailyFood =
    prefs.foodTier === 'Custom' && prefs.customFoodPerPersonPerDayInr && prefs.customFoodPerPersonPerDayInr > 0
      ? prefs.customFoodPerPersonPerDayInr
      : FOOD_DAILY_PER_PERSON_RATES[prefs.foodTier === 'Custom' ? 'Standard meals' : prefs.foodTier];

  const dietAdjustment =
    prefs.foodPreference === 'Non-vegetarian'
      ? 1.15
      : prefs.foodPreference === 'Vegetarian with vegan preference'
        ? 1.05
        : 1;
  // Slightly reduce base-town food days if trek package includes trail meals
  const foodDays =
    prefs.includeTrekPackage && selectedPackage && selectedPackage.mealsIncluded
      ? Math.max(2, days - Math.max(0, selectedPackage.durationDays - 2))
      : days;
  const food = Math.round(perPersonDailyFood * effectiveFarePax * foodDays * dietAdjustment);

  // 6. Trek package
  const trekPackage =
    prefs.includeTrekPackage && selectedPackage
      ? Math.round(selectedPackage.pricePerPersonInr * totalPax)
      : 0;

  // 7. Adventure activities
  const adventureActivities = prefs.activities.includes('Adventure activities')
    ? Math.round(1450 * totalPax)
    : prefs.activities.includes('Relaxation')
      ? Math.round(500 * totalPax)
      : 0;

  // 8. Sightseeing entry fees
  const sightseeingFees = prefs.activities.includes('Sightseeing')
    ? Math.round(280 * totalPax)
    : prefs.activities.includes('Local experiences')
      ? Math.round(180 * totalPax)
      : 0;

  // 9. Shopping / miscellaneous
  const shoppingMisc = Math.round(
    (prefs.activities.includes('Shopping') ? 950 : 350) * totalPax
  );

  // 10. Emergency contingency (8% reserve)
  const subtotal =
    outboundTransport +
    returnTransport +
    localTransport +
    accommodation +
    food +
    trekPackage +
    adventureActivities +
    sightseeingFees +
    shoppingMisc;
  const contingency = Math.round(subtotal * 0.08);

  return {
    outboundTransport,
    returnTransport,
    localTransport,
    accommodation,
    food,
    trekPackage,
    adventureActivities,
    sightseeingFees,
    shoppingMisc,
    contingency,
  };
}

/**
 * Computes rule-based actionable savings tips when the estimated total approaches or exceeds budget.
 */
export function buildOptimizationSuggestions(
  prefs: BudgetPlannerPreferences,
  amounts: BudgetCategoryAmounts,
  totalGroupCostInr: number,
  effectiveGroupBudgetInr: number
): BudgetOptimizationSuggestion[] {
  const suggestions: BudgetOptimizationSuggestion[] = [];
  if (totalGroupCostInr <= effectiveGroupBudgetInr * 0.92) {
    return suggestions;
  }

  if (
    prefs.stayType === 'Luxury hotel' ||
    prefs.stayType === 'Premium hotel' ||
    prefs.stayType === 'Standard hotel'
  ) {
    const potential = Math.round(amounts.accommodation * 0.4);
    if (potential > 500) {
      suggestions.push({
        id: 'opt-stay',
        title: 'Switch to a more economical hotel or homestay',
        detail: `Moving from ${prefs.stayType} toward a Budget hotel or Homestay could cut base-town lodging costs significantly.`,
        estimatedSavingInr: potential,
        actionType: 'stay-budget',
      });
    }
  }

  if (prefs.transportMode === 'Flight' || prefs.transportMode === 'Private cab') {
    suggestions.push({
      id: 'opt-train',
      title: 'Consider overnight Train or Volvo Bus travel',
      detail: `Switching away from ${prefs.transportMode} typically yields the largest single drop in round-trip expenditure.`,
      estimatedSavingInr: Math.round((amounts.outboundTransport + amounts.returnTransport) * 0.55),
      actionType: 'transport-train',
    });
  }

  if (prefs.foodTier === 'Premium dining' || prefs.foodTier === 'Standard meals') {
    suggestions.push({
      id: 'opt-food',
      title: 'Adjust daily dining tier to Budget meals',
      detail: 'Balancing cafés with local dhabas/thalis lowers daily food spend while keeping regional variety.',
      estimatedSavingInr: Math.round(amounts.food * 0.35),
      actionType: 'food-budget',
    });
  }

  if (amounts.adventureActivities > 0 || amounts.shoppingMisc > 1000) {
    suggestions.push({
      id: 'opt-act',
      title: 'Trim optional adventure & shopping add-ons',
      detail: 'Deferring non-essential paid activities or reducing souvenir allowance brings utilization down fast.',
      estimatedSavingInr: Math.round(amounts.adventureActivities * 0.7 + amounts.shoppingMisc * 0.3),
      actionType: 'trim-activities',
    });
  }

  if (prefs.durationDays > 3) {
    suggestions.push({
      id: 'opt-nights',
      title: 'Reduce trip length by 1 night',
      detail: 'Tightening one buffer night saves accommodation, food, and local cab charges together.',
      estimatedSavingInr: Math.round(
        (amounts.accommodation + amounts.food + amounts.localTransport) / prefs.durationDays
      ),
      actionType: 'reduce-night',
    });
  }

  return suggestions;
}

/**
 * Core deterministic evaluator returning full 10-category metrics, per-person, per-day,
 * remaining balance, and budget optimization options.
 */
export function calculateBudget(
  amounts: BudgetCategoryAmounts,
  effectiveGroupBudgetInr: number,
  travellers: number,
  durationDays = 5,
  prefs?: BudgetPlannerPreferences
): BudgetCalculationResult {
  const safeTravellers = Math.max(1, Math.floor(Number(travellers) || 1));
  const safeDays = Math.max(1, Math.floor(Number(durationDays) || 1));
  const safeBudget = Math.max(0, Math.round(Number(effectiveGroupBudgetInr) || 0));

  const keys: BudgetCategoryKey[] = BUDGET_CATEGORY_META.map((c) => c.key);
  const totalGroupCostInr = keys.reduce((sum, key) => sum + Math.max(0, Number(amounts[key]) || 0), 0);

  const categories = BUDGET_CATEGORY_META.map((meta) => {
    const groupTotalInr = Math.max(0, Math.round(Number(amounts[meta.key]) || 0));
    const perPersonInr = Math.round(groupTotalInr / safeTravellers);
    const sharePercent =
      totalGroupCostInr > 0 ? Math.round((groupTotalInr / totalGroupCostInr) * 1000) / 10 : 0;

    return {
      key: meta.key,
      label: meta.label,
      groupTotalInr,
      perPersonInr,
      sharePercent,
      sourceLabel: (meta.key === 'trekPackage' ? 'SAMPLE DATA' : 'ESTIMATE') as
        | 'SAMPLE DATA'
        | 'ESTIMATE',
    };
  });

  const totalPerPersonCostInr = Math.round(totalGroupCostInr / safeTravellers);
  const costPerDayInr = Math.round(totalGroupCostInr / safeDays);
  const remainingBudgetInr = safeBudget - totalGroupCostInr;
  const utilizationPercent =
    safeBudget > 0 ? Math.round((totalGroupCostInr / safeBudget) * 1000) / 10 : 0;
  const isOverBudget = totalGroupCostInr > safeBudget;

  let statusLabel: BudgetCalculationResult['statusLabel'] = 'Within Budget';
  if (isOverBudget) statusLabel = 'Over Budget';
  else if (utilizationPercent >= 90) statusLabel = 'Near Limit';

  const suggestions = prefs
    ? buildOptimizationSuggestions(prefs, amounts, totalGroupCostInr, safeBudget)
    : [];

  return {
    categories,
    totalGroupCostInr,
    totalPerPersonCostInr,
    costPerDayInr,
    effectiveGroupBudgetInr: safeBudget,
    totalBudgetInr: safeBudget,
    remainingBudgetInr,
    utilizationPercent,
    isOverBudget,
    statusLabel,
    travellers: safeTravellers,
    durationDays: safeDays,
    suggestions,
  };
}

export function buildInitialBudgetAmounts(params: {
  destinationId: string;
  hubId?: string;
  travellers: number;
  selectedPackage?: TrekPackage;
  durationDays?: number;
  includeTrekPackage?: boolean;
}): BudgetCategoryAmounts {
  const defaultPrefs: BudgetPlannerPreferences = {
    startingCity: 'Jaipur',
    hubId: params.hubId || 'manali',
    destinationId: params.destinationId,
    departureDate: '2027-06-18',
    returnDate: '2027-06-24',
    durationDays: params.durationDays || 6,
    adults: Math.max(1, params.travellers || 2),
    children: 0,
    transportMode: 'Bus',
    travelComfort: 'Standard',
    stayType: 'Standard hotel',
    rooms: Math.max(1, Math.ceil((params.travellers || 2) / 2)),
    roomSharing: 'Twin sharing',
    customNightlyRateInr: null,
    foodPreference: 'Pure vegetarian',
    foodTier: 'Standard meals',
    customFoodPerPersonPerDayInr: null,
    activities: params.includeTrekPackage === false
      ? ['Sightseeing', 'Local experiences', 'Local transportation']
      : ['Sightseeing', 'Trekking', 'Local transportation'],
    includeTrekPackage: params.includeTrekPackage ?? Boolean(params.selectedPackage),
    selectedPackageId: params.selectedPackage?.id,
    budgetAmountInr: 25000,
    budgetScope: 'per-person',
  };
  return calculateDetailedBudgetAmounts(defaultPrefs, params.selectedPackage);
}

export function calculateTripDurationDays(departureDate: string, returnDate: string): number {
  const start = new Date(departureDate);
  const end = new Date(returnDate);
  if (Number.isNaN(start.getTime()) || Number.isNaN(end.getTime())) {
    return 5;
  }
  const diffMs = end.getTime() - start.getTime();
  const days = Math.round(diffMs / (1000 * 60 * 60 * 24)) + 1;
  return Math.max(1, Math.min(21, days));
}
