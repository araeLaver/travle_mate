import { Response } from 'express';
import { query } from '../config/db';
import { AuthRequest } from '../middleware/auth';

type MatchStatus =
  | 'PENDING'
  | 'ACCEPTED'
  | 'REJECTED'
  | 'COMPLETED'
  | 'CANCELLED'
  | 'EXPIRED';

interface UserRow {
  id: string | number;
  nickname: string;
  profile_image_url: string | null;
  bio: string | null;
  travel_style: string | null;
  languages: unknown;
  is_active: boolean;
  is_verified: boolean;
  rating: number | string | null;
  review_count: number | string | null;
  total_trips: number | string | null;
  trust_score: number | string | null;
  trust_level: string | null;
  last_activity_at: string | Date | null;
}

interface MatchRequestJoinedRow {
  id: string | number;
  requester_id: string | number;
  receiver_id: string | number;
  status: string;
  message: string | null;
  travel_destination: string | null;
  travel_start_date: string | Date | null;
  travel_end_date: string | Date | null;
  total_score: number | string | null;
  score_breakdown: unknown;
  responded_at: string | Date | null;
  completed_at: string | Date | null;
  created_at: string | Date;
  updated_at: string | Date;
  req_id: string | number;
  req_nickname: string;
  req_profile_image_url: string | null;
  req_bio: string | null;
  req_travel_style: string | null;
  req_languages: unknown;
  req_is_verified: boolean;
  req_rating: number | string | null;
  req_review_count: number | string | null;
  req_total_trips: number | string | null;
  rec_id: string | number;
  rec_nickname: string;
  rec_profile_image_url: string | null;
  rec_bio: string | null;
  rec_travel_style: string | null;
  rec_languages: unknown;
  rec_is_verified: boolean;
  rec_rating: number | string | null;
  rec_review_count: number | string | null;
  rec_total_trips: number | string | null;
}

interface ScoreBreakdown {
  travelStyleScore: number;
  scheduleOverlapScore: number;
  budgetScore: number;
  languageScore: number;
  ratingScore: number;
  travelStyle: number;
  language: number;
  trustAndRating: number;
  activity: number;
}

interface UserSummary {
  id: number;
  nickname: string;
  profileImageUrl?: string;
  travelStyle?: string;
  bio?: string;
  languages: string[];
  rating: number;
  averageRating: number;
  reviewCount: number;
  totalTrips: number;
  isVerified: boolean;
}

const RELATED_TRAVEL_STYLES: Record<string, string[]> = {
  ADVENTURE: ['NATURE', 'ACTIVITY', 'BACKPACKING'],
  NATURE: ['ADVENTURE', 'RELAXATION', 'HEALING'],
  CULTURE: ['FOOD', 'SHOPPING', 'CITY', 'HISTORY'],
  FOOD: ['CULTURE', 'RELAXATION', 'CITY', 'SHOPPING'],
  RELAXATION: ['NATURE', 'FOOD', 'HEALING', 'LUXURY'],
  SHOPPING: ['CULTURE', 'FOOD', 'CITY'],
};

const ALLOWED_MATCH_STATUSES = new Set<string>([
  'PENDING',
  'ACCEPTED',
  'REJECTED',
  'COMPLETED',
  'CANCELLED',
  'EXPIRED',
]);

const round1 = (value: number): number => Math.round(value * 10) / 10;

const parsePositiveInt = (value: unknown): number | null => {
  const raw = Array.isArray(value) ? value[0] : value;
  if (raw === undefined || raw === null || raw === '') return null;
  const num = Number(raw);
  if (!Number.isInteger(num) || num <= 0) return null;
  return num;
};

const parseNonNegativeInt = (value: unknown, fallback: number): number => {
  const raw = Array.isArray(value) ? value[0] : value;
  if (raw === undefined || raw === null || raw === '') return fallback;
  const num = Number(raw);
  if (!Number.isInteger(num) || num < 0) return fallback;
  return num;
};

const getQueryString = (value: unknown): string | undefined => {
  if (typeof value === 'string') return value;
  if (Array.isArray(value) && typeof value[0] === 'string') return value[0];
  return undefined;
};

const getAuthUserId = (req: AuthRequest): number | null => {
  return parsePositiveInt(req.user?.id);
};

const toIsoString = (value: string | Date | null | undefined): string | undefined => {
  if (!value) return undefined;
  const date = value instanceof Date ? value : new Date(value);
  return Number.isNaN(date.getTime()) ? undefined : date.toISOString();
};

const parseLanguages = (raw: unknown): string[] => {
  if (Array.isArray(raw)) {
    const cleaned = raw.filter((item): item is string => typeof item === 'string' && item.trim().length > 0);
    return cleaned.length > 0 ? cleaned : ['한국어'];
  }
  if (typeof raw === 'string' && raw.trim().length > 0) {
    try {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) {
        const cleaned = parsed.filter((item): item is string => typeof item === 'string' && item.trim().length > 0);
        if (cleaned.length > 0) return cleaned;
      }
    } catch {
      return [raw.trim()];
    }
  }
  return ['한국어'];
};

