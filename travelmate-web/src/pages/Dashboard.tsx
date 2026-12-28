import React, { useState, useEffect, useCallback, useRef } from 'react';
import { motion } from 'framer-motion';
import { locationService, TravelMate, Location } from '../services/locationService';
import { chatService } from '../services/chatService';
import { useNavigate } from 'react-router-dom';
import { useToast } from '../components/Toast';
import { getErrorMessage, logError } from '../utils/errorHandler';
import AdBanner from '../components/ads/AdBanner';
import { MatchCardSkeleton, ListItemSkeleton, SkeletonList } from '../components/SkeletonLoader';
import {
  Bell,
  Compass,
  Handshake,
  Loader2,
  MapPin,
  MessageCircle,
  Plus,
  Radio,
  RefreshCw,
  Search,
  SlidersHorizontal,
  Sparkles,
  Trophy,
  User,
  Users,
  type LucideIcon,
} from 'lucide-react';
import { Badge } from '../components/ui/badge';
import { Button } from '../components/ui/button';
import { Card } from '../components/ui/card';
import { cn } from '../lib/utils';
import { usePullToRefresh } from '../hooks/usePullToRefresh';
import ShareButton from '../components/ShareButton';
import QuickOnboardingModal, {
  QuickOnboardingPreferences,
  getQuickOnboardingPreferences,
  hasCompletedQuickOnboarding,
} from '../components/QuickOnboardingModal';

const DASHBOARD_MOODS = [
  '여행 중',
  '맛집 탐방',
  '산 좋아',
  '인생샷 찍기',
  '카페 투어',
  '문화 체험',
];

const fadeInUp = {
  initial: { opacity: 0, y: 20 },
  animate: { opacity: 1, y: 0 },
  transition: { duration: 0.5 },
};

const staggerContainer = {
  animate: {
    transition: {
      staggerChildren: 0.1,
    },
  },
};

