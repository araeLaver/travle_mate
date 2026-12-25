import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Calendar,
  Compass,
  Crown,
  Globe,
  MapPin,
  Plus,
  Search,
  Sparkles,
  Users,
  Wallet,
} from 'lucide-react';
import { groupService, TravelGroup } from '../services/groupService';
import { useToast } from '../components/Toast';
import { getErrorMessage, logError } from '../utils/errorHandler';
import SEOHead from '../components/SEOHead';
import SiteHeader from '../components/SiteHeader';
import { Badge } from '../components/ui/badge';
import { Button } from '../components/ui/button';
import { Card } from '../components/ui/card';
import { cn } from '../lib/utils';

const travelStyles = [
  { value: '', label: '전체 스타일' },
  { value: 'ADVENTURE', label: '모험가' },
  { value: 'CULTURE', label: '문화탐방' },
  { value: 'FOOD', label: '미식투어' },
  { value: 'RELAXATION', label: '힐링여행' },
  { value: 'NATURE', label: '자연관광' },
  { value: 'SHOPPING', label: '쇼핑' },
];

const statusLabels: Record<string, string> = {
  recruiting: '모집중',
  full: '모집완료',
  active: '진행중',
  completed: '완료',
};

const statusVariants: Record<string, 'success' | 'secondary' | 'default' | 'outline'> = {
  recruiting: 'success',
  full: 'secondary',
  active: 'default',
  completed: 'outline',
};

