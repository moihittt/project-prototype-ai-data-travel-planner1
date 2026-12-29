import React, { useMemo, useState } from 'react';
import {
  ArrowRight,
  BarChart3,
  Calculator,
  CalendarDays,
  Compass,
  GitCompareArrows,
  MapPin,
  Mountain,
  Scale,
  Search,
  Sparkles,
  TentTree,
  Trash2,
} from 'lucide-react';
import { SafeImage } from '../components/SafeImage';
import type {
  BudgetCalculationResult,
  Destination,
  NavigationPage,
  SavedTrip,
  TravelHub,
} from '../types/travel';
import { formatInr } from '../utils/budget';

const HERO_IMAGE = '/src/assets/images/hero_himalayan_ridge_1798524605395.jpg';

const HIDDEN_GEMS_SHOWCASE = [
  {
    id: 'gem-jogini',
    hubId: 'manali',
    title: 'Jogini Waterfall & Vashisht',
    location: 'Manali, Himachal Pradesh',
    image: '/src/assets/images/exp_waterfall_forest_1798558775418.jpg',
    description: 'Forest footpath above hot springs leading to a misty cascade away from Mall Road crowds.',
    food: 'Old Manali Siddu & pahadi thali nearby',
  },
  {
    id: 'gem-hikkim',
    hubId: 'spiti',
    title: 'Hikkim & Komic Plateau',
    location: 'Spiti Valley, Himachal Pradesh',
    image: '/src/assets/images/dest_spiti_valley_1798558769951.jpg',
    description: 'High-altitude stone villages and monastery ridges perched above the turquoise Spiti gorge.',
    food: 'Spitian thukpa & seabuckthorn tea in Kaza',
  },
  {
    id: 'gem-deoriatal',
    hubId: 'chopta-tungnath',
    title: 'Deoriatal Mirror Lake',
    location: 'Chopta, Uttarakhand',
    image: '/src/assets/images/trek_chopta_tungnath_1798558774111.jpg',
    description: 'Still emerald forest tarn capturing sunrise reflections of the Chaukhamba snow massif.',
    food: 'Warm trailhead dal & masala chai at Sari',
  },
];

const ADVENTURE_EXPERIENCES = [
  {
    title: 'High-Altitude Camping',
    subtitle: 'Alpine meadow basecamps & stargazing',
    image: '/src/assets/images/exp_mountain_camp_1798558774183.jpg',
    page: 'stays' as NavigationPage,
  },
  {
    title: 'Himalayan Ridge Hiking',
    subtitle: 'Guided crossover passes & snow summits',
    image: '/src/assets/images/trek_hampta_pass_1798524606239.jpg',
    page: 'trek-planner' as NavigationPage,
  },
  {
    title: 'Waterfalls & Pine Forests',
    subtitle: 'Quiet valley trails & hidden cascades',
    image: '/src/assets/images/exp_waterfall_forest_1798558775418.jpg',
    page: 'destinations' as NavigationPage,
  },
  {
    title: 'Snow & Winter Treks',
    subtitle: 'Kedarkantha & Brahmatal frost ridges',
    image: '/src/assets/images/trek_kedarkantha_1798524607135.jpg',
    page: 'trek-planner' as NavigationPage,
  },
];

const PLATFORM_PILLARS = [
  {
    icon: Sparkles,
    title: 'AI-Powered Planning',
    text: 'Mode-aware itineraries tailored to sightseeing, dedicated trekking, or balanced combined journeys.',
  },
  {
    icon: Calculator,
    title: '10-Category Budget Engine',
    text: 'Deterministic INR calculations that avoid double-counting meals or stays already inside trek packages.',
  },
  {
    icon: GitCompareArrows,
    title: 'Isolated Trek Comparisons',
    text: 'Compare operators for the exact trek you pick without mixing unrelated routes or providers.',
  },
  {
    icon: Scale,
    title: 'Smart Trip Comparison',
    text: 'Pit Manali against Kasol or Kedarkantha against Brahmatal with charts and AI trade-off analysis.',
  },
  {
    icon: MapPin,
    title: 'Hidden Gems & Local Food',
    text: 'Discover quiet viewpoints, waterfalls, local thalis, and cafés with honest distances and travel times.',
  },
  {
    icon: BarChart3,
    title: 'Expense Analytics',
    text: 'Log actual individual or group spend and monitor estimated-vs-actual variance in real time.',
  },
];

