import { randomUUID } from 'crypto';
import { Response } from 'express';
import type Anthropic from '@anthropic-ai/sdk';
import { AuthRequest } from '../middleware/auth';
import pool, { query, isDatabaseConfigured } from '../config/db';
import {
  isAiConfigured,
  generateItinerary as aiItinerary,
  generateTips as aiTips,
  generatePersonalized as aiPersonalized,
  generateChatReply,
} from '../services/aiService';

const MAX_TRIP_DAYS = 14;
const MAX_TEXT = 200;

const str = (v: unknown, max = MAX_TEXT): string | undefined =>
  typeof v === 'string' && v.trim() ? v.trim().slice(0, max) : undefined;

const strArray = (v: unknown, maxItems = 10): string[] =>
  Array.isArray(v) ? v.filter((x) => typeof x === 'string').map((x) => x.slice(0, 60)).slice(0, maxItems) : [];

const num = (v: unknown): number | undefined => {
  const n = typeof v === 'string' ? Number(v) : v;
  return typeof n === 'number' && Number.isFinite(n) ? n : undefined;
};

const isoDate = (d: Date) => d.toISOString().slice(0, 10);

// ---------------------------------------------------------------------------
// Shared data helpers
// ---------------------------------------------------------------------------

interface NearbyPlace {
  id: number;
  name: string;
  description: string | null;
  category: string;
  latitude: number;
  longitude: number;
  image_url: string | null;
  rarity: string;
  distance_km: number;
}

const findNearbyPlaces = async (
  lat: number,
  lng: number,
  radiusKm: number,
  categories: string[] = [],
  limit = 10
): Promise<NearbyPlace[]> => {
  if (!isDatabaseConfigured()) return [];
  try {
    const params: unknown[] = [lat, lng, radiusKm, limit];
    let categoryFilter = '';
    if (categories.length) {
      params.push(categories.map((c) => c.toUpperCase()));
      categoryFilter = `AND UPPER(category) = ANY($5)`;
    }
    const { rows } = await query(
      `SELECT * FROM (
         SELECT id, name, description, category, latitude, longitude, image_url, rarity,
           6371 * 2 * ASIN(SQRT(
             POWER(SIN(RADIANS(latitude - $1) / 2), 2) +
             COS(RADIANS($1)) * COS(RADIANS(latitude)) * POWER(SIN(RADIANS(longitude - $2) / 2), 2)
           )) AS distance_km
         FROM collectible_locations
         WHERE is_active = true ${categoryFilter}
       ) t
       WHERE distance_km <= $3
       ORDER BY distance_km ASC
       LIMIT $4`,
      params
    );
    return rows.map((r: any) => ({ ...r, distance_km: Number(r.distance_km) }));
  } catch (err) {
    console.error('[AI] nearby places query failed:', err instanceof Error ? err.message : err);
    return [];
  }
};

const RARITY_BONUS: Record<string, number> = { LEGENDARY: 0.15, EPIC: 0.1, RARE: 0.05 };

const toPlaceRecommendation = (p: NearbyPlace, radiusKm: number, timeOfDay?: string) => {
  const proximity = Math.max(0, 1 - p.distance_km / Math.max(radiusKm, 0.1));
  const aiScore = Math.min(0.99, 0.55 + proximity * 0.3 + (RARITY_BONUS[p.rarity] ?? 0));
  const reasons = [
    p.distance_km < 1 ? `도보 ${Math.max(1, Math.round(p.distance_km * 15))}분 거리` : `${p.distance_km.toFixed(1)}km 거리`,
  ];
  if (RARITY_BONUS[p.rarity]) reasons.push(`${p.rarity} 등급 NFT를 수집할 수 있는 장소`);
  if (timeOfDay === 'EVENING' || timeOfDay === 'NIGHT') reasons.push('저녁 시간대 방문 추천');
  return {
    placeId: Number(p.id),
    name: p.name,
    description: p.description ?? '',
    category: p.category,
    latitude: p.latitude,
    longitude: p.longitude,
    distance: Number(p.distance_km.toFixed(2)),
    rating: 4.5,
    reviewCount: 0,
    imageUrl: p.image_url ?? undefined,
    aiScore: Number(aiScore.toFixed(2)),
    reasons,
    estimatedDuration: '1~2시간',
  };
};

