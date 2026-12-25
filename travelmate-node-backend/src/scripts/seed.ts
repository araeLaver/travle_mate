import bcrypt from 'bcryptjs';
import dotenv from 'dotenv';
import { PoolClient } from 'pg';
import pool, { isDatabaseConfigured } from '../config/db';
import { initializeDatabase } from '../config/initDb';

dotenv.config();

interface SeedUser {
  email: string;
  nickname: string;
  fullName: string;
  age: number;
  gender: 'M' | 'F';
  bio: string;
  profileImageUrl: string;
  travelStyle: 'CULTURE' | 'FOOD' | 'RELAXATION' | 'NATURE' | 'ADVENTURE' | 'SHOPPING';
  budgetPreference: 'LOW' | 'MEDIUM' | 'HIGH';
  rating: number;
  reviewCount: number;
}

interface SeedItineraryItem {
  dayNumber: number;
  orderIndex: number;
  type:
    | 'ATTRACTION'
    | 'RESTAURANT'
    | 'CAFE'
    | 'ACCOMMODATION'
    | 'TRANSPORTATION'
    | 'ACTIVITY'
    | 'SHOPPING'
    | 'FREE_TIME'
    | 'NOTE'
    | 'OTHER';
  title: string;
  description: string;
  notes?: string;
  placeName: string;
  placeAddress: string;
  latitude: number;
  longitude: number;
  startTime: string;
  endTime: string;
  durationMinutes: number;
  estimatedCost: number;
  currency: string;
  bookingStatus: 'NOT_NEEDED' | 'PENDING' | 'BOOKED';
}

interface SeedItinerary {
  shareCode: string;
  ownerEmail: string;
  title: string;
  description: string;
  startOffsetDays: number;
  durationDays: number;
  coverImage: string;
  viewCount: number;
  likeCount: number;
  copyCount: number;
  items: SeedItineraryItem[];
}

interface SeedPost {
  authorEmail: string;
  title: string;
  content: string;
  category:
    | 'TRAVEL_TIP'
    | 'DESTINATION_INFO'
    | 'TRAVEL_REVIEW'
    | 'FOOD_RECOMMEND'
    | 'ACCOMMODATION'
    | 'TRANSPORTATION'
    | 'BUDGET_INFO'
    | 'TRAVEL_ROUTE'
    | 'SAFETY_INFO'
    | 'CULTURE_INFO'
    | 'SHOPPING'
    | 'ACTIVITY'
    | 'PHOTOGRAPHY'
    | 'QUESTION'
    | 'FREE_TALK';
  locationName: string;
  locationLatitude: number;
  locationLongitude: number;
  viewCount: number;
  likeCount: number;
  isPinned: boolean;
}

interface SeedTravelGroup {
  name: string;
  description: string;
  destination: string;
  startOffsetDays: number;
  durationDays: number;
  maxMembers: number;
  travelStyle: string;
  coverImage: string;
  tags: string[];
  requirements: string[];
  budgetMin: number;
  budgetMax: number;
  budgetCurrency: string;
  creatorEmail: string;
  memberEmails: string[];
  welcomeMessage: string;
}

interface SeedCollectibleLocation {
  name: string;
  description: string;
  region: string;
  country: string;
  category: string;
  rarity: 'COMMON' | 'RARE' | 'EPIC' | 'LEGENDARY';
  latitude: number;
  longitude: number;
  collectRadius: number;
  imageUrl: string;
  pointReward: number;
}

const DEMO_USERS: SeedUser[] = [
  {
    email: 'jeju.lover@fryndo.demo',
    nickname: '제주올레러버',
    fullName: '김서연',
    age: 29,
    gender: 'F',
    bio: '제주 올레길 완주자. 바다 보이는 로스터리 카페와 로컬 맛집을 기록합니다.',
    profileImageUrl:
      'https://images.unsplash.com/photo-1544005313-94ddf0286df2?auto=format&fit=crop&w=400&q=80',
    travelStyle: 'RELAXATION',
    budgetPreference: 'MEDIUM',
    rating: 4.9,
    reviewCount: 18,
  },
  {
    email: 'tokyo.gourmet@fryndo.demo',
    nickname: '도쿄미식가',
    fullName: '박준호',
    age: 32,
    gender: 'M',
    bio: '도쿄 골목 이자카야와 스페셜티 커피 투어를 즐기는 10회차 일본 여행자입니다.',
    profileImageUrl:
      'https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?auto=format&fit=crop&w=400&q=80',
    travelStyle: 'FOOD',
    budgetPreference: 'HIGH',
    rating: 4.85,
    reviewCount: 24,
  },
  {
    email: 'osaka.foodie@fryndo.demo',
    nickname: '간사이먹방러',
    fullName: '이민지',
    age: 27,
    gender: 'F',
    bio: '오사카 타코야키부터 교토 말차 디저트까지, 효율적인 동선으로 알차게 여행해요.',
    profileImageUrl:
      'https://images.unsplash.com/photo-1534528741775-53994a69daeb?auto=format&fit=crop&w=400&q=80',
    travelStyle: 'FOOD',
    budgetPreference: 'MEDIUM',
    rating: 4.8,
    reviewCount: 15,
  },
  {
    email: 'bangkok.night@fryndo.demo',
    nickname: '방콕나이트워커',
    fullName: '최현우',
    age: 30,
    gender: 'M',
    bio: '동남아 야시장과 루프탑 바, 가성비 부티크 호텔을 찾아다니는 시티 트래블러.',
    profileImageUrl:
      'https://images.unsplash.com/photo-1500648767791-00dcc994a43e?auto=format&fit=crop&w=400&q=80',
    travelStyle: 'ADVENTURE',
    budgetPreference: 'MEDIUM',
    rating: 4.75,
    reviewCount: 12,
  },
  {
    email: 'paris.curator@fryndo.demo',
    nickname: '파리산책자',
    fullName: '정유진',
    age: 31,
    gender: 'F',
    bio: '미술관 도슨트 투어와 유럽 소도시 기차 여행을 사랑합니다.',
    profileImageUrl:
      'https://images.unsplash.com/photo-1438761681033-6461ffad8d80?auto=format&fit=crop&w=400&q=80',
    travelStyle: 'CULTURE',
    budgetPreference: 'HIGH',
    rating: 4.95,
    reviewCount: 21,
  },
  {
    email: 'gangneung.wave@fryndo.demo',
    nickname: '동해워케이션',
    fullName: '한도윤',
    age: 28,
    gender: 'M',
    bio: '주말마다 KTX 타고 강릉 바다로 떠나는 프리랜서 디자이너입니다.',
    profileImageUrl:
      'https://images.unsplash.com/photo-1506794778202-cad84cf45f1d?auto=format&fit=crop&w=400&q=80',
    travelStyle: 'RELAXATION',
    budgetPreference: 'LOW',
    rating: 4.82,
    reviewCount: 11,
  },
  {
    email: 'busan.local@fryndo.demo',
    nickname: '부산로컬가이드',
    fullName: '강태민',
    age: 33,
    gender: 'M',
    bio: '부산 토박이가 추천하는 진짜 돼지국밥, 밀면, 오션뷰 야경 스팟!',
    profileImageUrl:
      'https://images.unsplash.com/photo-1472099645785-5658abf4ff4e?auto=format&fit=crop&w=400&q=80',
    travelStyle: 'FOOD',
    budgetPreference: 'MEDIUM',
    rating: 4.88,
    reviewCount: 19,
  },
  {
    email: 'barcelona.gaudi@fryndo.demo',
    nickname: '바르셀로나햇살',
    fullName: '윤채원',
    age: 26,
    gender: 'F',
    bio: '스페인 건축 투어와 타파스 바 호핑을 즐기는 사진 여행자입니다.',
    profileImageUrl:
      'https://images.unsplash.com/photo-1517841905240-472988babdf9?auto=format&fit=crop&w=400&q=80',
    travelStyle: 'CULTURE',
    budgetPreference: 'MEDIUM',
    rating: 4.91,
    reviewCount: 14,
  },
];

