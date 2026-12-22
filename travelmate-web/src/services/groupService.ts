import { apiClient, ApiError } from './apiClient';
import { TravelGroupApiResponse, GroupMemberApiResponse } from '../types';
import { logger } from '../lib/utils';

export interface TravelGroup {
  id: string;
  name: string;
  description: string;
  destination: string;
  startDate: Date;
  endDate: Date;
  maxMembers: number;
  currentMembers: number;
  members: GroupMember[];
  tags: string[];
  coverImage?: string;
  createdBy: string;
  createdAt: Date;
  status: 'recruiting' | 'full' | 'active' | 'completed';
  budget?: {
    min: number;
    max: number;
    currency: string;
  };
  travelStyle: string;
  requirements: string[];
}

export interface GroupMember {
  id: string;
  name: string;
  profileImage?: string;
  joinedAt: Date;
  role: 'leader' | 'member';
  status: 'active' | 'pending' | 'left';
  age?: number;
  travelStyle?: string;
}

export interface CreateGroupRequest {
  name: string;
  description: string;
  destination: string;
  startDate: Date;
  endDate: Date;
  maxMembers: number;
  tags: string[];
  coverImage?: string;
  budget?: {
    min: number;
    max: number;
    currency: string;
  };
  travelStyle: string;
  requirements: string[];
}

class GroupService {
  private useMock: boolean = false; // Mock 데이터 사용 여부 (개발/테스트용)
  private groups: Map<string, TravelGroup> = new Map();
  private currentUserId: string;
  private mockInitialized: boolean = false;

  constructor() {
    this.currentUserId = localStorage.getItem('tempUserId') || this.generateUserId();
    localStorage.setItem('tempUserId', this.currentUserId);

    // Mock 모드일 때만 초기 데이터 로드
    if (this.useMock) {
      this.initializeMockData();
    }
  }

  // Mock 데이터 초기화 확인 (fallback용)
  private ensureMockData(): void {
    if (!this.mockInitialized) {
      this.initializeMockData();
      this.mockInitialized = true;
    }
  }

  // Mock 데이터 가져오기 (fallback용)
  private getMockGroups(): TravelGroup[] {
    this.ensureMockData();
    return Array.from(this.groups.values()).sort(
      (a, b) => b.createdAt.getTime() - a.createdAt.getTime()
    );
  }

  private generateUserId(): string {
    return 'user_' + Math.random().toString(36).substr(2, 9);
  }

  // Mock 모드 설정 (테스트용)
  setMockMode(useMock: boolean): void {
    this.useMock = useMock;
    if (useMock) {
      this.initializeMockData();
    }
  }

