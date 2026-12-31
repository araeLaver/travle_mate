import React, { useState, useEffect, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Award,
  CheckCircle2,
  Coins,
  Compass,
  MapPin,
  Navigation,
  RefreshCw,
  Sparkles,
  Trophy,
} from 'lucide-react';
import { useToast } from '../components/Toast';
import { useGeolocation } from '../hooks/useGeolocation';
import { nftService } from '../services/nftService';
import { pointService } from '../services/pointService';
import SiteHeader from '../components/SiteHeader';
import { Badge } from '../components/ui/badge';
import { Button } from '../components/ui/button';
import { Card } from '../components/ui/card';
import {
  CollectibleLocationResponse,
  CollectNftResponse,
  PointBalanceResponse,
  Rarity,
  LocationCategory,
} from '../types';

const rarityConfig: Record<Rarity, { label: string; badgeClass: string }> = {
  COMMON: { label: '일반', badgeClass: 'bg-zinc-700 text-white border-transparent' },
  RARE: { label: '레어', badgeClass: 'bg-blue-600 text-white border-transparent' },
  EPIC: { label: '에픽', badgeClass: 'bg-violet-600 text-white border-transparent' },
  LEGENDARY: { label: '전설', badgeClass: 'bg-amber-500 text-white border-transparent' },
};

const categoryLabels: Record<LocationCategory, string> = {
  LANDMARK: '랜드마크',
  MUSEUM: '박물관',
  PARK: '공원',
  TEMPLE: '사찰',
  BEACH: '해변',
  MOUNTAIN: '산',
  HISTORIC: '유적지',
  CULTURAL: '문화',
  ENTERTAINMENT: '엔터테인먼트',
  FOOD: '맛집',
  SHOPPING: '쇼핑',
  NATURE: '자연',
  HIDDEN_GEM: '숨은 명소',
};