const DEMO_ITINERARIES: SeedItinerary[] = [
  {
    shareCode: 'seed-jeju-3n4d',
    ownerEmail: 'jeju.lover@fryndo.demo',
    title: '제주 3박 4일 올레길 & 감성 카페 드라이브',
    description:
      '애월 노을부터 성산일출봉, 서귀포 올레 7코스까지 제주 동서남북의 핵심 힐링 스팟을 여유롭게 담은 코스입니다.',
    startOffsetDays: 10,
    durationDays: 4,
    coverImage:
      'https://images.unsplash.com/photo-1507525428034-b723cf961d3e?auto=format&fit=crop&w=1000&q=80',
    viewCount: 2840,
    likeCount: 324,
    copyCount: 148,
    items: [
      {
        dayNumber: 1,
        orderIndex: 1,
        type: 'CAFE',
        title: '애월 한담해변 오션뷰 브런치 카페',
        description: '에메랄드빛 애월 바다를 보며 핸드드립 커피와 당근 케이크로 여행 시작',
        placeName: '애월 한담해안산책로',
        placeAddress: '제주특별자치도 제주시 애월읍 애월로1길',
        latitude: 33.4596,
        longitude: 126.3114,
        startTime: '11:00:00',
        endTime: '13:00:00',
        durationMinutes: 120,
        estimatedCost: 22000,
        currency: 'KRW',
        bookingStatus: 'NOT_NEEDED',
      },
      {
        dayNumber: 1,
        orderIndex: 2,
        type: 'RESTAURANT',
        title: '협재 해녀촌 갈치조림 & 성게미역국',
        description: '신선한 제주 은갈치 조림과 현지식 해산물 한상',
        placeName: '협재해수욕장 인근',
        placeAddress: '제주특별자치도 제주시 한림읍 협재리',
        latitude: 33.3941,
        longitude: 126.2397,
        startTime: '18:00:00',
        endTime: '19:30:00',
        durationMinutes: 90,
        estimatedCost: 45000,
        currency: 'KRW',
        bookingStatus: 'PENDING',
      },
      {
        dayNumber: 2,
        orderIndex: 1,
        type: 'ATTRACTION',
        title: '성산일출봉 트레킹 & 광치기해변',
        description: '유네스코 세계자연유산 성산일출봉 정상에서 바라보는 동쪽 바다 파노라마',
        placeName: '성산일출봉',
        placeAddress: '제주특별자치도 서귀포시 성산읍 일출로 284-12',
        latitude: 33.4581,
        longitude: 126.9426,
        startTime: '08:30:00',
        endTime: '11:00:00',
        durationMinutes: 150,
        estimatedCost: 5000,
        currency: 'KRW',
        bookingStatus: 'NOT_NEEDED',
      },
      {
        dayNumber: 3,
        orderIndex: 1,
        type: 'ACTIVITY',
        title: '올레 7코스 외돌개 ~ 법환포구 트레킹',
        description: '제주에서 가장 아름다운 해안 절벽 산책로를 따라 걷는 반나절 코스',
        placeName: '제주 올레 7코스',
        placeAddress: '제주특별자치도 서귀포시 서홍동 791',
        latitude: 33.2393,
        longitude: 126.5453,
        startTime: '09:30:00',
        endTime: '13:30:00',
        durationMinutes: 240,
        estimatedCost: 0,
        currency: 'KRW',
        bookingStatus: 'NOT_NEEDED',
      },
    ],
  },
  {
    shareCode: 'seed-tokyo-4n5d',
    ownerEmail: 'tokyo.gourmet@fryndo.demo',
    title: '도쿄 4박 5일 미식 & 트렌드 골목 산책',
    description:
      '시부야 스카이 야경, 츠키지 장외시장 스시, 나카메구로 커피 로드까지 도쿄의 감도와 미식을 균형 있게 엮은 일정.',
    startOffsetDays: 14,
    durationDays: 5,
    coverImage:
      'https://images.unsplash.com/photo-1540959733332-eab4deabeeaf?auto=format&fit=crop&w=1000&q=80',
    viewCount: 3610,
    likeCount: 412,
    copyCount: 203,
    items: [
      {
        dayNumber: 1,
        orderIndex: 1,
        type: 'ATTRACTION',
        title: '시부야 스카이 선셋 전망대',
        description: '도쿄 도심 360도 파노라마와 일몰 감상 (사전 예약 필수)',
        notes: '일몰 30분 전 타임슬롯 4주 전 예약 추천',
        placeName: 'SHIBUYA SKY',
        placeAddress: '2-24-12 Shibuya, Shibuya-ku, Tokyo',
        latitude: 35.6585,
        longitude: 139.7022,
        startTime: '17:00:00',
        endTime: '18:30:00',
        durationMinutes: 90,
        estimatedCost: 2500,
        currency: 'JPY',
        bookingStatus: 'BOOKED',
      },
      {
        dayNumber: 2,
        orderIndex: 1,
        type: 'RESTAURANT',
        title: '츠키지 장외시장 카이센동 & 타마고야키',
        description: '아침 일찍 방문해 즐기는 신선한 참치 덮밥과 길거리 먹거리 투어',
        placeName: '츠키지 장외시장',
        placeAddress: '4-16-2 Tsukiji, Chuo-ku, Tokyo',
        latitude: 35.6655,
        longitude: 139.7707,
        startTime: '08:30:00',
        endTime: '10:30:00',
        durationMinutes: 120,
        estimatedCost: 3500,
        currency: 'JPY',
        bookingStatus: 'NOT_NEEDED',
      },
      {
        dayNumber: 3,
        orderIndex: 1,
        type: 'CAFE',
        title: '나카메구로 스타벅스 리저브 로스터리 & 메구로강 산책',
        description: '쿠마 겐고 건축 디자인 공간에서 즐기는 시그니처 커피와 편집샵 투어',
        placeName: '나카메구로 메구로강',
        placeAddress: '2-19-23 Aobadai, Meguro-ku, Tokyo',
        latitude: 35.6493,
        longitude: 139.6926,
        startTime: '10:00:00',
        endTime: '12:30:00',
        durationMinutes: 150,
        estimatedCost: 1800,
        currency: 'JPY',
        bookingStatus: 'NOT_NEEDED',
      },
    ],
  },
  {
    shareCode: 'seed-osaka-3n4d',
    ownerEmail: 'osaka.foodie@fryndo.demo',
    title: '오사카 3박 4일 먹방 & 교토 감성 당일치기',
    description:
      '도톤보리 로컬 맛집 투어와 교토 기온거리·아라시야마 대나무숲을 효율적인 패스로 돌아보는 간사이 베스트 루트.',
    startOffsetDays: 18,
    durationDays: 4,
    coverImage:
      'https://images.unsplash.com/photo-1590559899731-a382839e5549?auto=format&fit=crop&w=1000&q=80',
    viewCount: 2490,
    likeCount: 289,
    copyCount: 164,
    items: [
      {
        dayNumber: 1,
        orderIndex: 1,
        type: 'RESTAURANT',
        title: '도톤보리 야타이 타코야키 & 오코노미야키',
        description: '난바역 도착 후 도톤보리 강변을 걸으며 오사카 소울푸드 투어',
        placeName: '도톤보리',
        placeAddress: 'Dotonbori, Chuo-ku, Osaka',
        latitude: 34.6687,
        longitude: 135.5013,
        startTime: '18:00:00',
        endTime: '20:30:00',
        durationMinutes: 150,
        estimatedCost: 3000,
        currency: 'JPY',
        bookingStatus: 'NOT_NEEDED',
      },
      {
        dayNumber: 2,
        orderIndex: 1,
        type: 'ATTRACTION',
        title: '교토 기요미즈데라 & 니넨자카 골목 산책',
        description: '전통 목조 가옥과 말차 디저트 카페가 이어지는 교토 대표 산책 코스',
        placeName: '기요미즈데라 (청수사)',
        placeAddress: '1-294 Kiyomizu, Higashiyama-ku, Kyoto',
        latitude: 34.9949,
        longitude: 135.785,
        startTime: '09:30:00',
        endTime: '13:00:00',
        durationMinutes: 210,
        estimatedCost: 2200,
        currency: 'JPY',
        bookingStatus: 'NOT_NEEDED',
      },
      {
        dayNumber: 3,
        orderIndex: 1,
        type: 'SHOPPING',
        title: '우메다 한큐백화점 & 나카자키초 빈티지 카페거리',
        description: '오사카 로컬 크리에이터 소품샵과 감성 다방 투어',
        placeName: '나카자키초',
        placeAddress: 'Nakazaki, Kita-ku, Osaka',
        latitude: 34.7068,
        longitude: 135.5055,
        startTime: '13:00:00',
        endTime: '16:30:00',
        durationMinutes: 210,
        estimatedCost: 5000,
        currency: 'JPY',
        bookingStatus: 'NOT_NEEDED',
      },
    ],
  },
  {
    shareCode: 'seed-bangkok-3n4d',
    ownerEmail: 'bangkok.night@fryndo.demo',
    title: '방콕 3박 4일 야시장 · 사원 · 루프탑 시티 투어',
    description:
      '왓 아룬 선셋 뷰, 쩟페어 야시장 먹방, 아이콘시암 크루즈까지 방콕의 낮과 밤을 알차게 즐기는 시티 바캉스.',
    startOffsetDays: 21,
    durationDays: 4,
    coverImage:
      'https://images.unsplash.com/photo-1508009603885-50cf7c579365?auto=format&fit=crop&w=1000&q=80',
    viewCount: 1980,
    likeCount: 231,
    copyCount: 112,
    items: [
      {
        dayNumber: 1,
        orderIndex: 1,
        type: 'ATTRACTION',
        title: '왓 아룬 선셋 & 차오프라야 강변 레스토랑',
        description: '황금빛으로 물드는 새벽 사원을 건너편 강변 테라스에서 감상',
        placeName: '왓 아룬 (Wat Arun)',
        placeAddress: '158 Thanon Wang Doem, Bangkok Yai, Bangkok',
        latitude: 13.7437,
        longitude: 100.4888,
        startTime: '16:30:00',
        endTime: '19:30:00',
        durationMinutes: 180,
        estimatedCost: 900,
        currency: 'THB',
        bookingStatus: 'BOOKED',
      },
      {
        dayNumber: 2,
        orderIndex: 1,
        type: 'RESTAURANT',
        title: '쩟페어 야시장 랭쎕 & 망고 스티키 라이스',
        description: '방콕 현지인과 여행자가 함께 어우러지는 대표 야시장 미식 탐방',
        placeName: 'Jodd Fairs',
        placeAddress: 'Rama IX Rd, Huai Khwang, Bangkok',
        latitude: 13.7567,
        longitude: 100.5662,
        startTime: '18:30:00',
        endTime: '21:30:00',
        durationMinutes: 180,
        estimatedCost: 650,
        currency: 'THB',
        bookingStatus: 'NOT_NEEDED',
      },
      {
        dayNumber: 3,
        orderIndex: 1,
        type: 'SHOPPING',
        title: '짜뚜짝 주말시장 & 아리역 브런치 카페',
        description: '현지 디자이너 브랜드와 라탄 소품 쇼핑 후 아리 골목 카페 휴식',
        placeName: '짜뚜짝 시장',
        placeAddress: 'Kamphaeng Phet 2 Rd, Chatuchak, Bangkok',
        latitude: 13.7999,
        longitude: 100.5503,
        startTime: '10:00:00',
        endTime: '15:00:00',
        durationMinutes: 300,
        estimatedCost: 1500,
        currency: 'THB',
        bookingStatus: 'NOT_NEEDED',
      },
    ],
  },
  {
    shareCode: 'seed-paris-4n5d',
    ownerEmail: 'paris.curator@fryndo.demo',
    title: '파리 4박 5일 미술관 & 세느강 감성 산책',
    description:
      '루브르·오르세·오랑주리 미술관 핵심 동선과 마레지구 베이커리, 에펠탑 야경 피크닉을 담은 파리 클래식 코스.',
    startOffsetDays: 28,
    durationDays: 5,
    coverImage:
      'https://images.unsplash.com/photo-1502602898657-3e91760cbb34?auto=format&fit=crop&w=1000&q=80',
    viewCount: 2740,
    likeCount: 356,
    copyCount: 171,
    items: [
      {
        dayNumber: 1,
        orderIndex: 1,
        type: 'ATTRACTION',
        title: '오르세 미술관 인상파 컬렉션 관람',
        description: '고흐·모네·르누아르 걸작과 5층 시계탑 포토 스팟 투어',
        placeName: 'Musee d Orsay',
        placeAddress: 'Esplanade Valery Giscard d Estaing, 75007 Paris',
        latitude: 48.86,
        longitude: 2.3266,
        startTime: '09:30:00',
        endTime: '12:30:00',
        durationMinutes: 180,
        estimatedCost: 16,
        currency: 'EUR',
        bookingStatus: 'BOOKED',
      },
      {
        dayNumber: 2,
        orderIndex: 1,
        type: 'CAFE',
        title: '마레지구 크루아상 브런치 & 보주광장 피크닉',
        description: '로컬 블랑제리에서 갓 구운 바게트와 카페 크렘 즐기기',
        placeName: 'Place des Vosges',
        placeAddress: 'Place des Vosges, 75004 Paris',
        latitude: 48.8556,
        longitude: 2.3655,
        startTime: '10:30:00',
        endTime: '13:00:00',
        durationMinutes: 150,
        estimatedCost: 18,
        currency: 'EUR',
        bookingStatus: 'NOT_NEEDED',
      },
      {
        dayNumber: 3,
        orderIndex: 1,
        type: 'ACTIVITY',
        title: '세느강 바토무슈 야경 크루즈 & 화이트 에펠',
        description: '매시 정각 반짝이는 에펠탑과 파리 다리 야경 감상',
        placeName: 'Port de la Conference (Bateaux Mouches)',
        placeAddress: 'Port de la Conference, 75008 Paris',
        latitude: 48.8638,
        longitude: 2.3059,
        startTime: '20:30:00',
        endTime: '22:00:00',
        durationMinutes: 90,
        estimatedCost: 17,
        currency: 'EUR',
        bookingStatus: 'PENDING',
      },
    ],
  },
  {
    shareCode: 'seed-gangneung-1n2d',
    ownerEmail: 'gangneung.wave@fryndo.demo',
    title: '강릉 1박 2일 동해바다 커피 로드 & 주말 힐링',
    description:
      'KTX로 가볍게 떠나는 강릉 주말 여행! 안목해변 커피거리, 초당순두부 마을, 경포호 자전거 산책까지.',
    startOffsetDays: 6,
    durationDays: 2,
    coverImage:
      'https://images.unsplash.com/photo-1501785888041-af3ef285b470?auto=format&fit=crop&w=1000&q=80',
    viewCount: 1720,
    likeCount: 198,
    copyCount: 95,
    items: [
      {
        dayNumber: 1,
        orderIndex: 1,
        type: 'CAFE',
        title: '안목해변 커피거리 루프탑 오션뷰 커피',
        description: '동해 파도 소리를 들으며 즐기는 강릉 스페셜티 드립 커피',
        placeName: '안목해변 커피거리',
        placeAddress: '강원특별자치도 강릉시 창해로14번길',
        latitude: 37.7725,
        longitude: 128.9473,
        startTime: '11:30:00',
        endTime: '13:30:00',
        durationMinutes: 120,
        estimatedCost: 14000,
        currency: 'KRW',
        bookingStatus: 'NOT_NEEDED',
      },
      {
        dayNumber: 1,
        orderIndex: 2,
        type: 'RESTAURANT',
        title: '초당순두부 마을 짬뽕순두부 & 두부젤라또',
        description: '강릉 대표 별미 초당순두부 정식과 디저트 코스',
        placeName: '초당순두부마을',
        placeAddress: '강원특별자치도 강릉시 초당순두부길',
        latitude: 37.7913,
        longitude: 128.9145,
        startTime: '14:00:00',
        endTime: '15:30:00',
        durationMinutes: 90,
        estimatedCost: 18000,
        currency: 'KRW',
        bookingStatus: 'NOT_NEEDED',
      },
      {
        dayNumber: 2,
        orderIndex: 1,
        type: 'ACTIVITY',
        title: '경포호 자전거 일주 & 정동진 바다부채길',
        description: '소나무 숲길과 해안 단구 절경을 따라 걷는 힐링 마무리',
        placeName: '경포호수',
        placeAddress: '강원특별자치도 강릉시 저동 94',
        latitude: 37.7997,
        longitude: 128.9074,
        startTime: '09:30:00',
        endTime: '12:00:00',
        durationMinutes: 150,
        estimatedCost: 10000,
        currency: 'KRW',
        bookingStatus: 'NOT_NEEDED',
      },
    ],
  },
  {
    shareCode: 'seed-busan-2n3d',
    ownerEmail: 'busan.local@fryndo.demo',
    title: '부산 2박 3일 로컬 맛집 & 해운대 오션뷰 투어',
    description:
      '해운대 블루라인파크 스카이캡슐, 광안리 드론쇼 야경, 영도 흰여울문화마을까지 부산 핵심 스팟 완전 정복.',
    startOffsetDays: 12,
    durationDays: 3,
    coverImage:
      'https://images.unsplash.com/photo-1538485399081-7191377e8241?auto=format&fit=crop&w=1000&q=80',
    viewCount: 2150,
    likeCount: 267,
    copyCount: 134,
    items: [
      {
        dayNumber: 1,
        orderIndex: 1,
        type: 'ACTIVITY',
        title: '해운대 블루라인파크 스카이캡슐 탑승',
        description: '미포에서 청사포까지 바다 위 레일을 따라 달리는 인기 액티비티',
        placeName: '해운대 블루라인파크 미포정거장',
        placeAddress: '부산광역시 해운대구 달맞이길62번길 13',
        latitude: 35.1587,
        longitude: 129.1704,
        startTime: '15:00:00',
        endTime: '16:30:00',
        durationMinutes: 90,
        estimatedCost: 35000,
        currency: 'KRW',
        bookingStatus: 'BOOKED',
      },
      {
        dayNumber: 1,
        orderIndex: 2,
        type: 'RESTAURANT',
        title: '광안리 민락회타운 & 광안대교 야경 산책',
        description: '제철 회 한 접시와 광안리 해변 버스킹 감상',
        placeName: '광안리해수욕장',
        placeAddress: '부산광역시 수영구 광안해변로 219',
        latitude: 35.1532,
        longitude: 129.1189,
        startTime: '19:00:00',
        endTime: '21:30:00',
        durationMinutes: 150,
        estimatedCost: 42000,
        currency: 'KRW',
        bookingStatus: 'NOT_NEEDED',
      },
      {
        dayNumber: 2,
        orderIndex: 1,
        type: 'ATTRACTION',
        title: '영도 흰여울문화마을 해안터널 & 바다 카페',
        description: '절벽 위 골목길과 파란 바다를 배경으로 인생샷 남기기',
        placeName: '흰여울문화마을',
        placeAddress: '부산광역시 영도구 흰여울길',
        latitude: 35.0788,
        longitude: 129.0445,
        startTime: '10:30:00',
        endTime: '13:30:00',
        durationMinutes: 180,
        estimatedCost: 12000,
        currency: 'KRW',
        bookingStatus: 'NOT_NEEDED',
      },
    ],
  },
  {
    shareCode: 'seed-barcelona-4n5d',
    ownerEmail: 'barcelona.gaudi@fryndo.demo',
    title: '바르셀로나 4박 5일 가우디 건축 & 타파스 투어',
    description:
      '사그라다 파밀리아, 구엘공원, 고딕지구 타파스 호핑과 바르셀로네타 해변 노을까지 스페인 감성 가득한 일정.',
    startOffsetDays: 35,
    durationDays: 5,
    coverImage:
      'https://images.unsplash.com/photo-1583422409516-2895a77efded?auto=format&fit=crop&w=1000&q=80',
    viewCount: 2310,
    likeCount: 294,
    copyCount: 128,
    items: [
      {
        dayNumber: 1,
        orderIndex: 1,
        type: 'ATTRACTION',
        title: '사그라다 파밀리아 성당 오전 스테인드글라스 투어',
        description: '오전 햇살이 스테인드글라스를 통과하는 황금 시간대 관람',
        placeName: 'Basilica de la Sagrada Familia',
        placeAddress: 'C/ de Mallorca, 401, 08013 Barcelona',
        latitude: 41.4036,
        longitude: 2.1744,
        startTime: '09:30:00',
        endTime: '11:30:00',
        durationMinutes: 120,
        estimatedCost: 34,
        currency: 'EUR',
        bookingStatus: 'BOOKED',
      },
      {
        dayNumber: 2,
        orderIndex: 1,
        type: 'RESTAURANT',
        title: '보케리아 시장 하몽 & 고딕지구 타파스 바 호핑',
        description: '감바스 알 아히요, 꿀대구, 상그리아를 맛보는 바르셀로나 저녁 식도락',
        placeName: 'Mercat de la Boqueria',
        placeAddress: 'La Rambla, 91, 08001 Barcelona',
        latitude: 41.3817,
        longitude: 2.1716,
        startTime: '18:30:00',
        endTime: '21:00:00',
        durationMinutes: 150,
        estimatedCost: 35,
        currency: 'EUR',
        bookingStatus: 'NOT_NEEDED',
      },
      {
        dayNumber: 3,
        orderIndex: 1,
        type: 'ATTRACTION',
        title: '벙커 델 카르멜 선셋 파노라마',
        description: '바르셀로나 시내와 지중해를 한눈에 담는 최고의 노을 명소',
        placeName: 'Bunkers del Carmel',
        placeAddress: 'Carrer de Marià Labèrnia, 08032 Barcelona',
        latitude: 41.4193,
        longitude: 2.1616,
        startTime: '18:00:00',
        endTime: '20:00:00',
        durationMinutes: 120,
        estimatedCost: 0,
        currency: 'EUR',
        bookingStatus: 'NOT_NEEDED',
      },
    ],
  },
];

