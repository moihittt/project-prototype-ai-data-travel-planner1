import React, { useMemo, useState } from 'react';
import {
  AlertCircle,
  ArrowRight,
  BookmarkPlus,
  Check,
  Clock,
  Heart,
  Loader2,
  MapPin,
  Search,
  Sparkles,
  TentTree,
} from 'lucide-react';
import { SafeImage } from '../components/SafeImage';
import { WeatherPanel } from '../components/WeatherPanel';
import { api } from '../services/api';
import type {
  Destination,
  FavouriteItem,
  GeneratedItinerary,
  HubAttraction,
  NavigationPage,
  PlanningMode,
  TravelHub,
  TravelInterest,
  TrekPackage,
  TripPlanInput,
} from '../types/travel';
import { calculateTripDurationDays, formatInr } from '../utils/budget';

const EXPERIENCE_PREFS: TravelInterest[] = [
  'Sightseeing',
  'Adventure',
  'Nature',
  'Relaxation',
  'Shopping',
  'Local food',
  'Trekking',
];

const ATTRACTION_CATEGORIES: ('All' | HubAttraction['category'])[] = [
  'All',
  'Popular Attraction',
  'Hidden Gem',
  'Nearby Sightseeing',
  'Local Food',
  'Activity',
];

interface DestinationsPageProps {
  travelHubs: TravelHub[];
  destinations: Destination[];
  packages: TrekPackage[];
  tripInput: TripPlanInput;
  onUpdateTripInput: (next: TripPlanInput) => void;
  onSelectHub: (hubId: string) => void;
  onSelectTrekForPackages: (trekId: string) => void;
  onSetItinerary: (itinerary: GeneratedItinerary) => void;
  onSaveTrip: (name?: string) => void;
  onNavigate: (page: NavigationPage) => void;
  favourites?: FavouriteItem[];
  onToggleFavourite?: (item: Omit<FavouriteItem, 'savedAt'>) => void;
}

