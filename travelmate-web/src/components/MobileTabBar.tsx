import React, { useEffect } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { PRIMARY_NAV, isNavActive } from '../config/navigation';
import { cn } from '../lib/utils';

/** 하단 탭이 콘텐츠를 가리지 않도록 body 에 붙이는 클래스 (index.css 참고) */
export const MOBILE_TAB_BAR_BODY_CLASS = 'has-mobile-tab-bar';

/** 입력창이 하단에 고정되는 화면 등에서는 탭바를 숨긴다. */
const HIDDEN_PATH_PATTERNS: RegExp[] = [
  /^\/chat\/[^/]+/,
  /^\/login/,
  /^\/register/,
  /^\/auth\//,
  /^\/payment/,
];

/**
 * 모바일 웹(md 미만) 하단 탭 바: 홈 / 코스 / 지도 / 도감 / 동행
 */
const MobileTabBar: React.FC = () => {
  const { pathname } = useLocation();
  const hidden = HIDDEN_PATH_PATTERNS.some(pattern => pattern.test(pathname));

  useEffect(() => {
    if (hidden) return undefined;
    document.body.classList.add(MOBILE_TAB_BAR_BODY_CLASS);
    return () => {
      document.body.classList.remove(MOBILE_TAB_BAR_BODY_CLASS);
    };
  }, [hidden]);

  if (hidden) return null;

  return (
    <nav
      aria-label="하단 탭 메뉴"
      data-testid="mobile-tab-bar"
      className="fixed inset-x-0 bottom-0 z-40 border-t border-zinc-200 bg-white/95 pb-[env(safe-area-inset-bottom)] backdrop-blur-md dark:border-zinc-800 dark:bg-zinc-950/95 md:hidden"
    >
      <ul className="mx-auto grid h-16 max-w-lg grid-cols-5">
        {PRIMARY_NAV.map(({ to, shortLabel, icon: Icon }) => {
          const active = isNavActive(pathname, to);
          return (
            <li key={to} className="flex">
              <Link
                to={to}
                aria-current={active ? 'page' : undefined}
                className={cn(
                  'flex min-h-[44px] flex-1 flex-col items-center justify-center gap-1 text-[11px] font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-zinc-900 dark:focus-visible:ring-zinc-100',
                  active
                    ? 'font-semibold text-zinc-950 dark:text-white'
                    : 'text-zinc-600 hover:text-zinc-950 dark:text-zinc-400 dark:hover:text-white'
                )}
              >
                <Icon className="h-5 w-5" strokeWidth={active ? 2.4 : 1.8} aria-hidden="true" />
                <span>{shortLabel}</span>
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
};

export default MobileTabBar;