  private initializeMockData(): void {
    // 기존 데이터 초기화 (테스트 간 상태 유지 방지)
    this.groups.clear();
    this.mockInitialized = true;

    const DAY_MS = 24 * 60 * 60 * 1000;
    const now = Date.now();

    const mockGroups: TravelGroup[] = [
      {
        id: 'group_1',
        name: '🍊 제주 올레길 & 감성 카페 투어',
        description:
          '애월 바다 카페부터 올레 7코스 해안 산책, 성산 일출까지! 여유로운 템포로 제주의 자연과 로컬 맛집을 함께 즐길 여행 메이트를 모집합니다.',
        destination: '제주 (애월 · 서귀포 · 성산)',
        startDate: new Date(now + 10 * DAY_MS),
        endDate: new Date(now + 13 * DAY_MS),
        maxMembers: 6,
        currentMembers: 4,
        members: [
          {
            id: 'leader_1',
            name: '제주올레러버',
            joinedAt: new Date(now - 5 * DAY_MS),
            role: 'leader',
            status: 'active',
            age: 29,
            travelStyle: 'RELAXATION',
          },
          {
            id: 'member_1',
            name: '바다산책러',
            joinedAt: new Date(now - 3 * DAY_MS),
            role: 'member',
            status: 'active',
            age: 26,
            travelStyle: 'NATURE',
          },
          {
            id: 'member_2',
            name: '카페순례자',
            joinedAt: new Date(now - 2 * DAY_MS),
            role: 'member',
            status: 'active',
            age: 31,
            travelStyle: 'RELAXATION',
          },
          {
            id: 'member_3',
            name: '필름카메라',
            joinedAt: new Date(now - 1 * DAY_MS),
            role: 'member',
            status: 'active',
            age: 28,
            travelStyle: 'CULTURE',
          },
        ],
        tags: ['제주', '올레길', '카페투어', '힐링여행'],
        coverImage:
          'https://images.unsplash.com/photo-1507525428034-b723cf961d3e?auto=format&fit=crop&w=1000&q=80',
        createdBy: 'leader_1',
        createdAt: new Date(now - 1 * DAY_MS),
        status: 'recruiting',
        budget: {
          min: 280000,
          max: 450000,
          currency: 'KRW',
        },
        travelStyle: 'RELAXATION',
        requirements: ['여유로운 도보 여행 선호', '감성 카페·사진 좋아하는 분', '운전 가능자 우대'],
      },
      {
        id: 'group_2',
        name: '🍣 도쿄 미식 & 골목 카페 투어',
        description:
          '츠키지 장외시장 스시부터 나카메구로 로스터리 카페, 시부야 스카이 야경까지 도쿄의 핫플과 숨은 로컬 맛집을 함께 탐방하는 미식 여행입니다.',
        destination: '도쿄 (시부야 · 나카메구로 · 긴자)',
        startDate: new Date(now + 14 * DAY_MS),
        endDate: new Date(now + 18 * DAY_MS),
        maxMembers: 5,
        currentMembers: 3,
        members: [
          {
            id: 'leader_2',
            name: '도쿄미식가',
            joinedAt: new Date(now - 6 * DAY_MS),
            role: 'leader',
            status: 'active',
            age: 32,
            travelStyle: 'FOOD',
          },
          {
            id: 'member_2_1',
            name: '라멘탐험가',
            joinedAt: new Date(now - 4 * DAY_MS),
            role: 'member',
            status: 'active',
            age: 27,
            travelStyle: 'FOOD',
          },
          {
            id: 'member_2_2',
            name: '도쿄산책',
            joinedAt: new Date(now - 2 * DAY_MS),
            role: 'member',
            status: 'active',
            age: 30,
            travelStyle: 'SHOPPING',
          },
        ],
        tags: ['도쿄', '미식투어', '스시', '카페'],
        coverImage:
          'https://images.unsplash.com/photo-1540959733332-eab4deabeeaf?auto=format&fit=crop&w=1000&q=80',
        createdBy: 'leader_2',
        createdAt: new Date(now - 2 * DAY_MS),
        status: 'recruiting',
        budget: {
          min: 750000,
          max: 1150000,
          currency: 'KRW',
        },
        travelStyle: 'FOOD',
        requirements: [
          '다양한 일본 로컬 음식 환영',
          '하루 1.5만보 걷기 가능',
          '시간 약속 철저한 분',
        ],
      },
      {
        id: 'group_3',
        name: '🏯 오사카 3박 4일 먹방 & 교토 산책',
        description:
          '도톤보리 야식 투어, 쿠로몬 시장, 우메다 야경과 교토 기요미즈데라 당일치기까지 알차게 담은 오사카 3박 4일 인기 코스입니다.',
        destination: '오사카 · 교토',
        startDate: new Date(now + 18 * DAY_MS),
        endDate: new Date(now + 21 * DAY_MS),
        maxMembers: 6,
        currentMembers: 4,
        members: [
          {
            id: 'leader_3',
            name: '간사이먹방러',
            joinedAt: new Date(now - 7 * DAY_MS),
            role: 'leader',
            status: 'active',
            age: 27,
            travelStyle: 'FOOD',
          },
          {
            id: 'member_3_1',
            name: '교토감성',
            joinedAt: new Date(now - 5 * DAY_MS),
            role: 'member',
            status: 'active',
            age: 25,
            travelStyle: 'CULTURE',
          },
          {
            id: 'member_3_2',
            name: '타코야키러버',
            joinedAt: new Date(now - 3 * DAY_MS),
            role: 'member',
            status: 'active',
            age: 29,
            travelStyle: 'FOOD',
          },
          {
            id: 'member_3_3',
            name: '간사이패스',
            joinedAt: new Date(now - 2 * DAY_MS),
            role: 'member',
            status: 'active',
            age: 28,
            travelStyle: 'SHOPPING',
          },
        ],
        tags: ['오사카', '교토', '3박4일', '먹방여행'],
        coverImage:
          'https://images.unsplash.com/photo-1590559899731-a382839e5549?auto=format&fit=crop&w=1000&q=80',
        createdBy: 'leader_3',
        createdAt: new Date(now - 3 * DAY_MS),
        status: 'recruiting',
        budget: {
          min: 600000,
          max: 900000,
          currency: 'KRW',
        },
        travelStyle: 'FOOD',
        requirements: ['길거리 음식 좋아하는 분', '교토 오전 출발 가능', '즐겁게 소통하는 분'],
      },
      {
        id: 'group_4',
        name: '🌙 방콕 야시장 & 루프탑 시티 투어',
        description:
          '왓 아룬 선셋 뷰와 쩟페어 야시장 먹방, 차오프라야 야경 크루즈, 가성비 호캉스까지 방콕의 낮과 밤을 함께 즐길 동행을 찾아요.',
        destination: '방콕 (짜뚜짝 · 아속 · 차오프라야)',
        startDate: new Date(now + 22 * DAY_MS),
        endDate: new Date(now + 26 * DAY_MS),
        maxMembers: 6,
        currentMembers: 3,
        members: [
          {
            id: 'leader_4',
            name: '방콕나이트워커',
            joinedAt: new Date(now - 8 * DAY_MS),
            role: 'leader',
            status: 'active',
            age: 30,
            travelStyle: 'ADVENTURE',
          },
          {
            id: 'member_4_1',
            name: '루프탑매니아',
            joinedAt: new Date(now - 5 * DAY_MS),
            role: 'member',
            status: 'active',
            age: 28,
            travelStyle: 'RELAXATION',
          },
          {
            id: 'member_4_2',
            name: '팟타이장인',
            joinedAt: new Date(now - 3 * DAY_MS),
            role: 'member',
            status: 'active',
            age: 26,
            travelStyle: 'FOOD',
          },
        ],
        tags: ['방콕', '야시장', '루프탑', '동남아여행'],
        coverImage:
          'https://images.unsplash.com/photo-1508009603885-50cf7c579365?auto=format&fit=crop&w=1000&q=80',
        createdBy: 'leader_4',
        createdAt: new Date(now - 4 * DAY_MS),
        status: 'recruiting',
        budget: {
          min: 550000,
          max: 850000,
          currency: 'KRW',
        },
        travelStyle: 'ADVENTURE',
        requirements: ['향신료·태국 음식 괜찮은 분', '야시장 나이트 투어 환영', '유연한 일정 선호'],
      },
      {
        id: 'group_5',
        name: '🌊 강릉 바다 워케이션 & 커피 로드',
        description:
          '오전엔 바다 뷰 카페에서 집중하고, 오후엔 경포호 자전거와 초당순두부 맛집을 즐기는 강릉 주말·워케이션 소규모 모임입니다.',
        destination: '강릉 (안목해변 · 경포 · 사천)',
        startDate: new Date(now + 6 * DAY_MS),
        endDate: new Date(now + 8 * DAY_MS),
        maxMembers: 4,
        currentMembers: 3,
        members: [
          {
            id: 'leader_5',
            name: '동해워케이션',
            joinedAt: new Date(now - 5 * DAY_MS),
            role: 'leader',
            status: 'active',
            age: 28,
            travelStyle: 'RELAXATION',
          },
          {
            id: 'member_5_1',
            name: '노트북유목민',
            joinedAt: new Date(now - 3 * DAY_MS),
            role: 'member',
            status: 'active',
            age: 31,
            travelStyle: 'RELAXATION',
          },
          {
            id: 'member_5_2',
            name: '강릉커피러',
            joinedAt: new Date(now - 1 * DAY_MS),
            role: 'member',
            status: 'active',
            age: 27,
            travelStyle: 'FOOD',
          },
        ],
        tags: ['강릉', '워케이션', '커피로드', '주말여행'],
        coverImage:
          'https://images.unsplash.com/photo-1501785888041-af3ef285b470?auto=format&fit=crop&w=1000&q=80',
        createdBy: 'leader_5',
        createdAt: new Date(now - 5 * DAY_MS),
        status: 'recruiting',
        budget: {
          min: 180000,
          max: 300000,
          currency: 'KRW',
        },
        travelStyle: 'RELAXATION',
        requirements: ['조용한 카페 작업 매너', 'KTX 강릉역 합류 가능', '커피·바다 좋아하는 분'],
      },
      {
        id: 'group_6',
        name: '🎨 파리 미술관 & 세느강 감성 산책',
        description:
          '루브르·오르세·오랑주리 미술관 집중 관람과 마레지구 베이커리, 화이트 에펠 피크닉을 함께하는 파리 문화예술 소그룹입니다.',
        destination: '파리 (루브르 · 오르세 · 마레지구)',
        startDate: new Date(now + 28 * DAY_MS),
        endDate: new Date(now + 33 * DAY_MS),
        maxMembers: 4,
        currentMembers: 4,
        members: [
          {
            id: 'leader_6',
            name: '파리산책자',
            joinedAt: new Date(now - 10 * DAY_MS),
            role: 'leader',
            status: 'active',
            age: 31,
            travelStyle: 'CULTURE',
          },
          {
            id: 'member_6_1',
            name: '인상파덕후',
            joinedAt: new Date(now - 8 * DAY_MS),
            role: 'member',
            status: 'active',
            age: 29,
            travelStyle: 'CULTURE',
          },
          {
            id: 'member_6_2',
            name: '크루아상러버',
            joinedAt: new Date(now - 6 * DAY_MS),
            role: 'member',
            status: 'active',
            age: 27,
            travelStyle: 'FOOD',
          },
          {
            id: 'member_6_3',
            name: '세느강노을',
            joinedAt: new Date(now - 4 * DAY_MS),
            role: 'member',
            status: 'active',
            age: 33,
            travelStyle: 'CULTURE',
          },
        ],
        tags: ['파리', '미술관', '유럽여행', '문화탐방'],
        coverImage:
          'https://images.unsplash.com/photo-1502602898657-3e91760cbb34?auto=format&fit=crop&w=1000&q=80',
        createdBy: 'leader_6',
        createdAt: new Date(now - 6 * DAY_MS),
        status: 'full',
        budget: {
          min: 1800000,
          max: 2600000,
          currency: 'KRW',
        },
        travelStyle: 'CULTURE',
        requirements: [
          '미술관 관람 좋아하는 분',
          '뮤지엄패스 사전 준비',
          '유럽 배낭·자유여행 경험자 우대',
        ],
      },
      {
        id: 'group_7',
        name: '🍜 부산 로컬 맛집 & 해운대 야경 투어',
        description:
          '부산 토박이 리더와 함께 돼지국밥, 밀면, 민락회타운부터 해운대 스카이캡슐과 영도 흰여울마을까지 즐기는 2박 3일 미식 여행!',
        destination: '부산 (해운대 · 광안리 · 영도)',
        startDate: new Date(now + 12 * DAY_MS),
        endDate: new Date(now + 14 * DAY_MS),
        maxMembers: 5,
        currentMembers: 3,
        members: [
          {
            id: 'leader_7',
            name: '부산로컬가이드',
            joinedAt: new Date(now - 7 * DAY_MS),
            role: 'leader',
            status: 'active',
            age: 33,
            travelStyle: 'FOOD',
          },
          {
            id: 'member_7_1',
            name: '광안리야경',
            joinedAt: new Date(now - 4 * DAY_MS),
            role: 'member',
            status: 'active',
            age: 26,
            travelStyle: 'FOOD',
          },
          {
            id: 'member_7_2',
            name: '밀면러버',
            joinedAt: new Date(now - 2 * DAY_MS),
            role: 'member',
            status: 'active',
            age: 29,
            travelStyle: 'RELAXATION',
          },
        ],
        tags: ['부산', '로컬맛집', '해운대', '야경투어'],
        coverImage:
          'https://images.unsplash.com/photo-1538485399081-7191377e8241?auto=format&fit=crop&w=1000&q=80',
        createdBy: 'leader_7',
        createdAt: new Date(now - 7 * DAY_MS),
        status: 'recruiting',
        budget: {
          min: 200000,
          max: 350000,
          currency: 'KRW',
        },
        travelStyle: 'FOOD',
        requirements: [
          '해산물·국밥 좋아하는 분',
          '스카이캡슐 사전 예약 동참',
          '사진 찍기 좋아하는 분',
        ],
      },
      {
        id: 'group_8',
        name: '🏔️ 스위스 알프스 파노라마 트레킹',
        description:
          '인터라켄, 그린델발트 피르스트, 체르마트 마테호른까지 스위스 패스로 기차 여행과 알프스 하이킹을 함께 즐기는 대자연 원정대입니다.',
        destination: '스위스 (인터라켄 · 그린델발트 · 체르마트)',
        startDate: new Date(now + 35 * DAY_MS),
        endDate: new Date(now + 41 * DAY_MS),
        maxMembers: 8,
        currentMembers: 5,
        members: [
          {
            id: 'leader_8',
            name: '알프스트레커',
            joinedAt: new Date(now - 11 * DAY_MS),
            role: 'leader',
            status: 'active',
            age: 34,
            travelStyle: 'NATURE',
          },
          {
            id: 'member_8_1',
            name: '융프라우뷰',
            joinedAt: new Date(now - 9 * DAY_MS),
            role: 'member',
            status: 'active',
            age: 30,
            travelStyle: 'ADVENTURE',
          },
          {
            id: 'member_8_2',
            name: '기차여행러',
            joinedAt: new Date(now - 7 * DAY_MS),
            role: 'member',
            status: 'active',
            age: 28,
            travelStyle: 'NATURE',
          },
          {
            id: 'member_8_3',
            name: '호수사진가',
            joinedAt: new Date(now - 5 * DAY_MS),
            role: 'member',
            status: 'active',
            age: 32,
            travelStyle: 'NATURE',
          },
          {
            id: 'member_8_4',
            name: '마테호른꿈',
            joinedAt: new Date(now - 3 * DAY_MS),
            role: 'member',
            status: 'active',
            age: 27,
            travelStyle: 'ADVENTURE',
          },
        ],
        tags: ['스위스', '알프스', '트레킹', '자연관광'],
        coverImage:
          'https://images.unsplash.com/photo-1530122037265-a5f1f91d3b99?auto=format&fit=crop&w=1000&q=80',
        createdBy: 'leader_8',
        createdAt: new Date(now - 8 * DAY_MS),
        status: 'recruiting',
        budget: {
          min: 2400000,
          max: 3400000,
          currency: 'KRW',
        },
        travelStyle: 'NATURE',
        requirements: ['초급~중급 하이킹 가능 체력', '방수 등산화·바람막이 준비', '안전 수칙 준수'],
      },
    ];

    mockGroups.forEach(group => {
      this.groups.set(group.id, group);
    });
  }

