import React, { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import SEOHead from '../components/SEOHead';
import {
  questService,
  QuestCompanion,
  QuestOption,
  QuestTheme,
  QuestTransport,
} from '../services/questService';

const COMPANION_OPTIONS: { value: QuestCompanion; label: string }[] = [
  { value: 'SOLO', label: '혼자 가볍게' },
  { value: 'COUPLE', label: '연인과 함께' },
  { value: 'FAMILY', label: '아이·가족과' },
  { value: 'FRIENDS', label: '친구와 같이' },
];

const TRANSPORT_OPTIONS: { value: QuestTransport; label: string }[] = [
  { value: 'CAR', label: '자차 드라이브' },
  { value: 'TRANSIT', label: '대중교통' },
  { value: 'WALK', label: '도보 산책' },
];

const THEME_OPTIONS: { value: QuestTheme; label: string }[] = [
  { value: 'ANY', label: 'AI 추천 전체' },
  { value: 'HEALING', label: '힐링·자연' },
  { value: 'CULTURE', label: '역사·문화' },
  { value: 'FOOD', label: '맛집·카페' },
  { value: 'ADVENTURE', label: '숨은 명소' },
];

const HOUR_OPTIONS = [2, 4, 6];

const RARITY_STYLES: Record<string, { label: string; badgeClass: string }> = {
  LEGENDARY: { label: '레전더리', badgeClass: 'bg-amber-500 text-white' },
  EPIC: { label: '에픽', badgeClass: 'bg-purple-600 text-white' },
  RARE: { label: '레어', badgeClass: 'bg-blue-600 text-white' },
  COMMON: { label: '일반', badgeClass: 'bg-gray-600 text-white' },
};

const ACTIVE_QUEST_STORAGE_KEY = 'doorimate_active_quest_id';

const Quests: React.FC = () => {
  const [region, setRegion] = useState('경기광주·남한산성');
  const [companion, setCompanion] = useState<QuestCompanion>('SOLO');
  const [transport, setTransport] = useState<QuestTransport>('CAR');
  const [availableHours, setAvailableHours] = useState<number>(4);
  const [theme, setTheme] = useState<QuestTheme>('ANY');
  const [quests, setQuests] = useState<QuestOption[]>([]);
  const [activeQuestId, setActiveQuestId] = useState<string | null>(() => {
    try {
      return localStorage.getItem(ACTIVE_QUEST_STORAGE_KEY);
    } catch {
      return null;
    }
  });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const toggleChallenge = (questId: string) => {
    const next = activeQuestId === questId ? null : questId;
    setActiveQuestId(next);
    try {
      if (next) {
        localStorage.setItem(ACTIVE_QUEST_STORAGE_KEY, next);
      } else {
        localStorage.removeItem(ACTIVE_QUEST_STORAGE_KEY);
      }
    } catch {
      // ignore storage errors
    }
  };

  const fetchQuests = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const response = await questService.generateWeekendQuests({
        region,
        companion,
        transport,
        availableHours,
        theme,
      });
      setQuests(response.quests || []);
    } catch (err) {
      setError(err instanceof Error ? err.message : '주말 퀘스트를 불러오지 못했습니다.');
    } finally {
      setLoading(false);
    }
  }, [region, companion, transport, availableHours, theme]);

  useEffect(() => {
    void fetchQuests();
  }, [fetchQuests]);

  return (
    <div className="max-w-5xl mx-auto pb-16">
      <SEOHead
        title="주말 AI 퀘스트 — 직접 가서 노는 코스 추천"
        description="이번 주말 뭐 하고 놀지 고민 끝. AI가 검증된 실제 장소로 퀘스트를 짜주고, 직접 가서 GPS 인증하면 배지와 기록이 쌓입니다."
        canonical="https://doorimate.co.kr/quests"
      />

      {/* Hero */}
      <header className="mb-8 rounded-2xl bg-ink text-white p-6 sm:p-8 shadow-sm">
        <p className="text-xs font-bold uppercase tracking-wider text-primary-300">
          직접 가서 노는 AI 퀘스트
        </p>
        <h1 className="mt-2 text-2xl sm:text-3xl font-extrabold tracking-tight">
          이번 주말 뭐 하고 놀지? 10초 만에 퀘스트 받기
        </h1>
        <p className="mt-3 text-sm sm:text-base text-gray-300 leading-relaxed max-w-2xl">
          AI가 검증된 실제 플레이 스팟만으로 동선과 현장 미션을 짜드립니다. 직접 방문해 GPS로
          인증하면 희귀도 배지와 진짜 방문자 리뷰 기록이 평생 쌓입니다.
        </p>
      </header>

      {/* Filter Controls */}
      <section
        aria-label="퀘스트 조건 선택"
        className="mb-8 rounded-2xl bg-white dark:bg-gray-900 border border-sand-300 dark:border-gray-800 p-5 sm:p-6 space-y-5"
      >
        <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
          <div>
            <p className="text-xs font-bold text-[#74747F] dark:text-gray-400 mb-2">권역 선택</p>
            <div className="flex flex-wrap gap-2">
              {['경기광주·남한산성', '전체'].map(option => (
                <button
                  key={option}
                  type="button"
                  onClick={() => setRegion(option)}
                  className={`px-3.5 py-2 rounded-xl text-sm font-bold transition-colors ${
                    region === option
                      ? 'bg-primary-500 text-white'
                      : 'bg-sand-100 dark:bg-gray-800 text-ink dark:text-gray-200 hover:bg-sand-200 dark:hover:bg-gray-700'
                  }`}
                >
                  {option}
                </button>
              ))}
            </div>
          </div>

          <div>
            <p className="text-xs font-bold text-[#74747F] dark:text-gray-400 mb-2">
              누구와 노나요?
            </p>
            <div className="flex flex-wrap gap-2">
              {COMPANION_OPTIONS.map(option => (
                <button
                  key={option.value}
                  type="button"
                  onClick={() => setCompanion(option.value)}
                  className={`px-3.5 py-2 rounded-xl text-sm font-bold transition-colors ${
                    companion === option.value
                      ? 'bg-primary-500 text-white'
                      : 'bg-sand-100 dark:bg-gray-800 text-ink dark:text-gray-200 hover:bg-sand-200 dark:hover:bg-gray-700'
                  }`}
                >
                  {option.label}
                </button>
              ))}
            </div>
          </div>

          <div>
            <p className="text-xs font-bold text-[#74747F] dark:text-gray-400 mb-2">이동 수단</p>
            <div className="flex flex-wrap gap-2">
              {TRANSPORT_OPTIONS.map(option => (
                <button
                  key={option.value}
                  type="button"
                  onClick={() => setTransport(option.value)}
                  className={`px-3.5 py-2 rounded-xl text-sm font-bold transition-colors ${
                    transport === option.value
                      ? 'bg-primary-500 text-white'
                      : 'bg-sand-100 dark:bg-gray-800 text-ink dark:text-gray-200 hover:bg-sand-200 dark:hover:bg-gray-700'
                  }`}
                >
                  {option.label}
                </button>
              ))}
            </div>
          </div>

          <div>
            <p className="text-xs font-bold text-[#74747F] dark:text-gray-400 mb-2">
              쓸 수 있는 시간
            </p>
            <div className="flex flex-wrap gap-2">
              {HOUR_OPTIONS.map(hours => (
                <button
                  key={hours}
                  type="button"
                  onClick={() => setAvailableHours(hours)}
                  className={`px-3.5 py-2 rounded-xl text-sm font-bold transition-colors ${
                    availableHours === hours
                      ? 'bg-primary-500 text-white'
                      : 'bg-sand-100 dark:bg-gray-800 text-ink dark:text-gray-200 hover:bg-sand-200 dark:hover:bg-gray-700'
                  }`}
                >
                  {hours}시간 코스
                </button>
              ))}
            </div>
          </div>
        </div>

        <div>
          <p className="text-xs font-bold text-[#74747F] dark:text-gray-400 mb-2">놀이 테마</p>
          <div className="flex flex-wrap gap-2">
            {THEME_OPTIONS.map(option => (
              <button
                key={option.value}
                type="button"
                onClick={() => setTheme(option.value)}
                className={`px-3.5 py-2 rounded-xl text-sm font-bold transition-colors ${
                  theme === option.value
                    ? 'bg-primary-500 text-white'
                    : 'bg-sand-100 dark:bg-gray-800 text-ink dark:text-gray-200 hover:bg-sand-200 dark:hover:bg-gray-700'
                }`}
              >
                {option.label}
              </button>
            ))}
          </div>
        </div>
      </section>

      {/* Quest Results */}
      <section aria-busy={loading} aria-label="추천 주말 퀘스트 목록">
        {loading ? (
          <div role="status" className="py-16 text-center text-[#74747F] dark:text-gray-400">
            검증된 플레이 스팟으로 주말 퀘스트를 조합하고 있습니다...
          </div>
        ) : error ? (
          <div
            role="alert"
            className="rounded-2xl bg-white dark:bg-gray-900 border border-red-200 dark:border-red-800 p-8 text-center"
          >
            <p className="text-red-600 dark:text-red-400 font-semibold">{error}</p>
            <button
              type="button"
              onClick={() => void fetchQuests()}
              className="mt-4 px-5 py-2.5 rounded-xl bg-primary-500 text-white font-bold text-sm"
            >
              다시 불러오기
            </button>
          </div>
        ) : quests.length === 0 ? (
          <div className="rounded-2xl bg-white dark:bg-gray-900 border border-sand-300 dark:border-gray-800 p-10 text-center">
            <h2 className="text-lg font-bold text-ink dark:text-white">
              조건에 맞는 플레이 스팟을 준비 중입니다
            </h2>
            <p className="mt-2 text-sm text-[#74747F] dark:text-gray-400">
              권역을 &ldquo;전체&rdquo;로 바꾸거나 플레이 지도에서 주변 스팟을 직접 탐색해보세요.
            </p>
            <Link
              to="/nft/map"
              className="mt-5 inline-block px-5 py-2.5 rounded-xl bg-primary-500 text-white font-bold text-sm"
            >
              플레이 지도 열기
            </Link>
          </div>
        ) : (
          <div className="space-y-6">
            {quests.map((quest, qIdx) => {
              const isActive = activeQuestId === quest.id;
              const completedCount = quest.stops.filter(s => s.alreadyCollected).length;
              const totalStops = quest.stops.length;
              const progressPct =
                totalStops > 0 ? Math.round((completedCount / totalStops) * 100) : 0;
              return (
                <article
                  key={quest.id}
                  className="rounded-2xl bg-white dark:bg-gray-900 border border-sand-300 dark:border-gray-800 p-6 shadow-sm"
                >
                  <div className="flex flex-wrap items-start justify-between gap-4 border-b border-sand-200 dark:border-gray-800 pb-4">
                    <div>
                      <div className="flex flex-wrap items-center gap-2 mb-1.5">
                        <span className="px-2.5 py-0.5 rounded-md bg-primary-100 dark:bg-primary-900/40 text-primary-600 dark:text-primary-300 text-xs font-extrabold">
                          퀘스트 {qIdx + 1}
                        </span>
                        {quest.constraintChecksPassed && (
                          <span className="px-2.5 py-0.5 rounded-md bg-emerald-100 dark:bg-emerald-900/30 text-emerald-700 dark:text-emerald-300 text-xs font-bold">
                            실제 DB 검증 · 동선 최적화
                          </span>
                        )}
                        {quest.replacedStopCount > 0 && (
                          <span className="px-2.5 py-0.5 rounded-md bg-amber-100 dark:bg-amber-900/30 text-amber-800 dark:text-amber-300 text-xs font-bold">
                            이동 거리 자동 보정 {quest.replacedStopCount}건
                          </span>
                        )}
                      </div>
                      <h2 className="text-xl font-extrabold text-ink dark:text-white">
                        {quest.title}
                      </h2>
                      <p className="mt-1 text-sm text-[#74747F] dark:text-gray-400">
                        {quest.subtitle}
                      </p>
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                      <button
                        type="button"
                        onClick={() => toggleChallenge(quest.id)}
                        className={`px-4 py-2.5 rounded-xl text-sm font-bold transition-colors ${
                          isActive
                            ? 'bg-sand-200 dark:bg-gray-800 text-ink dark:text-white'
                            : 'bg-ink dark:bg-white text-white dark:text-ink'
                        }`}
                      >
                        {isActive
                          ? `도전 중 (${completedCount}/${totalStops})`
                          : '이 퀘스트 도전하기'}
                      </button>
                      <Link
                        to="/nft/map"
                        className="px-4 py-2.5 rounded-xl bg-primary-500 hover:bg-primary-700 text-white text-sm font-bold transition-colors"
                      >
                        플레이 지도에서 인증
                      </Link>
                    </div>
                  </div>

                  {isActive && (
                    <div className="mt-4">
                      <div className="h-2 w-full rounded-full bg-sand-200 dark:bg-gray-800 overflow-hidden">
                        <div
                          className="h-full bg-primary-500 transition-all"
                          style={{ width: `${progressPct}%` }}
                        />
                      </div>
                      <p className="mt-1.5 text-xs font-bold text-primary-600 dark:text-primary-400">
                        진행률 {completedCount}/{totalStops} ({progressPct}%) — 각 스팟에 도착해 GPS
                        인증을 완료해보세요!
                      </p>
                    </div>
                  )}

                  {/* Ordered Stops */}
                  <ol className="mt-5 space-y-4">
                    {quest.stops.map(stop => {
                      const rarity = RARITY_STYLES[stop.rarity] || RARITY_STYLES.COMMON;
                      const kakaoDirectionsUrl = `https://map.kakao.com/link/to/${encodeURIComponent(
                        stop.name
                      )},${stop.latitude},${stop.longitude}`;
                      return (
                        <li
                          key={`${quest.id}-${stop.locationId}`}
                          className="flex flex-col sm:flex-row sm:items-start gap-4 rounded-xl bg-sand-100/70 dark:bg-gray-800/60 p-4"
                        >
                          <div className="flex items-center justify-center w-8 h-8 rounded-full bg-ink dark:bg-primary-500 text-white font-extrabold text-sm shrink-0">
                            {stop.alreadyCollected ? '✓' : stop.order}
                          </div>
                          <div className="flex-1 min-w-0">
                            <div className="flex flex-wrap items-center gap-2">
                              <h3 className="text-base font-bold text-ink dark:text-white">
                                {stop.name}
                              </h3>
                              <span
                                className={`px-2 py-0.5 rounded text-[11px] font-extrabold ${rarity.badgeClass}`}
                              >
                                {rarity.label} 배지
                              </span>
                              <span className="text-xs font-bold text-primary-600 dark:text-primary-400">
                                +{stop.pointReward}P
                              </span>
                              {stop.alreadyCollected && (
                                <span className="text-xs font-bold text-emerald-600 dark:text-emerald-400">
                                  이미 획득함
                                </span>
                              )}
                            </div>
                            {stop.description && (
                              <p className="mt-1 text-sm text-[#4A4A55] dark:text-gray-300">
                                {stop.description}
                              </p>
                            )}
                            <p className="mt-2 text-xs font-semibold text-primary-700 dark:text-primary-300 bg-primary-50 dark:bg-primary-900/20 rounded-lg px-3 py-2">
                              현장 미션: {stop.missionPrompt}
                            </p>
                            <div className="mt-2 flex flex-wrap items-center justify-between gap-2">
                              <p className="text-xs text-[#74747F] dark:text-gray-400">
                                {stop.travelMinutesFromPrevious > 0
                                  ? `이전 스팟에서 이동 약 ${stop.travelMinutesFromPrevious}분 · `
                                  : ''}
                                추천 체류 {stop.estimatedStayMinutes}분 · GPS 인증 반경{' '}
                                {Math.round(stop.collectRadius)}m
                              </p>
                              <a
                                href={kakaoDirectionsUrl}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="px-3 py-1.5 rounded-lg bg-primary-50 dark:bg-primary-900/30 text-primary-600 dark:text-primary-300 text-xs font-bold hover:bg-primary-100"
                              >
                                카카오맵 길찾기 →
                              </a>
                            </div>
                          </div>
                        </li>
                      );
                    })}
                  </ol>
                </article>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
};

export default Quests;