const normalizeNumber = (value: number | string | null | undefined, fallback: number): number => {
  if (value === null || value === undefined || value === '') return fallback;
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : fallback;
};

const buildUserSummary = (
  id: string | number,
  nickname: string,
  profileImageUrl: string | null,
  bio: string | null,
  travelStyle: string | null,
  languages: unknown,
  isVerified: boolean,
  rating: number | string | null,
  reviewCount: number | string | null,
  totalTrips: number | string | null
): UserSummary => {
  const numericRating = round1(normalizeNumber(rating, 4.8));
  return {
    id: Number(id),
    nickname,
    profileImageUrl: profileImageUrl ?? undefined,
    travelStyle: travelStyle ?? undefined,
    bio: bio ?? undefined,
    languages: parseLanguages(languages),
    rating: numericRating,
    averageRating: numericRating,
    reviewCount: Math.max(0, Math.trunc(normalizeNumber(reviewCount, 0))),
    totalTrips: Math.max(0, Math.trunc(normalizeNumber(totalTrips, 0))),
    isVerified: Boolean(isVerified),
  };
};

const calculateCompatibility = (
  currentUser: UserRow | null,
  candidate: UserRow
): {
  totalScore: number;
  compatibilityScore: number;
  scoreBreakdown: ScoreBreakdown;
  matchReasons: string[];
} => {
  const matchReasons: string[] = [];

  // 1. Travel style compatibility (35%)
  const myStyle = currentUser?.travel_style?.trim().toUpperCase();
  const candStyle = candidate.travel_style?.trim().toUpperCase();
  let styleRatio = 0.6;
  if (myStyle && candStyle) {
    if (myStyle === candStyle) {
      styleRatio = 1.0;
      matchReasons.push('같은 여행 스타일');
    } else if (
      RELATED_TRAVEL_STYLES[myStyle]?.includes(candStyle) ||
      RELATED_TRAVEL_STYLES[candStyle]?.includes(myStyle)
    ) {
      styleRatio = 0.75;
      matchReasons.push('잘 어울리는 여행 스타일');
    } else {
      styleRatio = 0.45;
    }
  } else if (candStyle) {
    styleRatio = 0.7;
  }

  // 2. Language compatibility (25%)
  const candLanguages = parseLanguages(candidate.languages);
  let languageRatio = 0.7;
  if (currentUser) {
    const myLanguages = parseLanguages(currentUser.languages);
    const myLangSet = new Set(myLanguages.map((lang) => lang.trim().toLowerCase()));
    const shared = candLanguages.filter((lang) => myLangSet.has(lang.trim().toLowerCase()));
    if (shared.length > 0) {
      const denom = Math.max(1, Math.min(myLanguages.length, candLanguages.length));
      languageRatio = Math.min(1.0, 0.75 + 0.25 * (shared.length / denom));
      matchReasons.push(`공통 언어: ${shared.slice(0, 2).join(', ')}`);
    } else {
      languageRatio = 0.25;
    }
  } else {
    languageRatio = Math.min(1.0, 0.65 + Math.max(0, candLanguages.length - 1) * 0.15);
    if (candLanguages.length > 1) {
      matchReasons.push(`다국어 가능 (${candLanguages.slice(0, 2).join(', ')})`);
    }
  }

  // 3. Trust & rating (25%)
  const rating = Math.max(0, Math.min(5, normalizeNumber(candidate.rating, 4.8)));
  const trustScore = Math.max(0, Math.min(100, normalizeNumber(candidate.trust_score, 70)));
  const ratingNorm = rating / 5;
  const trustNorm = trustScore / 100;
  const verifiedBonus = candidate.is_verified ? 0.08 : 0;
  const trustRatingRatio = Math.min(1.0, ratingNorm * 0.55 + trustNorm * 0.45 + verifiedBonus);

  if (candidate.is_verified) {
    matchReasons.push('본인 인증 완료');
  }
  if (rating >= 4.5) {
    matchReasons.push(`높은 평점 (★ ${rating.toFixed(1)})`);
  }

  // 4. Activity (15%)
  const totalTrips = Math.max(0, normalizeNumber(candidate.total_trips, 0));
  const reviewCount = Math.max(0, normalizeNumber(candidate.review_count, 0));
  let recencyRatio = 0.5;
  if (candidate.last_activity_at) {
    const lastActive = new Date(candidate.last_activity_at).getTime();
    if (!Number.isNaN(lastActive)) {
      const diffDays = (Date.now() - lastActive) / (1000 * 60 * 60 * 24);
      if (diffDays <= 1) {
        recencyRatio = 1.0;
        matchReasons.push('최근 활발한 활동');
      } else if (diffDays <= 7) {
        recencyRatio = 0.85;
        matchReasons.push('최근 활동 중');
      } else if (diffDays <= 30) {
        recencyRatio = 0.65;
      } else if (diffDays <= 90) {
        recencyRatio = 0.45;
      } else {
        recencyRatio = 0.3;
      }
    }
  }
  const experienceRatio = Math.min(1.0, 0.4 + totalTrips * 0.08 + reviewCount * 0.04);
  const activityRatio = Math.min(1.0, recencyRatio * 0.6 + experienceRatio * 0.4);

  if (totalTrips >= 3 && matchReasons.length < 4) {
    matchReasons.push(`동행 경험 ${Math.trunc(totalTrips)}회`);
  }
  if (matchReasons.length === 0) {
    matchReasons.push('추천 동행자');
  }

  // Weighted components per spec: 35% style, 25% language, 25% trust/rating, 15% activity
  const travelStylePoints = round1(styleRatio * 35);
  const languagePoints = round1(languageRatio * 25);
  const trustAndRatingPoints = round1(trustRatingRatio * 25);
  const activityPoints = round1(activityRatio * 15);
  const totalScore = round1(
    Math.min(100, travelStylePoints + languagePoints + trustAndRatingPoints + activityPoints)
  );

  // Include both spec-weighted breakdown and web UI MatchScoreBreakdown keys
  const scoreBreakdown: ScoreBreakdown = {
    travelStyleScore: round1(styleRatio * 30),
    scheduleOverlapScore: round1(activityRatio * 25),
    budgetScore: round1(((styleRatio + trustRatingRatio) / 2) * 20),
    languageScore: round1(languageRatio * 15),
    ratingScore: round1(trustRatingRatio * 10),
    travelStyle: travelStylePoints,
    language: languagePoints,
    trustAndRating: trustAndRatingPoints,
    activity: activityPoints,
  };

  return {
    totalScore,
    compatibilityScore: Math.round(totalScore),
    scoreBreakdown,
    matchReasons: matchReasons.slice(0, 4),
  };
};