const DEMO_POSTS: SeedPost[] = [
  {
    authorEmail: 'jeju.lover@fryndo.demo',
    title: '[제주] 렌터카 없이도 완벽한 동쪽 버스·올레길 3박 4일 실전 팁',
    content:
      '제주 동부 급행버스(101번, 111번)와 올레길을 조합하면 뚜벅이 여행도 충분히 여유롭게 즐길 수 있습니다. 성산일출봉은 오전 8시 이전 입장 시 한적하고, 애월 카페거리는 평일 오후 4시 노을 시간대가 가장 아름답습니다.',
    category: 'TRAVEL_TIP',
    locationName: '제주특별자치도 서귀포시 성산읍',
    locationLatitude: 33.4581,
    locationLongitude: 126.9426,
    viewCount: 642,
    likeCount: 89,
    isPinned: true,
  },
  {
    authorEmail: 'tokyo.gourmet@fryndo.demo',
    title: '[도쿄] 웨이팅 아깝지 않은 로컬 라멘 & 오마카세 런치 베스트 5',
    content:
      '시부야와 신주쿠, 긴자 권역에서 직접 줄 서서 검증한 도쿄 미식 리스트를 공유합니다. 런치 타임(11:30~13:30)을 공략하면 디너 대비 절반 가격으로 수준 높은 스시와 장어덮밥을 즐길 수 있어요.',
    category: 'FOOD_RECOMMEND',
    locationName: '일본 도쿄 시부야구',
    locationLatitude: 35.6585,
    locationLongitude: 139.7022,
    viewCount: 815,
    likeCount: 124,
    isPinned: true,
  },
  {
    authorEmail: 'osaka.foodie@fryndo.demo',
    title: '[오사카·교토] 간사이 2박 3일 교통패스 총정리 (라피트 vs 하루카)',
    content:
      '난바 숙소라면 난카이 라피트, 우메다·교토 직행이라면 JR 하루카가 가장 효율적입니다. 교토 당일치기는 오전 8시 이전에 출발해 기요미즈데라부터 내려오는 역방향 동선을 추천해요!',
    category: 'TRAVEL_ROUTE',
    locationName: '일본 오사카부 도톤보리',
    locationLatitude: 34.6687,
    locationLongitude: 135.5013,
    viewCount: 530,
    likeCount: 76,
    isPinned: false,
  },
  {
    authorEmail: 'bangkok.night@fryndo.demo',
    title: '[방콕] 초행자를 위한 야시장·루프탑·그랩 이동 예산 가이드',
    content:
      '방콕 3박 4일 기준 항공 제외 1인 45~60만원이면 5성급 조식 호텔과 루프탑 바까지 넉넉하게 즐길 수 있습니다. BTS 스카이트레인과 차오프라야 수상보트를 병행하면 퇴근길 교통체증을 피할 수 있어요.',
    category: 'BUDGET_INFO',
    locationName: '태국 방콕 차오프라야강',
    locationLatitude: 13.7437,
    locationLongitude: 100.4888,
    viewCount: 488,
    likeCount: 64,
    isPinned: false,
  },
  {
    authorEmail: 'paris.curator@fryndo.demo',
    title: '[파리] 뮤지엄패스 2일권으로 루브르·오르세·오랑주리 알차게 보기',
    content:
      '뮤지엄패스를 구매했더라도 루브르와 오랑주리는 공식 홈페이지에서 무료 시간대 예약이 필수입니다. 목요일 야간 개장을 활용하면 한결 여유롭게 모나리자와 인상파 작품을 감상할 수 있어요.',
    category: 'CULTURE_INFO',
    locationName: '프랑스 파리 오르세 미술관',
    locationLatitude: 48.86,
    locationLongitude: 2.3266,
    viewCount: 590,
    likeCount: 93,
    isPinned: false,
  },
  {
    authorEmail: 'gangneung.wave@fryndo.demo',
    title: '[강릉] 서울역 KTX 2시간, 주말 1박 2일 바다 워케이션 코스 후기',
    content:
      '금요일 저녁 KTX로 내려가 토요일 아침 안목해변에서 커피 한 잔으로 시작하는 워케이션 루틴을 공유합니다. 콘센트와 와이파이가 잘 갖춰진 오션뷰 카페 3곳과 경포호 러닝 코스까지 정리했어요.',
    category: 'TRAVEL_REVIEW',
    locationName: '강원 강릉시 안목해변',
    locationLatitude: 37.7725,
    locationLongitude: 128.9473,
    viewCount: 412,
    likeCount: 58,
    isPinned: false,
  },
  {
    authorEmail: 'busan.local@fryndo.demo',
    title: '[부산] 해운대 스카이캡슐 예약 꿀팁 + 현지인 추천 국밥·밀면 지도',
    content:
      '스카이캡슐은 미포→청사포 방향이 바다 쪽 레일이라 사진이 훨씬 예쁘게 나옵니다. 탑승 전후로 청사포 조개구이와 광안리 야경 산책을 묶으면 완벽한 하루 코스가 완성돼요.',
    category: 'DESTINATION_INFO',
    locationName: '부산 해운대구 미포',
    locationLatitude: 35.1587,
    locationLongitude: 129.1704,
    viewCount: 507,
    likeCount: 71,
    isPinned: false,
  },
  {
    authorEmail: 'barcelona.gaudi@fryndo.demo',
    title: '[바르셀로나] 사그라다 파밀리아 & 벙커 일몰 인생샷 시간표',
    content:
      '사그라다 파밀리아는 오전 9시~10시 사이 동쪽 스테인드글라스의 푸른 빛, 오후 4시 이후 서쪽의 붉은 빛이 완전히 다른 분위기를 냅니다. 벙커 델 카르멜은 일몰 1시간 전 도착을 추천드려요.',
    category: 'PHOTOGRAPHY',
    locationName: '스페인 바르셀로나 사그라다 파밀리아',
    locationLatitude: 41.4036,
    locationLongitude: 2.1744,
    viewCount: 465,
    likeCount: 82,
    isPinned: false,
  },
];

