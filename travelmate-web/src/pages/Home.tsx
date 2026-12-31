import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowRight,
  Award,
  Compass,
  Heart,
  MapPin,
  Navigation,
  Search,
  Smartphone,
  Smile,
  User,
  Users,
} from 'lucide-react';
import SiteHeader from '../components/SiteHeader';
import { Badge } from '../components/ui/badge';
import { buttonVariants } from '../components/ui/button';
import { Card } from '../components/ui/card';
import { groupService, TravelGroup } from '../services/groupService';
import { trackEvent } from '../utils/analytics';
import { authLink } from '../services/authDestination';
import { cn } from '../lib/utils';

type QuickMode = 'solo' | 'couple' | 'family' | 'friends';

interface QuickStop {
  name: string;
  time: string;
  lat: number;
  lng: number;
}

const QUICK_COURSES: Record<
  QuickMode,
  {
    label: string;
    icon: React.ComponentType<{ className?: string }>;
    summary: string;
    stops: QuickStop[];
  }
> = {
  solo: {
    label: '혼자',
    icon: User,
    summary: '약 3시간 · 남한산성 힐링',
    stops: [
      { name: '남한산성 수어장대', time: '60분', lat: 37.4793, lng: 127.1774 },
      { name: '남한산성 행궁', time: '50분', lat: 37.4785, lng: 127.1811 },
      { name: '팔당물안개공원', time: '50분', lat: 37.5159, lng: 127.2747 },
    ],
  },
  couple: {
    label: '연인',
    icon: Heart,
    summary: '약 3시간 · 산책 & 카페',
    stops: [
      { name: '남한산성 서문 전망대', time: '50분', lat: 37.4822, lng: 127.1762 },
      { name: '남한산성 로터리 카페거리', time: '60분', lat: 37.4773, lng: 127.1835 },
      { name: '경안천 습지생태공원', time: '50분', lat: 37.4728, lng: 127.2917 },
    ],
  },
  family: {
    label: '아이와',
    icon: Smile,
    summary: '약 4시간 · 자연 & 체험',
    stops: [
      { name: '화담숲', time: '120분', lat: 37.3375, lng: 127.2924 },
      { name: '경기도자박물관', time: '60분', lat: 37.3596, lng: 127.3264 },
      { name: '곤지암 도자공원', time: '50분', lat: 37.3587, lng: 127.3251 },
    ],
  },
  friends: {
    label: '친구',
    icon: Users,
    summary: '약 4시간 · 드라이브 & 맛집',
    stops: [
      { name: '남한산성 남문', time: '40분', lat: 37.4724, lng: 127.1816 },
      { name: '남한산성 닭백숙거리', time: '80분', lat: 37.4766, lng: 127.1846 },
      { name: '팔당호 전망대', time: '50분', lat: 37.5262, lng: 127.2836 },
    ],
  },
};

const QUICK_ACTIONS = [
  { to: '/quests', label: '코스', icon: Compass, tint: 'bg-[#FFF1EC] text-[#FF5A26]' },
  { to: '/nft/map', label: '지도', icon: MapPin, tint: 'bg-[#ECFDF5] text-[#059669]' },
  { to: '/nft/collection', label: '배지', icon: Award, tint: 'bg-[#EFF6FF] text-[#3182F6]' },
  { to: '/groups', label: '동행', icon: Users, tint: 'bg-[#FEF3C7] text-[#D97706]' },
];

const dateLabel = (date: Date) =>
  Number.isNaN(date.getTime())
    ? '일정 확인 필요'
    : date.toLocaleDateString('ko-KR', { month: 'long', day: 'numeric' });

