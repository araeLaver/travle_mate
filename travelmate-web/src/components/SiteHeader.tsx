import React from 'react';
import { Link, useLocation } from 'react-router-dom';
import Logo from './Logo';
import ThemeToggle from './ThemeToggle';
import MobileTabBar from './MobileTabBar';
import { buttonVariants } from './ui/button';
import { PRIMARY_NAV, isNavActive } from '../config/navigation';
import { authService } from '../services/authService';
import { cn } from '../lib/utils';

interface SiteHeaderProps {
  maxWidthClass?: string;
  /** 오른쪽 영역을 직접 지정 (기본: 로그인 상태에 따라 로그인/시작하기 또는 내 대시보드) */
  actions?: React.ReactNode;
  /** 모바일 하단 탭 바 렌더 여부 (기본 true) */
  showTabBar?: boolean;
}

const isLoggedIn = (): boolean => {
  try {
    return Boolean(authService.isAuthenticated?.());
  } catch {
    return false;
  }
};

const DefaultActions: React.FC = () =>
  isLoggedIn() ? (
    <Link to="/dashboard" className={buttonVariants({ variant: 'default', size: 'sm' })}>
      내 대시보드
    </Link>
  ) : (
    <>
      <Link
        to="/login"
        className={cn(buttonVariants({ variant: 'ghost', size: 'sm' }), 'hidden sm:inline-flex')}
      >
        로그인
      </Link>
      <Link to="/register" className={buttonVariants({ variant: 'default', size: 'sm' })}>
        무료 시작
      </Link>
    </>
  );

const SiteHeader: React.FC<SiteHeaderProps> = ({
  maxWidthClass = 'max-w-5xl',
  actions,
  showTabBar = true,
}) => {
  const { pathname } = useLocation();

  return (
    <>
      <header className="sticky top-0 z-30 border-b border-zinc-200/80 bg-white/90 backdrop-blur-md dark:border-zinc-800 dark:bg-zinc-950/90">
        <nav
          aria-label="주요 메뉴"
          className={cn(
            'mx-auto flex h-16 items-center justify-between gap-3 px-5 sm:px-8',
            maxWidthClass
          )}
        >
          <Link
            to="/"
            className="flex items-center gap-2 rounded-lg text-lg font-bold tracking-tight text-zinc-950 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-zinc-900 dark:text-white"
          >
            <Logo size="sm" />
            <span>Fryndo</span>
          </Link>

          <div className="flex items-center gap-2 text-sm sm:gap-4">
            <div className="hidden items-center gap-5 md:flex">
              {PRIMARY_NAV.filter(item => item.to !== '/').map(item => {
                const active = isNavActive(pathname, item.to);
                return (
                  <Link
                    key={item.to}
                    to={item.to}
                    aria-current={active ? 'page' : undefined}
                    className={cn(
                      'transition-colors',
                      active
                        ? 'font-semibold text-zinc-950 dark:text-white'
                        : 'font-medium text-zinc-600 hover:text-zinc-950 dark:text-zinc-400 dark:hover:text-white'
                    )}
                  >
                    {item.label}
                  </Link>
                );
              })}
            </div>

            <ThemeToggle />
            {actions ?? <DefaultActions />}
          </div>
        </nav>
      </header>
      {showTabBar && <MobileTabBar />}
    </>
  );
};

export default SiteHeader;