const DEMO_GROUPS: SeedTravelGroup[] = [
  {
    name: '제주 올레길 & 감성 카페 투어',
    description:
      '애월 바다 카페부터 올레 7코스 해안 산책, 성산일출봉 일출까지! 여유로운 템포로 제주의 자연과 로컬 맛집을 함께 즐길 여행 메이트를 모집합니다.',
    destination: '제주 (애월 · 서귀포 · 성산)',
    startOffsetDays: 10,
    durationDays: 4,
    maxMembers: 6,
    travelStyle: 'RELAXATION',
    coverImage:
      'https://images.unsplash.com/photo-1507525428034-b723cf961d3e?auto=format&fit=crop&w=1000&q=80',
    tags: ['제주', '올레길', '카페투어', '힐링'],
    requirements: ['하루 1만보 이상 산책 가능하신 분', '사진 찍고 기록하는 걸 좋아하시는 분'],
    budgetMin: 350000,
    budgetMax: 550000,
    budgetCurrency: 'KRW',
    creatorEmail: 'jeju.lover@fryndo.demo',
    memberEmails: [
      'gangneung.wave@fryndo.demo',
      'paris.curator@fryndo.demo',
      'barcelona.gaudi@fryndo.demo',
    ],
    welcomeMessage: '안녕하세요! 제주 올레길 & 감성 카페 투어 모임방입니다. 가보고 싶은 카페가 있다면 자유롭게 공유해주세요!',
  },
  {
    name: '도쿄 4박 5일 미식 & 골목 커피 탐방대',
    description:
      '츠키지 장외시장 카이센동, 나카메구로 스페셜티 커피, 시부야 로컬 이자카야까지 도쿄의 미식 스팟을 함께 정복할 동행을 구합니다.',
    destination: '일본 도쿄',
    startOffsetDays: 14,
    durationDays: 5,
    maxMembers: 4,
    travelStyle: 'FOOD',
    coverImage:
      'https://images.unsplash.com/photo-1540959733332-eab4deabeeaf?auto=format&fit=crop&w=1000&q=80',
    tags: ['도쿄', '미식투어', '스페셜티커피', '이자카야'],
    requirements: ['음식 가리지 않고 잘 드시는 분', '일정 일부 자유시간 존중'],
    budgetMin: 900000,
    budgetMax: 1400000,
    budgetCurrency: 'KRW',
    creatorEmail: 'tokyo.gourmet@fryndo.demo',
    memberEmails: ['osaka.foodie@fryndo.demo', 'busan.local@fryndo.demo'],
    welcomeMessage: '도쿄 미식 탐방대에 오신 걸 환영합니다! 미리 예약할 오마카세/전망대 일정을 같이 조율해봐요.',
  },
  {
    name: '오사카 먹방 & 교토 감성 스냅 크루',
    description:
      '도톤보리 길거리 음식부터 교토 기요미즈데라·아라시야마 산책까지! 서로 인생샷도 남겨주고 맛있는 것도 나눠 먹는 간사이 여행 크루입니다.',
    destination: '일본 오사카 · 교토',
    startOffsetDays: 18,
    durationDays: 4,
    maxMembers: 6,
    travelStyle: 'FOOD',
    coverImage:
      'https://images.unsplash.com/photo-1590559899731-a382839e5549?auto=format&fit=crop&w=1000&q=80',
    tags: ['오사카', '교토', '먹방', '스냅사진'],
    requirements: ['아침 일찍 출발 가능한 분', '서로 사진 예쁘게 찍어주기'],
    budgetMin: 700000,
    budgetMax: 1100000,
    budgetCurrency: 'KRW',
    creatorEmail: 'osaka.foodie@fryndo.demo',
    memberEmails: ['jeju.lover@fryndo.demo', 'barcelona.gaudi@fryndo.demo'],
    welcomeMessage: '간사이 먹방 크루 반갑습니다! 라피트/하루카 패스랑 교토 당일 동선 같이 체크해요.',
  },
  {
    name: '방콕 야시장 & 루프탑 시티 바캉스',
    description:
      '왓 아룬 선셋, 쩟페어 야시장 먹방, 차오프라야 강변 루프탑 바까지 방콕의 활기찬 낮과 밤을 함께 즐길 동행을 모집합니다.',
    destination: '태국 방콕',
    startOffsetDays: 21,
    durationDays: 4,
    maxMembers: 5,
    travelStyle: 'ADVENTURE',
    coverImage:
      'https://images.unsplash.com/photo-1508009603885-50cf7c579365?auto=format&fit=crop&w=1000&q=80',
    tags: ['방콕', '야시장', '루프탑', '호캉스'],
    requirements: ['더운 날씨에도 에너지 넘치시는 분', '더치페이 매너 필수'],
    budgetMin: 600000,
    budgetMax: 950000,
    budgetCurrency: 'KRW',
    creatorEmail: 'bangkok.night@fryndo.demo',
    memberEmails: ['tokyo.gourmet@fryndo.demo', 'gangneung.wave@fryndo.demo'],
    welcomeMessage: '방콕 시티 바캉스 그룹에 환영합니다! 첫날 왓 아룬 선셋 레스토랑 예약 인원 확인해볼게요.',
  },
  {
    name: '강릉 주말 KTX 바다 워케이션 모임',
    description:
      '금요일 저녁 KTX로 내려가 안목해변 커피거리와 경포호 산책을 즐기는 1박 2일 가벼운 주말 힐링·워케이션 모임입니다.',
    destination: '강원 강릉',
    startOffsetDays: 6,
    durationDays: 2,
    maxMembers: 6,
    travelStyle: 'RELAXATION',
    coverImage:
      'https://images.unsplash.com/photo-1501785888041-af3ef285b470?auto=format&fit=crop&w=1000&q=80',
    tags: ['강릉', 'KTX주말여행', '안목해변', '워케이션'],
    requirements: ['부담 없이 주말 여행 즐기고 싶은 분', '조용한 카페 작업 시간 존중'],
    budgetMin: 180000,
    budgetMax: 300000,
    budgetCurrency: 'KRW',
    creatorEmail: 'gangneung.wave@fryndo.demo',
    memberEmails: ['paris.curator@fryndo.demo'],
    welcomeMessage: '강릉 주말 바다 모임입니다! 서울역 출발 KTX 시간대 맞춰보실 분 손들어주세요.',
  },
  {
    name: '부산 해운대 · 영도 로컬 맛집 투어',
    description:
      '부산 토박이 리더와 함께 해운대 블루라인파크, 광안리 야경, 영도 흰여울문화마을과 숨은 돼지국밥·밀면 맛집을 돌아봅니다.',
    destination: '부산 (해운대 · 광안리 · 영도)',
    startOffsetDays: 12,
    durationDays: 3,
    maxMembers: 5,
    travelStyle: 'FOOD',
    coverImage:
      'https://images.unsplash.com/photo-1538485399081-7191377e8241?auto=format&fit=crop&w=1000&q=80',
    tags: ['부산', '해운대', '로컬맛집', '야경투어'],
    requirements: ['맛집 웨이팅도 즐겁게 기다릴 수 있는 분', '대중교통 이동 OK'],
    budgetMin: 250000,
    budgetMax: 420000,
    budgetCurrency: 'KRW',
    creatorEmail: 'busan.local@fryndo.demo',
    memberEmails: ['bangkok.night@fryndo.demo', 'jeju.lover@fryndo.demo'],
    welcomeMessage: '부산 로컬 맛집 투어에 오신 걸 환영합니다! 스카이캡슐 시간표와 국밥 리스트 공유드릴게요.',
  },
];

