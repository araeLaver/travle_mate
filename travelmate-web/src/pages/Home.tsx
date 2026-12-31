import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowRight,
  Award,
  Compass,
  MapPin,
  Navigation,
  Search,
  Smartphone,
  Users,
} from 'lucide-react';
import Logo from '../components/Logo';
import ThemeToggle from '../components/ThemeToggle';
import { Badge } from '../components/ui/badge';
import { buttonVariants } from '../components/ui/button';
import { Card } from '../components/ui/card';
import { groupService, TravelGroup } from '../services/groupService';
import { trackEvent } from '../utils/analytics';
import { authLink } from '../services/authDestination';
import { cn } from '../lib/utils';

const dateLabel = (date: Date) =>
  Number.isNaN(date.getTime())
    ? '일정 확인 필요'
    : date.toLocaleDateString('ko-KR', { month: 'long', day: 'numeric' });

const SAMPLE_STOPS = [
  {
    order: 1,
    name: '남한산성 수어장대',
    tag: '전망 · 60분',
    badge: '전설 배지',
    reward: '+1,000P',
  },
  {
    order: 2,
    name: '남한산성 행궁',
    tag: '도보 10분 · 50분',
    badge: '에픽 배지',
    reward: '+500P',
  },
  {
    order: 3,
    name: '남한산성 로터리 카페거리',
    tag: '도보 8분 · 40분',
    badge: '일반 배지',
    reward: '+150P',
  },
];

const HOW_IT_WORKS = [
  {
    step: '1',
    icon: Compass,
    title: '누구랑 · 몇 시간만 고르세요',
    desc: '혼자·연인·아이와 이동수단만 누르면 바로 떠날 수 있는 주말 코스 3개를 짜드려요.',
  },
  {
    step: '2',
    icon: Navigation,
    title: '카카오맵으로 바로 출발해요',
    desc: '장소마다 길찾기 버튼이 붙어 있어 검색 없이 순서대로 이동하기만 하면 됩니다.',
  },
  {
    step: '3',
    icon: Award,
    title: '도착해서 GPS 도장 찍고 기록해요',
    desc: '실제 현장에 도착해 인증하면 배지가 쌓이고, 다녀온 사람만 남기는 진짜 후기를 볼 수 있어요.',
  },
];

