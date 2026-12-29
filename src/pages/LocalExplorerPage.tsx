import React, { useMemo, useState } from 'react';
import { ExternalLink, MapPin, Navigation } from 'lucide-react';
import { WeatherPanel } from '../components/WeatherPanel';
import { isMapsConfigured } from '../services/storage';
import type { Destination, LocalSpot, TravelHub } from '../types/travel';
import { formatInr } from '../utils/budget';

interface LocalExplorerPageProps {
  travelHubs: TravelHub[];
  destinations: Destination[];
  spots: LocalSpot[];
  selectedDestinationId: string;
  onSelectDestination: (destinationId: string) => void;
}

const CATEGORIES: ('All' | LocalSpot['category'])[] = [
  'All',
  'Attraction',
  'Local Food',
  'Shop',
  'Hidden Gem',
  'Nearby Place',
];

function haversineKm(lat1: number, lon1: number, lat2: number, lon2: number): number {
  const toRad = (v: number) => (v * Math.PI) / 180;
  const R = 6371;
  const dLat = toRad(lat2 - lat1);
  const dLon = toRad(lon2 - lon1);
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLon / 2) ** 2;
  return Math.round(R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a)));
}

export function LocalExplorerPage({
  travelHubs,
  destinations,
  spots,
  selectedDestinationId,
  onSelectDestination,
}: LocalExplorerPageProps) {
  const [category, setCategory] = useState<'All' | LocalSpot['category']>('All');
  const activeDest =
    destinations.find((d) => d.id === selectedDestinationId) ?? destinations[0];
  const activeHub = travelHubs.find((h) => h.id === activeDest.hubId) ?? travelHubs[0];
  const mapsReady = isMapsConfigured();

  const straightLineKm = haversineKm(
    activeHub.coordinates.lat,
    activeHub.coordinates.lng,
    activeDest.coordinates.lat,
    activeDest.coordinates.lng
  );

  const filtered = useMemo(() => {
    const exact = spots.filter((s) => s.destinationId === selectedDestinationId);
    const hubFallbackIds = destinations
      .filter((d) => d.hubId === activeDest.hubId)
      .map((d) => d.id);
    const scoped =
      exact.length > 0 ? exact : spots.filter((s) => hubFallbackIds.includes(s.destinationId));
    return scoped.filter((s) => (category === 'All' ? true : s.category === category));
  }, [spots, destinations, activeDest, selectedDestinationId, category]);

  const googleMapsRouteUrl = `https://www.google.com/maps/dir/?api=1&origin=${activeHub.coordinates.lat},${activeHub.coordinates.lng}&destination=${activeDest.coordinates.lat},${activeDest.coordinates.lng}&travelmode=driving`;

  return (
    <div className="space-y-6">
      <header className="space-y-1">
        <h1 className="font-display text-3xl font-bold tracking-tight text-[#1C211E]">
          Maps, routes & local explorer
        </h1>
        <p className="text-sm text-[#5C6560]">
          Inspect real coordinates, hub-to-trailhead distance context, live weather, and nearby
          attractions, food spots, gear shops, and hidden gems around {activeDest.baseTown}.
        </p>
      </header>

      <div className="bg-white border border-[#E5E3DC] rounded-xl p-4 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <select
          value={selectedDestinationId}
          onChange={(e) => onSelectDestination(e.target.value)}
          aria-label="Choose trek region"
          className="h-10 px-3 rounded-lg border border-[#E5E3DC] bg-white text-sm font-medium"
        >
          {destinations.map((d) => (
            <option key={d.id} value={d.id}>
              {d.name} ({d.baseTown})
            </option>
          ))}
        </select>

        <div className="flex items-center gap-1 p-1 bg-[#F2F0EA] rounded-lg overflow-x-auto">
          {CATEGORIES.map((cat) => (
            <button
              key={cat}
              type="button"
              onClick={() => setCategory(cat)}
              className={`px-3 py-1.5 text-xs font-medium rounded-md whitespace-nowrap transition-colors ${
                category === cat
                  ? 'bg-white text-[#1C211E] shadow-xs'
                  : 'text-[#5C6560] hover:text-[#1C211E]'
              }`}
            >
              {cat}
            </button>
          ))}
        </div>
      </div>

      {/* Coordinates + Verified Route Panel */}
      <section className="bg-white border border-[#E5E3DC] rounded-xl p-6 flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="space-y-1.5">
          <div className="inline-flex items-center gap-2 text-sm font-semibold text-[#1C211E]">
            <MapPin className="w-4 h-4 text-[#C86428]" />
            <span>
              {activeHub.name} → {activeDest.name} ({activeDest.state})
            </span>
          </div>
          <p className="text-xs text-[#5C6560] font-mono tabular-nums">
            Base town: {activeHub.coordinates.lat.toFixed(4)}° N, {activeHub.coordinates.lng.toFixed(4)}° E ·
            Trek point: {activeDest.coordinates.lat.toFixed(4)}° N, {activeDest.coordinates.lng.toFixed(4)}° E
            {straightLineKm > 0 ? ` · ~${straightLineKm} km aerial distance` : ''}
          </p>
          <p className="text-xs text-[#5C6560]">
            {mapsReady
              ? 'Google Maps API key detected.'
              : 'Embedded interactive tiles require a Google Maps API key. Use the verified Google Maps directions link for exact mountain road routes and travel times.'}
          </p>
        </div>

        <a
          href={googleMapsRouteUrl}
          target="_blank"
          rel="noopener noreferrer"
          className="px-4 py-2.5 rounded-lg bg-[#14362B] text-white text-xs font-medium hover:bg-[#1E4A3B] inline-flex items-center gap-2 whitespace-nowrap self-start md:self-auto"
        >
          <Navigation className="w-3.5 h-3.5" />
          <span>Open Route in Google Maps</span>
          <ExternalLink className="w-3.5 h-3.5" />
        </a>
      </section>

      <WeatherPanel
        name={activeHub.name}
        lat={activeHub.coordinates.lat}
        lng={activeHub.coordinates.lng}
      />

      {/* Clustered Local Spots */}
      {filtered.length === 0 ? (
        <div className="bg-white border border-[#E5E3DC] rounded-xl p-8 text-center space-y-2">
          <p className="text-sm text-[#5C6560]">
            Showing hub-level attractions for {activeHub.name} in Explore Destinations.
          </p>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4 text-left pt-3">
            {activeHub.attractions.map((attr) => (
              <article key={attr.id} className="border border-[#ECEAE3] rounded-xl p-4 space-y-1.5">
                <div className="text-[11px] text-[#5C6560]">{attr.category}</div>
                <h3 className="font-display font-semibold text-[#1C211E]">{attr.name}</h3>
                <p className="text-xs text-[#4A534E]">{attr.description}</p>
                <div className="text-[11px] text-[#5C6560]">
                  {attr.distanceFromCenter} · {attr.estimatedTravelTime}
                </div>
              </article>
            ))}
          </div>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-5">
          {filtered.map((spot) => (
            <article
              key={spot.id}
              className="bg-white border border-[#E5E3DC] rounded-xl p-5 flex flex-col gap-3"
            >
              <div className="flex items-center justify-between text-xs text-[#5C6560]">
                <span>{spot.category}</span>
                <span className="font-mono">{spot.dataLabel}</span>
              </div>
              <h2 className="font-display text-lg font-semibold text-[#1C211E]">{spot.name}</h2>
              <p className="text-sm text-[#4A534E] leading-relaxed flex-1">{spot.description}</p>
              <div className="pt-3 border-t border-[#ECEAE3] grid grid-cols-2 gap-2 text-xs">
                <div>
                  <span className="text-[#5C6560] block">Distance</span>
                  <span className="font-medium text-[#1C211E]">{spot.distanceFromBase}</span>
                </div>
                <div className="text-right">
                  <span className="text-[#5C6560] block">Est. spend</span>
                  <span className="font-mono font-semibold text-[#14362B] tabular-nums">
                    {spot.estimatedSpendInr === 0 ? 'Free entry' : formatInr(spot.estimatedSpendInr)}
                  </span>
                </div>
              </div>
            </article>
          ))}
        </div>
      )}
    </div>
  );
}
