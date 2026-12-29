import React, { useMemo, useState } from 'react';
import { CalendarDays, Check, Heart, MapPin, Pencil, Trash2 } from 'lucide-react';
import type {
  FavouriteItem,
  NavigationPage,
  PlanningMode,
  SavedTrip,
  TravelHub,
} from '../types/travel';
import { formatInr } from '../utils/budget';

interface MyTripsPageProps {
  savedTrips: SavedTrip[];
  travelHubs: TravelHub[];
  favourites?: FavouriteItem[];
  onLoadTrip: (trip: SavedTrip) => void;
  onRenameTrip: (tripId: string, newName: string) => void;
  onUpdateTrip?: (tripId: string, patch: { name?: string; departureDate?: string; returnDate?: string }) => void;
  onDeleteTrip: (tripId: string) => void;
  onRemoveFavourite?: (id: string) => void;
  onNavigate: (page: NavigationPage) => void;
}

export function MyTripsPage({
  savedTrips,
  travelHubs,
  favourites = [],
  onLoadTrip,
  onRenameTrip,
  onUpdateTrip,
  onDeleteTrip,
  onRemoveFavourite,
  onNavigate,
}: MyTripsPageProps) {
  const [modeFilter, setModeFilter] = useState<'all' | PlanningMode>('all');
  const [editingId, setEditingId] = useState<string | null>(null);
  const [draftName, setDraftName] = useState('');
  const [draftDeparture, setDraftDeparture] = useState('');
  const [draftReturn, setDraftReturn] = useState('');

  const filtered = useMemo(() => {
    if (modeFilter === 'all') return savedTrips;
    return savedTrips.filter((t) => t.input.mode === modeFilter);
  }, [savedTrips, modeFilter]);

  const startEdit = (trip: SavedTrip) => {
    setEditingId(trip.id);
    setDraftName(trip.name);
    setDraftDeparture(trip.input.departureDate);
    setDraftReturn(trip.input.returnDate);
  };

  const commitEdit = () => {
    if (editingId && draftName.trim()) {
      if (onUpdateTrip) {
        onUpdateTrip(editingId, {
          name: draftName.trim(),
          departureDate: draftDeparture || undefined,
          returnDate: draftReturn || undefined,
        });
      } else {
        onRenameTrip(editingId, draftName.trim());
      }
    }
    setEditingId(null);
    setDraftName('');
  };

  return (
    <div className="space-y-8">
      <header className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div className="space-y-1">
          <h1 className="font-display text-3xl font-bold tracking-tight text-[#1C211E]">
            My trips & saved places
          </h1>
          <p className="text-sm text-[#5C6560]">
            Manage saved sightseeing, trekking, and combined itineraries alongside bookmarked
            attractions and food spots stored locally.
          </p>
        </div>

        <div className="flex items-center gap-1 p-1 bg-[#EAE8E1] rounded-lg self-start">
          {(
            [
              { id: 'all', label: 'All' },
              { id: 'destination', label: 'Sightseeing' },
              { id: 'trek', label: 'Trek' },
              { id: 'combined', label: 'Combined' },
            ] as const
          ).map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setModeFilter(tab.id)}
              className={`px-3 py-1.5 text-xs font-medium rounded-md whitespace-nowrap transition-colors ${
                modeFilter === tab.id
                  ? 'bg-white text-[#1C211E] shadow-xs'
                  : 'text-[#5C6560] hover:text-[#1C211E]'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>
      </header>

      {filtered.length === 0 ? (
        <div className="bg-white border border-[#E5E3DC] rounded-xl p-12 text-center space-y-4">
          <p className="text-sm text-[#5C6560]">
            No saved trips found for this filter yet.
          </p>
          <div className="flex flex-wrap justify-center gap-3">
            <button
              type="button"
              onClick={() => onNavigate('destinations')}
              className="px-4 py-2 rounded-lg bg-[#14362B] text-white text-sm font-medium hover:bg-[#1E4A3B]"
            >
              Explore a destination
            </button>
            <button
              type="button"
              onClick={() => onNavigate('trek-planner')}
              className="px-4 py-2 rounded-lg border border-[#E5E3DC] text-sm font-medium text-[#1C211E] hover:bg-[#F7F6F2]"
            >
              Open Trek Planner
            </button>
          </div>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
          {filtered.map((trip) => {
            const hub = travelHubs.find((h) => h.id === trip.input.hubId);
            const isEditing = editingId === trip.id;
            const modeText =
              trip.input.mode === 'destination'
                ? 'Sightseeing only'
                : trip.input.mode === 'trek'
                  ? 'Trek-focused'
                  : 'Combined';

            return (
              <article
                key={trip.id}
                className="bg-white border border-[#E5E3DC] rounded-xl p-6 flex flex-col gap-4"
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0 flex-1">
                    <div className="text-xs text-[#5C6560]">
                      {modeText} · {trip.dataLabel}
                    </div>
                    {isEditing ? (
                      <div className="mt-2 space-y-2">
                        <div className="flex items-center gap-2">
                          <input
                            type="text"
                            value={draftName}
                            onChange={(e) => setDraftName(e.target.value)}
                            className="flex-1 h-9 px-2.5 rounded border border-[#14362B] text-sm font-semibold"
                            aria-label="Trip name"
                          />
                          <button
                            type="button"
                            onClick={commitEdit}
                            className="p-2 rounded bg-[#14362B] text-white"
                            aria-label="Save trip edits"
                          >
                            <Check className="w-4 h-4" />
                          </button>
                        </div>
                        <div className="grid grid-cols-2 gap-2">
                          <input
                            type="date"
                            value={draftDeparture}
                            onChange={(e) => setDraftDeparture(e.target.value)}
                            className="h-8 px-2 rounded border border-[#E5E3DC] font-mono text-[11px]"
                            aria-label="Departure date"
                          />
                          <input
                            type="date"
                            value={draftReturn}
                            onChange={(e) => setDraftReturn(e.target.value)}
                            className="h-8 px-2 rounded border border-[#E5E3DC] font-mono text-[11px]"
                            aria-label="Return date"
                          />
                        </div>
                      </div>
                    ) : (
                      <h2 className="font-display text-xl font-semibold text-[#1C211E] truncate">
                        {trip.name}
                      </h2>
                    )}
                    <div className="text-xs text-[#5C6560] mt-1 flex flex-wrap items-center gap-x-2">
                      <span>
                        {trip.input.startingCity} → {hub?.name || trip.input.destinationId}
                      </span>
                      <span aria-hidden="true">·</span>
                      <span className="inline-flex items-center gap-1 tabular-nums">
                        <CalendarDays className="w-3.5 h-3.5" />
                        {trip.input.departureDate} to {trip.input.returnDate}
                      </span>
                      <span aria-hidden="true">·</span>
                      <span className="tabular-nums">{trip.input.travellers} pax</span>
                    </div>
                  </div>
                </div>

                <dl className="grid grid-cols-2 gap-3 py-3 border-y border-[#ECEAE3] text-xs">
                  <div>
                    <dt className="text-[#5C6560]">Estimated total</dt>
                    <dd className="font-mono text-lg font-semibold text-[#14362B] tabular-nums">
                      {formatInr(trip.totalEstimatedInr)}
                    </dd>
                  </div>
                  <div className="text-right">
                    <dt className="text-[#5C6560]">Budget target</dt>
                    <dd className="font-mono text-lg font-semibold text-[#1C211E] tabular-nums">
                      {formatInr(trip.input.totalBudgetInr)}
                    </dd>
                  </div>
                </dl>

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => onLoadTrip(trip)}
                    className="flex-1 py-2 px-3 rounded-lg bg-[#14362B] text-white text-xs font-medium hover:bg-[#1E4A3B]"
                  >
                    Open & edit trip
                  </button>
                  <button
                    type="button"
                    onClick={() => startEdit(trip)}
                    className="p-2 rounded-lg border border-[#E5E3DC] text-[#5C6560] hover:text-[#1C211E] hover:bg-[#F7F6F2]"
                    aria-label={`Edit ${trip.name}`}
                  >
                    <Pencil className="w-4 h-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => onDeleteTrip(trip.id)}
                    className="p-2 rounded-lg border border-[#E5E3DC] text-[#5C6560] hover:text-[#B3391E] hover:bg-[#F9ECE9]"
                    aria-label={`Delete ${trip.name}`}
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </article>
            );
          })}
        </div>
      )}

      {/* Saved Favourites (Attractions, Hidden Gems, Local Food) */}
      <section className="space-y-4 pt-4 border-t border-[#ECEAE3]">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="font-display text-2xl font-semibold text-[#1C211E] inline-flex items-center gap-2">
              <Heart className="w-5 h-5 text-[#C86428]" fill="currentColor" />
              <span>Saved favourites ({favourites.length})</span>
            </h2>
            <p className="text-xs text-[#5C6560] mt-0.5">
              Bookmark attractions, hidden gems, and food spots from Explore Destinations to keep
              them handy.
            </p>
          </div>
          <button
            type="button"
            onClick={() => onNavigate('destinations')}
            className="px-3.5 py-2 rounded-lg border border-[#E5E3DC] bg-white text-xs font-medium text-[#1C211E] hover:bg-[#FAF9F6]"
          >
            Browse more places
          </button>
        </div>

        {favourites.length === 0 ? (
          <div className="bg-white border border-[#E5E3DC] rounded-xl p-8 text-center text-xs text-[#5C6560]">
            No favourite places saved yet. Click the heart icon on any attraction card inside
            Explore Destinations.
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {favourites.map((fav) => (
              <article
                key={fav.id}
                className="bg-white border border-[#E5E3DC] rounded-xl p-4 flex items-start justify-between gap-3"
              >
                <div className="space-y-1 min-w-0">
                  <div className="text-[11px] text-[#5C6560]">
                    {fav.hubName} · {fav.category}
                  </div>
                  <h3 className="font-display text-base font-semibold text-[#1C211E] truncate">
                    {fav.name}
                  </h3>
                  <div className="flex flex-wrap items-center gap-x-2 text-[11px] text-[#5C6560]">
                    <span className="inline-flex items-center gap-1">
                      <MapPin className="w-3 h-3" />
                      {fav.distanceFromCenter}
                    </span>
                    <span className="font-mono tabular-nums">
                      {fav.estimatedFeeInr === 0 ? 'Free' : `~${formatInr(fav.estimatedFeeInr)}`}
                    </span>
                  </div>
                </div>
                {onRemoveFavourite && (
                  <button
                    type="button"
                    onClick={() => onRemoveFavourite(fav.id)}
                    aria-label={`Remove ${fav.name}`}
                    className="p-1.5 rounded-lg text-[#76807A] hover:text-[#B3391E] hover:bg-[#F9ECE9] shrink-0"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                )}
              </article>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
