import React, { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  CheckCircle2,
  Clock,
  Compass,
  MapPin,
  Navigation,
  Share2,
  SlidersHorizontal,
} from 'lucide-react';
import SEOHead from '../components/SEOHead';
import { Badge } from '../components/ui/badge';
import { Button, buttonVariants } from '../components/ui/button';
import { Card } from '../components/ui/card';
import {
  questService,
  QuestCompanion,
  QuestOption,
  QuestTheme,
  QuestTransport,
} from '../services/questService';
import { cn } from '../lib/utils';

const QUICK_PRESETS: {
  id: string;
  label: string;
  sub: string;
  companion: QuestCompanion;
  transport: QuestTransport;
  availableHours: number;
  theme: QuestTheme;
}[] = [
  {
    id: 'solo-drive',
    label: '혼자 드라이브 4시간',
    sub: '힐링·자연 중심',
    companion: 'SOLO',
    transport: 'CAR',
    availableHours: 4,
    theme: 'HEALING',
  },
  {
    id: 'couple-walk',
    label: '연인 산책 2시간',
    sub: '남한산성 역사·카페',
    companion: 'COUPLE',
    transport: 'WALK',
    availableHours: 2,
    theme: 'CULTURE',
  },
  {
    id: 'family-trip',
    label: '아이와 나들이 4시간',
    sub: '가족 추천 코스',
    companion: 'FAMILY',
    transport: 'CAR',
    availableHours: 4,
    theme: 'ANY',
  },
  {
    id: 'friends-hidden',
    label: '친구와 숨은 명소 6시간',
    sub: '알찬 하루 탐험',
    companion: 'FRIENDS',
    transport: 'CAR',
    availableHours: 6,
    theme: 'ADVENTURE',
  },
];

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
  { value: 'ANY', label: '전체 추천' },
  { value: 'HEALING', label: '힐링·자연' },
  { value: 'CULTURE', label: '역사·문화' },
  { value: 'FOOD', label: '맛집·카페' },
  { value: 'ADVENTURE', label: '숨은 명소' },
];

const HOUR_OPTIONS = [2, 4, 6];

const RARITY_STYLES: Record<
  string,
  { label: string; variant: 'legendary' | 'epic' | 'rare' | 'secondary' }
> = {
  LEGENDARY: { label: '레전더리', variant: 'legendary' },
  EPIC: { label: '에픽', variant: 'epic' },
  RARE: { label: '레어', variant: 'rare' },
  COMMON: { label: '일반', variant: 'secondary' },
};

const ACTIVE_QUEST_STORAGE_KEY = 'doorimate_active_quest_id';

