import { INITIAL_SAMPLE_EXPENSES, INITIAL_SAMPLE_TRIPS } from '../data/seedData';
import type { ExpenseEntry, FavouriteItem, GeneratedItinerary, SavedTrip } from '../types/travel';

const STORAGE_KEYS = {
  savedTrips: 'aidtp_saved_trips_v2',
  expenses: 'aidtp_expenses_v2',
  itineraries: 'aidtp_itineraries_v2',
  favourites: 'aidtp_favourites_v1',
};

export function isFirebaseConfigured(): boolean {
  const apiKey = import.meta.env.VITE_FIREBASE_API_KEY;
  const projectId = import.meta.env.VITE_FIREBASE_PROJECT_ID;
  return Boolean(apiKey && projectId);
}

export function isMapsConfigured(): boolean {
  return Boolean(import.meta.env.VITE_GOOGLE_MAPS_API_KEY);
}

function readJson<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return fallback;
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

function writeJson<T>(key: string, value: T): void {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // Ignore storage quota errors gracefully
  }
}

export const localStore = {
  loadTrips(): SavedTrip[] {
    return readJson<SavedTrip[]>(STORAGE_KEYS.savedTrips, INITIAL_SAMPLE_TRIPS);
  },
  saveTrips(trips: SavedTrip[]): void {
    writeJson(STORAGE_KEYS.savedTrips, trips);
  },
  loadExpenses(): ExpenseEntry[] {
    return readJson<ExpenseEntry[]>(STORAGE_KEYS.expenses, INITIAL_SAMPLE_EXPENSES);
  },
  saveExpenses(expenses: ExpenseEntry[]): void {
    writeJson(STORAGE_KEYS.expenses, expenses);
  },
  loadItineraries(): Record<string, GeneratedItinerary> {
    return readJson<Record<string, GeneratedItinerary>>(STORAGE_KEYS.itineraries, {});
  },
  saveItineraries(itineraries: Record<string, GeneratedItinerary>): void {
    writeJson(STORAGE_KEYS.itineraries, itineraries);
  },
  loadFavourites(): FavouriteItem[] {
    return readJson<FavouriteItem[]>(STORAGE_KEYS.favourites, []);
  },
  saveFavourites(items: FavouriteItem[]): void {
    writeJson(STORAGE_KEYS.favourites, items);
  },
};

export function isSafeExternalUrl(url?: string): boolean {
  if (!url) return false;
  try {
    const parsed = new URL(url);
    return parsed.protocol === 'https:' || parsed.protocol === 'http:';
  } catch {
    return false;
  }
}