const DEMO_COLLECTIBLE_LOCATIONS: SeedCollectibleLocation[] = [
  {
    name: '경복궁',
    description:
      '조선 왕조의 법궁으로, 근정전과 경회루의 고즈넉한 건축미를 만날 수 있는 서울 대표 역사 명소입니다.',
    region: '서울',
    country: '대한민국',
    category: 'HISTORICAL',
    rarity: 'EPIC',
    latitude: 37.5796,
    longitude: 126.977,
    collectRadius: 200,
    imageUrl:
      'https://images.unsplash.com/photo-1548115184-bc6544d06a58?auto=format&fit=crop&w=800&q=80',
    pointReward: 150,
  },
  {
    name: '남산타워',
    description:
      '서울 도심과 한강을 360도 파노라마로 조망할 수 있는 N서울타워 전망대 랜드마크입니다.',
    region: '서울',
    country: '대한민국',
    category: 'LANDMARK',
    rarity: 'RARE',
    latitude: 37.5512,
    longitude: 126.9882,
    collectRadius: 200,
    imageUrl:
      'https://images.unsplash.com/photo-1538485399081-7191377e8241?auto=format&fit=crop&w=800&q=80',
    pointReward: 120,
  },
  {
    name: '성산일출봉',
    description:
      '유네스코 세계자연유산으로 등재된 제주 동쪽의 화산 분화구이자 대한민국 최고의 일출 명소입니다.',
    region: '제주',
    country: '대한민국',
    category: 'NATURE',
    rarity: 'LEGENDARY',
    latitude: 33.4581,
    longitude: 126.9426,
    collectRadius: 250,
    imageUrl:
      'https://images.unsplash.com/photo-1507525428034-b723cf961d3e?auto=format&fit=crop&w=800&q=80',
    pointReward: 250,
  },
  {
    name: '해운대',
    description:
      '탁 트인 백사장과 마린시티 스카이라인이 어우러진 부산 대표 해양 휴양지입니다.',
    region: '부산',
    country: '대한민국',
    category: 'NATURE',
    rarity: 'RARE',
    latitude: 35.1587,
    longitude: 129.1604,
    collectRadius: 250,
    imageUrl:
      'https://images.unsplash.com/photo-1578037571214-25e072004623?auto=format&fit=crop&w=800&q=80',
    pointReward: 120,
  },
  {
    name: '경포대',
    description:
      '관동팔경 중 으뜸으로 꼽히는 강릉의 누각으로, 경포호와 동해바다의 사계절 풍경을 품고 있습니다.',
    region: '강원',
    country: '대한민국',
    category: 'CULTURE',
    rarity: 'COMMON',
    latitude: 37.7956,
    longitude: 128.8965,
    collectRadius: 200,
    imageUrl:
      'https://images.unsplash.com/photo-1501785888041-af3ef285b470?auto=format&fit=crop&w=800&q=80',
    pointReward: 80,
  },
  {
    name: '한옥마을',
    description:
      '700여 채의 전통 한옥이 어우러져 한국의 전통 문화와 미식을 체험할 수 있는 전주 한옥마을입니다.',
    region: '전북',
    country: '대한민국',
    category: 'CULTURE',
    rarity: 'EPIC',
    latitude: 35.815,
    longitude: 127.153,
    collectRadius: 250,
    imageUrl:
      'https://images.unsplash.com/photo-1517154421773-0529f29ea451?auto=format&fit=crop&w=800&q=80',
    pointReward: 150,
  },
];

