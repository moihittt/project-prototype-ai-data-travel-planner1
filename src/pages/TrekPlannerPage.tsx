import React, { useMemo, useState } from 'react';
import {
  Check,
  CheckCircle2,
  Compass,
  ExternalLink,
  Search,
  X,
} from 'lucide-react';
import { SafeImage } from '../components/SafeImage';
import { WeatherPanel } from '../components/WeatherPanel';
import { isSafeExternalUrl } from '../services/storage';
import type {
  Destination,
  DifficultyLevel,
  NavigationPage,
  TrekPackage,
} from '../types/travel';
import { formatInr } from '../utils/budget';

interface TrekPlannerPageProps {
  destinations: Destination[];
  packages: TrekPackage[];
  selectedDestinationId: string;
  selectedPackageId?: string;
  onSelectDestination: (trekId: string) => void;
  onApplyPackage: (pkg: TrekPackage) => void;
  onStartTrekItinerary: (trekId: string, pkg?: TrekPackage) => void;
  onNavigate: (page: NavigationPage) => void;
}

type SortOption = 'lowest' | 'highest' | 'duration' | 'inclusions';

export function TrekPlannerPage({
  destinations,
  packages,
  selectedDestinationId,
  selectedPackageId,
  onSelectDestination,
  onApplyPackage,
  onStartTrekItinerary,
  onNavigate,
}: TrekPlannerPageProps) {
  const [search, setSearch] = useState('');
  const [maxBudget, setMaxBudget] = useState(20000);
  const [difficulty, setDifficulty] = useState<'All' | DifficultyLevel>('All');
  const [maxDuration, setMaxDuration] = useState(10);
  const [sortBy, setSortBy] = useState<SortOption>('lowest');
  const [compareIds, setCompareIds] = useState<string[]>([]);

  const filteredTreks = useMemo(() => {
    const q = search.trim().toLowerCase();
    return destinations
      .filter((t) => t.startingEstimateInr <= maxBudget)
      .filter((t) => t.durationDays <= maxDuration)
      .filter((t) => (difficulty === 'All' ? true : t.difficulty === difficulty))
      .filter((t) =>
        q
          ? t.name.toLowerCase().includes(q) ||
            t.baseTown.toLowerCase().includes(q) ||
            t.state.toLowerCase().includes(q) ||
            t.bestSeason.toLowerCase().includes(q)
          : true
      );
  }, [destinations, search, maxBudget, maxDuration, difficulty]);

  const activeTrek =
    destinations.find((d) => d.id === selectedDestinationId) ?? destinations[0];

  // CRITICAL: Strictly isolate packages ONLY for the selected trek. Never mix providers across treks!
  const trekOnlyPackages = useMemo(() => {
    return packages
      .filter((p) => p.destinationId === activeTrek.id)
      .sort((a, b) => {
        if (sortBy === 'highest') return b.pricePerPersonInr - a.pricePerPersonInr;
        if (sortBy === 'duration') return a.durationDays - b.durationDays;
        if (sortBy === 'inclusions') return b.inclusions.length - a.inclusions.length;
        return a.pricePerPersonInr - b.pricePerPersonInr;
      });
  }, [packages, activeTrek.id, sortBy]);

  const comparePackages = useMemo(
    () => trekOnlyPackages.filter((p) => compareIds.includes(p.id)),
    [trekOnlyPackages, compareIds]
  );

  const toggleCompare = (id: string) => {
    setCompareIds((prev) => {
      if (prev.includes(id)) return prev.filter((item) => item !== id);
      if (prev.length >= 3) return [...prev.slice(1), id];
      return [...prev, id];
    });
  };

  const handleSelectTrek = (trekId: string) => {
    onSelectDestination(trekId);
    setCompareIds([]); // Clear comparison when switching treks so providers never mix!
  };

  return (
    <div className="space-y-8">
      <header className="space-y-1">
        <div className="text-xs text-[#5C6560]">Option B · Dedicated Trek-Focused Planning</div>
        <h1 className="font-display text-3xl font-bold tracking-tight text-[#1C211E]">
          Trek planner
        </h1>
        <p className="text-sm text-[#5C6560]">
          Search and filter Himalayan treks directly. Selecting any trek displays strictly its own
          operator packages (never mixed across different treks). All packages are SAMPLE DATA.
        </p>
      </header>

      {/* Trek Search & Filter Bar */}
      <section className="bg-white border border-[#E5E3DC] rounded-xl p-5 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 items-end">
        <label className="space-y-1 block">
          <span className="text-xs font-medium text-[#5C6560]">Search treks</span>
          <div className="relative">
            <Search className="w-4 h-4 text-[#5C6560] absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Hampta Pass, Kedarkantha..."
              className="w-full h-10 pl-9 pr-3 rounded-lg border border-[#E5E3DC] text-sm focus:border-[#14362B] focus:outline-none"
            />
          </div>
        </label>

        <label className="space-y-1 block">
          <span className="text-xs font-medium text-[#5C6560]">Difficulty</span>
          <select
            value={difficulty}
            onChange={(e) => setDifficulty(e.target.value as 'All' | DifficultyLevel)}
            className="w-full h-10 px-3 rounded-lg border border-[#E5E3DC] bg-white text-sm focus:border-[#14362B] focus:outline-none"
          >
            <option value="All">All difficulties</option>
            <option value="Easy">Easy</option>
            <option value="Easy-Moderate">Easy-Moderate</option>
            <option value="Moderate">Moderate</option>
            <option value="Moderate-Difficult">Moderate-Difficult</option>
          </select>
        </label>

        <label className="space-y-1 block">
          <span className="text-xs font-medium text-[#5C6560] flex justify-between">
            <span>Max est. budget</span>
            <span className="font-mono tabular-nums">{formatInr(maxBudget)}</span>
          </span>
          <input
            type="range"
            min={5000}
            max={20000}
            step={500}
            value={maxBudget}
            onChange={(e) => setMaxBudget(Number(e.target.value))}
            className="w-full accent-[#14362B]"
          />
        </label>

        <label className="space-y-1 block">
          <span className="text-xs font-medium text-[#5C6560] flex justify-between">
            <span>Max duration</span>
            <span className="font-mono tabular-nums">{maxDuration} days</span>
          </span>
          <input
            type="range"
            min={3}
            max={10}
            step={1}
            value={maxDuration}
            onChange={(e) => setMaxDuration(Number(e.target.value))}
            className="w-full accent-[#14362B]"
          />
        </label>
      </section>

      {/* Trek Selection Strip */}
      <section className="space-y-3">
        <div className="flex items-baseline justify-between">
          <h2 className="font-display text-lg font-semibold text-[#1C211E]">
            1. Select a trek ({filteredTreks.length} matching)
          </h2>
          <span className="text-xs text-[#5C6560]">Active: {activeTrek.name}</span>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {filteredTreks.map((trek) => {
            const active = trek.id === activeTrek.id;
            const pkgCount = packages.filter((p) => p.destinationId === trek.id).length;
            return (
              <button
                key={trek.id}
                type="button"
                onClick={() => handleSelectTrek(trek.id)}
                className={`text-left border rounded-xl overflow-hidden flex flex-col transition-colors ${
                  active ? 'border-[#14362B] bg-[#F4F7F5]' : 'border-[#E5E3DC] bg-white hover:bg-[#FAF9F6]'
                }`}
              >
                <div className="aspect-[16/9] overflow-hidden bg-[#EAE8E1] w-full">
                  <SafeImage
                    src={trek.imageUrl}
                    alt={trek.name}
                    className="w-full h-full object-cover"
                    fallbackLabel={trek.name}
                  />
                </div>
                <div className="p-3.5 space-y-1">
                  <div className="text-[11px] text-[#5C6560]">
                    {trek.difficulty} · {trek.durationDays} days
                  </div>
                  <div className="font-display text-base font-semibold text-[#1C211E]">
                    {trek.name}
                  </div>
                  <div className="text-xs font-mono text-[#14362B] tabular-nums">
                    ~{formatInr(trek.startingEstimateInr)} · {pkgCount} packages
                  </div>
                </div>
              </button>
            );
          })}
        </div>
      </section>

      {/* Active Trek Detail Summary */}
      <section className="bg-white border border-[#E5E3DC] rounded-2xl p-6 grid grid-cols-1 lg:grid-cols-12 gap-6 items-center">
        <div className="lg:col-span-8 space-y-2">
          <div className="text-xs text-[#5C6560]">
            {activeTrek.state} · {activeTrek.region} · Base: {activeTrek.baseTown} ·{' '}
            {activeTrek.dataLabel}
          </div>
          <h2 className="font-display text-2xl font-bold text-[#1C211E]">{activeTrek.name}</h2>
          <p className="text-sm text-[#4A534E] leading-relaxed">{activeTrek.summary}</p>
          <div className="pt-2 flex flex-wrap gap-x-5 gap-y-1 text-xs text-[#3F4843] tabular-nums">
            <span>Altitude: {activeTrek.altitudeFt.toLocaleString('en-IN')} ft</span>
            <span>Distance: {activeTrek.distanceKm} km</span>
            <span>Best season: {activeTrek.bestSeason}</span>
            <span>Permits: {activeTrek.permitsRequired}</span>
          </div>
        </div>
        <div className="lg:col-span-4 flex flex-col gap-2.5">
          <button
            type="button"
            onClick={() => onStartTrekItinerary(activeTrek.id, trekOnlyPackages[0])}
            className="h-11 px-4 rounded-lg bg-[#14362B] text-white text-sm font-medium hover:bg-[#1E4A3B] inline-flex items-center justify-center gap-2 whitespace-nowrap"
          >
            <Compass className="w-4 h-4 text-[#E89158]" />
            <span>Plan {activeTrek.name} Itinerary</span>
          </button>
          <button
            type="button"
            onClick={() => onNavigate('budget')}
            className="h-10 px-4 rounded-lg border border-[#E5E3DC] text-xs font-medium text-[#1C211E] hover:bg-[#F7F6F2] whitespace-nowrap"
          >
            Open complete Budget Planner
          </button>
        </div>
      </section>

      {/* Live Weather at Trek Base / Trail Coordinates */}
      <WeatherPanel
        name={`${activeTrek.name} (${activeTrek.baseTown})`}
        lat={activeTrek.coordinates.lat}
        lng={activeTrek.coordinates.lng}
        compact
      />

      {/* Isolated Packages Header + Sort */}
      <section className="space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h2 className="font-display text-2xl font-semibold text-[#1C211E]">
              2. {activeTrek.name} packages ({trekOnlyPackages.length})
            </h2>
            <p className="text-xs text-[#5C6560]">
              Showing providers strictly for {activeTrek.name} only. Select up to 3 packages to
              compare side by side.
            </p>
          </div>
          <select
            value={sortBy}
            onChange={(e) => setSortBy(e.target.value as SortOption)}
            aria-label="Sort packages"
            className="h-10 px-3 rounded-lg border border-[#E5E3DC] bg-white text-xs font-medium focus:border-[#14362B] focus:outline-none self-start sm:self-auto"
          >
            <option value="lowest">Sort: Lowest price</option>
            <option value="highest">Sort: Highest price</option>
            <option value="duration">Sort: Duration</option>
            <option value="inclusions">Sort: Most inclusions</option>
          </select>
        </div>

        {/* Side-by-side comparison matrix */}
        {comparePackages.length > 0 && (
          <div className="bg-white border border-[#14362B]/30 rounded-xl overflow-hidden">
            <div className="px-5 py-3 border-b border-[#ECEAE3] bg-[#F4F7F5] flex items-center justify-between">
              <span className="font-display text-sm font-semibold text-[#14362B]">
                Side-by-side {activeTrek.name} comparison ({comparePackages.length}/3)
              </span>
              <button
                type="button"
                onClick={() => setCompareIds([])}
                className="text-xs text-[#5C6560] hover:text-[#1C211E]"
              >
                Clear
              </button>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-xs text-left">
                <thead>
                  <tr className="border-b border-[#ECEAE3] text-[#5C6560]">
                    <th className="py-3 px-4 font-medium w-44">Criteria</th>
                    {comparePackages.map((pkg) => (
                      <th key={pkg.id} className="py-3 px-4 font-semibold text-[#1C211E] min-w-[220px]">
                        <div className="flex items-start justify-between gap-2">
                          <span>{pkg.packageName}</span>
                          <button
                            type="button"
                            onClick={() => toggleCompare(pkg.id)}
                            aria-label={`Remove ${pkg.packageName}`}
                          >
                            <X className="w-4 h-4 text-[#5C6560]" />
                          </button>
                        </div>
                        <span className="font-normal text-[#5C6560] block">{pkg.operatorName}</span>
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#F1EFE9]">
                  <tr>
                    <td className="py-2.5 px-4 text-[#5C6560]">Price / person</td>
                    {comparePackages.map((pkg) => (
                      <td key={pkg.id} className="py-2.5 px-4 font-mono font-semibold text-[#14362B] tabular-nums">
                        {formatInr(pkg.pricePerPersonInr)}
                      </td>
                    ))}
                  </tr>
                  <tr>
                    <td className="py-2.5 px-4 text-[#5C6560]">Duration & difficulty</td>
                    {comparePackages.map((pkg) => (
                      <td key={pkg.id} className="py-2.5 px-4">
                        {pkg.durationDays} days · {pkg.difficulty}
                      </td>
                    ))}
                  </tr>
                  <tr>
                    <td className="py-2.5 px-4 text-[#5C6560]">Pickup & drop</td>
                    {comparePackages.map((pkg) => (
                      <td key={pkg.id} className="py-2.5 px-4">{pkg.pickupDropLocation}</td>
                    ))}
                  </tr>
                  <tr>
                    <td className="py-2.5 px-4 text-[#5C6560]">Meals</td>
                    {comparePackages.map((pkg) => (
                      <td key={pkg.id} className="py-2.5 px-4">
                        {pkg.mealsIncluded ? 'Included' : 'Excluded'} — {pkg.mealsSummary}
                      </td>
                    ))}
                  </tr>
                  <tr>
                    <td className="py-2.5 px-4 text-[#5C6560]">Transport</td>
                    {comparePackages.map((pkg) => (
                      <td key={pkg.id} className="py-2.5 px-4">
                        {pkg.transportIncluded ? 'Included' : 'Excluded'} — {pkg.transportSummary}
                      </td>
                    ))}
                  </tr>
                  <tr>
                    <td className="py-2.5 px-4 text-[#5C6560]">Inclusions count</td>
                    {comparePackages.map((pkg) => (
                      <td key={pkg.id} className="py-2.5 px-4 font-mono tabular-nums">
                        {pkg.inclusions.length} items
                      </td>
                    ))}
                  </tr>
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* Package Cards */}
        <div className="grid grid-cols-1 lg:grid-cols-2 xl:grid-cols-3 gap-6">
          {trekOnlyPackages.map((pkg) => {
            const isSelected = pkg.id === selectedPackageId;
            const isComparing = compareIds.includes(pkg.id);
            return (
              <article
                key={pkg.id}
                className={`bg-white border rounded-xl p-6 flex flex-col gap-4 ${
                  isSelected ? 'border-[#14362B]' : 'border-[#E5E3DC]'
                }`}
              >
                <div className="space-y-1">
                  <div className="flex items-center justify-between gap-2 text-xs text-[#5C6560]">
                    <span className="truncate">{pkg.operatorName}</span>
                    <span className="font-mono shrink-0">{pkg.dataLabel}</span>
                  </div>
                  <h3 className="font-display text-lg font-semibold text-[#1C211E]">
                    {pkg.packageName}
                  </h3>
                  <div className="text-xs text-[#5C6560]">
                    {activeTrek.name} · {pkg.durationDays} days · {pkg.difficulty}
                  </div>
                </div>

                <div className="py-3 border-y border-[#ECEAE3] flex items-baseline justify-between">
                  <span className="text-xs text-[#5C6560]">Sample price / person</span>
                  <span className="font-mono text-2xl font-semibold text-[#14362B] tabular-nums">
                    {formatInr(pkg.pricePerPersonInr)}
                  </span>
                </div>

                <dl className="text-xs space-y-1.5 text-[#3F4843]">
                  <div className="flex justify-between gap-2">
                    <dt className="text-[#5C6560]">Pickup / drop</dt>
                    <dd className="text-right font-medium">{pkg.pickupDropLocation}</dd>
                  </div>
                  <div className="flex justify-between gap-2">
                    <dt className="text-[#5C6560]">Departure window</dt>
                    <dd className="text-right">{pkg.batchWindow}</dd>
                  </div>
                  <div className="flex justify-between gap-2">
                    <dt className="text-[#5C6560]">Meals / Stay</dt>
                    <dd className="text-right">
                      {pkg.mealsIncluded ? 'Meals yes' : 'Meals no'} ·{' '}
                      {pkg.accommodationIncluded ? 'Stay yes' : 'Stay no'}
                    </dd>
                  </div>
                  <div className="flex justify-between gap-2">
                    <dt className="text-[#5C6560]">Transport</dt>
                    <dd className="text-right">
                      {pkg.transportIncluded ? 'Included' : 'Excluded'}
                    </dd>
                  </div>
                </dl>

                <div className="text-xs space-y-2 pt-2 border-t border-[#F1EFE9] flex-1">
                  <div>
                    <div className="font-medium text-[#1C211E] mb-1">
                      Inclusions ({pkg.inclusions.length})
                    </div>
                    <ul className="space-y-1 text-[#4A534E]">
                      {pkg.inclusions.slice(0, 3).map((inc) => (
                        <li key={inc}>+ {inc}</li>
                      ))}
                    </ul>
                  </div>
                  <div>
                    <div className="font-medium text-[#1C211E] mb-1">Exclusions</div>
                    <ul className="space-y-1 text-[#5C6560]">
                      {pkg.exclusions.slice(0, 2).map((exc) => (
                        <li key={exc}>− {exc}</li>
                      ))}
                    </ul>
                  </div>
                </div>

                <div className="text-[11px] text-[#76807A]">
                  Source: {pkg.dataSource} · Updated {pkg.lastUpdated}
                </div>

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => onApplyPackage(pkg)}
                    className={`flex-1 py-2 px-3 rounded-lg text-xs font-medium inline-flex items-center justify-center gap-1.5 whitespace-nowrap ${
                      isSelected
                        ? 'bg-[#E6EFEA] text-[#14362B]'
                        : 'bg-[#14362B] text-white hover:bg-[#1E4A3B]'
                    }`}
                  >
                    {isSelected ? (
                      <>
                        <CheckCircle2 className="w-3.5 h-3.5" />
                        <span>Selected</span>
                      </>
                    ) : (
                      <span>Use package</span>
                    )}
                  </button>
                  <button
                    type="button"
                    onClick={() => toggleCompare(pkg.id)}
                    className={`py-2 px-3 rounded-lg border text-xs font-medium inline-flex items-center gap-1 whitespace-nowrap ${
                      isComparing
                        ? 'border-[#14362B] bg-[#F4F7F5] text-[#14362B]'
                        : 'border-[#E5E3DC] text-[#3F4843] hover:bg-[#F7F6F2]'
                    }`}
                  >
                    {isComparing && <Check className="w-3.5 h-3.5" />}
                    <span>{isComparing ? 'Added' : 'Compare'}</span>
                  </button>
                  {isSafeExternalUrl(pkg.bookingUrl) && (
                    <a
                      href={pkg.bookingUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="p-2 rounded-lg border border-[#E5E3DC] hover:bg-[#F7F6F2]"
                      aria-label="Open external link"
                    >
                      <ExternalLink className="w-3.5 h-3.5" />
                    </a>
                  )}
                </div>
              </article>
            );
          })}
        </div>
      </section>
    </div>
  );
}
