import React, { useState } from 'react';
import {
  AlertCircle,
  ArrowDown,
  ArrowRight,
  ArrowUp,
  BookmarkPlus,
  Check,
  Loader2,
  Pencil,
  Plus,
  RefreshCw,
  Sparkles,
  Trash2,
} from 'lucide-react';
import { api } from '../services/api';
import type {
  AIDestinationRecommendation,
  BudgetCalculationResult,
  Destination,
  GeneratedItinerary,
  ItineraryDay,
  NavigationPage,
  PlanningMode,
  TravelHub,
  TripPlanInput,
} from '../types/travel';
import { calculateTripDurationDays, formatInr } from '../utils/budget';

interface TripPlannerPageProps {
  travelHubs: TravelHub[];
  destinations: Destination[];
  tripInput: TripPlanInput;
  budgetCalc: BudgetCalculationResult;
  itinerary: GeneratedItinerary | null;
  onUpdateTripInput: (next: TripPlanInput) => void;
  onSaveTrip: (name?: string) => void;
  onSetItinerary: (itinerary: GeneratedItinerary) => void;
  onNavigate: (page: NavigationPage) => void;
}

export function TripPlannerPage({
  travelHubs,
  destinations,
  tripInput,
  budgetCalc,
  itinerary,
  onUpdateTripInput,
  onSaveTrip,
  onSetItinerary,
  onNavigate,
}: TripPlannerPageProps) {
  const [generating, setGenerating] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [customNote, setCustomNote] = useState('');
  const [recommending, setRecommending] = useState(false);
  const [recommendations, setRecommendations] = useState<AIDestinationRecommendation[] | null>(null);
  const [recError, setRecError] = useState<string | null>(null);
  const [savedNotice, setSavedNotice] = useState<string | null>(null);
  const [tripName, setTripName] = useState('');

  // Inline day editing & place add/remove/reorder
  const [editingDay, setEditingDay] = useState<number | null>(null);
  const [draftDay, setDraftDay] = useState<ItineraryDay | null>(null);
  const [newPlaceByDay, setNewPlaceByDay] = useState<Record<number, string>>({});
  const [regeneratingDay, setRegeneratingDay] = useState<number | null>(null);

  const getCalendarDateLabel = (dayNumber: number): string => {
    const parsed = new Date(`${tripInput.departureDate}T00:00:00`);
    if (Number.isNaN(parsed.getTime())) return '';
    parsed.setDate(parsed.getDate() + (dayNumber - 1));
    return parsed.toLocaleDateString('en-IN', {
      weekday: 'short',
      day: 'numeric',
      month: 'short',
    });
  };

  const activeHub = travelHubs.find((h) => h.id === tripInput.hubId) ?? travelHubs[0];
  const linkedTreks = destinations.filter((d) => activeHub.linkedTrekIds.includes(d.id));
  const activeTrek =
    destinations.find((d) => d.id === tripInput.destinationId) ?? linkedTreks[0] ?? destinations[0];

  const durationDays = calculateTripDurationDays(tripInput.departureDate, tripInput.returnDate);
  const perPersonBudget = Math.round(
    tripInput.totalBudgetInr / Math.max(1, tripInput.travellers)
  );

  const selectedAttractionNames = activeHub.attractions
    .filter((a) => tripInput.selectedAttractionIds.includes(a.id))
    .map((a) => a.name);

  const handleGenerate = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    if (!tripInput.startingCity.trim()) {
      setError('Please enter your starting city.');
      return;
    }
    if (new Date(tripInput.returnDate) < new Date(tripInput.departureDate)) {
      setError('Return date must be on or after the departure date.');
      return;
    }
    setError(null);
    setGenerating(true);
    try {
      const result = await api.generateItinerary({
        ...tripInput,
        customInstruction: customNote.trim() || undefined,
      });
      onSetItinerary(result);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'Unable to generate itinerary from Gemini right now.'
      );
    } finally {
      setGenerating(false);
    }
  };

  const handleRecommend = async () => {
    setRecError(null);
    setRecommending(true);
    try {
      const res = await api.getRecommendations({
        startingCity: tripInput.startingCity,
        budgetPerPersonInr: perPersonBudget,
        durationDays,
        travellers: tripInput.travellers,
        interests: tripInput.interests,
      });
      setRecommendations(res.recommendations);
    } catch (err) {
      setRecError(err instanceof Error ? err.message : 'Unable to load AI recommendations.');
    } finally {
      setRecommending(false);
    }
  };

  const handleSave = () => {
    onSaveTrip(
      tripName.trim() ||
        `${tripInput.startingCity} to ${activeHub.name} (${
          tripInput.mode === 'destination'
            ? 'Sightseeing'
            : tripInput.mode === 'trek'
              ? activeTrek.name
              : `Combined`
        })`
    );
    setTripName('');
    setSavedNotice('Trip saved to My Trips.');
    setTimeout(() => setSavedNotice(null), 3000);
  };

  const moveDay = (index: number, direction: -1 | 1) => {
    if (!itinerary) return;
    const target = index + direction;
    if (target < 0 || target >= itinerary.days.length) return;
    const copy = [...itinerary.days];
    [copy[index], copy[target]] = [copy[target], copy[index]];
    const renumbered = copy.map((d, i) => ({ ...d, dayNumber: i + 1 }));
    onSetItinerary({ ...itinerary, days: renumbered });
  };

  const addPlaceToDay = (dayNumber: number) => {
    if (!itinerary) return;
    const text = (newPlaceByDay[dayNumber] || '').trim();
    if (!text) return;
    const nextDays = itinerary.days.map((d) =>
      d.dayNumber === dayNumber
        ? { ...d, placesToVisit: [...d.placesToVisit, text] }
        : d
    );
    onSetItinerary({ ...itinerary, days: nextDays });
    setNewPlaceByDay((prev) => ({ ...prev, [dayNumber]: '' }));
  };

  const removePlaceFromDay = (dayNumber: number, placeIndex: number) => {
    if (!itinerary) return;
    const nextDays = itinerary.days.map((d) =>
      d.dayNumber === dayNumber
        ? { ...d, placesToVisit: d.placesToVisit.filter((_, i) => i !== placeIndex) }
        : d
    );
    onSetItinerary({ ...itinerary, days: nextDays });
  };

  const saveDayEdit = () => {
    if (!itinerary || !draftDay) return;
    const nextDays = itinerary.days.map((d) =>
      d.dayNumber === draftDay.dayNumber ? draftDay : d
    );
    onSetItinerary({ ...itinerary, days: nextDays });
    setEditingDay(null);
    setDraftDay(null);
  };

  const handleRegenerateDay = async (day: ItineraryDay) => {
    if (!itinerary || regeneratingDay !== null) return;
    setError(null);
    setRegeneratingDay(day.dayNumber);
    try {
      const refreshed = await api.regenerateDay({
        hubId: tripInput.hubId,
        destinationId: tripInput.destinationId,
        mode: tripInput.mode,
        dayNumber: day.dayNumber,
        currentTitle: day.title,
        instruction: customNote.trim() || undefined,
        foodPreference: tripInput.foodPreference,
      });
      const nextDays = itinerary.days.map((d) =>
        d.dayNumber === day.dayNumber ? { ...refreshed, dayNumber: day.dayNumber } : d
      );
      onSetItinerary({ ...itinerary, days: nextDays });
    } catch (err) {
      setError(
        err instanceof Error ? err.message : `Unable to regenerate Day ${day.dayNumber} right now.`
      );
    } finally {
      setRegeneratingDay(null);
    }
  };

  return (
    <div className="space-y-8">
      <header className="space-y-1">
        <h1 className="font-display text-3xl font-bold tracking-tight text-[#1C211E]">
          AI trip planner & itinerary
        </h1>
        <p className="text-sm text-[#5C6560]">
          Generate mode-aware itineraries for sightseeing-only vacations, dedicated treks, or
          combined plans — then add, remove, or rearrange days and places inline.
        </p>
      </header>

      {/* Mode Switch + Trip Form */}
      <form
        onSubmit={handleGenerate}
        className="bg-white border border-[#E5E3DC] rounded-xl p-6 space-y-5"
      >
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-1 p-1 bg-[#F2F0EA] rounded-lg">
            {(
              [
                { id: 'destination', label: 'Sightseeing only' },
                { id: 'trek', label: 'Trek only' },
                { id: 'combined', label: 'Combined' },
              ] as { id: PlanningMode; label: string }[]
            ).map((m) => (
              <button
                key={m.id}
                type="button"
                onClick={() => onUpdateTripInput({ ...tripInput, mode: m.id })}
                className={`px-3.5 py-1.5 text-xs font-medium rounded-md whitespace-nowrap transition-colors ${
                  tripInput.mode === m.id
                    ? 'bg-[#14362B] text-white'
                    : 'text-[#5C6560] hover:text-[#1C211E]'
                }`}
              >
                {m.label}
              </button>
            ))}
          </div>

          <div className="text-xs text-[#5C6560] font-mono tabular-nums">
            Budget: {formatInr(tripInput.totalBudgetInr)} · Est. {formatInr(budgetCalc.totalGroupCostInr)}
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <label className="space-y-1 block">
            <span className="text-xs font-medium text-[#5C6560]">Starting city</span>
            <input
              type="text"
              value={tripInput.startingCity}
              onChange={(e) => onUpdateTripInput({ ...tripInput, startingCity: e.target.value })}
              className="w-full h-10 px-3 rounded-lg border border-[#E5E3DC] text-sm focus:border-[#14362B] focus:outline-none"
            />
          </label>

          <label className="space-y-1 block">
            <span className="text-xs font-medium text-[#5C6560]">Destination hub</span>
            <select
              value={tripInput.hubId}
              onChange={(e) => {
                const nextHub = travelHubs.find((h) => h.id === e.target.value) ?? travelHubs[0];
                const nextTrek = nextHub.linkedTrekIds[0] ?? tripInput.destinationId;
                onUpdateTripInput({
                  ...tripInput,
                  hubId: nextHub.id,
                  destinationId: nextTrek,
                  selectedAttractionIds: nextHub.attractions.slice(0, 4).map((a) => a.id),
                });
              }}
              className="w-full h-10 px-3 rounded-lg border border-[#E5E3DC] bg-white text-sm"
            >
              {travelHubs.map((h) => (
                <option key={h.id} value={h.id}>
                  {h.name} ({h.state})
                </option>
              ))}
            </select>
          </label>

          {tripInput.mode !== 'destination' && (
            <label className="space-y-1 block">
              <span className="text-xs font-medium text-[#5C6560]">Trek route</span>
              <select
                value={activeTrek.id}
                onChange={(e) =>
                  onUpdateTripInput({ ...tripInput, destinationId: e.target.value })
                }
                className="w-full h-10 px-3 rounded-lg border border-[#E5E3DC] bg-white text-sm"
              >
                {linkedTreks.map((t) => (
                  <option key={t.id} value={t.id}>
                    {t.name} ({t.durationDays}d · {t.difficulty})
                  </option>
                ))}
              </select>
            </label>
          )}

          <label className="space-y-1 block">
            <span className="text-xs font-medium text-[#5C6560]">Dates ({durationDays} days)</span>
            <div className="grid grid-cols-2 gap-1.5">
              <input
                type="date"
                value={tripInput.departureDate}
                onChange={(e) =>
                  onUpdateTripInput({ ...tripInput, departureDate: e.target.value })
                }
                className="h-10 px-2 rounded-lg border border-[#E5E3DC] font-mono text-[11px]"
              />
              <input
                type="date"
                value={tripInput.returnDate}
                onChange={(e) => onUpdateTripInput({ ...tripInput, returnDate: e.target.value })}
                className="h-10 px-2 rounded-lg border border-[#E5E3DC] font-mono text-[11px]"
              />
            </div>
          </label>
        </div>

        <div className="flex flex-col sm:flex-row gap-3">
          <input
            type="text"
            value={customNote}
            onChange={(e) => setCustomNote(e.target.value)}
            placeholder="Optional AI note (e.g., relaxed pace for family, add local cafés, keep costs tight)..."
            className="flex-1 h-11 px-3.5 rounded-lg border border-[#E5E3DC] text-sm focus:border-[#14362B] focus:outline-none"
          />
          <button
            type="submit"
            disabled={generating}
            className="h-11 px-6 rounded-lg bg-[#14362B] text-white text-sm font-semibold hover:bg-[#1E4A3B] disabled:opacity-60 inline-flex items-center justify-center gap-2 whitespace-nowrap shrink-0"
          >
            {generating ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin" />
                <span>Generating...</span>
              </>
            ) : itinerary ? (
              <>
                <RefreshCw className="w-4 h-4" />
                <span>Regenerate</span>
              </>
            ) : (
              <>
                <Sparkles className="w-4 h-4 text-[#E89158]" />
                <span>Generate My Trip</span>
              </>
            )}
          </button>
          <button
            type="button"
            onClick={handleRecommend}
            disabled={recommending}
            className="h-11 px-4 rounded-lg border border-[#E5E3DC] text-sm font-medium text-[#1C211E] hover:bg-[#F7F6F2] whitespace-nowrap shrink-0"
          >
            {recommending ? 'Finding...' : 'AI Suggest Treks'}
          </button>
        </div>

        {tripInput.mode !== 'trek' && selectedAttractionNames.length > 0 && (
          <div className="text-xs text-[#5C6560]">
            Selected {activeHub.name} places: {selectedAttractionNames.join(' · ')}
            <button
              type="button"
              onClick={() => onNavigate('destinations')}
              className="ml-2 text-[#14362B] underline"
            >
              Change places
            </button>
          </div>
        )}

        <div className="pt-3 border-t border-[#ECEAE3] flex flex-col sm:flex-row gap-2.5 sm:items-center">
          <input
            type="text"
            value={tripName}
            onChange={(e) => setTripName(e.target.value)}
            placeholder="Custom name to save (optional)"
            className="h-9 px-3 rounded-lg border border-[#E5E3DC] text-xs sm:w-64"
          />
          <button
            type="button"
            onClick={handleSave}
            className="h-9 px-4 rounded-lg border border-[#14362B] text-xs font-medium text-[#14362B] hover:bg-[#E6EFEA] inline-flex items-center justify-center gap-1.5 self-start whitespace-nowrap"
          >
            <BookmarkPlus className="w-3.5 h-3.5" />
            <span>Save to My Trips</span>
          </button>
          {savedNotice && <span className="text-xs text-[#14362B]">{savedNotice}</span>}
        </div>

        {error && (
          <div className="flex items-start gap-2 p-3 rounded-lg bg-[#FDF0ED] border border-[#F2C7BD] text-sm text-[#992F17]">
            <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
            <span>{error}</span>
          </div>
        )}
      </form>

      {/* AI Recommendations */}
      {(recError || recommendations) && (
        <section className="space-y-3">
          <h2 className="font-display text-xl font-semibold text-[#1C211E]">
            AI trek recommendations
          </h2>
          {recError ? (
            <div className="p-3 rounded-lg bg-[#FDF0ED] text-xs text-[#992F17]">{recError}</div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              {recommendations?.map((rec) => (
                <div key={rec.destinationId} className="bg-white border border-[#E5E3DC] rounded-xl p-5 flex flex-col gap-2">
                  <div className="flex justify-between gap-2">
                    <span className="font-display font-semibold text-[#1C211E]">{rec.destinationName}</span>
                    <span className="font-mono text-xs font-semibold text-[#14362B] tabular-nums">
                      ~{formatInr(rec.estimatedTotalPerPersonInr)}/pax
                    </span>
                  </div>
                  <p className="text-xs text-[#4A534E] flex-1">{rec.fitSummary}</p>
                  <button
                    type="button"
                    onClick={() =>
                      onUpdateTripInput({ ...tripInput, destinationId: rec.destinationId, mode: 'combined' })
                    }
                    className="mt-1 py-1.5 px-3 rounded-lg border border-[#E5E3DC] text-xs font-medium inline-flex items-center justify-center gap-1 hover:bg-[#14362B] hover:text-white"
                  >
                    <span>Select {rec.destinationName}</span>
                    <ArrowRight className="w-3.5 h-3.5" />
                  </button>
                </div>
              ))}
            </div>
          )}
        </section>
      )}

      {/* Itinerary Display with Add/Remove/Reorder Places */}
      {itinerary && (
        <section className="space-y-5">
          <div className="bg-white border border-[#E5E3DC] rounded-xl p-6 space-y-2">
            <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[#5C6560]">
              <span>
                Mode: {itinerary.mode === 'destination' ? 'Sightseeing only' : itinerary.mode === 'trek' ? 'Trek expedition' : 'Combined sightseeing + trek'}
              </span>
              <span className="font-mono">
                Generated {new Date(itinerary.generatedAt).toLocaleString()}
              </span>
            </div>
            <h2 className="font-display text-2xl font-bold text-[#1C211E]">
              {itinerary.tripTitle}
            </h2>
            <p className="text-sm text-[#3F4843] leading-relaxed">{itinerary.overview}</p>
            <div className="pt-2 border-t border-[#ECEAE3] text-xs text-[#5C6560]">
              <strong className="text-[#1C211E]">Budget alignment:</strong>{' '}
              {itinerary.budgetAssessment} · {itinerary.disclaimer}
            </div>
          </div>

          <div className="space-y-4">
            {itinerary.days.map((day, idx) => {
              const isEditing = editingDay === day.dayNumber && draftDay;
              return (
                <article
                  key={day.dayNumber}
                  className="bg-white border border-[#E5E3DC] rounded-xl p-6 space-y-4"
                >
                  <div className="flex flex-wrap items-start justify-between gap-3 pb-3 border-b border-[#ECEAE3]">
                    <div>
                      <div className="text-xs font-mono text-[#5C6560] flex flex-wrap items-center gap-x-2">
                        <span>
                          Day {day.dayNumber}
                          {getCalendarDateLabel(day.dayNumber)
                            ? ` · ${getCalendarDateLabel(day.dayNumber)}`
                            : ''}
                          {day.dayType ? ` · ${day.dayType}` : ''}
                        </span>
                        {!isEditing && day.durationHours && (
                          <span className="text-[#14362B] font-medium">
                            ({day.durationHours})
                          </span>
                        )}
                      </div>
                      {isEditing ? (
                        <div className="mt-1 flex flex-wrap items-center gap-2">
                          <input
                            type="text"
                            value={draftDay.title}
                            onChange={(e) => setDraftDay({ ...draftDay, title: e.target.value })}
                            className="px-2.5 py-1 rounded border border-[#14362B] font-display text-lg font-semibold w-full sm:w-80"
                          />
                          <input
                            type="text"
                            value={draftDay.durationHours || ''}
                            onChange={(e) =>
                              setDraftDay({ ...draftDay, durationHours: e.target.value })
                            }
                            placeholder="e.g. 6 hrs"
                            aria-label="Estimated visit duration"
                            className="px-2.5 py-1.5 rounded border border-[#E5E3DC] font-mono text-xs w-28"
                          />
                        </div>
                      ) : (
                        <h3 className="font-display text-xl font-semibold text-[#1C211E]">
                          {day.title}
                        </h3>
                      )}
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-mono text-xs font-semibold text-[#14362B] tabular-nums mr-1">
                        ~{formatInr(day.estimatedDailyExpenseInr)}/pax
                      </span>
                      <button
                        type="button"
                        onClick={() => moveDay(idx, -1)}
                        disabled={idx === 0}
                        className="p-1.5 rounded border border-[#E5E3DC] disabled:opacity-30 hover:bg-[#F7F6F2]"
                        aria-label={`Move day ${day.dayNumber} up`}
                      >
                        <ArrowUp className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => moveDay(idx, 1)}
                        disabled={idx === itinerary.days.length - 1}
                        className="p-1.5 rounded border border-[#E5E3DC] disabled:opacity-30 hover:bg-[#F7F6F2]"
                        aria-label={`Move day ${day.dayNumber} down`}
                      >
                        <ArrowDown className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => void handleRegenerateDay(day)}
                        disabled={regeneratingDay !== null}
                        className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-[#E5E3DC] text-xs font-medium hover:bg-[#F7F6F2] disabled:opacity-50"
                        title="Regenerate only this day with Gemini"
                      >
                        {regeneratingDay === day.dayNumber ? (
                          <Loader2 className="w-3.5 h-3.5 animate-spin" />
                        ) : (
                          <RefreshCw className="w-3.5 h-3.5" />
                        )}
                        <span className="hidden sm:inline">Regenerate day</span>
                      </button>
                      {isEditing ? (
                        <button
                          type="button"
                          onClick={saveDayEdit}
                          className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-[#14362B] text-white text-xs font-medium"
                        >
                          <Check className="w-3.5 h-3.5" />
                          <span>Save</span>
                        </button>
                      ) : (
                        <button
                          type="button"
                          onClick={() => {
                            setEditingDay(day.dayNumber);
                            setDraftDay({ ...day });
                          }}
                          className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg border border-[#E5E3DC] text-xs font-medium hover:bg-[#F7F6F2]"
                        >
                          <Pencil className="w-3.5 h-3.5" />
                          <span>Edit</span>
                        </button>
                      )}
                    </div>
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-3 gap-4 text-sm">
                    <div>
                      <div className="text-xs font-semibold text-[#14362B] mb-1">Morning</div>
                      {isEditing ? (
                        <textarea
                          rows={2}
                          value={draftDay.morning}
                          onChange={(e) => setDraftDay({ ...draftDay, morning: e.target.value })}
                          className="w-full p-2 rounded border border-[#E5E3DC] text-xs"
                        />
                      ) : (
                        <p className="text-[#3F4843]">{day.morning}</p>
                      )}
                    </div>
                    <div>
                      <div className="text-xs font-semibold text-[#14362B] mb-1">Afternoon</div>
                      {isEditing ? (
                        <textarea
                          rows={2}
                          value={draftDay.afternoon}
                          onChange={(e) => setDraftDay({ ...draftDay, afternoon: e.target.value })}
                          className="w-full p-2 rounded border border-[#E5E3DC] text-xs"
                        />
                      ) : (
                        <p className="text-[#3F4843]">{day.afternoon}</p>
                      )}
                    </div>
                    <div>
                      <div className="text-xs font-semibold text-[#14362B] mb-1">Evening</div>
                      {isEditing ? (
                        <textarea
                          rows={2}
                          value={draftDay.evening}
                          onChange={(e) => setDraftDay({ ...draftDay, evening: e.target.value })}
                          className="w-full p-2 rounded border border-[#E5E3DC] text-xs"
                        />
                      ) : (
                        <p className="text-[#3F4843]">{day.evening}</p>
                      )}
                    </div>
                  </div>

                  {/* Interactive Places List (Add / Remove) */}
                  <div className="pt-3 border-t border-[#F1EFE9] space-y-2">
                    <div className="text-xs font-semibold text-[#1C211E]">Places scheduled</div>
                    <div className="flex flex-wrap gap-2">
                      {day.placesToVisit.map((place, pIdx) => (
                        <span
                          key={`${place}-${pIdx}`}
                          className="inline-flex items-center gap-1.5 text-xs text-[#3F4843] bg-[#F5F4EF] px-2.5 py-1 rounded-md"
                        >
                          <span>{place}</span>
                          <button
                            type="button"
                            onClick={() => removePlaceFromDay(day.dayNumber, pIdx)}
                            className="text-[#76807A] hover:text-[#B3391E]"
                            aria-label={`Remove ${place}`}
                          >
                            <Trash2 className="w-3 h-3" />
                          </button>
                        </span>
                      ))}
                    </div>
                    <div className="flex gap-2 max-w-sm pt-1">
                      <input
                        type="text"
                        value={newPlaceByDay[day.dayNumber] || ''}
                        onChange={(e) =>
                          setNewPlaceByDay((prev) => ({
                            ...prev,
                            [day.dayNumber]: e.target.value,
                          }))
                        }
                        placeholder="Add a stop or café..."
                        className="flex-1 h-8 px-2.5 rounded-md border border-[#E5E3DC] text-xs"
                      />
                      <button
                        type="button"
                        onClick={() => addPlaceToDay(day.dayNumber)}
                        className="h-8 px-3 rounded-md border border-[#14362B] text-xs font-medium text-[#14362B] hover:bg-[#E6EFEA] inline-flex items-center gap-1"
                      >
                        <Plus className="w-3 h-3" />
                        <span>Add</span>
                      </button>
                    </div>
                  </div>

                  <div className="text-xs text-[#5C6560] bg-[#FAF9F6] rounded-lg px-3.5 py-2.5 flex flex-col sm:flex-row sm:justify-between gap-2">
                    <span>
                      <strong className="text-[#1C211E]">Transport:</strong>{' '}
                      {day.transportationSuggestion}
                    </span>
                    <span>
                      <strong className="text-[#1C211E]">Food:</strong> {day.foodSuggestion}
                    </span>
                  </div>
                </article>
              );
            })}
          </div>
        </section>
      )}
    </div>
  );
}