const normalizeStoredBreakdown = (raw: unknown, totalScore: number): ScoreBreakdown => {
  const ratio = Math.max(0, Math.min(1, totalScore / 100));
  const fallback: ScoreBreakdown = {
    travelStyleScore: round1(ratio * 30),
    scheduleOverlapScore: round1(ratio * 25),
    budgetScore: round1(ratio * 20),
    languageScore: round1(ratio * 15),
    ratingScore: round1(ratio * 10),
    travelStyle: round1(ratio * 35),
    language: round1(ratio * 25),
    trustAndRating: round1(ratio * 25),
    activity: round1(ratio * 15),
  };

  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
    return fallback;
  }

  const record = raw as Record<string, unknown>;
  const pick = (key: keyof ScoreBreakdown): number => {
    const val = record[key];
    return typeof val === 'number' && Number.isFinite(val) ? val : fallback[key];
  };

  return {
    travelStyleScore: pick('travelStyleScore'),
    scheduleOverlapScore: pick('scheduleOverlapScore'),
    budgetScore: pick('budgetScore'),
    languageScore: pick('languageScore'),
    ratingScore: pick('ratingScore'),
    travelStyle: pick('travelStyle'),
    language: pick('language'),
    trustAndRating: pick('trustAndRating'),
    activity: pick('activity'),
  };
};

const MATCH_REQUEST_SELECT = `
  SELECT
    mr.id,
    mr.requester_id,
    mr.receiver_id,
    mr.status,
    mr.message,
    mr.travel_destination,
    mr.travel_start_date,
    mr.travel_end_date,
    mr.total_score,
    mr.score_breakdown,
    mr.responded_at,
    mr.completed_at,
    mr.created_at,
    mr.updated_at,
    req_u.id AS req_id,
    req_u.nickname AS req_nickname,
    req_u.profile_image_url AS req_profile_image_url,
    req_u.bio AS req_bio,
    req_u.travel_style AS req_travel_style,
    req_u.languages AS req_languages,
    req_u.is_verified AS req_is_verified,
    req_u.rating AS req_rating,
    req_u.review_count AS req_review_count,
    req_u.total_trips AS req_total_trips,
    rec_u.id AS rec_id,
    rec_u.nickname AS rec_nickname,
    rec_u.profile_image_url AS rec_profile_image_url,
    rec_u.bio AS rec_bio,
    rec_u.travel_style AS rec_travel_style,
    rec_u.languages AS rec_languages,
    rec_u.is_verified AS rec_is_verified,
    rec_u.rating AS rec_rating,
    rec_u.review_count AS rec_review_count,
    rec_u.total_trips AS rec_total_trips
  FROM match_requests mr
  JOIN users req_u ON req_u.id = mr.requester_id
  JOIN users rec_u ON rec_u.id = mr.receiver_id
`;