function formatDateOffset(offsetDays: number): string {
  const date = new Date();
  date.setUTCHours(0, 0, 0, 0);
  date.setUTCDate(date.getUTCDate() + offsetDays);
  return date.toISOString().slice(0, 10);
}

async function getTableColumns(client: PoolClient, tableName: string): Promise<Set<string>> {
  const res = await client.query<{ column_name: string }>(
    `SELECT column_name
     FROM information_schema.columns
     WHERE table_schema = 'public' AND table_name = $1`,
    [tableName]
  );
  return new Set(res.rows.map((r) => r.column_name));
}

async function ensureUser(
  client: PoolClient,
  user: SeedUser,
  hashedPassword: string,
  userCols: Set<string>
): Promise<{ id: number; created: boolean }> {
  const existing = await client.query<{ id: string | number }>(
    'SELECT id FROM users WHERE email = $1 OR nickname = $2 LIMIT 1',
    [user.email, user.nickname]
  );

  if (existing.rows.length > 0) {
    return { id: Number(existing.rows[0].id), created: false };
  }

  const candidateFields: Array<[string, unknown]> = [
    ['email', user.email],
    ['password', hashedPassword],
    ['nickname', user.nickname],
    ['full_name', user.fullName],
    ['age', user.age],
    ['gender', user.gender],
    ['bio', user.bio],
    ['profile_image_url', user.profileImageUrl],
    ['travel_style', user.travelStyle],
    ['budget_preference', user.budgetPreference],
    ['rating', user.rating],
    ['review_count', user.reviewCount],
    ['role', 'USER'],
    ['provider', 'LOCAL'],
    ['is_active', true],
    ['is_location_enabled', false],
    ['is_matching_enabled', true],
    ['is_email_verified', true],
    ['is_verified', true],
    ['is_wallet_verified', false],
    ['login_attempts', 0],
    ['phone_verified', false],
    ['email_notification_enabled', true],
    ['push_notification_enabled', true],
    ['privacy_profile_visible', true],
    ['privacy_location_visible', true],
    ['total_nfts_collected', 0],
    ['unique_locations_visited', 0],
  ];

  const columns: string[] = [];
  const values: unknown[] = [];
  for (const [col, val] of candidateFields) {
    if (userCols.has(col)) {
      columns.push(col);
      values.push(val);
    }
  }

  const placeholders = values.map((_, idx) => `$${idx + 1}`);
  if (userCols.has('created_at')) {
    columns.push('created_at');
    placeholders.push('NOW()');
  }
  if (userCols.has('updated_at')) {
    columns.push('updated_at');
    placeholders.push('NOW()');
  }

  const inserted = await client.query<{ id: string | number }>(
    `INSERT INTO users (${columns.join(', ')})
     VALUES (${placeholders.join(', ')})
     RETURNING id`,
    values
  );

  return { id: Number(inserted.rows[0].id), created: true };
}

