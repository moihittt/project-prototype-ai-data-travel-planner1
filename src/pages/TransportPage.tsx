import React, { useMemo, useState } from 'react';
import { Bus, Car, CheckCircle2, ExternalLink, Plane, TrainFront } from 'lucide-react';
import { isSafeExternalUrl } from '../services/storage';
import type { Destination, TransportOption } from '../types/travel';
import { formatInr } from '../utils/budget';

interface TransportPageProps {
  destinations: Destination[];
  options: TransportOption[];
  selectedDestinationId: string;
  selectedTransportId?: string;
  startingCity: string;
  travellers: number;
  onSelectDestination: (destinationId: string) => void;
  onApplyTransport: (option: TransportOption) => void;
}

const MODES: ('All' | TransportOption['mode'])[] = ['All', 'Bus', 'Train', 'Flight', 'Cab', 'Self-drive'];

export function TransportPage({
  destinations,
  options,
  selectedDestinationId,
  selectedTransportId,
  startingCity,
  travellers,
  onSelectDestination,
  onApplyTransport,
}: TransportPageProps) {
  const [modeFilter, setModeFilter] = useState<'All' | TransportOption['mode']>('All');
  const [sortBy, setSortBy] = useState<'fare' | 'mode'>('fare');
  const [departureDate, setDepartureDate] = useState('2027-06-18');
  const [returnDate, setReturnDate] = useState('2027-06-23');
  const [roundTrip, setRoundTrip] = useState(true);

  const activeDest = destinations.find((d) => d.id === selectedDestinationId);

  const filtered = useMemo(() => {
    const exact = options.filter((t) => t.destinationId === selectedDestinationId);
    const hubFallbackIds = activeDest
      ? destinations.filter((d) => d.hubId === activeDest.hubId).map((d) => d.id)
      : [];
    const seenModes = new Set(exact.map((t) => t.mode));
    const hubExtras = options.filter(
      (t) =>
        hubFallbackIds.includes(t.destinationId) &&
        t.destinationId !== selectedDestinationId &&
        !seenModes.has(t.mode)
    );
    const combined = exact.length >= 2 ? exact : [...exact, ...hubExtras];
    return combined
      .filter((t) => (modeFilter === 'All' ? true : t.mode === modeFilter))
      .sort((a, b) =>
        sortBy === 'fare' ? a.estimatedFareInr - b.estimatedFareInr : a.mode.localeCompare(b.mode)
      );
  }, [options, destinations, activeDest, selectedDestinationId, modeFilter, sortBy]);

  const ModeIcon = ({ mode }: { mode: TransportOption['mode'] }) => {
    if (mode === 'Train') return <TrainFront className="w-4 h-4 text-[#14362B]" />;
    if (mode === 'Flight') return <Plane className="w-4 h-4 text-[#C86428]" />;
    if (mode === 'Cab' || mode === 'Self-drive') return <Car className="w-4 h-4 text-[#2A5C4B]" />;
    return <Bus className="w-4 h-4 text-[#2A5C4B]" />;
  };

  return (
    <div className="space-y-6">
      <header className="space-y-1">
        <h1 className="font-display text-3xl font-bold tracking-tight text-[#1C211E]">
          Transportation comparison
        </h1>
        <p className="text-sm text-[#5C6560]">
          Compare Bus, Train, Flight, Cab, and Self-drive sample estimates from {startingCity}{' '}
          toward {activeDest?.baseTown || 'destination base'}. External links do not provide live
          seat availability or confirmed pricing.
        </p>
      </header>

      <div className="bg-white border border-[#E5E3DC] rounded-xl p-5 space-y-4">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="flex flex-wrap items-center gap-3">
            <select
              value={selectedDestinationId}
              onChange={(e) => onSelectDestination(e.target.value)}
              aria-label="Select destination"
              className="h-10 px-3 rounded-lg border border-[#E5E3DC] bg-white text-sm font-medium"
            >
              {destinations.map((d) => (
                <option key={d.id} value={d.id}>
                  {d.name} ({d.baseTown})
                </option>
              ))}
            </select>

            <div className="flex items-center gap-1 p-1 bg-[#F2F0EA] rounded-lg overflow-x-auto">
              {MODES.map((m) => (
                <button
                  key={m}
                  type="button"
                  onClick={() => setModeFilter(m)}
                  className={`px-3 py-1.5 text-xs font-medium rounded-md whitespace-nowrap transition-colors ${
                    modeFilter === m
                      ? 'bg-white text-[#1C211E] shadow-xs'
                      : 'text-[#5C6560] hover:text-[#1C211E]'
                  }`}
                >
                  {m}
                </button>
              ))}
            </div>
          </div>

          <select
            value={sortBy}
            onChange={(e) => setSortBy(e.target.value as 'fare' | 'mode')}
            aria-label="Sort transport options"
            className="h-9 px-3 rounded-lg border border-[#E5E3DC] bg-white text-xs font-medium"
          >
            <option value="fare">Sort: Lowest estimated fare</option>
            <option value="mode">Sort: Mode</option>
          </select>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 pt-3 border-t border-[#ECEAE3] text-xs">
          <label className="space-y-1 block">
            <span className="text-[#5C6560] font-medium">Departure date</span>
            <input
              type="date"
              value={departureDate}
              onChange={(e) => setDepartureDate(e.target.value)}
              className="w-full h-9 px-3 rounded-lg border border-[#E5E3DC] font-mono tabular-nums"
            />
          </label>
          <label className="space-y-1 block">
            <span className="text-[#5C6560] font-medium">Return date</span>
            <input
              type="date"
              value={returnDate}
              onChange={(e) => setReturnDate(e.target.value)}
              className="w-full h-9 px-3 rounded-lg border border-[#E5E3DC] font-mono tabular-nums"
            />
          </label>
          <label className="flex items-center gap-2 pt-4 cursor-pointer">
            <input
              type="checkbox"
              checked={roundTrip}
              onChange={(e) => setRoundTrip(e.target.checked)}
              className="rounded border-[#E5E3DC] accent-[#14362B]"
            />
            <span className="text-[#1C211E] font-medium">Include return journey estimate</span>
          </label>
        </div>
      </div>

      <div className="bg-white border border-[#E5E3DC] rounded-xl overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-sm text-left">
            <thead>
              <tr className="border-b border-[#ECEAE3] bg-[#FAF9F6] text-xs text-[#5C6560]">
                <th className="py-3.5 px-5 font-medium">Mode & provider</th>
                <th className="py-3.5 px-5 font-medium">Route</th>
                <th className="py-3.5 px-5 font-medium">Duration</th>
                <th className="py-3.5 px-5 font-medium text-right">Per person (1-way)</th>
                <th className="py-3.5 px-5 font-medium text-right">
                  {roundTrip ? 'Round-trip' : 'One-way'} ({travellers} pax)
                </th>
                <th className="py-3.5 px-5 font-medium">Source & updated</th>
                <th className="py-3.5 px-5 font-medium text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#F1EFE9]">
              {filtered.map((opt) => {
                const isSelected = opt.id === selectedTransportId;
                const isVehicle = opt.mode === 'Cab' || opt.mode === 'Self-drive';
                const perPersonOneWay = isVehicle
                  ? Math.round(opt.estimatedFareInr / Math.min(4, Math.max(1, travellers)))
                  : opt.estimatedFareInr;
                const vehiclesNeeded = Math.max(1, Math.ceil(travellers / 4));
                const groupTotal = isVehicle
                  ? opt.estimatedFareInr * vehiclesNeeded * (roundTrip ? 2 : 1)
                  : opt.estimatedFareInr * travellers * (roundTrip ? 2 : 1);

                return (
                  <tr
                    key={opt.id}
                    className={`hover:bg-[#FAF9F6] transition-colors ${isSelected ? 'bg-[#F4F7F5]' : ''}`}
                  >
                    <td className="py-4 px-5 align-top">
                      <div className="flex items-center gap-2 font-medium text-[#1C211E]">
                        <ModeIcon mode={opt.mode} />
                        <span>{opt.mode}</span>
                      </div>
                      <div className="text-xs text-[#5C6560] mt-0.5">{opt.provider}</div>
                    </td>
                    <td className="py-4 px-5 align-top">
                      <div className="font-medium text-[#1C211E]">
                        {opt.departureCity} → {opt.arrivalCity}
                      </div>
                      <div className="text-xs text-[#5C6560] mt-0.5 max-w-xs">
                        {opt.frequencyNote}
                      </div>
                    </td>
                    <td className="py-4 px-5 align-top font-mono text-xs text-[#1C211E] tabular-nums whitespace-nowrap">
                      {opt.durationHours}
                    </td>
                    <td className="py-4 px-5 align-top text-right font-mono font-semibold text-[#1C211E] tabular-nums whitespace-nowrap">
                      {formatInr(perPersonOneWay)}
                    </td>
                    <td className="py-4 px-5 align-top text-right font-mono font-semibold text-[#14362B] tabular-nums whitespace-nowrap">
                      {formatInr(groupTotal)}
                    </td>
                    <td className="py-4 px-5 align-top text-xs text-[#5C6560]">
                      <div>{opt.dataLabel} · {opt.lastUpdated}</div>
                      <div className="mt-0.5 max-w-[200px]">{opt.dataSource}</div>
                    </td>
                    <td className="py-4 px-5 align-top text-right">
                      <div className="flex items-center justify-end gap-2">
                        <button
                          type="button"
                          onClick={() => onApplyTransport(opt)}
                          className={`px-3 py-1.5 rounded-lg text-xs font-medium inline-flex items-center gap-1 whitespace-nowrap ${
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
                            <span>Use in budget</span>
                          )}
                        </button>
                        {isSafeExternalUrl(opt.bookingUrl) && (
                          <a
                            href={opt.bookingUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="p-1.5 rounded-lg border border-[#E5E3DC] text-[#3F4843] hover:bg-white"
                            aria-label={`Verify live fares on ${opt.bookingUrl}`}
                          >
                            <ExternalLink className="w-3.5 h-3.5" />
                          </a>
                        )}
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
