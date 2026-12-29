import React, { useMemo, useState } from 'react';
import { Check, CheckCircle2, ExternalLink, X } from 'lucide-react';
import { isSafeExternalUrl } from '../services/storage';
import type { Destination, DifficultyLevel, TrekPackage } from '../types/travel';
import { formatInr } from '../utils/budget';

interface PackagesPageProps {
  destinations: Destination[];
  packages: TrekPackage[];
  selectedDestinationId: string;
  selectedPackageId?: string;
  onSelectDestination: (destinationId: string) => void;
  onApplyPackage: (pkg: TrekPackage) => void;
}

export function PackagesPage({
  destinations,
  packages,
  selectedDestinationId,
  selectedPackageId,
  onSelectDestination,
  onApplyPackage,
}: PackagesPageProps) {
  const [maxPrice, setMaxPrice] = useState<number>(20000);
  const [maxDuration, setMaxDuration] = useState<number>(10);
  const [difficulty, setDifficulty] = useState<'All' | DifficultyLevel>('All');
  const [requireTransport, setRequireTransport] = useState(false);
  const [requireMeals, setRequireMeals] = useState(false);
  const [sortBy, setSortBy] = useState<'lowest' | 'highest' | 'duration' | 'inclusions'>('lowest');
  const [compareIds, setCompareIds] = useState<string[]>([]);

  const activeTrek =
    destinations.find((d) => d.id === selectedDestinationId) ?? destinations[0];

  // CRITICAL: Strictly isolate packages for the selected trek only (never mix operators across treks).
  const filtered = useMemo(() => {
    return packages
      .filter((p) => p.destinationId === activeTrek.id)
      .filter((p) => p.pricePerPersonInr <= maxPrice)
      .filter((p) => p.durationDays <= maxDuration)
      .filter((p) => (difficulty === 'All' ? true : p.difficulty === difficulty))
      .filter((p) => (requireTransport ? p.transportIncluded : true))
      .filter((p) => (requireMeals ? p.mealsIncluded : true))
      .sort((a, b) => {
        if (sortBy === 'highest') return b.pricePerPersonInr - a.pricePerPersonInr;
        if (sortBy === 'duration') return a.durationDays - b.durationDays;
        if (sortBy === 'inclusions') return b.inclusions.length - a.inclusions.length;
        return a.pricePerPersonInr - b.pricePerPersonInr;
      });
  }, [packages, activeTrek.id, maxPrice, maxDuration, difficulty, requireTransport, requireMeals, sortBy]);

  const comparePackages = useMemo(
    () => filtered.filter((p) => compareIds.includes(p.id)),
    [filtered, compareIds]
  );

  const toggleCompare = (id: string) => {
    setCompareIds((prev) => {
      if (prev.includes(id)) return prev.filter((item) => item !== id);
      if (prev.length >= 3) return [...prev.slice(1), id];
      return [...prev, id];
    });
  };

  return (
    <div className="space-y-6">
      <header className="space-y-1">
        <h1 className="font-display text-3xl font-bold tracking-tight text-[#1C211E]">
          Package comparison — {activeTrek.name}
        </h1>
        <p className="text-sm text-[#5C6560]">
          Strictly displaying operator packages for {activeTrek.name} only so providers from
          different treks are never mixed. All records are SAMPLE DATA.
        </p>
      </header>

      <section className="bg-white border border-[#E5E3DC] rounded-xl p-5 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4 items-end">
        <label className="space-y-1 block">
          <span className="text-xs font-medium text-[#5C6560]">Selected trek</span>
          <select
            value={activeTrek.id}
            onChange={(e) => {
              onSelectDestination(e.target.value);
              setCompareIds([]);
            }}
            className="w-full h-10 px-3 rounded-lg border border-[#E5E3DC] bg-white text-sm font-medium focus:border-[#14362B] focus:outline-none"
          >
            {destinations.map((d) => (
              <option key={d.id} value={d.id}>
                {d.name}
              </option>
            ))}
          </select>
        </label>

        <label className="space-y-1 block">
          <span className="text-xs font-medium text-[#5C6560]">Sort order</span>
          <select
            value={sortBy}
            onChange={(e) =>
              setSortBy(e.target.value as 'lowest' | 'highest' | 'duration' | 'inclusions')
            }
            className="w-full h-10 px-3 rounded-lg border border-[#E5E3DC] bg-white text-sm focus:border-[#14362B] focus:outline-none"
          >
            <option value="lowest">Lowest price</option>
            <option value="highest">Highest price</option>
            <option value="duration">Duration</option>
            <option value="inclusions">Most inclusions</option>
          </select>
        </label>

        <label className="space-y-1 block">
          <span className="text-xs font-medium text-[#5C6560] flex justify-between">
            <span>Max price</span>
            <span className="font-mono tabular-nums">{formatInr(maxPrice)}</span>
          </span>
          <input
            type="range"
            min={2000}
            max={20000}
            step={500}
            value={maxPrice}
            onChange={(e) => setMaxPrice(Number(e.target.value))}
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
            min={1}
            max={10}
            step={1}
            value={maxDuration}
            onChange={(e) => setMaxDuration(Number(e.target.value))}
            className="w-full accent-[#14362B]"
          />
        </label>

        <div className="flex flex-col gap-1.5 text-xs text-[#3F4843]">
          <label className="inline-flex items-center gap-2 cursor-pointer">
            <input
              type="checkbox"
              checked={requireTransport}
              onChange={(e) => setRequireTransport(e.target.checked)}
              className="accent-[#14362B]"
            />
            <span>Transport included</span>
          </label>
          <label className="inline-flex items-center gap-2 cursor-pointer">
            <input
              type="checkbox"
              checked={requireMeals}
              onChange={(e) => setRequireMeals(e.target.checked)}
              className="accent-[#14362B]"
            />
            <span>Meals included</span>
          </label>
        </div>
      </section>

      {comparePackages.length > 0 && (
        <section className="bg-white border border-[#14362B]/30 rounded-xl overflow-hidden">
          <div className="px-5 py-3.5 border-b border-[#ECEAE3] flex items-center justify-between gap-2 bg-[#F4F7F5]">
            <h2 className="font-display text-base font-semibold text-[#14362B]">
              Side-by-side comparison ({comparePackages.length}/3)
            </h2>
            <button
              type="button"
              onClick={() => setCompareIds([])}
              className="text-xs font-medium text-[#5C6560] hover:text-[#1C211E]"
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
                        <button type="button" onClick={() => toggleCompare(pkg.id)}>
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
                  <td className="py-2.5 px-4 text-[#5C6560]">Pickup / drop</td>
                  {comparePackages.map((pkg) => (
                    <td key={pkg.id} className="py-2.5 px-4">{pkg.pickupDropLocation}</td>
                  ))}
                </tr>
                <tr>
                  <td className="py-2.5 px-4 text-[#5C6560]">Meals</td>
                  {comparePackages.map((pkg) => (
                    <td key={pkg.id} className="py-2.5 px-4">{pkg.mealsSummary}</td>
                  ))}
                </tr>
                <tr>
                  <td className="py-2.5 px-4 text-[#5C6560]">Transport</td>
                  {comparePackages.map((pkg) => (
                    <td key={pkg.id} className="py-2.5 px-4">{pkg.transportSummary}</td>
                  ))}
                </tr>
              </tbody>
            </table>
          </div>
        </section>
      )}

      {filtered.length === 0 ? (
        <div className="bg-white border border-[#E5E3DC] rounded-xl p-10 text-center space-y-3">
          <p className="text-sm text-[#5C6560]">No {activeTrek.name} packages match your filters.</p>
          <button
            type="button"
            onClick={() => {
              setMaxPrice(20000);
              setMaxDuration(10);
              setDifficulty('All');
              setRequireTransport(false);
              setRequireMeals(false);
            }}
            className="px-4 py-2 rounded-lg border border-[#E5E3DC] text-sm font-medium hover:bg-[#F7F6F2]"
          >
            Reset filters
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-2 xl:grid-cols-3 gap-6">
          {filtered.map((pkg) => {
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

                <div className="flex items-baseline justify-between py-3 border-y border-[#ECEAE3]">
                  <span className="text-xs text-[#5C6560]">Estimated per person</span>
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
                    <dt className="text-[#5C6560]">Meals / stay</dt>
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
                    <div className="font-medium text-[#1C211E] mb-1">Inclusions ({pkg.inclusions.length})</div>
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
                      <span>Select package</span>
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
                    >
                      <ExternalLink className="w-3.5 h-3.5" />
                    </a>
                  )}
                </div>
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
}
