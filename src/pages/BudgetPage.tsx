import React, { useState } from 'react';
import {
  AlertCircle,
  BookmarkPlus,
  Loader2,
  RotateCcw,
  Sparkles,
} from 'lucide-react';
import {
  Cell,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
} from 'recharts';
import { BUDGET_CATEGORY_META } from '../data/seedData';
import { api } from '../services/api';
import type {
  AIBudgetExplanation,
  BudgetActivityOption,
  BudgetCalculationResult,
  BudgetCategoryAmounts,
  BudgetCategoryKey,
  BudgetOptimizationSuggestion,
  BudgetPlannerPreferences,
  Destination,
  FoodBudgetTier,
  FoodPreference,
  NavigationPage,
  StayTypePreference,
  TransportModePreference,
  TravelComfortLevel,
  TravelHub,
  TrekPackage,
} from '../types/travel';
import {
  calculateTripDurationDays,
  FOOD_DAILY_PER_PERSON_RATES,
  formatInr,
  STAY_DEFAULT_NIGHTLY_RATES,
} from '../utils/budget';

const TRANSPORT_MODES: TransportModePreference[] = [
  'Bus',
  'Train',
  'Flight',
  'Private cab',
  'Self-drive',
  'Flexible',
];

const COMFORT_LEVELS: TravelComfortLevel[] = ['Budget', 'Standard', 'Premium / Luxury'];

const STAY_TYPES: StayTypePreference[] = [
  'Hostel / Dormitory',
  'Budget hotel',
  'Standard hotel',
  'Premium hotel',
  'Luxury hotel',
  'Homestay',
  'Camp',
];

const FOOD_DIETS: FoodPreference[] = [
  'Pure vegetarian',
  'Vegetarian with vegan preference',
  'Non-vegetarian',
  'No specific preference',
];

const FOOD_TIERS: FoodBudgetTier[] = [
  'Budget meals',
  'Standard meals',
  'Premium dining',
  'Custom',
];

const ACTIVITY_OPTIONS: BudgetActivityOption[] = [
  'Sightseeing',
  'Trekking',
  'Adventure activities',
  'Local experiences',
  'Shopping',
  'Relaxation',
  'Local transportation',
];

interface BudgetPageProps {
  travelHubs: TravelHub[];
  destinations: Destination[];
  packages: TrekPackage[];
  prefs: BudgetPlannerPreferences;
  amounts: BudgetCategoryAmounts;
  calculation: BudgetCalculationResult;
  onUpdatePrefs: (next: BudgetPlannerPreferences) => void;
  onChangeAmount: (key: BudgetCategoryKey, value: number) => void;
  onRecalculate: () => void;
  onApplyOptimization: (suggestion: BudgetOptimizationSuggestion) => void;
  onSaveTrip: (name?: string) => void;
  onSelectDestination: (destinationId: string, navigateTo?: NavigationPage) => void;
}