const getUserProfile = async (userId?: number) => {
  if (!userId || !isDatabaseConfigured()) return null;
  try {
    const { rows } = await query(
      `SELECT u.id, u.travel_style, u.total_trips, u.total_nfts_collected,
              (SELECT COUNT(*) FROM travel_itineraries i WHERE i.user_id = u.id) AS itinerary_count,
              (SELECT COUNT(*) FROM travel_group_members m WHERE m.user_id = u.id) AS group_count,
              (SELECT COUNT(*) FROM user_follows f WHERE f.follower_id = u.id) AS following_count
         FROM users u WHERE u.id = $1`,
      [userId]
    );
    return rows[0] ?? null;
  } catch (err) {
    console.error('[AI] profile query failed:', err instanceof Error ? err.message : err);
    return null;
  }
};

// ---------------------------------------------------------------------------
// Deterministic fallbacks (used when AI is unavailable)
// ---------------------------------------------------------------------------

const BUDGET_PER_DAY: Record<string, number> = { BUDGET: 70000, MODERATE: 130000, COMFORT: 220000, LUXURY: 450000 };

const fallbackItinerary = (dest: string, start: Date, days: number, groupSize: number, budgetRange?: string) => {
  const slots = [
    { time: '09:00', name: `${dest} 아침 산책`, category: 'NATURE', duration: 60, cost: 0 },
    { time: '10:30', name: `${dest} 대표 명소 방문`, category: 'SIGHTSEEING', duration: 120, cost: 15000 },
    { time: '12:30', name: '현지 맛집 점심', category: 'FOOD', duration: 60, cost: 15000 },
    { time: '14:00', name: '골목 카페 투어', category: 'CAFE', duration: 90, cost: 8000 },
    { time: '16:00', name: '로컬 체험 활동', category: 'ACTIVITY', duration: 120, cost: 30000 },
    { time: '18:30', name: '동행자와 저녁 식사', category: 'FOOD', duration: 90, cost: 25000 },
  ];
  const perDay = (BUDGET_PER_DAY[budgetRange || 'MODERATE'] ?? BUDGET_PER_DAY.MODERATE) * groupSize;
  return {
    summary: `${dest}에서 보내는 ${days}일 여행의 기본 일정이에요. 동행자와 상의해 자유롭게 바꿔 보세요.`,
    dayPlans: Array.from({ length: days }, (_, i) => {
      const date = new Date(start);
      date.setUTCDate(start.getUTCDate() + i);
      return {
        dayNumber: i + 1,
        date: isoDate(date),
        theme: i === 0 ? '도착 & 분위기 익히기' : i === days - 1 ? '여유로운 마무리' : `${dest} 깊이 즐기기`,
        activities: slots.map((s) => ({
          name: s.name,
          description: '',
          location: dest,
          time: s.time,
          durationMinutes: s.duration,
          category: s.category,
          estimatedCost: s.cost,
        })),
        notes: '',
      };
    }),
    tips: ['인기 명소는 오전 일찍 방문하면 한산해요.', '동행자와 공동 경비는 미리 정해 두면 편해요.', '비상 연락처를 서로 공유해 두세요.'],
    budgetEstimate: {
      totalEstimate: perDay * days,
      accommodationEstimate: Math.round(perDay * days * 0.4),
      foodEstimate: Math.round(perDay * days * 0.3),
      transportationEstimate: Math.round(perDay * days * 0.15),
      activitiesEstimate: Math.round(perDay * days * 0.15),
      currency: 'KRW',
    },
  };
};

const fallbackTips = (dest: string) => [
  { category: 'SAFETY', title: '동행 전 영상통화', content: '처음 만나는 동행자와는 출발 전 영상통화로 일정과 성향을 맞춰 보세요.', importance: 'HIGH', relatedPlaces: [] },
  { category: 'MONEY', title: '공동 경비 정하기', content: '숙소·교통 같은 공동 비용은 출발 전에 분담 방식을 정해 두면 갈등을 줄일 수 있어요.', importance: 'HIGH', relatedPlaces: [] },
  { category: 'TRANSPORT', title: `${dest} 교통 패스`, content: '대중교통 패스나 교통카드 충전 여부를 미리 확인하세요.', importance: 'MEDIUM', relatedPlaces: [] },
  { category: 'CULTURE', title: '현지 매너', content: '사진 촬영이 제한된 장소와 팁 문화를 미리 알아 두세요.', importance: 'MEDIUM', relatedPlaces: [] },
  { category: 'PACKING', title: '날씨 대비', content: '여행 3일 전 일기예보를 확인하고 얇은 겉옷을 챙기세요.', importance: 'LOW', relatedPlaces: [] },
];

