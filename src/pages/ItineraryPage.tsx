import React, { useState } from 'react';
import {
  AlertCircle,
  CalendarDays,
  Check,
  Loader2,
  Pencil,
  RefreshCw,
  Sparkles,
} from 'lucide-react';
import { api } from '../services/api';
import type {
  Destination,
  GeneratedItinerary,
  ItineraryDay,
  TripPlanInput,
} from '../types/travel';
import { formatInr } from '../utils/budget';

interface ItineraryPageProps {
  destination: Destination;
  tripInput: TripPlanInput;
  itinerary: GeneratedItinerary | null;
  onUpdateItinerary: (next: GeneratedItinerary) => void;
}

export function ItineraryPage({
  destination,
  tripInput,
  itinerary,
  onUpdateItinerary,
}: ItineraryPageProps) {
  const [generating, setGenerating] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [customNote, setCustomNote] = useState('');
  const [editingDay, setEditingDay] = useState<number | null>(null);
  const [draftDay, setDraftDay] = useState<ItineraryDay | null>(null);

  const handleGenerate = async () => {
    setError(null);
    setGenerating(true);
    try {
      const result = await api.generateItinerary({
        ...tripInput,
        customInstruction: customNote.trim() || undefined,
      });
      onUpdateItinerary(result);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'Unable to generate itinerary from Gemini right now.'
      );
    } finally {
      setGenerating(false);
    }
  };

  const startEditDay = (day: ItineraryDay) => {
    setEditingDay(day.dayNumber);
    setDraftDay({ ...day });
  };

  const saveEditDay = () => {
    if (!itinerary || !draftDay) return;
    const nextDays = itinerary.days.map((d) =>
      d.dayNumber === draftDay.dayNumber ? draftDay : d
    );
    onUpdateItinerary({ ...itinerary, days: nextDays });
    setEditingDay(null);
    setDraftDay(null);
  };

  return (
    <div className="space-y-8">
      <header className="flex flex-col lg:flex-row lg:items-end justify-between gap-4">
        <div className="space-y-1">
          <h1 className="font-display text-3xl font-bold tracking-tight text-[#1C211E]">
            AI itinerary generator
          </h1>
          <p className="text-sm text-[#5C6560]">
            Day-wise schedule for {tripInput.startingCity} → {destination.name} (
            {tripInput.departureDate} to {tripInput.returnDate} · {tripInput.travellers} pax).
            Edit any day inline or regenerate with custom preferences.
          </p>
        </div>
      </header>

      {/* Controls Bar */}
      <section className="bg-white border border-[#E5E3DC] rounded-xl p-5 flex flex-col md:flex-row gap-3">
        <input
          type="text"
          value={customNote}
          onChange={(e) => setCustomNote(e.target.value)}
          placeholder="Optional adjustment (e.g., slower acclimatization pace, add a café rest morning, reduce costs)..."
          className="flex-1 h-11 px-3.5 rounded-lg border border-[#E5E3DC] text-sm focus:border-[#14362B] focus:outline-none"
        />
        <button
          type="button"
          onClick={handleGenerate}
          disabled={generating}
          className="h-11 px-5 rounded-lg bg-[#14362B] text-white text-sm font-medium hover:bg-[#1E4A3B] disabled:opacity-60 inline-flex items-center justify-center gap-2 whitespace-nowrap shrink-0"
        >
          {generating ? (
            <>
              <Loader2 className="w-4 h-4 animate-spin" />
              <span>Generating...</span>
            </>
          ) : itinerary ? (
            <>
              <RefreshCw className="w-4 h-4" />
              <span>Regenerate itinerary</span>
            </>
          ) : (
            <>
              <Sparkles className="w-4 h-4 text-[#E89158]" />
              <span>Generate with Gemini</span>
            </>
          )}
        </button>
      </section>

      {error && (
        <div className="flex items-start gap-2.5 p-4 rounded-xl bg-[#FDF0ED] border border-[#F2C7BD] text-sm text-[#992F17]">
          <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
          <span>{error}</span>
        </div>
      )}

      {!itinerary ? (
        <div className="bg-white border border-[#E5E3DC] rounded-xl p-12 text-center space-y-4">
          <CalendarDays className="w-8 h-8 text-[#5C6560] mx-auto" strokeWidth={1.5} />
          <div className="space-y-1 max-w-md mx-auto">
            <h2 className="font-display text-xl font-semibold text-[#1C211E]">
              No itinerary generated yet for {destination.name}
            </h2>
            <p className="text-sm text-[#5C6560]">
              Click &ldquo;Generate with Gemini&rdquo; above to create a grounded day-by-day plan
              using your budget, group size, food preference, and selected sample options.
            </p>
          </div>
          <button
            type="button"
            onClick={handleGenerate}
            disabled={generating}
            className="px-5 py-2.5 rounded-lg bg-[#14362B] text-white text-sm font-medium hover:bg-[#1E4A3B] inline-flex items-center gap-2 disabled:opacity-60"
          >
            {generating ? (
              <Loader2 className="w-4 h-4 animate-spin" />
            ) : (
              <Sparkles className="w-4 h-4 text-[#E89158]" />
            )}
            <span>Generate my itinerary</span>
          </button>
        </div>
      ) : (
        <div className="space-y-6">
          {/* Overview Card */}
          <section className="bg-white border border-[#E5E3DC] rounded-xl p-6 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[#5C6560]">
              <span>
                Source: {itinerary.source === 'gemini-ai' ? 'Gemini AI (Grounded)' : 'Sample Template'}
              </span>
              <span className="font-mono">
                Generated {new Date(itinerary.generatedAt).toLocaleString()}
              </span>
            </div>
            <h2 className="font-display text-2xl font-bold text-[#1C211E]">
              {itinerary.tripTitle}
            </h2>
            <p className="text-sm text-[#3F4843] leading-relaxed max-w-4xl">
              {itinerary.overview}
            </p>
            <div className="pt-3 border-t border-[#ECEAE3] text-xs text-[#3F4843] grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <span className="font-semibold text-[#1C211E]">Budget alignment: </span>
                {itinerary.budgetAssessment}
              </div>
              <div className="text-[#5C6560]">{itinerary.disclaimer}</div>
            </div>
          </section>

          {/* Day Cards */}
          <div className="space-y-4">
            {itinerary.days.map((day) => {
              const isEditing = editingDay === day.dayNumber && draftDay;
              return (
                <article
                  key={day.dayNumber}
                  className="bg-white border border-[#E5E3DC] rounded-xl p-6 space-y-4"
                >
                  <div className="flex flex-wrap items-start justify-between gap-3 pb-3 border-b border-[#ECEAE3]">
                    <div>
                      <div className="text-xs font-mono text-[#5C6560]">Day {day.dayNumber}</div>
                      {isEditing ? (
                        <input
                          type="text"
                          value={draftDay.title}
                          onChange={(e) => setDraftDay({ ...draftDay, title: e.target.value })}
                          className="mt-1 px-2.5 py-1 rounded border border-[#14362B] font-display text-lg font-semibold w-full sm:w-96"
                        />
                      ) : (
                        <h3 className="font-display text-xl font-semibold text-[#1C211E]">
                          {day.title}
                        </h3>
                      )}
                    </div>
                    <div className="flex items-center gap-3">
                      <span className="font-mono text-sm font-semibold text-[#14362B] tabular-nums">
                        Est. {formatInr(day.estimatedDailyExpenseInr)}/pax
                      </span>
                      {isEditing ? (
                        <button
                          type="button"
                          onClick={saveEditDay}
                          className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-[#14362B] text-white text-xs font-medium"
                        >
                          <Check className="w-3.5 h-3.5" />
                          <span>Save</span>
                        </button>
                      ) : (
                        <button
                          type="button"
                          onClick={() => startEditDay(day)}
                          className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg border border-[#E5E3DC] text-xs font-medium text-[#3F4843] hover:bg-[#F7F6F2]"
                        >
                          <Pencil className="w-3.5 h-3.5" />
                          <span>Edit</span>
                        </button>
                      )}
                    </div>
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-3 gap-5 text-sm">
                    <div className="space-y-1">
                      <div className="text-xs font-semibold text-[#14362B]">Morning</div>
                      {isEditing ? (
                        <textarea
                          rows={3}
                          value={draftDay.morning}
                          onChange={(e) => setDraftDay({ ...draftDay, morning: e.target.value })}
                          className="w-full p-2 rounded border border-[#E5E3DC] text-xs"
                        />
                      ) : (
                        <p className="text-[#3F4843] leading-relaxed">{day.morning}</p>
                      )}
                    </div>

                    <div className="space-y-1">
                      <div className="text-xs font-semibold text-[#14362B]">Afternoon</div>
                      {isEditing ? (
                        <textarea
                          rows={3}
                          value={draftDay.afternoon}
                          onChange={(e) => setDraftDay({ ...draftDay, afternoon: e.target.value })}
                          className="w-full p-2 rounded border border-[#E5E3DC] text-xs"
                        />
                      ) : (
                        <p className="text-[#3F4843] leading-relaxed">{day.afternoon}</p>
                      )}
                    </div>

                    <div className="space-y-1">
                      <div className="text-xs font-semibold text-[#14362B]">Evening</div>
                      {isEditing ? (
                        <textarea
                          rows={3}
                          value={draftDay.evening}
                          onChange={(e) => setDraftDay({ ...draftDay, evening: e.target.value })}
                          className="w-full p-2 rounded border border-[#E5E3DC] text-xs"
                        />
                      ) : (
                        <p className="text-[#3F4843] leading-relaxed">{day.evening}</p>
                      )}
                    </div>
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-3 gap-4 pt-3 border-t border-[#F1EFE9] text-xs text-[#4A534E]">
                    <div>
                      <span className="font-semibold text-[#1C211E] block mb-0.5">
                        Transport suggestion
                      </span>
                      {day.transportationSuggestion}
                    </div>
                    <div>
                      <span className="font-semibold text-[#1C211E] block mb-0.5">
                        Food suggestion
                      </span>
                      {day.foodSuggestion}
                    </div>
                    <div>
                      <span className="font-semibold text-[#1C211E] block mb-0.5">
                        Places to visit
                      </span>
                      {day.placesToVisit.length > 0 ? day.placesToVisit.join(' · ') : 'Trail route'}
                    </div>
                  </div>

                  <div className="text-xs text-[#5C6560] bg-[#FAF9F6] rounded-lg px-3.5 py-2.5">
                    <span className="font-medium text-[#1C211E]">Practical note: </span>
                    {isEditing ? (
                      <input
                        type="text"
                        value={draftDay.practicalNotes}
                        onChange={(e) =>
                          setDraftDay({ ...draftDay, practicalNotes: e.target.value })
                        }
                        className="w-full mt-1 px-2 py-1 rounded border border-[#E5E3DC] bg-white text-xs"
                      />
                    ) : (
                      day.practicalNotes
                    )}
                  </div>
                </article>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}