  private filterLocalGroups(
    source: TravelGroup[],
    query: string,
    filters?: {
      destination?: string;
      travelStyle?: string;
      status?: string;
      tags?: string[];
      dateRange?: { start: Date; end: Date };
    }
  ): TravelGroup[] {
    let groups = [...source];

    // 텍스트 검색
    if (query.trim()) {
      const searchTerm = query.toLowerCase();
      groups = groups.filter(
        group =>
          group.name.toLowerCase().includes(searchTerm) ||
          group.description.toLowerCase().includes(searchTerm) ||
          group.destination.toLowerCase().includes(searchTerm) ||
          group.tags.some(tag => tag.toLowerCase().includes(searchTerm))
      );
    }

    // 필터 적용
    if (filters) {
      if (filters.destination) {
        groups = groups.filter(group =>
          group.destination.toLowerCase().includes(filters.destination!.toLowerCase())
        );
      }

      if (filters.travelStyle) {
        groups = groups.filter(group => group.travelStyle === filters.travelStyle);
      }

      if (filters.status) {
        groups = groups.filter(group => group.status === filters.status);
      }

      if (filters.tags && filters.tags.length > 0) {
        groups = groups.filter(group => filters.tags!.some(tag => group.tags.includes(tag)));
      }

      if (filters.dateRange) {
        groups = groups.filter(
          group =>
            group.startDate >= filters.dateRange!.start && group.endDate <= filters.dateRange!.end
        );
      }
    }

    return groups.sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime());
  }

  // 모든 그룹 조회
  async getAllGroups(): Promise<TravelGroup[]> {
    if (this.useMock) {
      return Array.from(this.groups.values()).sort(
        (a, b) => b.createdAt.getTime() - a.createdAt.getTime()
      );
    }

    try {
      const response = await apiClient.get<TravelGroupApiResponse[]>('/groups');
      if (!Array.isArray(response) || response.length === 0) {
        // 콜드 스타트: 백엔드에 아직 공개 그룹이 없을 때 추천 공개 그룹 fallback 반환
        return this.getMockGroups();
      }
      return response.map(group => this.mapToTravelGroup(group));
    } catch (error) {
      logger.error('Failed to fetch groups, using mock data:', error);
      // API 실패 시 (비회원/백엔드 미연결 등) 추천 공개 그룹 fallback 반환
      return this.getMockGroups();
    }
  }

  // 특정 그룹 조회
  async getGroup(groupId: string): Promise<TravelGroup | null> {
    if (this.useMock) {
      return this.groups.get(groupId) || null;
    }

    try {
      const response = await apiClient.get<TravelGroupApiResponse>(`/groups/${groupId}`);
      if (!response) {
        return this.getMockGroups().find(group => group.id === groupId) || null;
      }
      return this.mapToTravelGroup(response);
    } catch (error) {
      logger.error('Failed to fetch group:', error);
      // fallback 추천 그룹 상세 진입 시 로컬 추천 데이터에서 조회
      return this.getMockGroups().find(group => group.id === groupId) || null;
    }
  }

  // 그룹 검색
  async searchGroups(
    query: string,
    filters?: {
      destination?: string;
      travelStyle?: string;
      status?: string;
      tags?: string[];
      dateRange?: { start: Date; end: Date };
    }
  ): Promise<TravelGroup[]> {
    if (this.useMock) {
      return this.filterLocalGroups(Array.from(this.groups.values()), query, filters);
    }

    try {
      // 쿼리 파라미터 구성
      const params = new URLSearchParams();
      if (query) params.append('query', query);
      if (filters?.destination) params.append('destination', filters.destination);
      if (filters?.travelStyle) params.append('travelStyle', filters.travelStyle);
      if (filters?.status) params.append('status', filters.status);

      const response = await apiClient.get<TravelGroupApiResponse[]>(
        `/groups?${params.toString()}`
      );
      if (!Array.isArray(response) || response.length === 0) {
        return this.filterLocalGroups(this.getMockGroups(), query, filters);
      }
      return response.map(group => this.mapToTravelGroup(group));
    } catch (error) {
      logger.error('Failed to search groups, falling back to local recommended groups:', error);
      return this.filterLocalGroups(this.getMockGroups(), query, filters);
    }
  }

  // 새 그룹 생성
  async createGroup(request: CreateGroupRequest): Promise<TravelGroup> {
    if (this.useMock) {
      const newGroup: TravelGroup = {
        id: 'group_' + Date.now() + '_' + Math.random().toString(36).substr(2, 9),
        ...request,
        currentMembers: 1,
        members: [
          {
            id: this.currentUserId,
            name: '나',
            joinedAt: new Date(),
            role: 'leader',
            status: 'active',
          },
        ],
        createdBy: this.currentUserId,
        createdAt: new Date(),
        status: 'recruiting',
      };

      this.groups.set(newGroup.id, newGroup);
      return newGroup;
    }

    try {
      const response = await apiClient.post<TravelGroupApiResponse>('/groups', {
        title: request.name,
        description: request.description,
        destination: request.destination,
        startDate: request.startDate.toISOString(),
        endDate: request.endDate.toISOString(),
        maxMembers: request.maxMembers,
        travelStyle: request.travelStyle,
        requirements: request.requirements.join(','),
        budgetRange: request.budget ? `${request.budget.min}-${request.budget.max}` : undefined,
        groupImageUrl: request.coverImage,
      });
      return this.mapToTravelGroup(response);
    } catch (error) {
      logger.error('Failed to create group:', error);
      throw error;
    }
  }

  // 그룹 가입
  async joinGroup(groupId: string): Promise<boolean> {
    if (this.useMock) {
      const group = this.groups.get(groupId);
      if (!group) return false;

      if (group.currentMembers >= group.maxMembers) {
        throw new Error('그룹이 가득 찼습니다.');
      }

      // 이미 가입된 멤버인지 확인
      const alreadyJoined = group.members.some(member => member.id === this.currentUserId);
      if (alreadyJoined) {
        throw new Error('이미 가입된 그룹입니다.');
      }

      // 새 멤버 추가
      group.members.push({
        id: this.currentUserId,
        name: '나',
        joinedAt: new Date(),
        role: 'member',
        status: 'active',
      });

      group.currentMembers++;

      if (group.currentMembers >= group.maxMembers) {
        group.status = 'full';
      }

      this.groups.set(groupId, group);
      return true;
    }

    try {
      await apiClient.post(`/groups/${groupId}/join`, {});
      return true;
    } catch (error) {
      logger.error('Failed to join group:', error);
      const errorMessage =
        error instanceof Error
          ? error.message
          : (error as ApiError)?.message || '그룹 가입에 실패했습니다.';
      throw new Error(errorMessage);
    }
  }

  // 그룹 탈퇴
  async leaveGroup(groupId: string): Promise<boolean> {
    if (this.useMock) {
      const group = this.groups.get(groupId);
      if (!group) return false;

      const memberIndex = group.members.findIndex(member => member.id === this.currentUserId);
      if (memberIndex === -1) {
        throw new Error('가입되지 않은 그룹입니다.');
      }

      const member = group.members[memberIndex];
      if (member.role === 'leader' && group.members.length > 1) {
        throw new Error('리더는 탈퇴할 수 없습니다. 먼저 리더를 양도하세요.');
      }

      // 멤버 제거
      group.members.splice(memberIndex, 1);
      group.currentMembers--;

      if (group.status === 'full') {
        group.status = 'recruiting';
      }

      this.groups.set(groupId, group);
      return true;
    }

    try {
      await apiClient.post(`/groups/${groupId}/leave`, {});
      return true;
    } catch (error) {
      logger.error('Failed to leave group:', error);
      const errorMessage =
        error instanceof Error
          ? error.message
          : (error as ApiError)?.message || '그룹 탈퇴에 실패했습니다.';
      throw new Error(errorMessage);
    }
  }

  // 내가 가입한 그룹들
  async getMyGroups(): Promise<TravelGroup[]> {
    if (this.useMock) {
      return Array.from(this.groups.values())
        .filter(group => group.members.some(member => member.id === this.currentUserId))
        .sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime());
    }

    try {
      const response = await apiClient.get<TravelGroupApiResponse[]>('/groups/my-groups');
      return response.map(group => this.mapToTravelGroup(group));
    } catch (error) {
      logger.error('Failed to fetch my groups:', error);
      // 비회원이면 빈 배열 반환
      return [];
    }
  }

  // 추천 그룹 (간단한 알고리즘)
  async getRecommendedGroups(): Promise<TravelGroup[]> {
    if (this.useMock) {
      return Array.from(this.groups.values())
        .filter(
          group =>
            group.status === 'recruiting' &&
            !group.members.some(member => member.id === this.currentUserId)
        )
        .sort(() => Math.random() - 0.5) // 랜덤 정렬
        .slice(0, 6);
    }

    try {
      // 추천 API 엔드포인트가 구현되어 있다면 사용
      // 없다면 전체 그룹 중에서 랜덤 선택
      const response = await apiClient.get<TravelGroupApiResponse[]>('/groups?status=recruiting');
      const recommended = Array.isArray(response)
        ? response
            .map(group => this.mapToTravelGroup(group))
            .filter(group => !group.members.some(member => member.id === this.currentUserId))
            .sort(() => Math.random() - 0.5)
            .slice(0, 6)
        : [];

      if (recommended.length === 0) {
        return this.getMockGroups()
          .filter(
            group =>
              group.status === 'recruiting' &&
              !group.members.some(member => member.id === this.currentUserId)
          )
          .slice(0, 6);
      }

      return recommended;
    } catch (error) {
      logger.error('Failed to fetch recommended groups, using mock data:', error);
      // API 실패 시 mock 데이터에서 추천
      return this.getMockGroups()
        .filter(
          group =>
            group.status === 'recruiting' &&
            !group.members.some(member => member.id === this.currentUserId)
        )
        .slice(0, 6);
    }
  }

  // 백엔드 응답을 TravelGroup으로 변환
  private mapToTravelGroup(data: TravelGroupApiResponse): TravelGroup {
    return {
      id: data.id?.toString() || '',
      name: data.title || data.name || '',
      description: data.description || '',
      destination: data.destination || '',
      startDate: new Date(data.startDate),
      endDate: new Date(data.endDate),
      maxMembers: data.maxMembers || 10,
      currentMembers: data.currentMembers || 0,
      members: (data.members || []).map((m: GroupMemberApiResponse) => ({
        id: m.userId?.toString() || m.id?.toString() || '',
        name: m.nickname || m.name || '',
        profileImage: m.profileImageUrl || m.profileImage,
        joinedAt: new Date(m.joinedAt || m.createdAt || Date.now()),
        role: m.role === 'CREATOR' ? 'leader' : 'member',
        status: m.status?.toLowerCase() === 'accepted' ? 'active' : 'pending',
        age: m.age,
        travelStyle: m.travelStyle,
      })),
      tags: data.tags || [],
      coverImage: data.groupImageUrl || data.coverImage,
      createdBy: data.creatorId?.toString() || data.createdBy || '',
      createdAt: new Date(data.createdAt),
      status: this.mapStatus(data.status || ''),
      budget: data.budgetRange ? this.parseBudget(data.budgetRange) : undefined,
      travelStyle: data.travelStyle || '',
      requirements: data.requirements
        ? typeof data.requirements === 'string'
          ? data.requirements.split(',').map((r: string) => r.trim())
          : data.requirements
        : [],
    };
  }

  private mapStatus(status: string): 'recruiting' | 'full' | 'active' | 'completed' {
    const statusMap: { [key: string]: 'recruiting' | 'full' | 'active' | 'completed' } = {
      RECRUITING: 'recruiting',
      ACTIVE: 'active',
      COMPLETED: 'completed',
      CANCELLED: 'completed',
    };
    return statusMap[status?.toUpperCase()] || 'recruiting';
  }

  private parseBudget(
    budgetRange: string
  ): { min: number; max: number; currency: string } | undefined {
    try {
      const parts = budgetRange.split('-');
      if (parts.length === 2) {
        return {
          min: parseInt(parts[0]),
          max: parseInt(parts[1]),
          currency: 'KRW',
        };
      }
    } catch (e) {
      logger.warn('Failed to parse budget range:', budgetRange);
    }
    return undefined;
  }

  getCurrentUserId(): string {
    return this.currentUserId;
  }
}

export const groupService = new GroupService();
