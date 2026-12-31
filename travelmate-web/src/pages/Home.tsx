import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, Award, Compass, MapPin, Search, Smartphone, Users } from 'lucide-react';
import SiteHeader from '../components/SiteHeader';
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

const QUICK_ACTIONS = [
  { to: '/quests', label: '주말 코스', icon: Compass, tint: 'bg-[#FFF1EC] text-[#FF5A26]' },
  { to: '/nft/map', label: '주변 지도', icon: MapPin, tint: 'bg-[#ECFDF5] text-[#059669]' },
  { to: '/nft/collection', label: '배지 도감', icon: Award, tint: 'bg-[#EFF6FF] text-[#3182F6]' },
  { to: '/groups', label: '동행 찾기', icon: Users, tint: 'bg-[#FEF3C7] text-[#D97706]' },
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
      <SiteHeader maxWidthClass="max-w-4xl" />

      <main id="main-content" className="mx-auto max-w-4xl space-y-6 px-5 py-8 sm:px-8 sm:py-12">
        {/* Compact Hero */}
        <section className="pt-2 pb-4 text-center sm:text-left">
          <h1 className="text-[28px] font-extrabold leading-[1.28] tracking-[-0.03em] text-[#191F28] sm:text-[38px]">
            이번 주말, 어디 갈지
            <br className="sm:hidden" /> 30초 만에.
          </h1>
          <div className="mt-5 flex flex-wrap items-center justify-center gap-2.5 sm:justify-start">
            <Link
              to="/quests"
              onClick={() => trackEvent('quest_cta_clicked', { placement: 'home_hero' })}
              className={buttonVariants({ variant: 'default', size: 'lg' })}
            >
              코스 받기
              <ArrowRight className="h-4 w-4" />
            </Link>
            <a
              href="https://map.kakao.com/link/search/남한산성"
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex h-12 items-center gap-1.5 rounded-[14px] bg-[#FEE500] px-5 text-sm font-bold text-[#191600] transition-all duration-150 hover:brightness-95 active:scale-[0.97]"
            >
              <MapPin className="h-4 w-4" />
              카카오맵
            </a>
            <a
              href="https://map.naver.com/p/search/남한산성"
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex h-12 items-center gap-1.5 rounded-[14px] bg-[#03C75A] px-5 text-sm font-bold text-white transition-all duration-150 hover:brightness-95 active:scale-[0.97]"
            >
              <MapPin className="h-4 w-4" />
              네이버지도
            </a>
          </div>
        </section>

        {/* Icon-First Core Features (minimal text) */}
        <section aria-label="주요 기능" className="grid grid-cols-4 gap-2.5 sm:gap-4">
          {QUICK_ACTIONS.map(item => {
            const Icon = item.icon;
            return (
              <Link key={item.to} to={item.to} className="group">
                <Card className="flex flex-col items-center justify-center gap-2.5 py-5 px-2 text-center group-hover:-translate-y-0.5 group-hover:shadow-[0_8px_24px_rgba(25,31,40,0.08)]">
                  <span
                    className={cn(
                      'flex h-12 w-12 items-center justify-center rounded-2xl transition-transform duration-150 group-active:scale-95',
                      item.tint
                    )}
                  >
                    <Icon className="h-5 w-5" />
                  </span>
                  <span className="text-xs font-bold text-[#191F28] sm:text-sm">{item.label}</span>
                </Card>
              </Link>
            );
          })}
        </section>

        {/* Compact App Download Strip */}
        <Card className="flex flex-wrap items-center justify-between gap-4 p-5">
          <div className="flex items-center gap-3">
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#FFF1EC] text-[#FF5A26]">
              <Smartphone className="h-5 w-5" />
            </span>
            <div>
              <div className="flex items-center gap-2">
                <p className="text-sm font-bold text-[#191F28]">두리메이트 앱</p>
                <Badge variant="success">Android 출시</Badge>
              </div>
              <p className="text-xs text-[#8B95A1]">GPS 인증 · 카카오맵 길찾기</p>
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
            <h2 className="text-lg font-bold tracking-[-0.02em] text-[#191F28]">동행 구해요</h2>
            <div className="flex items-center gap-3 text-xs font-semibold">
              <Link
                to="/groups/create"
                onClick={() => trackEvent('recruitment_cta_clicked', { placement: 'home_list' })}
                className="text-[#FF5A26] hover:underline"
              >
                글쓰기
              </Link>
              <Link to="/groups" className="text-[#4E5968] hover:text-[#191F28]">
                전체 보기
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
                className="w-full rounded-[14px] border border-[#ECEEF2] bg-white py-3 pl-10 pr-4 text-sm text-[#191F28] outline-none transition-colors focus:border-[#FF5A26]"
              />
            </div>
          )}

          <Card className="px-5">
            {loading ? (
              <p role="status" className="py-10 text-sm text-[#8B95A1]">
                모집글을 불러오고 있습니다.
              </p>
            ) : error === 'login' ? (
              <div className="py-8">
                <h3 className="text-sm font-bold text-[#191F28]">
                  로그인하면 동행 글을 볼 수 있어요
                </h3>
                <Link
                  to={authLink('/login', '/groups')}
                  className={cn(buttonVariants({ variant: 'default', size: 'sm' }), 'mt-4')}
                >
                  로그인하고 모집글 보기
                </Link>
              </div>
            ) : error ? (
              <div role="alert" className="py-8">
                <p className="text-sm text-[#4E5968]">모집글을 불러오지 못했습니다.</p>
                <button
                  onClick={load}
                  className="mt-3 text-sm font-semibold text-[#FF5A26] hover:underline"
                >
                  다시 불러오기
                </button>
              </div>
            ) : recruitments.length === 0 ? (
              <div className="py-8">
                <h3 className="text-sm font-bold text-[#191F28]">
                  {query.trim()
                    ? '찾는 조건의 모집글이 아직 없네요.'
                    : '아직 올라온 모집글이 없습니다.'}
                </h3>
                <Link
                  to="/groups/create"
                  className="mt-3 inline-block text-sm font-semibold text-[#FF5A26] hover:underline"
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
                      className="flex items-center justify-between gap-4 py-4 transition-colors hover:opacity-80"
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

        <footer className="flex flex-wrap items-center justify-between gap-4 border-t border-[#ECEEF2] pt-6 text-xs text-[#8B95A1]">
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
