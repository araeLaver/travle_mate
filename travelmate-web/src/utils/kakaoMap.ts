/**
 * Kakao Map 공개 링크 빌더.
 * 로그인/SDK 키 없이 동작하는 웹 링크라서 비로그인(게스트) 흐름에서도 그대로 사용할 수 있다.
 * @see https://apis.map.kakao.com/web/guide/#bigmapurl
 */

const KAKAO_MAP_LINK_BASE = 'https://map.kakao.com/link';

const sanitizeName = (name: string): string => {
  // 링크 포맷이 `이름,위도,경도`라서 이름 안의 쉼표는 구분자와 충돌한다.
  const trimmed = name.replace(/,/g, ' ').trim();
  return encodeURIComponent(trimmed || '목적지');
};

const formatCoord = (value: number): string => Number(value.toFixed(6)).toString();

/** 현재 위치 → 목적지 길찾기 링크 */
export function buildKakaoDirectionsUrl(name: string, latitude: number, longitude: number): string {
  return `${KAKAO_MAP_LINK_BASE}/to/${sanitizeName(name)},${formatCoord(latitude)},${formatCoord(
    longitude
  )}`;
}

/** 지도에서 장소 위치 보기 링크 */
export function buildKakaoPlaceUrl(name: string, latitude: number, longitude: number): string {
  return `${KAKAO_MAP_LINK_BASE}/map/${sanitizeName(name)},${formatCoord(latitude)},${formatCoord(
    longitude
  )}`;
}