async function ensureItinerary(
  client: PoolClient,
  itinerary: SeedItinerary,
  ownerId: number,
  itemCols: Set<string>
): Promise<{ id: number; created: boolean; itemsCreated: number; itemsSkipped: number }> {
  const existing = await client.query<{ id: string | number }>(
    'SELECT id FROM travel_itineraries WHERE share_code = $1 LIMIT 1',
    [itinerary.shareCode]
  );

  let itineraryId: number;
  let created = false;

  if (existing.rows.length > 0) {
    itineraryId = Number(existing.rows[0].id);
  } else {
    const startDate = formatDateOffset(itinerary.startOffsetDays);
    const endDate = formatDateOffset(itinerary.startOffsetDays + itinerary.durationDays - 1);

    const inserted = await client.query<{ id: string | number }>(
      `INSERT INTO travel_itineraries (
         user_id, title, description, start_date, end_date,
         visibility, share_code, cover_image,
         view_count, like_count, copy_count,
         created_at, updated_at
       )
       VALUES ($1, $2, $3, $4, $5, 'PUBLIC', $6, $7, $8, $9, $10, NOW(), NOW())
       RETURNING id`,
      [
        ownerId,
        itinerary.title,
        itinerary.description,
        startDate,
        endDate,
        itinerary.shareCode,
        itinerary.coverImage,
        itinerary.viewCount,
        itinerary.likeCount,
        itinerary.copyCount,
      ]
    );
    itineraryId = Number(inserted.rows[0].id);
    created = true;
  }

  let itemsCreated = 0;
  let itemsSkipped = 0;

  for (const item of itinerary.items) {
    const existingItem = await client.query<{ id: string | number }>(
      `SELECT id FROM itinerary_items
       WHERE itinerary_id = $1 AND day_number = $2 AND order_index = $3
       LIMIT 1`,
      [itineraryId, item.dayNumber, item.orderIndex]
    );

    if (existingItem.rows.length > 0) {
      itemsSkipped += 1;
      continue;
    }

    const candidateItemFields: Array<[string, unknown]> = [
      ['itinerary_id', itineraryId],
      ['day_number', item.dayNumber],
      ['order_index', item.orderIndex],
      ['type', item.type],
      ['title', item.title],
      ['description', item.description],
      ['notes', item.notes ?? item.description],
      ['place_name', item.placeName],
      ['place_address', item.placeAddress],
      ['latitude', item.latitude],
      ['longitude', item.longitude],
      ['start_time', item.startTime],
      ['end_time', item.endTime],
      ['duration_minutes', item.durationMinutes],
      ['estimated_cost', item.estimatedCost],
      ['currency', item.currency],
      ['booking_status', item.bookingStatus],
    ];

    const cols: string[] = [];
    const vals: unknown[] = [];
    for (const [col, val] of candidateItemFields) {
      if (itemCols.has(col)) {
        cols.push(col);
        vals.push(val);
      }
    }

    const placeholders = vals.map((_, idx) => `$${idx + 1}`);
    if (itemCols.has('created_at')) {
      cols.push('created_at');
      placeholders.push('NOW()');
    }
    if (itemCols.has('updated_at')) {
      cols.push('updated_at');
      placeholders.push('NOW()');
    }

    await client.query(
      `INSERT INTO itinerary_items (${cols.join(', ')})
       VALUES (${placeholders.join(', ')})`,
      vals
    );
    itemsCreated += 1;
  }

  return { id: itineraryId, created, itemsCreated, itemsSkipped };
}

async function ensurePost(
  client: PoolClient,
  post: SeedPost,
  authorId: number
): Promise<{ created: boolean }> {
  const existing = await client.query<{ id: string | number }>(
    'SELECT id FROM posts WHERE author_id = $1 AND title = $2 LIMIT 1',
    [authorId, post.title]
  );

  if (existing.rows.length > 0) {
    return { created: false };
  }

  await client.query(
    `INSERT INTO posts (
       title, content, category, author_id,
       location_name, location_latitude, location_longitude,
       view_count, like_count, comment_count, is_pinned,
       created_at, updated_at
     )
     VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, 0, $10, NOW(), NOW())`,
    [
      post.title,
      post.content,
      post.category,
      authorId,
      post.locationName,
      post.locationLatitude,
      post.locationLongitude,
      post.viewCount,
      post.likeCount,
      post.isPinned,
    ]
  );

  return { created: true };
}