const formatMatchRequestRow = (row: MatchRequestJoinedRow, currentUserId?: number) => {
  const requester = buildUserSummary(
    row.req_id,
    row.req_nickname,
    row.req_profile_image_url,
    row.req_bio,
    row.req_travel_style,
    row.req_languages,
    row.req_is_verified,
    row.req_rating,
    row.req_review_count,
    row.req_total_trips
  );

  const receiver = buildUserSummary(
    row.rec_id,
    row.rec_nickname,
    row.rec_profile_image_url,
    row.rec_bio,
    row.rec_travel_style,
    row.rec_languages,
    row.rec_is_verified,
    row.rec_rating,
    row.rec_review_count,
    row.rec_total_trips
  );

  const totalScore = round1(normalizeNumber(row.total_score, 85));
  const scoreBreakdown = normalizeStoredBreakdown(row.score_breakdown, totalScore);
  const otherUser =
    currentUserId !== undefined && requester.id === currentUserId ? receiver : requester;

  return {
    id: Number(row.id),
    requester,
    receiver,
    otherUser: {
      id: otherUser.id,
      nickname: otherUser.nickname,
      profileImageUrl: otherUser.profileImageUrl,
      isVerified: otherUser.isVerified,
      averageRating: otherUser.averageRating,
    },
    status: row.status as MatchStatus,
    totalScore,
    scoreBreakdown,
    message: row.message || undefined,
    travelDestination: row.travel_destination || undefined,
    travelStartDate: toIsoString(row.travel_start_date),
    travelEndDate: toIsoString(row.travel_end_date),
    respondedAt: toIsoString(row.responded_at),
    completedAt: toIsoString(row.completed_at),
    createdAt: toIsoString(row.created_at) ?? new Date().toISOString(),
    reviewWritten: false,
  };
};

const fetchMatchRequestById = async (requestId: number): Promise<MatchRequestJoinedRow | null> => {
  const result = await query(`${MATCH_REQUEST_SELECT} WHERE mr.id = $1`, [requestId]);
  if (result.rows.length === 0) return null;
  return result.rows[0] as MatchRequestJoinedRow;
};

const buildPaginatedResponse = <T>(
  content: T[],
  totalElements: number,
  page: number,
  size: number
) => {
  const totalPages = totalElements === 0 ? 0 : Math.ceil(totalElements / size);
  return {
    content,
    totalElements,
    totalPages,
    number: page,
    size,
    first: page === 0,
    last: totalPages === 0 || page >= totalPages - 1,
    empty: content.length === 0,
  };
};

// ==================== GET /api/matching/recommendations ====================

export const getRecommendations = async (req: AuthRequest, res: Response) => {
  const currentUserId = getAuthUserId(req);
  const requestedLimit = parsePositiveInt(req.query.limit) ?? 10;
  const limit = Math.min(50, Math.max(1, requestedLimit));

  try {
    let currentUser: UserRow | null = null;
    if (currentUserId !== null) {
      const userResult = await query(
        `SELECT id, nickname, profile_image_url, bio, travel_style, languages,
                is_active, is_verified, rating, review_count, total_trips,
                trust_score, trust_level, last_activity_at
         FROM users
         WHERE id = $1`,
        [currentUserId]
      );
      if (userResult.rows.length > 0) {
        currentUser = userResult.rows[0] as UserRow;
      }
    }

    const candidatesResult =
      currentUserId !== null
        ? await query(
            `SELECT u.id, u.nickname, u.profile_image_url, u.bio, u.travel_style, u.languages,
                    u.is_active, u.is_verified, u.rating, u.review_count, u.total_trips,
                    u.trust_score, u.trust_level, u.last_activity_at
             FROM users u
             WHERE u.is_active = true
               AND u.id <> $1
               AND NOT EXISTS (
                 SELECT 1 FROM match_requests mr
                 WHERE mr.status IN ('PENDING', 'ACCEPTED')
                   AND (
                     (mr.requester_id = $1 AND mr.receiver_id = u.id)
                     OR (mr.receiver_id = $1 AND mr.requester_id = u.id)
                   )
               )
             ORDER BY u.last_activity_at DESC NULLS LAST, u.rating DESC NULLS LAST
             LIMIT 100`,
            [currentUserId]
          )
        : await query(
            `SELECT u.id, u.nickname, u.profile_image_url, u.bio, u.travel_style, u.languages,
                    u.is_active, u.is_verified, u.rating, u.review_count, u.total_trips,
                    u.trust_score, u.trust_level, u.last_activity_at
             FROM users u
             WHERE u.is_active = true
             ORDER BY u.last_activity_at DESC NULLS LAST, u.rating DESC NULLS LAST
             LIMIT 100`
          );

    const scored = (candidatesResult.rows as UserRow[]).map((candidate) => {
      const candidateId = Number(candidate.id);
      const summary = buildUserSummary(
        candidate.id,
        candidate.nickname,
        candidate.profile_image_url,
        candidate.bio,
        candidate.travel_style,
        candidate.languages,
        candidate.is_verified,
        candidate.rating,
        candidate.review_count,
        candidate.total_trips
      );

      const { totalScore, compatibilityScore, scoreBreakdown, matchReasons } =
        calculateCompatibility(currentUser, candidate);

      return {
        // Mobile & flat contract fields
        id: candidateId,
        userId: candidateId,
        nickname: summary.nickname,
        profileImageUrl: summary.profileImageUrl,
        bio: summary.bio,
        travelStyle: summary.travelStyle,
        totalScore,
        compatibilityScore,
        scoreBreakdown,
        averageRating: summary.averageRating,
        totalTrips: summary.totalTrips,
        isVerified: summary.isVerified,
        // Web MatchRecommendation contract fields
        user: summary,
        matchReasons,
      };
    });

    scored.sort((a, b) => {
      if (b.totalScore !== a.totalScore) return b.totalScore - a.totalScore;
      if (b.averageRating !== a.averageRating) return b.averageRating - a.averageRating;
      return b.totalTrips - a.totalTrips;
    });

    return res.json(scored.slice(0, limit));
  } catch (error) {
    console.error('Get match recommendations error:', error);
    return res.status(500).json({ error: 'Server error fetching match recommendations' });
  }
};

