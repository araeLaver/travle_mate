import type { CollectibleLocationResponse } from '../types';

/**
 * 위치 권한이 없거나(거부/미지원) 데스크톱에서 접속한 사용자를 위한 기본 미리보기 위치.
 * 경기광주 B2G 파일럿 지역인 남한산성 행궁 인근을 중심으로 한다.
 */
export const DEFAULT_PREVIEW_LOCATION = {
  label: '남한산성·경기광주',
  latitude: 37.4786,
  longitude: 127.182,
} as const;

const EARTH_RADIUS_M = 6371000;
const toRad = (deg: number) => (deg * Math.PI) / 180;

/** 두 좌표 사이 거리(m, haversine) */
export function distanceMeters(lat1: number, lng1: number, lat2: number, lng2: number): number {
  const dLat = toRad(lat2 - lat1);
  const dLng = toRad(lng2 - lng1);
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLng / 2) ** 2;
  return 2 * EARTH_RADIUS_M * Math.asin(Math.sqrt(a));
}

type PreviewSpotSeed = Omit<CollectibleLocationResponse, 'distance' | 'isCollected'>;

// 서버 데이터가 없을 때 보여줄 예시 장소 (음수 ID로 실제 장소와 구분, 좌표는 근사치)
const PREVIEW_SPOT_SEEDS: PreviewSpotSeed[] = [
  {
    id: -1,
    name: '남한산성 행궁',
    description: '조선 시대 임시 궁궐. 유네스코 세계유산 남한산성의 중심.',
    latitude: 37.4786,
    longitude: 127.182,
    collectRadius: 100,
    category: 'HISTORIC',
    rarity: 'EPIC',
    city: '경기 광주',
    country: '대한민국',
    pointReward: 150,
    isSeasonalEvent: false,
  },
  {
    id: -2,
    name: '수어장대',
    description: '성곽 서쪽 최고봉에 자리한 지휘소. 성 안팎이 한눈에 보인다.',
    latitude: 37.4766,
    longitude: 127.1786,
    collectRadius: 80,
    category: 'LANDMARK',
    rarity: 'RARE',
    city: '경기 광주',
    country: '대한민국',
    pointReward: 100,
    isSeasonalEvent: false,
  },
  {
    id: -3,
    name: '남한산성 남문(지화문)',
    description: '남한산성 4대문 중 가장 크고 웅장한 정문.',
    latitude: 37.472,
    longitude: 127.1797,
    collectRadius: 80,
    category: 'HISTORIC',
    rarity: 'COMMON',
    city: '경기 광주',
    country: '대한민국',
    pointReward: 50,
    isSeasonalEvent: false,
  },
  {
    id: -4,
    name: '남한산성 북문(전승문)',
    description: '성곽길 산책 코스의 출발점으로 인기 있는 북쪽 문.',
    latitude: 37.4823,
    longitude: 127.183,
    collectRadius: 80,
    category: 'NATURE',
    rarity: 'COMMON',
    city: '경기 광주',
    country: '대한민국',
    pointReward: 50,
    isSeasonalEvent: false,
  },
];

/** 기준 좌표에서 반경(km) 안의 미리보기 예시 장소를 거리순으로 반환한다. */
export function getPreviewSpots(
  latitude: number,
  longitude: number,
  radiusKm: number
): CollectibleLocationResponse[] {
  return PREVIEW_SPOT_SEEDS.map(seed => ({
    ...seed,
    isCollected: false,
    distance: distanceMeters(latitude, longitude, seed.latitude, seed.longitude),
  }))
    .filter(spot => (spot.distance ?? 0) <= radiusKm * 1000)
    .sort((a, b) => (a.distance ?? 0) - (b.distance ?? 0));
}
