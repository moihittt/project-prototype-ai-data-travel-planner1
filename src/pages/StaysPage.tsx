import React, { useMemo, useState } from 'react';
import { CheckCircle2, ExternalLink } from 'lucide-react';
import { SafeImage } from '../components/SafeImage';
import { isSafeExternalUrl } from '../services/storage';
import type { Accommodation, Destination } from '../types/travel';
import { formatInr } from '../utils/budget';

interface StaysPageProps {
  destinations: Destination[];
  accommodations: Accommodation[];
  selectedDestinationId: string;
  selectedAccommodationId?: string;
  selectedRoomCategory: 'Standard' | 'Premium';
  onSelectDestination: (destinationId: string) => void;
  onApplyStay: (stay: Accommodation, roomCategory: 'Standard' | 'Premium') => void;
}

const STAY_TYPES: ('All' | 'Hostel' | 'Homestay' | 'Hotel' | 'Camp')[] = [
  'All',
  'Hostel',
  'Homestay',
  'Hotel',
  'Camp',
];

export function StaysPage({
  destinations,
  accommodations,
  selectedDestinationId,
  selectedAccommodationId,
  selectedRoomCategory,
  onSelectDestination,
  onApplyStay,
}: StaysPageProps) {
  const [typeFilter, setTypeFilter] = useState<'All' | 'Hotel' | 'Hostel' | 'Homestay' | 'Camp'>('All');
  const [roomView, setRoomView] = useState<'Standard' | 'Premium'>(selectedRoomCategory);
  const [maxPrice, setMaxPrice] = useState<number>(8000);
  const [nights, setNights] = useState<number>(3);
  const [rooms, setRooms] = useState<number>(1);
  const [amenityQuery, setAmenityQuery] = useState('');

  const activeDest = destinations.find((d) => d.id === selectedDestinationId);

  const filtered = useMemo(() => {
    const exact = accommodations.filter((a) => a.destinationId === selectedDestinationId);
    const hubFallbackIds = activeDest
      ? destinations.filter((d) => d.hubId === activeDest.hubId).map((d) => d.id)
      : [];
    const scoped =
      exact.length > 0
        ? exact
        : accommodations.filter((a) => hubFallbackIds.includes(a.destinationId));
    const q = amenityQuery.trim().toLowerCase();

    return scoped
      .filter((a) => (typeFilter === 'All' ? true : a.type === typeFilter))
      .filter((a) => {
        const p = roomView === 'Premium' ? a.premiumPricePerNightInr : a.standardPricePerNightInr;
        return p <= maxPrice;
      })
      .filter((a) =>
        !q
          ? true
          : a.name.toLowerCase().includes(q) ||
            a.location.toLowerCase().includes(q) ||
            a.amenities.some((am) => am.toLowerCase().includes(q))
      )
      .sort((a, b) => {
        const priceA = roomView === 'Premium' ? a.premiumPricePerNightInr : a.standardPricePerNightInr;
        const priceB = roomView === 'Premium' ? b.premiumPricePerNightInr : b.standardPricePerNightInr;
        return priceA - priceB;
      });
  }, [accommodations, destinations, activeDest, selectedDestinationId, typeFilter, roomView, maxPrice, amenityQuery]);

  return (
    <div className="space-y-6">
      <header className="space-y-1">
        <h1 className="font-display text-3xl font-bold tracking-tight text-[#1C211E]">
          Hotels, homestays & camps
        </h1>
        <p className="text-sm text-[#5C6560]">
          Compare base-town properties in {activeDest?.baseTown || 'base town'} across price range,
          amenities, room count, and nights. All listings are SAMPLE DATA (no live availability).
        </p>
      </header>

      <div className="bg-white border border-[#E5E3DC] rounded-xl p-5 space-y-4">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="flex flex-wrap items-center gap-3">
            <select
              value={selectedDestinationId}
              onChange={(e) => onSelectDestination(e.target.value)}
              aria-label="Select destination base town"
              className="h-10 px-3 rounded-lg border border-[#E5E3DC] bg-white text-sm font-medium"
            >
              {destinations.map((d) => (
                <option key={d.id} value={d.id}>
                  {d.name} — {d.baseTown}
                </option>
              ))}
            </select>

            <div className="flex items-center gap-1 p-1 bg-[#F2F0EA] rounded-lg overflow-x-auto">
              {STAY_TYPES.map((t) => (
                <button
                  key={t}
                  type="button"
                  onClick={() => setTypeFilter(t)}
                  className={`px-3 py-1.5 text-xs font-medium rounded-md whitespace-nowrap transition-colors ${
                    typeFilter === t
                      ? 'bg-white text-[#1C211E] shadow-xs'
                      : 'text-[#5C6560] hover:text-[#1C211E]'
                  }`}
                >
                  {t}
                </button>
              ))}
            </div>
          </div>

          <div className="flex items-center gap-1 p-1 bg-[#F2F0EA] rounded-lg self-start lg:self-auto">
            {(['Standard', 'Premium'] as const).map((cat) => (
              <button
                key={cat}
                type="button"
                onClick={() => setRoomView(cat)}
                className={`px-3.5 py-1.5 text-xs font-medium rounded-md whitespace-nowrap transition-colors ${
                  roomView === cat
                    ? 'bg-[#14362B] text-white'
                    : 'text-[#5C6560] hover:text-[#1C211E]'
                }`}
              >
                {cat} room
              </button>
            ))}
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 pt-3 border-t border-[#ECEAE3] text-xs">
          <label className="space-y-1 block">
            <span className="text-[#5C6560] font-medium">
              Max nightly rate: <span className="font-mono text-[#1C211E]">{formatInr(maxPrice)}</span>
            </span>
            <input
              type="range"
              min={800}
              max={10000}
              step={200}
              value={maxPrice}
              onChange={(e) => setMaxPrice(Number(e.target.value))}
              className="w-full accent-[#14362B]"
            />
          </label>
          <label className="space-y-1 block">
            <span className="text-[#5C6560] font-medium">Nights</span>
            <input
              type="number"
              min={1}
              max={15}
              value={nights}
              onChange={(e) => setNights(Math.max(1, Number(e.target.value) || 1))}
              className="w-full h-9 px-3 rounded-lg border border-[#E5E3DC] font-mono tabular-nums"
            />
          </label>
          <label className="space-y-1 block">
            <span className="text-[#5C6560] font-medium">Rooms / tents</span>
            <input
              type="number"
              min={1}
              max={10}
              value={rooms}
              onChange={(e) => setRooms(Math.max(1, Number(e.target.value) || 1))}
              className="w-full h-9 px-3 rounded-lg border border-[#E5E3DC] font-mono tabular-nums"
            />
          </label>
          <label className="space-y-1 block">
            <span className="text-[#5C6560] font-medium">Filter location or amenity</span>
            <input
              type="text"
              value={amenityQuery}
              onChange={(e) => setAmenityQuery(e.target.value)}
              placeholder="e.g. Wi-Fi, Heater, Breakfast..."
              className="w-full h-9 px-3 rounded-lg border border-[#E5E3DC]"
            />
          </label>
        </div>
      </div>

      {filtered.length === 0 ? (
        <div className="bg-white border border-[#E5E3DC] rounded-xl p-10 text-center text-sm text-[#5C6560]">
          No properties match these filters. Try raising the max nightly rate or switching stay type.
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-6">
          {filtered.map((stay) => {
            const isSelected =
              stay.id === selectedAccommodationId && selectedRoomCategory === roomView;
            const nightRate =
              roomView === 'Premium'
                ? stay.premiumPricePerNightInr
                : stay.standardPricePerNightInr;
            const totalStayCost = nightRate * rooms * nights;
            const roomLabel = roomView === 'Premium' ? stay.premiumLabel : stay.standardLabel;

            return (
              <article
                key={stay.id}
                className={`bg-white border rounded-xl overflow-hidden flex flex-col ${
                  isSelected ? 'border-[#14362B]' : 'border-[#E5E3DC]'
                }`}
              >
                <div className="aspect-[16/10] overflow-hidden bg-[#EAE8E1]">
                  <SafeImage
                    src={stay.imageUrl}
                    alt={stay.name}
                    className="w-full h-full object-cover"
                    fallbackLabel={stay.name}
                  />
                </div>

                <div className="p-5 flex-1 flex flex-col gap-3">
                  <div className="flex items-center justify-between text-xs text-[#5C6560]">
                    <span>{stay.type} · {stay.location}</span>
                    <span className="font-mono shrink-0">{stay.dataLabel}</span>
                  </div>

                  <div>
                    <h2 className="font-display text-lg font-semibold text-[#1C211E]">{stay.name}</h2>
                    <p className="text-xs text-[#5C6560] mt-0.5">
                      {stay.distanceFromTrailhead}
                      {stay.maxOccupancy ? ` · Up to ${stay.maxOccupancy} guests/unit` : ''}
                      {stay.foodAvailable ? ' · Dining available' : ''}
                    </p>
                  </div>

                  <div className="py-3 border-y border-[#ECEAE3] grid grid-cols-2 gap-3 text-xs">
                    <div>
                      <span className="text-[#5C6560] block">{roomView} nightly</span>
                      <span className="font-mono font-semibold text-[#1C211E] tabular-nums">
                        {formatInr(nightRate)}/night
                      </span>
                      <span className="text-[11px] text-[#76807A] block">{roomLabel}</span>
                    </div>
                    <div className="text-right">
                      <span className="text-[#5C6560] block">Total ({rooms}×{nights}n)</span>
                      <span className="font-mono font-semibold text-[#14362B] tabular-nums">
                        {formatInr(totalStayCost)}
                      </span>
                      <span className="text-[11px] text-[#76807A] block">Est. excl. taxes</span>
                    </div>
                  </div>

                  <div className="text-xs text-[#4A534E] flex-1">
                    <span className="font-medium text-[#1C211E]">Amenities: </span>
                    {stay.amenities.join(' · ')}
                  </div>

                  <div className="flex items-center justify-between gap-2 pt-2">
                    <span className="text-[11px] text-[#76807A]">Updated {stay.lastUpdated}</span>
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => onApplyStay(stay, roomView)}
                        className={`px-3.5 py-2 rounded-lg text-xs font-medium inline-flex items-center gap-1.5 whitespace-nowrap ${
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
                          <span>Apply {roomView}</span>
                        )}
                      </button>
                      {isSafeExternalUrl(stay.bookingUrl) && (
                        <a
                          href={stay.bookingUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="p-2 rounded-lg border border-[#E5E3DC] hover:bg-[#F7F6F2]"
                          aria-label="Open external property link"
                        >
                          <ExternalLink className="w-3.5 h-3.5" />
                        </a>
                      )}
                    </div>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
}