const Home: React.FC = () => {
  const [groups, setGroups] = useState<TravelGroup[]>([]);
  const [query, setQuery] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<'login' | 'fetch' | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      setGroups(await groupService.getAllGroups());
    } catch (failure) {
      const status =
        typeof failure === 'object' && failure !== null && 'status' in failure
          ? Number(failure.status)
          : 0;
      setError(status === 401 || status === 403 ? 'login' : 'fetch');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const recruitments = useMemo(() => {
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const keyword = query.trim().toLocaleLowerCase();
    return groups
      .filter(group => group.status === 'recruiting' && group.endDate >= today)
      .filter(
        group =>
          !keyword ||
          `${group.destination} ${group.name} ${group.description}`
            .toLocaleLowerCase()
            .includes(keyword)
      )
      .sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime())
      .slice(0, 6);
  }, [groups, query]);

  return (
    <div className="light-surface min-h-screen bg-[#F4F5F7] text-[#191F28]">
      {/* Top Navigation */}
      <header className="sticky top-0 z-30 border-b border-[#ECEEF2] bg-white/95 backdrop-blur-md">
        <nav
          aria-label="주요 메뉴"
          className="mx-auto flex h-16 max-w-5xl items-center justify-between px-5 sm:px-8"
        >
          <Link
            to="/"
            className="flex items-center gap-2 text-[17px] font-extrabold tracking-[-0.03em] text-[#191F28]"
          >
            <Logo size="sm" />
            <span>두리메이트</span>
          </Link>
          <div className="flex items-center gap-2 sm:gap-4 text-sm">
            <ThemeToggle />
            <Link
              to="/quests"
              className="rounded-xl px-2.5 py-1.5 font-semibold text-[#4E5968] hover:bg-[#F2F4F6] hover:text-[#191F28]"
            >
              주말 코스
            </Link>
            <Link
              to="/nft/map"
              className="hidden rounded-xl px-2.5 py-1.5 font-medium text-[#4E5968] hover:bg-[#F2F4F6] hover:text-[#191F28] sm:inline"
            >
              플레이 지도
            </Link>
            <Link
              to="/login"
              className="rounded-xl px-2.5 py-1.5 font-medium text-[#4E5968] hover:bg-[#F2F4F6] hover:text-[#191F28]"
            >
              로그인
            </Link>
            <Link
              to="/quests"
              className={cn(
                buttonVariants({ variant: 'default', size: 'sm' }),
                'hidden sm:inline-flex'
              )}
            >
              코스 바로 받기
            </Link>
          </div>
        </nav>
      </header>

      <main id="main-content" className="mx-auto max-w-5xl px-5 sm:px-8">
        {/* Hero: Split Editorial + Live Sample Course Preview */}
        <section className="grid gap-10 border-b border-[#ECEEF2] py-12 sm:py-16 lg:grid-cols-12 lg:items-center">
          <div className="lg:col-span-7">
            <div className="inline-flex items-center gap-2 rounded-full bg-[#FFF1EC] px-3.5 py-1.5 text-xs font-semibold text-[#D94111]">
              <span className="h-2 w-2 rounded-full bg-[#FF5A26]" />
              경기광주·남한산성 실제 장소 20곳 운영 중
            </div>
            <h1 className="mt-5 text-[32px] font-extrabold leading-[1.26] tracking-[-0.03em] text-[#191F28] sm:text-[44px]">
              이번 주말 어디 갈지,
              <br />
              30초 만에 코스로 정해요.
            </h1>
            <p className="mt-4 max-w-xl text-[15px] leading-[1.65] text-[#4E5968]">
              검색창만 붙잡고 고민할 필요 없어요. 누구와 몇 시간 놀지만 고르면 실제 동선과 현장
              미션이 바로 나오고, 직접 도착해서 인증하면 나만의 도감이 쌓입니다.
            </p>
            <div className="mt-7 flex flex-wrap items-center gap-3">
              <Link
                to="/quests"
                onClick={() => trackEvent('quest_cta_clicked', { placement: 'home_hero' })}
                className={buttonVariants({ variant: 'default', size: 'lg' })}
              >
                이번 주말 코스 받기
                <ArrowRight className="h-4 w-4" />
              </Link>
              <Link to="/nft/map" className={buttonVariants({ variant: 'outline', size: 'lg' })}>
                <MapPin className="h-4 w-4 text-zinc-500" />
                지도로 둘러보기
              </Link>
              <Link
                to="/groups/create"
                onClick={() => trackEvent('recruitment_cta_clicked', { placement: 'home_hero' })}
                className="px-2 py-2 text-sm font-medium text-zinc-600 underline underline-offset-4 hover:text-zinc-950"
              >
                동행 모집글 쓰기
              </Link>
            </div>
          </div>

          {/* Beginner-friendly sample course preview */}
          <div className="lg:col-span-5">
            <Card className="p-5 sm:p-6">
              <div className="flex items-center justify-between border-b border-zinc-100 pb-3.5">
                <div>
                  <p className="text-[11px] font-semibold uppercase tracking-wide text-zinc-400">
                    실제 추천 예시
                  </p>
                  <h2 className="mt-0.5 text-sm font-bold text-zinc-900">
                    남한산성 반나절 산책 코스
                  </h2>
                </div>
                <Badge variant="success">약 3시간 · 3곳</Badge>
              </div>
              <ol className="mt-4 space-y-3">
                {SAMPLE_STOPS.map(stop => (
                  <li
                    key={stop.order}
                    className="flex items-center gap-3 rounded-xl bg-zinc-50 px-3.5 py-2.5"
                  >
                    <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-zinc-900 text-xs font-bold text-white">
                      {stop.order}
                    </span>
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm font-semibold text-zinc-900">{stop.name}</p>
                      <p className="text-xs text-zinc-500">{stop.tag}</p>
                    </div>
                    <div className="text-right">
                      <p className="text-[11px] font-semibold text-emerald-700">{stop.badge}</p>
                      <p className="text-[11px] text-zinc-400">{stop.reward}</p>
                    </div>
                  </li>
                ))}
              </ol>
              <Link
                to="/quests"
                className={cn(
                  buttonVariants({ variant: 'secondary', size: 'sm' }),
                  'mt-4 w-full justify-between'
                )}
              >
                <span>내 조건(혼자·연인·아이)으로 코스 바꾸기</span>
                <ArrowRight className="h-3.5 w-3.5" />
              </Link>
            </Card>
          </div>
        </section>

        {/* Beginner 3-step onboarding guide */}
        <section aria-label="이용 방법" className="border-b border-zinc-200/80 py-10 sm:py-12">
          <div className="mb-6">
            <p className="text-xs font-semibold text-emerald-700">처음 오셨나요?</p>
            <h2 className="mt-1 text-xl font-bold tracking-tight text-zinc-950">
              딱 3단계면 주말 나들이가 끝나요
            </h2>
          </div>
          <div className="grid gap-4 sm:grid-cols-3">
            {HOW_IT_WORKS.map(item => {
              const IconComp = item.icon;
              return (
                <Card key={item.step} className="p-5">
                  <div className="flex items-center justify-between">
                    <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-zinc-100 text-zinc-800">
                      <IconComp className="h-4 w-4" />
                    </span>
                    <span className="text-xs font-bold text-zinc-400">STEP {item.step}</span>
                  </div>
                  <h3 className="mt-4 text-sm font-bold text-zinc-950">{item.title}</h3>
                  <p className="mt-1.5 text-xs leading-5 text-zinc-600">{item.desc}</p>
                </Card>
              );
            })}
          </div>
        </section>

        {/* Mobile App Download Banner */}
        <section aria-label="모바일 앱 다운로드" className="border-b border-zinc-200/80 py-10">
          <Card className="flex flex-col justify-between gap-6 p-6 sm:flex-row sm:items-center">
            <div className="max-w-lg">
              <div className="flex items-center gap-2">
                <Smartphone className="h-4 w-4 text-zinc-700" />
                <span className="text-xs font-semibold text-zinc-500">MOBILE APP</span>
                <Badge variant="success">Android 정식 출시</Badge>
              </div>
              <h2 className="mt-2 text-lg font-bold tracking-tight text-zinc-950">
                도착 인증과 카카오맵 길찾기는 앱에서 한 번에
              </h2>
              <p className="mt-1.5 text-xs leading-5 text-zinc-600">
                웹에서 고른 주말 코스를 앱에서 바로 이어서 즐길 수 있어요. 현장에 도착하면 GPS
                인증으로 배지를 받고 진짜 방문 후기를 남겨보세요.
              </p>
              <div className="mt-4 flex flex-wrap items-center gap-2.5">
                <a
                  href="https://play.google.com/store/apps/details?id=com.doorimate.app"
                  target="_blank"
                  rel="noopener noreferrer"
                  onClick={() => trackEvent('app_download_clicked', { platform: 'android' })}
                  className={buttonVariants({ variant: 'default', size: 'sm' })}
                >
                  Google Play 다운로드
                </a>
                <a
                  href="https://apps.apple.com/kr/app/id6845551739"
                  target="_blank"
                  rel="noopener noreferrer"
                  onClick={() => trackEvent('app_download_clicked', { platform: 'ios' })}
                  className={buttonVariants({ variant: 'outline', size: 'sm' })}
                >
                  App Store (심사 중)
                </a>
              </div>
            </div>

            <div className="hidden shrink-0 flex-col items-center rounded-xl border border-zinc-200 bg-zinc-50 p-3 sm:flex">
              <img
                src="https://api.qrserver.com/v1/create-qr-code/?size=128x128&data=https%3A%2F%2Fplay.google.com%2Fstore%2Fapps%2Fdetails%3Fid%3Dcom.doorimate.app"
                alt="두리메이트 Google Play 다운로드 QR 코드"
                width={92}
                height={92}
                loading="lazy"
                className="rounded-lg bg-white p-1"
              />
              <span className="mt-2 text-[11px] font-medium text-zinc-500">
                카메라로 스캔해 설치
              </span>
            </div>
          </Card>
        </section>

        {/* Community Recruitments */}
        <section id="recruitments" className="py-10 sm:py-12" aria-busy={loading}>
          <div className="flex flex-wrap items-end justify-between gap-4">
            <div>
              <div className="flex items-center gap-2 text-xs font-semibold text-zinc-500">
                <Users className="h-3.5 w-3.5" />
                함께 갈 사람 찾기
              </div>
              <h2 className="mt-1 text-xl font-bold tracking-tight text-zinc-950">동행 구해요</h2>
              <p className="mt-1.5 text-sm text-zinc-600">
                여행지와 날짜가 맞으면 글을 열어보세요.
              </p>
            </div>
            <Link
              to="/groups"
              className="text-sm font-medium text-zinc-700 underline underline-offset-4 hover:text-zinc-950"
            >
              전체 글 보기
            </Link>
          </div>

          {error !== 'login' && (
            <div className="relative mt-6">
              <label htmlFor="recruitment-search" className="sr-only">
                여행지나 하고 싶은 일로 찾기
              </label>
              <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-zinc-400" />
              <input
                id="recruitment-search"
                type="search"
                value={query}
                onChange={event => setQuery(event.target.value)}
                placeholder="여행지나 하고 싶은 일로 찾기"
                className="w-full rounded-xl border border-zinc-200 bg-white py-3 pl-10 pr-4 text-sm text-zinc-900 outline-none transition-colors focus:border-zinc-900"
              />
            </div>
          )}

          <div className="mt-5 rounded-2xl border border-zinc-200/90 bg-white px-5">
            {loading ? (
              <p role="status" className="py-10 text-sm text-zinc-500">
                모집글을 불러오고 있습니다.
              </p>
            ) : error === 'login' ? (
              <div className="py-10">
                <h3 className="text-base font-semibold text-zinc-900">
                  모집글 목록은 로그인 후 볼 수 있습니다.
                </h3>
                <p className="mt-2 text-sm leading-6 text-zinc-600">
                  공유받은 모집글은 링크로 바로 열어볼 수 있어요.
                </p>
                <Link
                  to={authLink('/login', '/groups')}
                  className={cn(buttonVariants({ variant: 'default', size: 'md' }), 'mt-5')}
                >
                  로그인하고 모집글 보기
                </Link>
              </div>
            ) : error ? (
              <div role="alert" className="py-10">
                <p className="text-sm text-zinc-600">모집글을 불러오지 못했습니다.</p>
                <button
                  onClick={load}
                  className="mt-3 text-sm font-medium text-zinc-900 underline underline-offset-4"
                >
                  다시 불러오기
                </button>
              </div>
            ) : recruitments.length === 0 ? (
              <div className="py-10 sm:py-12">
                <h3 className="text-base font-semibold text-zinc-900">
                  {query.trim()
                    ? '찾는 조건의 모집글이 아직 없네요.'
                    : '아직 올라온 모집글이 없습니다.'}
                </h3>
                <p className="mt-2 max-w-lg text-sm leading-6 text-zinc-600">
                  {query.trim()
                    ? '다른 여행지로 찾아보거나 직접 글을 남겨보세요.'
                    : '처음 모이는 게시판입니다. 여행지와 날짜, 하고 싶은 일을 남기고 함께 갈 사람에게 링크를 보내보세요.'}
                </p>
                <Link
                  to="/groups/create"
                  className="mt-5 inline-block text-sm font-semibold text-zinc-900 underline underline-offset-4"
                >
                  첫 동행 모집글 쓰기
                </Link>
              </div>
            ) : (
              <ul>
                {recruitments.map(group => (
                  <li key={group.id} className="border-b border-zinc-100 last:border-b-0">
                    <Link
                      to={`/groups/${group.id}`}
                      className="block py-5 transition-colors hover:bg-zinc-50/80 sm:flex sm:items-center sm:justify-between sm:gap-8"
                    >
                      <div className="min-w-0">
                        <p className="text-xs font-medium text-zinc-500">
                          {group.destination} · {dateLabel(group.startDate)}
                          {group.startDate.getTime() !== group.endDate.getTime()
                            ? ` – ${dateLabel(group.endDate)}`
                            : ''}
                        </p>
                        <h3 className="mt-1.5 truncate text-base font-semibold text-zinc-950">
                          {group.name}
                        </h3>
                        <p className="mt-1 truncate text-sm text-zinc-600">{group.description}</p>
                      </div>
                      <Badge variant="secondary" className="mt-3 shrink-0 sm:mt-0">
                        {group.currentMembers}/{group.maxMembers}명 참여
                      </Badge>
                    </Link>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </section>

        <footer className="border-t border-zinc-200/80 py-8 text-xs text-zinc-500">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <p>© 2026 두리메이트 (Doorimate)</p>
            <div className="flex flex-wrap gap-4">
              <Link to="/privacy" className="hover:text-zinc-900">
                개인정보처리방침
              </Link>
              <Link to="/terms" className="hover:text-zinc-900">
                이용약관
              </Link>
              <Link to="/account-deletion" className="hover:text-zinc-900">
                계정 삭제 안내
              </Link>
            </div>
          </div>
        </footer>
      </main>
    </div>
  );
};

export default Home;