const Home: React.FC = () => {
  const [mode, setMode] = useState<QuickMode>('solo');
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

  const activeCourse = QUICK_COURSES[mode];

  return (
    <div className="light-surface min-h-screen bg-[#F4F5F7] text-[#191F28]">
      <SiteHeader maxWidthClass="max-w-4xl" />

      <main id="main-content" className="mx-auto max-w-4xl space-y-6 px-5 py-7 sm:px-8 sm:py-10">
        {/* Interactive Core Experience: Tap 1 chip -> Feel the real course immediately */}
        <section aria-label="주말 코스 바로 체험">
          <h1 className="text-[26px] font-extrabold leading-[1.3] tracking-[-0.03em] text-[#191F28] sm:text-[34px]">
            누구랑 갈지만 누르세요
          </h1>

          {/* 1-Tap Companion Chips */}
          <div className="mt-4 grid grid-cols-4 gap-2">
            {(Object.keys(QUICK_COURSES) as QuickMode[]).map(key => {
              const item = QUICK_COURSES[key];
              const Icon = item.icon;
              const selected = mode === key;
              return (
                <button
                  key={key}
                  type="button"
                  onClick={() => setMode(key)}
                  className={cn(
                    'flex items-center justify-center gap-1.5 rounded-[14px] py-3 text-sm font-bold transition-all duration-150 active:scale-[0.97]',
                    selected
                      ? 'bg-[#FF5A26] text-white shadow-[0_4px_12px_rgba(255,90,38,0.28)]'
                      : 'bg-white text-[#4E5968] hover:text-[#191F28]'
                  )}
                >
                  <Icon className="h-4 w-4" />
                  <span>{item.label}</span>
                </button>
              );
            })}
          </div>

          {/* Instant Live 3-Stop Course Card */}
          <Card className="mt-3 p-4 sm:p-5">
            <div className="mb-3 flex items-center justify-between">
              <span className="text-sm font-bold text-[#191F28]">{activeCourse.summary}</span>
              <Badge variant="default">실제 코스</Badge>
            </div>

            <ol className="space-y-2.5">
              {activeCourse.stops.map((stop, idx) => (
                <li
                  key={stop.name}
                  className="flex items-center justify-between gap-2 rounded-[14px] bg-[#F4F5F7] px-3.5 py-2.5"
                >
                  <div className="flex min-w-0 items-center gap-2.5">
                    <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-[#191F28] text-xs font-bold text-white">
                      {idx + 1}
                    </span>
                    <div className="min-w-0">
                      <p className="truncate text-sm font-bold text-[#191F28]">{stop.name}</p>
                      <p className="text-[11px] text-[#8B95A1]">{stop.time}</p>
                    </div>
                  </div>

                  <div className="flex shrink-0 items-center gap-1.5">
                    <a
                      href={`https://map.kakao.com/link/to/${encodeURIComponent(stop.name)},${stop.lat},${stop.lng}`}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex h-8 items-center gap-1 rounded-lg bg-[#FEE500] px-2.5 text-[11px] font-bold text-[#191600] hover:brightness-95"
                    >
                      <Navigation className="h-3 w-3" />
                      카카오
                    </a>
                    <a
                      href={`https://map.naver.com/p/search/${encodeURIComponent(stop.name)}`}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex h-8 items-center gap-1 rounded-lg bg-[#03C75A] px-2.5 text-[11px] font-bold text-white hover:brightness-95"
                    >
                      네이버
                    </a>
                  </div>
                </li>
              ))}
            </ol>

            <Link
              to="/quests"
              onClick={() => trackEvent('quest_cta_clicked', { placement: 'home_interactive' })}
              className={cn(
                buttonVariants({ variant: 'secondary', size: 'md' }),
                'mt-3.5 w-full justify-between'
              )}
            >
              <span>다른 코스 더 추천받기</span>
              <ArrowRight className="h-4 w-4" />
            </Link>
          </Card>
        </section>

        {/* Compact 4-Icon Shortcuts */}
        <section aria-label="주요 기능" className="grid grid-cols-4 gap-2.5">
          {QUICK_ACTIONS.map(item => {
            const Icon = item.icon;
            return (
              <Link key={item.to} to={item.to} className="group">
                <Card className="flex flex-col items-center justify-center gap-2 py-4 px-2 text-center group-hover:-translate-y-0.5">
                  <span
                    className={cn(
                      'flex h-10 w-10 items-center justify-center rounded-xl transition-transform group-active:scale-95',
                      item.tint
                    )}
                  >
                    <Icon className="h-5 w-5" />
                  </span>
                  <span className="text-xs font-bold text-[#191F28]">{item.label}</span>
                </Card>
              </Link>
            );
          })}
        </section>

        {/* Compact App Download Strip */}
        <Card className="flex flex-wrap items-center justify-between gap-3 px-4 py-3.5">
          <div className="flex items-center gap-2.5">
            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[#FFF1EC] text-[#FF5A26]">
              <Smartphone className="h-4 w-4" />
            </span>
            <div className="flex items-center gap-2">
              <p className="text-sm font-bold text-[#191F28]">두리메이트 앱</p>
              <Badge variant="success">Android 출시</Badge>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <a
              href="https://play.google.com/store/apps/details?id=com.doorimate.app"
              target="_blank"
              rel="noopener noreferrer"
              onClick={() => trackEvent('app_download_clicked', { platform: 'android' })}
              className={buttonVariants({ variant: 'default', size: 'sm' })}
            >
              Google Play
            </a>
            <a
              href="https://apps.apple.com/kr/app/id6845551739"
              target="_blank"
              rel="noopener noreferrer"
              onClick={() => trackEvent('app_download_clicked', { platform: 'ios' })}
              className={buttonVariants({ variant: 'secondary', size: 'sm' })}
            >
              App Store
            </a>
          </div>
        </Card>

        {/* Community Recruitments */}
        <section id="recruitments" aria-busy={loading}>
          <div className="mb-3 flex items-center justify-between">
            <h2 className="text-base font-bold text-[#191F28]">동행 구해요</h2>
            <div className="flex items-center gap-3 text-xs font-semibold">
              <Link
                to="/groups/create"
                onClick={() => trackEvent('recruitment_cta_clicked', { placement: 'home_list' })}
                className="text-[#FF5A26] hover:underline"
              >
                글쓰기
              </Link>
              <Link to="/groups" className="text-[#4E5968] hover:text-[#191F28]">
                전체
              </Link>
            </div>
          </div>

          {error !== 'login' && (
            <div className="relative mb-3">
              <label htmlFor="recruitment-search" className="sr-only">
                여행지나 하고 싶은 일로 찾기
              </label>
              <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#8B95A1]" />
              <input
                id="recruitment-search"
                type="search"
                value={query}
                onChange={event => setQuery(event.target.value)}
                placeholder="여행지나 하고 싶은 일로 찾기"
                className="w-full rounded-[14px] border border-[#ECEEF2] bg-white py-2.5 pl-10 pr-4 text-sm text-[#191F28] outline-none transition-colors focus:border-[#FF5A26]"
              />
            </div>
          )}

          <Card className="px-5">
            {loading ? (
              <p role="status" className="py-8 text-sm text-[#8B95A1]">
                모집글을 불러오고 있습니다.
              </p>
            ) : error === 'login' ? (
              <div className="py-7">
                <h3 className="text-sm font-bold text-[#191F28]">
                  로그인하면 동행 글을 볼 수 있어요
                </h3>
                <Link
                  to={authLink('/login', '/groups')}
                  className={cn(buttonVariants({ variant: 'default', size: 'sm' }), 'mt-3')}
                >
                  로그인하고 모집글 보기
                </Link>
              </div>
            ) : error ? (
              <div role="alert" className="py-7">
                <p className="text-sm text-[#4E5968]">모집글을 불러오지 못했습니다.</p>
                <button
                  onClick={load}
                  className="mt-2.5 text-sm font-semibold text-[#FF5A26] hover:underline"
                >
                  다시 불러오기
                </button>
              </div>
            ) : recruitments.length === 0 ? (
              <div className="py-7">
                <h3 className="text-sm font-bold text-[#191F28]">
                  {query.trim()
                    ? '찾는 조건의 모집글이 아직 없네요.'
                    : '아직 올라온 모집글이 없습니다.'}
                </h3>
                <Link
                  to="/groups/create"
                  className="mt-2.5 inline-block text-sm font-semibold text-[#FF5A26] hover:underline"
                >
                  첫 동행 모집글 쓰기
                </Link>
              </div>
            ) : (
              <ul>
                {recruitments.map(group => (
                  <li key={group.id} className="border-b border-[#F2F4F6] last:border-b-0">
                    <Link
                      to={`/groups/${group.id}`}
                      className="flex items-center justify-between gap-4 py-3.5 transition-colors hover:opacity-80"
                    >
                      <div className="min-w-0">
                        <p className="text-xs font-medium text-[#8B95A1]">
                          {group.destination} · {dateLabel(group.startDate)}
                        </p>
                        <h3 className="mt-0.5 truncate text-[15px] font-bold text-[#191F28]">
                          {group.name}
                        </h3>
                      </div>
                      <Badge variant="secondary" className="shrink-0">
                        {group.currentMembers}/{group.maxMembers}명
                      </Badge>
                    </Link>
                  </li>
                ))}
              </ul>
            )}
          </Card>
        </section>

        <footer className="flex flex-wrap items-center justify-between gap-4 border-t border-[#ECEEF2] pt-5 text-xs text-[#8B95A1]">
          <p>© 2026 두리메이트</p>
          <div className="flex gap-4">
            <Link to="/privacy" className="hover:text-[#191F28]">
              개인정보처리방침
            </Link>
            <Link to="/terms" className="hover:text-[#191F28]">
              이용약관
            </Link>
            <Link to="/account-deletion" className="hover:text-[#191F28]">
              계정 삭제
            </Link>
          </div>
        </footer>
      </main>
    </div>
  );
};

export default Home;
