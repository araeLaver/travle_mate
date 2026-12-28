import { Request, Response } from 'express';

const KAKAO_COORD2ADDRESS_URL = 'https://dapi.kakao.com/v2/local/geo/coord2address.json';
const UPSTREAM_TIMEOUT_MS = 3000;
const CACHE_TTL_MS = 10 * 60 * 1000;
const CACHE_MAX_ENTRIES = 1000;

// Small in-memory cache keyed by ~11m-rounded coordinates, limiting upstream quota use
// from this unauthenticated endpoint.
const cache = new Map<string, { expiresAt: number; body: unknown }>();

const getKakaoKey = (): string =>
  (process.env.KAKAO_REST_API_KEY || process.env.KAKAO_API_KEY || process.env.KAKAO_CLIENT_ID || '').trim();

const fallbackBody = (lat: number, lng: number, message: string) => ({
  error: true,
  message,
  fallback: `위도 ${lat.toFixed(4)}, 경도 ${lng.toFixed(4)}`,
  documents: [],
});

/**
 * GET /api/location/address?lat=&lng=
 * Proxies Kakao coord2address and returns its raw body ({ meta, documents }) on success,
 * matching the legacy Spring LocationController. On failure returns 200 with
 * { error: true, message, fallback } so the web falls back to its own resolution.
 */
export const getAddressFromCoords = async (req: Request, res: Response) => {
  const lat = Number(req.query.lat);
  const lng = Number(req.query.lng);

  if (req.query.lat === undefined || !Number.isFinite(lat) || lat < -90 || lat > 90) {
    return res.status(400).json({ error: true, message: '위도는 -90에서 90 사이여야 합니다.' });
  }
  if (req.query.lng === undefined || !Number.isFinite(lng) || lng < -180 || lng > 180) {
    return res.status(400).json({ error: true, message: '경도는 -180에서 180 사이여야 합니다.' });
  }

  const apiKey = getKakaoKey();
  if (!apiKey) {
    return res.json(fallbackBody(lat, lng, '주소 변환 서비스가 설정되지 않았습니다.'));
  }

  const cacheKey = `${lat.toFixed(4)},${lng.toFixed(4)}`;
  const cached = cache.get(cacheKey);
  if (cached && cached.expiresAt > Date.now()) {
    return res.json(cached.body);
  }

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), UPSTREAM_TIMEOUT_MS);
  try {
    const url = `${KAKAO_COORD2ADDRESS_URL}?x=${encodeURIComponent(lng)}&y=${encodeURIComponent(lat)}`;
    const upstream = await fetch(url, {
      headers: { Authorization: `KakaoAK ${apiKey}` },
      signal: controller.signal,
    });
    if (!upstream.ok) {
      console.warn(`[location] Kakao coord2address responded ${upstream.status}`);
      return res.json(fallbackBody(lat, lng, '주소 변환에 실패했습니다.'));
    }
    const body = await upstream.json();
    if (cache.size >= CACHE_MAX_ENTRIES) {
      const oldestKey = cache.keys().next().value;
      if (oldestKey !== undefined) cache.delete(oldestKey);
    }
    cache.set(cacheKey, { expiresAt: Date.now() + CACHE_TTL_MS, body });
    return res.json(body);
  } catch (error) {
    console.warn('[location] Kakao coord2address failed:', error instanceof Error ? error.message : error);
    return res.json(fallbackBody(lat, lng, '주소 변환에 실패했습니다.'));
  } finally {
    clearTimeout(timeout);
  }
};