// ==================== GET /api/matching (Mobile Tabs) ====================

export const getMatches = async (req: AuthRequest, res: Response) => {
  const userId = getAuthUserId(req);
  if (userId === null) {
    return res.status(401).json({ error: 'Authentication required' });
  }

  const rawType = (getQueryString(req.query.type) || 'received').toLowerCase();
  if (!['received', 'sent', 'active'].includes(rawType)) {
    return res.status(400).json({ error: 'Invalid type parameter. Use received, sent, or active.' });
  }

  try {
    let sql = '';
    if (rawType === 'received') {
      sql = `${MATCH_REQUEST_SELECT} WHERE mr.receiver_id = $1 ORDER BY mr.created_at DESC`;
    } else if (rawType === 'sent') {
      sql = `${MATCH_REQUEST_SELECT} WHERE mr.requester_id = $1 ORDER BY mr.created_at DESC`;
    } else {
      sql = `${MATCH_REQUEST_SELECT}
             WHERE (mr.requester_id = $1 OR mr.receiver_id = $1)
               AND mr.status IN ('ACCEPTED', 'COMPLETED')
             ORDER BY COALESCE(mr.responded_at, mr.updated_at, mr.created_at) DESC`;
    }

    const result = await query(sql, [userId]);
    const formatted = (result.rows as MatchRequestJoinedRow[]).map((row) =>
      formatMatchRequestRow(row, userId)
    );
    return res.json(formatted);
  } catch (error) {
    console.error('Get matches error:', error);
    return res.status(500).json({ error: 'Server error fetching matches' });
  }
};

// ==================== GET /api/matching/requests/received ====================

export const getReceivedRequests = async (req: AuthRequest, res: Response) => {
  const userId = getAuthUserId(req);
  if (userId === null) {
    return res.status(401).json({ error: 'Authentication required' });
  }

  const page = parseNonNegativeInt(req.query.page, 0);
  const size = Math.min(100, Math.max(1, parsePositiveInt(req.query.size) ?? 10));
  const offset = page * size;
  const rawStatus = getQueryString(req.query.status)?.toUpperCase();

  try {
    const filterAll = rawStatus === 'ALL';
    const statusFilter =
      rawStatus && ALLOWED_MATCH_STATUSES.has(rawStatus) ? rawStatus : 'PENDING';

    const countResult = filterAll
      ? await query('SELECT COUNT(*) AS count FROM match_requests WHERE receiver_id = $1', [userId])
      : await query(
          'SELECT COUNT(*) AS count FROM match_requests WHERE receiver_id = $1 AND status = $2',
          [userId, statusFilter]
        );
    const totalElements = Number(countResult.rows[0]?.count ?? 0);

    const rowsResult = filterAll
      ? await query(
          `${MATCH_REQUEST_SELECT}
           WHERE mr.receiver_id = $1
           ORDER BY mr.created_at DESC
           LIMIT $2 OFFSET $3`,
          [userId, size, offset]
        )
      : await query(
          `${MATCH_REQUEST_SELECT}
           WHERE mr.receiver_id = $1 AND mr.status = $2
           ORDER BY mr.created_at DESC
           LIMIT $3 OFFSET $4`,
          [userId, statusFilter, size, offset]
        );

    const content = (rowsResult.rows as MatchRequestJoinedRow[]).map((row) =>
      formatMatchRequestRow(row, userId)
    );

    return res.json(buildPaginatedResponse(content, totalElements, page, size));
  } catch (error) {
    console.error('Get received match requests error:', error);
    return res.status(500).json({ error: 'Server error fetching received match requests' });
  }
};