const Dashboard: React.FC = () => {
  const navigate = useNavigate();
  const toast = useToast();
  const [nearbyUsers, setNearbyUsers] = useState<TravelMate[]>([]);
  const [isDiscovering, setIsDiscovering] = useState(false);
  const [isInitialLoading, setIsInitialLoading] = useState(true);
  const [currentMood, setCurrentMood] = useState(() => {
    const saved = getQuickOnboardingPreferences();
    const matched = saved?.styles.find(style => DASHBOARD_MOODS.includes(style));
    return matched || '여행 중';
  });
  const [isOnboardingOpen, setIsOnboardingOpen] = useState(() => !hasCompletedQuickOnboarding());
  const [discoveryCount, setDiscoveryCount] = useState(0);
  const [currentLocation, setCurrentLocation] = useState<Location | null>(null);
  const [searchRadius, setSearchRadius] = useState(5);
  const [isLocationEnabled, setIsLocationEnabled] = useState(false);
  const [userName] = useState(() => {
    const savedName = localStorage.getItem('userName');
    return savedName || '여행러';
  });

  // 풀투리프레시를 위한 컨테이너 ref
  const mainContainerRef = useRef<HTMLDivElement>(null);

  const moods = DASHBOARD_MOODS;

  const handleOnboardingComplete = useCallback(
    (prefs: QuickOnboardingPreferences) => {
      const matchedMood = prefs.styles.find(style => DASHBOARD_MOODS.includes(style));
      if (matchedMood) {
        setCurrentMood(matchedMood);
      }
      setIsOnboardingOpen(false);
      toast.success(
        matchedMood
          ? `'${matchedMood}' 취향이 반영되었어요! 맞춤 동행을 찾아보세요.`
          : '여행 취향이 저장되었어요! 맞춤 동행을 찾아보세요.'
      );
    },
    [toast]
  );

  const handleOnboardingExploreGroups = useCallback(
    (query: string) => {
      navigate(query ? `/groups?q=${encodeURIComponent(query)}` : '/groups');
    },
    [navigate]
  );

  useEffect(() => {
    initializeLocation();
  }, []);

  const initializeLocation = async () => {
    setIsInitialLoading(true);
    try {
      const location = await locationService.getCurrentLocation();
      setCurrentLocation(location);

      const DEFAULT_LAT = 37.5665;
      const DEFAULT_LNG = 126.978;
      const EPSILON = 0.0001;

      const isDefaultLocation =
        Math.abs(location.latitude - DEFAULT_LAT) < EPSILON &&
        Math.abs(location.longitude - DEFAULT_LNG) < EPSILON;

      setIsLocationEnabled(!isDefaultLocation);
    } finally {
      setIsInitialLoading(false);
    }
  };

  const discoverNearbyMates = useCallback(async () => {
    if (isDiscovering) return;

    setIsDiscovering(true);
    setDiscoveryCount(prev => prev + 1);

    try {
      const mates = await locationService.findNearbyTravelMates(searchRadius);

      const enhancedMates = mates.map(mate => {
        if (mate.mood === currentMood) {
          return { ...mate, matchScore: Math.min(99, mate.matchScore + 10) };
        }
        return mate;
      });

      setNearbyUsers(enhancedMates.sort((a, b) => b.matchScore - a.matchScore));
    } catch (error) {
      logError('Dashboard.discoverNearbyMates', error);
      toast.error(getErrorMessage(error));
    } finally {
      setTimeout(() => {
        setIsDiscovering(false);
      }, 2000);
    }
  }, [isDiscovering, searchRadius, currentMood, toast]);

  // 풀투리프레시: 주변 메이트 재탐색
  const { isPulling, pullDistance, isRefreshing } = usePullToRefresh(mainContainerRef, {
    onRefresh: discoverNearbyMates,
    threshold: 60,
  });

  const startChat = (mate: TravelMate) => {
    const room = chatService.createChatRoom(mate.name, mate.id);
    navigate(`/chat/${room.id}`);
  };

  const sendGreeting = (mate: TravelMate) => {
    toast.success(`${mate.name}님에게 인사를 보냈습니다!`);
  };

  const requestLocationPermission = async () => {
    await initializeLocation();
  };

  const setManualLocation = async () => {
    const gwangjuLocation = {
      latitude: 37.4138,
      longitude: 127.2557,
      address: '경기도 광주시 (수동 설정)',
    };

    try {
      const API_BASE_URL = process.env.REACT_APP_API_URL || 'http://localhost:8080/api';
      const response = await fetch(
        `${API_BASE_URL}/location/address?lat=${gwangjuLocation.latitude}&lng=${gwangjuLocation.longitude}`
      );

      if (response.ok) {
        const data = await response.json();
        if (data && data.documents && data.documents.length > 0) {
          const doc = data.documents[0];
          if (doc.road_address && doc.road_address.address_name) {
            gwangjuLocation.address = doc.road_address.address_name;
          } else if (doc.address && doc.address.address_name) {
            gwangjuLocation.address = doc.address.address_name;
          }
        }
      }
    } catch {
      // 주소 조회 실패시 기본 주소 사용
    }

    setCurrentLocation(gwangjuLocation);
    setIsLocationEnabled(true);
  };

  const getTimeGreeting = () => {
    const hour = new Date().getHours();
    if (hour < 12) return '좋은 아침이에요';
    if (hour < 18) return '좋은 오후예요';
    return '좋은 저녁이에요';
  };

  // Avatar component with fallback
  const Avatar = ({ name, image, size = 72 }: { name: string; image?: string; size?: number }) => {
    const initials = name.charAt(0).toUpperCase();

    if (image) {
      return (
        <img
          src={image}
          alt={`${name}의 프로필 사진`}
          className="rounded-full object-cover border border-zinc-200 dark:border-zinc-700"
          style={{ width: size, height: size }}
          onError={e => {
            e.currentTarget.style.display = 'none';
            e.currentTarget.nextElementSibling?.classList.remove('hidden');
          }}
        />
      );
    }

    return (
      <div
        className="flex items-center justify-center rounded-full bg-zinc-900 text-white font-bold dark:bg-zinc-100 dark:text-zinc-900"
        style={{ width: size, height: size, fontSize: size * 0.4 }}
        aria-label={`${name}의 프로필`}
      >
        {initials}
      </div>
    );
  };

  const quickActions: { label: string; icon: LucideIcon; path: string }[] = [
    { label: '그룹 만들기', icon: Plus, path: '/groups/create' },
    { label: '그룹 찾기', icon: Search, path: '/groups' },
    { label: '채팅방', icon: MessageCircle, path: '/chat' },
    { label: '내 프로필', icon: User, path: '/profile' },
    { label: '매칭', icon: Handshake, path: '/matching' },
    { label: 'AI 추천', icon: Sparkles, path: '/ai' },
    { label: '리더보드', icon: Trophy, path: '/leaderboard' },
    { label: '알림 설정', icon: Bell, path: '/settings/notifications' },
  ];

  const stats: { label: string; value: number; icon: LucideIcon }[] = [
    { label: '발견된 메이트', value: nearbyUsers.length, icon: Users },
    { label: '온라인', value: nearbyUsers.filter(u => u.isOnline).length, icon: Radio },
    { label: '탐색 횟수', value: discoveryCount, icon: Compass },
  ];

  return (
    <div className="min-h-[calc(100vh-68px)] bg-[#f8f8f7] dark:bg-zinc-950">
      {/* Main Content */}
      <div ref={mainContainerRef} className="max-w-5xl mx-auto px-5 sm:px-8 py-8">
        {/* Pull-to-refresh 인디케이터 */}
        {(isPulling || isRefreshing) && (
          <div
            className="flex items-center justify-center py-3 transition-all duration-200"
            style={{ height: isPulling ? Math.min(pullDistance, 60) : 48, overflow: 'hidden' }}
            aria-live="polite"
          >
            <div
              className={`flex items-center gap-2 text-sm text-zinc-700 dark:text-zinc-300 font-medium ${isRefreshing ? 'animate-pulse' : ''}`}
            >
              <RefreshCw
                className={`w-5 h-5 ${isRefreshing ? 'animate-spin' : ''}`}
                style={{
                  transform:
                    isPulling && !isRefreshing
                      ? `rotate(${Math.min(pullDistance * 3, 180)}deg)`
                      : undefined,
                }}
                aria-hidden="true"
              />
              <span>
                {isRefreshing
                  ? '새로고침 중...'
                  : pullDistance >= 30
                    ? '놓으면 새로고침'
                    : '당겨서 새로고침'}
              </span>
            </div>
          </div>
        )}
        {/* Top Action Bar */}
        <div className="flex flex-wrap items-center justify-end gap-2 mb-6">
          <Button
            type="button"
            variant="outline"
            onClick={() => setIsOnboardingOpen(true)}
            className="min-h-[44px]"
          >
            <SlidersHorizontal className="h-4 w-4" aria-hidden="true" />
            <span>취향 설정</span>
          </Button>
          <ShareButton
            title="Fryndo — 30초 만에 취향 맞는 여행 동행자 찾기"
            text="혼자 떠나기 아쉬울 때, Fryndo에서 여행 스타일이 맞는 동행자와 소그룹을 찾아보세요!"
            url={`${typeof window !== 'undefined' ? window.location.origin : 'https://fryndo.com'}/groups`}
            utmCampaign="dashboard_invite"
            size="sm"
            variant="button"
          />
        </div>

        {/* Header */}
        <motion.header
          className="mb-10"
          initial={{ opacity: 0, y: -12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.4 }}
        >
          <p className="text-base text-zinc-600 dark:text-zinc-400 mb-1">{getTimeGreeting()},</p>
          <h1 className="text-3xl md:text-4xl font-bold tracking-tight text-zinc-950 dark:text-white mb-2">
            {userName}님!
          </h1>
          <p className="text-zinc-600 dark:text-zinc-400">오늘도 멋진 여행을 만들어보세요</p>
        </motion.header>

        {/* Stats Grid */}
        <motion.section
          className="grid grid-cols-1 md:grid-cols-3 gap-4 mb-8"
          variants={staggerContainer}
          initial="initial"
          animate="animate"
          aria-label="통계 요약"
        >
          {stats.map(stat => (
            <motion.div key={stat.label} variants={fadeInUp}>
              <Card className="p-5">
                <div className="flex items-center gap-4">
                  <div className="w-12 h-12 rounded-xl bg-zinc-100 dark:bg-zinc-800 flex items-center justify-center">
                    <stat.icon
                      className="h-5 w-5 text-zinc-700 dark:text-zinc-300"
                      aria-hidden="true"
                    />
                  </div>
                  <div>
                    <div className="text-2xl font-bold text-zinc-950 dark:text-white">
                      {stat.value}
                    </div>
                    <div className="text-sm text-zinc-600 dark:text-zinc-400">{stat.label}</div>
                  </div>
                </div>
              </Card>
            </motion.div>
          ))}
        </motion.section>

        {/* Location Card */}
        <motion.section className="mb-8" {...fadeInUp} transition={{ delay: 0.2 }}>
          {isInitialLoading ? (
            <ListItemSkeleton />
          ) : (
            currentLocation && (
              <Card className="p-6">
                <div className="flex flex-col md:flex-row md:items-start gap-4">
                  <div className="w-12 h-12 rounded-xl bg-zinc-100 dark:bg-zinc-800 flex items-center justify-center flex-shrink-0">
                    <MapPin
                      className="h-5 w-5 text-zinc-700 dark:text-zinc-300"
                      aria-hidden="true"
                    />
                  </div>
                  <div className="flex-1">
                    <Badge variant={isLocationEnabled ? 'success' : 'warning'} className="mb-2">
                      {isLocationEnabled ? '실제 GPS 위치' : '기본 위치 사용 중'}
                    </Badge>
                    <div className="text-zinc-950 dark:text-white font-medium mb-2">
                      {currentLocation.address ||
                        `${currentLocation.latitude.toFixed(4)}, ${currentLocation.longitude.toFixed(4)}`}
                    </div>
                    <div className="text-xs text-zinc-600 dark:text-zinc-400 font-mono mb-3">
                      {currentLocation.latitude.toFixed(6)}, {currentLocation.longitude.toFixed(6)}
                    </div>
                    <div className="flex items-center gap-3 mb-4">
                      <label
                        htmlFor="radius-select"
                        className="text-sm text-zinc-700 dark:text-zinc-300"
                      >
                        검색 반경:
                      </label>
                      <select
                        id="radius-select"
                        value={searchRadius}
                        onChange={e => setSearchRadius(Number(e.target.value))}
                        className="px-4 py-2 bg-white dark:bg-zinc-900 border border-zinc-300 dark:border-zinc-700 rounded-xl text-sm text-zinc-950 dark:text-white focus:outline-none focus:ring-2 focus:ring-zinc-900 dark:focus:ring-zinc-100"
                      >
                        <option value={1}>1km 이내</option>
                        <option value={3}>3km 이내</option>
                        <option value={5}>5km 이내</option>
                        <option value={10}>10km 이내</option>
                        <option value={20}>20km 이내</option>
                      </select>
                    </div>
                    {!isLocationEnabled && (
                      <>
                        <p className="text-sm text-zinc-600 dark:text-zinc-400 mb-3">
                          더 정확한 위치를 원하시면 브라우저에서 위치 권한을 허용해주세요
                        </p>
                        <div className="flex flex-wrap gap-3">
                          <Button size="sm" onClick={requestLocationPermission}>
                            <MapPin className="h-4 w-4" aria-hidden="true" />
                            위치 권한 요청
                          </Button>
                          <Button size="sm" variant="outline" onClick={setManualLocation}>
                            경기광주로 설정
                          </Button>
                        </div>
                      </>
                    )}
                  </div>
                </div>
              </Card>
            )
          )}
        </motion.section>

        {/* Discovery Section */}
        <motion.section className="mb-8" {...fadeInUp} transition={{ delay: 0.3 }}>
          <Card className="p-6 sm:p-8">
            <h2 className="text-xl font-bold text-center text-zinc-950 dark:text-white mb-6">
              여행 메이트 발견하기
            </h2>

            {/* Mood Selector */}
            <fieldset className="mb-8">
              <legend className="w-full text-center text-sm text-zinc-700 dark:text-zinc-300 font-medium mb-4">
                현재 나의 여행 기분
              </legend>
              <div
                className="flex flex-wrap justify-center gap-2"
                role="radiogroup"
                aria-label="여행 기분 선택"
              >
                {moods.map(mood => (
                  <button
                    key={mood}
                    className={cn(
                      'min-h-[40px] px-4 py-2 rounded-full text-sm font-medium transition-colors border focus:outline-none focus-visible:ring-2 focus-visible:ring-zinc-900 focus-visible:ring-offset-2',
                      currentMood === mood
                        ? 'bg-zinc-900 text-white border-zinc-900 dark:bg-white dark:text-zinc-900 dark:border-white'
                        : 'bg-white text-zinc-700 border-zinc-200 hover:bg-zinc-50 dark:bg-zinc-900 dark:text-zinc-300 dark:border-zinc-700 dark:hover:bg-zinc-800'
                    )}
                    onClick={() => setCurrentMood(mood)}
                    role="radio"
                    aria-checked={currentMood === mood}
                  >
                    {mood}
                  </button>
                ))}
              </div>
            </fieldset>

            {/* Radar Animation */}
            <div className="flex flex-col items-center">
              <div
                className={`relative w-40 h-40 mb-8 ${isDiscovering ? 'animate-pulse' : ''}`}
                aria-hidden="true"
              >
                <div className="absolute inset-0 rounded-full border border-zinc-200 dark:border-zinc-700" />
                <div className="absolute inset-4 rounded-full border border-zinc-300 dark:border-zinc-600" />
                <div className="absolute inset-8 rounded-full border border-zinc-400/70 dark:border-zinc-500" />
                <div className="absolute inset-0 flex items-center justify-center">
                  <div
                    className={`w-5 h-5 rounded-full bg-emerald-600 ${isDiscovering ? 'animate-ping' : ''}`}
                  />
                </div>
                {isDiscovering && (
                  <div
                    className="absolute top-1/2 left-1/2 w-px h-1/2 bg-zinc-900/60 dark:bg-white/60 origin-bottom"
                    style={{ animation: 'spin 2s linear infinite' }}
                  />
                )}
              </div>

              <Button
                size="lg"
                className="discovery-btn rounded-full px-8"
                onClick={discoverNearbyMates}
                disabled={isDiscovering}
                aria-busy={isDiscovering}
              >
                {isDiscovering ? (
                  <>
                    <Loader2 className="w-5 h-5 animate-spin" aria-hidden="true" />
                    <span>탐색 중...</span>
                  </>
                ) : (
                  <>
                    <RefreshCw className="w-5 h-5" aria-hidden="true" />
                    <span>주변 메이트 발견하기</span>
                  </>
                )}
              </Button>

              <p className="text-zinc-600 dark:text-zinc-400 text-sm mt-4 text-center">
                실시간 위치 기반으로 가까운 여행 메이트를 찾아드립니다
              </p>
            </div>
          </Card>
        </motion.section>

        {/* Nearby Users - Discovering skeleton */}
        {isDiscovering && nearbyUsers.length === 0 && (
          <motion.section className="mb-8" {...fadeInUp} transition={{ delay: 0.4 }}>
            <div className="flex items-center gap-3 mb-6">
              <h2 className="text-xl font-bold text-zinc-950 dark:text-white">
                여행 메이트 탐색 중...
              </h2>
            </div>
            <SkeletonList
              count={4}
              skeleton={<MatchCardSkeleton />}
              className="grid grid-cols-1 lg:grid-cols-2 gap-6"
            />
          </motion.section>
        )}

        {/* Nearby Users */}
        {nearbyUsers.length > 0 ? (
          <motion.section
            className="mb-8"
            {...fadeInUp}
            transition={{ delay: 0.4 }}
            aria-label="발견된 여행 메이트 목록"
          >
            <div className="flex items-center gap-3 mb-6">
              <h2 className="text-xl font-bold text-zinc-950 dark:text-white">
                발견된 여행 메이트
              </h2>
              <Badge variant="default">{nearbyUsers.length}명</Badge>
            </div>
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-4" role="list">
              {nearbyUsers.map(user => (
                <motion.article
                  key={user.id}
                  className="rounded-2xl border border-zinc-200/90 bg-white p-6 shadow-[0_1px_2px_rgba(0,0,0,0.03)] transition-shadow hover:shadow-md dark:border-zinc-800 dark:bg-zinc-900"
                  role="listitem"
                >
                  <div className="flex gap-4 mb-4">
                    <Avatar name={user.name} image={user.profileImage} size={64} />
                    <div className="flex-1">
                      <div className="flex items-center gap-2 mb-1">
                        <h4 className="text-lg font-bold text-zinc-950 dark:text-white">
                          {user.name}
                        </h4>
                        <span className="text-sm text-zinc-600 dark:text-zinc-400">
                          {user.age}세
                        </span>
                        <span
                          className={`w-2.5 h-2.5 rounded-full ml-auto ${user.isOnline ? 'bg-emerald-500' : 'bg-zinc-300 dark:bg-zinc-600'}`}
                          aria-label={user.isOnline ? '온라인' : '오프라인'}
                        />
                      </div>
                      <p className="text-zinc-800 dark:text-zinc-200 font-medium mb-1">
                        {user.mood}
                      </p>
                      <p className="text-sm text-zinc-600 dark:text-zinc-400 flex items-center gap-1">
                        <MapPin className="h-3.5 w-3.5" aria-hidden="true" />
                        {user.distance}km · {user.travelStyle}
                      </p>
                    </div>
                  </div>

                  <div className="flex flex-wrap gap-2 mb-3">
                    {user.interests.slice(0, 3).map((interest, idx) => (
                      <Badge key={idx} variant="secondary">
                        #{interest}
                      </Badge>
                    ))}
                  </div>

                  <p className="text-sm text-zinc-600 dark:text-zinc-400 mb-4">{user.bio}</p>

                  <div className="mb-4">
                    <div className="flex justify-between items-center mb-2">
                      <span className="text-sm text-zinc-700 dark:text-zinc-300">매칭도</span>
                      <span className="text-zinc-950 dark:text-white font-bold">
                        {user.matchScore}%
                      </span>
                    </div>
                    <div className="h-2 bg-zinc-100 dark:bg-zinc-800 rounded-full overflow-hidden">
                      <div
                        className="h-full bg-emerald-600 rounded-full transition-all duration-500"
                        style={{ width: `${user.matchScore}%` }}
                      />
                    </div>
                  </div>

                  <div className="flex gap-3">
                    <Button
                      className="flex-1"
                      onClick={() => startChat(user)}
                      aria-label={`${user.name}님과 채팅 시작`}
                    >
                      <MessageCircle className="h-4 w-4" aria-hidden="true" />
                      채팅 시작
                    </Button>
                    <Button
                      variant="outline"
                      className="flex-1"
                      onClick={() => sendGreeting(user)}
                      aria-label={`${user.name}님에게 인사하기`}
                    >
                      인사하기
                    </Button>
                  </div>
                </motion.article>
              ))}
            </div>
          </motion.section>
        ) : discoveryCount > 0 && !isDiscovering ? (
          <motion.div className="mb-8" {...fadeInUp} transition={{ delay: 0.4 }}>
            <Card className="text-center py-14 px-6">
              <div className="w-14 h-14 mx-auto mb-5 rounded-full bg-zinc-100 dark:bg-zinc-800 flex items-center justify-center">
                <Users className="h-6 w-6 text-zinc-700 dark:text-zinc-300" aria-hidden="true" />
              </div>
              <h3 className="text-lg font-bold text-zinc-950 dark:text-white mb-2">
                주변에 여행 메이트가 없어요
              </h3>
              <p className="text-zinc-600 dark:text-zinc-400 mb-6">
                검색 반경을 넓히거나 다른 시간에 다시 시도해보세요
              </p>
              <Button className="rounded-full" onClick={discoverNearbyMates}>
                <RefreshCw className="h-4 w-4" aria-hidden="true" />
                다시 검색하기
              </Button>
            </Card>
          </motion.div>
        ) : null}

        {/* Ad Banner */}
        <div className="mb-8">
          <AdBanner adSlot="DASHBOARD_BOTTOM" adFormat="horizontal" />
        </div>

        {/* Quick Actions */}
        <motion.nav {...fadeInUp} transition={{ delay: 0.5 }} aria-label="빠른 액션">
          <Card className="p-6 sm:p-8">
            <h2 className="text-xl font-bold text-zinc-950 dark:text-white mb-6">빠른 액션</h2>
            <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
              {quickActions.map(action => (
                <button
                  key={action.path}
                  className="group flex flex-col items-center gap-3 p-5 rounded-xl border border-zinc-200 bg-white hover:bg-zinc-50 transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-zinc-900 focus-visible:ring-offset-2 dark:border-zinc-800 dark:bg-zinc-900 dark:hover:bg-zinc-800"
                  onClick={() => navigate(action.path)}
                  aria-label={action.label}
                >
                  <span className="w-10 h-10 rounded-lg bg-zinc-100 dark:bg-zinc-800 flex items-center justify-center">
                    <action.icon
                      className="h-5 w-5 text-zinc-800 dark:text-zinc-200"
                      aria-hidden="true"
                    />
                  </span>
                  <span className="text-sm font-semibold text-zinc-800 dark:text-zinc-200">
                    {action.label}
                  </span>
                </button>
              ))}
            </div>
          </Card>
        </motion.nav>
      </div>

      <QuickOnboardingModal
        isOpen={isOnboardingOpen}
        onClose={() => setIsOnboardingOpen(false)}
        onComplete={handleOnboardingComplete}
        onExploreGroups={handleOnboardingExploreGroups}
      />
    </div>
  );
};

export default Dashboard;
