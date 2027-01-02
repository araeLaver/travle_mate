import React from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, Award, Compass, Navigation } from 'lucide-react';
import Logo from '../components/Logo';
import { buttonVariants } from '../components/ui/button';
import { Card } from '../components/ui/card';
import { trackEvent } from '../utils/analytics';
import { cn } from '../lib/utils';

const CORE_VALUES = [
  {
    icon: Compass,
    title: '주말 코스 30초 추천',
    tint: 'bg-[#FFF1EC] text-[#FF5A26]',
  },
  {
    icon: Navigation,
    title: '카카오·네이버 지도 바로 출발',
    tint: 'bg-[#FEF3C7] text-[#B45309]',
  },
  {
    icon: Award,
    title: '직접 방문 GPS 배지 기록',
    tint: 'bg-[#ECFDF5] text-[#059669]',
  },
];

const Home: React.FC = () => {
  return (
    <div className="light-surface flex min-h-screen flex-col bg-[#F4F5F7] text-[#191F28]">
      {/* Minimal Header — zero distraction before signup */}
      <header className="mx-auto flex h-16 w-full max-w-xl items-center justify-between px-6">
        <Link
          to="/"
          className="flex items-center gap-2 text-[17px] font-extrabold tracking-[-0.03em] text-[#191F28]"
        >
          <Logo size="sm" />
          <span>두리메이트</span>
        </Link>
        <Link
          to="/login"
          className="rounded-xl px-3 py-1.5 text-sm font-semibold text-[#4E5968] hover:bg-white hover:text-[#191F28]"
        >
          로그인
        </Link>
      </header>

      {/* Single Focused Value-Prop + Instant Start */}
      <main
        id="main-content"
        className="mx-auto flex w-full max-w-xl flex-1 flex-col justify-center px-6 py-10"
      >
        <div className="text-center">
          <h1 className="text-[30px] font-extrabold leading-[1.28] tracking-[-0.03em] text-[#191F28] sm:text-[38px]">
            이번 주말 어디 갈지,
            <br />
            30초 만에 정해요.
          </h1>
          <p className="mt-3 text-[15px] text-[#4E5968]">
            고민은 줄이고, 바로 나가서 노는 주말 코스 앱
          </p>
        </div>

        {/* 3 Core Reasons — Icon + Short Line Only */}
        <Card className="mt-8 divide-y divide-[#F2F4F6] px-5 py-1">
          {CORE_VALUES.map(item => {
            const Icon = item.icon;
            return (
              <div key={item.title} className="flex items-center gap-3.5 py-4">
                <span
                  className={cn(
                    'flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl',
                    item.tint
                  )}
                >
                  <Icon className="h-5 w-5" />
                </span>
                <span className="text-[15px] font-bold text-[#191F28]">{item.title}</span>
              </div>
            );
          })}
        </Card>

        {/* Primary Action: Sign up & Start Immediately */}
        <div className="mt-6 space-y-3">
          <Link
            to="/register"
            onClick={() => trackEvent('signup_cta_clicked', { placement: 'home_hero' })}
            className={cn(
              buttonVariants({ variant: 'default', size: 'lg' }),
              'h-14 w-full text-base'
            )}
          >
            무료로 시작하기
            <ArrowRight className="h-4 w-4" />
          </Link>

          <div className="flex items-center justify-center gap-4 pt-1 text-xs font-semibold text-[#8B95A1]">
            <Link to="/login" className="text-[#4E5968] hover:text-[#191F28]">
              이미 계정이 있어요
            </Link>
            <span>·</span>
            <a
              href="https://play.google.com/store/apps/details?id=com.doorimate.app"
              target="_blank"
              rel="noopener noreferrer"
              onClick={() => trackEvent('app_download_clicked', { platform: 'android' })}
              className="hover:text-[#191F28]"
            >
              Google Play
            </a>
            <span>·</span>
            <a
              href="https://apps.apple.com/kr/app/id6845551739"
              target="_blank"
              rel="noopener noreferrer"
              onClick={() => trackEvent('app_download_clicked', { platform: 'ios' })}
              className="hover:text-[#191F28]"
            >
              App Store
            </a>
          </div>
        </div>
      </main>

      <footer className="mx-auto flex w-full max-w-xl items-center justify-between px-6 py-6 text-xs text-[#8B95A1]">
        <span>© 2026 두리메이트</span>
        <div className="flex gap-4">
          <Link to="/privacy" className="hover:text-[#191F28]">
            개인정보처리방침
          </Link>
          <Link to="/terms" className="hover:text-[#191F28]">
            이용약관
          </Link>
        </div>
      </footer>
    </div>
  );
};

export default Home;
