/**
 * NFT Collection Page
 * 배지 컬렉션, 지역 도감, 업적 페이지
 */

import React, { useState, useEffect, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import { Award, BookOpen, CheckCircle2, Coins, Compass, Link2, MapPin, Trophy } from 'lucide-react';
import { useToast } from '../components/Toast';
import { nftService } from '../services/nftService';
import { achievementService } from '../services/achievementService';
import { getMintStatusLabel, getMintStatusColor } from '../services/mintingService';
import { useWallet } from '../hooks/useWallet';
import MintingModal from '../components/nft/MintingModal';
import SiteHeader from '../components/SiteHeader';
import { Badge } from '../components/ui/badge';
import { Button } from '../components/ui/button';
import { Card } from '../components/ui/card';
import { cn } from '../lib/utils';
import {
  UserNftCollectionResponse,
  CollectionBookResponse,
  AchievementResponse,
  Rarity,
} from '../types';

const rarityConfig: Record<Rarity, { color: string; label: string; badgeClass: string }> = {
  COMMON: {
    color: '#71717a',
    label: '일반',
    badgeClass: 'bg-zinc-700 text-white border-transparent',
  },
  RARE: {
    color: '#2563eb',
    label: '레어',
    badgeClass: 'bg-blue-600 text-white border-transparent',
  },
  EPIC: {
    color: '#7c3aed',
    label: '에픽',
    badgeClass: 'bg-violet-600 text-white border-transparent',
  },
  LEGENDARY: {
    color: '#d97706',
    label: '전설',
    badgeClass: 'bg-amber-500 text-white border-transparent',
  },
};

type TabType = 'collection' | 'book' | 'achievements';

const NFTCollection: React.FC = () => {
  const navigate = useNavigate();
  const toast = useToast();
  useWallet();

  const [activeTab, setActiveTab] = useState<TabType>('collection');
  const [collections, setCollections] = useState<UserNftCollectionResponse[]>([]);
  const [collectionBook, setCollectionBook] = useState<CollectionBookResponse | null>(null);
  const [achievements, setAchievements] = useState<AchievementResponse[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [selectedRarity, setSelectedRarity] = useState<Rarity | 'ALL'>('ALL');
  const [page, setPage] = useState(0);
  const [hasMore, setHasMore] = useState(true);

  const [mintingNft, setMintingNft] = useState<UserNftCollectionResponse | null>(null);
  const [showMintingModal, setShowMintingModal] = useState(false);

  const tabs: { id: TabType; label: string; icon: React.ComponentType<{ className?: string }> }[] =
    [
      { id: 'collection', label: '컬렉션', icon: Award },
      { id: 'book', label: '도감', icon: BookOpen },
      { id: 'achievements', label: '업적', icon: Trophy },
    ];

  const loadCollections = useCallback(
    async (reset = false) => {
      const currentPage = reset ? 0 : page;
      setIsLoading(true);
      try {
        const response = await nftService.getMyCollection(currentPage, 20);
        if (reset) {
          setCollections(response.content);
        } else {
          setCollections(prev => [...prev, ...response.content]);
        }
        setHasMore(!response.last);
        setPage(currentPage);
      } catch {
        toast.error('컬렉션을 불러오는데 실패했습니다.');
      } finally {
        setIsLoading(false);
      }
    },
    [page, toast]
  );

  const loadCollectionBook = useCallback(async () => {
    try {
      const response = await nftService.getCollectionBook();
      setCollectionBook(response);
    } catch {
      toast.error('도감 정보를 불러오는데 실패했습니다.');
    }
  }, [toast]);

  const loadAchievements = useCallback(async () => {
    try {
      const response = await achievementService.getMyAchievements();
      setAchievements(response);
    } catch {
      toast.error('업적 정보를 불러오는데 실패했습니다.');
    }
  }, [toast]);

  useEffect(() => {
    if (activeTab === 'collection') {
      loadCollections(true);
    } else if (activeTab === 'book') {
      loadCollectionBook();
    } else if (activeTab === 'achievements') {
      loadAchievements();
    }
  }, [activeTab, loadCollections, loadCollectionBook, loadAchievements]);

  const filteredCollections = collections.filter(
    nft => selectedRarity === 'ALL' || nft.location.rarity === selectedRarity
  );

  const loadMore = () => {
    setPage(prev => prev + 1);
    loadCollections();
  };

  const handleCloseMintingModal = () => {
    setShowMintingModal(false);
    setMintingNft(null);
  };

  const handleMintingComplete = () => {
    loadCollections(true);
    toast.success('배지 인증이 완료되었습니다!');
  };

  return (
    <div className="light-surface min-h-screen bg-[#f8f8f7] text-zinc-900">
      <SiteHeader maxWidthClass="max-w-5xl" />

      <main className="mx-auto max-w-5xl px-5 py-10 sm:px-8 sm:py-12">
        {/* Header */}
        <header className="mb-8 flex flex-col gap-4 border-b border-zinc-200/80 pb-6 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <p className="text-xs font-semibold uppercase tracking-wider text-zinc-500">
              Badge Collection
            </p>
            <h1 className="mt-1.5 text-2xl font-extrabold tracking-tight text-zinc-950 sm:text-3xl">
              배지 도감
            </h1>
            <p className="mt-1.5 text-sm text-zinc-600">
              직접 현장에 방문해 GPS로 인증한 장소들이 나만의 기록으로 차곡차곡 쌓입니다.
            </p>
          </div>
          <Button
            variant="outline"
            size="sm"
            onClick={() => navigate('/nft/map')}
            className="w-fit gap-2"
          >
            <MapPin className="h-4 w-4" />
            주변 장소 찾기
          </Button>
        </header>

        {/* Tabs */}
        <div className="mb-6 inline-flex rounded-xl border border-zinc-200 bg-white p-1">
          {tabs.map(tab => {
            const Icon = tab.icon;
            const active = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                onClick={() => setActiveTab(tab.id)}
                className={cn(
                  'inline-flex items-center gap-2 rounded-lg px-4 py-2 text-sm font-semibold transition-colors',
                  active
                    ? 'bg-zinc-900 text-white'
                    : 'text-zinc-600 hover:bg-zinc-100 hover:text-zinc-950'
                )}
              >
                <Icon className="h-4 w-4" />
                {tab.label}
              </button>
            );
          })}
        </div>

        {/* Collection Tab */}
        {activeTab === 'collection' && (
          <div>
            <div className="mb-6 flex flex-wrap gap-2">
              <button
                onClick={() => setSelectedRarity('ALL')}
                className={cn(
                  'rounded-lg border px-3.5 py-1.5 text-xs font-semibold transition-colors',
                  selectedRarity === 'ALL'
                    ? 'border-zinc-900 bg-zinc-900 text-white'
                    : 'border-zinc-200 bg-white text-zinc-700 hover:border-zinc-300'
                )}
              >
                전체
              </button>
              {(Object.keys(rarityConfig) as Rarity[]).map(rarity => (
                <button
                  key={rarity}
                  onClick={() => setSelectedRarity(rarity)}
                  className={cn(
                    'rounded-lg border px-3.5 py-1.5 text-xs font-semibold transition-colors',
                    selectedRarity === rarity
                      ? 'border-transparent text-white'
                      : 'border-zinc-200 bg-white text-zinc-700 hover:border-zinc-300'
                  )}
                  style={
                    selectedRarity === rarity
                      ? { backgroundColor: rarityConfig[rarity].color }
                      : undefined
                  }
                >
                  {rarityConfig[rarity].label}
                </button>
              ))}
            </div>

            {filteredCollections.length === 0 && !isLoading ? (
              <Card className="px-6 py-16 text-center">
                <div className="mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-xl bg-zinc-100 text-zinc-600">
                  <Compass className="h-6 w-6" />
                </div>
                <h3 className="text-lg font-bold text-zinc-900">수집한 배지가 없습니다</h3>
                <p className="mt-1.5 text-sm text-zinc-500">
                  주말 퀘스트를 따라 직접 방문하고 나만의 배지 도감을 채워보세요!
                </p>
                <Button onClick={() => navigate('/quests')} className="mt-6">
                  주말 퀘스트 시작하기
                </Button>
              </Card>
            ) : (
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
                {filteredCollections.map(nft => (
                  <Card
                    key={nft.id}
                    className="overflow-hidden transition-shadow hover:shadow-md"
                    data-testid="nft-card"
                  >
                    <div className="relative aspect-square bg-zinc-100">
                      {nft.location.nftImageUrl || nft.location.imageUrl ? (
                        <img
                          src={nft.location.nftImageUrl || nft.location.imageUrl}
                          alt={nft.location.name}
                          className="h-full w-full object-cover"
                        />
                      ) : (
                        <div className="flex h-full w-full items-center justify-center text-zinc-400">
                          <MapPin className="h-10 w-10" />
                        </div>
                      )}
                      <Badge
                        className={`absolute left-3 top-3 ${rarityConfig[nft.location.rarity].badgeClass}`}
                      >
                        {rarityConfig[nft.location.rarity].label}
                      </Badge>
                      {nft.mintStatus !== 'PENDING' && (
                        <span
                          className="absolute right-3 top-3 inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[11px] font-semibold text-white"
                          style={{ backgroundColor: getMintStatusColor(nft.mintStatus) }}
                        >
                          {nft.mintStatus === 'MINTED' && <Link2 className="h-3 w-3" />}
                          {getMintStatusLabel(nft.mintStatus)}
                        </span>
                      )}
                    </div>

                    <div className="p-4">
                      <h3 className="truncate text-sm font-bold text-zinc-950">
                        {nft.location.name}
                      </h3>
                      <p className="mt-1 flex items-center gap-1 text-xs text-zinc-500">
                        <MapPin className="h-3.5 w-3.5 text-zinc-400" />
                        {nft.location.city}, {nft.location.country}
                      </p>
                      <div className="mt-3 flex items-center justify-between text-xs">
                        <span className="inline-flex items-center gap-1 font-semibold text-amber-600">
                          <Coins className="h-3.5 w-3.5" />
                          {nft.earnedPoints}P
                        </span>
                        <span className="text-zinc-400">
                          {new Date(nft.collectedAt).toLocaleDateString()}
                        </span>
                      </div>
                      {nft.tokenId && (
                        <p className="mt-1.5 font-mono text-[11px] text-zinc-400">#{nft.tokenId}</p>
                      )}
                      <div className="mt-3 flex items-center justify-center gap-1.5 rounded-lg bg-emerald-50 py-2 text-xs font-semibold text-emerald-700">
                        <CheckCircle2 className="h-3.5 w-3.5" />
                        GPS 방문 인증 완료
                      </div>
                    </div>
                  </Card>
                ))}
              </div>
            )}

            {hasMore && !isLoading && (
              <div className="mt-8 text-center">
                <Button variant="outline" onClick={loadMore}>
                  더 보기
                </Button>
              </div>
            )}

            {isLoading && (
              <div className="flex justify-center py-12">
                <div className="h-8 w-8 animate-spin rounded-full border-2 border-zinc-200 border-t-zinc-900" />
              </div>
            )}
          </div>
        )}

        {/* Book Tab */}
        {activeTab === 'book' && collectionBook && (
          <div className="space-y-6">
            <Card className="bg-zinc-900 p-6 text-white border-zinc-900">
              <div className="flex flex-col items-center gap-6 sm:flex-row sm:justify-between">
                <div>
                  <p className="text-xs font-semibold uppercase tracking-wider text-zinc-400">
                    Collection Progress
                  </p>
                  <h2 className="mt-1 text-xl font-bold">전체 수집 현황</h2>
                  <p className="mt-2 text-sm text-zinc-400">
                    지금까지 {collectionBook.stats.totalLocations}곳 중{' '}
                    <span className="font-semibold text-white">
                      {collectionBook.stats.collectedLocations}곳
                    </span>
                    을 직접 방문했어요.
                  </p>
                </div>

                <div className="relative h-32 w-32 shrink-0">
                  <svg viewBox="0 0 100 100" className="h-full w-full -rotate-90 transform">
                    <circle
                      cx="50"
                      cy="50"
                      r="44"
                      fill="none"
                      stroke="rgba(255,255,255,0.15)"
                      strokeWidth="8"
                    />
                    <circle
                      cx="50"
                      cy="50"
                      r="44"
                      fill="none"
                      stroke="#10b981"
                      strokeWidth="8"
                      strokeLinecap="round"
                      strokeDasharray={`${collectionBook.stats.completionRate * 2.76} 276`}
                    />
                  </svg>
                  <div className="absolute inset-0 flex flex-col items-center justify-center">
                    <span className="text-2xl font-extrabold">
                      {collectionBook.stats.completionRate.toFixed(1)}%
                    </span>
                    <span className="text-[11px] text-zinc-400">완료율</span>
                  </div>
                </div>
              </div>
            </Card>

            <Card className="p-6">
              <h3 className="mb-4 text-base font-bold text-zinc-950">희귀도별 수집</h3>
              <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                {(
                  [
                    ['COMMON', collectionBook.stats.commonCollected, '일반'],
                    ['RARE', collectionBook.stats.rareCollected, '레어'],
                    ['EPIC', collectionBook.stats.epicCollected, '에픽'],
                    ['LEGENDARY', collectionBook.stats.legendaryCollected, '전설'],
                  ] as [Rarity, number, string][]
                ).map(([rarity, count, label]) => (
                  <div
                    key={rarity}
                    className="rounded-xl border border-zinc-200 bg-zinc-50 p-4 text-center"
                  >
                    <span
                      className="block text-2xl font-extrabold"
                      style={{ color: rarityConfig[rarity].color }}
                    >
                      {count}
                    </span>
                    <span className="mt-1 block text-xs font-medium text-zinc-600">{label}</span>
                  </div>
                ))}
              </div>
            </Card>

            <Card className="p-6">
              <h3 className="mb-4 text-base font-bold text-zinc-950">지역별 수집</h3>
              <div className="space-y-4">
                {collectionBook.regions.map(region => (
                  <div key={region.region}>
                    <div className="mb-1.5 flex items-center justify-between text-sm">
                      <span className="inline-flex items-center gap-1.5 font-medium text-zinc-800">
                        <MapPin className="h-3.5 w-3.5 text-zinc-400" />
                        {region.region}, {region.country}
                      </span>
                      <span className="text-xs font-semibold text-zinc-500">
                        {region.collected}/{region.total}
                      </span>
                    </div>
                    <div className="h-2 overflow-hidden rounded-full bg-zinc-100">
                      <div
                        className="h-full rounded-full bg-zinc-900 transition-all duration-500"
                        style={{ width: `${region.completionRate}%` }}
                      />
                    </div>
                  </div>
                ))}
              </div>
            </Card>
          </div>
        )}

        {/* Achievements Tab */}
        {activeTab === 'achievements' && (
          <div>
            {achievements.length === 0 ? (
              <Card className="px-6 py-16 text-center">
                <div className="mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-xl bg-zinc-100 text-zinc-600">
                  <Trophy className="h-6 w-6" />
                </div>
                <h3 className="text-lg font-bold text-zinc-900">아직 업적이 없습니다</h3>
                <p className="mt-1.5 text-sm text-zinc-500">
                  플레이 스팟 배지를 모아 업적을 달성해보세요!
                </p>
              </Card>
            ) : (
              <div className="space-y-3">
                {achievements.map(achievement => (
                  <Card
                    key={achievement.id}
                    className={cn(
                      'flex items-center gap-4 p-4 sm:p-5',
                      achievement.isCompleted && 'border-emerald-200 bg-emerald-50/40'
                    )}
                  >
                    <div
                      className={cn(
                        'flex h-12 w-12 shrink-0 items-center justify-center rounded-xl',
                        achievement.isCompleted
                          ? 'bg-emerald-600 text-white'
                          : 'bg-zinc-100 text-zinc-600'
                      )}
                    >
                      {achievement.iconUrl ? (
                        <img src={achievement.iconUrl} alt="" className="h-8 w-8" />
                      ) : achievement.isCompleted ? (
                        <CheckCircle2 className="h-6 w-6" />
                      ) : (
                        <Trophy className="h-6 w-6" />
                      )}
                    </div>

                    <div className="min-w-0 flex-1">
                      <h3 className="font-bold text-zinc-950">{achievement.name}</h3>
                      <p className="mt-0.5 text-sm text-zinc-600">{achievement.description}</p>
                      <div className="mt-2.5 flex items-center gap-3">
                        <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-zinc-200">
                          <div
                            className={cn(
                              'h-full rounded-full transition-all duration-500',
                              achievement.isCompleted ? 'bg-emerald-600' : 'bg-zinc-900'
                            )}
                            style={{
                              width: `${Math.min(
                                (achievement.currentProgress / achievement.targetProgress) * 100,
                                100
                              )}%`,
                            }}
                          />
                        </div>
                        <span className="text-xs font-semibold text-zinc-600">
                          {achievement.currentProgress}/{achievement.targetProgress}
                        </span>
                      </div>
                    </div>

                    <div className="shrink-0 text-right">
                      <Badge variant="secondary" className="gap-1">
                        <Coins className="h-3 w-3 text-amber-600" />
                        {achievement.pointReward}P
                      </Badge>
                    </div>
                  </Card>
                ))}
              </div>
            )}
          </div>
        )}
      </main>

      {showMintingModal && mintingNft && (
        <MintingModal
          collectionId={mintingNft.id}
          locationName={mintingNft.location.name}
          nftImageUrl={mintingNft.location.nftImageUrl || mintingNft.location.imageUrl}
          rarity={mintingNft.location.rarity}
          currentMintStatus={mintingNft.mintStatus}
          onClose={handleCloseMintingModal}
          onMintingComplete={handleMintingComplete}
        />
      )}
    </div>
  );
};

export default NFTCollection;