// ==================== GET /api/matching/requests/sent ====================

export const getSentRequests = async (req: AuthRequest, res: Response) => {
  const userId = getAuthUserId(req);
  if (userId === null) {
    return res.status(401).json({ error: 'Authentication required' });
  }

  const page = parseNonNegativeInt(req.query.page, 0);
  const size = Math.min(100, Math.max(1, parsePositiveInt(req.query.size) ?? 10));
  const offset = page * size;
  const rawStatus = getQueryString(req.query.status)?.toUpperCase();

  try {
    const filterAll = rawStatus === 'ALL';
    const statusFilter =
      rawStatus && ALLOWED_MATCH_STATUSES.has(rawStatus) ? rawStatus : 'PENDING';

    const countResult = filterAll
      ? await query('SELECT COUNT(*) AS count FROM match_requests WHERE requester_id = $1', [userId])
      : await query(
          'SELECT COUNT(*) AS count FROM match_requests WHERE requester_id = $1 AND status = $2',
          [userId, statusFilter]
        );
    const totalElements = Number(countResult.rows[0]?.count ?? 0);

    const rowsResult = filterAll
      ? await query(
          `${MATCH_REQUEST_SELECT}
           WHERE mr.requester_id = $1
           ORDER BY mr.created_at DESC
           LIMIT $2 OFFSET $3`,
          [userId, size, offset]
        )
      : await query(
          `${MATCH_REQUEST_SELECT}
           WHERE mr.requester_id = $1 AND mr.status = $2
           ORDER BY mr.created_at DESC
           LIMIT $3 OFFSET $4`,
          [userId, statusFilter, size, offset]
        );

    const content = (rowsResult.rows as MatchRequestJoinedRow[]).map((row) =>
      formatMatchRequestRow(row, userId)
    );

    return res.json(buildPaginatedResponse(content, totalElements, page, size));
  } catch (error) {
    console.error('Get sent match requests error:', error);
    return res.status(500).json({ error: 'Server error fetching sent match requests' });
  }
};

// ==================== GET /api/matching/requests/pending/count ====================

export const getPendingCount = async (req: AuthRequest, res: Response) => {
  const userId = getAuthUserId(req);
  if (userId === null) {
    return res.status(401).json({ error: 'Authentication required' });
  }

  try {
    const result = await query(
      `SELECT COUNT(*) AS count
       FROM match_requests
       WHERE receiver_id = $1 AND status = 'PENDING'`,
      [userId]
    );
    const count = Number(result.rows[0]?.count ?? 0);
    return res.json({ count });
  } catch (error) {
    console.error('Get pending match count error:', error);
    return res.status(500).json({ error: 'Server error fetching pending match count' });
  }
};

// ==================== POST /api/matching/requests & /api/matching/request ====================

