import { useCallback, useMemo, useState } from 'react';
import { useGeolocation } from './useGeolocation';
import { DEFAULT_PREVIEW_LOCATION } from '../utils/previewLocation';

export type MapLocationMode = 'locating' | 'live' | 'error' | 'preview';

const detectDesktop = (): boolean => {
  if (typeof navigator === 'undefined') return false;
  const ua = navigator.userAgent || '';
  const isMobileUa = /Android|iPhone|iPad|iPod|Mobile|Windows Phone/i.test(ua);
  const hasTouch = typeof navigator.maxTouchPoints === 'number' && navigator.maxTouchPoints > 1;
  return !isMobileUa && !hasTouch;
};

/**
 * 지도 중심 좌표 훅.
 *
 * 실제 GPS(`useGeolocation`)를 우선 사용하되, 권한 거부/미지원/데스크톱 환경에서는
 * 사용자가 `enablePreview()`로 남한산성·경기광주 기본 위치 미리보기 모드로 전환할 수 있다.
 * 미리보기 모드에서는 위치 인증(수집) 액션을 비활성화해야 한다(`canVerify === false`).
 */
export function useMapLocation() {
  const geo = useGeolocation();
  const [isPreview, setIsPreview] = useState(false);
  const isDesktop = useMemo(detectDesktop, []);

  const enablePreview = useCallback(() => setIsPreview(true), []);

  const { refresh } = geo;
  const exitPreview = useCallback(() => {
    setIsPreview(false);
    refresh();
  }, [refresh]);

  const mode: MapLocationMode = isPreview
    ? 'preview'
    : geo.loading
      ? 'locating'
      : geo.error
        ? 'error'
        : 'live';

  return {
    mode,
    isPreview,
    /** 실제 GPS 좌표로 현장 인증이 가능한 상태인지 */
    canVerify: mode === 'live',
    latitude: isPreview ? DEFAULT_PREVIEW_LOCATION.latitude : geo.latitude,
    longitude: isPreview ? DEFAULT_PREVIEW_LOCATION.longitude : geo.longitude,
    accuracy: isPreview ? null : geo.accuracy,
    geoError: geo.error,
    isDesktop,
    previewLabel: DEFAULT_PREVIEW_LOCATION.label,
    enablePreview,
    exitPreview,
    refresh,
  };
}
