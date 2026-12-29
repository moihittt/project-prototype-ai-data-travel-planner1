import { useEffect, useMemo, useState } from 'react';
import { AppShell } from './components/AppShell';
import {
  ACCOMMODATIONS,
  DESTINATIONS,
  LOCAL_SPOTS,
  TRANSPORT_OPTIONS,
  TREK_PACKAGES,
} from './data/seedData';
import { TRAVEL_HUBS } from './data/travelHubs';
import { useTheme } from './hooks/useTheme';
import { AnalyticsPage } from './pages/AnalyticsPage';
import { AssistantPage } from './pages/AssistantPage';
import { BudgetPage } from './pages/BudgetPage';
import { CompareTripsPage } from './pages/CompareTripsPage';
import { DashboardPage } from './pages/DashboardPage';
import { DestinationsPage } from './pages/DestinationsPage';
import { LocalExplorerPage } from './pages/LocalExplorerPage';
import { MyTripsPage } from './pages/MyTripsPage';
import { PackagesPage } from './pages/PackagesPage';
import { RecommendationsPage } from './pages/RecommendationsPage';
import { StaysPage } from './pages/StaysPage';
import { TransportPage } from './pages/TransportPage';
import { TrekPlannerPage } from './pages/TrekPlannerPage';
import { TripPlannerPage } from './pages/TripPlannerPage';
import { api } from './services/api';
import { isFirebaseConfigured, localStore } from './services/storage';
import type {
  Accommodation,
  AppDataBundle,
  BudgetCategoryAmounts,
  BudgetCategoryKey,
  BudgetOptimizationSuggestion,
  BudgetPlannerPreferences,
  ChatAction,
  ExpenseEntry,
  FavouriteItem,
  GeneratedItinerary,
  NavigationPage,
  SavedTrip,
  TransportOption,
  TrekPackage,
  TripPlanInput,
} from './types/travel';
import {
  calculateBudget,
  calculateDetailedBudgetAmounts,
  calculateTripDurationDays,
} from './utils/budget';

const DEFAULT_PREFS: BudgetPlannerPreferences = {
  startingCity: 'Jaipur',
  hubId: 'manali',
  destinationId: 'hampta-pass',
  departureDate: '2027-06-18',
  returnDate: '2027-06-23',
  durationDays: 6,
  adults: 2,
  children: 0,
  transportMode: 'Bus',
  travelComfort: 'Standard',
  stayType: 'Standard hotel',
  rooms: 1,
  roomSharing: 'Twin sharing',
  customNightlyRateInr: null,
  foodPreference: 'Pure vegetarian',
  foodTier: 'Standard meals',
  customFoodPerPersonPerDayInr: null,
  activities: ['Sightseeing', 'Trekking', 'Local transportation'],
  includeTrekPackage: true,
  selectedPackageId: 'pkg-hampta-essential',
  budgetAmountInr: 25000,
  budgetScope: 'per-person',
};

const DEFAULT_TRIP_INPUT: TripPlanInput = {
  mode: 'combined',
  startingCity: 'Jaipur',
  hubId: 'manali',
  destinationId: 'hampta-pass',
  departureDate: '2027-06-18',
  returnDate: '2027-06-23',
  travellers: 2,
  adults: 2,
  children: 0,
  totalBudgetInr: 50000,
  interests: ['Sightseeing', 'Trekking', 'Local food'],
  selectedAttractionIds: ['man-solang', 'man-atal', 'man-old', 'man-hadimba'],
  foodPreference: 'Pure vegetarian',
  accommodationPreference: 'Standard Hotel',
  selectedPackageId: 'pkg-hampta-essential',
  selectedTransportId: 'tr-hampta-bus',
  selectedAccommodationId: 'acc-manali-hotel',
  roomCategory: 'Standard',
};

