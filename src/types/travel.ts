export type DifficultyLevel = 'Easy' | 'Easy-Moderate' | 'Moderate' | 'Moderate-Difficult';

export type DataBadgeType = 'SAMPLE DATA' | 'ESTIMATE' | 'VERIFIED LINK';

export type PlanningMode = 'destination' | 'trek' | 'combined';

export type BudgetCategoryKey =
  | 'outboundTransport'
  | 'returnTransport'
  | 'localTransport'
  | 'accommodation'
  | 'food'
  | 'trekPackage'
  | 'adventureActivities'
  | 'sightseeingFees'
  | 'shoppingMisc'
  | 'contingency';

// Legacy 8-category key kept solely for backward compatibility with saved expense records
export type LegacyExpenseCategoryKey =
  | 'transportation'
  | 'trekPackage'
  | 'accommodation'
  | 'food'
  | 'localTransport'
  | 'activities'
  | 'miscellaneous'
  | 'contingency';

export type ExpenseCategoryKey = BudgetCategoryKey | LegacyExpenseCategoryKey;

export type TravelInterest =
  | 'Mountains'
  | 'Beaches'
  | 'Sightseeing'
  | 'Adventure'
  | 'Nature'
  | 'Historical places'
  | 'Relaxation'
  | 'Shopping'
  | 'Local food'
  | 'Food'
  | 'Trekking'
  | 'Photography'
  | 'Culture';

export type TransportModePreference =
  | 'Bus'
  | 'Train'
  | 'Flight'
  | 'Private cab'
  | 'Self-drive'
  | 'Flexible';

export type TravelComfortLevel = 'Budget' | 'Standard' | 'Premium / Luxury';

export type StayTypePreference =
  | 'Hostel / Dormitory'
  | 'Budget hotel'
  | 'Standard hotel'
  | 'Premium hotel'
  | 'Luxury hotel'
  | 'Homestay'
  | 'Camp';

export type FoodPreference =
  | 'Pure vegetarian'
  | 'Vegetarian with vegan preference'
  | 'Non-vegetarian'
  | 'No specific preference'
  | 'Vegetarian'
  | 'Vegan'
  | 'Jain'
  | 'Local Specialties';

export type FoodBudgetTier = 'Budget meals' | 'Standard meals' | 'Premium dining' | 'Custom';

export type BudgetActivityOption =
  | 'Sightseeing'
  | 'Trekking'
  | 'Adventure activities'
  | 'Local experiences'
  | 'Shopping'
  | 'Relaxation'
  | 'Local transportation';

export type AccommodationPreference =
  | 'Hostel'
  | 'Homestay'
  | 'Standard Hotel'
  | 'Premium Hotel'
  | 'Base Camp';

export type NavigationPage =
  | 'dashboard'
  | 'recommendations'
  | 'destinations'
  | 'trek-planner'
  | 'planner'
  | 'compare'
  | 'budget'
  | 'packages'
  | 'stays'
  | 'transport'
  | 'my-trips'
  | 'analytics'
  | 'assistant'
  | 'explorer';

export interface HubAttraction {
  id: string;
  name: string;
  category:
    | 'Popular Attraction'
    | 'Hidden Gem'
    | 'Nearby Sightseeing'
    | 'Local Food'
    | 'Activity';
  distanceFromCenter: string;
  estimatedTravelTime: string;
  estimatedFeeInr: number;
  bestTime: string;
  description: string;
  coordinates?: { lat: number; lng: number };
  dataLabel: DataBadgeType;
}

export interface TravelHub {
  id: string;
  name: string;
  state: string;
  region: string;
  imageUrl: string;
  summary: string;
  bestSeason: string;
  recommendedDays: number;
  coordinates: { lat: number; lng: number };
  startingEstimatePerPersonInr: number;
  linkedTrekIds: string[];
  tags?: string[];
  distanceFromJaipurKm?: number;
  approxTravelHours?: string;
  attractions: HubAttraction[];
  dataLabel: DataBadgeType;
  lastUpdated: string;
}

export interface Destination {
  id: string;
  hubId: string;
  name: string;
  region: string;
  state: string;
  baseTown: string;
  imageUrl: string;
  durationDays: number;
  trekDays: number;
  difficulty: DifficultyLevel;
  bestSeason: string;
  altitudeFt: number;
  altitudeM: number;
  distanceKm: number;
  coordinates: { lat: number; lng: number };
  startingEstimateInr: number;
  summary: string;
  highlights: string[];
  importantInfo: string[];
  permitsRequired: string;
  nearestRailhead: string;
  nearestAirport: string;
  fitnessLevel: string;
  dataLabel: DataBadgeType;
  lastUpdated: string;
}

