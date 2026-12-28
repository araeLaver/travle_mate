import { BookOpen, House, Map as MapIcon, Route, Users, type LucideIcon } from 'lucide-react';

export interface PrimaryNavItem {
  to: string;
  /** 헤더(데스크톱)에서 쓰는 라벨 */
  label: string;
  /** 모바일 하단 탭에서 쓰는 짧은 라벨 */
  shortLabel: string;
  icon: LucideIcon;
}

/** 코스(여행 일정) 진입 경로 — 전용 코스 페이지가 생기면 여기만 바꾸면 된다. */
export const COURSE_ROUTE = '/itineraries';

/** 하단 탭 + 헤더 공통 주요 메뉴 (모두 기존 라우트) */
export const PRIMARY_NAV: PrimaryNavItem[] = [
  { to: '/', label: '홈', shortLabel: '홈', icon: House },
  { to: COURSE_ROUTE, label: '여행 코스', shortLabel: '코스', icon: Route },
  { to: '/nft/map', label: '플레이 지도', shortLabel: '지도', icon: MapIcon },
  { to: '/nft/collection', label: '배지 도감', shortLabel: '도감', icon: BookOpen },
  { to: '/groups', label: '동행 모집', shortLabel: '동행', icon: Users },
];

export const isNavActive = (pathname: string, to: string): boolean =>
  to === '/' ? pathname === '/' : pathname === to || pathname.startsWith(`${to}/`);
