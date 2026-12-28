import React, { useState, useEffect, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import { motion, AnimatePresence } from 'framer-motion';
import { useToast } from '../components/Toast';
import { pointService } from '../services/pointService';
import {
  ArrowDownRight,
  ArrowLeft,
  ArrowUpRight,
  Coins,
  History,
  Inbox,
  Loader2,
  Send,
  Trophy,
  type LucideIcon,
} from 'lucide-react';
import SiteHeader from '../components/SiteHeader';
import { Button } from '../components/ui/button';
import { Card } from '../components/ui/card';
import { cn } from '../lib/utils';
import AdBanner from '../components/ads/AdBanner';
import {
  PointBalanceResponse,
  PointTransactionResponse,
  LeaderboardEntry,
  PointTransactionType,
} from '../types';

const transactionTypeLabels: Record<
  PointTransactionType,
  { label: string; textClass: string; bgClass: string }
> = {
  EARN: {
    label: '획득',
    textClass: 'text-emerald-700 dark:text-emerald-300',
    bgClass: 'bg-emerald-100 dark:bg-emerald-900/40',
  },
  SPEND: {
    label: '사용',
    textClass: 'text-red-700 dark:text-red-300',
    bgClass: 'bg-red-100 dark:bg-red-900/40',
  },
  TRANSFER_IN: {
    label: '수신',
    textClass: 'text-blue-700 dark:text-blue-300',
    bgClass: 'bg-blue-100 dark:bg-blue-900/40',
  },
  TRANSFER_OUT: {
    label: '전송',
    textClass: 'text-amber-800 dark:text-amber-300',
    bgClass: 'bg-amber-100 dark:bg-amber-900/40',
  },
};

type TabType = 'leaderboard' | 'history' | 'transfer';

const fadeInUp = {
  initial: { opacity: 0, y: 20 },
  animate: { opacity: 1, y: 0 },
  exit: { opacity: 0, y: -20 },
  transition: { duration: 0.3 },
};

const staggerContainer = {
  animate: {
    transition: {
      staggerChildren: 0.05,
    },
  },
};

const Leaderboard: React.FC = () => {
  const navigate = useNavigate();
  const toast = useToast();

  const [activeTab, setActiveTab] = useState<TabType>('leaderboard');
  const [balance, setBalance] = useState<PointBalanceResponse | null>(null);
  const [leaderboard, setLeaderboard] = useState<LeaderboardEntry[]>([]);
  const [seasonLeaderboard, setSeasonLeaderboard] = useState<LeaderboardEntry[]>([]);
  const [transactions, setTransactions] = useState<PointTransactionResponse[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [showSeason, setShowSeason] = useState(false);

  // 전송 폼
  const [transferReceiverId, setTransferReceiverId] = useState('');
  const [transferAmount, setTransferAmount] = useState('');
  const [transferMessage, setTransferMessage] = useState('');
  const [transferError, setTransferError] = useState<string | null>(null);
  const [isSending, setIsSending] = useState(false);

  // 포인트 잔액 조회
  const loadBalance = useCallback(async () => {
    try {
      const response = await pointService.getBalance();
      setBalance(response);
    } catch {
      // 조용히 처리
    }
  }, []);

  // 리더보드 조회
  const loadLeaderboard = useCallback(async () => {
    setIsLoading(true);
    try {
      const [total, season] = await Promise.all([
        pointService.getLeaderboard(50),
        pointService.getSeasonLeaderboard(50),
      ]);
      setLeaderboard(total);
      setSeasonLeaderboard(season);
    } catch {
      toast.error('리더보드를 불러오는데 실패했습니다.');
    } finally {
      setIsLoading(false);
    }
  }, [toast]);

  // 거래 내역 조회
  const loadTransactions = useCallback(async () => {
    setIsLoading(true);
    try {
      const response = await pointService.getTransactions(0, 50);
      setTransactions(response.content);
    } catch {
      toast.error('거래 내역을 불러오는데 실패했습니다.');
    } finally {
      setIsLoading(false);
    }
  }, [toast]);

  useEffect(() => {
    loadBalance();
    if (activeTab === 'leaderboard') {
      loadLeaderboard();
    } else if (activeTab === 'history') {
      loadTransactions();
    }
  }, [activeTab, loadBalance, loadLeaderboard, loadTransactions]);

  // 포인트 전송
  const handleTransfer = async (e: React.FormEvent) => {
    e.preventDefault();
    setTransferError(null);

    if (!transferReceiverId || !transferAmount) {
      const msg = '받는 사람 ID와 금액을 입력해주세요.';
      setTransferError(msg);
      toast.error(msg);
      return;
    }

    const amount = parseInt(transferAmount, 10);
    if (isNaN(amount) || amount <= 0) {
      const msg = '올바른 금액을 입력해주세요.';
      setTransferError(msg);
      toast.error(msg);
      return;
    }

    if (balance && amount > balance.totalPoints) {
      const msg = '잔액이 부족합니다.';
      setTransferError(msg);
      toast.error(msg);
      return;
    }

    setIsSending(true);
    try {
      await pointService.transferPoints({
        receiverId: parseInt(transferReceiverId, 10),
        amount,
        message: transferMessage || undefined,
      });

      toast.success('포인트가 전송되었습니다!');
      setTransferReceiverId('');
      setTransferAmount('');
      setTransferMessage('');
      loadBalance();
    } catch {
      const msg = '포인트 전송에 실패했습니다.';
      setTransferError(msg);
      toast.error(msg);
    } finally {
      setIsSending(false);
    }
  };

  // 현재 리더보드
  const currentLeaderboard = showSeason ? seasonLeaderboard : leaderboard;

  // 순위 뱃지 색상 (WCAG AA 고대비)
  const getRankStyle = (rank: number) => {
    if (rank === 1) return 'bg-amber-700 text-white';
    if (rank === 2) return 'bg-zinc-600 text-white';
    if (rank === 3) return 'bg-orange-700 text-white';
    return 'bg-zinc-100 dark:bg-zinc-800 text-zinc-800 dark:text-zinc-100';
  };

  const tabs: { id: TabType; label: string; icon: LucideIcon }[] = [
    { id: 'leaderboard', label: '랭킹', icon: Trophy },
    { id: 'history', label: '내역', icon: History },
    { id: 'transfer', label: '전송', icon: Send },
  ];

  return (
    <div className="min-h-screen bg-[#f8f8f7] dark:bg-zinc-950">
      <SiteHeader maxWidthClass="max-w-4xl" />

      <main id="main-content" className="max-w-4xl mx-auto px-5 sm:px-8 py-6">
        <div className="flex items-center gap-2 mb-6">
          <Button
            type="button"
            variant="ghost"
            size="sm"
            onClick={() => navigate(-1)}
            aria-label="뒤로 가기"
            className="h-11 w-11 px-0"
          >
            <ArrowLeft className="h-5 w-5" aria-hidden="true" />
          </Button>
          <h1 className="text-2xl font-bold tracking-tight text-zinc-950 dark:text-white">
            포인트
          </h1>
        </div>

        {/* 잔액 카드 */}
        {balance && (
          <motion.div
            {...fadeInUp}
            className="rounded-2xl bg-zinc-900 p-6 mb-6 text-white shadow-sm dark:bg-zinc-900 dark:border dark:border-zinc-800"
          >
            <div className="flex items-center gap-3 mb-4">
              <span className="flex h-11 w-11 items-center justify-center rounded-full bg-white/10">
                <Coins className="h-6 w-6 text-amber-300" aria-hidden="true" />
              </span>
              <div>
                <span className="text-3xl font-bold">{balance.totalPoints.toLocaleString()}</span>
                <span className="text-xl ml-1 text-white/90">P</span>
              </div>
            </div>
            <div className="grid grid-cols-3 gap-4 mt-4 pt-4 border-t border-white/15">
              <div>
                <p className="text-sm text-zinc-300">총 획득</p>
                <p className="font-bold text-white">{balance.lifetimeEarned.toLocaleString()}P</p>
              </div>
              <div>
                <p className="text-sm text-zinc-300">총 사용</p>
                <p className="font-bold text-white">{balance.lifetimeSpent.toLocaleString()}P</p>
              </div>
              <div>
                <p className="text-sm text-zinc-300">현재 순위</p>
                <p className="font-bold text-white">#{balance.currentRank}</p>
              </div>
            </div>
          </motion.div>
        )}

        {/* 탭 */}
        <motion.div
          role="tablist"
          aria-label="포인트 및 랭킹 탭"
          {...fadeInUp}
          transition={{ delay: 0.1 }}
          className="flex gap-1 p-1 bg-zinc-100 dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 rounded-xl mb-6"
        >
          {tabs.map(tab => (
            <button
              key={tab.id}
              type="button"
              role="tab"
              aria-selected={activeTab === tab.id}
              onClick={() => setActiveTab(tab.id)}
              className={cn(
                'flex-1 min-h-[44px] py-2.5 px-4 rounded-lg text-sm font-semibold transition-colors flex items-center justify-center gap-2 focus:outline-none focus-visible:ring-2 focus-visible:ring-zinc-900',
                activeTab === tab.id
                  ? 'bg-white dark:bg-zinc-800 text-zinc-950 dark:text-white shadow-sm'
                  : 'text-zinc-700 dark:text-zinc-300 hover:text-zinc-950 dark:hover:text-white'
              )}
            >
              <tab.icon className="h-4 w-4" aria-hidden="true" />
              <span>{tab.label}</span>
            </button>
          ))}
        </motion.div>

        {/* 탭 콘텐츠 */}
        <AnimatePresence mode="wait">
          {/* 리더보드 탭 */}
          {activeTab === 'leaderboard' && (
            <motion.div key="leaderboard" role="tabpanel" {...fadeInUp}>
              {/* 시즌 토글 */}
              <div className="flex gap-2 mb-4" role="group" aria-label="랭킹 기간 필터">
                <button
                  type="button"
                  aria-pressed={!showSeason}
                  onClick={() => setShowSeason(false)}
                  className={`min-h-[40px] px-4 py-2 rounded-lg font-semibold transition-all ${
                    !showSeason
                      ? 'bg-zinc-900 text-white dark:bg-white dark:text-zinc-900'
                      : 'bg-white border border-zinc-200 text-zinc-700 hover:bg-zinc-50 dark:bg-zinc-900 dark:border-zinc-700 dark:text-zinc-200 dark:hover:bg-zinc-800'
                  }`}
                >
                  전체
                </button>
                <button
                  type="button"
                  aria-pressed={showSeason}
                  onClick={() => setShowSeason(true)}
                  className={`min-h-[40px] px-4 py-2 rounded-lg font-semibold transition-all ${
                    showSeason
                      ? 'bg-zinc-900 text-white dark:bg-white dark:text-zinc-900'
                      : 'bg-white border border-zinc-200 text-zinc-700 hover:bg-zinc-50 dark:bg-zinc-900 dark:border-zinc-700 dark:text-zinc-200 dark:hover:bg-zinc-800'
                  }`}
                >
                  시즌
                </button>
              </div>

              {isLoading ? (
                <div
                  className="flex flex-col items-center justify-center py-16"
                  role="status"
                  aria-label="불러오는 중"
                >
                  <Loader2
                    className="w-10 h-10 animate-spin text-zinc-700 dark:text-zinc-300"
                    aria-hidden="true"
                  />
                </div>
              ) : (
                <motion.div
                  variants={staggerContainer}
                  initial="initial"
                  animate="animate"
                  className="space-y-3"
                >
                  {currentLeaderboard.map(entry => (
                    <motion.div
                      key={entry.userId}
                      variants={fadeInUp}
                      className={cn(
                        'bg-white dark:bg-zinc-900 rounded-xl p-4 border border-zinc-200 dark:border-zinc-800 flex items-center gap-4',
                        entry.rank <= 3 && 'border-amber-300 dark:border-amber-700'
                      )}
                    >
                      <div
                        className={`w-10 h-10 rounded-full flex items-center justify-center font-bold text-sm ${getRankStyle(
                          entry.rank
                        )}`}
                        aria-label={`${entry.rank}위`}
                      >
                        {entry.rank <= 3 ? (
                          <Trophy className="h-4 w-4" aria-hidden="true" />
                        ) : (
                          entry.rank
                        )}
                      </div>
                      <div className="w-12 h-12 rounded-full bg-zinc-900 dark:bg-zinc-100 flex items-center justify-center text-white dark:text-zinc-900 font-bold overflow-hidden">
                        {entry.profileImageUrl ? (
                          <img
                            src={entry.profileImageUrl}
                            alt={entry.nickname}
                            className="w-full h-full object-cover"
                          />
                        ) : (
                          entry.nickname.charAt(0).toUpperCase()
                        )}
                      </div>
                      <div className="flex-1">
                        <h3 className="font-semibold text-zinc-900 dark:text-white">
                          {entry.nickname}
                        </h3>
                        <p className="text-sm text-zinc-600 dark:text-zinc-300">
                          {entry.totalNftsCollected} NFTs
                        </p>
                      </div>
                      <div className="flex items-center gap-2 text-amber-700 dark:text-amber-300">
                        <Coins className="h-4 w-4" aria-hidden="true" />
                        <span className="font-bold">{entry.totalPoints.toLocaleString()}</span>
                      </div>
                    </motion.div>
                  ))}
                </motion.div>
              )}
            </motion.div>
          )}

          {/* 거래 내역 탭 */}
          {activeTab === 'history' && (
            <motion.div key="history" role="tabpanel" {...fadeInUp}>
              {isLoading ? (
                <div
                  className="flex flex-col items-center justify-center py-16"
                  role="status"
                  aria-label="불러오는 중"
                >
                  <Loader2
                    className="w-10 h-10 animate-spin text-zinc-700 dark:text-zinc-300"
                    aria-hidden="true"
                  />
                </div>
              ) : transactions.length === 0 ? (
                <div className="flex flex-col items-center justify-center py-16 text-center">
                  <span className="flex h-14 w-14 items-center justify-center rounded-full bg-zinc-100 dark:bg-zinc-800 mb-4">
                    <Inbox
                      className="h-6 w-6 text-zinc-700 dark:text-zinc-300"
                      aria-hidden="true"
                    />
                  </span>
                  <h3 className="text-xl font-semibold text-zinc-900 dark:text-white mb-2">
                    거래 내역이 없습니다
                  </h3>
                  <p className="text-zinc-600 dark:text-zinc-300">
                    NFT를 수집하여 포인트를 획득해보세요!
                  </p>
                </div>
              ) : (
                <motion.div
                  variants={staggerContainer}
                  initial="initial"
                  animate="animate"
                  className="space-y-3"
                >
                  {transactions.map(tx => {
                    const typeInfo = transactionTypeLabels[tx.type];
                    const isPositive = tx.type === 'EARN' || tx.type === 'TRANSFER_IN';

                    return (
                      <motion.div
                        key={tx.id}
                        variants={fadeInUp}
                        className="bg-white dark:bg-zinc-900 rounded-xl p-4 border border-zinc-200 dark:border-zinc-800 flex items-center gap-4"
                      >
                        <div
                          className={`w-12 h-12 rounded-full flex items-center justify-center ${typeInfo.bgClass} ${typeInfo.textClass}`}
                          aria-hidden="true"
                        >
                          {isPositive ? (
                            <ArrowUpRight className="h-5 w-5" />
                          ) : (
                            <ArrowDownRight className="h-5 w-5" />
                          )}
                        </div>
                        <div className="flex-1">
                          <p className="font-medium text-zinc-900 dark:text-white">
                            {tx.description}
                          </p>
                          <div className="flex items-center gap-2 text-sm">
                            <span className={`font-semibold ${typeInfo.textClass}`}>
                              {typeInfo.label}
                            </span>
                            <span className="text-zinc-600 dark:text-zinc-300" aria-hidden="true">
                              •
                            </span>
                            <span className="text-zinc-600 dark:text-zinc-300">
                              {new Date(tx.createdAt).toLocaleDateString()}
                            </span>
                          </div>
                        </div>
                        <span
                          className={`font-bold text-lg ${
                            isPositive
                              ? 'text-emerald-700 dark:text-emerald-300'
                              : 'text-red-700 dark:text-red-300'
                          }`}
                        >
                          {isPositive ? '+' : '-'}
                          {tx.amount.toLocaleString()}P
                        </span>
                      </motion.div>
                    );
                  })}
                </motion.div>
              )}
            </motion.div>
          )}

          {/* 전송 탭 */}
          {activeTab === 'transfer' && (
            <motion.div key="transfer" role="tabpanel" {...fadeInUp}>
              <Card className="p-6">
                <form onSubmit={handleTransfer}>
                  {transferError && (
                    <p
                      role="alert"
                      className="mb-4 p-3 rounded-xl bg-red-50 dark:bg-red-900/30 border border-red-200 dark:border-red-800 text-red-700 dark:text-red-300 text-sm font-medium"
                    >
                      {transferError}
                    </p>
                  )}

                  <div className="mb-4">
                    <label
                      htmlFor="transfer-receiver-id"
                      className="block text-sm font-semibold text-zinc-700 dark:text-zinc-200 mb-2"
                    >
                      받는 사람 ID
                    </label>
                    <input
                      id="transfer-receiver-id"
                      type="number"
                      value={transferReceiverId}
                      onChange={e => setTransferReceiverId(e.target.value)}
                      placeholder="사용자 ID를 입력하세요"
                      required
                      className="w-full min-h-[44px] bg-white dark:bg-zinc-900 border border-zinc-300 dark:border-zinc-700 rounded-xl px-4 py-3 outline-none text-zinc-900 dark:text-white placeholder-zinc-500 dark:placeholder-zinc-400 focus:ring-2 focus:ring-zinc-900/20 focus:border-zinc-900 dark:focus:ring-zinc-100/20 dark:focus:border-zinc-300 transition-all"
                    />
                  </div>

                  <div className="mb-4">
                    <label
                      htmlFor="transfer-amount"
                      className="block text-sm font-semibold text-zinc-700 dark:text-zinc-200 mb-2"
                    >
                      전송 금액
                    </label>
                    <div className="relative">
                      <input
                        id="transfer-amount"
                        type="number"
                        value={transferAmount}
                        onChange={e => setTransferAmount(e.target.value)}
                        placeholder="0"
                        required
                        min="1"
                        className="w-full min-h-[44px] bg-white dark:bg-zinc-900 border border-zinc-300 dark:border-zinc-700 rounded-xl px-4 py-3 pr-12 outline-none text-zinc-900 dark:text-white placeholder-zinc-500 dark:placeholder-zinc-400 focus:ring-2 focus:ring-zinc-900/20 focus:border-zinc-900 dark:focus:ring-zinc-100/20 dark:focus:border-zinc-300 transition-all"
                      />
                      <span className="absolute right-4 top-1/2 -translate-y-1/2 text-zinc-600 dark:text-zinc-300 font-semibold">
                        P
                      </span>
                    </div>
                    {balance && (
                      <p className="text-sm text-zinc-600 dark:text-zinc-300 mt-2">
                        보유: {balance.totalPoints.toLocaleString()}P
                      </p>
                    )}
                  </div>

                  <div className="mb-6">
                    <label
                      htmlFor="transfer-message"
                      className="block text-sm font-semibold text-zinc-700 dark:text-zinc-200 mb-2"
                    >
                      메시지 (선택)
                    </label>
                    <input
                      id="transfer-message"
                      type="text"
                      value={transferMessage}
                      onChange={e => setTransferMessage(e.target.value)}
                      placeholder="전송 메시지를 입력하세요"
                      className="w-full min-h-[44px] bg-white dark:bg-zinc-900 border border-zinc-300 dark:border-zinc-700 rounded-xl px-4 py-3 outline-none text-zinc-900 dark:text-white placeholder-zinc-500 dark:placeholder-zinc-400 focus:ring-2 focus:ring-zinc-900/20 focus:border-zinc-900 dark:focus:ring-zinc-100/20 dark:focus:border-zinc-300 transition-all"
                    />
                  </div>

                  <Button
                    type="submit"
                    size="lg"
                    disabled={isSending}
                    className="w-full min-h-[48px]"
                  >
                    {isSending ? (
                      <>
                        <Loader2 className="w-5 h-5 animate-spin" aria-hidden="true" />
                        전송 중...
                      </>
                    ) : (
                      <>
                        <Send className="h-4 w-4" aria-hidden="true" />
                        포인트 전송
                      </>
                    )}
                  </Button>
                </form>
              </Card>
            </motion.div>
          )}
        </AnimatePresence>

        {/* Ad Banner */}
        <div className="mt-8">
          <AdBanner adSlot="LEADERBOARD_BOTTOM" adFormat="horizontal" />
        </div>
      </main>
    </div>
  );
};

export default Leaderboard;