export const createMatchRequest = async (req: AuthRequest, res: Response) => {
  const requesterId = getAuthUserId(req);
  if (requesterId === null) {
    return res.status(401).json({ error: 'Authentication required' });
  }

  const body = (req.body ?? {}) as Record<string, unknown>;
  const receiverId = parsePositiveInt(body.receiverId ?? body.targetUserId);

  if (receiverId === null) {
    return res.status(400).json({ error: 'Valid receiverId or targetUserId is required' });
  }

  if (receiverId === requesterId) {
    return res.status(400).json({ error: 'Cannot send a match request to yourself' });
  }

  const message =
    typeof body.message === 'string' ? body.message.trim().slice(0, 1000) : '';
  const travelDestination =
    typeof body.travelDestination === 'string' && body.travelDestination.trim().length > 0
      ? body.travelDestination.trim().slice(0, 160)
      : null;
  const travelStartDate =
    typeof body.travelStartDate === 'string' && body.travelStartDate.trim().length > 0
      ? body.travelStartDate.trim()
      : null;
  const travelEndDate =
    typeof body.travelEndDate === 'string' && body.travelEndDate.trim().length > 0
      ? body.travelEndDate.trim()
      : null;

  try {
    const usersResult = await query(
      `SELECT id, nickname, profile_image_url, bio, travel_style, languages,
              is_active, is_verified, rating, review_count, total_trips,
              trust_score, trust_level, last_activity_at
       FROM users
       WHERE id IN ($1, $2)`,
      [requesterId, receiverId]
    );

    const requesterRow = (usersResult.rows as UserRow[]).find(
      (row) => Number(row.id) === requesterId
    );
    const receiverRow = (usersResult.rows as UserRow[]).find(
      (row) => Number(row.id) === receiverId
    );

    if (!receiverRow || !receiverRow.is_active) {
      return res.status(404).json({ error: 'Target user not found' });
    }

    const duplicateCheck = await query(
      `SELECT id
       FROM match_requests
       WHERE status = 'PENDING'
         AND (
           (requester_id = $1 AND receiver_id = $2)
           OR (requester_id = $2 AND receiver_id = $1)
         )
       LIMIT 1`,
      [requesterId, receiverId]
    );

    if (duplicateCheck.rows.length > 0) {
      return res.status(409).json({
        error: 'A pending match request already exists between these users',
      });
    }

    const { totalScore, scoreBreakdown } = calculateCompatibility(
      requesterRow ?? null,
      receiverRow
    );

    const insertResult = await query(
      `INSERT INTO match_requests (
         requester_id,
         receiver_id,
         status,
         message,
         travel_destination,
         travel_start_date,
         travel_end_date,
         total_score,
         score_breakdown,
         created_at,
         updated_at
       )
       VALUES ($1, $2, 'PENDING', $3, $4, $5, $6, $7, $8::jsonb, NOW(), NOW())
       RETURNING id`,
      [
        requesterId,
        receiverId,
        message,
        travelDestination,
        travelStartDate,
        travelEndDate,
        totalScore,
        JSON.stringify(scoreBreakdown),
      ]
    );

    const createdId = Number(insertResult.rows[0].id);
    const createdRow = await fetchMatchRequestById(createdId);

    if (!createdRow) {
      return res.status(201).json({
        id: createdId,
        status: 'PENDING',
        totalScore,
        scoreBreakdown,
        message: message || undefined,
      });
    }

    // Best-effort notification for receiver
    try {
      await query(
        `INSERT INTO notifications (user_id, type, title, message, data, is_read, created_at)
         VALUES ($1, 'MATCH_REQUEST', $2, $3, $4::jsonb, false, NOW())`,
        [
          receiverId,
          '새로운 동행 매칭 요청',
          `${createdRow.req_nickname}님이 동행 매칭을 요청했습니다.`,
          JSON.stringify({ matchRequestId: createdId, requesterId }),
        ]
      );
    } catch {
      // Notification failure should not block match request creation
    }

    return res.status(201).json(formatMatchRequestRow(createdRow, requesterId));
  } catch (error) {
    console.error('Create match request error:', error);
    return res.status(500).json({ error: 'Server error creating match request' });
  }
};

// ==================== PUT /api/matching/requests/:requestId/respond ====================

const updateMatchDecision = async (
  req: AuthRequest,
  res: Response,
  accept: boolean
) => {
  const userId = getAuthUserId(req);
  if (userId === null) {
    return res.status(401).json({ error: 'Authentication required' });
  }

  const requestId = parsePositiveInt(req.params.requestId);
  if (requestId === null) {
    return res.status(400).json({ error: 'Valid requestId is required' });
  }

  try {
    const existing = await fetchMatchRequestById(requestId);
    if (!existing) {
      return res.status(404).json({ error: 'Match request not found' });
    }

    if (Number(existing.receiver_id) !== userId) {
      return res.status(403).json({ error: 'Only the receiver can respond to this match request' });
    }

    if (existing.status !== 'PENDING') {
      return res.status(400).json({
        error: `Cannot respond to a match request with status ${existing.status}`,
      });
    }

    const nextStatus: MatchStatus = accept ? 'ACCEPTED' : 'REJECTED';
    await query(
      `UPDATE match_requests
       SET status = $1, responded_at = NOW(), updated_at = NOW()
       WHERE id = $2`,
      [nextStatus, requestId]
    );

    const updated = await fetchMatchRequestById(requestId);
    if (!updated) {
      return res.status(404).json({ error: 'Match request not found after update' });
    }

    // Best-effort notification for requester
    try {
      await query(
        `INSERT INTO notifications (user_id, type, title, message, data, is_read, created_at)
         VALUES ($1, $2, $3, $4, $5::jsonb, false, NOW())`,
        [
          Number(updated.requester_id),
          accept ? 'MATCH_ACCEPTED' : 'MATCH_REJECTED',
          accept ? '동행 매칭이 수락되었습니다' : '동행 매칭 요청이 거절되었습니다',
          accept
            ? `${updated.rec_nickname}님이 매칭 요청을 수락했습니다.`
            : `${updated.rec_nickname}님이 매칭 요청을 거절했습니다.`,
          JSON.stringify({ matchRequestId: requestId, receiverId: userId }),
        ]
      );
    } catch {
      // Ignore notification errors
    }

    return res.json(formatMatchRequestRow(updated, userId));
  } catch (error) {
    console.error('Respond to match request error:', error);
    return res.status(500).json({ error: 'Server error responding to match request' });
  }
};

export const respondToMatchRequest = async (req: AuthRequest, res: Response) => {
  const body = (req.body ?? {}) as Record<string, unknown>;
  if (typeof body.accept !== 'boolean') {
    return res.status(400).json({ error: 'Boolean field "accept" is required' });
  }
  return updateMatchDecision(req, res, body.accept);
};