// ---------------------------------------------------------------------------
// Handlers
// ---------------------------------------------------------------------------

/** GET /api/ai/status — lets the client show whether live AI is on. */
export const getStatus = (_req: AuthRequest, res: Response) => {
  res.json({ enabled: isAiConfigured() });
};

/** POST /api/ai/itinerary */
export const generateItinerary = async (req: AuthRequest, res: Response) => {
  const destination = str(req.body?.destination, 100);
  const startRaw = str(req.body?.startDate, 20);
  const endRaw = str(req.body?.endDate, 20);
  if (!destination || !startRaw || !endRaw) {
    return res.status(400).json({ error: 'destination, startDate, endDate는 필수예요.' });
  }
  const start = new Date(`${startRaw}T00:00:00Z`);
  const end = new Date(`${endRaw}T00:00:00Z`);
  if (Number.isNaN(start.getTime()) || Number.isNaN(end.getTime()) || end < start) {
    return res.status(400).json({ error: '여행 날짜를 확인해 주세요.' });
  }
  const days = Math.round((end.getTime() - start.getTime()) / 86_400_000) + 1;
  if (days > MAX_TRIP_DAYS) {
    return res.status(400).json({ error: `AI 일정은 최대 ${MAX_TRIP_DAYS}일까지 만들 수 있어요.` });
  }
  const groupSize = Math.min(20, Math.max(1, Math.round(num(req.body?.groupSize) ?? 1)));
  const budgetRange = str(req.body?.budgetRange, 20);

  const generated = await aiItinerary({
    destination,
    startDate: isoDate(start),
    endDate: isoDate(end),
    days,
    travelStyle: str(req.body?.travelStyle, 30),
    budgetRange,
    interests: strArray(req.body?.interests),
    preferences: strArray(req.body?.preferences),
    groupSize,
  });

  const plan = generated
    ? {
        ...generated,
        dayPlans: generated.dayPlans.map((d) => ({
          ...d,
          activities: d.activities.map((a) => ({
            ...a,
            latitude: a.latitude ?? undefined,
            longitude: a.longitude ?? undefined,
          })),
        })),
      }
    : fallbackItinerary(destination, start, days, groupSize, budgetRange);

  res.json({
    destination,
    startDate: isoDate(start),
    endDate: isoDate(end),
    ...plan,
    aiGenerated: Boolean(generated),
  });
};

/** POST /api/ai/itinerary/save — turn an AI plan into a real, shareable itinerary. */
export const saveGeneratedItinerary = async (req: AuthRequest, res: Response) => {
  const userId = req.user?.id;
  if (!userId) return res.status(401).json({ error: '로그인이 필요해요.' });
  if (!isDatabaseConfigured()) return res.status(503).json({ error: 'Database not configured' });

  const plan = req.body;
  const destination = str(plan?.destination, 100);
  if (!destination || !Array.isArray(plan?.dayPlans) || plan.dayPlans.length === 0) {
    return res.status(400).json({ error: '저장할 일정이 올바르지 않아요.' });
  }
  const dayPlans = plan.dayPlans.slice(0, MAX_TRIP_DAYS);

  // Transaction needs a dedicated client; pool.query may hop connections.
  const db = await pool.connect();
  try {
    await db.query('BEGIN');
    const { rows } = await db.query(
      `INSERT INTO travel_itineraries (user_id, title, description, start_date, end_date, visibility, share_code)
       VALUES ($1, $2, $3, $4, $5, $6, $7) RETURNING id, share_code`,
      [
        userId,
        str(plan.title, 255) || `AI가 만든 ${destination} 여행`,
        str(plan.summary, 2000) || null,
        str(plan.startDate, 20) || null,
        str(plan.endDate, 20) || null,
        plan.visibility === 'PRIVATE' ? 'PRIVATE' : 'PUBLIC',
        randomUUID().replace(/-/g, '').slice(0, 12),
      ]
    );
    const itineraryId = rows[0].id;

    for (const day of dayPlans) {
      const activities = Array.isArray(day?.activities) ? day.activities.slice(0, 12) : [];
      for (let i = 0; i < activities.length; i++) {
        const a = activities[i];
        await db.query(
          `INSERT INTO itinerary_items
             (itinerary_id, day_number, order_index, type, title, notes, place_name, latitude, longitude,
              start_time, duration_minutes, estimated_cost, currency)
           VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,'KRW')`,
          [
            itineraryId,
            Math.max(1, Math.round(num(day.dayNumber) ?? 1)),
            i,
            str(a?.category, 50) || 'ATTRACTION',
            str(a?.name, 255) || '활동',
            str(a?.description, 2000) || null,
            str(a?.location, 255) || null,
            num(a?.latitude) ?? null,
            num(a?.longitude) ?? null,
            str(a?.time, 20) || null,
            num(a?.durationMinutes) ?? null,
            num(a?.estimatedCost) ?? null,
          ]
        );
      }
    }
    await db.query('COMMIT');
    res.status(201).json({ id: Number(itineraryId), shareCode: rows[0].share_code });
  } catch (err) {
    await db.query('ROLLBACK').catch(() => undefined);
    console.error('[AI] save itinerary failed:', err instanceof Error ? err.message : err);
    res.status(500).json({ error: '일정을 저장하지 못했어요.' });
  } finally {
    db.release();
  }
};