export interface TrekPackage {
  id: string;
  destinationId: string;
  operatorName: string;
  packageName: string;
  pricePerPersonInr: number;
  durationDays: number;
  difficulty: DifficultyLevel;
  mealsIncluded: boolean;
  mealsSummary: string;
  accommodationIncluded: boolean;
  staySummary: string;
  transportIncluded: boolean;
  transportSummary: string;
  departureCity: string;
  pickupDropLocation: string;
  batchWindow: string;
  groupSizeRange: string;
  inclusions: string[];
  exclusions: string[];
  bookingUrl?: string;
  dataSource: string;
  dataLabel: DataBadgeType;
  lastUpdated: string;
}

export interface TransportOption {
  id: string;
  destinationId: string;
  mode: 'Bus' | 'Train' | 'Flight' | 'Cab' | 'Self-drive';
  departureCity: string;
  arrivalCity: string;
  estimatedFareInr: number;
  durationHours: string;
  provider: string;
  frequencyNote: string;
  bookingUrl?: string;
  dataSource: string;
  dataLabel: DataBadgeType;
  lastUpdated: string;
}

export interface Accommodation {
  id: string;
  destinationId: string;
  name: string;
  type: 'Hotel' | 'Hostel' | 'Homestay' | 'Camp';
  location: string;
  distanceFromTrailhead: string;
  imageUrl: string;
  standardPricePerNightInr: number;
  premiumPricePerNightInr: number;
  standardLabel: string;
  premiumLabel: string;
  maxOccupancy?: number;
  foodAvailable?: boolean;
  amenities: string[];
  bookingUrl?: string;
  dataSource: string;
  dataLabel: DataBadgeType;
  lastUpdated: string;
}

export interface LocalSpot {
  id: string;
  destinationId: string;
  name: string;
  category: 'Attraction' | 'Local Food' | 'Shop' | 'Hidden Gem' | 'Nearby Place';
  distanceFromBase: string;
  description: string;
  estimatedSpendInr: number;
  bestTime: string;
  dataSource: string;
  dataLabel: DataBadgeType;
}

export interface BudgetPlannerPreferences {
  startingCity: string;
  hubId: string;
  destinationId: string; // linked trek if trekking enabled
  departureDate: string;
  returnDate: string;
  durationDays: number;
  adults: number;
  children: number;
  transportMode: TransportModePreference;
  travelComfort: TravelComfortLevel;
  stayType: StayTypePreference;
  rooms: number;
  roomSharing: 'Twin sharing' | 'Single room' | 'Triple / Group' | 'Dorm bed';
  customNightlyRateInr: number | null;
  foodPreference: FoodPreference;
  foodTier: FoodBudgetTier;
  customFoodPerPersonPerDayInr: number | null;
  activities: BudgetActivityOption[];
  includeTrekPackage: boolean;
  selectedPackageId?: string;
  budgetAmountInr: number;
  budgetScope: 'group' | 'per-person';
}

export interface BudgetCategoryAmounts {
  outboundTransport: number;
  returnTransport: number;
  localTransport: number;
  accommodation: number;
  food: number;
  trekPackage: number;
  adventureActivities: number;
  sightseeingFees: number;
  shoppingMisc: number;
  contingency: number;
}

export interface BudgetOptimizationSuggestion {
  id: string;
  title: string;
  detail: string;
  estimatedSavingInr: number;
  actionType: 'stay-budget' | 'transport-bus' | 'transport-train' | 'food-budget' | 'trim-activities' | 'reduce-night';
}

export interface BudgetCalculationResult {
  categories: {
    key: BudgetCategoryKey;
    label: string;
    groupTotalInr: number;
    perPersonInr: number;
    sharePercent: number;
    sourceLabel: DataBadgeType;
  }[];
  totalGroupCostInr: number;
  totalPerPersonCostInr: number;
  costPerDayInr: number;
  effectiveGroupBudgetInr: number;
  totalBudgetInr: number;
  remainingBudgetInr: number;
  utilizationPercent: number;
  isOverBudget: boolean;
  statusLabel: 'Within Budget' | 'Near Limit' | 'Over Budget';
  travellers: number;
  durationDays: number;
  suggestions: BudgetOptimizationSuggestion[];
}

