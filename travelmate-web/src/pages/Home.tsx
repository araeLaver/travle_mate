import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import Logo from '../components/Logo';
import ThemeToggle from '../components/ThemeToggle';
import { groupService, TravelGroup } from '../services/groupService';
import { trackEvent } from '../utils/analytics';
import { authLink } from '../services/authDestination';

const dateLabel = (date: Date) =>
  Number.isNaN(date.getTime())
    ? '일정 확인 필요'
    : date.toLocaleDateString('ko-KR', { month: 'long', day: 'numeric' });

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
    <div className="light-surface min-h-screen bg-[#faf9f6] text-ink">
      <header className="border-b border-black/10 bg-white">
        <nav
          aria-label="주요 메뉴"
          className="mx-auto flex h-16 max-w-5xl items-center justify-between px-5 sm:px-8"
        >
          <Link to="/" className="flex items-center gap-2 text-lg font-bold tracking-tight">
            <Logo size="sm" />
            <span>두리메이트</span>
          </Link>
          <div className="flex items-center gap-4 text-sm">
            <ThemeToggle />
            <Link to="/login" className="font-medium">
              로그인
            </Link>
            <Link
              to="/groups/create"
              className="hidden rounded-md bg-ink px-4 py-2 font-semibold text-white sm:inline-block"
            >
              동행 구하기
            </Link>
          </div>
        </nav>
      </header>

      <main id="main-content" className="mx-auto max-w-5xl px-5 sm:px-8">
        <section className="border-b border-black/10 py-12 sm:py-16">
          <p className="mb-4 text-sm font-medium text-[#686863]">여행 동행 게시판</p>
          <h1 className="max-w-2xl text-[34px] font-bold leading-[1.3] tracking-tight sm:text-[46px]">
            같이 밥 먹을 사람,
            <br />
            여기서 구해보세요.
          </h1>
          <p className="mt-5 max-w-xl text-base leading-7 text-[#686863]">
            여행지에서 저녁 한 끼, 카페 한 곳, 반나절 산책.
            <br className="hidden sm:block" /> 일정 전체를 같이하지 않아도 괜찮습니다.
          </p>
          <div className="mt-7 flex flex-wrap items-center gap-5">
            <Link
              to="/groups/create"
              onClick={() => trackEvent('recruitment_cta_clicked', { placement: 'home_hero' })}
              className="rounded-md bg-ink px-5 py-3 text-sm font-semibold text-white hover:bg-[#303032]"
            >
              동행 모집글 쓰기
            </Link>
            <a href="#recruitments" className="text-sm font-medium underline underline-offset-4">
              올라온 글 보기
            </a>
          </div>
        </section>

        <section id="recruitments" className="py-9 sm:py-12" aria-busy={loading}>
          <div className="flex flex-wrap items-end justify-between gap-4">
            <div>
              <h2 className="text-xl font-bold tracking-tight">동행 구해요</h2>
              <p className="mt-2 text-sm text-[#686863]">여행지와 날짜가 맞으면 글을 열어보세요.</p>
            </div>
            <Link to="/groups" className="text-sm underline underline-offset-4">
              전체 글 보기
            </Link>
          </div>
          {error !== 'login' && (
            <>
              <label htmlFor="recruitment-search" className="sr-only">
                여행지나 하고 싶은 일로 찾기
              </label>
              <input
                id="recruitment-search"
                type="search"
                value={query}
                onChange={event => setQuery(event.target.value)}
                placeholder="여행지나 하고 싶은 일로 찾기"
                className="mt-6 w-full rounded-md border border-black/15 bg-white px-4 py-3 text-sm outline-none focus:border-ink"
              />
            </>
          )}
          <div className="mt-5 border-y border-black/10">
            {loading ? (
              <p role="status" className="py-10 text-sm text-[#686863]">
                모집글을 불러오고 있습니다.
              </p>
            ) : error === 'login' ? (
              <div className="py-10">
                <h3 className="text-base font-semibold">모집글 목록은 로그인 후 볼 수 있습니다.</h3>
                <p className="mt-2 text-sm leading-6 text-[#686863]">
                  공유받은 모집글은 링크로 바로 열어볼 수 있어요.
                </p>
                <Link
                  to={authLink('/login', '/groups')}
                  className="mt-5 inline-block rounded-md bg-ink px-5 py-3 text-sm font-semibold text-white"
                >
                  로그인하고 모집글 보기
                </Link>
              </div>
            ) : error ? (
              <div role="alert" className="py-10">
                <p className="text-sm text-[#686863]">모집글을 불러오지 못했습니다.</p>
                <button onClick={load} className="mt-3 text-sm underline underline-offset-4">
                  다시 불러오기
                </button>
              </div>
            ) : recruitments.length === 0 ? (
              <div className="py-10 sm:py-12">
                <h3 className="text-base font-semibold">
                  {query.trim()
                    ? '찾는 조건의 모집글이 아직 없네요.'
                    : '아직 올라온 모집글이 없습니다.'}
                </h3>
                <p className="mt-2 max-w-lg text-sm leading-6 text-[#686863]">
                  {query.trim()
                    ? '다른 여행지로 찾아보거나 직접 글을 남겨보세요.'
                    : '처음 모이는 게시판입니다. 여행지와 날짜, 하고 싶은 일을 남기고 함께 갈 사람에게 링크를 보내보세요.'}
                </p>
                <Link
                  to="/groups/create"
                  className="mt-5 inline-block text-sm font-semibold underline underline-offset-4"
                >
                  첫 동행 모집글 쓰기
                </Link>
              </div>
            ) : (
              <ul>
                {recruitments.map(group => (
                  <li key={group.id} className="border-b border-black/10 last:border-b-0">
                    <Link
                      to={`/groups/${group.id}`}
                      className="block py-5 transition-colors hover:bg-white sm:flex sm:items-center sm:justify-between sm:gap-8"
                    >
                      <div className="min-w-0">
                        <p className="text-xs font-medium text-[#686863]">
                          {group.destination} · {dateLabel(group.startDate)}
                          {group.startDate.getTime() !== group.endDate.getTime()
                            ? ` – ${dateLabel(group.endDate)}`
                            : ''}
                        </p>
                        <h3 className="mt-2 truncate text-base font-semibold">{group.name}</h3>
                        <p className="mt-2 truncate text-sm text-[#686863]">{group.description}</p>
                      </div>
                      <p className="mt-3 shrink-0 text-xs text-[#686863] sm:mt-0">
                        {group.currentMembers}/{group.maxMembers}명 참여
                      </p>
                    </Link>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </section>

        <section className="grid gap-6 border-t border-black/10 py-9 sm:grid-cols-2 sm:gap-12">
          <div>
            <h2 className="text-base font-semibold">모집글에는 이렇게 적어주세요</h2>
            <p className="mt-3 text-sm leading-7 text-[#686863]">
              어디서, 언제, 무엇을 함께할지 적어주세요.
              <br />
              만날 장소와 예상 비용도 있으면 좋습니다.
              <br />
              글을 올린 뒤 링크를 공유할 수 있습니다.
            </p>
          </div>
          <div>
            <h2 className="text-base font-semibold">만나기 전에</h2>
            <p className="mt-3 text-sm leading-7 text-[#686863]">
              처음 만나는 사람과는 공공장소에서 약속하세요.
              <br />
              비용은 미리 이야기하고 선입금 요청에는 주의하세요.
              <br />만 18세 이상 이용할 수 있습니다.
            </p>
          </div>
        </section>
      </main>

      <footer className="border-t border-black/10 bg-white">
        <div className="mx-auto flex max-w-5xl flex-wrap items-center justify-between gap-5 px-5 py-7 text-xs text-[#686863] sm:px-8">
          <p>
            두리메이트 ·{' '}
            <Link to="/business" className="underline">
              제휴·광고 문의
            </Link>
          </p>
          <div className="flex flex-wrap gap-5">
            <Link to="/about">소개</Link>
            <Link to="/legal">약관·개인정보</Link>
            <Link to="/account-deletion">계정 삭제</Link>
            <Link to="/tester">안드로이드 테스트 참여</Link>
          </div>
        </div>
      </footer>
    </div>
  );
};

export default Home;