/** POST /api/ai/places and GET /api/ai/quick */
export const getPlaceRecommendations = async (req: AuthRequest, res: Response) => {
  const source = req.method === 'GET' ? req.query : req.body;
  const lat = num(source?.latitude);
  const lng = num(source?.longitude);
  if (lat === undefined || lng === undefined) {
    return res.status(400).json({ error: 'latitude, longitude는 필수예요.' });
  }
  const radiusKm = Math.min(50, Math.max(0.5, num(source?.radiusKm) ?? 5));
  const visited = new Set(strArray(source?.previouslyVisited, 100));
  const places = await findNearbyPlaces(lat, lng, radiusKm, strArray(source?.categories), 20);
  const timeOfDay = str(source?.timeOfDay, 20);

  res.json(
    places
      .filter((p) => !visited.has(p.name))
      .map((p) => toPlaceRecommendation(p, radiusKm, timeOfDay))
      .sort((a, b) => b.aiScore - a.aiScore)
      .slice(0, 10)
  );
};

/** POST /api/ai/personalized */
export const getPersonalized = async (req: AuthRequest, res: Response) => {
  const lat = num(req.body?.latitude);
  const lng = num(req.body?.longitude);
  const nearby = lat !== undefined && lng !== undefined ? await findNearbyPlaces(lat, lng, 10) : [];
  const places = nearby.map((p) => toPlaceRecommendation(p, 10)).slice(0, 6);
  const profile = await getUserProfile(req.user?.id);

  const ai = await aiPersonalized({
    currentLocation: str(req.body?.currentLocation, 100),
    mood: str(req.body?.mood, 30),
    availableHours: num(req.body?.availableHours),
    companions: strArray(req.body?.companions),
    nearbyPlaces: nearby.map((p) => p.name),
    travelStyle: profile?.travel_style ?? null,
  });

  if (ai) {
    return res.json({ places, activities: ai.activities, tips: ai.tips, aiInsight: ai.aiInsight, confidenceScore: 0.85, aiGenerated: true });
  }
  res.json({
    places,
    activities: places.slice(0, 3).map((p) => ({
      title: `${p.name} 둘러보기`,
      description: p.description,
      category: p.category,
      durationMinutes: 90,
      difficulty: 'EASY',
      estimatedCost: 0,
      requirements: [],
      aiScore: p.aiScore,
      reason: p.reasons[0],
    })),
    tips: ['가까운 곳부터 동선을 짜면 이동 시간을 아낄 수 있어요.'],
    aiInsight: places.length ? `근처에 가볼 만한 곳이 ${places.length}곳 있어요.` : '위치를 허용하면 근처 추천을 받을 수 있어요.',
    confidenceScore: 0.5,
    aiGenerated: false,
  });
};

/** POST /api/ai/tips */
export const getTravelTips = async (req: AuthRequest, res: Response) => {
  const destination = str(req.body?.destination, 100);
  if (!destination) return res.status(400).json({ error: 'destination은 필수예요.' });
  const tips = await aiTips({
    destination,
    travelDate: str(req.body?.travelDate, 20),
    travelStyle: str(req.body?.travelStyle, 30),
    specificTopics: strArray(req.body?.specificTopics),
  });
  res.json(tips ?? fallbackTips(destination));
};

