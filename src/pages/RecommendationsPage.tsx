import React, { useMemo, useState } from 'react';
import {
  ArrowRight,
  Check,
  Clock,
  Loader2,
  MapPin,
  Scale,
  Sparkles,
} from 'lucide-react';
import { SafeImage } from '../components/SafeImage';
import { api } from '../services/api';
import type {
  AIDestinationRecommendation,
  Destination,
  NavigationPage,
  TravelHub,
  TravelInterest,
} from '../types/travel';
import { formatInr } from '../utils/budget';

const ALL_INTERESTS: TravelInterest[] = [
  'Mountains',
  'Beaches',
  'Trekking',
  'Adventure',
  'Nature',
  'Historical places',
  'Culture',
  'Food',
  'Relaxation',
  'Photography',
];

const SEASONS = ['Any season', 'Mar–Jun (Summer)', 'Jul–Sep (Monsoon/Bloom)', 'Oct–Nov (Autumn)', 'Dec–Feb (Winter Snow)'];
const STYLES = ['Balanced', 'Budget backpacker', 'Family comfortable', 'Slow scenic', 'High-adventure'];
const WEATHER_PREFS = ['Any', 'Crisp cool', 'Snowy winter', 'Pleasant sunny', 'Misty green'];

interface RecommendationsPageProps {
  travelHubs: TravelHub[];
  destinations: Destination[];
  startingCity: string;
  travellers: number;
  totalBudgetInr: number;
  onSelectHub: (hubId: string, navigateTo?: NavigationPage) => void;
  onComparePair: (hubIdA: string, hubIdB: string) => void;
}