async function ensureTravelGroup(
  client: PoolClient,
  group: SeedTravelGroup,
  creatorId: number,
  memberIds: number[]
): Promise<{ id: number; created: boolean; membersAdded: number }> {
  const existing = await client.query<{ id: string | number }>(
    'SELECT id FROM travel_groups WHERE creator_id = $1 AND name = $2 LIMIT 1',
    [creatorId, group.name]
  );

  let groupId: number;
  let created = false;

  if (existing.rows.length > 0) {
    groupId = Number(existing.rows[0].id);
  } else {
    const startDate = formatDateOffset(group.startOffsetDays);
    const endDate = formatDateOffset(group.startOffsetDays + group.durationDays - 1);
    const initialMemberCount = Math.min(group.maxMembers, 1 + memberIds.length);
    const initialStatus = initialMemberCount >= group.maxMembers ? 'FULL' : 'RECRUITING';

    const inserted = await client.query<{ id: string | number }>(
      `INSERT INTO travel_groups (
         name, description, destination, start_date, end_date,
         max_members, current_members, travel_style, status, is_public,
         cover_image, tags, requirements,
         budget_min, budget_max, budget_currency,
         creator_id, created_at, updated_at
       )
       VALUES (
         $1, $2, $3, $4, $5,
         $6, $7, $8, $9, true,
         $10, $11::jsonb, $12::jsonb,
         $13, $14, $15,
         $16, NOW(), NOW()
       )
       RETURNING id`,
      [
        group.name,
        group.description,
        group.destination,
        startDate,
        endDate,
        group.maxMembers,
        initialMemberCount,
        group.travelStyle,
        initialStatus,
        group.coverImage,
        JSON.stringify(group.tags),
        JSON.stringify(group.requirements),
        group.budgetMin,
        group.budgetMax,
        group.budgetCurrency,
        creatorId,
      ]
    );
    groupId = Number(inserted.rows[0].id);
    created = true;
  }

  // Ensure linked chat room exists
  const roomResult = await client.query<{ id: string | number }>(
    `INSERT INTO chat_rooms (name, room_type, group_id, created_by, created_at, updated_at)
     VALUES ($1, 'GROUP', $2, $3, NOW(), NOW())
     ON CONFLICT (group_id) DO UPDATE SET name = EXCLUDED.name
     RETURNING id`,
    [group.name.slice(0, 160), groupId, creatorId]
  );
  const roomId = Number(roomResult.rows[0].id);

  let membersAdded = 0;

  const leaderInsert = await client.query(
    `INSERT INTO travel_group_members (group_id, user_id, role, status, joined_at, last_read_at)
     VALUES ($1, $2, 'LEADER', 'ACTIVE', NOW(), NOW())
     ON CONFLICT (group_id, user_id) DO NOTHING
     RETURNING id`,
    [groupId, creatorId]
  );
  if (leaderInsert.rows.length > 0) membersAdded += 1;

  await client.query(
    `INSERT INTO chat_room_members (room_id, user_id, role, joined_at, last_read_at)
     VALUES ($1, $2, 'LEADER', NOW(), NOW())
     ON CONFLICT (room_id, user_id) DO NOTHING`,
    [roomId, creatorId]
  );

  for (const memberId of memberIds) {
    if (memberId === creatorId) continue;
    const memberInsert = await client.query(
      `INSERT INTO travel_group_members (group_id, user_id, role, status, joined_at, last_read_at)
       VALUES ($1, $2, 'MEMBER', 'ACTIVE', NOW(), NOW())
       ON CONFLICT (group_id, user_id) DO NOTHING
       RETURNING id`,
      [groupId, memberId]
    );
    if (memberInsert.rows.length > 0) membersAdded += 1;

    await client.query(
      `INSERT INTO chat_room_members (room_id, user_id, role, joined_at, last_read_at)
       VALUES ($1, $2, 'MEMBER', NOW(), NOW())
       ON CONFLICT (room_id, user_id) DO NOTHING`,
      [roomId, memberId]
    );
  }

  if (created || membersAdded > 0) {
    const countRes = await client.query<{ cnt: number }>(
      `SELECT COUNT(*)::int AS cnt FROM travel_group_members WHERE group_id = $1 AND status = 'ACTIVE'`,
      [groupId]
    );
    const activeCount = Number(countRes.rows[0]?.cnt ?? 1);
    await client.query(
      `UPDATE travel_groups
       SET current_members = $2,
           status = CASE WHEN $2 >= max_members THEN 'FULL' ELSE 'RECRUITING' END,
           updated_at = NOW()
       WHERE id = $1`,
      [groupId, activeCount]
    );
  }

  // Seed one initial welcome message if room has no messages yet
  const msgCountRes = await client.query<{ cnt: number }>(
    'SELECT COUNT(*)::int AS cnt FROM chat_messages WHERE group_id = $1',
    [groupId]
  );
  if (Number(msgCountRes.rows[0]?.cnt ?? 0) === 0) {
    await client.query(
      `INSERT INTO chat_messages (room_id, group_id, sender_id, content, message_type, is_deleted, created_at)
       VALUES ($1, $2, $3, $4, 'TEXT', false, NOW())`,
      [roomId, groupId, creatorId, group.welcomeMessage]
    );
  }

  return { id: groupId, created, membersAdded };
}

async function ensureCollectibleLocation(
  client: PoolClient,
  loc: SeedCollectibleLocation,
  locationCols: Set<string>
): Promise<{ created: boolean }> {
  const existing = await client.query<{ id: string | number }>(
    'SELECT id FROM collectible_locations WHERE name = $1 LIMIT 1',
    [loc.name]
  );

  if (existing.rows.length > 0) {
    return { created: false };
  }

  const candidateFields: Array<[string, unknown]> = [
    ['name', loc.name],
    ['description', loc.description],
    ['region', loc.region],
    ['country', loc.country],
    ['category', loc.category],
    ['rarity', loc.rarity],
    ['latitude', loc.latitude],
    ['longitude', loc.longitude],
    ['collect_radius', loc.collectRadius],
    ['image_url', loc.imageUrl],
    ['nft_image_url', loc.imageUrl],
    ['point_reward', loc.pointReward],
    ['is_active', true],
  ];

  const cols: string[] = [];
  const vals: unknown[] = [];
  for (const [col, val] of candidateFields) {
    if (locationCols.has(col)) {
      cols.push(col);
      vals.push(val);
    }
  }

  const placeholders = vals.map((_, idx) => `$${idx + 1}`);
  if (locationCols.has('created_at')) {
    cols.push('created_at');
    placeholders.push('NOW()');
  }

  await client.query(
    `INSERT INTO collectible_locations (${cols.join(', ')})
     VALUES (${placeholders.join(', ')})`,
    vals
  );

  return { created: true };
}

export async function runSeed(options?: { closePool?: boolean }): Promise<void> {
  const closePool = options?.closePool ?? false;

  if (!isDatabaseConfigured()) {
    console.warn('[seed] DB_URL / DATABASE_URL is not configured; skipping seed.');
    return;
  }

  await initializeDatabase();

  const client = await pool.connect();
  const demoPassword = process.env.SEED_DEMO_PASSWORD || 'FryndoDemo!2026';
  const hashedPassword = await bcrypt.hash(demoPassword, 10);

  const summary = {
    usersCreated: 0,
    usersSkipped: 0,
    itinerariesCreated: 0,
    itinerariesSkipped: 0,
    itemsCreated: 0,
    itemsSkipped: 0,
    postsCreated: 0,
    postsSkipped: 0,
    groupsCreated: 0,
    groupsSkipped: 0,
    groupMembersAdded: 0,
    locationsCreated: 0,
    locationsSkipped: 0,
  };

  try {
    await client.query('BEGIN');

    const [userCols, itemCols, locationCols] = await Promise.all([
      getTableColumns(client, 'users'),
      getTableColumns(client, 'itinerary_items'),
      getTableColumns(client, 'collectible_locations'),
    ]);

    const userIdByEmail = new Map<string, number>();

    for (const user of DEMO_USERS) {
      const result = await ensureUser(client, user, hashedPassword, userCols);
      userIdByEmail.set(user.email, result.id);
      if (result.created) {
        summary.usersCreated += 1;
      } else {
        summary.usersSkipped += 1;
      }
    }

    for (const itinerary of DEMO_ITINERARIES) {
      const ownerId = userIdByEmail.get(itinerary.ownerEmail);
      if (!ownerId) {
        throw new Error(`Missing demo owner for itinerary ${itinerary.shareCode}`);
      }
      const result = await ensureItinerary(client, itinerary, ownerId, itemCols);
      if (result.created) {
        summary.itinerariesCreated += 1;
      } else {
        summary.itinerariesSkipped += 1;
      }
      summary.itemsCreated += result.itemsCreated;
      summary.itemsSkipped += result.itemsSkipped;
    }

    for (const post of DEMO_POSTS) {
      const authorId = userIdByEmail.get(post.authorEmail);
      if (!authorId) {
        throw new Error(`Missing demo author for post "${post.title}"`);
      }
      const result = await ensurePost(client, post, authorId);
      if (result.created) {
        summary.postsCreated += 1;
      } else {
        summary.postsSkipped += 1;
      }
    }

    for (const group of DEMO_GROUPS) {
      const creatorId = userIdByEmail.get(group.creatorEmail);
      if (!creatorId) {
        throw new Error(`Missing demo creator for group "${group.name}"`);
      }
      const memberIds = group.memberEmails
        .map((email) => userIdByEmail.get(email))
        .filter((id): id is number => typeof id === 'number');
      const result = await ensureTravelGroup(client, group, creatorId, memberIds);
      if (result.created) {
        summary.groupsCreated += 1;
      } else {
        summary.groupsSkipped += 1;
      }
      summary.groupMembersAdded += result.membersAdded;
    }

    for (const loc of DEMO_COLLECTIBLE_LOCATIONS) {
      const result = await ensureCollectibleLocation(client, loc, locationCols);
      if (result.created) {
        summary.locationsCreated += 1;
      } else {
        summary.locationsSkipped += 1;
      }
    }

    await client.query('COMMIT');
    console.log('[seed] Completed idempotent seed:', summary);
  } catch (error) {
    await client.query('ROLLBACK');
    console.error('[seed] Failed and rolled back:', error);
    throw error;
  } finally {
    client.release();
    if (closePool) {
      await pool.end();
    }
  }
}

export const seed = runSeed;

if (require.main === module) {
  if (!isDatabaseConfigured()) {
    console.error('[seed] DB_URL or DATABASE_URL environment variable is required to run the seed script.');
    process.exit(1);
  }

  runSeed({ closePool: true })
    .then(() => {
      process.exit(0);
    })
    .catch(() => {
      process.exit(1);
    });
}