export default function App() {
  const { theme, toggleTheme } = useTheme();
  const [activePage, setActivePage] = useState<NavigationPage>('dashboard');
  const [comparePair, setComparePair] = useState<[string, string] | null>(null);
  const [dataBundle, setDataBundle] = useState<AppDataBundle>({
    travelHubs: TRAVEL_HUBS,
    destinations: DESTINATIONS,
    trekPackages: TREK_PACKAGES,
    transportOptions: TRANSPORT_OPTIONS,
    accommodations: ACCOMMODATIONS,
    localSpots: LOCAL_SPOTS,
    disclaimer:
      'All fares, operators, and stay listings in this starter dataset are SAMPLE DATA.',
    persistenceMode: isFirebaseConfigured() ? 'firestore' : 'local-demo',
  });

  const [tripInput, setTripInput] = useState<TripPlanInput>(DEFAULT_TRIP_INPUT);
  const [budgetPrefs, setBudgetPrefs] = useState<BudgetPlannerPreferences>(DEFAULT_PREFS);
  const [budgetAmounts, setBudgetAmounts] = useState<BudgetCategoryAmounts>(() =>
    calculateDetailedBudgetAmounts(
      DEFAULT_PREFS,
      TREK_PACKAGES.find((p) => p.id === DEFAULT_PREFS.selectedPackageId)
    )
  );

  const [savedTrips, setSavedTrips] = useState<SavedTrip[]>(() => localStore.loadTrips());
  const [expenses, setExpenses] = useState<ExpenseEntry[]>(() => localStore.loadExpenses());
  const [itineraries, setItineraries] = useState<Record<string, GeneratedItinerary>>(() =>
    localStore.loadItineraries()
  );
  const [favourites, setFavourites] = useState<FavouriteItem[]>(() =>
    localStore.loadFavourites()
  );
  const [activeTripId, setActiveTripId] = useState<string>('trip-sample-manali-combo');
  const [toast, setToast] = useState<string | null>(null);

  const showToast = (message: string) => {
    setToast(message);
    setTimeout(() => setToast(null), 2800);
  };

  useEffect(() => {
    let active = true;
    api
      .getBootstrapData()
      .then((bundle) => {
        if (!active) return;
        setDataBundle({
          ...bundle,
          travelHubs: bundle.travelHubs?.length ? bundle.travelHubs : TRAVEL_HUBS,
          persistenceMode: isFirebaseConfigured() ? 'firestore' : 'local-demo',
        });
      })
      .catch(() => {
        // Fallback to local seed bundle
      });
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    localStore.saveTrips(savedTrips);
  }, [savedTrips]);

  useEffect(() => {
    localStore.saveExpenses(expenses);
  }, [expenses]);

  useEffect(() => {
    localStore.saveItineraries(itineraries);
  }, [itineraries]);

  useEffect(() => {
    localStore.saveFavourites(favourites);
  }, [favourites]);

  const activeHub = useMemo(
    () =>
      dataBundle.travelHubs.find((h) => h.id === tripInput.hubId) ??
      dataBundle.travelHubs[0],
    [dataBundle.travelHubs, tripInput.hubId]
  );

  const activeDestination = useMemo(
    () =>
      dataBundle.destinations.find((d) => d.id === tripInput.destinationId) ??
      dataBundle.destinations[0],
    [dataBundle.destinations, tripInput.destinationId]
  );

  const totalBudgetGroupInr = useMemo(() => {
    const pax = Math.max(1, budgetPrefs.adults + budgetPrefs.children);
    return budgetPrefs.budgetScope === 'per-person'
      ? budgetPrefs.budgetAmountInr * pax
      : budgetPrefs.budgetAmountInr;
  }, [budgetPrefs]);

  const budgetCalc = useMemo(
    () =>
      calculateBudget(
        budgetAmounts,
        totalBudgetGroupInr,
        budgetPrefs.adults + budgetPrefs.children,
        budgetPrefs.durationDays,
        budgetPrefs
      ),
    [budgetAmounts, totalBudgetGroupInr, budgetPrefs]
  );

  const activeItineraryKey = `${tripInput.hubId}:${tripInput.mode}:${tripInput.destinationId}`;
  const activeItinerary = itineraries[activeItineraryKey] ?? null;

  const recalculateFromPrefs = (nextPrefs: BudgetPlannerPreferences) => {
    const selectedPkg = dataBundle.trekPackages.find(
      (p) => p.id === nextPrefs.selectedPackageId && p.destinationId === nextPrefs.destinationId
    );
    const nextAmounts = calculateDetailedBudgetAmounts(nextPrefs, selectedPkg);
    setBudgetAmounts(nextAmounts);
  };

  const handleUpdateBudgetPrefs = (nextPrefs: BudgetPlannerPreferences) => {
    setBudgetPrefs(nextPrefs);
    recalculateFromPrefs(nextPrefs);
    const pax = Math.max(1, nextPrefs.adults + nextPrefs.children);
    const effectiveGroup =
      nextPrefs.budgetScope === 'per-person'
        ? nextPrefs.budgetAmountInr * pax
        : nextPrefs.budgetAmountInr;
    setTripInput((prev) => ({
      ...prev,
      startingCity: nextPrefs.startingCity,
      hubId: nextPrefs.hubId,
      destinationId: nextPrefs.destinationId,
      departureDate: nextPrefs.departureDate,
      returnDate: nextPrefs.returnDate,
      travellers: pax,
      adults: nextPrefs.adults,
      children: nextPrefs.children,
      totalBudgetInr: effectiveGroup,
      foodPreference: nextPrefs.foodPreference,
      selectedPackageId: nextPrefs.selectedPackageId,
      mode: nextPrefs.includeTrekPackage ? (prev.mode === 'destination' ? 'combined' : prev.mode) : 'destination',
    }));
  };

  const handleSelectHub = (hubId: string, navigateTo?: NavigationPage) => {
    const hub = dataBundle.travelHubs.find((h) => h.id === hubId) ?? dataBundle.travelHubs[0];
    const nextTrekId = hub.linkedTrekIds[0] ?? tripInput.destinationId;
    const firstPkg = dataBundle.trekPackages.find((p) => p.destinationId === nextTrekId);
    const nextInput: TripPlanInput = {
      ...tripInput,
      hubId: hub.id,
      destinationId: nextTrekId,
      selectedAttractionIds: hub.attractions.slice(0, 4).map((a) => a.id),
      selectedPackageId: firstPkg?.id,
    };
    const nextPrefs: BudgetPlannerPreferences = {
      ...budgetPrefs,
      hubId: hub.id,
      destinationId: nextTrekId,
      selectedPackageId: firstPkg?.id,
    };
    setTripInput(nextInput);
    setBudgetPrefs(nextPrefs);
    recalculateFromPrefs(nextPrefs);
    if (navigateTo) setActivePage(navigateTo);
  };

  const handleSelectDestination = (destinationId: string, navigateTo?: NavigationPage) => {
    const trek = dataBundle.destinations.find((d) => d.id === destinationId);
    const nextHubId = trek?.hubId ?? tripInput.hubId;
    const firstPkg = dataBundle.trekPackages.find((p) => p.destinationId === destinationId);
    const firstTr = dataBundle.transportOptions.find((t) => t.destinationId === destinationId);
    const firstAcc = dataBundle.accommodations.find((a) => a.destinationId === destinationId);

    const nextInput: TripPlanInput = {
      ...tripInput,
      hubId: nextHubId,
      destinationId,
      selectedPackageId: firstPkg?.id,
      selectedTransportId: firstTr?.id,
      selectedAccommodationId: firstAcc?.id,
    };
    const nextPrefs: BudgetPlannerPreferences = {
      ...budgetPrefs,
      hubId: nextHubId,
      destinationId,
      selectedPackageId: firstPkg?.id,
      includeTrekPackage: true,
    };
    setTripInput(nextInput);
    setBudgetPrefs(nextPrefs);
    recalculateFromPrefs(nextPrefs);
    if (navigateTo) setActivePage(navigateTo);
  };

  const handleUpdateTripInput = (next: TripPlanInput) => {
    setTripInput(next);
    const days = calculateTripDurationDays(next.departureDate, next.returnDate);
    const pax = Math.max(1, next.travellers);
    const nextPrefs: BudgetPlannerPreferences = {
      ...budgetPrefs,
      startingCity: next.startingCity,
      hubId: next.hubId,
      destinationId: next.destinationId,
      departureDate: next.departureDate,
      returnDate: next.returnDate,
      durationDays: days,
      adults: next.adults || pax,
      children: next.children || 0,
      includeTrekPackage: next.mode !== 'destination',
      selectedPackageId: next.selectedPackageId,
      budgetAmountInr:
        budgetPrefs.budgetScope === 'per-person'
          ? Math.round(next.totalBudgetInr / pax)
          : next.totalBudgetInr,
    };
    setBudgetPrefs(nextPrefs);
    recalculateFromPrefs(nextPrefs);
  };

  const handleApplyPackage = (pkg: TrekPackage) => {
    const trek = dataBundle.destinations.find((d) => d.id === pkg.destinationId);
    const nextPrefs: BudgetPlannerPreferences = {
      ...budgetPrefs,
      hubId: trek?.hubId ?? budgetPrefs.hubId,
      destinationId: pkg.destinationId,
      selectedPackageId: pkg.id,
      includeTrekPackage: true,
    };
    setBudgetPrefs(nextPrefs);
    setTripInput((prev) => ({
      ...prev,
      hubId: trek?.hubId ?? prev.hubId,
      destinationId: pkg.destinationId,
      selectedPackageId: pkg.id,
      mode: prev.mode === 'destination' ? 'combined' : prev.mode,
    }));
    recalculateFromPrefs(nextPrefs);
    showToast(`Applied "${pkg.packageName}" to your budget.`);
  };

  const handleApplyTransport = (opt: TransportOption) => {
    const modePref: BudgetPlannerPreferences['transportMode'] =
      opt.mode === 'Cab' ? 'Private cab' : opt.mode;
    const nextPrefs: BudgetPlannerPreferences = {
      ...budgetPrefs,
      transportMode: modePref,
    };
    setBudgetPrefs(nextPrefs);
    setTripInput((prev) => ({ ...prev, selectedTransportId: opt.id }));
    recalculateFromPrefs(nextPrefs);
    showToast(`Switched transport estimate to ${opt.mode}.`);
  };

  const handleApplyStay = (stay: Accommodation, roomCategory: 'Standard' | 'Premium') => {
    const nightly =
      roomCategory === 'Premium' ? stay.premiumPricePerNightInr : stay.standardPricePerNightInr;
    const stayType: BudgetPlannerPreferences['stayType'] =
      stay.type === 'Hostel'
        ? 'Hostel / Dormitory'
        : stay.type === 'Homestay'
          ? 'Homestay'
          : stay.type === 'Camp'
            ? 'Camp'
            : roomCategory === 'Premium'
              ? 'Premium hotel'
              : 'Standard hotel';
    const nextPrefs: BudgetPlannerPreferences = {
      ...budgetPrefs,
      stayType,
      customNightlyRateInr: nightly,
    };
    setBudgetPrefs(nextPrefs);
    setTripInput((prev) => ({ ...prev, selectedAccommodationId: stay.id, roomCategory }));
    recalculateFromPrefs(nextPrefs);
    showToast(`Applied ${stay.name} (${roomCategory}) to your budget.`);
  };

  const handleApplyOptimization = (suggestion: BudgetOptimizationSuggestion) => {
    let nextPrefs = { ...budgetPrefs };
    if (suggestion.actionType === 'stay-budget') {
      nextPrefs.stayType = 'Budget hotel';
      nextPrefs.customNightlyRateInr = null;
    } else if (suggestion.actionType === 'transport-train') {
      nextPrefs.transportMode = 'Train';
      nextPrefs.travelComfort = 'Standard';
    } else if (suggestion.actionType === 'food-budget') {
      nextPrefs.foodTier = 'Budget meals';
    } else if (suggestion.actionType === 'trim-activities') {
      nextPrefs.activities = nextPrefs.activities.filter(
        (a) => a !== 'Adventure activities' && a !== 'Shopping'
      );
    } else if (suggestion.actionType === 'reduce-night') {
      nextPrefs.durationDays = Math.max(2, nextPrefs.durationDays - 1);
    }
    handleUpdateBudgetPrefs(nextPrefs);
    showToast(`Applied optimization: ${suggestion.title}`);
  };

  const handleChangeBudgetAmount = (key: BudgetCategoryKey, value: number) => {
    setBudgetAmounts((prev) => ({ ...prev, [key]: value }));
  };

  const handleSaveTrip = (customName?: string) => {
    const trip: SavedTrip = {
      id: `trip-${Date.now()}`,
      name: customName || `${tripInput.startingCity} to ${activeHub.name}`,
      input: { ...tripInput },
      budget: { ...budgetAmounts },
      budgetPreferences: { ...budgetPrefs },
      totalEstimatedInr: budgetCalc.totalGroupCostInr,
      itinerary: activeItinerary || undefined,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
      dataLabel: 'SAMPLE DATA',
    };
    setSavedTrips((prev) => [trip, ...prev]);
    setActiveTripId(trip.id);
    showToast('Trip saved to My Trips.');
  };

  const handleLoadSavedTrip = (trip: SavedTrip) => {
    setTripInput(trip.input);
    if (trip.budgetPreferences) {
      setBudgetPrefs(trip.budgetPreferences);
    }
    if (trip.budget && 'outboundTransport' in trip.budget) {
      setBudgetAmounts(trip.budget);
    } else {
      recalculateFromPrefs(trip.budgetPreferences || budgetPrefs);
    }
    setActiveTripId(trip.id);
    if (trip.itinerary) {
      const key = `${trip.input.hubId}:${trip.input.mode}:${trip.input.destinationId}`;
      setItineraries((prev) => ({ ...prev, [key]: trip.itinerary! }));
    }
    setActivePage('planner');
    showToast(`Loaded "${trip.name}".`);
  };

  const handleRenameTrip = (tripId: string, newName: string) => {
    setSavedTrips((prev) =>
      prev.map((t) =>
        t.id === tripId ? { ...t, name: newName, updatedAt: new Date().toISOString() } : t
      )
    );
    showToast('Trip renamed.');
  };

  const handleDeleteSavedTrip = (tripId: string) => {
    setSavedTrips((prev) => prev.filter((t) => t.id !== tripId));
    showToast('Saved trip removed.');
  };

  const handleSetItinerary = (itinerary: GeneratedItinerary) => {
    const key = `${itinerary.hubId || tripInput.hubId}:${itinerary.mode || tripInput.mode}:${itinerary.destinationId}`;
    setItineraries((prev) => ({ ...prev, [key]: itinerary }));
  };

  const handleAddExpense = (entry: Omit<ExpenseEntry, 'id' | 'createdAt'>) => {
    setExpenses((prev) => [
      { ...entry, id: `exp-${Date.now()}`, createdAt: new Date().toISOString() },
      ...prev,
    ]);
    showToast('Expense added.');
  };

  const handleUpdateExpense = (updated: ExpenseEntry) => {
    setExpenses((prev) => prev.map((e) => (e.id === updated.id ? updated : e)));
    showToast('Expense updated.');
  };

  const handleDeleteExpense = (id: string) => {
    setExpenses((prev) => prev.filter((e) => e.id !== id));
    showToast('Expense deleted.');
  };

  const handleUpdateSavedTrip = (
    tripId: string,
    patch: { name?: string; departureDate?: string; returnDate?: string }
  ) => {
    setSavedTrips((prev) =>
      prev.map((t) =>
        t.id === tripId
          ? {
              ...t,
              name: patch.name ?? t.name,
              input: {
                ...t.input,
                departureDate: patch.departureDate ?? t.input.departureDate,
                returnDate: patch.returnDate ?? t.input.returnDate,
              },
              updatedAt: new Date().toISOString(),
            }
          : t
      )
    );
    showToast('Trip details updated.');
  };

  const handleToggleFavourite = (item: Omit<FavouriteItem, 'savedAt'>) => {
    setFavourites((prev) => {
      const exists = prev.some((f) => f.id === item.id);
      if (exists) {
        showToast(`Removed ${item.name} from favourites.`);
        return prev.filter((f) => f.id !== item.id);
      }
      showToast(`Saved ${item.name} to favourites.`);
      return [{ ...item, savedAt: new Date().toISOString() }, ...prev];
    });
  };

  const handleRemoveFavourite = (id: string) => {
    setFavourites((prev) => prev.filter((f) => f.id !== id));
    showToast('Removed from favourites.');
  };

  const handleApplyChatAction = (action: ChatAction) => {
    if (action.type === 'set_budget_per_person' && action.budgetPerPersonInr) {
      const nextPrefs: BudgetPlannerPreferences = {
        ...budgetPrefs,
        budgetScope: 'per-person',
        budgetAmountInr: Math.max(1000, Math.round(action.budgetPerPersonInr)),
      };
      handleUpdateBudgetPrefs(nextPrefs);
      showToast(action.summary);
      return;
    }

    if (action.type === 'switch_stay_type' && action.stayType) {
      const nextPrefs: BudgetPlannerPreferences = {
        ...budgetPrefs,
        stayType: action.stayType,
        customNightlyRateInr: null,
      };
      handleUpdateBudgetPrefs(nextPrefs);
      showToast(action.summary);
      return;
    }

    if (action.type === 'add_place' && action.placeName) {
      const targetDay = Math.max(1, action.dayNumber || 1);
      setItineraries((prev) => {
        const existing = prev[activeItineraryKey];
        if (!existing) {
          const starter: GeneratedItinerary = {
            id: `itin-${Date.now()}`,
            destinationId: tripInput.destinationId,
            hubId: tripInput.hubId,
            mode: tripInput.mode,
            tripTitle: `${activeHub.name} Custom Plan`,
            overview: `Starter itinerary created by AI Travel Assistant so "${action.placeName}" could be scheduled.`,
            generatedAt: new Date().toISOString(),
            source: 'sample-template',
            disclaimer: 'SAMPLE DATA starter schedule — generate a full AI itinerary anytime.',
            budgetAssessment: 'Aligned with your current deterministic budget calculator.',
            days: Array.from({ length: Math.max(targetDay, 2) }, (_, i) => ({
              dayNumber: i + 1,
              title: i + 1 === targetDay ? `Exploring ${action.placeName}` : `${activeHub.name} Day ${i + 1}`,
              dayType: 'sightseeing',
              morning:
                i + 1 === targetDay
                  ? `Visit ${action.placeName} early for clearer views.`
                  : `Local exploration around ${activeHub.name}.`,
              afternoon: 'Regional lunch and scenic viewpoints.',
              evening: 'Relax at the base town market or cafe.',
              placesToVisit: i + 1 === targetDay ? [action.placeName!] : [activeHub.name],
              transportationSuggestion: 'Local taxi or shared cab',
              foodSuggestion: tripInput.foodPreference,
              estimatedDailyExpenseInr: 1800,
              practicalNotes: 'Adjust timing anytime in AI Trip Planner.',
            })),
          };
          return { ...prev, [activeItineraryKey]: starter };
        }
        const hasDay = existing.days.some((d) => d.dayNumber === targetDay);
        const nextDays = hasDay
          ? existing.days.map((d) =>
              d.dayNumber === targetDay && !d.placesToVisit.includes(action.placeName!)
                ? { ...d, placesToVisit: [...d.placesToVisit, action.placeName!] }
                : d
            )
          : [
              ...existing.days,
              {
                dayNumber: existing.days.length + 1,
                title: `Exploring ${action.placeName}`,
                dayType: 'sightseeing' as const,
                morning: `Visit ${action.placeName}.`,
                afternoon: 'Local lunch and leisurely walk.',
                evening: 'Return to base stay.',
                placesToVisit: [action.placeName!],
                transportationSuggestion: 'Local taxi',
                foodSuggestion: tripInput.foodPreference,
                estimatedDailyExpenseInr: 1800,
                practicalNotes: 'Added via AI Travel Assistant.',
              },
            ];
        return { ...prev, [activeItineraryKey]: { ...existing, days: nextDays } };
      });
      showToast(action.summary);
      return;
    }

    if (action.type === 'remove_place' && action.placeName) {
      const target = action.placeName.toLowerCase();
      setItineraries((prev) => {
        const existing = prev[activeItineraryKey];
        if (!existing) return prev;
        const nextDays = existing.days.map((d) =>
          !action.dayNumber || d.dayNumber === action.dayNumber
            ? {
                ...d,
                placesToVisit: d.placesToVisit.filter((p) => !p.toLowerCase().includes(target)),
              }
            : d
        );
        return { ...prev, [activeItineraryKey]: { ...existing, days: nextDays } };
      });
      showToast(action.summary);
    }
  };

  return (
    <AppShell
      activePage={activePage}
      onNavigate={setActivePage}
      persistenceMode={dataBundle.persistenceMode}
      activeHubName={activeHub.name}
      activeDestinationName={activeDestination.name}
      theme={theme}
      onToggleTheme={toggleTheme}
    >
      {toast && (
        <div
          role="status"
          className="fixed bottom-5 right-5 z-50 px-4 py-2.5 rounded-lg bg-[#14362B] text-white text-xs font-medium shadow-lg"
        >
          {toast}
        </div>
      )}

      {activePage === 'dashboard' && (
        <DashboardPage
          travelHubs={dataBundle.travelHubs}
          destinations={dataBundle.destinations}
          savedTrips={savedTrips}
          activeBudgetCalc={budgetCalc}
          activeDestination={activeDestination}
          activeHub={activeHub}
          travellers={tripInput.travellers}
          onSelectHub={handleSelectHub}
          onSelectDestination={handleSelectDestination}
          onLoadSavedTrip={handleLoadSavedTrip}
          onDeleteSavedTrip={handleDeleteSavedTrip}
          onNavigate={setActivePage}
        />
      )}

      {activePage === 'recommendations' && (
        <RecommendationsPage
          travelHubs={dataBundle.travelHubs}
          destinations={dataBundle.destinations}
          startingCity={tripInput.startingCity}
          travellers={tripInput.travellers}
          totalBudgetInr={totalBudgetGroupInr}
          onSelectHub={handleSelectHub}
          onComparePair={(idA, idB) => {
            setComparePair([idA, idB]);
            setActivePage('compare');
          }}
        />
      )}

      {activePage === 'destinations' && (
        <DestinationsPage
          travelHubs={dataBundle.travelHubs}
          destinations={dataBundle.destinations}
          packages={dataBundle.trekPackages}
          tripInput={tripInput}
          onUpdateTripInput={handleUpdateTripInput}
          onSelectHub={(id) => handleSelectHub(id)}
          onSelectTrekForPackages={(trekId) => handleSelectDestination(trekId, 'trek-planner')}
          onSetItinerary={handleSetItinerary}
          onSaveTrip={handleSaveTrip}
          onNavigate={setActivePage}
          favourites={favourites}
          onToggleFavourite={handleToggleFavourite}
        />
      )}

      {activePage === 'trek-planner' && (
        <TrekPlannerPage
          destinations={dataBundle.destinations}
          packages={dataBundle.trekPackages}
          selectedDestinationId={tripInput.destinationId}
          selectedPackageId={tripInput.selectedPackageId}
          onSelectDestination={(id) => handleSelectDestination(id)}
          onApplyPackage={handleApplyPackage}
          onStartTrekItinerary={(trekId, pkg) => {
            if (pkg) handleApplyPackage(pkg);
            handleUpdateTripInput({
              ...tripInput,
              mode: 'trek',
              destinationId: trekId,
              selectedPackageId: pkg?.id ?? tripInput.selectedPackageId,
            });
            setActivePage('planner');
          }}
          onNavigate={setActivePage}
        />
      )}

      {activePage === 'planner' && (
        <TripPlannerPage
          travelHubs={dataBundle.travelHubs}
          destinations={dataBundle.destinations}
          tripInput={tripInput}
          budgetCalc={budgetCalc}
          itinerary={activeItinerary}
          onUpdateTripInput={handleUpdateTripInput}
          onSaveTrip={handleSaveTrip}
          onSetItinerary={handleSetItinerary}
          onNavigate={setActivePage}
        />
      )}

      {activePage === 'compare' && (
        <CompareTripsPage
          travelHubs={dataBundle.travelHubs}
          destinations={dataBundle.destinations}
          packages={dataBundle.trekPackages}
          initialPair={comparePair}
        />
      )}

      {activePage === 'budget' && (
        <BudgetPage
          travelHubs={dataBundle.travelHubs}
          destinations={dataBundle.destinations}
          packages={dataBundle.trekPackages}
          prefs={budgetPrefs}
          amounts={budgetAmounts}
          calculation={budgetCalc}
          onUpdatePrefs={handleUpdateBudgetPrefs}
          onChangeAmount={handleChangeBudgetAmount}
          onRecalculate={() => {
            recalculateFromPrefs(budgetPrefs);
            showToast('Budget recalculated from all current preferences.');
          }}
          onApplyOptimization={handleApplyOptimization}
          onSaveTrip={handleSaveTrip}
          onSelectDestination={handleSelectDestination}
        />
      )}

      {activePage === 'packages' && (
        <PackagesPage
          destinations={dataBundle.destinations}
          packages={dataBundle.trekPackages}
          selectedDestinationId={tripInput.destinationId}
          selectedPackageId={tripInput.selectedPackageId}
          onSelectDestination={(id) => handleSelectDestination(id)}
          onApplyPackage={handleApplyPackage}
        />
      )}

      {activePage === 'transport' && (
        <TransportPage
          destinations={dataBundle.destinations}
          options={dataBundle.transportOptions}
          selectedDestinationId={tripInput.destinationId}
          selectedTransportId={tripInput.selectedTransportId}
          startingCity={tripInput.startingCity}
          travellers={tripInput.travellers}
          onSelectDestination={(id) => handleSelectDestination(id)}
          onApplyTransport={handleApplyTransport}
        />
      )}

      {activePage === 'stays' && (
        <StaysPage
          destinations={dataBundle.destinations}
          accommodations={dataBundle.accommodations}
          selectedDestinationId={tripInput.destinationId}
          selectedAccommodationId={tripInput.selectedAccommodationId}
          selectedRoomCategory={tripInput.roomCategory || 'Standard'}
          onSelectDestination={(id) => handleSelectDestination(id)}
          onApplyStay={handleApplyStay}
        />
      )}

      {activePage === 'my-trips' && (
        <MyTripsPage
          savedTrips={savedTrips}
          travelHubs={dataBundle.travelHubs}
          favourites={favourites}
          onLoadTrip={handleLoadSavedTrip}
          onRenameTrip={handleRenameTrip}
          onUpdateTrip={handleUpdateSavedTrip}
          onDeleteTrip={handleDeleteSavedTrip}
          onRemoveFavourite={handleRemoveFavourite}
          onNavigate={setActivePage}
        />
      )}

      {activePage === 'analytics' && (
        <AnalyticsPage
          expenses={expenses}
          travellers={tripInput.travellers}
          totalBudgetInr={totalBudgetGroupInr}
          activeTripId={activeTripId}
          onAddExpense={handleAddExpense}
          onUpdateExpense={handleUpdateExpense}
          onDeleteExpense={handleDeleteExpense}
        />
      )}

      {activePage === 'assistant' && (
        <AssistantPage
          activeDestination={activeDestination}
          tripInput={tripInput}
          budgetCalc={budgetCalc}
          itinerary={activeItinerary}
          onApplyAction={handleApplyChatAction}
        />
      )}

      {activePage === 'explorer' && (
        <LocalExplorerPage
          travelHubs={dataBundle.travelHubs}
          destinations={dataBundle.destinations}
          spots={dataBundle.localSpots}
          selectedDestinationId={tripInput.destinationId}
          onSelectDestination={(id) => handleSelectDestination(id)}
        />
      )}
    </AppShell>
  );
}