export function RecommendationsPage({
  travelHubs,
  destinations,
  startingCity: defaultCity,
  travellers: defaultTravellers,
  totalBudgetInr: defaultBudget,
  onSelectHub,
  onComparePair,
}: RecommendationsPageProps) {
  const [startingCity, setStartingCity] = useState(defaultCity);
  const [totalBudgetInr, setTotalBudgetInr] = useState(defaultBudget);
  const [durationDays, setDurationDays] = useState(5);
  const [travellers, setTravellers] = useState(defaultTravellers);
  const [season, setSeason] = useState('Any season');
  const [style, setStyle] = useState('Balanced');
  const [weatherPref, setWeatherPref] = useState('Any');
  const [selectedInterests, setSelectedInterests] = useState<TravelInterest[]>([
    'Mountains',
    'Nature',
    'Food',
  ]);
  const [compareIds, setCompareIds] = useState<string[]>([]);
  const [aiLoading, setAiLoading] = useState(false);
  const [aiResults, setAiResults] = useState<AIDestinationRecommendation[] | null>(null);
  const [aiAdvice, setAiAdvice] = useState<string | null>(null);
  const [aiError, setAiError] = useState<string | null>(null);

  const perPersonBudget = Math.round(totalBudgetInr / Math.max(1, travellers));

  const toggleInterest = (item: TravelInterest) => {
    setSelectedInterests((prev) =>
      prev.includes(item) ? prev.filter((i) => i !== item) : [...prev, item]
    );
  };

  const toggleCompare = (hubId: string) => {
    setCompareIds((prev) => {
      if (prev.includes(hubId)) return prev.filter((id) => id !== hubId);
      if (prev.length >= 2) return [prev[1], hubId];
      return [...prev, hubId];
    });
  };

  const scoredHubs = useMemo(() => {
    return travelHubs
      .map((hub) => {
        let score = 40;
        const reasons: string[] = [];

        const hubTags = hub.tags || ['Mountains', 'Nature'];
        const matchedTags = selectedInterests.filter((i) => hubTags.includes(i));
        if (matchedTags.length > 0) {
          score += matchedTags.length * 14;
          reasons.push(`Matches ${matchedTags.slice(0, 3).join(', ')}`);
        }

        if (hub.startingEstimatePerPersonInr <= perPersonBudget) {
          score += 22;
          reasons.push(`Fits ~${formatInr(hub.startingEstimatePerPersonInr)}/person estimate`);
        } else {
          reasons.push(`Slightly above per-person budget (~${formatInr(hub.startingEstimatePerPersonInr)})`);
        }

        const dayDiff = Math.abs(hub.recommendedDays - durationDays);
        if (dayDiff <= 1) {
          score += 18;
          reasons.push(`Ideal for ${durationDays}-day schedule`);
        } else if (dayDiff === 2) {
          score += 8;
        }

        if (season.includes('Winter') && hub.bestSeason.toLowerCase().includes('dec')) {
          score += 16;
          reasons.push('Prime winter snow season');
        } else if (season.includes('Monsoon') && hub.bestSeason.toLowerCase().includes('july')) {
          score += 18;
          reasons.push('Peak summer/bloom season');
        } else if (season.includes('Summer') && (hub.bestSeason.toLowerCase().includes('mar') || hub.bestSeason.toLowerCase().includes('june') || hub.bestSeason.toLowerCase().includes('may'))) {
          score += 12;
          reasons.push('Great summer window');
        }

        if (style === 'Budget backpacker' && hub.startingEstimatePerPersonInr <= 12500) {
          score += 12;
          reasons.push('Budget-friendly base & stays');
        }
        if (weatherPref === 'Snowy winter' && hub.bestSeason.toLowerCase().includes('dec')) {
          score += 10;
        }

        const linkedTreks = destinations.filter((d) => hub.linkedTrekIds.includes(d.id));
        const estGroup = hub.startingEstimatePerPersonInr * Math.max(1, travellers);

        return {
          hub,
          score: Math.min(99, score),
          reasons: reasons.slice(0, 3),
          linkedTreks,
          estGroup,
        };
      })
      .sort((a, b) => b.score - a.score);
  }, [travelHubs, destinations, selectedInterests, perPersonBudget, durationDays, season, style, weatherPref, travellers]);

  const handleAskGemini = async () => {
    setAiError(null);
    setAiLoading(true);
    try {
      const res = await api.getRecommendations({
        startingCity,
        budgetPerPersonInr: perPersonBudget,
        durationDays,
        travellers,
        interests: selectedInterests.length > 0 ? selectedInterests : ['Mountains'],
        preferredSeason: season === 'Any season' ? undefined : season,
      });
      setAiResults(res.recommendations);
      setAiAdvice(res.overallAdvice);
    } catch (err) {
      setAiError(err instanceof Error ? err.message : 'Unable to reach Gemini recommendations right now.');
    } finally {
      setAiLoading(false);
    }
  };

  return (
    <div className="space-y-8">
      <header className="flex flex-col lg:flex-row lg:items-end justify-between gap-4">
        <div className="space-y-1">
          <h1 className="font-display text-3xl font-bold tracking-tight text-[#1C211E]">
            Smart destination discovery
          </h1>
          <p className="text-sm text-[#5C6560]">
            Discover Indian mountain destinations matched deterministically to your budget, travel
            days, season, weather, and interests — with optional Gemini AI ranking.
          </p>
        </div>

        {compareIds.length === 2 && (
          <button
            type="button"
            onClick={() => onComparePair(compareIds[0], compareIds[1])}
            className="h-10 px-4 rounded-lg bg-[#C86428] text-white text-xs sm:text-sm font-medium hover:bg-[#B3551D] inline-flex items-center gap-2 whitespace-nowrap self-start lg:self-auto"
          >
            <Scale className="w-4 h-4" />
            <span>Compare selected (2)</span>
          </button>
        )}
      </header>

      {/* Preference Filters */}
      <section className="bg-white border border-[#E5E3DC] rounded-2xl p-6 space-y-5">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-4">
          <label className="space-y-1 block">
            <span className="text-xs font-medium text-[#5C6560]">Starting city</span>
            <input
              type="text"
              value={startingCity}
              onChange={(e) => setStartingCity(e.target.value)}
              className="w-full h-10 px-3 rounded-lg border border-[#E5E3DC] text-sm"
            />
          </label>
          <label className="space-y-1 block">
            <span className="text-xs font-medium text-[#5C6560]">Total budget (INR)</span>
            <input
              type="number"
              min={4000}
              step={1000}
              value={totalBudgetInr}
              onChange={(e) => setTotalBudgetInr(Math.max(1000, Number(e.target.value) || 0))}
              className="w-full h-10 px-3 rounded-lg border border-[#E5E3DC] font-mono text-sm tabular-nums"
            />
          </label>
          <label className="space-y-1 block">
            <span className="text-xs font-medium text-[#5C6560]">Travel days</span>
            <input
              type="number"
              min={2}
              max={15}
              value={durationDays}
              onChange={(e) => setDurationDays(Math.max(2, Math.min(15, Number(e.target.value) || 5)))}
              className="w-full h-10 px-3 rounded-lg border border-[#E5E3DC] font-mono text-sm tabular-nums"
            />
          </label>
          <label className="space-y-1 block">
            <span className="text-xs font-medium text-[#5C6560]">Travellers</span>
            <input
              type="number"
              min={1}
              max={20}
              value={travellers}
              onChange={(e) => setTravellers(Math.max(1, Math.min(20, Number(e.target.value) || 1)))}
              className="w-full h-10 px-3 rounded-lg border border-[#E5E3DC] font-mono text-sm tabular-nums"
            />
          </label>
          <label className="space-y-1 block">
            <span className="text-xs font-medium text-[#5C6560]">Season</span>
            <select
              value={season}
              onChange={(e) => setSeason(e.target.value)}
              className="w-full h-10 px-3 rounded-lg border border-[#E5E3DC] bg-white text-xs"
            >
              {SEASONS.map((s) => (
                <option key={s} value={s}>{s}</option>
              ))}
            </select>
          </label>
          <label className="space-y-1 block">
            <span className="text-xs font-medium text-[#5C6560]">Travel style</span>
            <select
              value={style}
              onChange={(e) => setStyle(e.target.value)}
              className="w-full h-10 px-3 rounded-lg border border-[#E5E3DC] bg-white text-xs"
            >
              {STYLES.map((s) => (
                <option key={s} value={s}>{s}</option>
              ))}
            </select>
          </label>
        </div>

        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 pt-2 border-t border-[#ECEAE3]">
          <div className="space-y-2">
            <span className="text-xs font-medium text-[#5C6560]">Interests</span>
            <div className="flex flex-wrap gap-1.5">
              {ALL_INTERESTS.map((interest) => {
                const active = selectedInterests.includes(interest);
                return (
                  <button
                    key={interest}
                    type="button"
                    onClick={() => toggleInterest(interest)}
                    className={`px-3 py-1.5 rounded-lg text-xs font-medium border transition-colors ${
                      active
                        ? 'bg-[#14362B] text-white border-[#14362B]'
                        : 'bg-[#FAF9F6] text-[#3F4843] border-[#E5E3DC] hover:border-[#14362B]'
                    }`}
                  >
                    {interest}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="flex items-center gap-3 shrink-0 self-start lg:self-end">
            <select
              value={weatherPref}
              onChange={(e) => setWeatherPref(e.target.value)}
              aria-label="Preferred weather"
              className="h-10 px-3 rounded-lg border border-[#E5E3DC] bg-white text-xs"
            >
              {WEATHER_PREFS.map((w) => (
                <option key={w} value={w}>Weather: {w}</option>
              ))}
            </select>
            <button
              type="button"
              onClick={handleAskGemini}
              disabled={aiLoading}
              className="h-10 px-4 rounded-lg bg-[#14362B] text-white text-xs font-semibold hover:bg-[#1E4A3B] disabled:opacity-60 inline-flex items-center gap-2 whitespace-nowrap"
            >
              {aiLoading ? <Loader2 className="w-4 h-4 animate-spin" /> : <Sparkles className="w-4 h-4 text-[#E89158]" />}
              <span>AI Rank Top 3</span>
            </button>
          </div>
        </div>

        <p className="text-[11px] text-[#5C6560]">
          Tip: Select up to 2 destinations below using &ldquo;Compare&rdquo; to launch a side-by-side cost & trade-off comparison.
          Note: Beaches are currently outside our Himalayan-focused seed catalogue — future coastal regions can be added seamlessly.
        </p>
      </section>

      {/* Optional Gemini AI Highlight Panel */}
      {(aiError || aiResults) && (
        <section className="bg-white border border-[#E5E3DC] rounded-2xl p-6 space-y-4">
          <div className="flex items-center gap-2 text-sm font-semibold text-[#1C211E]">
            <Sparkles className="w-4 h-4 text-[#C86428]" />
            <span>Gemini AI ranked recommendations</span>
          </div>
          {aiError ? (
            <p className="text-xs text-[#B3391E]">{aiError}</p>
          ) : (
            <>
              {aiAdvice && <p className="text-sm text-[#4A534E] leading-relaxed">{aiAdvice}</p>}
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                {aiResults?.map((rec) => (
                  <div key={rec.destinationId} className="rounded-xl border border-[#ECEAE3] bg-[#FAF9F6] p-4 space-y-2">
                    <div className="flex justify-between gap-2">
                      <span className="font-display font-semibold text-[#1C211E]">{rec.destinationName}</span>
                      <span className="font-mono text-xs font-semibold text-[#14362B] tabular-nums">
                        ~{formatInr(rec.estimatedTotalPerPersonInr)}/pax
                      </span>
                    </div>
                    <p className="text-xs text-[#4A534E]">{rec.fitSummary}</p>
                    <p className="text-[11px] text-[#5C6560]"><strong>Trade-off:</strong> {rec.tradeOffs}</p>
                  </div>
                ))}
              </div>
            </>
          )}
        </section>
      )}

      {/* Ranked Destinations Grid */}
      <section className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-6">
        {scoredHubs.map(({ hub, score, reasons, linkedTreks, estGroup }) => {
          const isCompared = compareIds.includes(hub.id);
          return (
            <article
              key={hub.id}
              className={`bg-white border rounded-2xl overflow-hidden flex flex-col transition-all duration-200 hover:-translate-y-0.5 ${
                isCompared ? 'border-[#C86428]' : 'border-[#E5E3DC]'
              }`}
            >
              <div className="relative aspect-[16/10] overflow-hidden bg-[#EAE8E1]">
                <SafeImage
                  src={hub.imageUrl}
                  alt={hub.name}
                  className="w-full h-full object-cover hover:scale-[1.03] transition-transform duration-300"
                  fallbackLabel={hub.name}
                />
                <div className="absolute inset-0 bg-gradient-to-t from-black/65 via-transparent to-transparent" />
                <div className="absolute bottom-3 left-4 right-4 flex items-end justify-between gap-2 text-white">
                  <div>
                    <div className="text-[11px] text-white/80">{hub.state} · {hub.bestSeason}</div>
                    <h2 className="font-display text-xl font-bold leading-tight">{hub.name}</h2>
                  </div>
                  <div className="font-mono text-xs font-semibold bg-black/50 backdrop-blur-sm px-2.5 py-1 rounded-md tabular-nums">
                    {score}% match
                  </div>
                </div>
              </div>

              <div className="p-5 flex-1 flex flex-col gap-3">
                <p className="text-xs text-[#4A534E] leading-relaxed">{hub.summary}</p>

                <div className="grid grid-cols-2 gap-2 py-2.5 border-y border-[#ECEAE3] text-xs">
                  <div>
                    <span className="text-[#5C6560] block">Est. total ({travellers} pax)</span>
                    <span className="font-mono font-semibold text-[#14362B] tabular-nums">
                      ~{formatInr(estGroup)}
                    </span>
                  </div>
                  <div className="text-right">
                    <span className="text-[#5C6560] block">Recommended stay</span>
                    <span className="font-mono font-semibold text-[#1C211E] tabular-nums">
                      {hub.recommendedDays} days
                    </span>
                  </div>
                </div>

                <div className="flex flex-wrap gap-x-3 gap-y-1 text-[11px] text-[#5C6560]">
                  {hub.distanceFromJaipurKm && (
                    <span className="inline-flex items-center gap-1">
                      <MapPin className="w-3 h-3" />
                      ~{hub.distanceFromJaipurKm} km
                    </span>
                  )}
                  {hub.approxTravelHours && (
                    <span className="inline-flex items-center gap-1">
                      <Clock className="w-3 h-3" />
                      {hub.approxTravelHours}
                    </span>
                  )}
                </div>

                <div className="text-xs text-[#4A534E] space-y-1 flex-1">
                  <div className="font-semibold text-[#1C211E]">Why it matches:</div>
                  <ul className="space-y-0.5 text-[11px] text-[#5C6560]">
                    {reasons.map((r) => (
                      <li key={r}>· {r}</li>
                    ))}
                  </ul>
                  {linkedTreks.length > 0 && (
                    <div className="text-[11px] text-[#5C6560] pt-1">
                      <strong className="text-[#1C211E]">Treks:</strong>{' '}
                      {linkedTreks.map((t) => t.name).join(', ')}
                    </div>
                  )}
                </div>

                <div className="flex gap-2 pt-2">
                  <button
                    type="button"
                    onClick={() => onSelectHub(hub.id, 'destinations')}
                    className="flex-1 py-2 px-3 rounded-lg bg-[#14362B] text-white text-xs font-medium hover:bg-[#1E4A3B] inline-flex items-center justify-center gap-1.5 whitespace-nowrap"
                  >
                    <span>Explore</span>
                    <ArrowRight className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => toggleCompare(hub.id)}
                    className={`py-2 px-3 rounded-lg border text-xs font-medium inline-flex items-center gap-1 whitespace-nowrap ${
                      isCompared
                        ? 'border-[#C86428] bg-[#F8ECE3] text-[#B3551D]'
                        : 'border-[#E5E3DC] text-[#1C211E] hover:bg-[#FAF9F6]'
                    }`}
                  >
                    {isCompared && <Check className="w-3.5 h-3.5" />}
                    <span>{isCompared ? 'Added' : 'Compare'}</span>
                  </button>
                </div>
              </div>
            </article>
          );
        })}
      </section>
    </div>
  );
}