export interface ExpenseEntry {
  id: string;
  tripId: string;
  title: string;
  category: ExpenseCategoryKey;
  estimatedInr: number;
  actualInr: number;
  paidBy: string;
  scope?: 'group' | 'individual';
  date: string;
  notes?: string;
  createdAt: string;
}

export interface ItineraryDay {
  dayNumber: number;
  title: string;
  dayType?: 'transit' | 'sightseeing' | 'trek' | 'leisure';
  durationHours?: string;
  morning: string;
  afternoon: string;
  evening: string;
  placesToVisit: string[];
  transportationSuggestion: string;
  foodSuggestion: string;
  estimatedDailyExpenseInr: number;
  practicalNotes: string;
}

export interface GeneratedItinerary {
  id: string;
  destinationId: string;
  hubId?: string;
  mode?: PlanningMode;
  tripTitle: string;
  overview: string;
  generatedAt: string;
  source: 'gemini-ai' | 'sample-template';
  disclaimer: string;
  budgetAssessment: string;
  days: ItineraryDay[];
}

export interface TripPlanInput {
  mode: PlanningMode;
  startingCity: string;
  hubId: string;
  destinationId: string;
  departureDate: string;
  returnDate: string;
  travellers: number;
  adults: number;
  children: number;
  totalBudgetInr: number;
  interests: TravelInterest[];
  selectedAttractionIds: string[];
  foodPreference: FoodPreference;
  accommodationPreference: AccommodationPreference;
  selectedPackageId?: string;
  selectedTransportId?: string;
  selectedAccommodationId?: string;
  roomCategory?: 'Standard' | 'Premium';
}

export interface SavedTrip {
  id: string;
  name: string;
  input: TripPlanInput;
  budget: BudgetCategoryAmounts;
  budgetPreferences?: BudgetPlannerPreferences;
  totalEstimatedInr: number;
  itinerary?: GeneratedItinerary;
  createdAt: string;
  updatedAt: string;
  dataLabel: DataBadgeType;
}

export interface AIDestinationRecommendation {
  destinationId: string;
  destinationName: string;
  fitSummary: string;
  estimatedTotalPerPersonInr: number;
  whyItMatches: string[];
  tradeOffs: string;
}

export interface AIBudgetExplanation {
  summary: string;
  keyDrivers: string[];
  savingSuggestions: string[];
  alternativeDestinationIds: string[];
  disclaimer: string;
}

export interface ChatAction {
  type: 'add_place' | 'remove_place' | 'set_budget_per_person' | 'switch_stay_type';
  dayNumber?: number;
  placeName?: string;
  budgetPerPersonInr?: number;
  stayType?: StayTypePreference;
  summary: string;
}

export interface ChatMessage {
  id: string;
  role: 'user' | 'assistant';
  text: string;
  timestamp: string;
  groundingNote?: string;
  appliedAction?: ChatAction;
  isError?: boolean;
}

export interface FavouriteItem {
  id: string;
  hubId: string;
  hubName: string;
  name: string;
  category: HubAttraction['category'];
  distanceFromCenter: string;
  estimatedFeeInr: number;
  savedAt: string;
}

export interface WeatherForecastDay {
  date: string;
  tempMinC: number;
  tempMaxC: number;
  precipitationProb: number;
  condition: string;
}

export interface WeatherReport {
  locationName: string;
  available: boolean;
  source: 'open-meteo' | 'unavailable';
  message?: string;
  current?: {
    tempC: number;
    windKmh: number;
    condition: string;
    humidityPercent?: number;
  };
  forecast: WeatherForecastDay[];
  travelAdvisory: string;
  updatedAt: string;
}

export interface TripComparisonAIResponse {
  preferenceMatchSummary: string;
  budgetFriendlyOption: string;
  activityFitComparison: string;
  tradeOffs: string[];
  disclaimer: string;
}

export interface AppDataBundle {
  travelHubs: TravelHub[];
  destinations: Destination[];
  trekPackages: TrekPackage[];
  transportOptions: TransportOption[];
  accommodations: Accommodation[];
  localSpots: LocalSpot[];
  disclaimer: string;
  persistenceMode: 'local-demo' | 'firestore';
}