const Groups: React.FC = () => {
  const navigate = useNavigate();
  const toast = useToast();
  const [groups, setGroups] = useState<TravelGroup[]>([]);
  const [filteredGroups, setFilteredGroups] = useState<TravelGroup[]>([]);
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedTab, setSelectedTab] = useState<'all' | 'my' | 'recommended'>('all');
  const [filters, setFilters] = useState({
    destination: '',
    travelStyle: '',
    status: 'recruiting',
  });
  const [isLoading, setIsLoading] = useState(false);
  const [actionLoading, setActionLoading] = useState<string | null>(null);

  useEffect(() => {
    loadGroups();
  }, [selectedTab]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    filterGroups();
  }, [groups, searchQuery, filters]); // eslint-disable-line react-hooks/exhaustive-deps

  const loadGroups = async () => {
    setIsLoading(true);

    try {
      let loadedGroups: TravelGroup[] = [];

      switch (selectedTab) {
        case 'all':
          loadedGroups = await groupService.getAllGroups();
          break;
        case 'my':
          loadedGroups = await groupService.getMyGroups();
          break;
        case 'recommended':
          loadedGroups = await groupService.getRecommendedGroups();
          break;
      }

      setGroups(loadedGroups);
    } catch (error) {
      logError('Groups.loadGroups', error);
      toast.error(getErrorMessage(error));
    } finally {
      setIsLoading(false);
    }
  };

  const filterGroups = async () => {
    let filtered = [...groups];

    if (searchQuery.trim()) {
      try {
        filtered = await groupService.searchGroups(searchQuery.trim(), {
          destination: filters.destination || undefined,
          travelStyle:
            filters.travelStyle && filters.travelStyle !== '' ? filters.travelStyle : undefined,
          status: filters.status || undefined,
        });
      } catch {
        // 에러 발생 시 로컬 필터링 사용
      }
    } else {
      if (filters.destination) {
        filtered = filtered.filter(group =>
          group.destination.toLowerCase().includes(filters.destination.toLowerCase())
        );
      }

      if (filters.travelStyle && filters.travelStyle !== '') {
        filtered = filtered.filter(group => group.travelStyle === filters.travelStyle);
      }

      if (filters.status) {
        filtered = filtered.filter(group => group.status === filters.status);
      }
    }

    setFilteredGroups(filtered);
  };

  const handleJoinGroup = async (groupId: string) => {
    setActionLoading(`join-${groupId}`);
    try {
      const success = await groupService.joinGroup(groupId);
      if (success) {
        toast.success('그룹에 성공적으로 가입했습니다!');
        await loadGroups();
      }
    } catch (error) {
      logError('Groups.handleJoinGroup', error);
      toast.error(getErrorMessage(error));
    } finally {
      setActionLoading(null);
    }
  };

  const handleLeaveGroup = async (groupId: string) => {
    if (!window.confirm('정말 그룹에서 탈퇴하시겠습니까?')) return;

    setActionLoading(`leave-${groupId}`);
    try {
      const success = await groupService.leaveGroup(groupId);
      if (success) {
        toast.info('그룹에서 탈퇴했습니다.');
        await loadGroups();
      }
    } catch (error) {
      logError('Groups.handleLeaveGroup', error);
      toast.error(getErrorMessage(error));
    } finally {
      setActionLoading(null);
    }
  };

  const formatDate = (date: Date) => {
    return new Intl.DateTimeFormat('ko-KR', {
      month: 'long',
      day: 'numeric',
    }).format(date);
  };

  const formatBudget = (budget?: { min: number; max: number; currency: string }) => {
    if (!budget) return '예산 미정';
    const min = (budget.min / 10000).toFixed(0);
    const max = (budget.max / 10000).toFixed(0);
    return `${min}~${max}만원`;
  };

  const isMyGroup = (group: TravelGroup) => {
    return group.members.some(member => member.id === groupService.getCurrentUserId());
  };

  const tabs = [
    { id: 'all', label: '전체 그룹', icon: Globe },
    { id: 'my', label: '내 그룹', icon: Users },
    { id: 'recommended', label: '추천 그룹', icon: Sparkles },
  ] as const;

  return (
    <div className="light-surface min-h-screen bg-[#f8f8f7] text-zinc-900">
      <SEOHead
        title="여행 동행 모집글 찾기"
        description="여행지와 날짜가 맞는 동행 모집글을 찾아 식사, 카페, 반나절 일정에 함께할 사람을 만나보세요."
        canonical="https://doorimate.co.kr/groups"
      />
      <SiteHeader maxWidthClass="max-w-5xl" />

      <main className="mx-auto max-w-5xl px-5 py-10 sm:px-8 sm:py-12">
        {/* Editorial Header */}
        <header className="mb-8 flex flex-col gap-5 border-b border-zinc-200/80 pb-8 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <p className="text-xs font-semibold uppercase tracking-wider text-zinc-500">
              Travel Groups
            </p>
            <h1 className="mt-2 text-2xl font-extrabold tracking-tight text-zinc-950 sm:text-3xl">
              일정이 맞는 동행 찾기
            </h1>
            <p className="mt-2 text-sm text-zinc-600">
              하루 종일 붙어있지 않아도 괜찮아요. 식사·카페·반나절 산책만 함께할 동행을 찾아보세요.
            </p>
          </div>
          <Button onClick={() => navigate('/groups/create')} size="lg" className="shrink-0 gap-2">
            <Plus className="h-4 w-4" />새 그룹 만들기
          </Button>
        </header>

        {/* Tabs */}
        <div
          className="mb-6 inline-flex rounded-xl border border-zinc-200 bg-white p-1"
          role="tablist"
          aria-label="그룹 카테고리"
        >
          {tabs.map(tab => {
            const Icon = tab.icon;
            const active = selectedTab === tab.id;
            return (
              <button
                key={tab.id}
                onClick={() => setSelectedTab(tab.id)}
                className={cn(
                  'inline-flex items-center gap-2 rounded-lg px-4 py-2 text-sm font-semibold transition-colors',
                  active
                    ? 'bg-zinc-900 text-white'
                    : 'text-zinc-600 hover:bg-zinc-100 hover:text-zinc-950'
                )}
                role="tab"
                aria-selected={active}
              >
                <Icon className="h-4 w-4" />
                <span>{tab.label}</span>
              </button>
            );
          })}
        </div>

        {/* Search and Filters */}
        <Card className="mb-8 p-4 sm:p-5">
          <div className="flex flex-col gap-3 lg:flex-row">
            <div className="relative flex-1">
              <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-zinc-400" />
              <input
                type="search"
                placeholder="그룹명, 목적지, 태그로 검색..."
                value={searchQuery}
                onChange={e => setSearchQuery(e.target.value)}
                className="h-10 w-full rounded-lg border border-zinc-200 bg-zinc-50 pl-10 pr-4 text-sm text-zinc-900 placeholder:text-zinc-400 focus:border-zinc-400 focus:bg-white focus:outline-none"
              />
            </div>

            <div className="flex flex-wrap gap-2.5">
              <select
                value={filters.destination}
                onChange={e => setFilters({ ...filters, destination: e.target.value })}
                className="h-10 rounded-lg border border-zinc-200 bg-white px-3 text-sm text-zinc-800 focus:border-zinc-400 focus:outline-none"
              >
                <option value="">전체 지역</option>
                <option value="서울">서울</option>
                <option value="경기">경기</option>
                <option value="부산">부산</option>
                <option value="제주">제주</option>
                <option value="경주">경주</option>
                <option value="강릉">강릉</option>
                <option value="여수">여수</option>
                <option value="전주">전주</option>
              </select>

              <select
                value={filters.travelStyle}
                onChange={e => setFilters({ ...filters, travelStyle: e.target.value })}
                className="h-10 rounded-lg border border-zinc-200 bg-white px-3 text-sm text-zinc-800 focus:border-zinc-400 focus:outline-none"
              >
                {travelStyles.map(style => (
                  <option key={style.value} value={style.value}>
                    {style.label}
                  </option>
                ))}
              </select>

              <select
                value={filters.status}
                onChange={e => setFilters({ ...filters, status: e.target.value })}
                className="h-10 rounded-lg border border-zinc-200 bg-white px-3 text-sm text-zinc-800 focus:border-zinc-400 focus:outline-none"
              >
                <option value="">전체 상태</option>
                <option value="recruiting">모집중</option>
                <option value="full">모집완료</option>
                <option value="active">진행중</option>
              </select>
            </div>
          </div>
        </Card>

        {/* Groups List */}
        {isLoading ? (
          <div className="flex flex-col items-center justify-center py-20">
            <div className="mb-4 h-9 w-9 animate-spin rounded-full border-2 border-zinc-200 border-t-zinc-900" />
            <p className="text-sm text-zinc-500">여행 그룹을 불러오는 중...</p>
          </div>
        ) : filteredGroups.length === 0 ? (
          <Card className="py-16 text-center px-6">
            <div className="mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-xl bg-zinc-100 text-zinc-600">
              <Compass className="h-6 w-6" />
            </div>
            <h2 className="text-lg font-bold text-zinc-900">
              아직 조건에 맞는 동행 모집글이 없어요
            </h2>
            <p className="mt-1.5 text-sm text-zinc-500">
              밥 한 끼나 반나절 동행도 괜찮아요. 먼저 모집하고 링크로 초대해보세요.
            </p>
            <Button onClick={() => navigate('/groups/create')} className="mt-6 gap-2">
              <Plus className="h-4 w-4" />내 동행 모집글 만들기
            </Button>
          </Card>
        ) : (
          <div className="grid grid-cols-1 gap-5 md:grid-cols-2 lg:grid-cols-3" role="list">
            {filteredGroups.map(group => (
              <Card
                key={group.id}
                className="flex flex-col overflow-hidden transition-shadow hover:shadow-md"
                role="listitem"
              >
                {group.coverImage && (
                  <div className="relative h-40 overflow-hidden border-b border-zinc-100">
                    <img
                      src={group.coverImage}
                      alt={`${group.name} 그룹 커버`}
                      className="h-full w-full object-cover"
                    />
                    <Badge
                      variant={statusVariants[group.status] ?? 'secondary'}
                      className="absolute right-3 top-3 shadow-xs"
                    >
                      {statusLabels[group.status] ?? group.status}
                    </Badge>
                  </div>
                )}

                <div className="flex flex-1 flex-col p-5">
                  <div className="mb-3 flex items-start justify-between gap-2">
                    <h3 className="line-clamp-1 text-base font-bold text-zinc-950">{group.name}</h3>
                    <span className="inline-flex shrink-0 items-center gap-1 text-xs font-medium text-zinc-500">
                      <Users className="h-3.5 w-3.5" />
                      {group.currentMembers}/{group.maxMembers}
                    </span>
                  </div>

                  <div className="mb-3 space-y-1.5 text-xs text-zinc-600">
                    <p className="flex items-center gap-2">
                      <MapPin className="h-3.5 w-3.5 text-zinc-400" />
                      {group.destination}
                    </p>
                    <p className="flex items-center gap-2">
                      <Calendar className="h-3.5 w-3.5 text-zinc-400" />
                      {formatDate(group.startDate)} - {formatDate(group.endDate)}
                    </p>
                    <p className="flex items-center gap-2">
                      <Wallet className="h-3.5 w-3.5 text-zinc-400" />
                      {formatBudget(group.budget)}
                    </p>
                  </div>

                  <p className="mb-4 line-clamp-2 text-sm leading-relaxed text-zinc-600">
                    {group.description}
                  </p>

                  {group.tags.length > 0 && (
                    <div className="mb-4 flex flex-wrap gap-1.5">
                      {group.tags.slice(0, 3).map((tag, idx) => (
                        <Badge key={idx} variant="secondary" className="font-medium">
                          #{tag}
                        </Badge>
                      ))}
                    </div>
                  )}

                  <div className="mb-4 mt-auto flex items-center gap-1.5 border-t border-zinc-100 pt-3 text-xs text-zinc-500">
                    <Crown className="h-3.5 w-3.5 text-amber-500" />
                    <span>리더:</span>
                    <span className="font-semibold text-zinc-800">
                      {group.members.find(m => m.role === 'leader')?.name || '알 수 없음'}
                    </span>
                  </div>

                  <div className="flex gap-2">
                    {isMyGroup(group) ? (
                      <>
                        <Button
                          variant="outline"
                          onClick={() => navigate(`/groups/${group.id}`)}
                          className="flex-1"
                        >
                          그룹 보기
                        </Button>
                        {group.members.find(m => m.id === groupService.getCurrentUserId())?.role !==
                          'leader' && (
                          <Button
                            variant="outline"
                            onClick={() => handleLeaveGroup(group.id)}
                            disabled={actionLoading === `leave-${group.id}`}
                            className="border-red-200 text-red-600 hover:bg-red-50 hover:text-red-700"
                          >
                            {actionLoading === `leave-${group.id}` ? '...' : '탈퇴'}
                          </Button>
                        )}
                      </>
                    ) : (
                      <>
                        <Button
                          variant="outline"
                          onClick={() => navigate(`/groups/${group.id}`)}
                          className="flex-1"
                        >
                          상세보기
                        </Button>
                        {group.status === 'recruiting' && (
                          <Button
                            onClick={() => handleJoinGroup(group.id)}
                            disabled={actionLoading === `join-${group.id}`}
                            className="flex-1"
                          >
                            {actionLoading === `join-${group.id}` ? '가입중...' : '가입하기'}
                          </Button>
                        )}
                      </>
                    )}
                  </div>
                </div>
              </Card>
            ))}
          </div>
        )}
      </main>
    </div>
  );
};

export default Groups;