const Quests: React.FC = () => {
  const [region, setRegion] = useState('경기광주·남한산성');
  const [companion, setCompanion] = useState<QuestCompanion>('SOLO');
  const [transport, setTransport] = useState<QuestTransport>('CAR');
  const [availableHours, setAvailableHours] = useState<number>(4);
  const [theme, setTheme] = useState<QuestTheme>('ANY');
  const [quests, setQuests] = useState<QuestOption[]>([]);
  const [copiedQuestId, setCopiedQuestId] = useState<string | null>(null);
  const [activeQuestId, setActiveQuestId] = useState<string | null>(() => {
    try {
      return localStorage.getItem(ACTIVE_QUEST_STORAGE_KEY);
    } catch {
      return null;
    }
  });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const applyPreset = (preset: (typeof QUICK_PRESETS)[number]) => {
    setCompanion(preset.companion);
    setTransport(preset.transport);
    setAvailableHours(preset.availableHours);
    setTheme(preset.theme);
  };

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

  const handleCopyCourse = async (quest: QuestOption) => {
    const routeText = quest.stops.map(s => `${s.order}. ${s.name}`).join(' → ');
    const shareText = `[두리메이트 주말 코스] ${quest.title}\n${routeText}\nhttps://doorimate.co.kr/quests`;
    try {
      await navigator.clipboard.writeText(shareText);
      setCopiedQuestId(quest.id);
      setTimeout(() => setCopiedQuestId(prev => (prev === quest.id ? null : prev)), 2000);
    } catch {
      // ignore clipboard errors on restricted contexts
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
    <div className="mx-auto max-w-5xl pb-16">
      <SEOHead
        title="주말 코스 추천 — 직접 가서 노는 나들이 퀘스트"
        description="동행과 시간만 고르면 검증된 실제 장소로 주말 코스를 짜드리고, 카카오맵 길찾기와 GPS 방문 인증으로 나만의 기록이 쌓입니다."
        canonical="https://doorimate.co.kr/quests"
      />

      {/* Clean Editorial Header */}
      <header className="mb-6">
        <div className="inline-flex items-center gap-1.5 text-xs font-semibold text-emerald-700 dark:text-emerald-400">
          <Compass className="h-3.5 w-3.5" />
          주말 나들이 코스 추천
        </div>
        <h1 className="mt-1.5 text-2xl font-extrabold tracking-tight text-zinc-950 dark:text-white sm:text-3xl">
          이번 주말, 어디부터 가볼까요?
        </h1>
        <p className="mt-2 max-w-2xl text-sm leading-6 text-zinc-600 dark:text-zinc-400">
          아래 인기 코스를 한 번 누르거나 내 조건을 골라보세요. 동선이 꼬이지 않게 실제 방문 가능한
          장소만으로 묶어드리고, 각 장소마다 카카오맵 길찾기가 바로 연결됩니다.
        </p>
      </header>

      {/* 1-Tap Quick Presets for First-Time Users */}
      <section aria-label="빠른 코스 선택" className="mb-5">
        <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
          {QUICK_PRESETS.map(preset => {
            const selected =
              companion === preset.companion &&
              transport === preset.transport &&
              availableHours === preset.availableHours &&
              theme === preset.theme;
            return (
              <button
                key={preset.id}
                type="button"
                onClick={() => applyPreset(preset)}
                className={cn(
                  'rounded-xl border p-3.5 text-left transition-all',
                  selected
                    ? 'border-zinc-900 bg-zinc-900 text-white shadow-sm dark:border-white dark:bg-white dark:text-zinc-900'
                    : 'border-zinc-200 bg-white text-zinc-900 hover:border-zinc-300 hover:bg-zinc-50 dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-100'
                )}
              >
                <p className="text-xs font-bold">{preset.label}</p>
                <p
                  className={cn(
                    'mt-0.5 text-[11px]',
                    selected ? 'text-zinc-300 dark:text-zinc-600' : 'text-zinc-500'
                  )}
                >
                  {preset.sub}
                </p>
              </button>
            );
          })}
        </div>
      </section>

      {/* Detailed Filter Controls */}
      <Card aria-label="퀘스트 조건 선택" className="mb-8 p-5 sm:p-6">
        <div className="mb-4 flex items-center gap-2 text-xs font-semibold text-zinc-500">
          <SlidersHorizontal className="h-3.5 w-3.5" />내 조건에 맞게 직접 고르기
        </div>
        <div className="grid grid-cols-1 gap-5 md:grid-cols-2">
          <div>
            <p className="mb-2 text-xs font-semibold text-zinc-500 dark:text-zinc-400">권역</p>
            <div className="flex flex-wrap gap-2">
              {['경기광주·남한산성', '전체'].map(option => (
                <button
                  key={option}
                  type="button"
                  onClick={() => setRegion(option)}
                  className={cn(
                    'rounded-lg px-3.5 py-2 text-xs font-semibold transition-colors',
                    region === option
                      ? 'bg-zinc-900 text-white dark:bg-white dark:text-zinc-900'
                      : 'bg-zinc-100 text-zinc-700 hover:bg-zinc-200 dark:bg-zinc-800 dark:text-zinc-300'
                  )}
                >
                  {option}
                </button>
              ))}
            </div>
          </div>

          <div>
            <p className="mb-2 text-xs font-semibold text-zinc-500 dark:text-zinc-400">
              누구와 가나요?
            </p>
            <div className="flex flex-wrap gap-2">
              {COMPANION_OPTIONS.map(option => (
                <button
                  key={option.value}
                  type="button"
                  onClick={() => setCompanion(option.value)}
                  className={cn(
                    'rounded-lg px-3.5 py-2 text-xs font-semibold transition-colors',
                    companion === option.value
                      ? 'bg-zinc-900 text-white dark:bg-white dark:text-zinc-900'
                      : 'bg-zinc-100 text-zinc-700 hover:bg-zinc-200 dark:bg-zinc-800 dark:text-zinc-300'
                  )}
                >
                  {option.label}
                </button>
              ))}
            </div>
          </div>

          <div>
            <p className="mb-2 text-xs font-semibold text-zinc-500 dark:text-zinc-400">이동 수단</p>
            <div className="flex flex-wrap gap-2">
              {TRANSPORT_OPTIONS.map(option => (
                <button
                  key={option.value}
                  type="button"
                  onClick={() => setTransport(option.value)}
                  className={cn(
                    'rounded-lg px-3.5 py-2 text-xs font-semibold transition-colors',
                    transport === option.value
                      ? 'bg-zinc-900 text-white dark:bg-white dark:text-zinc-900'
                      : 'bg-zinc-100 text-zinc-700 hover:bg-zinc-200 dark:bg-zinc-800 dark:text-zinc-300'
                  )}
                >
                  {option.label}
                </button>
              ))}
            </div>
          </div>

          <div>
            <p className="mb-2 text-xs font-semibold text-zinc-500 dark:text-zinc-400">
              쓸 수 있는 시간
            </p>
            <div className="flex flex-wrap gap-2">
              {HOUR_OPTIONS.map(hours => (
                <button
                  key={hours}
                  type="button"
                  onClick={() => setAvailableHours(hours)}
                  className={cn(
                    'rounded-lg px-3.5 py-2 text-xs font-semibold transition-colors',
                    availableHours === hours
                      ? 'bg-zinc-900 text-white dark:bg-white dark:text-zinc-900'
                      : 'bg-zinc-100 text-zinc-700 hover:bg-zinc-200 dark:bg-zinc-800 dark:text-zinc-300'
                  )}
                >
                  {hours}시간 코스
                </button>
              ))}
            </div>
          </div>
        </div>

        <div className="mt-5 border-t border-zinc-100 pt-4 dark:border-zinc-800">
          <p className="mb-2 text-xs font-semibold text-zinc-500 dark:text-zinc-400">분위기·테마</p>
          <div className="flex flex-wrap gap-2">
            {THEME_OPTIONS.map(option => (
              <button
                key={option.value}
                type="button"
                onClick={() => setTheme(option.value)}
                className={cn(
                  'rounded-lg px-3.5 py-2 text-xs font-semibold transition-colors',
                  theme === option.value
                    ? 'bg-zinc-900 text-white dark:bg-white dark:text-zinc-900'
                    : 'bg-zinc-100 text-zinc-700 hover:bg-zinc-200 dark:bg-zinc-800 dark:text-zinc-300'
                )}
              >
                {option.label}
              </button>
            ))}
          </div>
        </div>
      </Card>

      {/* Quest Results */}
      <section aria-busy={loading} aria-label="추천 주말 퀘스트 목록">
        {loading ? (
          <Card role="status" className="py-16 text-center text-sm text-zinc-500">
            조건에 맞는 실제 코스를 조합하고 있어요...
          </Card>
        ) : error ? (
          <Card role="alert" className="border-red-200 p-8 text-center dark:border-red-900">
            <p className="text-sm font-semibold text-red-600 dark:text-red-400">{error}</p>
            <Button
              type="button"
              variant="default"
              size="sm"
              className="mt-4"
              onClick={() => void fetchQuests()}
            >
              다시 불러오기
            </Button>
          </Card>
        ) : quests.length === 0 ? (
          <Card className="p-10 text-center">
            <h2 className="text-base font-bold text-zinc-900 dark:text-white">
              조건에 맞는 장소를 준비 중입니다
            </h2>
            <p className="mt-2 text-sm text-zinc-500">
              권역을 &ldquo;전체&rdquo;로 바꾸거나 플레이 지도에서 주변 장소를 직접 둘러보세요.
            </p>
            <Link
              to="/nft/map"
              className={cn(buttonVariants({ variant: 'default', size: 'sm' }), 'mt-5')}
            >
              플레이 지도 열기
            </Link>
          </Card>
        ) : (
          <div className="space-y-6">
            {quests.map((quest, qIdx) => {
              const isActive = activeQuestId === quest.id;
              const completedCount = quest.stops.filter(s => s.alreadyCollected).length;
              const totalStops = quest.stops.length;
              const progressPct =
                totalStops > 0 ? Math.round((completedCount / totalStops) * 100) : 0;

              return (
                <Card key={quest.id} className="overflow-hidden p-6">
                  <div className="flex flex-wrap items-start justify-between gap-4 border-b border-zinc-100 pb-5 dark:border-zinc-800">
                    <div>
                      <div className="mb-2 flex flex-wrap items-center gap-2">
                        <Badge variant="default">코스 {qIdx + 1}</Badge>
                        {quest.constraintChecksPassed && (
                          <Badge variant="success">동선·시간 검증됨</Badge>
                        )}
                        {quest.replacedStopCount > 0 && (
                          <Badge variant="warning">
                            가까운 장소로 자동 보정 {quest.replacedStopCount}건
                          </Badge>
                        )}
                      </div>
                      <h2 className="text-lg font-extrabold tracking-tight text-zinc-950 dark:text-white sm:text-xl">
                        {quest.title}
                      </h2>
                      <p className="mt-1 text-sm text-zinc-500 dark:text-zinc-400">
                        {quest.subtitle}
                      </p>
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                      <Button
                        type="button"
                        variant={isActive ? 'secondary' : 'default'}
                        size="sm"
                        onClick={() => toggleChallenge(quest.id)}
                      >
                        {isActive
                          ? `도전 중 (${completedCount}/${totalStops})`
                          : '이 코스 도전하기'}
                      </Button>
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        onClick={() => void handleCopyCourse(quest)}
                      >
                        <Share2 className="h-3.5 w-3.5" />
                        {copiedQuestId === quest.id ? '복사됨!' : '코스 공유'}
                      </Button>
                      <Link
                        to="/nft/map"
                        className={buttonVariants({ variant: 'accent', size: 'sm' })}
                      >
                        <MapPin className="h-3.5 w-3.5" />
                        지도에서 인증
                      </Link>
                    </div>
                  </div>

                  {isActive && (
                    <div className="mt-4 rounded-xl bg-emerald-50/70 p-3.5 dark:bg-emerald-950/30">
                      <div className="h-2 w-full overflow-hidden rounded-full bg-emerald-100 dark:bg-emerald-900/50">
                        <div
                          className="h-full bg-emerald-600 transition-all"
                          style={{ width: `${progressPct}%` }}
                        />
                      </div>
                      <p className="mt-2 text-xs font-semibold text-emerald-800 dark:text-emerald-300">
                        진행률 {completedCount}/{totalStops} ({progressPct}%) — 각 장소에 도착해 GPS
                        방문 인증을 완료해보세요!
                      </p>
                    </div>
                  )}

                  {/* Vertical Timeline Ordered Stops */}
                  <ol className="mt-6 space-y-4">
                    {quest.stops.map((stop, sIdx) => {
                      const rarity = RARITY_STYLES[stop.rarity] || RARITY_STYLES.COMMON;
                      const kakaoDirectionsUrl = `https://map.kakao.com/link/to/${encodeURIComponent(
                        stop.name
                      )},${stop.latitude},${stop.longitude}`;
                      const isLast = sIdx === quest.stops.length - 1;

                      return (
                        <li key={`${quest.id}-${stop.locationId}`} className="relative flex gap-4">
                          {/* Timeline Column */}
                          <div className="flex flex-col items-center">
                            <div
                              className={cn(
                                'flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-xs font-bold',
                                stop.alreadyCollected
                                  ? 'bg-emerald-600 text-white'
                                  : 'bg-zinc-900 text-white dark:bg-zinc-100 dark:text-zinc-900'
                              )}
                            >
                              {stop.alreadyCollected ? (
                                <CheckCircle2 className="h-4 w-4" />
                              ) : (
                                stop.order
                              )}
                            </div>
                            {!isLast && (
                              <div className="mt-1.5 w-px flex-1 bg-zinc-200 dark:bg-zinc-800" />
                            )}
                          </div>

                          {/* Stop Card Body */}
                          <div className="flex-1 rounded-xl border border-zinc-200/80 bg-zinc-50/70 p-4 dark:border-zinc-800 dark:bg-zinc-800/40">
                            <div className="flex flex-wrap items-center gap-2">
                              <h3 className="text-base font-bold text-zinc-950 dark:text-white">
                                {stop.name}
                              </h3>
                              <Badge variant={rarity.variant}>{rarity.label} 배지</Badge>
                              <span className="text-xs font-semibold text-emerald-700 dark:text-emerald-400">
                                +{stop.pointReward}P
                              </span>
                              {stop.alreadyCollected && <Badge variant="success">방문 완료</Badge>}
                            </div>

                            {stop.description && (
                              <p className="mt-1.5 text-sm leading-6 text-zinc-600 dark:text-zinc-300">
                                {stop.description}
                              </p>
                            )}

                            <p className="mt-2.5 rounded-lg border border-zinc-200/80 bg-white px-3 py-2 text-xs font-medium text-zinc-700 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-200">
                              현장 미션: {stop.missionPrompt}
                            </p>

                            <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
                              <p className="inline-flex items-center gap-1.5 text-xs text-zinc-500 dark:text-zinc-400">
                                <Clock className="h-3.5 w-3.5" />
                                {stop.travelMinutesFromPrevious > 0
                                  ? `이동 약 ${stop.travelMinutesFromPrevious}분 · `
                                  : ''}
                                추천 체류 {stop.estimatedStayMinutes}분 · 인증 반경{' '}
                                {Math.round(stop.collectRadius)}m
                              </p>
                              <a
                                href={kakaoDirectionsUrl}
                                target="_blank"
                                rel="noopener noreferrer"
                                className={buttonVariants({ variant: 'outline', size: 'sm' })}
                              >
                                <Navigation className="h-3.5 w-3.5 text-emerald-600" />
                                카카오맵 길찾기
                              </a>
                            </div>
                          </div>
                        </li>
                      );
                    })}
                  </ol>
                </Card>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
};

export default Quests;