export function BudgetPage({
  travelHubs,
  destinations,
  packages,
  prefs,
  amounts,
  calculation,
  onUpdatePrefs,
  onChangeAmount,
  onRecalculate,
  onApplyOptimization,
  onSaveTrip,
  onSelectDestination,
}: BudgetPageProps) {
  const [explaining, setExplaining] = useState(false);
  const [aiError, setAiError] = useState<string | null>(null);
  const [explanation, setExplanation] = useState<AIBudgetExplanation | null>(null);

  const activeHub = travelHubs.find((h) => h.id === prefs.hubId) ?? travelHubs[0];
  const linkedTreks = destinations.filter((d) => activeHub.linkedTrekIds.includes(d.id));
  const activeTrek =
    destinations.find((d) => d.id === prefs.destinationId) ?? linkedTreks[0] ?? destinations[0];
  const trekPackages = packages.filter((p) => p.destinationId === activeTrek.id);

  const totalPax = prefs.adults + prefs.children;
  const chartData = calculation.categories
    .filter((c) => c.groupTotalInr > 0)
    .map((c) => {
      const meta = BUDGET_CATEGORY_META.find((m) => m.key === c.key);
      return { name: c.label, value: c.groupTotalInr, color: meta?.color || '#14362B' };
    });

  const toggleActivity = (opt: BudgetActivityOption) => {
    const exists = prefs.activities.includes(opt);
    const nextActs = exists
      ? prefs.activities.filter((a) => a !== opt)
      : [...prefs.activities, opt];
    onUpdatePrefs({
      ...prefs,
      activities: nextActs,
      includeTrekPackage: opt === 'Trekking' ? !exists : prefs.includeTrekPackage,
    });
  };

  const handleDateChange = (field: 'departureDate' | 'returnDate', value: string) => {
    const nextDep = field === 'departureDate' ? value : prefs.departureDate;
    const nextRet = field === 'returnDate' ? value : prefs.returnDate;
    const days = calculateTripDurationDays(nextDep, nextRet);
    onUpdatePrefs({
      ...prefs,
      departureDate: nextDep,
      returnDate: nextRet,
      durationDays: days,
    });
  };

  const handleHubChange = (hubId: string) => {
    const nextHub = travelHubs.find((h) => h.id === hubId) ?? travelHubs[0];
    const nextTrekId = nextHub.linkedTrekIds[0] ?? prefs.destinationId;
    const firstPkg = packages.find((p) => p.destinationId === nextTrekId);
    onUpdatePrefs({
      ...prefs,
      hubId,
      destinationId: nextTrekId,
      selectedPackageId: firstPkg?.id,
    });
  };

  const handleExplainBudget = async () => {
    setAiError(null);
    setExplaining(true);
    try {
      const res = await api.explainBudget({
        destinationId: activeTrek.id,
        hubId: activeHub.id,
        startingCity: prefs.startingCity,
        travellers: totalPax,
        durationDays: prefs.durationDays,
        totalBudgetInr: calculation.effectiveGroupBudgetInr,
        amounts,
      });
      setExplanation(res);
    } catch (err) {
      setAiError(
        err instanceof Error ? err.message : 'Unable to fetch AI budget explanation right now.'
      );
    } finally {
      setExplaining(false);
    }
  };

  return (
    <div className="space-y-8">
      <header className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div className="space-y-1">
          <h1 className="font-display text-3xl font-bold tracking-tight text-[#1C211E]">
            Complete budget planner
          </h1>
          <p className="text-sm text-[#5C6560]">
            Configure every travel preference to compute an exact 10-category INR expense
            breakdown in real time. All calculations run deterministically in application code.
          </p>
        </div>
        <div className="flex items-center gap-2 self-start sm:self-auto">
          <button
            type="button"
            onClick={onRecalculate}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-[#E5E3DC] bg-white text-xs font-medium text-[#1C211E] hover:bg-[#F7F6F2] whitespace-nowrap"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span>Reset from preferences</span>
          </button>
          <button
            type="button"
            onClick={() =>
              onSaveTrip(`${prefs.startingCity} to ${activeHub.name} (${prefs.durationDays}d)`)
            }
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#14362B] text-white text-xs font-medium hover:bg-[#1E4A3B] whitespace-nowrap"
          >
            <BookmarkPlus className="w-3.5 h-3.5" />
            <span>Save plan</span>
          </button>
        </div>
      </header>

      {/* Live 4-Column Summary Strip */}
      <section className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 border border-[#E5E3DC] bg-white rounded-xl divide-y sm:divide-y-0 sm:divide-x divide-[#E5E3DC]">
        <div className="p-5">
          <div className="text-xs text-[#5C6560]">Total estimated cost</div>
          <div className="mt-1 font-mono text-2xl font-semibold text-[#1C211E] tabular-nums">
            {formatInr(calculation.totalGroupCostInr)}
          </div>
          <div className="mt-1 text-xs text-[#5C6560]">
            {prefs.durationDays} days · {totalPax} {totalPax === 1 ? 'traveller' : 'travellers'}
          </div>
        </div>
        <div className="p-5">
          <div className="text-xs text-[#5C6560]">Cost per person / per day</div>
          <div className="mt-1 font-mono text-2xl font-semibold text-[#14362B] tabular-nums">
            {formatInr(calculation.totalPerPersonCostInr)}
          </div>
          <div className="mt-1 text-xs text-[#5C6560] font-mono tabular-nums">
            {formatInr(calculation.costPerDayInr)} / day (group)
          </div>
        </div>
        <div className="p-5">
          <div className="text-xs text-[#5C6560]">Remaining budget</div>
          <div
            className={`mt-1 font-mono text-2xl font-semibold tabular-nums ${
              calculation.isOverBudget ? 'text-[#B3391E]' : 'text-[#14362B]'
            }`}
          >
            {formatInr(calculation.remainingBudgetInr)}
          </div>
          <div className="mt-1 text-xs text-[#5C6560] font-mono tabular-nums">
            Target: {formatInr(calculation.effectiveGroupBudgetInr)}
          </div>
        </div>
        <div className="p-5">
          <div className="text-xs text-[#5C6560]">Budget utilization</div>
          <div
            className={`mt-1 font-mono text-2xl font-semibold tabular-nums ${
              calculation.isOverBudget ? 'text-[#B3391E]' : 'text-[#1C211E]'
            }`}
          >
            {calculation.utilizationPercent}%
          </div>
          <div className="mt-1 text-xs text-[#5C6560]">Status: {calculation.statusLabel}</div>
        </div>
      </section>

      {/* Preference Form (Sections A–F) */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        <div className="lg:col-span-7 space-y-6">
          {/* A. Trip Details */}
          <div className="bg-white border border-[#E5E3DC] rounded-xl p-6 space-y-4">
            <h2 className="font-display text-lg font-semibold text-[#1C211E]">
              A. Trip details
            </h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
              <label className="space-y-1 block">
                <span className="text-xs font-medium text-[#5C6560]">Starting location</span>
                <input
                  type="text"
                  value={prefs.startingCity}
                  onChange={(e) => onUpdatePrefs({ ...prefs, startingCity: e.target.value })}
                  className="w-full h-10 px-3 rounded-lg border border-[#E5E3DC] text-sm focus:border-[#14362B] focus:outline-none"
                />
              </label>

              <label className="space-y-1 block">
                <span className="text-xs font-medium text-[#5C6560]">Destination</span>
                <select
                  value={prefs.hubId}
                  onChange={(e) => handleHubChange(e.target.value)}
                  className="w-full h-10 px-3 rounded-lg border border-[#E5E3DC] bg-white text-sm focus:border-[#14362B] focus:outline-none"
                >
                  {travelHubs.map((h) => (
                    <option key={h.id} value={h.id}>
                      {h.name} ({h.state})
                    </option>
                  ))}
                </select>
              </label>

              <label className="space-y-1 block">
                <span className="text-xs font-medium text-[#5C6560]">Total days</span>
                <input
                  type="number"
                  min={1}
                  max={21}
                  value={prefs.durationDays}
                  onChange={(e) =>
                    onUpdatePrefs({
                      ...prefs,
                      durationDays: Math.max(1, Math.min(21, Number(e.target.value) || 1)),
                    })
                  }
                  className="w-full h-10 px-3 rounded-lg border border-[#E5E3DC] font-mono text-sm tabular-nums focus:border-[#14362B] focus:outline-none"
                />
              </label>

              <label className="space-y-1 block">
                <span className="text-xs font-medium text-[#5C6560]">Departure date</span>
                <input
                  type="date"
                  value={prefs.departureDate}
                  onChange={(e) => handleDateChange('departureDate', e.target.value)}
                  className="w-full h-10 px-3 rounded-lg border border-[#E5E3DC] font-mono text-xs tabular-nums focus:border-[#14362B] focus:outline-none"
                />
              </label>

              <label className="space-y-1 block">
                <span className="text-xs font-medium text-[#5C6560]">Return date</span>
                <input
                  type="date"
                  value={prefs.returnDate}
                  onChange={(e) => handleDateChange('returnDate', e.target.value)}
                  className="w-full h-10 px-3 rounded-lg border border-[#E5E3DC] font-mono text-xs tabular-nums focus:border-[#14362B] focus:outline-none"
                />
              </label>

              <div className="grid grid-cols-2 gap-2">
                <label className="space-y-1 block">
                  <span className="text-xs font-medium text-[#5C6560]">Adults</span>
                  <input
                    type="number"
                    min={1}
                    max={25}
                    value={prefs.adults}
                    onChange={(e) =>
                      onUpdatePrefs({
                        ...prefs,
                        adults: Math.max(1, Math.min(25, Number(e.target.value) || 1)),
                      })
                    }
                    className="w-full h-10 px-2.5 rounded-lg border border-[#E5E3DC] font-mono text-sm tabular-nums focus:border-[#14362B] focus:outline-none"
                  />
                </label>
                <label className="space-y-1 block">
                  <span className="text-xs font-medium text-[#5C6560]">Children</span>
                  <input
                    type="number"
                    min={0}
                    max={15}
                    value={prefs.children}
                    onChange={(e) =>
                      onUpdatePrefs({
                        ...prefs,
                        children: Math.max(0, Math.min(15, Number(e.target.value) || 0)),
                      })
                    }
                    className="w-full h-10 px-2.5 rounded-lg border border-[#E5E3DC] font-mono text-sm tabular-nums focus:border-[#14362B] focus:outline-none"
                  />
                </label>
              </div>
            </div>
          </div>

          {/* B. Travel Preferences */}
          <div className="bg-white border border-[#E5E3DC] rounded-xl p-6 space-y-4">
            <h2 className="font-display text-lg font-semibold text-[#1C211E]">
              B. Travel preferences
            </h2>
            <div className="space-y-3">
              <div>
                <div className="text-xs font-medium text-[#5C6560] mb-1.5">Preferred mode</div>
                <div className="flex flex-wrap gap-2">
                  {TRANSPORT_MODES.map((mode) => (
                    <button
                      key={mode}
                      type="button"
                      onClick={() => onUpdatePrefs({ ...prefs, transportMode: mode })}
                      className={`px-3 py-1.5 rounded-lg border text-xs font-medium transition-colors whitespace-nowrap ${
                        prefs.transportMode === mode
                          ? 'bg-[#14362B] text-white border-[#14362B]'
                          : 'bg-[#FAF9F6] text-[#3F4843] border-[#E5E3DC] hover:border-[#14362B]'
                      }`}
                    >
                      {mode}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <div className="text-xs font-medium text-[#5C6560] mb-1.5">Travel comfort</div>
                <div className="flex flex-wrap gap-2">
                  {COMFORT_LEVELS.map((level) => (
                    <button
                      key={level}
                      type="button"
                      onClick={() => onUpdatePrefs({ ...prefs, travelComfort: level })}
                      className={`px-3 py-1.5 rounded-lg border text-xs font-medium transition-colors whitespace-nowrap ${
                        prefs.travelComfort === level
                          ? 'bg-[#14362B] text-white border-[#14362B]'
                          : 'bg-[#FAF9F6] text-[#3F4843] border-[#E5E3DC] hover:border-[#14362B]'
                      }`}
                    >
                      {level}
                    </button>
                  ))}
                </div>
              </div>
            </div>
          </div>

          {/* C. Accommodation Preferences */}
          <div className="bg-white border border-[#E5E3DC] rounded-xl p-6 space-y-4">
            <h2 className="font-display text-lg font-semibold text-[#1C211E]">
              C. Accommodation preferences
            </h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
              <label className="space-y-1 block sm:col-span-2 lg:col-span-1">
                <span className="text-xs font-medium text-[#5C6560]">Stay category</span>
                <select
                  value={prefs.stayType}
                  onChange={(e) =>
                    onUpdatePrefs({
                      ...prefs,
                      stayType: e.target.value as StayTypePreference,
                      customNightlyRateInr: null,
                    })
                  }
                  className="w-full h-10 px-3 rounded-lg border border-[#E5E3DC] bg-white text-sm focus:border-[#14362B] focus:outline-none"
                >
                  {STAY_TYPES.map((st) => (
                    <option key={st} value={st}>
                      {st} (~{formatInr(STAY_DEFAULT_NIGHTLY_RATES[st])}/n)
                    </option>
                  ))}
                </select>
              </label>

              <label className="space-y-1 block">
                <span className="text-xs font-medium text-[#5C6560]">Number of rooms</span>
                <input
                  type="number"
                  min={1}
                  max={15}
                  value={prefs.rooms}
                  onChange={(e) =>
                    onUpdatePrefs({
                      ...prefs,
                      rooms: Math.max(1, Math.min(15, Number(e.target.value) || 1)),
                    })
                  }
                  className="w-full h-10 px-3 rounded-lg border border-[#E5E3DC] font-mono text-sm tabular-nums focus:border-[#14362B] focus:outline-none"
                />
              </label>

              <label className="space-y-1 block">
                <span className="text-xs font-medium text-[#5C6560]">Room sharing</span>
                <select
                  value={prefs.roomSharing}
                  onChange={(e) =>
                    onUpdatePrefs({
                      ...prefs,
                      roomSharing: e.target.value as BudgetPlannerPreferences['roomSharing'],
                    })
                  }
                  className="w-full h-10 px-3 rounded-lg border border-[#E5E3DC] bg-white text-sm focus:border-[#14362B] focus:outline-none"
                >
                  <option value="Twin sharing">Twin sharing</option>
                  <option value="Single room">Single room</option>
                  <option value="Triple / Group">Triple / Group</option>
                  <option value="Dorm bed">Dorm bed</option>
                </select>
              </label>

              <label className="space-y-1 block sm:col-span-2 lg:col-span-3">
                <span className="text-xs font-medium text-[#5C6560]">
                  Custom approximate price per night (optional, overrides default{' '}
                  {formatInr(STAY_DEFAULT_NIGHTLY_RATES[prefs.stayType])})
                </span>
                <input
                  type="number"
                  min={0}
                  step={100}
                  value={prefs.customNightlyRateInr ?? ''}
                  placeholder={`Default: ${STAY_DEFAULT_NIGHTLY_RATES[prefs.stayType]}`}
                  onChange={(e) =>
                    onUpdatePrefs({
                      ...prefs,
                      customNightlyRateInr: e.target.value ? Math.max(0, Number(e.target.value)) : null,
                    })
                  }
                  className="w-full sm:w-64 h-10 px-3 rounded-lg border border-[#E5E3DC] font-mono text-sm tabular-nums focus:border-[#14362B] focus:outline-none"
                />
              </label>
            </div>
          </div>

          {/* D. Food Preferences */}
          <div className="bg-white border border-[#E5E3DC] rounded-xl p-6 space-y-4">
            <h2 className="font-display text-lg font-semibold text-[#1C211E]">
              D. Food preferences
            </h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <label className="space-y-1 block">
                <span className="text-xs font-medium text-[#5C6560]">Dietary preference</span>
                <select
                  value={prefs.foodPreference}
                  onChange={(e) =>
                    onUpdatePrefs({ ...prefs, foodPreference: e.target.value as FoodPreference })
                  }
                  className="w-full h-10 px-3 rounded-lg border border-[#E5E3DC] bg-white text-sm focus:border-[#14362B] focus:outline-none"
                >
                  {FOOD_DIETS.map((diet) => (
                    <option key={diet} value={diet}>
                      {diet}
                    </option>
                  ))}
                </select>
              </label>

              <label className="space-y-1 block">
                <span className="text-xs font-medium text-[#5C6560]">
                  Food budget per person / day
                </span>
                <select
                  value={prefs.foodTier}
                  onChange={(e) =>
                    onUpdatePrefs({ ...prefs, foodTier: e.target.value as FoodBudgetTier })
                  }
                  className="w-full h-10 px-3 rounded-lg border border-[#E5E3DC] bg-white text-sm focus:border-[#14362B] focus:outline-none"
                >
                  {FOOD_TIERS.map((tier) => (
                    <option key={tier} value={tier}>
                      {tier === 'Custom'
                        ? 'Custom daily budget'
                        : `${tier} (~${formatInr(FOOD_DAILY_PER_PERSON_RATES[tier])}/day)`}
                    </option>
                  ))}
                </select>
              </label>

              {prefs.foodTier === 'Custom' && (
                <label className="space-y-1 block">
                  <span className="text-xs font-medium text-[#5C6560]">
                    Custom INR per person / day
                  </span>
                  <input
                    type="number"
                    min={100}
                    step={50}
                    value={prefs.customFoodPerPersonPerDayInr ?? 600}
                    onChange={(e) =>
                      onUpdatePrefs({
                        ...prefs,
                        customFoodPerPersonPerDayInr: Math.max(0, Number(e.target.value) || 0),
                      })
                    }
                    className="w-full h-10 px-3 rounded-lg border border-[#E5E3DC] font-mono text-sm tabular-nums focus:border-[#14362B] focus:outline-none"
                  />
                </label>
              )}
            </div>
          </div>

          {/* E. Activities & Trek Package + F. Budget Target */}
          <div className="bg-white border border-[#E5E3DC] rounded-xl p-6 space-y-5">
            <div className="space-y-3">
              <h2 className="font-display text-lg font-semibold text-[#1C211E]">
                E. Activities & experiences
              </h2>
              <div className="flex flex-wrap gap-2">
                {ACTIVITY_OPTIONS.map((opt) => {
                  const active = prefs.activities.includes(opt);
                  return (
                    <button
                      key={opt}
                      type="button"
                      onClick={() => toggleActivity(opt)}
                      className={`px-3 py-1.5 rounded-lg border text-xs font-medium transition-colors whitespace-nowrap ${
                        active
                          ? 'bg-[#14362B] text-white border-[#14362B]'
                          : 'bg-[#FAF9F6] text-[#3F4843] border-[#E5E3DC] hover:border-[#14362B]'
                      }`}
                    >
                      {opt}
                    </button>
                  );
                })}
              </div>

              <label className="inline-flex items-center gap-2 text-xs text-[#3F4843] pt-1 cursor-pointer">
                <input
                  type="checkbox"
                  checked={prefs.includeTrekPackage}
                  onChange={(e) =>
                    onUpdatePrefs({ ...prefs, includeTrekPackage: e.target.checked })
                  }
                  className="accent-[#14362B]"
                />
                <span>Include a guided trek package in the calculation</span>
              </label>

              {prefs.includeTrekPackage && (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
                  <select
                    value={activeTrek.id}
                    onChange={(e) => {
                      const nextPkg = packages.find((p) => p.destinationId === e.target.value);
                      onUpdatePrefs({
                        ...prefs,
                        destinationId: e.target.value,
                        selectedPackageId: nextPkg?.id,
                      });
                    }}
                    aria-label="Select trek for package"
                    className="h-10 px-3 rounded-lg border border-[#E5E3DC] bg-white text-sm"
                  >
                    {linkedTreks.map((t) => (
                      <option key={t.id} value={t.id}>
                        {t.name} ({t.durationDays}d)
                      </option>
                    ))}
                  </select>

                  <select
                    value={prefs.selectedPackageId || trekPackages[0]?.id || ''}
                    onChange={(e) =>
                      onUpdatePrefs({ ...prefs, selectedPackageId: e.target.value })
                    }
                    aria-label="Select trek package"
                    className="h-10 px-3 rounded-lg border border-[#E5E3DC] bg-white text-sm"
                  >
                    {trekPackages.map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.packageName} ({formatInr(p.pricePerPersonInr)}/pax)
                      </option>
                    ))}
                  </select>
                </div>
              )}
            </div>

            <div className="pt-4 border-t border-[#ECEAE3] space-y-3">
              <h2 className="font-display text-lg font-semibold text-[#1C211E]">
                F. What is your total trip budget?
              </h2>
              <div className="flex flex-col sm:flex-row gap-3 sm:items-center">
                <input
                  type="number"
                  min={1000}
                  step={500}
                  value={prefs.budgetAmountInr}
                  onChange={(e) =>
                    onUpdatePrefs({
                      ...prefs,
                      budgetAmountInr: Math.max(0, Number(e.target.value) || 0),
                    })
                  }
                  className="w-full sm:w-52 h-11 px-3.5 rounded-lg border border-[#E5E3DC] font-mono text-sm tabular-nums focus:border-[#14362B] focus:outline-none"
                />
                <div className="flex items-center gap-1 p-1 bg-[#F2F0EA] rounded-lg self-start">
                  <button
                    type="button"
                    onClick={() => onUpdatePrefs({ ...prefs, budgetScope: 'per-person' })}
                    className={`px-3 py-1.5 text-xs font-medium rounded-md whitespace-nowrap ${
                      prefs.budgetScope === 'per-person'
                        ? 'bg-[#14362B] text-white'
                        : 'text-[#5C6560] hover:text-[#1C211E]'
                    }`}
                  >
                    Per-person budget
                  </button>
                  <button
                    type="button"
                    onClick={() => onUpdatePrefs({ ...prefs, budgetScope: 'group' })}
                    className={`px-3 py-1.5 text-xs font-medium rounded-md whitespace-nowrap ${
                      prefs.budgetScope === 'group'
                        ? 'bg-[#14362B] text-white'
                        : 'text-[#5C6560] hover:text-[#1C211E]'
                    }`}
                  >
                    Total group budget
                  </button>
                </div>
              </div>
              <p className="text-xs text-[#5C6560] font-mono tabular-nums">
                Effective group ceiling: {formatInr(calculation.effectiveGroupBudgetInr)} (
                {prefs.budgetScope === 'per-person'
                  ? `${formatInr(prefs.budgetAmountInr)} × ${totalPax} pax`
                  : 'entered as group total'}
                )
              </p>
            </div>
          </div>

          {/* Editable 10-Category Breakdown Table */}
          <div className="bg-white border border-[#E5E3DC] rounded-xl p-6 space-y-4">
            <div className="flex items-baseline justify-between">
              <h2 className="font-display text-lg font-semibold text-[#1C211E]">
                10-category expense breakdown
              </h2>
              <span className="text-xs text-[#5C6560]">Fine-tune any category manually</span>
            </div>

            <div className="divide-y divide-[#F1EFE9]">
              {BUDGET_CATEGORY_META.map((meta) => {
                const row = calculation.categories.find((c) => c.key === meta.key);
                return (
                  <div
                    key={meta.key}
                    className="py-3 grid grid-cols-1 sm:grid-cols-12 gap-3 items-center"
                  >
                    <div className="sm:col-span-5">
                      <div className="text-sm font-medium text-[#1C211E] flex items-center gap-2">
                        <span
                          className="w-2.5 h-2.5 rounded-xs shrink-0"
                          style={{ backgroundColor: meta.color }}
                          aria-hidden="true"
                        />
                        <span>{meta.label}</span>
                      </div>
                      <p className="text-[11px] text-[#5C6560] mt-0.5">
                        {row?.sourceLabel || 'ESTIMATE'} · {meta.description}
                      </p>
                    </div>
                    <div className="sm:col-span-4">
                      <input
                        type="number"
                        min={0}
                        step={100}
                        value={amounts[meta.key]}
                        aria-label={`${meta.label} amount`}
                        onChange={(e) =>
                          onChangeAmount(meta.key, Math.max(0, Number(e.target.value) || 0))
                        }
                        className="w-full h-9 px-3 rounded-lg border border-[#E5E3DC] font-mono text-sm text-right tabular-nums focus:border-[#14362B] focus:outline-none"
                      />
                    </div>
                    <div className="sm:col-span-3 text-right font-mono text-xs tabular-nums">
                      <div className="font-semibold text-[#1C211E]">
                        {formatInr(row?.perPersonInr ?? 0)}/pax
                      </div>
                      <div className="text-[#5C6560]">{row?.sharePercent ?? 0}% share</div>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>

        {/* Right Column: Chart + Automatic Optimization + AI Explanation */}
        <aside className="lg:col-span-5 space-y-6 lg:sticky lg:top-20">
          <div className="bg-white border border-[#E5E3DC] rounded-xl p-6 space-y-4">
            <h2 className="font-display text-lg font-semibold text-[#1C211E]">
              Expense distribution
            </h2>
            <div className="h-[250px] w-full">
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie
                    data={chartData}
                    dataKey="value"
                    nameKey="name"
                    cx="50%"
                    cy="50%"
                    innerRadius={58}
                    outerRadius={92}
                    paddingAngle={2}
                  >
                    {chartData.map((entry) => (
                      <Cell key={entry.name} fill={entry.color} />
                    ))}
                  </Pie>
                  <Tooltip
                    formatter={(val: unknown) => formatInr(Number(val) || 0)}
                    contentStyle={{
                      borderRadius: '8px',
                      border: '1px solid #E5E3DC',
                      fontSize: '12px',
                    }}
                  />
                </PieChart>
              </ResponsiveContainer>
            </div>
            <div className="space-y-1.5 pt-2 border-t border-[#ECEAE3]">
              <div className="flex justify-between text-xs">
                <span className="text-[#5C6560]">Budget utilization</span>
                <span className="font-mono font-semibold text-[#1C211E] tabular-nums">
                  {calculation.utilizationPercent}% ({calculation.statusLabel})
                </span>
              </div>
              <div className="h-2.5 w-full rounded-full bg-[#ECEAE3] overflow-hidden">
                <div
                  className={`h-full rounded-full transition-all duration-300 ${
                    calculation.isOverBudget ? 'bg-[#C86428]' : 'bg-[#14362B]'
                  }`}
                  style={{
                    width: `${Math.min(100, Math.max(0, calculation.utilizationPercent))}%`,
                  }}
                />
              </div>
            </div>
          </div>

          {/* Automatic Budget Optimization Suggestions */}
          {calculation.suggestions.length > 0 && (
            <div className="bg-white border border-[#C86428]/40 rounded-xl p-6 space-y-4">
              <div className="space-y-1">
                <h2 className="font-display text-lg font-semibold text-[#1C211E]">
                  Budget optimization suggestions
                </h2>
                <p className="text-xs text-[#5C6560]">
                  Apply any quick adjustment below to recalculate instantly.
                </p>
              </div>
              <div className="space-y-3">
                {calculation.suggestions.map((sug) => (
                  <div
                    key={sug.id}
                    className="p-3.5 rounded-lg bg-[#FAF9F6] border border-[#ECEAE3] space-y-2"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <span className="text-xs font-semibold text-[#1C211E]">{sug.title}</span>
                      <span className="font-mono text-xs font-semibold text-[#14362B] tabular-nums shrink-0">
                        ~save {formatInr(sug.estimatedSavingInr)}
                      </span>
                    </div>
                    <p className="text-[11px] text-[#5C6560]">{sug.detail}</p>
                    <button
                      type="button"
                      onClick={() => onApplyOptimization(sug)}
                      className="text-xs font-medium text-[#14362B] hover:text-[#C86428] underline underline-offset-2"
                    >
                      Apply adjustment
                    </button>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* AI Explanation */}
          <div className="bg-white border border-[#E5E3DC] rounded-xl p-6 space-y-4">
            <div className="space-y-1">
              <h2 className="font-display text-lg font-semibold text-[#1C211E]">
                AI budget explanation
              </h2>
              <p className="text-xs text-[#5C6560]">
                Gemini explains these exact pre-calculated INR numbers without changing any math.
              </p>
            </div>
            <button
              type="button"
              onClick={handleExplainBudget}
              disabled={explaining}
              className="w-full h-10 rounded-lg bg-[#14362B] text-white text-sm font-medium hover:bg-[#1E4A3B] disabled:opacity-60 inline-flex items-center justify-center gap-2"
            >
              {explaining ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  <span>Analyzing...</span>
                </>
              ) : (
                <>
                  <Sparkles className="w-4 h-4 text-[#E89158]" />
                  <span>Explain with Gemini</span>
                </>
              )}
            </button>
            {aiError && (
              <div className="flex items-start gap-2 p-3 rounded-lg bg-[#FDF0ED] border border-[#F2C7BD] text-xs text-[#992F17]">
                <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                <span>{aiError}</span>
              </div>
            )}
            {explanation && (
              <div className="space-y-3 text-xs text-[#3F4843] pt-2 border-t border-[#ECEAE3]">
                <p className="text-sm text-[#1C211E] leading-relaxed">{explanation.summary}</p>
                <ul className="space-y-1">
                  {explanation.savingSuggestions.map((s) => (
                    <li key={s}>+ {s}</li>
                  ))}
                </ul>
                {explanation.alternativeDestinationIds.length > 0 && (
                  <div className="flex flex-wrap gap-2 pt-1">
                    {explanation.alternativeDestinationIds.map((id) => {
                      const d = destinations.find((item) => item.id === id);
                      if (!d) return null;
                      return (
                        <button
                          key={id}
                          type="button"
                          onClick={() => onSelectDestination(id, 'trek-planner')}
                          className="px-2.5 py-1 rounded border border-[#E5E3DC] bg-[#FAF9F6] text-xs font-medium text-[#14362B] hover:bg-[#E6EFEA]"
                        >
                          {d.name} (~{formatInr(d.startingEstimateInr)})
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>
            )}
          </div>
        </aside>
      </section>
    </div>
  );
}