interface DashboardPageProps {
  travelHubs: TravelHub[];
  destinations: Destination[];
  savedTrips: SavedTrip[];
  activeBudgetCalc: BudgetCalculationResult;
  activeDestination: Destination;
  activeHub: TravelHub;
  travellers: number;
  onSelectHub: (hubId: string, navigateTo?: NavigationPage) => void;
  onSelectDestination: (destinationId: string, navigateTo?: NavigationPage) => void;
  onLoadSavedTrip: (trip: SavedTrip) => void;
  onDeleteSavedTrip: (tripId: string) => void;
  onNavigate: (page: NavigationPage) => void;
}

export function DashboardPage({
  travelHubs,
  destinations,
  savedTrips,
  activeBudgetCalc,
  activeDestination,
  activeHub,
  travellers,
  onSelectHub,
  onSelectDestination,
  onLoadSavedTrip,
  onDeleteSavedTrip,
  onNavigate,
}: DashboardPageProps) {
  const [searchQuery, setSearchQuery] = useState('');

  const filteredHubs = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return travelHubs;
    return travelHubs.filter(
      (h) =>
        h.name.toLowerCase().includes(q) ||
        h.state.toLowerCase().includes(q) ||
        h.region.toLowerCase().includes(q) ||
        h.attractions.some((a) => a.name.toLowerCase().includes(q))
    );
  }, [travelHubs, searchQuery]);

  const filteredTreks = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return destinations;
    return destinations.filter(
      (d) =>
        d.name.toLowerCase().includes(q) ||
        d.state.toLowerCase().includes(q) ||
        d.baseTown.toLowerCase().includes(q) ||
        d.difficulty.toLowerCase().includes(q)
    );
  }, [destinations, searchQuery]);

  return (
    <div className="space-y-12">
      {/* FULL-BLEED MOUNTAIN ADVENTURE HERO */}
      <section className="relative overflow-hidden rounded-2xl border border-[#E5E3DC] bg-[#0D211B] min-h-[390px] lg:min-h-[440px] flex flex-col justify-end">
        <SafeImage
          src={HERO_IMAGE}
          alt="Panoramic golden hour Himalayan mountain ridge"
          className="absolute inset-0 w-full h-full object-cover"
          fallbackLabel="Your Next Adventure Starts Here"
        />
        <div
          className="absolute inset-0 bg-gradient-to-t from-[#081519]/92 via-[#0D211B]/52 to-[#0D211B]/20"
          aria-hidden="true"
        />
        <div className="relative z-10 p-6 sm:p-10 lg:p-12 max-w-3xl space-y-5">
          <div className="space-y-2.5">
            <p className="text-xs font-medium tracking-wider uppercase text-[#E8C8AE] dark:text-[#7ADAF0]">
              Himalayan Travel & Trekking Intelligence
            </p>
            <h1 className="font-display text-3xl sm:text-5xl lg:text-[3.2rem] font-bold tracking-tight text-white leading-[1.08]">
              Your Next Adventure Starts Here.
            </h1>
            <p className="text-sm sm:text-base text-[#E2EAE6] max-w-2xl leading-relaxed">
              Discover destinations, plan treks, explore hidden gems and create unforgettable
              journeys backed by real cost comparisons and editable itineraries.
            </p>
          </div>

          <div className="flex flex-wrap gap-3">
            <button
              type="button"
              onClick={() => onNavigate('destinations')}
              className="h-11 px-6 rounded-lg bg-[#14362B] dark:bg-[#196274] text-white text-sm font-semibold hover:bg-[#1E4A3B] dark:hover:bg-[#1E758A] inline-flex items-center gap-2 transition-colors whitespace-nowrap"
            >
              <Mountain className="w-4 h-4" />
              <span>Explore Destinations</span>
            </button>
            <button
              type="button"
              onClick={() => onNavigate('trek-planner')}
              className="h-11 px-6 rounded-lg bg-[#C86428] text-white text-sm font-semibold hover:bg-[#B3551D] inline-flex items-center gap-2 transition-colors whitespace-nowrap"
            >
              <TentTree className="w-4 h-4" />
              <span>Plan Your Trek</span>
            </button>
            <button
              type="button"
              onClick={() => onNavigate('recommendations')}
              className="h-11 px-5 rounded-lg bg-white/15 backdrop-blur-sm border border-white/25 text-white text-sm font-medium hover:bg-white/25 inline-flex items-center gap-2 transition-colors whitespace-nowrap"
            >
              <Sparkles className="w-4 h-4 text-[#E8C8AE]" />
              <span>Smart Discovery</span>
            </button>
          </div>

          <div className="relative max-w-lg pt-1">
            <Search className="w-4 h-4 text-[#5C6560] absolute left-3.5 top-1/2 -translate-y-1/2 mt-0.5" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search Manali, Kasol, Spiti, Kashmir, Hampta Pass..."
              className="w-full h-11 pl-10 pr-4 rounded-lg bg-white text-[#1C211E] placeholder:text-[#76807A] text-sm border border-transparent focus:border-[#C86428] focus:outline-none"
              aria-label="Search destinations and treks"
            />
          </div>
        </div>
      </section>

      {/* ACTIVE TRIP & BUDGET SUMMARY STRIP */}
      <section className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 border border-[#E5E3DC] bg-white rounded-xl divide-y sm:divide-y-0 sm:divide-x divide-[#E5E3DC]">
        <div className="p-5">
          <div className="text-xs text-[#5C6560]">Active group budget</div>
          <div className="mt-1 font-mono text-2xl font-semibold text-[#1C211E] tabular-nums">
            {formatInr(activeBudgetCalc.effectiveGroupBudgetInr)}
          </div>
          <div className="mt-1 text-xs text-[#5C6560]">
            {activeHub.name} · {travellers} {travellers === 1 ? 'traveller' : 'travellers'}
          </div>
        </div>
        <div className="p-5">
          <div className="text-xs text-[#5C6560]">Estimated group cost</div>
          <div className="mt-1 font-mono text-2xl font-semibold text-[#1C211E] tabular-nums">
            {formatInr(activeBudgetCalc.totalGroupCostInr)}
          </div>
          <div className="mt-1 text-xs text-[#5C6560]">
            {formatInr(activeBudgetCalc.totalPerPersonCostInr)}/person ·{' '}
            {formatInr(activeBudgetCalc.costPerDayInr)}/day
          </div>
        </div>
        <div className="p-5">
          <div className="text-xs text-[#5C6560]">Remaining balance</div>
          <div
            className={`mt-1 font-mono text-2xl font-semibold tabular-nums ${
              activeBudgetCalc.isOverBudget ? 'text-[#B3391E]' : 'text-[#14362B]'
            }`}
          >
            {formatInr(activeBudgetCalc.remainingBudgetInr)}
          </div>
          <div className="mt-1 text-xs text-[#5C6560]">
            {activeBudgetCalc.statusLabel} ({activeBudgetCalc.utilizationPercent}%)
          </div>
        </div>
        <div className="p-5 flex flex-col justify-between">
          <div className="text-xs text-[#5C6560]">Saved trips & comparison</div>
          <div className="mt-1 font-mono text-2xl font-semibold text-[#1C211E] tabular-nums">
            {savedTrips.length}
          </div>
          <div className="flex items-center gap-4 mt-1">
            <button
              type="button"
              onClick={() => onNavigate('my-trips')}
              className="text-xs font-medium text-[#14362B] hover:text-[#C86428] inline-flex items-center gap-1"
            >
              <span>My Trips</span>
              <ArrowRight className="w-3 h-3" />
            </button>
            <button
              type="button"
              onClick={() => onNavigate('compare')}
              className="text-xs font-medium text-[#C86428] hover:underline"
            >
              Compare Trips
            </button>
          </div>
        </div>
      </section>

      {/* 1. FEATURED DESTINATIONS */}
      <section className="space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-2">
          <div>
            <h2 className="font-display text-2xl sm:text-3xl font-semibold tracking-tight text-[#1C211E]">
              Featured destinations
            </h2>
            <p className="text-sm text-[#5C6560]">
              {searchQuery.trim()
                ? `${filteredHubs.length} matching hubs · ${filteredTreks.length} matching treks`
                : 'Explore valleys, hill towns, monasteries, and nearby treks with distinct regional photography'}
            </p>
          </div>
          <button
            type="button"
            onClick={() => onNavigate('destinations')}
            className="text-sm font-medium text-[#14362B] hover:text-[#C86428] inline-flex items-center gap-1 whitespace-nowrap"
          >
            <span>Explore all ({travelHubs.length})</span>
            <ArrowRight className="w-4 h-4" />
          </button>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-6">
          {filteredHubs.slice(0, 6).map((hub) => (
            <article
              key={hub.id}
              onClick={() => onSelectHub(hub.id, 'destinations')}
              className="group cursor-pointer bg-white border border-[#E5E3DC] rounded-2xl overflow-hidden flex flex-col hover:-translate-y-0.5 transition-all duration-200"
            >
              <div className="relative aspect-[16/10] overflow-hidden bg-[#EAE8E1]">
                <SafeImage
                  src={hub.imageUrl}
                  alt={hub.name}
                  className="w-full h-full object-cover group-hover:scale-[1.04] transition-transform duration-300"
                  fallbackLabel={hub.name}
                />
                <div className="absolute inset-0 bg-gradient-to-t from-black/65 via-transparent to-transparent" />
                <div className="absolute bottom-3 left-4 right-4 text-white">
                  <div className="text-[11px] text-white/80">{hub.state} · {hub.bestSeason}</div>
                  <h3 className="font-display text-xl font-bold">{hub.name}</h3>
                </div>
              </div>
              <div className="p-5 flex-1 flex flex-col gap-3">
                <p className="text-sm text-[#4A534E] line-clamp-2 flex-1">{hub.summary}</p>
                <div className="pt-3 border-t border-[#ECEAE3] flex items-center justify-between text-xs text-[#5C6560]">
                  <span>
                    {hub.attractions.length} places · {hub.linkedTrekIds.length}{' '}
                    {hub.linkedTrekIds.length === 1 ? 'trek' : 'treks'}
                  </span>
                  <span className="font-mono font-semibold text-sm text-[#14362B] tabular-nums">
                    ~{formatInr(hub.startingEstimatePerPersonInr)}/pax
                  </span>
                </div>
              </div>
            </article>
          ))}
        </div>
      </section>

      {/* 2. POPULAR TREKS */}
      <section className="space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-2">
          <div>
            <h2 className="font-display text-2xl sm:text-3xl font-semibold tracking-tight text-[#1C211E]">
              Popular Himalayan treks
            </h2>
            <p className="text-sm text-[#5C6560]">
              Dedicated trek planner with isolated operator packages sorted by price and inclusions
            </p>
          </div>
          <button
            type="button"
            onClick={() => onNavigate('trek-planner')}
            className="text-sm font-medium text-[#14362B] hover:text-[#C86428] inline-flex items-center gap-1 whitespace-nowrap"
          >
            <span>Open Trek Planner ({destinations.length})</span>
            <ArrowRight className="w-4 h-4" />
          </button>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
          {filteredTreks.slice(0, 8).map((trek) => (
            <article
              key={trek.id}
              className="group bg-white border border-[#E5E3DC] rounded-xl overflow-hidden flex flex-col hover:-translate-y-0.5 transition-transform duration-200"
            >
              <div className="aspect-[16/10] overflow-hidden bg-[#EAE8E1]">
                <SafeImage
                  src={trek.imageUrl}
                  alt={trek.name}
                  className="w-full h-full object-cover group-hover:scale-[1.04] transition-transform duration-300"
                  fallbackLabel={trek.name}
                />
              </div>
              <div className="p-4 flex-1 flex flex-col gap-2">
                <div className="text-[11px] text-[#5C6560]">
                  {trek.difficulty} · {trek.durationDays} days
                </div>
                <h3 className="font-display text-lg font-semibold text-[#1C211E]">
                  {trek.name}
                  {trek.id === activeDestination.id && (
                    <span className="text-xs font-normal text-[#5C6560]"> · Active</span>
                  )}
                </h3>
                <div className="text-xs text-[#5C6560] flex-1">
                  {trek.baseTown}, {trek.state}
                </div>
                <div className="pt-2.5 border-t border-[#ECEAE3] flex items-center justify-between gap-2">
                  <span className="font-mono text-sm font-semibold text-[#14362B] tabular-nums">
                    ~{formatInr(trek.startingEstimateInr)}
                  </span>
                  <button
                    type="button"
                    onClick={() => onSelectDestination(trek.id, 'trek-planner')}
                    className="px-2.5 py-1.5 rounded-lg border border-[#E5E3DC] text-xs font-medium text-[#1C211E] hover:bg-[#14362B] hover:text-white transition-colors whitespace-nowrap"
                  >
                    View details
                  </button>
                </div>
              </div>
            </article>
          ))}
        </div>
      </section>

      {/* 3. HIDDEN GEMS */}
      <section className="space-y-5">
        <div>
          <h2 className="font-display text-2xl sm:text-3xl font-semibold tracking-tight text-[#1C211E]">
            Hidden gems & quiet trails
          </h2>
          <p className="text-sm text-[#5C6560]">
            Lesser-known viewpoints, glacial tarns, and forest hamlets paired with nearby local food
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          {HIDDEN_GEMS_SHOWCASE.map((gem) => (
            <article
              key={gem.id}
              onClick={() => onSelectHub(gem.hubId, 'destinations')}
              className="group cursor-pointer bg-white border border-[#E5E3DC] rounded-2xl overflow-hidden flex flex-col"
            >
              <div className="aspect-[16/10] overflow-hidden bg-[#EAE8E1]">
                <SafeImage
                  src={gem.image}
                  alt={gem.title}
                  className="w-full h-full object-cover group-hover:scale-[1.04] transition-transform duration-300"
                  fallbackLabel={gem.title}
                />
              </div>
              <div className="p-5 flex-1 flex flex-col gap-2">
                <div className="text-xs text-[#5C6560]">{gem.location}</div>
                <h3 className="font-display text-lg font-semibold text-[#1C211E]">{gem.title}</h3>
                <p className="text-xs text-[#4A534E] leading-relaxed flex-1">{gem.description}</p>
                <div className="text-[11px] text-[#5C6560] pt-2 border-t border-[#ECEAE3]">
                  <strong className="text-[#1C211E]">Nearby food:</strong> {gem.food}
                </div>
              </div>
            </article>
          ))}
        </div>
      </section>

      {/* 4. ADVENTURE EXPERIENCES */}
      <section className="space-y-5">
        <h2 className="font-display text-2xl sm:text-3xl font-semibold tracking-tight text-[#1C211E]">
          Adventure experiences
        </h2>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
          {ADVENTURE_EXPERIENCES.map((exp) => (
            <button
              key={exp.title}
              type="button"
              onClick={() => onNavigate(exp.page)}
              className="group relative rounded-2xl overflow-hidden aspect-[4/3] text-left bg-[#0E261E] border border-[#E5E3DC]"
            >
              <SafeImage
                src={exp.image}
                alt={exp.title}
                className="w-full h-full object-cover group-hover:scale-[1.05] transition-transform duration-300"
                fallbackLabel={exp.title}
              />
              <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/20 to-transparent" />
              <div className="absolute bottom-4 left-4 right-4 text-white">
                <h3 className="font-display text-lg font-bold leading-snug">{exp.title}</h3>
                <p className="text-xs text-white/80 mt-0.5">{exp.subtitle}</p>
              </div>
            </button>
          ))}
        </div>
      </section>

      {/* 5. TRAVEL INSPIRATION EDITORIAL BAND */}
      <section className="relative rounded-2xl overflow-hidden border border-[#E5E3DC] bg-[#0D1E24] grid grid-cols-1 lg:grid-cols-12 items-stretch">
        <div className="lg:col-span-6 p-7 sm:p-10 flex flex-col justify-center space-y-4 text-white">
          <div className="text-xs uppercase tracking-wider text-[#E8C8AE] dark:text-[#7ADAF0]">
            Editorial Travel Inspiration
          </div>
          <h2 className="font-display text-2xl sm:text-3xl font-bold leading-tight">
            Between alpine pine camps and quiet monastery towns
          </h2>
          <p className="text-sm text-[#DCE5E9] leading-relaxed">
            Compare Manali vs Kasol for a 6-day escape, or evaluate winter snow treks like
            Kedarkantha and Brahmatal using verified local cost breakdowns and real weather
            context before locking in your dates.
          </p>
          <div className="flex flex-wrap gap-3 pt-1">
            <button
              type="button"
              onClick={() => onNavigate('compare')}
              className="px-4 py-2.5 rounded-lg bg-[#C86428] text-white text-sm font-medium hover:bg-[#B3551D] inline-flex items-center gap-2 whitespace-nowrap"
            >
              <Scale className="w-4 h-4" />
              <span>Compare Two Trips</span>
            </button>
            <button
              type="button"
              onClick={() => onNavigate('planner')}
              className="px-4 py-2.5 rounded-lg border border-white/25 text-white text-sm font-medium hover:bg-white/10 inline-flex items-center gap-2 whitespace-nowrap"
            >
              <Compass className="w-4 h-4" />
              <span>Build Itinerary</span>
            </button>
          </div>
        </div>
        <div className="lg:col-span-6 min-h-[240px]">
          <SafeImage
            src="/src/assets/images/exp_mountain_camp_1798558774183.jpg"
            alt="Illuminated mountain campsite tents under Himalayan night sky"
            className="w-full h-full object-cover"
            fallbackLabel="Himalayan Night Camp"
          />
        </div>
      </section>

      {/* 6. WHY CHOOSE OUR PLATFORM + RECENTLY PLANNED */}
      <section className="space-y-6">
        <div className="text-center max-w-2xl mx-auto space-y-1.5">
          <h2 className="font-display text-2xl sm:text-3xl font-semibold tracking-tight text-[#1C211E]">
            Built as one connected travel & trek engine
          </h2>
          <p className="text-sm text-[#5C6560]">
            Every price estimate, itinerary edit, expense entry, and comparison shares a single
            deterministic data model.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
          {PLATFORM_PILLARS.map((item) => {
            const Icon = item.icon;
            return (
              <div
                key={item.title}
                className="bg-white border border-[#E5E3DC] rounded-xl p-5 space-y-2.5"
              >
                <div className="w-9 h-9 rounded-lg bg-[#E6EFEA] flex items-center justify-center">
                  <Icon className="w-4 h-4 text-[#14362B]" />
                </div>
                <h3 className="font-display text-base font-semibold text-[#1C211E]">
                  {item.title}
                </h3>
                <p className="text-xs text-[#5C6560] leading-relaxed">{item.text}</p>
              </div>
            );
          })}
        </div>
      </section>

      {/* Recently Planned Trips */}
      {savedTrips.length > 0 && (
        <section className="space-y-4">
          <div className="flex items-baseline justify-between gap-2">
            <h2 className="font-display text-xl font-semibold text-[#1C211E]">
              Recently planned trips
            </h2>
            <button
              type="button"
              onClick={() => onNavigate('my-trips')}
              className="text-xs font-medium text-[#14362B] hover:text-[#C86428]"
            >
              Manage all ({savedTrips.length})
            </button>
          </div>
          <div className="bg-white border border-[#E5E3DC] rounded-xl divide-y divide-[#ECEAE3]">
            {savedTrips.slice(0, 4).map((trip) => (
              <div
                key={trip.id}
                className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4 hover:bg-[#FAF9F6] transition-colors"
              >
                <div className="min-w-0">
                  <div className="font-medium text-[#1C211E] truncate">
                    {trip.name}{' '}
                    <span className="text-xs font-normal text-[#5C6560]">
                      · {trip.input.mode === 'destination' ? 'Sightseeing' : trip.input.mode === 'trek' ? 'Trek' : 'Combined'}
                    </span>
                  </div>
                  <div className="text-xs text-[#5C6560] mt-1 flex flex-wrap items-center gap-x-2">
                    <span>{trip.input.startingCity}</span>
                    <span>·</span>
                    <span className="inline-flex items-center gap-1 tabular-nums">
                      <CalendarDays className="w-3.5 h-3.5" />
                      {trip.input.departureDate}
                    </span>
                    <span>·</span>
                    <span>{trip.input.travellers} pax</span>
                  </div>
                </div>
                <div className="flex items-center gap-3 shrink-0">
                  <div className="text-right">
                    <div className="font-mono text-sm font-semibold text-[#1C211E] tabular-nums">
                      {formatInr(trip.totalEstimatedInr)}
                    </div>
                    <div className="text-[11px] text-[#5C6560] tabular-nums">
                      Budget {formatInr(trip.input.totalBudgetInr)}
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => onLoadSavedTrip(trip)}
                    className="px-3 py-1.5 rounded-lg bg-[#14362B] text-white text-xs font-medium hover:bg-[#1E4A3B]"
                  >
                    Open
                  </button>
                  <button
                    type="button"
                    onClick={() => onDeleteSavedTrip(trip.id)}
                    className="p-1.5 rounded-lg text-[#5C6560] hover:text-[#B3391E] hover:bg-[#F9ECE9]"
                    aria-label={`Delete ${trip.name}`}
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