// ==================== Mobile Action Endpoints ====================

export const acceptMatchRequest = async (req: AuthRequest, res: Response) => {
  return updateMatchDecision(req, res, true);
};

export const rejectMatchRequest = async (req: AuthRequest, res: Response) => {
  return updateMatchDecision(req, res, false);
};

export const completeMatchRequest = async (req: AuthRequest, res: Response) => {
  const userId = getAuthUserId(req);
  if (userId === null) {
    return res.status(401).json({ error: 'Authentication required' });
  }

  const requestId = parsePositiveInt(req.params.requestId);
  if (requestId === null) {
    return res.status(400).json({ error: 'Valid requestId is required' });
  }

  try {
    const existing = await fetchMatchRequestById(requestId);
    if (!existing) {
      return res.status(404).json({ error: 'Match request not found' });
    }

    const requesterId = Number(existing.requester_id);
    const receiverId = Number(existing.receiver_id);
    if (requesterId !== userId && receiverId !== userId) {
      return res.status(403).json({ error: 'Only match participants can complete this match' });
    }

    if (existing.status !== 'ACCEPTED') {
      return res.status(400).json({
        error: `Only ACCEPTED matches can be completed (current status: ${existing.status})`,
      });
    }

    await query(
      `UPDATE match_requests
       SET status = 'COMPLETED', completed_at = NOW(), updated_at = NOW()
       WHERE id = $1`,
      [requestId]
    );

    await query(
      `UPDATE users
       SET total_trips = COALESCE(total_trips, 0) + 1, updated_at = NOW()
       WHERE id IN ($1, $2)`,
      [requesterId, receiverId]
    );

    const updated = await fetchMatchRequestById(requestId);
    if (!updated) {
      return res.status(404).json({ error: 'Match request not found after update' });
    }

    return res.json(formatMatchRequestRow(updated, userId));
  } catch (error) {
    console.error('Complete match request error:', error);
    return res.status(500).json({ error: 'Server error completing match request' });
  }
};

export const cancelMatchRequest = async (req: AuthRequest, res: Response) => {
  const userId = getAuthUserId(req);
  if (userId === null) {
    return res.status(401).json({ error: 'Authentication required' });
  }

  const requestId = parsePositiveInt(req.params.requestId);
  if (requestId === null) {
    return res.status(400).json({ error: 'Valid requestId is required' });
  }

  try {
    const existing = await fetchMatchRequestById(requestId);
    if (!existing) {
      return res.status(404).json({ error: 'Match request not found' });
    }

    if (Number(existing.requester_id) !== userId) {
      return res.status(403).json({ error: 'Only the requester can cancel this match request' });
    }

    if (existing.status !== 'PENDING') {
      return res.status(400).json({
        error: `Only PENDING match requests can be cancelled (current status: ${existing.status})`,
      });
    }

    await query(
      `UPDATE match_requests
       SET status = 'CANCELLED', updated_at = NOW()
       WHERE id = $1`,
      [requestId]
    );

    const updated = await fetchMatchRequestById(requestId);
    if (!updated) {
      return res.json({ id: requestId, status: 'CANCELLED', message: 'Match request cancelled' });
    }

    return res.json(formatMatchRequestRow(updated, userId));
  } catch (error) {
    console.error('Cancel match request error:', error);
    return res.status(500).json({ error: 'Server error cancelling match request' });
  }
};

// ==================== GET /api/matching/history ====================

export const getMatchHistory = async (req: AuthRequest, res: Response) => {
  const userId = getAuthUserId(req);
  if (userId === null) {
    return res.status(401).json({ error: 'Authentication required' });
  }

  try {
    const result = await query(
      `${MATCH_REQUEST_SELECT}
       WHERE (mr.requester_id = $1 OR mr.receiver_id = $1)
         AND mr.status IN ('ACCEPTED', 'COMPLETED')
       ORDER BY COALESCE(mr.responded_at, mr.updated_at, mr.created_at) DESC`,
      [userId]
    );

    const history = (result.rows as MatchRequestJoinedRow[]).map((row) => {
      const formatted = formatMatchRequestRow(row, userId);
      const partner = formatted.requester.id === userId ? formatted.receiver : formatted.requester;

      return {
        matchRequestId: formatted.id,
        id: formatted.id,
        status: formatted.status,
        partner,
        totalScore: formatted.totalScore,
        scoreBreakdown: formatted.scoreBreakdown,
        matchedAt: formatted.respondedAt ?? formatted.createdAt,
        completedAt: formatted.completedAt,
        createdAt: formatted.createdAt,
        message: formatted.message,
      };
    });

    return res.json(history);
  } catch (error) {
    console.error('Get match history error:', error);
    return res.status(500).json({ error: 'Server error fetching match history' });
  }
};
