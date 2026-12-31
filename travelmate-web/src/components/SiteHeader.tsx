import React from 'react';
import { Link, useLocation } from 'react-router-dom';
import Logo from './Logo';
import ThemeToggle from './ThemeToggle';
import { buttonVariants } from './ui/button';
import { cn } from '../lib/utils';

interface SiteHeaderProps {
  maxWidthClass?: string;
}

const NAV_ITEMS = [
  { to: '/quests', label: '코스' },
  { to: '/nft/map', label: '지도' },
  { to: '/groups', label: '동행' },
];

const SiteHeader: React.FC<SiteHeaderProps> = ({ maxWidthClass = 'max-w-4xl' }) => {
  const { pathname } = useLocation();

  return (
    <header className="sticky top-0 z-30 border-b border-[#ECEEF2] bg-white/95 backdrop-blur-md">
      <nav
        aria-label="주요 메뉴"
        className={cn('mx-auto flex h-16 items-center justify-between px-5 sm:px-8', maxWidthClass)}
      >
        <Link
          to="/"
          className="flex items-center gap-2 text-[17px] font-extrabold tracking-[-0.03em] text-[#191F28]"
        >
          <Logo size="sm" />
          <span>두리메이트</span>
        </Link>

        <div className="flex items-center gap-2 sm:gap-4 text-sm">
          <div className="flex items-center gap-1">
            {NAV_ITEMS.map(item => {
              const active = pathname === item.to || pathname.startsWith(`${item.to}/`);
              return (
                <Link
                  key={item.to}
                  to={item.to}
                  className={cn(
                    'rounded-xl px-3 py-1.5 text-[14px] transition-colors',
                    active
                      ? 'bg-[#FFF1EC] font-bold text-[#D94111]'
                      : 'font-medium text-[#4E5968] hover:bg-[#F2F4F6] hover:text-[#191F28]'
                  )}
                >
                  {item.label}
                </Link>
              );
            })}
          </div>

          <ThemeToggle />

          <Link
            to="/quests"
            className={cn(
              buttonVariants({ variant: 'default', size: 'sm' }),
              'hidden sm:inline-flex'
            )}
          >
            코스 받기
          </Link>
        </div>
      </nav>
    </header>
  );
};

export default SiteHeader;
