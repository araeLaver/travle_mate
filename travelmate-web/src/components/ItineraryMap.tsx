import React, { useEffect, useRef, useState } from 'react';
import { ExternalLink, MapPin, Navigation } from 'lucide-react';
import { ItineraryItem } from '../services/itineraryService';

interface Props {
  items: ItineraryItem[];
  focusItemId?: number | null;
  onMarkerClick?: (item: ItineraryItem) => void;
}

declare global {
  interface Window {
    kakao?: {
      maps?: {
        load: (cb: () => void) => void;
        LatLng: new (lat: number, lng: number) => unknown;
        LatLngBounds: new () => { extend: (pos: unknown) => void };
        Map: new (
          container: HTMLElement,
          options: { center: unknown; level: number }
        ) => {
          setBounds: (bounds: unknown) => void;
          panTo: (pos: unknown) => void;
        };
        Marker: new (options: { map: unknown; position: unknown; title?: string }) => {
          setMap: (map: unknown | null) => void;
        };
        event: {
          addListener: (target: unknown, type: string, handler: () => void) => void;
        };
      };
    };
  }
}

const buildKakaoMapUrl = (item: ItineraryItem) => {
  const name = encodeURIComponent(item.placeName || item.title);
  if (item.latitude != null && item.longitude != null) {
    return `https://map.kakao.com/link/map/${name},${item.latitude},${item.longitude}`;
  }
  return `https://map.kakao.com/link/search/${name}`;
};

const buildKakaoDirectionsUrl = (item: ItineraryItem) => {
  const name = encodeURIComponent(item.placeName || item.title);
  if (item.latitude != null && item.longitude != null) {
    return `https://map.kakao.com/link/to/${name},${item.latitude},${item.longitude}`;
  }
  return `https://map.kakao.com/link/search/${name}`;
};

const buildNaverMapUrl = (item: ItineraryItem) => {
  const query = encodeURIComponent(item.placeName || item.title);
  return `https://map.naver.com/p/search/${query}`;
};

const ItineraryMap: React.FC<Props> = ({ items, focusItemId, onMarkerClick }) => {
  const containerRef = useRef<HTMLDivElement>(null);
  const [sdkReady, setSdkReady] = useState(false);

  const geoItems = items.filter(i => i.latitude != null && i.longitude != null);
  const kakaoKey = process.env.REACT_APP_KAKAO_JS_KEY || process.env.REACT_APP_KAKAO_MAP_KEY;

  // Load Kakao Maps SDK only when key is configured (no foreign OpenStreetMap tiles)
  useEffect(() => {
    if (!kakaoKey || geoItems.length === 0) return;

    if (window.kakao?.maps) {
      window.kakao.maps.load(() => setSdkReady(true));
      return;
    }

    const existing = document.getElementById('kakao-maps-sdk');
    if (existing) return;

    const script = document.createElement('script');
    script.id = 'kakao-maps-sdk';
    script.src = `https://dapi.kakao.com/v2/maps/sdk.js?appkey=${kakaoKey}&autoload=false`;
    script.async = true;
    script.onload = () => {
      window.kakao?.maps?.load(() => setSdkReady(true));
    };
    document.head.appendChild(script);
  }, [kakaoKey, geoItems.length]);

  useEffect(() => {
    if (!sdkReady || !containerRef.current || !window.kakao?.maps || geoItems.length === 0) return;

    const maps = window.kakao.maps;
    const first = geoItems[0];
    const center = new maps.LatLng(first.latitude!, first.longitude!);
    const map = new maps.Map(containerRef.current, { center, level: 6 });

    const bounds = new maps.LatLngBounds();
    geoItems.forEach(item => {
      const pos = new maps.LatLng(item.latitude!, item.longitude!);
      bounds.extend(pos);
      const marker = new maps.Marker({ map, position: pos, title: item.placeName || item.title });
      if (onMarkerClick) {
        maps.event.addListener(marker, 'click', () => onMarkerClick(item));
      }
    });

    if (geoItems.length > 1) {
      map.setBounds(bounds);
    }

    if (focusItemId) {
      const target = geoItems.find(i => i.id === focusItemId);
      if (target) {
        map.panTo(new maps.LatLng(target.latitude!, target.longitude!));
      }
    }
  }, [sdkReady, geoItems, focusItemId, onMarkerClick]);

  if (geoItems.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center rounded-[20px] bg-[#F4F5F7] py-10 text-center text-sm text-[#4E5968]">
        <MapPin className="mb-2 h-5 w-5 text-[#8B95A1]" />
        <p>위치 정보가 있는 일정이 없습니다.</p>
      </div>
    );
  }

  return (
    <div className="space-y-3">
      {sdkReady && (
        <div
          ref={containerRef}
          className="h-72 w-full overflow-hidden rounded-[20px] border border-[#ECEEF2]"
          aria-label="카카오맵 일정 지도"
        />
      )}

      <div className="space-y-2">
        {geoItems.map((item, idx) => {
          const focused = focusItemId === item.id;
          return (
            <div
              key={item.id}
              onClick={() => onMarkerClick?.(item)}
              className={`flex items-center justify-between gap-3 rounded-[16px] border px-4 py-3 transition-colors ${
                focused
                  ? 'border-[#FF5A26] bg-[#FFF1EC]/60'
                  : 'border-[#ECEEF2] bg-white hover:bg-[#F9FAFB]'
              }`}
            >
              <div className="flex min-w-0 items-center gap-3">
                <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-[#FF5A26] text-xs font-bold text-white">
                  {idx + 1}
                </span>
                <div className="min-w-0">
                  <p className="truncate text-sm font-bold text-[#191F28]">
                    {item.placeName || item.title}
                  </p>
                  {item.startTime && (
                    <p className="text-xs text-[#8B95A1]">
                      {item.startTime}
                      {item.endTime ? ` ~ ${item.endTime}` : ''}
                    </p>
                  )}
                </div>
              </div>

              <div className="flex shrink-0 items-center gap-1.5">
                <a
                  href={buildKakaoDirectionsUrl(item)}
                  target="_blank"
                  rel="noopener noreferrer"
                  onClick={e => e.stopPropagation()}
                  className="inline-flex items-center gap-1 rounded-lg bg-[#FEE500] px-2.5 py-1.5 text-xs font-bold text-[#191600] hover:brightness-95"
                >
                  <Navigation className="h-3 w-3" />
                  카카오맵
                </a>
                <a
                  href={buildNaverMapUrl(item)}
                  target="_blank"
                  rel="noopener noreferrer"
                  onClick={e => e.stopPropagation()}
                  className="inline-flex items-center gap-1 rounded-lg bg-[#03C75A] px-2.5 py-1.5 text-xs font-bold text-white hover:brightness-95"
                >
                  <ExternalLink className="h-3 w-3" />
                  네이버
                </a>
                <a
                  href={buildKakaoMapUrl(item)}
                  target="_blank"
                  rel="noopener noreferrer"
                  onClick={e => e.stopPropagation()}
                  className="sr-only"
                >
                  지도 보기
                </a>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
};

export default ItineraryMap;
