/**
 * Last-known recommended courses (and their spots) cache.
 *
 * Unlike the TTL-based caches in offlineService, these entries never expire:
 * they are "the last thing we successfully showed", used as a fallback when
 * the network is offline, failing, or too slow. Entries intentionally carry no
 * `expiresAt` so offlineService.clearExpiredCache() keeps them, while the
 * `@travelmate:cache:` prefix means "clear cache" in Settings still wipes them.
 */

import AsyncStorage from '@react-native-async-storage/async-storage';
import type { CollectibleLocation, NearbyLocation } from './nftService';

export const COURSES_CACHE_KEY = '@travelmate:cache:lastCourses';
export const SPOTS_CACHE_KEY = '@travelmate:cache:lastSpots';
export const MAX_CACHED_SPOTS = 100;
export const DEFAULT_SOFT_TIMEOUT_MS = 8000;

export interface Snapshot<T> {
  data: T;
  savedAt: number;
}

type SpotMap = Record<string, Snapshot<CollectibleLocation>>;

// ================== Generic fallback helper ==================

export interface CacheResult<T> {
  data: T;
  /** true when `data` came from the local snapshot instead of the network */
  fromCache: boolean;
  /** when the returned data was saved (null for fresh network data) */
  savedAt: number | null;
}

export interface FetchWithFallbackOptions<T> {
  fetcher: () => Promise<T>;
  readCache: () => Promise<Snapshot<T> | null>;
  writeCache: (data: T) => Promise<void>;
  /** Known connectivity. `false` skips the network entirely. */
  isOnline?: boolean;
  /**
   * Slow-network guard: if the request has not finished after this many ms
   * and a snapshot exists, resolve with the snapshot. The request keeps
   * running and `onFreshData` is called if it eventually succeeds.
   * Set to 0 to disable.
   */
  softTimeoutMs?: number;
  onFreshData?: (data: T) => void;
}

export class OfflineNoCacheError extends Error {
  constructor() {
    super('오프라인 상태이며 저장된 데이터가 없습니다. 인터넷 연결 후 다시 시도해주세요.');
    this.name = 'OfflineNoCacheError';
  }
}

const safeRead = async <T>(read: () => Promise<Snapshot<T> | null>) => {
  try {
    return await read();
  } catch {
    return null;
  }
};

export async function fetchWithCacheFallback<T>(
  options: FetchWithFallbackOptions<T>,
): Promise<CacheResult<T>> {
  const {
    fetcher,
    readCache,
    writeCache,
    isOnline = true,
    softTimeoutMs = DEFAULT_SOFT_TIMEOUT_MS,
    onFreshData,
  } = options;

  const fromSnapshot = (snap: Snapshot<T>): CacheResult<T> => ({
    data: snap.data,
    fromCache: true,
    savedAt: snap.savedAt,
  });

  if (!isOnline) {
    const snap = await safeRead(readCache);
    if (snap) return fromSnapshot(snap);
    throw new OfflineNoCacheError();
  }

  let settled = false;
  const request = fetcher().then(async (data) => {
    try {
      await writeCache(data);
    } catch {
      // Cache write failures must never break the screen.
    }
    return data;
  });

  const networkResult: Promise<CacheResult<T>> = request.then((data) => {
    if (settled) {
      // Soft timeout already resolved with the snapshot; push the fresh data.
      onFreshData?.(data);
    }
    settled = true;
    return { data, fromCache: false, savedAt: null };
  });

  const fallbackOnError = networkResult.catch(async (error) => {
    if (settled) {
      // Snapshot was already shown; nothing more to do.
      return new Promise<CacheResult<T>>(() => undefined);
    }
    settled = true;
    const snap = await safeRead(readCache);
    if (snap) return fromSnapshot(snap);
    throw error;
  });

  if (!softTimeoutMs || softTimeoutMs <= 0) {
    return fallbackOnError;
  }

  let timer: ReturnType<typeof setTimeout> | undefined;
  const slowFallback = new Promise<CacheResult<T>>((resolve) => {
    timer = setTimeout(async () => {
      if (settled) return;
      const snap = await safeRead(readCache);
      if (snap && !settled) {
        settled = true;
        resolve(fromSnapshot(snap));
      }
      // No snapshot: keep waiting for the network (never resolves here).
    }, softTimeoutMs);
  });

  try {
    return await Promise.race([fallbackOnError, slowFallback]);
  } finally {
    if (timer) clearTimeout(timer);
  }
}

// ================== Recommended courses ==================

export async function saveRecommendedCourses(
  items: NearbyLocation[],
  now: number = Date.now(),
): Promise<void> {
  const snapshot: Snapshot<NearbyLocation[]> = { data: items, savedAt: now };
  await AsyncStorage.setItem(COURSES_CACHE_KEY, JSON.stringify(snapshot));
  // Store each spot too so its detail page works offline.
  await saveSpots(
    items.map((i) => i.location),
    now,
  );
}

export async function loadRecommendedCourses(): Promise<Snapshot<NearbyLocation[]> | null> {
  try {
    const raw = await AsyncStorage.getItem(COURSES_CACHE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Snapshot<NearbyLocation[]>;
    if (!parsed || !Array.isArray(parsed.data) || typeof parsed.savedAt !== 'number') {
      return null;
    }
    return parsed;
  } catch {
    return null;
  }
}

// ================== Spots (course stops) ==================

async function readSpotMap(): Promise<SpotMap> {
  try {
    const raw = await AsyncStorage.getItem(SPOTS_CACHE_KEY);
    const parsed = raw ? JSON.parse(raw) : {};
    return parsed && typeof parsed === 'object' ? (parsed as SpotMap) : {};
  } catch {
    return {};
  }
}

export async function saveSpots(
  spots: CollectibleLocation[],
  now: number = Date.now(),
): Promise<void> {
  if (spots.length === 0) return;
  const map = await readSpotMap();
  spots.forEach((spot) => {
    if (spot && spot.id != null) {
      map[String(spot.id)] = { data: spot, savedAt: now };
    }
  });

  const ids = Object.keys(map);
  if (ids.length > MAX_CACHED_SPOTS) {
    ids
      .sort((a, b) => map[a].savedAt - map[b].savedAt)
      .slice(0, ids.length - MAX_CACHED_SPOTS)
      .forEach((id) => delete map[id]);
  }

  await AsyncStorage.setItem(SPOTS_CACHE_KEY, JSON.stringify(map));
}

export async function saveSpot(spot: CollectibleLocation, now: number = Date.now()) {
  await saveSpots([spot], now);
}

export async function loadSpot(id: number): Promise<Snapshot<CollectibleLocation> | null> {
  const map = await readSpotMap();
  return map[String(id)] || null;
}

// ================== Formatting ==================

/** "방금 전" / "5분 전" / "3시간 전" / "2일 전" */
export function formatSavedAgo(savedAt: number, now: number = Date.now()): string {
  const diffMin = Math.max(0, Math.floor((now - savedAt) / 60000));
  if (diffMin < 1) return '방금 전';
  if (diffMin < 60) return `${diffMin}분 전`;
  const diffHour = Math.floor(diffMin / 60);
  if (diffHour < 24) return `${diffHour}시간 전`;
  return `${Math.floor(diffHour / 24)}일 전`;
}
