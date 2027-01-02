import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ArrowRight, Award, Compass, MapPin, Plus, User, Users } from 'lucide-react';
import SiteHeader from '../components/SiteHeader';
import { Button, buttonVariants } from '../components/ui/button';
import { Card } from '../components/ui/card';
import { cn } from '../lib/utils';

const CORE_FEATURES = [
  {
    to: '/quests',
    label: '주말 코스',
    desc: '조건만 고르면 바로 코스 완성',
    icon: Compass,
    tint: 'bg-[#FFF1EC] text-[#FF5A26]',
  },
  {
    to: '/nft/map',
    label: '주변 지도',
    desc: '카카오·네이버 길찾기 & GPS 인증',
    icon: MapPin,
    tint: 'bg-[#ECFDF5] text-[#059669]',
  },
  {
    to: '/nft/collection',
    label: '배지 도감',
    desc: '직접 다녀온 장소 기록 보기',
    icon: Award,
    tint: 'bg-[#EFF6FF] text-[#3182F6]',
  },
  {
    to: '/groups',
    label: '동행 모집',
    desc: '일정 맞는 사람과 가볍게 함께',
    icon: Users,
    tint: 'bg-[#FEF3C7] text-[#D97706]',
  },
];

const Dashboard: React.FC = () => {
  const navigate = useNavigate();
  const [userName] = useState(() => localStorage.getItem('userName') || '여행러');

  return (
    <div className="light-surface min-h-screen bg-[#F4F5F7] text-[#191F28]">
      <SiteHeader maxWidthClass="max-w-4xl" />

      <main className="mx-auto max-w-4xl space-y-6 px-5 py-8 sm:px-8 sm:py-12">
        {/* Clean Greeting Row */}
        <header className="flex items-center justify-between gap-4">
          <div>
            <p className="text-xs font-semibold text-[#8B95A1]">환영해요</p>
            <h1 className="mt-1 text-2xl font-extrabold tracking-[-0.03em] text-[#191F28] sm:text-3xl">
              {userName}님, 이번 주말 어디 갈까요?
            </h1>
          </div>
          <Button
            variant="outline"
            size="sm"
            onClick={() => navigate('/profile')}
            className="shrink-0 gap-1.5"
          >
            <User className="h-4 w-4" />내 프로필
          </Button>
        </header>

        {/* Primary Immediately-Usable Action Card */}
        <Card className="flex flex-col justify-between gap-5 p-6 sm:flex-row sm:items-center">
          <div>
            <span className="inline-flex items-center gap-1.5 rounded-full bg-[#FFF1EC] px-3 py-1 text-xs font-bold text-[#D94111]">
              지금 바로 사용 가능
            </span>
            <h2 className="mt-3 text-xl font-extrabold tracking-[-0.02em] text-[#191F28]">
              누구랑 몇 시간 놀지만 고르세요
            </h2>
            <p className="mt-1 text-sm text-[#4E5968]">
              실제 장소 3곳 동선과 카카오맵·네이버지도 길찾기를 바로 드려요.
            </p>
          </div>
          <Link
            to="/quests"
            className={cn(buttonVariants({ variant: 'default', size: 'lg' }), 'shrink-0')}
          >
            주말 코스 받기
            <ArrowRight className="h-4 w-4" />
          </Link>
        </Card>

        {/* 4 Immediately Working Core Features */}
        <section
          aria-label="바로 사용할 수 있는 기능"
          className="grid grid-cols-1 gap-3.5 sm:grid-cols-2"
        >
          {CORE_FEATURES.map(item => {
            const Icon = item.icon;
            return (
              <Link key={item.to} to={item.to} className="group">
                <Card className="flex items-center gap-4 p-5 group-hover:-translate-y-0.5 group-hover:shadow-[0_8px_24px_rgba(25,31,40,0.08)]">
                  <span
                    className={cn(
                      'flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl transition-transform group-active:scale-95',
                      item.tint
                    )}
                  >
                    <Icon className="h-5 w-5" />
                  </span>
                  <div className="min-w-0 flex-1">
                    <h3 className="text-[15px] font-bold text-[#191F28]">{item.label}</h3>
                    <p className="mt-0.5 text-xs text-[#4E5968]">{item.desc}</p>
                  </div>
                  <ArrowRight className="h-4 w-4 shrink-0 text-[#B0B8C1] transition-transform group-hover:translate-x-0.5 group-hover:text-[#191F28]" />
                </Card>
              </Link>
            );
          })}
        </section>

        {/* Quick Create Recruitment Strip */}
        <Card className="flex flex-wrap items-center justify-between gap-4 p-5">
          <div>
            <p className="text-sm font-bold text-[#191F28]">
              같이 밥 먹거나 산책할 동행이 필요할 때
            </p>
            <p className="mt-0.5 text-xs text-[#8B95A1]">모집글을 올리고 링크로 바로 초대하세요</p>
          </div>
          <Button
            variant="secondary"
            size="sm"
            onClick={() => navigate('/groups/create')}
            className="gap-1.5"
          >
            <Plus className="h-4 w-4" />
            동행 모집글 쓰기
          </Button>
        </Card>
      </main>
    </div>
  );
};

export default Dashboard;