export function DestinationsPage({
  travelHubs,
  destinations,
  packages,
  tripInput,
  onUpdateTripInput,
  onSelectHub,
  onSelectTrekForPackages,
  onSetItinerary,
  onSaveTrip,
  onNavigate,
  favourites = [],
  onToggleFavourite,
}: DestinationsPageProps) {
  const [searchQuery, setSearchQuery] = useState('');
  const [categoryFilter, setCategoryFilter] = useState<'All' | HubAttraction['category']>('All');
  const [generating, setGenerating] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const activeHub =
    travelHubs.find((h) => h.id === tripInput.hubId) ?? travelHubs[0];

  const matchingHubs = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return travelHubs;
    return travelHubs.filter(
      (h) =>
        h.name.toLowerCase().includes(q) ||
        h.state.toLowerCase().includes(q) ||
        h.attractions.some((a) => a.name.toLowerCase().includes(q))
    );
  }, [travelHubs, searchQuery]);

  const linkedTreks = useMemo(() => {
    return destinations.filter((d) => activeHub.linkedTrekIds.includes(d.id));
  }, [destinations, activeHub]);

  const filteredAttractions = useMemo(() => {
    return activeHub.attractions.filter((a) =>
      categoryFilter === 'All' ? true : a.category === categoryFilter
    );
  }, [activeHub, categoryFilter]);

  const selectedAttractionCount = activeHub.attractions.filter((a) =>
    tripInput.selectedAttractionIds.includes(a.id)
  ).length;

  const durationDays = calculateTripDurationDays(tripInput.departureDate, tripInput.returnDate);

  const toggleAttraction = (attractionId: string) => {
    const exists = tripInput.selectedAttractionIds.includes(attractionId);
    const nextIds = exists
      ? tripInput.selectedAttractionIds.filter((id) => id !== attractionId)
      : [...tripInput.selectedAttractionIds, attractionId];
    onUpdateTripInput({ ...tripInput, selectedAttractionIds: nextIds });
  };

  const toggleExperience = (interest: TravelInterest) => {
    const exists = tripInput.interests.includes(interest);
    const next = exists
      ? tripInput.interests.filter((i) => i !== interest)
      : [...tripInput.interests, interest];
    onUpdateTripInput({ ...tripInput, interests: next.length > 0 ? next : ['Sightseeing'] });
  };

  const handleModeChoice = (mode: PlanningMode) => {
    const firstLinked = linkedTreks[0]?.id ?? tripInput.destinationId;
    onUpdateTripInput({
      ...tripInput,
      mode,
      destinationId: mode === 'destination' ? tripInput.destinationId : firstLinked,
    });
  };

  const handleGenerateItinerary = async () => {
    setError(null);
    setGenerating(true);
    try {
      const hubAttractionIds = new Set(activeHub.attractions.map((a) => a.id));
      const validSelected = tripInput.selectedAttractionIds.filter((id) =>
        hubAttractionIds.has(id)
      );
      const payload: TripPlanInput = {
        ...tripInput,
        hubId: activeHub.id,
        selectedAttractionIds:
          validSelected.length > 0
            ? validSelected
            : activeHub.attractions.slice(0, 5).map((a) => a.id),
      };
      const result = await api.generateItinerary(payload);
      onSetItinerary(result);
      onNavigate('planner');
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'Unable to generate itinerary from Gemini right now.'
      );
    } finally {
      setGenerating(false);
    }
  };

  return (
    <div className="space-y-8">
      <header className="space-y-1">
        <div className="text-xs text-[#5C6560]">Option A · General Destination-Based Planning</div>
        <h1 className="font-display text-3xl font-bold tracking-tight text-[#1C211E]">
          Explore a destination
        </h1>
        <p className="text-sm text-[#5C6560]">
          Select a destination like Manali, choose the exact sightseeing places you want to visit,
          and decide whether to include a nearby trek or keep it purely sightseeing.
        </p>
      </header>

      {/* Hub Selector + Search */}
      <section className="bg-white border border-[#E5E3DC] rounded-xl p-5 space-y-4">
        <div className="flex flex-col sm:flex-row gap-3 sm:items-center justify-between">
          <div className="relative flex-1 max-w-md">
            <Search className="w-4 h-4 text-[#5C6560] absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search destination or attraction (e.g. Manali, Sissu, Solang)..."
              className="w-full h-10 pl-9 pr-3 rounded-lg border border-[#E5E3DC] text-sm focus:border-[#14362B] focus:outline-none"
            />
          </div>
          <span className="text-xs text-[#5C6560]">
            Showing {matchingHubs.length} hubs · All records SAMPLE DATA
          </span>
        </div>

        <div className="flex flex-wrap gap-2">
          {matchingHubs.map((hub) => {
            const active = hub.id === activeHub.id;
            return (
              <button
                key={hub.id}
                type="button"
                onClick={() => {
                  onSelectHub(hub.id);
                  setCategoryFilter('All');
                }}
                className={`px-4 py-2 rounded-lg text-sm font-medium border transition-colors whitespace-nowrap ${
                  active
                    ? 'bg-[#14362B] text-white border-[#14362B]'
                    : 'bg-[#FAF9F6] text-[#1C211E] border-[#E5E3DC] hover:border-[#14362B]'
                }`}
              >
                {hub.name}
              </button>
            );
          })}
        </div>
      </section>

      {/* Selected Hub Overview + Quick Trip Form */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
        <div className="lg:col-span-5 rounded-2xl overflow-hidden border border-[#E5E3DC] bg-[#EAE8E1] min-h-[260px] relative">
          <SafeImage
            src={activeHub.imageUrl}
            alt={activeHub.name}
            className="w-full h-full object-cover"
            fallbackLabel={activeHub.name}
          />
          <div className="absolute inset-0 bg-gradient-to-t from-[#0D211B]/85 via-transparent to-transparent" />
          <div className="absolute bottom-0 inset-x-0 p-5 text-white space-y-1">
            <div className="text-xs text-[#E8C8AE]">
              {activeHub.state} · {activeHub.region}
            </div>
            <h2 className="font-display text-2xl font-bold">{activeHub.name}</h2>
            <p className="text-xs text-[#E2EAE6]">{activeHub.summary}</p>
          </div>
        </div>

        <div className="lg:col-span-7 bg-white border border-[#E5E3DC] rounded-2xl p-6 space-y-5">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            <label className="space-y-1 block">
              <span className="text-xs font-medium text-[#5C6560]">Starting city</span>
              <input
                type="text"
                value={tripInput.startingCity}
                onChange={(e) =>
                  onUpdateTripInput({ ...tripInput, startingCity: e.target.value })
                }
                className="w-full h-10 px-3 rounded-lg border border-[#E5E3DC] text-sm focus:border-[#14362B] focus:outline-none"
              />
            </label>
            <label className="space-y-1 block">
              <span className="text-xs font-medium text-[#5C6560]">Departure date</span>
              <input
                type="date"
                value={tripInput.departureDate}
                onChange={(e) =>
                  onUpdateTripInput({ ...tripInput, departureDate: e.target.value })
                }
                className="w-full h-10 px-3 rounded-lg border border-[#E5E3DC] font-mono text-xs tabular-nums focus:border-[#14362B] focus:outline-none"
              />
            </label>
            <label className="space-y-1 block">
              <span className="text-xs font-medium text-[#5C6560]">Return date</span>
              <input
                type="date"
                value={tripInput.returnDate}
                onChange={(e) => onUpdateTripInput({ ...tripInput, returnDate: e.target.value })}
                className="w-full h-10 px-3 rounded-lg border border-[#E5E3DC] font-mono text-xs tabular-nums focus:border-[#14362B] focus:outline-none"
              />
            </label>
            <label className="space-y-1 block">
              <span className="text-xs font-medium text-[#5C6560]">Travellers</span>
              <input
                type="number"
                min={1}
                max={30}
                value={tripInput.travellers}
                onChange={(e) => {
                  const val = Math.max(1, Math.min(30, Number(e.target.value) || 1));
                  onUpdateTripInput({ ...tripInput, travellers: val, adults: val });
                }}
                className="w-full h-10 px-3 rounded-lg border border-[#E5E3DC] font-mono text-sm tabular-nums focus:border-[#14362B] focus:outline-none"
              />
            </label>
            <label className="space-y-1 block sm:col-span-2">
              <span className="text-xs font-medium text-[#5C6560]">
                Total group budget (INR) · {durationDays} days
              </span>
              <input
                type="number"
                min={2000}
                step={500}
                value={tripInput.totalBudgetInr}
                onChange={(e) =>
                  onUpdateTripInput({
                    ...tripInput,
                    totalBudgetInr: Math.max(0, Number(e.target.value) || 0),
                  })
                }
                className="w-full h-10 px-3 rounded-lg border border-[#E5E3DC] font-mono text-sm tabular-nums focus:border-[#14362B] focus:outline-none"
              />
            </label>
          </div>

          <div className="space-y-2">
            <span className="text-xs font-medium text-[#5C6560]">Experience preferences</span>
            <div className="flex flex-wrap gap-2">
              {EXPERIENCE_PREFS.map((pref) => {
                const active = tripInput.interests.includes(pref);
                return (
                  <button
                    key={pref}
                    type="button"
                    onClick={() => toggleExperience(pref)}
                    className={`px-3 py-1.5 rounded-lg text-xs font-medium border transition-colors whitespace-nowrap ${
                      active
                        ? 'bg-[#14362B] text-white border-[#14362B]'
                        : 'bg-[#FAF9F6] text-[#3F4843] border-[#E5E3DC] hover:border-[#14362B]'
                    }`}
                  >
                    {pref}
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      </section>

      {/* Live Weather Forecast */}
      <WeatherPanel
        name={activeHub.name}
        lat={activeHub.coordinates.lat}
        lng={activeHub.coordinates.lng}
        departureDate={tripInput.departureDate}
        returnDate={tripInput.returnDate}
        compact
      />

      {/* Selectable Attractions, Hidden Gems, Food & Activities */}
      <section className="space-y-4">
        <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-3">
          <div>
            <h2 className="font-display text-2xl font-semibold text-[#1C211E]">
              Places, food & activities in {activeHub.name}
            </h2>
            <p className="text-sm text-[#5C6560]">
              Click cards to include them in your itinerary ({selectedAttractionCount} selected).
            </p>
          </div>

          <div className="flex items-center gap-1 p-1 bg-[#EAE8E1] rounded-lg overflow-x-auto">
            {ATTRACTION_CATEGORIES.map((cat) => (
              <button
                key={cat}
                type="button"
                onClick={() => setCategoryFilter(cat)}
                className={`px-3 py-1.5 text-xs font-medium rounded-md whitespace-nowrap transition-colors ${
                  categoryFilter === cat
                    ? 'bg-white text-[#1C211E] shadow-xs'
                    : 'text-[#5C6560] hover:text-[#1C211E]'
                }`}
              >
                {cat}
              </button>
            ))}
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
          {filteredAttractions.map((attr) => {
            const isSelected = tripInput.selectedAttractionIds.includes(attr.id);
            const isFav = favourites.some((f) => f.id === attr.id);
            return (
              <article
                key={attr.id}
                onClick={() => toggleAttraction(attr.id)}
                className={`cursor-pointer bg-white border rounded-xl p-5 flex flex-col gap-2.5 transition-colors ${
                  isSelected ? 'border-[#14362B] bg-[#F6F9F7]' : 'border-[#E5E3DC] hover:border-[#B6BDB8]'
                }`}
              >
                <div className="flex items-center justify-between gap-2 text-xs text-[#5C6560]">
                  <span>{attr.category}</span>
                  <div className="flex items-center gap-2">
                    {onToggleFavourite && (
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          onToggleFavourite({
                            id: attr.id,
                            hubId: activeHub.id,
                            hubName: activeHub.name,
                            name: attr.name,
                            category: attr.category,
                            distanceFromCenter: attr.distanceFromCenter,
                            estimatedFeeInr: attr.estimatedFeeInr,
                          });
                        }}
                        aria-label={
                          isFav
                            ? `Remove ${attr.name} from favourites`
                            : `Save ${attr.name} to favourites`
                        }
                        className={`p-1 rounded-md transition-colors ${
                          isFav
                            ? 'text-[#C86428] hover:bg-[#F8ECE3]'
                            : 'text-[#76807A] hover:text-[#C86428] hover:bg-[#F5F4EF]'
                        }`}
                      >
                        <Heart className="w-3.5 h-3.5" fill={isFav ? 'currentColor' : 'none'} />
                      </button>
                    )}
                    <span
                      className={`inline-flex items-center gap-1 font-medium ${
                        isSelected ? 'text-[#14362B]' : 'text-[#76807A]'
                      }`}
                    >
                      {isSelected && <Check className="w-3.5 h-3.5" />}
                      <span>{isSelected ? 'Selected' : 'Add'}</span>
                    </span>
                  </div>
                </div>
                <h3 className="font-display text-lg font-semibold text-[#1C211E]">{attr.name}</h3>
                <p className="text-xs text-[#4A534E] leading-relaxed flex-1">
                  {attr.description}
                </p>
                <div className="pt-2.5 border-t border-[#ECEAE3] flex flex-wrap items-center justify-between gap-2 text-[11px] text-[#5C6560]">
                  <span className="inline-flex items-center gap-1">
                    <MapPin className="w-3 h-3" />
                    {attr.distanceFromCenter}
                  </span>
                  <span className="inline-flex items-center gap-1">
                    <Clock className="w-3 h-3" />
                    {attr.estimatedTravelTime}
                  </span>
                  <span className="font-mono font-medium text-[#1C211E] tabular-nums">
                    {attr.estimatedFeeInr === 0 ? 'Free' : `~${formatInr(attr.estimatedFeeInr)}`}
                  </span>
                </div>
              </article>
            );
          })}
        </div>
      </section>

      {/* Trekking as an Optional Activity */}
      <section className="bg-white border border-[#E5E3DC] rounded-2xl p-6 sm:p-8 space-y-5">
        <div className="space-y-1">
          <h2 className="font-display text-2xl font-semibold text-[#1C211E]">
            Would you also like to include a trek in your trip?
          </h2>
          <p className="text-sm text-[#5C6560]">
            Choose how you want your {activeHub.name} itinerary built. Trekking is strictly
            optional and never forced into sightseeing-only plans.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <button
            type="button"
            onClick={() => handleModeChoice('destination')}
            className={`p-4 rounded-xl border text-left space-y-1 transition-colors ${
              tripInput.mode === 'destination'
                ? 'border-[#14362B] bg-[#F4F7F5]'
                : 'border-[#E5E3DC] hover:bg-[#FAF9F6]'
            }`}
          >
            <div className="text-sm font-semibold text-[#1C211E]">
              No, only sightseeing & exploration
            </div>
            <p className="text-xs text-[#5C6560]">
              Builds a pure {activeHub.name} vacation itinerary using only your selected attractions
              and food stops.
            </p>
          </button>

          <button
            type="button"
            onClick={() => handleModeChoice('trek')}
            className={`p-4 rounded-xl border text-left space-y-1 transition-colors ${
              tripInput.mode === 'trek'
                ? 'border-[#14362B] bg-[#F4F7F5]'
                : 'border-[#E5E3DC] hover:bg-[#FAF9F6]'
            }`}
          >
            <div className="text-sm font-semibold text-[#1C211E]">
              Yes, show me available treks
            </div>
            <p className="text-xs text-[#5C6560]">
              Focus the trip on one of {activeHub.name}&apos;s nearby Himalayan trekking routes and
              its packages.
            </p>
          </button>

          <button
            type="button"
            onClick={() => handleModeChoice('combined')}
            className={`p-4 rounded-xl border text-left space-y-1 transition-colors ${
              tripInput.mode === 'combined'
                ? 'border-[#14362B] bg-[#F4F7F5]'
                : 'border-[#E5E3DC] hover:bg-[#FAF9F6]'
            }`}
          >
            <div className="text-sm font-semibold text-[#1C211E]">
              Both sightseeing and trekking
            </div>
            <p className="text-xs text-[#5C6560]">
              Combines {activeHub.name} sightseeing days separately from remote trek days in one
              realistic schedule.
            </p>
          </button>
        </div>

        {/* Linked Treks for Selected Hub ONLY */}
        {(tripInput.mode === 'trek' || tripInput.mode === 'combined') && (
          <div className="pt-4 border-t border-[#ECEAE3] space-y-4">
            <div className="flex items-center gap-2 text-sm font-semibold text-[#1C211E]">
              <TentTree className="w-4 h-4 text-[#C86428]" />
              <span>Available treks near {activeHub.name} ({linkedTreks.length})</span>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-4">
              {linkedTreks.map((trek) => {
                const isActive = tripInput.destinationId === trek.id;
                const pkgCount = packages.filter((p) => p.destinationId === trek.id).length;
                return (
                  <article
                    key={trek.id}
                    className={`border rounded-xl p-4 flex flex-col gap-2.5 ${
                      isActive ? 'border-[#14362B] bg-[#F6F9F7]' : 'border-[#E5E3DC] bg-white'
                    }`}
                  >
                    <div className="text-xs text-[#5C6560]">
                      {trek.difficulty} · {trek.durationDays} days
                    </div>
                    <h3 className="font-display text-lg font-semibold text-[#1C211E]">
                      {trek.name}
                    </h3>
                    <p className="text-xs text-[#5C6560] line-clamp-2 flex-1">{trek.summary}</p>
                    <div className="text-xs font-mono font-semibold text-[#14362B] tabular-nums">
                      from {formatInr(trek.startingEstimateInr)} · {pkgCount} sample packages
                    </div>
                    <div className="flex gap-2 pt-1">
                      <button
                        type="button"
                        onClick={() =>
                          onUpdateTripInput({ ...tripInput, destinationId: trek.id })
                        }
                        className={`flex-1 py-1.5 px-2.5 rounded-lg text-xs font-medium whitespace-nowrap ${
                          isActive
                            ? 'bg-[#14362B] text-white'
                            : 'border border-[#E5E3DC] text-[#1C211E] hover:bg-[#F7F6F2]'
                        }`}
                      >
                        {isActive ? 'Selected' : 'Include trek'}
                      </button>
                      <button
                        type="button"
                        onClick={() => onSelectTrekForPackages(trek.id)}
                        className="py-1.5 px-2.5 rounded-lg border border-[#E5E3DC] text-xs font-medium text-[#1C211E] hover:bg-[#F7F6F2] whitespace-nowrap"
                      >
                        Packages
                      </button>
                    </div>
                  </article>
                );
              })}
            </div>
          </div>
        )}

        {error && (
          <div className="flex items-start gap-2 p-3 rounded-lg bg-[#FDF0ED] border border-[#F2C7BD] text-sm text-[#992F17]">
            <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
            <span>{error}</span>
          </div>
        )}

        <div className="pt-3 border-t border-[#ECEAE3] flex flex-wrap gap-3">
          <button
            type="button"
            onClick={handleGenerateItinerary}
            disabled={generating}
            className="h-11 px-6 rounded-lg bg-[#14362B] text-white text-sm font-semibold hover:bg-[#1E4A3B] disabled:opacity-60 inline-flex items-center gap-2 whitespace-nowrap"
          >
            {generating ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin" />
                <span>Generating itinerary...</span>
              </>
            ) : (
              <>
                <Sparkles className="w-4 h-4 text-[#E89158]" />
                <span>
                  Generate{' '}
                  {tripInput.mode === 'destination'
                    ? `${activeHub.name} Sightseeing`
                    : tripInput.mode === 'trek'
                      ? 'Trek'
                      : 'Combined'}{' '}
                  Itinerary
                </span>
              </>
            )}
          </button>

          <button
            type="button"
            onClick={() => onNavigate('budget')}
            className="h-11 px-5 rounded-lg border border-[#E5E3DC] bg-white text-sm font-medium text-[#1C211E] hover:bg-[#F7F6F2] inline-flex items-center gap-2 whitespace-nowrap"
          >
            <span>Configure Budget Planner</span>
            <ArrowRight className="w-4 h-4" />
          </button>

          <button
            type="button"
            onClick={() =>
              onSaveTrip(
                `${tripInput.startingCity} to ${activeHub.name} (${
                  tripInput.mode === 'destination'
                    ? 'Sightseeing'
                    : tripInput.mode === 'trek'
                      ? 'Trek'
                      : 'Combined'
                })`
              )
            }
            className="h-11 px-4 rounded-lg border border-[#14362B] text-sm font-medium text-[#14362B] hover:bg-[#E6EFEA] inline-flex items-center gap-2 whitespace-nowrap"
          >
            <BookmarkPlus className="w-4 h-4" />
            <span>Save to My Trips</span>
          </button>
        </div>
      </section>
    </div>
  );
}
