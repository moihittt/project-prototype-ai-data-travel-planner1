import React, { useEffect, useState } from 'react';
import { Cloud, CloudRain, CloudSnow, Loader2, Sun, Wind, AlertTriangle } from 'lucide-react';
import { api } from '../services/api';
import type { WeatherReport } from '../types/travel';

interface WeatherPanelProps {
  name: string;
  lat: number;
  lng: number;
  departureDate?: string;
  returnDate?: string;
  compact?: boolean;
}

function WeatherIcon({ condition }: { condition: string }) {
  const c = condition.toLowerCase();
  if (c.includes('snow')) return <CloudSnow className="w-4 h-4 text-[#389BB8] dark:text-[#5CC8E0]" />;
  if (c.includes('rain') || c.includes('drizzle') || c.includes('storm')) {
    return <CloudRain className="w-4 h-4 text-[#2B6CB0] dark:text-[#63B3ED]" />;
  }
  if (c.includes('clear')) return <Sun className="w-4 h-4 text-[#C86428] dark:text-[#F6AD55]" />;
  return <Cloud className="w-4 h-4 text-[#5C6560] dark:text-[#93A7B4]" />;
}

export function WeatherPanel({
  name,
  lat,
  lng,
  departureDate,
  returnDate,
  compact = false,
}: WeatherPanelProps) {
  const [report, setReport] = useState<WeatherReport | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;
    setLoading(true);
    api
      .getWeather({ lat, lng, name, start: departureDate, end: returnDate })
      .then((res) => {
        if (active) setReport(res);
      })
      .catch(() => {
        if (active) {
          setReport({
            locationName: name,
            available: false,
            source: 'unavailable',
            message: 'Weather service could not be reached right now.',
            forecast: [],
            travelAdvisory:
              'Never treat unavailable weather as safe trekking or mountain road conditions.',
            updatedAt: new Date().toISOString(),
          });
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [lat, lng, name, departureDate, returnDate]);

  if (loading) {
    return (
      <div className="bg-white border border-[#E5E3DC] rounded-xl p-4 flex items-center gap-2.5 text-xs text-[#5C6560]">
        <Loader2 className="w-4 h-4 animate-spin text-[#14362B]" />
        <span>Fetching live weather context for {name}...</span>
      </div>
    );
  }

  if (!report || !report.available) {
    return (
      <div className="bg-white border border-[#E5E3DC] rounded-xl p-4 space-y-1.5">
        <div className="flex items-center gap-2 text-xs font-semibold text-[#B3391E]">
          <AlertTriangle className="w-4 h-4 shrink-0" />
          <span>Weather forecast unavailable for {name}</span>
        </div>
        <p className="text-xs text-[#5C6560]">
          {report?.message ||
            'Forecast data is currently unavailable for the selected dates. Check official meteorological updates closer to departure.'}
        </p>
      </div>
    );
  }

  return (
    <div className="bg-white border border-[#E5E3DC] rounded-xl p-4 sm:p-5 space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          {report.current && <WeatherIcon condition={report.current.condition} />}
          <div>
            <div className="text-sm font-semibold text-[#1C211E]">
              {report.locationName} weather
            </div>
            <div className="text-xs text-[#5C6560]">
              Source: Open-Meteo live feed · Updated{' '}
              {new Date(report.updatedAt).toLocaleTimeString([], {
                hour: '2-digit',
                minute: '2-digit',
              })}
            </div>
          </div>
        </div>

        {report.current && (
          <div className="flex items-center gap-4 text-xs">
            <span className="font-mono text-xl font-semibold text-[#14362B] tabular-nums">
              {report.current.tempC}°C
            </span>
            <span className="text-[#4A534E]">{report.current.condition}</span>
            <span className="inline-flex items-center gap-1 text-[#5C6560] font-mono tabular-nums">
              <Wind className="w-3.5 h-3.5" />
              {report.current.windKmh} km/h
            </span>
          </div>
        )}
      </div>

      {!compact && report.forecast.length > 0 && (
        <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-7 gap-2">
          {report.forecast.map((day) => (
            <div
              key={day.date}
              className="rounded-lg border border-[#ECEAE3] bg-[#FAF9F6] p-2.5 text-center space-y-1"
            >
              <div className="font-mono text-[10px] text-[#5C6560]">
                {new Date(day.date).toLocaleDateString(undefined, {
                  weekday: 'short',
                  day: 'numeric',
                })}
              </div>
              <div className="flex justify-center">
                <WeatherIcon condition={day.condition} />
              </div>
              <div className="font-mono text-xs font-semibold text-[#1C211E] tabular-nums">
                {day.tempMaxC}° / {day.tempMinC}°
              </div>
              <div className="text-[10px] text-[#5C6560] tabular-nums">
                Rain {day.precipitationProb}%
              </div>
            </div>
          ))}
        </div>
      )}

      <p className="text-[11px] text-[#5C6560] leading-relaxed border-t border-[#ECEAE3] pt-2.5">
        {report.travelAdvisory}
      </p>
    </div>
  );
}
