/* eslint-env jest */
const mockStore: Record<string, string> = {};

jest.mock('@react-native-async-storage/async-storage', () => ({
  __esModule: true,
  default: {
    getItem: jest.fn(async (k: string) => (k in mockStore ? mockStore[k] : null)),
    setItem: jest.fn(async (k: string, v: string) => {
      mockStore[k] = v;
    }),
    removeItem: jest.fn(async (k: string) => {
      delete mockStore[k];
    }),
  },
}));

import {
  COURSES_CACHE_KEY,
  MAX_CACHED_SPOTS,
  OfflineNoCacheError,
  fetchWithCacheFallback,
  formatSavedAgo,
  loadRecommendedCourses,
  loadSpot,
  saveRecommendedCourses,
  saveSpots,
} from '../src/services/courseCache';

const spot = (id: number) => ({
  id,
  name: `spot-${id}`,
  description: 'desc',
  region: '서울',
  country: 'KR',
  category: 'LANDMARK',
  rarity: 'COMMON',
  latitude: 37.5,
  longitude: 127,
  collectRadius: 100,
  pointReward: 10,
  isActive: true,
});
const nearby = (id: number) => ({ location: spot(id), distance: 1.2, isCollected: false });

beforeEach(() => {
  Object.keys(mockStore).forEach((k) => delete mockStore[k]);
  jest.useRealTimers();
});

describe('recommended courses snapshot', () => {
  it('returns null when nothing saved', async () => {
    await expect(loadRecommendedCourses()).resolves.toBeNull();
  });

  it('round-trips courses and also stores each spot for offline detail', async () => {
    await saveRecommendedCourses([nearby(1), nearby(2)], 1000);
    const snap = await loadRecommendedCourses();
    expect(snap).toEqual({ data: [nearby(1), nearby(2)], savedAt: 1000 });
    await expect(loadSpot(2)).resolves.toEqual({ data: spot(2), savedAt: 1000 });
  });

  it('has no expiresAt so the TTL cleaner keeps it', async () => {
    await saveRecommendedCourses([nearby(1)], 1000);
    expect(JSON.parse(mockStore[COURSES_CACHE_KEY]).expiresAt).toBeUndefined();
  });

  it('treats corrupt data as missing', async () => {
    mockStore[COURSES_CACHE_KEY] = '{not json';
    await expect(loadRecommendedCourses()).resolves.toBeNull();
  });

  it('evicts the oldest spots beyond the cap', async () => {
    const spots = Array.from({ length: MAX_CACHED_SPOTS + 5 }, (_, i) => spot(i));
    for (let i = 0; i < spots.length; i++) {
      await saveSpots([spots[i]], i);
    }
    await expect(loadSpot(0)).resolves.toBeNull();
    await expect(loadSpot(4)).resolves.toBeNull();
    await expect(loadSpot(5)).resolves.not.toBeNull();
    await expect(loadSpot(MAX_CACHED_SPOTS + 4)).resolves.not.toBeNull();
  });
});

describe('fetchWithCacheFallback', () => {
  const snapshot = { data: ['cached'], savedAt: 500 };

  it('returns fresh data and writes it to the cache', async () => {
    const writeCache = jest.fn(async () => undefined);
    const result = await fetchWithCacheFallback({
      fetcher: async () => ['fresh'],
      readCache: async () => snapshot,
      writeCache,
    });
    expect(result).toEqual({ data: ['fresh'], fromCache: false, savedAt: null });
    expect(writeCache).toHaveBeenCalledWith(['fresh']);
  });

  it('falls back to the snapshot when the fetch fails', async () => {
    const result = await fetchWithCacheFallback({
      fetcher: async () => {
        throw new Error('500');
      },
      readCache: async () => snapshot,
      writeCache: async () => undefined,
    });
    expect(result).toEqual({ data: ['cached'], fromCache: true, savedAt: 500 });
  });

  it('rethrows the original error when the fetch fails and there is no snapshot', async () => {
    await expect(
      fetchWithCacheFallback({
        fetcher: async () => {
          throw new Error('Network Error');
        },
        readCache: async () => null,
        writeCache: async () => undefined,
      })
    ).rejects.toThrow('Network Error');
  });

  it('skips the network entirely when offline', async () => {
    const fetcher = jest.fn(async () => ['fresh']);
    const result = await fetchWithCacheFallback({
      fetcher,
      readCache: async () => snapshot,
      writeCache: async () => undefined,
      isOnline: false,
    });
    expect(fetcher).not.toHaveBeenCalled();
    expect(result.fromCache).toBe(true);
  });

  it('throws OfflineNoCacheError when offline with no snapshot', async () => {
    await expect(
      fetchWithCacheFallback({
        fetcher: async () => ['fresh'],
        readCache: async () => null,
        writeCache: async () => undefined,
        isOnline: false,
      })
    ).rejects.toBeInstanceOf(OfflineNoCacheError);
  });

  it('still returns fresh data when the cache write fails', async () => {
    const result = await fetchWithCacheFallback({
      fetcher: async () => ['fresh'],
      readCache: async () => null,
      writeCache: async () => {
        throw new Error('disk full');
      },
    });
    expect(result.data).toEqual(['fresh']);
  });

  it('on a slow network shows the snapshot, then delivers fresh data via onFreshData', async () => {
    let resolveFetch: (v: string[]) => void = () => undefined;
    const fetcher = () =>
      new Promise<string[]>((resolve) => {
        resolveFetch = resolve;
      });
    const onFreshData = jest.fn();
    const writeCache = jest.fn(async () => undefined);

    const result = await fetchWithCacheFallback({
      fetcher,
      readCache: async () => snapshot,
      writeCache,
      softTimeoutMs: 20,
      onFreshData,
    });
    expect(result).toEqual({ data: ['cached'], fromCache: true, savedAt: 500 });

    resolveFetch(['late']);
    await new Promise((r) => setTimeout(r, 10));
    expect(onFreshData).toHaveBeenCalledWith(['late']);
    expect(writeCache).toHaveBeenCalledWith(['late']);
  });

  it('on a slow network without a snapshot keeps waiting for the network', async () => {
    const result = await fetchWithCacheFallback({
      fetcher: () => new Promise<string[]>((resolve) => setTimeout(() => resolve(['slow']), 40)),
      readCache: async () => null,
      writeCache: async () => undefined,
      softTimeoutMs: 10,
    });
    expect(result).toEqual({ data: ['slow'], fromCache: false, savedAt: null });
  });
});

describe('formatSavedAgo', () => {
  const now = 10 * 24 * 60 * 60 * 1000;
  it.each([
    [now - 10 * 1000, '방금 전'],
    [now - 5 * 60 * 1000, '5분 전'],
    [now - 3 * 60 * 60 * 1000, '3시간 전'],
    [now - 2 * 24 * 60 * 60 * 1000, '2일 전'],
  ])('formats %p as %p', (savedAt, label) => {
    expect(formatSavedAgo(savedAt, now)).toBe(label);
  });
});