const STYLE_TO_PERSONA: Record<string, string> = {
  ADVENTURE: 'ADVENTURER',
  CULTURE: 'CULTURE_LOVER',
  FOOD: 'FOODIE',
  RELAXATION: 'RELAXER',
  NATURE: 'EXPLORER',
  PHOTO: 'PHOTOGRAPHER',
};

/** GET /api/ai/analysis — travel persona derived from the user's activity. */
export const getUserAnalysis = async (req: AuthRequest, res: Response) => {
  const profile = await getUserProfile(req.user?.id);
  if (!profile) return res.status(404).json({ error: '분석할 활동 데이터가 없어요.' });

  const style = String(profile.travel_style || '').toUpperCase();
  const groups = Number(profile.group_count || 0);
  const following = Number(profile.following_count || 0);
  const nfts = Number(profile.total_nfts_collected || 0);
  const itineraries = Number(profile.itinerary_count || 0);
  const clamp = (n: number) => Math.min(100, Math.max(10, Math.round(n)));

  const socialScore = clamp(40 + groups * 10 + following * 2);
  const persona = STYLE_TO_PERSONA[style] || (socialScore >= 70 ? 'SOCIAL_BUTTERFLY' : 'EXPLORER');

  res.json({
    userId: Number(profile.id),
    travelPersona: persona,
    topInterests: style ? [style] : [],
    preferredDestinations: [],
    adventureScore: clamp((style === 'ADVENTURE' ? 75 : 45) + nfts * 3),
    cultureScore: clamp((style === 'CULTURE' ? 75 : 45) + itineraries * 4),
    relaxationScore: clamp(style === 'RELAXATION' ? 80 : 45),
    socialScore,
  });
};

// Conversations are kept in-process with a TTL; enough for a single Fly machine.
interface Conversation {
  turns: Anthropic.Beta.BetaMessageParam[];
  ownerKey: string;
  updatedAt: number;
}
const CONVERSATION_TTL_MS = 60 * 60 * 1000;
const MAX_CONVERSATIONS = 2000;
const MAX_TURNS = 30; // user+assistant messages per conversation before starting fresh
const conversations = new Map<string, Conversation>();

const pruneConversations = () => {
  const now = Date.now();
  for (const [id, c] of conversations) {
    if (now - c.updatedAt > CONVERSATION_TTL_MS) conversations.delete(id);
  }
  while (conversations.size > MAX_CONVERSATIONS) {
    const oldest = conversations.keys().next().value;
    if (oldest === undefined) break;
    conversations.delete(oldest);
  }
};

/** POST /api/ai/chat */
export const chat = async (req: AuthRequest, res: Response) => {
  const message = str(req.body?.message, 1000);
  if (!message) return res.status(400).json({ error: 'message는 필수예요.' });

  pruneConversations();
  const ownerKey = req.user?.id ? `u:${req.user.id}` : `ip:${req.ip}`;
  const requestedId = str(req.body?.conversationId, 64);
  const existing = requestedId ? conversations.get(requestedId) : undefined;
  // History is replayed append-only (never trimmed) so thinking blocks stay valid;
  // a conversation that hits the cap simply continues as a new one.
  const conversation =
    existing && existing.ownerKey === ownerKey && existing.turns.length < MAX_TURNS ? existing : undefined;
  const conversationId = conversation ? requestedId! : randomUUID();

  const result = await generateChatReply(message, conversation?.turns ?? [], str(req.body?.context, 500));

  if (!result) {
    return res.json({
      conversationId,
      message: isAiConfigured()
        ? '지금은 답변을 만들지 못했어요. 잠시 후 다시 물어봐 주세요.'
        : 'AI 여행 비서가 곧 오픈해요! 그동안 AI 일정 만들기와 동행 찾기를 이용해 보세요.',
      suggestedActions: ['AI 일정 만들기', '동행 찾기'],
    });
  }

  const turns = [...(conversation?.turns ?? []), ...result.turns];
  conversations.delete(conversationId); // re-insert to keep Map in LRU order
  conversations.set(conversationId, { turns, ownerKey, updatedAt: Date.now() });

  res.json({ conversationId, message: result.reply.message, suggestedActions: result.reply.suggestedActions });
};
