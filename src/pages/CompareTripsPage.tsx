import React, { useMemo, useState } from 'react';
import { AlertCircle, Loader2, Sparkles } from 'lucide-react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { WeatherPanel } from '../components/WeatherPanel';
import { api } from '../services/api';
import type {
  BudgetPlannerPreferences,
  Destination,
  TravelHub,
  TrekPackage,
  TripComparisonAIResponse,
} from '../types/travel';
import {
  calculateBudget,
  calculateDetailedBudgetAmounts,
  formatInr,
} from '../utils/budget';

interface CompareOptionRef {
  kind: 'hub' | 'trek';
  id: string;
  label: string;
  hubId: string;
  destinationId: string;
}

interface CompareTripsPageProps {
  travelHubs: TravelHub[];
  destinations: Destination[];
  packages: TrekPackage[];
  initialPair?: [string, string] | null;
}

export function CompareTripsPage({
  travelHubs,
  destinations,
  packages,
  initialPair,
}: CompareTripsPageProps) {
  const allOptions: CompareOptionRef[] = useMemo(() => {
    const hubs = travelHubs.map((h) => ({
      kind: 'hub' as const,
      id: `hub:${h.id}`,
      label: `${h.name} (Destination)`,
      hubId: h.id,
      destinationId: h.linkedTrekIds[0] || destinations[0].id,
    }));
    const treks = destinations.map((d) => ({
      kind: 'trek' as const,
      id: `trek:${d.id}`,
      label: `${d.name} (Trek)`,
      hubId: d.hubId,
      destinationId: d.id,
    }));
    return [...hubs, ...treks];
  }, [travelHubs, destinations]);

  const [optAId, setOptAId] = useState(
    initialPair ? `hub:${initialPair[0]}` : 'hub:manali'
  );
  const [optBId, setOptBId] = useState(
    initialPair ? `hub:${initialPair[1]}` : 'hub:kasol'
  );
  const [durationDays, setDurationDays] = useState(6);
  const [travellers, setTravellers] = useState(2);
  const [totalBudgetInr, setTotalBudgetInr] = useState(30000);
  const [stayType, setStayType] = useState<BudgetPlannerPreferences['stayType']>('Standard hotel');
  const [aiLoading, setAiLoading] = useState(false);
  const [aiError, setAiError] = useState<string | null>(null);
  const [aiResult, setAiResult] = useState<TripComparisonAIResponse | null>(null);

  const optionA = allOptions.find((o) => o.id === optAId) ?? allOptions[0];
  const optionB = allOptions.find((o) => o.id === optBId) ?? allOptions[1];

  const evaluateOption = (opt: CompareOptionRef) => {
    const hub = travelHubs.find((h) => h.id === opt.hubId) ?? travelHubs[0];
    const trek = destinations.find((d) => d.id === opt.destinationId) ?? destinations[0];
    const pkg =
      opt.kind === 'trek'
        ? packages
            .filter((p) => p.destinationId === trek.id)
            .sort((a, b) => a.pricePerPersonInr - b.pricePerPersonInr)[0]
        : undefined;

    const prefs: BudgetPlannerPreferences = {
      startingCity: 'Jaipur',
      hubId: hub.id,
      destinationId: trek.id,
      departureDate: '2027-06-18',
      returnDate: '2027-06-23',
      durationDays,
      adults: travellers,
      children: 0,
      transportMode: 'Bus',
      travelComfort: 'Standard',
      stayType,
      rooms: Math.max(1, Math.ceil(travellers / 2)),
      roomSharing: 'Twin sharing',
      customNightlyRateInr: null,
      foodPreference: 'Pure vegetarian',
      foodTier: 'Standard meals',
      customFoodPerPersonPerDayInr: null,
      activities:
        opt.kind === 'trek'
          ? ['Trekking', 'Local transportation']
          : ['Sightseeing', 'Local experiences', 'Local transportation'],
      includeTrekPackage: opt.kind === 'trek',
      selectedPackageId: pkg?.id,
      budgetAmountInr: totalBudgetInr,
      budgetScope: 'group',
    };

    const amounts = calculateDetailedBudgetAmounts(prefs, pkg);
    const calc = calculateBudget(amounts, totalBudgetInr, travellers, durationDays, prefs);

    return {
      opt,
      hub,
      trek,
      pkg,
      amounts,
      calc,
      hiddenGemsCount: hub.attractions.filter((a) => a.category === 'Hidden Gem').length,
      foodSpots: hub.attractions.filter((a) => a.category === 'Local Food').map((a) => a.name),
    };
  };

  const dataA = useMemo(() => evaluateOption(optionA), [optionA, durationDays, travellers, totalBudgetInr, stayType]);
  const dataB = useMemo(() => evaluateOption(optionB), [optionB, durationDays, travellers, totalBudgetInr, stayType]);

  const chartData = [
    {
      category: 'Transport',
      [dataA.opt.label.split(' (')[0]]:
        dataA.amounts.outboundTransport + dataA.amounts.returnTransport + dataA.amounts.localTransport,
      [dataB.opt.label.split(' (')[0]]:
        dataB.amounts.outboundTransport + dataB.amounts.returnTransport + dataB.amounts.localTransport,
    },
    {
      category: 'Stay',
      [dataA.opt.label.split(' (')[0]]: dataA.amounts.accommodation,
      [dataB.opt.label.split(' (')[0]]: dataB.amounts.accommodation,
    },
    {
      category: 'Food',
      [dataA.opt.label.split(' (')[0]]: dataA.amounts.food,
      [dataB.opt.label.split(' (')[0]]: dataB.amounts.food,
    },
    {
      category: 'Trek / Activities',
      [dataA.opt.label.split(' (')[0]]:
        dataA.amounts.trekPackage + dataA.amounts.adventureActivities + dataA.amounts.sightseeingFees,
      [dataB.opt.label.split(' (')[0]]:
        dataB.amounts.trekPackage + dataB.amounts.adventureActivities + dataB.amounts.sightseeingFees,
    },
    {
      category: 'Buffer & Misc',
      [dataA.opt.label.split(' (')[0]]: dataA.amounts.shoppingMisc + dataA.amounts.contingency,
      [dataB.opt.label.split(' (')[0]]: dataB.amounts.shoppingMisc + dataB.amounts.contingency,
    },
  ];

  const keyA = dataA.opt.label.split(' (')[0];
  const keyB = dataB.opt.label.split(' (')[0];

  const handleAiCompare = async () => {
    setAiError(null);
    setAiLoading(true);
    try {
      const res = await api.compareTripsAI({
        optionA: {
          name: dataA.opt.label,
          type: dataA.opt.kind,
          totalGroupCostInr: dataA.calc.totalGroupCostInr,
          perPersonCostInr: dataA.calc.totalPerPersonCostInr,
          durationDays,
          difficulty: dataA.opt.kind === 'trek' ? dataA.trek.difficulty : undefined,
          attractionsCount: dataA.hub.attractions.length,
          budgetSuitability: dataA.calc.statusLabel,
        },
        optionB: {
          name: dataB.opt.label,
          type: dataB.opt.kind,
          totalGroupCostInr: dataB.calc.totalGroupCostInr,
          perPersonCostInr: dataB.calc.totalPerPersonCostInr,
          durationDays,
          difficulty: dataB.opt.kind === 'trek' ? dataB.trek.difficulty : undefined,
          attractionsCount: dataB.hub.attractions.length,
          budgetSuitability: dataB.calc.statusLabel,
        },
        userPreferences: {
          totalBudgetInr,
          durationDays,
          travellers,
          interests: ['Mountains', 'Sightseeing', 'Food', 'Trekking'],
        },
      });
      setAiResult(res);
    } catch (err) {
      setAiError(err instanceof Error ? err.message : 'Unable to fetch AI comparison.');
    } finally {
      setAiLoading(false);
    }
  };

  const applyPreset = (a: string, b: string) => {
    setOptAId(a);
    setOptBId(b);
    setAiResult(null);
  };

  return (
    <div className="space-y-8">
      <header className="space-y-1">
        <h1 className="font-display text-3xl font-bold tracking-tight text-[#1C211E]">
          Smart trip comparison
        </h1>
        <p className="text-sm text-[#5C6560]">
          Compare any two destinations or Himalayan treks side by side using the same budget engine,
          then request an objective Gemini AI trade-off analysis.
        </p>
      </header>

      {/* Presets & Controls */}
      <section className="bg-white border border-[#E5E3DC] rounded-2xl p-6 space-y-5">
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-xs font-medium text-[#5C6560] mr-1">Quick presets:</span>
          <button
            type="button"
            onClick={() => applyPreset('hub:manali', 'hub:kasol')}
            className="px-3 py-1.5 rounded-lg border border-[#E5E3DC] text-xs font-medium hover:bg-[#FAF9F6]"
          >
            Manali vs Kasol
          </button>
          <button
            type="button"
            onClick={() => applyPreset('hub:manali', 'hub:shimla')}
            className="px-3 py-1.5 rounded-lg border border-[#E5E3DC] text-xs font-medium hover:bg-[#FAF9F6]"
          >
            Manali vs Shimla
          </button>
          <button
            type="button"
            onClick={() => applyPreset('trek:kedarkantha', 'trek:brahmatal')}
            className="px-3 py-1.5 rounded-lg border border-[#E5E3DC] text-xs font-medium hover:bg-[#FAF9F6]"
          >
            Kedarkantha vs Brahmatal
          </button>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
          <label className="space-y-1 block">
            <span className="text-xs font-medium text-[#5C6560]">Option A</span>
            <select
              value={optAId}
              onChange={(e) => { setOptAId(e.target.value); setAiResult(null); }}
              className="w-full h-10 px-3 rounded-lg border border-[#E5E3DC] bg-white text-xs font-medium"
            >
              {allOptions.map((o) => (
                <option key={o.id} value={o.id}>{o.label}</option>
              ))}
            </select>
          </label>
          <label className="space-y-1 block">
            <span className="text-xs font-medium text-[#5C6560]">Option B</span>
            <select
              value={optBId}
              onChange={(e) => { setOptBId(e.target.value); setAiResult(null); }}
              className="w-full h-10 px-3 rounded-lg border border-[#E5E3DC] bg-white text-xs font-medium"
            >
              {allOptions.map((o) => (
                <option key={o.id} value={o.id}>{o.label}</option>
              ))}
            </select>
          </label>
          <label className="space-y-1 block">
            <span className="text-xs font-medium text-[#5C6560]">Group budget (INR)</span>
            <input
              type="number"
              min={5000}
              step={1000}
              value={totalBudgetInr}
              onChange={(e) => setTotalBudgetInr(Math.max(1000, Number(e.target.value) || 0))}
              className="w-full h-10 px-3 rounded-lg border border-[#E5E3DC] font-mono text-sm tabular-nums"
            />
          </label>
          <label className="space-y-1 block">
            <span className="text-xs font-medium text-[#5C6560]">Days / Travellers</span>
            <div className="grid grid-cols-2 gap-1.5">
              <input
                type="number"
                min={2}
                max={14}
                value={durationDays}
                onChange={(e) => setDurationDays(Math.max(2, Number(e.target.value) || 6))}
                aria-label="Duration days"
                className="h-10 px-2 rounded-lg border border-[#E5E3DC] font-mono text-xs tabular-nums"
              />
              <input
                type="number"
                min={1}
                max={20}
                value={travellers}
                onChange={(e) => setTravellers(Math.max(1, Number(e.target.value) || 2))}
                aria-label="Travellers"
                className="h-10 px-2 rounded-lg border border-[#E5E3DC] font-mono text-xs tabular-nums"
              />
            </div>
          </label>
          <label className="space-y-1 block">
            <span className="text-xs font-medium text-[#5C6560]">Stay tier</span>
            <select
              value={stayType}
              onChange={(e) => setStayType(e.target.value as BudgetPlannerPreferences['stayType'])}
              className="w-full h-10 px-3 rounded-lg border border-[#E5E3DC] bg-white text-xs"
            >
              {(['Hostel / Dormitory', 'Budget hotel', 'Standard hotel', 'Homestay', 'Camp', 'Premium hotel', 'Luxury hotel'] as const).map((s) => (
                <option key={s} value={s}>{s}</option>
              ))}
            </select>
          </label>
        </div>
      </section>

      {/* Visual Breakdown Chart + AI Explanation */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <section className="lg:col-span-7 bg-white border border-[#E5E3DC] rounded-2xl p-6 space-y-4">
          <h2 className="font-display text-lg font-semibold text-[#1C211E]">
            Category cost comparison (INR group total)
          </h2>
          <div className="h-[310px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={chartData} margin={{ top: 10, right: 12, left: 0, bottom: 5 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#ECEAE3" vertical={false} />
                <XAxis dataKey="category" tick={{ fontSize: 11, fill: '#5C6560' }} />
                <YAxis
                  tick={{ fontSize: 11, fill: '#5C6560' }}
                  tickFormatter={(v) => `₹${Math.round(Number(v) / 1000)}k`}
                />
                <Tooltip
                  formatter={(val: unknown) => formatInr(Number(val) || 0)}
                  contentStyle={{ borderRadius: '8px', border: '1px solid #E5E3DC', fontSize: '12px' }}
                />
                <Legend wrapperStyle={{ fontSize: '12px' }} />
                <Bar dataKey={keyA} fill="#14362B" radius={[4, 4, 0, 0]} />
                <Bar dataKey={keyB} fill="#C86428" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </section>

        <section className="lg:col-span-5 bg-white border border-[#E5E3DC] rounded-2xl p-6 space-y-4">
          <div className="flex items-center justify-between gap-2">
            <h2 className="font-display text-lg font-semibold text-[#1C211E]">
              Gemini AI trade-off analysis
            </h2>
            <button
              type="button"
              onClick={handleAiCompare}
              disabled={aiLoading}
              className="px-3.5 py-2 rounded-lg bg-[#14362B] text-white text-xs font-medium hover:bg-[#1E4A3B] disabled:opacity-60 inline-flex items-center gap-1.5 whitespace-nowrap"
            >
              {aiLoading ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Sparkles className="w-3.5 h-3.5 text-[#E89158]" />}
              <span>Explain</span>
            </button>
          </div>

          {aiError && (
            <div className="flex items-start gap-2 p-3 rounded-lg bg-[#FDF0ED] border border-[#F2C7BD] text-xs text-[#992F17]">
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{aiError}</span>
            </div>
          )}

          {!aiResult && !aiError && (
            <p className="text-xs text-[#5C6560] leading-relaxed">
              Click <strong>Explain</strong> to ask Gemini AI to compare {keyA} and {keyB} using
              these exact calculated costs — highlighting budget suitability, activity fit, and
              honest trade-offs without crowning one universally better.
            </p>
          )}

          {aiResult && (
            <div className="space-y-3 text-xs text-[#4A534E] leading-relaxed">
              <div>
                <strong className="text-[#1C211E] block">Preference match</strong>
                <p>{aiResult.preferenceMatchSummary}</p>
              </div>
              <div>
                <strong className="text-[#1C211E] block">Budget suitability</strong>
                <p>{aiResult.budgetFriendlyOption}</p>
              </div>
              <div>
                <strong className="text-[#1C211E] block">Activity comparison</strong>
                <p>{aiResult.activityFitComparison}</p>
              </div>
              <div>
                <strong className="text-[#1C211E] block">Key trade-offs</strong>
                <ul className="list-disc pl-4 space-y-1 mt-1">
                  {aiResult.tradeOffs.map((t) => (
                    <li key={t}>{t}</li>
                  ))}
                </ul>
              </div>
              <p className="text-[11px] text-[#76807A] pt-2 border-t border-[#ECEAE3]">
                {aiResult.disclaimer}
              </p>
            </div>
          )}
        </section>
      </div>

      {/* Side-by-Side Comparison Table */}
      <section className="bg-white border border-[#E5E3DC] rounded-2xl overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-sm text-left">
            <thead>
              <tr className="border-b border-[#ECEAE3] bg-[#FAF9F6] text-xs text-[#5C6560]">
                <th className="py-3.5 px-5 font-medium">Comparison factor</th>
                <th className="py-3.5 px-5 font-semibold text-[#14362B]">{dataA.opt.label}</th>
                <th className="py-3.5 px-5 font-semibold text-[#C86428]">{dataB.opt.label}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#F1EFE9] text-xs">
              <tr>
                <td className="py-3 px-5 text-[#5C6560]">Estimated total cost ({travellers} pax)</td>
                <td className="py-3 px-5 font-mono font-semibold text-[#1C211E] tabular-nums">{formatInr(dataA.calc.totalGroupCostInr)}</td>
                <td className="py-3 px-5 font-mono font-semibold text-[#1C211E] tabular-nums">{formatInr(dataB.calc.totalGroupCostInr)}</td>
              </tr>
              <tr>
                <td className="py-3 px-5 text-[#5C6560]">Per-person cost</td>
                <td className="py-3 px-5 font-mono tabular-nums">{formatInr(dataA.calc.totalPerPersonCostInr)}</td>
                <td className="py-3 px-5 font-mono tabular-nums">{formatInr(dataB.calc.totalPerPersonCostInr)}</td>
              </tr>
              <tr>
                <td className="py-3 px-5 text-[#5C6560]">Budget suitability (vs {formatInr(totalBudgetInr)})</td>
                <td className="py-3 px-5 font-medium text-[#1C211E]">{dataA.calc.statusLabel} ({dataA.calc.utilizationPercent}%)</td>
                <td className="py-3 px-5 font-medium text-[#1C211E]">{dataB.calc.statusLabel} ({dataB.calc.utilizationPercent}%)</td>
              </tr>
              <tr>
                <td className="py-3 px-5 text-[#5C6560]">Round-trip + local transport</td>
                <td className="py-3 px-5 font-mono tabular-nums">{formatInr(dataA.amounts.outboundTransport + dataA.amounts.returnTransport + dataA.amounts.localTransport)}</td>
                <td className="py-3 px-5 font-mono tabular-nums">{formatInr(dataB.amounts.outboundTransport + dataB.amounts.returnTransport + dataB.amounts.localTransport)}</td>
              </tr>
              <tr>
                <td className="py-3 px-5 text-[#5C6560]">Accommodation</td>
                <td className="py-3 px-5 font-mono tabular-nums">{formatInr(dataA.amounts.accommodation)}</td>
                <td className="py-3 px-5 font-mono tabular-nums">{formatInr(dataB.amounts.accommodation)}</td>
              </tr>
              <tr>
                <td className="py-3 px-5 text-[#5C6560]">Food expenses</td>
                <td className="py-3 px-5 font-mono tabular-nums">{formatInr(dataA.amounts.food)}</td>
                <td className="py-3 px-5 font-mono tabular-nums">{formatInr(dataB.amounts.food)}</td>
              </tr>
              <tr>
                <td className="py-3 px-5 text-[#5C6560]">Trek package (if applicable)</td>
                <td className="py-3 px-5 font-mono tabular-nums">{dataA.amounts.trekPackage > 0 ? formatInr(dataA.amounts.trekPackage) : 'Not included'}</td>
                <td className="py-3 px-5 font-mono tabular-nums">{dataB.amounts.trekPackage > 0 ? formatInr(dataB.amounts.trekPackage) : 'Not included'}</td>
              </tr>
              <tr>
                <td className="py-3 px-5 text-[#5C6560]">Attractions & hidden gems</td>
                <td className="py-3 px-5">{dataA.hub.attractions.length} places ({dataA.hiddenGemsCount} hidden gems)</td>
                <td className="py-3 px-5">{dataB.hub.attractions.length} places ({dataB.hiddenGemsCount} hidden gems)</td>
              </tr>
              <tr>
                <td className="py-3 px-5 text-[#5C6560]">Food highlights</td>
                <td className="py-3 px-5">{dataA.foodSpots.join(', ') || 'Regional mountain dining'}</td>
                <td className="py-3 px-5">{dataB.foodSpots.join(', ') || 'Regional mountain dining'}</td>
              </tr>
              <tr>
                <td className="py-3 px-5 text-[#5C6560]">Difficulty / Recommended days</td>
                <td className="py-3 px-5">{dataA.opt.kind === 'trek' ? `${dataA.trek.difficulty} · ${dataA.trek.durationDays}d` : `Leisure/Sightseeing · ${dataA.hub.recommendedDays}d`}</td>
                <td className="py-3 px-5">{dataB.opt.kind === 'trek' ? `${dataB.trek.difficulty} · ${dataB.trek.durationDays}d` : `Leisure/Sightseeing · ${dataB.hub.recommendedDays}d`}</td>
              </tr>
              <tr>
                <td className="py-3 px-5 text-[#5C6560]">Best season</td>
                <td className="py-3 px-5">{dataA.opt.kind === 'trek' ? dataA.trek.bestSeason : dataA.hub.bestSeason}</td>
                <td className="py-3 px-5">{dataB.opt.kind === 'trek' ? dataB.trek.bestSeason : dataB.hub.bestSeason}</td>
              </tr>
            </tbody>
          </table>
        </div>
      </section>

      {/* Side-by-Side Live Weather Context */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <WeatherPanel
          name={dataA.hub.name}
          lat={dataA.hub.coordinates.lat}
          lng={dataA.hub.coordinates.lng}
          compact
        />
        <WeatherPanel
          name={dataB.hub.name}
          lat={dataB.hub.coordinates.lat}
          lng={dataB.hub.coordinates.lng}
          compact
        />
      </div>
    </div>
  );
}
