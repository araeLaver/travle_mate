import React, { useState, useEffect, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import { motion } from 'framer-motion';
import { useToast } from '../components/Toast';
import { useMapLocation } from '../hooks/useMapLocation';
import { nftService } from '../services/nftService';
import { pointService } from '../services/pointService';
import {
  CollectibleLocationResponse,
  CollectNftResponse,
  PointBalanceResponse,
  Rarity,
  LocationCategory,
} from '../types';
import PageBackground from '../components/PageBackground';
import { getPreviewSpots } from '../utils/previewLocation';

// Rarity 색상 및 라벨 매핑 (WCAG AA 고대비)
const rarityConfig: Record<Rarity, { badgeClass: string; label: string; emoji: string }> = {
  COMMON: { badgeClass: 'bg-slate-700 text-white', label: '일반', emoji: '⚪' },
  RARE: { badgeClass: 'bg-blue-700 text-white', label: '레어', emoji: '🔵' },
  EPIC: { badgeClass: 'bg-violet-700 text-white', label: '에픽', emoji: '🟣' },
  LEGENDARY: { badgeClass: 'bg-amber-700 text-white', label: '전설', emoji: '🟡' },
};

const categoryLabels: Record<LocationCategory, { label: string; emoji: string }> = {
  LANDMARK: { label: '랜드마크', emoji: '🏛️' },
  MUSEUM: { label: '박물관', emoji: '🏛️' },
  PARK: { label: '공원', emoji: '🌳' },
  TEMPLE: { label: '사찰', emoji: '⛩️' },
  BEACH: { label: '해변', emoji: '🏖️' },
  MOUNTAIN: { label: '산', emoji: '⛰️' },
  HISTORIC: { label: '유적지', emoji: '🏰' },
  CULTURAL: { label: '문화', emoji: '🎭' },
  ENTERTAINMENT: { label: '엔터테인먼트', emoji: '🎪' },
  FOOD: { label: '맛집', emoji: '🍽️' },
  SHOPPING: { label: '쇼핑', emoji: '🛍️' },
  NATURE: { label: '자연', emoji: '🌿' },
  HIDDEN_GEM: { label: '숨은 명소', emoji: '💎' },
};

const fadeInUp = {
  initial: { opacity: 0, y: 20 },
  animate: { opacity: 1, y: 0 },
  transition: { duration: 0.3 },
};

const staggerContainer = {
  animate: {
    transition: {
      staggerChildren: 0.08,
    },
  },
};

const NFTMap: React.FC = () => {
  const navigate = useNavigate();
  const toast = useToast();
  const {
    mode: locationMode,
    isPreview,
    canVerify,
    latitude,
    longitude,
    accuracy,
    geoError,
    isDesktop,
    previewLabel,
    enablePreview,
    exitPreview,
    refresh,
  } = useMapLocation();
  const geoLoading = locationMode === 'locating';

  const [nearbyLocations, setNearbyLocations] = useState<CollectibleLocationResponse[]>([]);
  const [pointBalance, setPointBalance] = useState<PointBalanceResponse | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [isCollecting, setIsCollecting] = useState<number | null>(null);
  const [searchRadius, setSearchRadius] = useState(5);
  const [selectedCategory, setSelectedCategory] = useState<LocationCategory | 'ALL'>('ALL');

  // 포인트 잔액 조회
  const loadPointBalance = useCallback(async () => {
    try {
      const balance = await pointService.getBalance();
      setPointBalance(balance);
    } catch {
      // 조용히 처리
    }
  }, []);

  // 주변 장소 조회
  const loadNearbyLocations = useCallback(async () => {
    if (!latitude || !longitude) return;

    setIsLoading(true);
    try {
      const locations = await nftService.getNearbyLocations(latitude, longitude, searchRadius);
      // 미리보기 모드에서 서버 데이터가 비어 있으면 예시 장소로 채워 빈 화면을 피한다.
      setNearbyLocations(
        isPreview && locations.length === 0
          ? getPreviewSpots(latitude, longitude, searchRadius)
          : locations
      );
    } catch {
      if (isPreview) {
        setNearbyLocations(getPreviewSpots(latitude, longitude, searchRadius));
      } else {
        toast.error('주변 장소를 불러오는데 실패했습니다.');
      }
    } finally {
      setIsLoading(false);
    }
  }, [latitude, longitude, searchRadius, toast, isPreview]);

  useEffect(() => {
    loadPointBalance();
  }, [loadPointBalance]);

  useEffect(() => {
    if (latitude && longitude) {
      loadNearbyLocations();
    }
  }, [latitude, longitude, searchRadius, loadNearbyLocations]);

  // NFT 수집
  const handleCollect = async (location: CollectibleLocationResponse) => {
    if (!canVerify) {
      toast.info(
        '미리보기 모드에서는 위치 인증을 할 수 없어요. 현장에서 위치 권한을 허용해주세요.'
      );
      return;
    }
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
      toast.error('NFT 수집에 실패했습니다.');
    } finally {
      setIsCollecting(null);
    }
  };

  // 거리 포맷팅
  const formatDistance = (meters?: number) => {
    if (!meters) return '거리 정보 없음';
    if (meters < 1000) {
      return `${Math.round(meters)}m`;
    }
    return `${(meters / 1000).toFixed(1)}km`;
  };

  // 필터링된 장소
  const filteredLocations = nearbyLocations.filter(
    loc => selectedCategory === 'ALL' || loc.category === selectedCategory
  );

  // 수집 가능 여부 확인
  const canCollect = (location: CollectibleLocationResponse) => {
    return (
      canVerify &&
      !location.isCollected &&
      location.distance !== undefined &&
      location.distance <= location.collectRadius
    );
  };

  // 로딩 상태
  if (geoLoading) {
    return (
      <div
        className="min-h-[calc(100vh-68px)] bg-[#fafafa] dark:bg-[#0a0a0b] flex flex-col items-center justify-center"
        role="status"
      >
        <div
          className="w-16 h-16 border-4 border-violet-600 border-t-transparent rounded-full animate-spin mb-4"
          aria-hidden="true"
        />
        <p className="text-gray-700 dark:text-gray-200 font-medium">위치 정보를 가져오는 중...</p>
        <button
          type="button"
          onClick={enablePreview}
          className="mt-6 min-h-[44px] px-5 py-3 rounded-xl border border-violet-300 dark:border-violet-700 bg-white dark:bg-gray-900 text-violet-800 dark:text-violet-200 font-semibold hover:bg-violet-50 dark:hover:bg-violet-950 transition-colors"
        >
          <span aria-hidden="true">🗺️</span> {previewLabel} 기본 위치로 미리보기
        </button>
      </div>
    );
  }

  // 위치 오류 상태
  if (locationMode === 'error') {
    return (
      <div
        className="min-h-[calc(100vh-68px)] bg-[#fafafa] dark:bg-[#0a0a0b] flex flex-col items-center justify-center px-4"
        role="alert"
      >
        <span className="text-6xl mb-4" aria-hidden="true">
          📍
        </span>
        <h2 className="text-xl font-bold text-gray-900 dark:text-white mb-2">위치 정보 필요</h2>
        <p className="text-gray-600 dark:text-gray-300 text-center mb-6">{geoError}</p>
        <button
          type="button"
          onClick={refresh}
          className="min-h-[44px] px-6 py-3 bg-gradient-to-r from-violet-600 to-pink-600 text-white font-semibold rounded-xl flex items-center gap-2 hover:opacity-90 transition-opacity"
        >
          <span aria-hidden="true">🔄</span> 다시 시도
        </button>
        <button
          type="button"
          onClick={enablePreview}
          className="mt-3 min-h-[44px] px-6 py-3 rounded-xl border border-violet-300 dark:border-violet-700 bg-white dark:bg-gray-900 text-violet-800 dark:text-violet-200 font-semibold hover:bg-violet-50 dark:hover:bg-violet-950 transition-colors"
        >
          <span aria-hidden="true">🗺️</span> {previewLabel} 기본 위치로 미리보기
        </button>
        <p className="mt-3 max-w-sm text-center text-xs text-gray-600 dark:text-gray-300">
          미리보기에서는 주변 명소와 보상을 둘러볼 수 있어요. 실제 수집(위치 인증)은 현장에서 위치
          권한을 허용한 뒤 가능합니다.
        </p>
      </div>
    );
  }

  return (
    <div className="min-h-[calc(100vh-68px)] bg-[#fafafa] dark:bg-[#0a0a0b] relative overflow-hidden pb-24">
      <PageBackground />

      <div className="max-w-4xl mx-auto px-4 py-6 relative z-10 space-y-6">
        {/* 페이지 헤더 */}
        <motion.header
          initial={{ y: -12, opacity: 0 }}
          animate={{ y: 0, opacity: 1 }}
          className="flex items-center justify-between gap-3"
        >
          <div>
            <h1 className="text-2xl font-bold text-gray-900 dark:text-white">NFT 수집</h1>
            <p className="text-sm text-gray-600 dark:text-gray-300">
              주변 명소를 방문해 한정 NFT와 포인트를 획득하세요
            </p>
          </div>
          <button
            type="button"
            onClick={() => navigate('/nft/collection')}
            aria-label="내 NFT 컬렉션 보기"
            className="min-h-[44px] px-4 py-2 rounded-xl bg-white/90 dark:bg-gray-900/90 border border-gray-200 dark:border-gray-700 hover:bg-gray-100 dark:hover:bg-gray-800 text-sm font-semibold text-gray-800 dark:text-gray-100 flex items-center gap-2 transition-colors"
          >
            <span className="text-lg" aria-hidden="true">
              🖼️
            </span>
            <span>내 컬렉션</span>
          </button>
        </motion.header>

        {/* 기본 위치 미리보기 안내 */}
        {isPreview && (
          <div
            role="status"
            className="rounded-2xl border border-violet-300 dark:border-violet-700 bg-violet-50 dark:bg-violet-950/60 p-4 flex flex-col sm:flex-row sm:items-center gap-3"
          >
            <div className="flex-1">
              <p className="font-semibold text-violet-900 dark:text-violet-100">
                <span aria-hidden="true">🗺️</span> {previewLabel} 기본 위치로 미리보는 중
              </p>
              <p className="text-sm text-violet-900/90 dark:text-violet-100/90">
                미리보기 모드에서는 NFT 수집(위치 인증)이 비활성화돼요. 현장에서 위치 권한을
                허용하면 바로 수집할 수 있어요.
              </p>
            </div>
            <button
              type="button"
              onClick={exitPreview}
              className="min-h-[44px] px-4 py-2 rounded-xl bg-violet-700 text-white text-sm font-semibold hover:bg-violet-800 transition-colors whitespace-nowrap"
            >
              <span aria-hidden="true">📍</span> 내 위치 사용
            </button>
          </div>
        )}

        {/* 포인트 배너 */}
        {pointBalance && (
          <motion.div
            {...fadeInUp}
            className="bg-gradient-to-r from-amber-700 to-orange-700 rounded-2xl p-4 text-white shadow-lg flex items-center gap-3"
          >
            <span className="text-3xl" aria-hidden="true">
              💰
            </span>
            <div>
              <span className="text-2xl font-bold">
                {pointBalance.totalPoints.toLocaleString()}
              </span>
              <span className="text-sm ml-1 text-white/95 font-medium">P</span>
            </div>
            <span className="ml-auto text-sm text-white/95 font-medium">보유 포인트</span>
          </motion.div>
        )}

        {/* 현재 위치 카드 */}
        <motion.div
          {...fadeInUp}
          transition={{ delay: 0.1 }}
          className="bg-white/90 dark:bg-gray-900/90 backdrop-blur-xl rounded-2xl p-4 border border-gray-200/80 dark:border-gray-700/80 flex items-center gap-4"
        >
          <div
            className="w-12 h-12 rounded-full bg-emerald-100 dark:bg-emerald-900/40 flex items-center justify-center text-2xl"
            aria-hidden="true"
          >
            📍
          </div>
          <div className="flex-1">
            <p className="text-sm font-medium text-gray-600 dark:text-gray-300">
              {isPreview ? `미리보기 위치 · ${previewLabel}` : '현재 위치'}
            </p>
            <p className="font-mono font-medium text-gray-900 dark:text-white">
              {latitude?.toFixed(5)}, {longitude?.toFixed(5)}
            </p>
            <p className="text-xs text-gray-600 dark:text-gray-300">
              {isPreview
                ? '실제 GPS가 아닌 기본 위치예요'
                : `정확도: ${accuracy ? `${Math.round(accuracy)}m` : '측정 중'}`}
            </p>
            {!isPreview && isDesktop && (
              <button
                type="button"
                onClick={enablePreview}
                className="mt-1 text-xs font-semibold text-violet-800 dark:text-violet-200 underline underline-offset-2"
              >
                PC라 위치가 부정확한가요? {previewLabel} 기본 위치로 미리보기
              </button>
            )}
          </div>
          <button
            type="button"
            onClick={isPreview ? exitPreview : refresh}
            aria-label={isPreview ? '내 위치 사용' : '현재 위치 새로고침'}
            className="min-w-[44px] min-h-[44px] p-3 rounded-xl bg-gray-100 dark:bg-gray-800 text-gray-800 dark:text-gray-100 hover:bg-gray-200 dark:hover:bg-gray-700 transition-colors flex items-center justify-center"
          >
            <span aria-hidden="true">🔄</span>
          </button>
        </motion.div>

        {/* 검색 옵션 */}
        <motion.div {...fadeInUp} transition={{ delay: 0.15 }} className="flex gap-3">
          <div className="flex-1">
            <label
              htmlFor="nft-search-radius"
              className="block text-xs font-semibold text-gray-700 dark:text-gray-200 mb-1.5"
            >
              검색 반경
            </label>
            <select
              id="nft-search-radius"
              value={searchRadius}
              onChange={e => setSearchRadius(Number(e.target.value))}
              className="w-full min-h-[44px] bg-white dark:bg-gray-800 border border-gray-300 dark:border-gray-600 rounded-xl px-4 py-3 text-gray-900 dark:text-white outline-none focus:ring-2 focus:ring-violet-600/50"
            >
              <option value={1}>1km</option>
              <option value={3}>3km</option>
              <option value={5}>5km</option>
              <option value={10}>10km</option>
              <option value={20}>20km</option>
            </select>
          </div>
          <div className="flex-1">
            <label
              htmlFor="nft-category-filter"
              className="block text-xs font-semibold text-gray-700 dark:text-gray-200 mb-1.5"
            >
              카테고리
            </label>
            <select
              id="nft-category-filter"
              value={selectedCategory}
              onChange={e => setSelectedCategory(e.target.value as LocationCategory | 'ALL')}
              className="w-full min-h-[44px] bg-white dark:bg-gray-800 border border-gray-300 dark:border-gray-600 rounded-xl px-4 py-3 text-gray-900 dark:text-white outline-none focus:ring-2 focus:ring-violet-600/50"
            >
              <option value="ALL">전체</option>
              {Object.entries(categoryLabels).map(([key, { label, emoji }]) => (
                <option key={key} value={key}>
                  {emoji} {label}
                </option>
              ))}
            </select>
          </div>
        </motion.div>

        {/* 장소 목록 헤더 */}
        <motion.div
          {...fadeInUp}
          transition={{ delay: 0.2 }}
          className="flex items-center justify-between"
        >
          <h2 className="text-lg font-semibold text-gray-900 dark:text-white">주변 수집 장소</h2>
          <span className="px-3 py-1 bg-violet-100 dark:bg-violet-900/40 text-violet-800 dark:text-violet-200 rounded-full text-sm font-semibold">
            {filteredLocations.length}개
          </span>
        </motion.div>

        {/* 장소 목록 */}
        {isLoading ? (
          <div className="flex flex-col items-center justify-center py-16" role="status">
            <div
              className="w-12 h-12 border-4 border-violet-600 border-t-transparent rounded-full animate-spin mb-4"
              aria-hidden="true"
            />
            <p className="text-gray-600 dark:text-gray-300 font-medium">장소를 검색하는 중...</p>
          </div>
        ) : filteredLocations.length === 0 ? (
          <div className="flex flex-col items-center justify-center py-16 text-center">
            <span className="text-6xl mb-4" aria-hidden="true">
              📍
            </span>
            <h3 className="text-xl font-semibold text-gray-900 dark:text-white mb-2">
              주변에 수집 가능한 장소가 없습니다
            </h3>
            <p className="text-gray-600 dark:text-gray-300">
              검색 반경을 넓히거나 다른 지역으로 이동해보세요
            </p>
          </div>
        ) : (
          <motion.div
            variants={staggerContainer}
            initial="initial"
            animate="animate"
            className="space-y-4"
          >
            {filteredLocations.map(location => (
              <motion.article
                key={location.id}
                variants={fadeInUp}
                className={`bg-white/90 dark:bg-gray-900/90 backdrop-blur-xl rounded-2xl border border-gray-200/80 dark:border-gray-700/80 overflow-hidden ${
                  location.isCollected ? 'opacity-75' : ''
                } ${canCollect(location) ? 'ring-2 ring-emerald-600/60' : ''}`}
              >
                <div className="flex">
                  {/* 이미지 */}
                  <div className="w-32 h-32 relative flex-shrink-0">
                    {location.nftImageUrl || location.imageUrl ? (
                      <img
                        src={location.nftImageUrl || location.imageUrl}
                        alt={location.name}
                        className="w-full h-full object-cover"
                      />
                    ) : (
                      <div
                        className="w-full h-full bg-gradient-to-br from-violet-600 to-pink-600 flex items-center justify-center text-4xl"
                        aria-hidden="true"
                      >
                        📍
                      </div>
                    )}
                    <span
                      className={`absolute top-2 left-2 px-2 py-1 rounded-lg text-xs font-bold shadow-sm ${rarityConfig[location.rarity].badgeClass}`}
                    >
                      {rarityConfig[location.rarity].emoji} {rarityConfig[location.rarity].label}
                    </span>
                    {location.isCollected && (
                      <span className="absolute top-2 right-2 px-2 py-1 bg-emerald-700 rounded-lg text-xs font-bold text-white shadow-sm">
                        ✓ 수집완료
                      </span>
                    )}
                  </div>

                  {/* 콘텐츠 */}
                  <div className="flex-1 p-4 flex flex-col">
                    <div className="flex items-start justify-between gap-2 mb-2">
                      <h3 className="font-semibold text-gray-900 dark:text-white">
                        {location.name}
                      </h3>
                      <span className="px-2 py-1 bg-gray-100 dark:bg-gray-800 rounded-lg text-xs font-medium text-gray-700 dark:text-gray-200 whitespace-nowrap">
                        {categoryLabels[location.category]?.emoji}{' '}
                        {categoryLabels[location.category]?.label}
                      </span>
                    </div>

                    {location.description && (
                      <p className="text-sm text-gray-600 dark:text-gray-300 line-clamp-2 mb-2">
                        {location.description}
                      </p>
                    )}

                    <div className="flex items-center gap-4 text-sm mt-auto">
                      <span className="flex items-center gap-1 text-gray-600 dark:text-gray-300">
                        📍 {formatDistance(location.distance)}
                        {canCollect(location) && (
                          <span className="text-emerald-700 dark:text-emerald-300 font-semibold">
                            (수집 가능)
                          </span>
                        )}
                      </span>
                      <span className="flex items-center gap-1 font-semibold text-amber-700 dark:text-amber-300">
                        ⭐ {location.pointReward}P
                      </span>
                    </div>

                    {location.isSeasonalEvent && (
                      <div className="mt-2 px-2.5 py-1 bg-pink-100 dark:bg-pink-900/40 rounded-lg text-xs font-semibold text-pink-800 dark:text-pink-200 inline-flex items-center gap-1 w-fit">
                        ✨ 시즌 이벤트
                        {location.eventEndAt && (
                          <span> (~{new Date(location.eventEndAt).toLocaleDateString()})</span>
                        )}
                      </div>
                    )}
                  </div>
                </div>

                {/* 수집 버튼 */}
                <div className="px-4 pb-4">
                  {isPreview ? (
                    <button
                      type="button"
                      disabled
                      title="미리보기 모드에서는 위치 인증을 할 수 없어요"
                      className="w-full min-h-[44px] py-3 bg-gray-100 dark:bg-gray-800 text-gray-700 dark:text-gray-200 font-medium rounded-xl flex items-center justify-center gap-2 cursor-not-allowed"
                    >
                      🔒 미리보기 모드 · 현장에서 위치 인증 후 수집 가능
                    </button>
                  ) : location.isCollected ? (
                    <button
                      type="button"
                      disabled
                      className="w-full min-h-[44px] py-3 bg-gray-100 dark:bg-gray-800 text-gray-600 dark:text-gray-300 font-medium rounded-xl cursor-not-allowed"
                    >
                      ✓ 수집 완료
                    </button>
                  ) : canCollect(location) ? (
                    <button
                      type="button"
                      onClick={() => handleCollect(location)}
                      disabled={isCollecting === location.id}
                      className="w-full min-h-[44px] py-3 bg-gradient-to-r from-violet-600 to-pink-600 text-white font-semibold rounded-xl hover:opacity-90 transition-opacity disabled:opacity-50 flex items-center justify-center gap-2"
                    >
                      {isCollecting === location.id ? (
                        <>
                          <div
                            className="w-5 h-5 border-2 border-white border-t-transparent rounded-full animate-spin"
                            aria-hidden="true"
                          />
                          수집 중...
                        </>
                      ) : (
                        <>⭐ NFT 수집하기</>
                      )}
                    </button>
                  ) : (
                    <button
                      type="button"
                      disabled
                      className="w-full min-h-[44px] py-3 bg-gray-100 dark:bg-gray-800 text-gray-600 dark:text-gray-300 font-medium rounded-xl flex items-center justify-center gap-2 cursor-not-allowed"
                    >
                      📍 {location.collectRadius}m 이내로 이동
                    </button>
                  )}
                </div>
              </motion.article>
            ))}
          </motion.div>
        )}
      </div>

      {/* 하단 네비게이션 */}
      <nav
        aria-label="NFT 빠른 이동"
        className="fixed bottom-0 left-0 right-0 bg-white/95 dark:bg-gray-900/95 backdrop-blur-xl border-t border-gray-200 dark:border-gray-700 z-40"
      >
        <div className="max-w-4xl mx-auto flex">
          <button
            type="button"
            aria-current="page"
            className="flex-1 min-h-[56px] py-3 flex flex-col items-center justify-center gap-1 text-violet-700 dark:text-violet-300 font-semibold"
          >
            <span className="text-xl" aria-hidden="true">
              📍
            </span>
            <span className="text-xs">수집</span>
          </button>
          <button
            type="button"
            onClick={() => navigate('/nft/collection')}
            className="flex-1 min-h-[56px] py-3 flex flex-col items-center justify-center gap-1 text-gray-600 dark:text-gray-300 hover:text-gray-900 dark:hover:text-white transition-colors"
          >
            <span className="text-xl" aria-hidden="true">
              🖼️
            </span>
            <span className="text-xs font-medium">컬렉션</span>
          </button>
          <button
            type="button"
            onClick={() => navigate('/points')}
            className="flex-1 min-h-[56px] py-3 flex flex-col items-center justify-center gap-1 text-gray-600 dark:text-gray-300 hover:text-gray-900 dark:hover:text-white transition-colors"
          >
            <span className="text-xl" aria-hidden="true">
              💰
            </span>
            <span className="text-xs font-medium">포인트</span>
          </button>
          <button
            type="button"
            onClick={() => navigate('/leaderboard')}
            className="flex-1 min-h-[56px] py-3 flex flex-col items-center justify-center gap-1 text-gray-600 dark:text-gray-300 hover:text-gray-900 dark:hover:text-white transition-colors"
          >
            <span className="text-xl" aria-hidden="true">
              🏆
            </span>
            <span className="text-xs font-medium">랭킹</span>
          </button>
        </div>
      </nav>
    </div>
  );
};

export default NFTMap;