const NFTMap: React.FC = () => {
  const navigate = useNavigate();
  const toast = useToast();
  const {
    latitude,
    longitude,
    accuracy,
    error: geoError,
    loading: geoLoading,
    refresh,
  } = useGeolocation();

  const [nearbyLocations, setNearbyLocations] = useState<CollectibleLocationResponse[]>([]);
  const [pointBalance, setPointBalance] = useState<PointBalanceResponse | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [isCollecting, setIsCollecting] = useState<number | null>(null);
  const [searchRadius, setSearchRadius] = useState(5);
  const [selectedCategory, setSelectedCategory] = useState<LocationCategory | 'ALL'>('ALL');

  const loadPointBalance = useCallback(async () => {
    try {
      const balance = await pointService.getBalance();
      setPointBalance(balance);
    } catch {
      // 비로그인 시 조용히 처리
    }
  }, []);

  const loadNearbyLocations = useCallback(async () => {
    if (!latitude || !longitude) return;

    setIsLoading(true);
    try {
      const locations = await nftService.getNearbyLocations(latitude, longitude, searchRadius);
      setNearbyLocations(locations);
    } catch {
      toast.error('주변 장소를 불러오는데 실패했습니다.');
    } finally {
      setIsLoading(false);
    }
  }, [latitude, longitude, searchRadius, toast]);

  useEffect(() => {
    loadPointBalance();
  }, [loadPointBalance]);

  useEffect(() => {
    if (latitude && longitude) {
      loadNearbyLocations();
    }
  }, [latitude, longitude, searchRadius, loadNearbyLocations]);

  const handleCollect = async (location: CollectibleLocationResponse) => {
    if (!latitude || !longitude) {
      toast.error('현재 위치를 확인할 수 없습니다.');
      return;
    }

    if (location.isCollected) {
      toast.info('이미 수집한 장소입니다.');
      return;
    }

    setIsCollecting(location.id);
    try {
      const response: CollectNftResponse = await nftService.collectNft({
        locationId: location.id,
        latitude,
        longitude,
        gpsAccuracy: accuracy ?? undefined,
        isMockLocation: false,
      });

      if (response.success) {
        toast.success(response.message);

        if (response.unlockedAchievements && response.unlockedAchievements.length > 0) {
          response.unlockedAchievements.forEach(achievement => {
            toast.success(`업적 달성! ${achievement.name} (+${achievement.pointReward}P)`);
          });
        }

        loadPointBalance();
        loadNearbyLocations();
      } else {
        toast.error(response.message);
      }
    } catch {
      toast.error('방문 인증에 실패했습니다.');
    } finally {
      setIsCollecting(null);
    }
  };

  const formatDistance = (meters?: number) => {
    if (meters === undefined) return '거리 정보 없음';
    if (meters < 1000) {
      return `${Math.round(meters)}m`;
    }
    return `${(meters / 1000).toFixed(1)}km`;
  };

  const filteredLocations = nearbyLocations.filter(
    loc => selectedCategory === 'ALL' || loc.category === selectedCategory
  );

  const canCollect = (location: CollectibleLocationResponse) => {
    return (
      !location.isCollected &&
      location.distance !== undefined &&
      location.distance <= location.collectRadius
    );
  };

  if (geoLoading) {
    return (
      <div className="light-surface min-h-screen bg-[#f8f8f7] text-zinc-900">
        <SiteHeader maxWidthClass="max-w-4xl" />
        <div className="flex flex-col items-center justify-center py-32">
          <div className="mb-4 h-9 w-9 animate-spin rounded-full border-2 border-zinc-200 border-t-zinc-900" />
          <p className="text-sm text-zinc-600">현재 위치 정보를 가져오는 중...</p>
        </div>
      </div>
    );
  }

  if (geoError) {
    return (
      <div className="light-surface min-h-screen bg-[#f8f8f7] text-zinc-900">
        <SiteHeader maxWidthClass="max-w-4xl" />
        <div className="mx-auto flex max-w-md flex-col items-center justify-center px-5 py-28 text-center">
          <div className="mb-4 flex h-12 w-12 items-center justify-center rounded-xl bg-zinc-200/70 text-zinc-700">
            <MapPin className="h-6 w-6" />
          </div>
          <h2 className="text-xl font-bold text-zinc-950">위치 권한이 필요해요</h2>
          <p className="mt-2 text-sm leading-relaxed text-zinc-600">{geoError}</p>
          <Button onClick={refresh} className="mt-6 gap-2">
            <RefreshCw className="h-4 w-4" />
            위치 다시 확인
          </Button>
        </div>
      </div>
    );
  }

  return (
    <div className="light-surface min-h-screen bg-[#f8f8f7] pb-24 text-zinc-900">
      <SiteHeader maxWidthClass="max-w-4xl" />

      <main className="mx-auto max-w-4xl space-y-6 px-5 py-8 sm:px-8">
        {/* Page Header */}
        <header className="flex flex-col gap-3 border-b border-zinc-200/80 pb-6 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <p className="text-xs font-semibold uppercase tracking-wider text-zinc-500">Play Map</p>
            <h1 className="mt-1.5 text-2xl font-extrabold tracking-tight text-zinc-950">
              플레이 지도
            </h1>
            <p className="mt-1.5 text-sm text-zinc-600">
              현장 반경 안에 도착하면 GPS 인증으로 배지와 포인트를 바로 받을 수 있어요.
            </p>
          </div>
          <Button
            variant="outline"
            size="sm"
            onClick={() => navigate('/nft/collection')}
            className="w-fit gap-2"
          >
            <Award className="h-4 w-4" />내 배지 도감
          </Button>
        </header>

        {/* Point Balance + Current Location Row */}
        <div className="grid gap-4 sm:grid-cols-2">
          <Card className="flex items-center gap-4 p-4">
            <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-emerald-50 text-emerald-700">
              <Navigation className="h-5 w-5" />
            </div>
            <div className="min-w-0 flex-1">
              <p className="text-xs font-medium text-zinc-500">현재 GPS 위치</p>
              <p className="truncate font-mono text-sm font-semibold text-zinc-900">
                {latitude?.toFixed(5)}, {longitude?.toFixed(5)}
              </p>
              <p className="text-xs text-zinc-500">
                정확도 {accuracy ? `±${Math.round(accuracy)}m` : '측정 중'}
              </p>
            </div>
            <Button
              variant="outline"
              size="sm"
              onClick={refresh}
              aria-label="위치 새로고침"
              className="shrink-0"
            >
              <RefreshCw className="h-4 w-4" />
            </Button>
          </Card>

          <Card className="flex items-center gap-4 bg-zinc-900 p-4 text-white border-zinc-900">
            <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-white/10 text-amber-300">
              <Coins className="h-5 w-5" />
            </div>
            <div className="flex-1">
              <p className="text-xs text-zinc-400">보유 포인트</p>
              <p className="text-xl font-extrabold tracking-tight">
                {pointBalance ? pointBalance.totalPoints.toLocaleString() : '0'}
                <span className="ml-1 text-sm font-semibold text-zinc-400">P</span>
              </p>
            </div>
            <Button
              variant="secondary"
              size="sm"
              onClick={() => navigate('/points')}
              className="shrink-0"
            >
              내역
            </Button>
          </Card>
        </div>

        {/* Search Filters */}
        <Card className="p-4">
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="mb-1.5 block text-xs font-medium text-zinc-500">검색 반경</label>
              <select
                value={searchRadius}
                onChange={e => setSearchRadius(Number(e.target.value))}
                className="h-10 w-full rounded-lg border border-zinc-200 bg-white px-3 text-sm text-zinc-800 focus:border-zinc-400 focus:outline-none"
              >
                <option value={1}>1km 이내</option>
                <option value={3}>3km 이내</option>
                <option value={5}>5km 이내</option>
                <option value={10}>10km 이내</option>
                <option value={20}>20km 이내</option>
              </select>
            </div>
            <div>
              <label className="mb-1.5 block text-xs font-medium text-zinc-500">카테고리</label>
              <select
                value={selectedCategory}
                onChange={e => setSelectedCategory(e.target.value as LocationCategory | 'ALL')}
                className="h-10 w-full rounded-lg border border-zinc-200 bg-white px-3 text-sm text-zinc-800 focus:border-zinc-400 focus:outline-none"
              >
                <option value="ALL">전체 카테고리</option>
                {Object.entries(categoryLabels).map(([key, label]) => (
                  <option key={key} value={key}>
                    {label}
                  </option>
                ))}
              </select>
            </div>
          </div>
        </Card>

        {/* Locations Header */}
        <div className="flex items-center justify-between">
          <h2 className="text-base font-bold text-zinc-950">주변 수집 장소</h2>
          <Badge variant="secondary">{filteredLocations.length}곳</Badge>
        </div>

        {/* Locations List */}
        {isLoading ? (
          <div className="flex flex-col items-center justify-center py-16">
            <div className="mb-3 h-8 w-8 animate-spin rounded-full border-2 border-zinc-200 border-t-zinc-900" />
            <p className="text-sm text-zinc-500">주변 장소를 찾는 중...</p>
          </div>
        ) : filteredLocations.length === 0 ? (
          <Card className="px-6 py-14 text-center">
            <div className="mx-auto mb-3 flex h-12 w-12 items-center justify-center rounded-xl bg-zinc-100 text-zinc-500">
              <Compass className="h-6 w-6" />
            </div>
            <h3 className="text-base font-bold text-zinc-900">
              주변에 수집 가능한 장소가 없습니다
            </h3>
            <p className="mt-1.5 text-sm text-zinc-500">
              검색 반경을 20km로 넓히거나 주말 코스 추천에서 새로운 장소를 찾아보세요.
            </p>
            <Button onClick={() => navigate('/quests')} variant="outline" className="mt-5">
              주말 코스 보러가기
            </Button>
          </Card>
        ) : (
          <div className="space-y-4">
            {filteredLocations.map(location => {
              const collectible = canCollect(location);
              return (
                <Card
                  key={location.id}
                  className={`overflow-hidden transition-shadow hover:shadow-md ${
                    location.isCollected ? 'opacity-70' : ''
                  } ${collectible ? 'ring-2 ring-emerald-500/50' : ''}`}
                >
                  <div className="flex flex-col sm:flex-row">
                    <div className="relative h-40 w-full shrink-0 bg-zinc-100 sm:h-auto sm:w-36">
                      {location.nftImageUrl || location.imageUrl ? (
                        <img
                          src={location.nftImageUrl || location.imageUrl}
                          alt={location.name}
                          className="h-full w-full object-cover"
                        />
                      ) : (
                        <div className="flex h-full w-full items-center justify-center text-zinc-400">
                          <MapPin className="h-8 w-8" />
                        </div>
                      )}
                      <Badge
                        className={`absolute left-2.5 top-2.5 ${rarityConfig[location.rarity].badgeClass}`}
                      >
                        {rarityConfig[location.rarity].label}
                      </Badge>
                    </div>

                    <div className="flex flex-1 flex-col p-4">
                      <div className="mb-1.5 flex items-start justify-between gap-2">
                        <h3 className="text-base font-bold text-zinc-950">{location.name}</h3>
                        <Badge variant="outline" className="shrink-0">
                          {categoryLabels[location.category] ?? location.category}
                        </Badge>
                      </div>

                      {location.description && (
                        <p className="mb-3 line-clamp-2 text-sm text-zinc-600">
                          {location.description}
                        </p>
                      )}

                      <div className="mt-auto flex flex-wrap items-center gap-3 text-xs text-zinc-600">
                        <span className="inline-flex items-center gap-1 font-medium">
                          <MapPin className="h-3.5 w-3.5 text-zinc-400" />
                          {formatDistance(location.distance)}
                          {collectible && (
                            <span className="font-semibold text-emerald-600">(인증 가능)</span>
                          )}
                        </span>
                        <span className="inline-flex items-center gap-1 font-semibold text-amber-600">
                          <Coins className="h-3.5 w-3.5" />+{location.pointReward}P
                        </span>
                        {location.isSeasonalEvent && (
                          <Badge variant="secondary" className="gap-1">
                            <Sparkles className="h-3 w-3" />
                            시즌 이벤트
                          </Badge>
                        )}
                      </div>

                      <div className="mt-4 flex flex-wrap gap-2">
                        <a
                          href={`https://map.kakao.com/link/to/${encodeURIComponent(location.name)},${location.latitude},${location.longitude}`}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex h-10 items-center justify-center gap-1 rounded-[12px] bg-[#FEE500] px-3.5 text-xs font-bold text-[#191600] hover:brightness-95"
                        >
                          <Navigation className="h-3.5 w-3.5" />
                          카카오맵
                        </a>
                        <a
                          href={`https://map.naver.com/p/search/${encodeURIComponent(location.name)}`}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex h-10 items-center justify-center gap-1 rounded-[12px] bg-[#03C75A] px-3.5 text-xs font-bold text-white hover:brightness-95"
                        >
                          <MapPin className="h-3.5 w-3.5" />
                          네이버지도
                        </a>
                        <div className="min-w-[140px] flex-1">
                          {location.isCollected ? (
                            <Button disabled variant="secondary" className="h-10 w-full gap-1.5">
                              <CheckCircle2 className="h-4 w-4 text-emerald-600" />
                              수집 완료
                            </Button>
                          ) : collectible ? (
                            <Button
                              onClick={() => handleCollect(location)}
                              disabled={isCollecting === location.id}
                              className="h-10 w-full gap-1.5"
                            >
                              {isCollecting === location.id ? (
                                <>
                                  <div className="h-4 w-4 animate-spin rounded-full border-2 border-white border-t-transparent" />
                                  인증 중...
                                </>
                              ) : (
                                <>
                                  <Award className="h-4 w-4" />
                                  GPS 인증
                                </>
                              )}
                            </Button>
                          ) : (
                            <Button disabled variant="outline" className="h-10 w-full gap-1.5">
                              <MapPin className="h-4 w-4" />
                              {location.collectRadius}m 이내 인증
                            </Button>
                          )}
                        </div>
                      </div>
                    </div>
                  </div>
                </Card>
              );
            })}
          </div>
        )}
      </main>

      {/* Bottom Tab Bar */}
      <nav
        aria-label="플레이 메뉴"
        className="fixed bottom-0 left-0 right-0 z-30 border-t border-zinc-200/80 bg-white/95 backdrop-blur-md"
      >
        <div className="mx-auto flex max-w-4xl">
          <button className="flex flex-1 flex-col items-center gap-1 py-3 text-zinc-950">
            <MapPin className="h-5 w-5" />
            <span className="text-[11px] font-semibold">수집</span>
          </button>
          <button
            onClick={() => navigate('/nft/collection')}
            className="flex flex-1 flex-col items-center gap-1 py-3 text-zinc-400 transition-colors hover:text-zinc-900"
          >
            <Award className="h-5 w-5" />
            <span className="text-[11px] font-medium">도감</span>
          </button>
          <button
            onClick={() => navigate('/points')}
            className="flex flex-1 flex-col items-center gap-1 py-3 text-zinc-400 transition-colors hover:text-zinc-900"
          >
            <Coins className="h-5 w-5" />
            <span className="text-[11px] font-medium">포인트</span>
          </button>
          <button
            onClick={() => navigate('/leaderboard')}
            className="flex flex-1 flex-col items-center gap-1 py-3 text-zinc-400 transition-colors hover:text-zinc-900"
          >
            <Trophy className="h-5 w-5" />
            <span className="text-[11px] font-medium">랭킹</span>
          </button>
        </div>
      </nav>
    </div>
  );
};

export default NFTMap;
