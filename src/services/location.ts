import AsyncStorage from '@react-native-async-storage/async-storage';
import * as Location from 'expo-location';
import { api, ApiError } from './http';
import { cachedJson } from './cache';
import { SessionUser } from './session';

export interface City {
  id: string;
  name: string;
  storeCount?: number;
  /** The shopper's own town, e.g. "Markham, ON", when it was detected. `id` and `name` stay the city their flyers come from. */
  placeName?: string;
}

/** What to call the shopper's location: their town when we know it, otherwise the city they picked. */
export const locationName = (city: City | null | undefined): string | undefined => city?.placeName ?? city?.name;

/** Shown when the API is unreachable and nothing is cached, so the screen is never empty. */
export const FALLBACK_CITIES: City[] = [
  { id: 'markham-on', name: 'Markham, ON' },
  { id: 'brantford-on', name: 'Brantford, ON' },
];

// A preference, not an API response, so it lives outside the clearable `swippe:v1:` cache.
const CITY_KEY = 'swippe:pref:city';

export async function fetchCities(): Promise<City[]> {
  try {
    const data = await cachedJson<{ cities: City[] }>('cities', '/api/v1/locations/cities', {
      ttlMs: 60 * 60 * 1000,
    });
    return data.cities.length > 0 ? data.cities : FALLBACK_CITIES;
  } catch {
    return FALLBACK_CITIES;
  }
}

export async function loadSavedCity(): Promise<City | null> {
  try {
    const raw = await AsyncStorage.getItem(CITY_KEY);
    const city = raw ? (JSON.parse(raw) as City) : null;
    return city?.id && city.name ? city : null;
  } catch {
    return null;
  }
}

export async function saveCity(city: City): Promise<void> {
  try {
    await AsyncStorage.setItem(CITY_KEY, JSON.stringify({ id: city.id, name: city.name, placeName: city.placeName }));
  } catch {
    // The choice still applies for this session.
  }
}

/** For a returning user on a new device: bring their saved city down from the account. */
export async function restoreCityForUser(user: SessionUser): Promise<City | null> {
  const local = await loadSavedCity();
  if (local) return local;
  if (!user.preferredCityId) return null;
  const city = (await fetchCities()).find((c) => c.id === user.preferredCityId) ?? null;
  if (city) await saveCity(city);
  return city;
}

export type DetectResult =
  | { status: 'ok'; city: City }
  | { status: 'denied'; canAskAgain: boolean }
  | { status: 'outside'; message: string }
  | { status: 'unavailable'; message: string };

export async function getPermission(): Promise<{ granted: boolean; canAskAgain: boolean }> {
  const p = await Location.getForegroundPermissionsAsync();
  return { granted: p.granted, canAskAgain: p.canAskAgain };
}

const POSITION_TIMEOUT_MS = 10_000;
const LAST_KNOWN_MAX_AGE_MS = 10 * 60 * 1000;

export interface Point {
  latitude: number;
  longitude: number;
}

export type PointResult =
  | { status: 'ok'; point: Point }
  | { status: 'denied'; canAskAgain: boolean }
  | { status: 'unavailable' };

/** A fresh position, or a recent one if that takes too long: a weak signal must not hang the screen. */
async function readPosition(): Promise<Location.LocationObject | null> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  const tooSlow = new Promise<null>((resolve) => {
    timer = setTimeout(() => resolve(null), POSITION_TIMEOUT_MS);
  });
  const fresh = await Promise.race([
    // Balanced accuracy is plenty for nearby stores and avoids a precise fix.
    Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.Balanced }).catch(() => null),
    tooSlow,
  ]);
  clearTimeout(timer);
  return fresh ?? Location.getLastKnownPositionAsync({ maxAge: LAST_KNOWN_MAX_AGE_MS }).catch(() => null);
}

/** Where the device is. The point is for immediate use: never store or log it. */
export async function getDevicePoint(options: { ask: boolean }): Promise<PointResult> {
  let permission = await Location.getForegroundPermissionsAsync();
  if (!permission.granted && options.ask && permission.canAskAgain) {
    permission = await Location.requestForegroundPermissionsAsync();
  }
  if (!permission.granted) return { status: 'denied', canAskAgain: permission.canAskAgain };
  const position = await readPosition();
  if (!position) return { status: 'unavailable' };
  const { latitude, longitude } = position.coords;
  return { status: 'ok', point: { latitude, longitude } };
}

/**
 * Finds the shopper's town, and the served city its flyers come from, from the device location.
 * The coordinates go straight to the API's resolve endpoint and are not kept: only the names are.
 */
export async function detectCity(options: { ask: boolean }): Promise<DetectResult> {
  const result = await getDevicePoint(options);
  if (result.status === 'ok') return resolve(result.point);
  if (result.status === 'denied') return result;
  return { status: 'unavailable', message: "We couldn't get your location. Pick a city or enter a postal code." };
}

export async function resolvePostalCode(postalCode: string): Promise<DetectResult> {
  return resolve({ postalCode });
}

async function resolve(body: Point | { postalCode: string }): Promise<DetectResult> {
  try {
    // `place` is null when the town can't be named, and missing on an API older than this app.
    const { city, place } = await api<{ city: City; place?: { name: string } | null }>('/api/v1/locations/resolve', {
      method: 'POST',
      body,
      auth: false,
    });
    return { status: 'ok', city: { ...city, placeName: place?.name } };
  } catch (err) {
    if (err instanceof ApiError) {
      if (err.code === 'OUTSIDE_SERVICE_AREA') return { status: 'outside', message: err.message };
      return { status: 'unavailable', message: err.message };
    }
    return { status: 'unavailable', message: 'Something went wrong. Please try again.' };
  }
}
