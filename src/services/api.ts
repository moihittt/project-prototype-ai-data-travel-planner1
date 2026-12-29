import type {
  AIBudgetExplanation,
  AIDestinationRecommendation,
  AppDataBundle,
  BudgetCategoryAmounts,
  ChatAction,
  ChatMessage,
  GeneratedItinerary,
  ItineraryDay,
  TripComparisonAIResponse,
  TripPlanInput,
  WeatherReport,
} from '../types/travel';

class ApiError extends Error {
  code?: string;
  status: number;
  constructor(message: string, status: number, code?: string) {
    super(message);
    this.status = status;
    this.code = code;
  }
}

async function requestJson<T>(url: string, options?: RequestInit): Promise<T> {
  const response = await fetch(url, {
    headers: { 'Content-Type': 'application/json' },
    ...options,
  });

  const payload = await response.json().catch(() => ({}));
  if (!response.ok) {
    throw new ApiError(
      payload.error || `Request failed with status ${response.status}`,
      response.status,
      payload.code
    );
  }
  return payload as T;
}

export const api = {
  getHealth: () =>
    requestJson<{
      ok: boolean;
      aiConfigured: boolean;
      dataUpdatedAt: string;
      persistenceMode: string;
    }>('/api/health'),

  getBootstrapData: () => requestJson<AppDataBundle>('/api/data/bootstrap'),

  getWeather: (params: { lat: number; lng: number; name: string; start?: string; end?: string }) => {
    const query = new URLSearchParams({
      lat: String(params.lat),
      lng: String(params.lng),
      name: params.name,
    });
    if (params.start) query.set('start', params.start);
    if (params.end) query.set('end', params.end);
    return requestJson<WeatherReport>(`/api/weather?${query.toString()}`);
  },

  getRecommendations: (body: {
    startingCity: string;
    budgetPerPersonInr: number;
    durationDays: number;
    travellers: number;
    interests: string[];
    preferredSeason?: string;
  }) =>
    requestJson<{
      recommendations: AIDestinationRecommendation[];
      overallAdvice: string;
      source: string;
      disclaimer: string;
    }>('/api/ai/recommendations', {
      method: 'POST',
      body: JSON.stringify(body),
    }),

  generateItinerary: (body: TripPlanInput & { customInstruction?: string }) =>
    requestJson<GeneratedItinerary>('/api/ai/itinerary', {
      method: 'POST',
      body: JSON.stringify(body),
    }),

  regenerateDay: (body: {
    hubId: string;
    destinationId: string;
    mode: 'destination' | 'trek' | 'combined';
    dayNumber: number;
    currentTitle: string;
    instruction?: string;
    foodPreference?: string;
  }) =>
    requestJson<ItineraryDay>('/api/ai/itinerary-day', {
      method: 'POST',
      body: JSON.stringify(body),
    }),

  compareTripsAI: (body: {
    optionA: {
      name: string;
      type: 'hub' | 'trek';
      totalGroupCostInr: number;
      perPersonCostInr: number;
      durationDays: number;
      difficulty?: string;
      attractionsCount: number;
      budgetSuitability: string;
    };
    optionB: {
      name: string;
      type: 'hub' | 'trek';
      totalGroupCostInr: number;
      perPersonCostInr: number;
      durationDays: number;
      difficulty?: string;
      attractionsCount: number;
      budgetSuitability: string;
    };
    userPreferences: {
      totalBudgetInr: number;
      durationDays: number;
      travellers: number;
      interests: string[];
    };
  }) =>
    requestJson<TripComparisonAIResponse>('/api/ai/compare', {
      method: 'POST',
      body: JSON.stringify(body),
    }),

  explainBudget: (body: {
    destinationId: string;
    hubId?: string;
    startingCity: string;
    travellers: number;
    durationDays: number;
    totalBudgetInr: number;
    amounts: BudgetCategoryAmounts;
  }) =>
    requestJson<AIBudgetExplanation>('/api/ai/budget-explain', {
      method: 'POST',
      body: JSON.stringify(body),
    }),

  sendChatMessage: (body: {
    message: string;
    history: Pick<ChatMessage, 'role' | 'text'>[];
    activeContext?: {
      destinationId?: string;
      hubId?: string;
      mode?: string;
      startingCity?: string;
      travellers?: number;
      totalBudgetInr?: number;
      estimatedCostInr?: number;
      itinerarySummary?: string;
      itineraryDaysCount?: number;
    };
  }) =>
    requestJson<{ reply: string; action: ChatAction | null; groundingNote: string }>('/api/ai/chat', {
      method: 'POST',
      body: JSON.stringify(body),
    }),
};
