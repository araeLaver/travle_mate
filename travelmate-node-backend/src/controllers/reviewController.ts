import { Response } from 'express';
import { PoolClient } from 'pg';
import pool, { query } from '../config/db';
import { AuthRequest } from '../middleware/auth';
import {
  HttpError,
  buildPage,
  ensureDbReady,
  getQueryString,
  handleControllerError,
  optionalTrimmedString,
  parsePagination,
  parsePositiveInt,
  sendError,
  toIsoString,
} from '../utils/engagementHelpers';

const SEASONS = ['SPRING', 'SUMMER', 'FALL', 'WINTER'] as const;
const SEASON_LABELS: Record<string, string> = {
  SPRING: '봄',
  SUMMER: '여름',
  FALL: '가을',
  WINTER: '겨울',
};
const MAX_COMMENT_LENGTH = 1000;
const MAX_PHOTOS = 10;
const MAX_PHOTO_URL_LENGTH = 1000;
const MAX_TRAVEL_REVIEWS_PER_LIST = 200;
/** Match statuses that count as a completed companion trip (Spring: MATCHED). */
const REVIEWABLE_MATCH_STATUSES = ['ACCEPTED', 'COMPLETED'];

type DbClient = PoolClient;

const currentUserId = (req: AuthRequest): number | null => {
  const id = Number(req.user?.id);
  return Number.isSafeInteger(id) && id > 0 ? id : null;
};

const requireUserId = (req: AuthRequest): number => {
  const id = currentUserId(req);
  if (!id) throw new HttpError(401, '인증이 필요합니다.');
  return id;
};

const requireId = (val: unknown, label: string): number => {
  const id = parsePositiveInt(val);
  if (!id) throw new HttpError(400, `유효하지 않은 ${label}입니다.`);
  return id;
};

const parseScore = (val: unknown, field: string, required: boolean): number | undefined => {
  if (val === undefined || val === null) {
    if (required) throw new HttpError(400, `${field}은(는) 필수입니다.`);
    return undefined;
  }
  const n = typeof val === 'number' ? val : Number(val);
  if (!Number.isInteger(n) || n < 1 || n > 5) {
    throw new HttpError(400, `${field}은(는) 1~5 사이의 정수여야 합니다.`);
  }
  return n;
};

// ======================================================================
// Location reviews
// ======================================================================

const parseSeason = (val: unknown): string | null | undefined => {
  if (val === undefined) return undefined;
  if (val === null || val === '') return null;
  const raw = typeof val === 'string' ? val.trim().toUpperCase() : '';
  if (!(SEASONS as readonly string[]).includes(raw)) {
    throw new HttpError(400, `visitedSeason은 ${SEASONS.join(', ')} 중 하나여야 합니다.`);
  }
  return raw;
};

const parsePhotoUrls = (val: unknown): string[] | undefined => {
  if (val === undefined || val === null) return undefined;
  if (!Array.isArray(val)) throw new HttpError(400, 'photoUrls는 배열이어야 합니다.');
  if (val.length > MAX_PHOTOS) throw new HttpError(400, `사진은 최대 ${MAX_PHOTOS}장까지 첨부할 수 있습니다.`);
  return val.map((item) => {
    if (typeof item !== 'string') throw new HttpError(400, 'photoUrls 형식이 올바르지 않습니다.');
    const url = item.trim();
    if (!url || url.length > MAX_PHOTO_URL_LENGTH || !/^(https?:\/\/|\/)/i.test(url)) {
      throw new HttpError(400, '사진 URL 형식이 올바르지 않습니다.');
    }
    return url;
  });
};

const normalizePhotoUrls = (val: unknown): string[] => {
  if (Array.isArray(val)) return val.filter((v): v is string => typeof v === 'string');
  if (typeof val === 'string') {
    try {
      const parsed = JSON.parse(val);
      return Array.isArray(parsed) ? parsed.filter((v): v is string => typeof v === 'string') : [];
    } catch {
      return [];
    }
  }
  return [];
};

interface LocationReviewRow {
  id: string | number;
  user_id: string | number;
  location_id: string | number;
  location_name: string;
  rating: number;
  comment: string | null;
  visited_season: string | null;
  photo_urls: unknown;
  helpful_count: number;
  is_helpful: boolean;
  nickname: string;
  profile_image_url: string | null;
  created_at: Date | string;
  updated_at: Date | string;
}

const formatLocationReview = (row: LocationReviewRow) => ({
  id: Number(row.id),
  reviewer: {
    id: Number(row.user_id),
    nickname: row.nickname,
    profileImageUrl: row.profile_image_url ?? undefined,
  },
  locationId: Number(row.location_id),
  locationName: row.location_name,
  rating: Number(row.rating),
  comment: row.comment ?? undefined,
  visitedSeason: row.visited_season ?? undefined,
  visitedSeasonDisplay: row.visited_season ? SEASON_LABELS[row.visited_season] : undefined,
  photoUrls: normalizePhotoUrls(row.photo_urls),
  helpfulCount: Number(row.helpful_count ?? 0),
  isHelpful: Boolean(row.is_helpful),
  createdAt: toIsoString(row.created_at),
  updatedAt: toIsoString(row.updated_at),
});

/** $1 is always the viewer id (nullable) used for isHelpful. */
const LOCATION_REVIEW_SELECT = `
  SELECT r.id, r.user_id, r.location_id, cl.name AS location_name, r.rating, r.comment,
         r.visited_season, r.photo_urls, r.helpful_count, r.created_at, r.updated_at,
         u.nickname, u.profile_image_url,
         EXISTS (
           SELECT 1 FROM location_review_helpful h WHERE h.review_id = r.id AND h.user_id = $1
         ) AS is_helpful
  FROM location_reviews r
  JOIN users u ON u.id = r.user_id
  JOIN collectible_locations cl ON cl.id = r.location_id`;

const fetchLocationReview = async (reviewId: number, viewerId: number | null) => {
  const result = await query(`${LOCATION_REVIEW_SELECT} WHERE r.id = $2`, [viewerId, reviewId]);
  return result.rows[0] ? formatLocationReview(result.rows[0] as LocationReviewRow) : null;
};

const listLocationReviews = async (
  req: AuthRequest,
  res: Response,
  filterColumn: 'location_id' | 'user_id',
  filterValue: number,
  orderBy: string
) => {
  const { page, size, offset } = parsePagination(req.query as Record<string, unknown>, 10, 50);
  const countResult = await query(
    `SELECT COUNT(*)::int AS total FROM location_reviews WHERE ${filterColumn} = $1`,
    [filterValue]
  );
  const result = await query(
    `${LOCATION_REVIEW_SELECT}
     WHERE r.${filterColumn} = $2
     ORDER BY ${orderBy}
     LIMIT $3 OFFSET $4`,
    [currentUserId(req), filterValue, size, offset]
  );
  res.json(
    buildPage(
      (result.rows as LocationReviewRow[]).map(formatLocationReview),
      Number(countResult.rows[0]?.total ?? 0),
      page,
      size
    )
  );
};

/** POST /api/locations/:locationId/reviews */
export const createLocationReview = async (req: AuthRequest, res: Response) => {
  if (!ensureDbReady(res)) return;
  try {
    const userId = requireUserId(req);
    const locationId = requireId(req.params.locationId, '장소 ID');
    const body = (req.body ?? {}) as Record<string, unknown>;
    const rating = parseScore(body.rating, '평점', true) as number;
    const comment = optionalTrimmedString(body.comment, '리뷰 내용', MAX_COMMENT_LENGTH) ?? null;
    const visitedSeason = parseSeason(body.visitedSeason) ?? null;
    const photoUrls = parsePhotoUrls(body.photoUrls) ?? [];

    const location = await query('SELECT id FROM collectible_locations WHERE id = $1', [locationId]);
    if (!location.rowCount) return sendError(res, 404, '장소를 찾을 수 없습니다.');

    const collected = await query(
      'SELECT 1 FROM user_nft_collections WHERE user_id = $1 AND location_id = $2',
      [userId, locationId]
    );
    if (!collected.rowCount) {
      return sendError(res, 403, '해당 장소를 수집한 후에 리뷰를 작성할 수 있습니다.');
    }

    const inserted = await query(
      `INSERT INTO location_reviews (user_id, location_id, rating, comment, visited_season, photo_urls)
       VALUES ($1, $2, $3, $4, $5, $6::jsonb)
       ON CONFLICT (user_id, location_id) DO NOTHING
       RETURNING id`,
      [userId, locationId, rating, comment, visitedSeason, JSON.stringify(photoUrls)]
    );
    if (!inserted.rowCount) return sendError(res, 409, '이미 리뷰를 작성한 장소입니다.');

    res.status(201).json(await fetchLocationReview(Number(inserted.rows[0].id), userId));
  } catch (err) {
    handleControllerError(res, 'reviews', err, '리뷰 작성 중 서버 오류가 발생했습니다.');
  }
};

/** GET /api/locations/:locationId/reviews?sort=recent|helpful&page&size */
export const getLocationReviews = async (req: AuthRequest, res: Response) => {
  if (!ensureDbReady(res)) return;
  try {
    const locationId = requireId(req.params.locationId, '장소 ID');
    const sort = (getQueryString(req.query.sort) ?? 'recent').toLowerCase();
    const orderBy =
      sort === 'helpful'
        ? 'r.helpful_count DESC, r.created_at DESC, r.id DESC'
        : 'r.created_at DESC, r.id DESC';
    await listLocationReviews(req, res, 'location_id', locationId, orderBy);
  } catch (err) {
    handleControllerError(res, 'reviews', err, '리뷰 목록을 불러오는 중 서버 오류가 발생했습니다.');
  }
};

/** GET /api/locations/:locationId/reviews/stats */
export const getLocationReviewStats = async (req: AuthRequest, res: Response) => {
  if (!ensureDbReady(res)) return;
  try {
    const locationId = requireId(req.params.locationId, '장소 ID');
    const result = await query(
      `SELECT COALESCE(ROUND(AVG(rating)::numeric, 2), 0)::float AS average_rating,
              COUNT(*)::int AS review_count
       FROM location_reviews WHERE location_id = $1`,
      [locationId]
    );
    res.json({
      locationId,
      averageRating: Number(result.rows[0]?.average_rating ?? 0),
      reviewCount: Number(result.rows[0]?.review_count ?? 0),
    });
  } catch (err) {
    handleControllerError(res, 'reviews', err, '리뷰 통계를 불러오는 중 서버 오류가 발생했습니다.');
  }
};

/** GET /api/users/:userId/reviews?page&size — location reviews written by a user */
export const getUserLocationReviews = async (req: AuthRequest, res: Response) => {
  if (!ensureDbReady(res)) return;
  try {
    const userId = requireId(req.params.userId, '사용자 ID');
    await listLocationReviews(req, res, 'user_id', userId, 'r.created_at DESC, r.id DESC');
  } catch (err) {
    handleControllerError(res, 'reviews', err, '리뷰 목록을 불러오는 중 서버 오류가 발생했습니다.');
  }
};

/** GET /api/reviews/:reviewId */
export const getLocationReview = async (req: AuthRequest, res: Response) => {
  if (!ensureDbReady(res)) return;
  try {
    const reviewId = requireId(req.params.reviewId, '리뷰 ID');
    const review = await fetchLocationReview(reviewId, currentUserId(req));
    if (!review) return sendError(res, 404, '리뷰를 찾을 수 없습니다.');
    res.json(review);
  } catch (err) {
    handleControllerError(res, 'reviews', err, '리뷰를 불러오는 중 서버 오류가 발생했습니다.');
  }
};

const assertReviewOwner = async (reviewId: number, userId: number, action: string) => {
  const owner = await query('SELECT user_id FROM location_reviews WHERE id = $1', [reviewId]);
  if (!owner.rowCount) throw new HttpError(404, '리뷰를 찾을 수 없습니다.');
  if (Number(owner.rows[0].user_id) !== userId) {
    throw new HttpError(403, `본인이 작성한 리뷰만 ${action}할 수 있습니다.`);
  }
};

/** PUT /api/reviews/:reviewId */
export const updateLocationReview = async (req: AuthRequest, res: Response) => {
  if (!ensureDbReady(res)) return;
  try {
    const userId = requireUserId(req);
    const reviewId = requireId(req.params.reviewId, '리뷰 ID');
    const body = (req.body ?? {}) as Record<string, unknown>;
    const rating = parseScore(body.rating, '평점', false);
    const comment = optionalTrimmedString(body.comment, '리뷰 내용', MAX_COMMENT_LENGTH);
    const visitedSeason = parseSeason(body.visitedSeason);
    const photoUrls = parsePhotoUrls(body.photoUrls);

    await assertReviewOwner(reviewId, userId, '수정');

    const sets: string[] = [];
    const params: unknown[] = [reviewId];
    const add = (column: string, value: unknown, cast = '') => {
      params.push(value);
      sets.push(`${column} = $${params.length}${cast}`);
    };
    if (rating !== undefined) add('rating', rating);
    if (comment !== undefined) add('comment', comment);
    if (visitedSeason !== undefined) add('visited_season', visitedSeason);
    if (photoUrls !== undefined) add('photo_urls', JSON.stringify(photoUrls), '::jsonb');
    sets.push('updated_at = NOW()');

    await query(`UPDATE location_reviews SET ${sets.join(', ')} WHERE id = $1`, params);
    res.json(await fetchLocationReview(reviewId, userId));
  } catch (err) {
    handleControllerError(res, 'reviews', err, '리뷰 수정 중 서버 오류가 발생했습니다.');
  }
};

/** DELETE /api/reviews/:reviewId */
export const deleteLocationReview = async (req: AuthRequest, res: Response) => {
  if (!ensureDbReady(res)) return;
  try {
    const userId = requireUserId(req);
    const reviewId = requireId(req.params.reviewId, '리뷰 ID');
    await assertReviewOwner(reviewId, userId, '삭제');
    await query('DELETE FROM location_reviews WHERE id = $1 AND user_id = $2', [reviewId, userId]);
    res.status(204).send();
  } catch (err) {
    handleControllerError(res, 'reviews', err, '리뷰 삭제 중 서버 오류가 발생했습니다.');
  }
};

/** POST /api/reviews/:reviewId/helpful — toggles the caller's "helpful" mark */
export const toggleHelpful = async (req: AuthRequest, res: Response) => {
  if (!ensureDbReady(res)) return;
  let client: DbClient | null = null;
  try {
    const userId = requireUserId(req);
    const reviewId = requireId(req.params.reviewId, '리뷰 ID');

    client = await pool.connect();
    await client.query('BEGIN');
    const review = await client.query(
      'SELECT user_id FROM location_reviews WHERE id = $1 FOR UPDATE',
      [reviewId]
    );
    if (!review.rowCount) throw new HttpError(404, '리뷰를 찾을 수 없습니다.');
    if (Number(review.rows[0].user_id) === userId) {
      throw new HttpError(400, '본인의 리뷰에는 도움됨을 표시할 수 없습니다.');
    }

    const removed = await client.query(
      'DELETE FROM location_review_helpful WHERE review_id = $1 AND user_id = $2',
      [reviewId, userId]
    );
    let isHelpful: boolean;
    if (removed.rowCount) {
      isHelpful = false;
    } else {
      await client.query(
        'INSERT INTO location_review_helpful (review_id, user_id) VALUES ($1, $2)',
        [reviewId, userId]
      );
      isHelpful = true;
    }
    const updated = await client.query(
      `UPDATE location_reviews
       SET helpful_count = (SELECT COUNT(*) FROM location_review_helpful WHERE review_id = $1)
       WHERE id = $1 RETURNING helpful_count`,
      [reviewId]
    );
    await client.query('COMMIT');
    res.json({ isHelpful, helpfulCount: Number(updated.rows[0]?.helpful_count ?? 0) });
  } catch (err) {
    if (client) await client.query('ROLLBACK').catch(() => undefined);
    handleControllerError(res, 'reviews', err, '도움됨 처리 중 서버 오류가 발생했습니다.');
  } finally {
    client?.release();
  }
};

// ======================================================================
// Travel (companion) reviews
// ======================================================================

interface TravelReviewRow {
  id: string | number;
  reviewer_id: string | number;
  reviewee_id: string | number;
  match_request_id: string | number;
  punctuality_score: number;
  manners_score: number;
  communication_score: number;
  would_travel_again: boolean;
  comment: string | null;
  created_at: Date | string;
  reviewer_nickname: string;
  reviewer_profile_image_url: string | null;
}

const TRAVEL_REVIEW_SELECT = `
  SELECT tr.*, u.nickname AS reviewer_nickname, u.profile_image_url AS reviewer_profile_image_url
  FROM travel_reviews tr
  JOIN users u ON u.id = tr.reviewer_id`;

const formatTravelReview = (row: TravelReviewRow) => {
  const p = Number(row.punctuality_score);
  const m = Number(row.manners_score);
  const c = Number(row.communication_score);
  return {
    id: Number(row.id),
    reviewerSummary: {
      id: Number(row.reviewer_id),
      nickname: row.reviewer_nickname,
      profileImageUrl: row.reviewer_profile_image_url ?? undefined,
    },
    revieweeId: Number(row.reviewee_id),
    matchRequestId: Number(row.match_request_id),
    punctualityScore: p,
    mannersScore: m,
    communicationScore: c,
    wouldTravelAgain: Boolean(row.would_travel_again),
    comment: row.comment ?? undefined,
    createdAt: toIsoString(row.created_at),
    averageScore: Math.round(((p + m + c) / 3) * 100) / 100,
  };
};

interface TravelReviewInput {
  matchRequestId: number;
  revieweeId: number | null;
  punctualityScore: number;
  mannersScore: number;
  communicationScore: number;
  wouldTravelAgain: boolean;
  comment: string | null;
}

/**
 * Accepts both the web payload
 *   { revieweeId, matchRequestId, punctualityScore, mannersScore, communicationScore, wouldTravelAgain, comment }
 * and the mobile payload
 *   { matchId, ratings: { punctuality, manner, communication, retravelWillingness }, overallRating, comment }.
 */
const parseTravelReviewInput = (body: Record<string, unknown>): TravelReviewInput => {
  const ratings =
    body.ratings && typeof body.ratings === 'object' ? (body.ratings as Record<string, unknown>) : null;

  const matchRequestId = parsePositiveInt(body.matchRequestId ?? body.matchId);
  if (!matchRequestId) throw new HttpError(400, 'matchRequestId가 올바르지 않습니다.');

  let revieweeId: number | null = null;
  if (body.revieweeId !== undefined && body.revieweeId !== null) {
    revieweeId = parsePositiveInt(body.revieweeId);
    if (!revieweeId) throw new HttpError(400, 'revieweeId가 올바르지 않습니다.');
  }

  const punctualityScore = parseScore(
    body.punctualityScore ?? ratings?.punctuality,
    '시간 약속 점수',
    true
  ) as number;
  const mannersScore = parseScore(
    body.mannersScore ?? ratings?.manner ?? ratings?.manners,
    '매너 점수',
    true
  ) as number;
  const communicationScore = parseScore(
    body.communicationScore ?? ratings?.communication,
    '소통 점수',
    true
  ) as number;

  let wouldTravelAgain: boolean;
  if (typeof body.wouldTravelAgain === 'boolean') {
    wouldTravelAgain = body.wouldTravelAgain;
  } else if (ratings?.retravelWillingness !== undefined) {
    // Mobile sends a 1~5 star "re-travel willingness"; 4+ stars means yes.
    const willingness = parseScore(ratings.retravelWillingness, '재동행 의사', true) as number;
    wouldTravelAgain = willingness >= 4;
  } else {
    throw new HttpError(400, 'wouldTravelAgain은(는) 필수입니다.');
  }

  const comment = optionalTrimmedString(body.comment, '코멘트', MAX_COMMENT_LENGTH) ?? null;
  return {
    matchRequestId,
    revieweeId,
    punctualityScore,
    mannersScore,
    communicationScore,
    wouldTravelAgain,
    comment,
  };
};

const refreshUserRating = async (client: DbClient, userId: number) => {
  await client.query(
    `UPDATE users u
     SET rating = s.avg_score, review_count = s.cnt, updated_at = NOW()
     FROM (
       SELECT COALESCE(ROUND(AVG((punctuality_score + manners_score + communication_score) / 3.0)::numeric, 2), 0)::float AS avg_score,
              COUNT(*)::int AS cnt
       FROM travel_reviews WHERE reviewee_id = $1
     ) s
     WHERE u.id = $1`,
    [userId]
  );
};

/** POST /api/reviews — companion review after a match */
export const createTravelReview = async (req: AuthRequest, res: Response) => {
  if (!ensureDbReady(res)) return;
  let client: DbClient | null = null;
  try {
    const reviewerId = requireUserId(req);
    const input = parseTravelReviewInput((req.body ?? {}) as Record<string, unknown>);

    const match = await query(
      'SELECT id, requester_id, receiver_id, status FROM match_requests WHERE id = $1',
      [input.matchRequestId]
    );
    if (!match.rowCount) return sendError(res, 404, '매칭 요청을 찾을 수 없습니다.');
    const { requester_id, receiver_id, status } = match.rows[0];
    const requesterId = Number(requester_id);
    const receiverId = Number(receiver_id);

    if (!REVIEWABLE_MATCH_STATUSES.includes(String(status).toUpperCase())) {
      return sendError(res, 400, '성사된 매칭에 대해서만 평가를 작성할 수 있습니다.');
    }
    if (reviewerId !== requesterId && reviewerId !== receiverId) {
      return sendError(res, 403, '해당 매칭의 참여자만 평가를 작성할 수 있습니다.');
    }
    const counterpartId = reviewerId === requesterId ? receiverId : requesterId;
    const revieweeId = input.revieweeId ?? counterpartId;
    if (revieweeId === reviewerId) return sendError(res, 400, '자기 자신은 평가할 수 없습니다.');
    if (revieweeId !== counterpartId) {
      return sendError(res, 400, '매칭 상대방에 대한 평가만 작성할 수 있습니다.');
    }

    client = await pool.connect();
    await client.query('BEGIN');
    const inserted = await client.query(
      `INSERT INTO travel_reviews (reviewer_id, reviewee_id, match_request_id, punctuality_score,
                                   manners_score, communication_score, would_travel_again, comment)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8)
       ON CONFLICT (reviewer_id, match_request_id) DO NOTHING
       RETURNING id`,
      [
        reviewerId,
        revieweeId,
        input.matchRequestId,
        input.punctualityScore,
        input.mannersScore,
        input.communicationScore,
        input.wouldTravelAgain,
        input.comment,
      ]
    );
    if (!inserted.rowCount) throw new HttpError(409, '이미 이 매칭에 대한 평가를 작성했습니다.');
    await refreshUserRating(client, revieweeId);
    await client.query('COMMIT');

    const created = await query(`${TRAVEL_REVIEW_SELECT} WHERE tr.id = $1`, [inserted.rows[0].id]);
    res.status(201).json(formatTravelReview(created.rows[0] as TravelReviewRow));
  } catch (err) {
    if (client) await client.query('ROLLBACK').catch(() => undefined);
    handleControllerError(res, 'reviews', err, '평가 작성 중 서버 오류가 발생했습니다.');
  } finally {
    client?.release();
  }
};

/** GET /api/reviews/user/:userId — companion reviews received by a user */
export const getTravelReviewsForUser = async (req: AuthRequest, res: Response) => {
  if (!ensureDbReady(res)) return;
  try {
    const userId = requireId(req.params.userId, '사용자 ID');
    const user = await query('SELECT 1 FROM users WHERE id = $1', [userId]);
    if (!user.rowCount) return sendError(res, 404, '사용자를 찾을 수 없습니다.');
    const result = await query(
      `${TRAVEL_REVIEW_SELECT} WHERE tr.reviewee_id = $1 ORDER BY tr.created_at DESC, tr.id DESC LIMIT $2`,
      [userId, MAX_TRAVEL_REVIEWS_PER_LIST]
    );
    res.json((result.rows as TravelReviewRow[]).map(formatTravelReview));
  } catch (err) {
    handleControllerError(res, 'reviews', err, '평가 목록을 불러오는 중 서버 오류가 발생했습니다.');
  }
};

/** GET /api/reviews/match/:matchId — both directions; match participants only */
export const getTravelReviewsForMatch = async (req: AuthRequest, res: Response) => {
  if (!ensureDbReady(res)) return;
  try {
    const userId = requireUserId(req);
    const matchId = requireId(req.params.matchId, '매칭 ID');
    const match = await query('SELECT requester_id, receiver_id FROM match_requests WHERE id = $1', [
      matchId,
    ]);
    if (!match.rowCount) return sendError(res, 404, '매칭 요청을 찾을 수 없습니다.');
    const { requester_id, receiver_id } = match.rows[0];
    if (userId !== Number(requester_id) && userId !== Number(receiver_id)) {
      return sendError(res, 403, '해당 매칭의 참여자만 조회할 수 있습니다.');
    }
    const result = await query(
      `${TRAVEL_REVIEW_SELECT} WHERE tr.match_request_id = $1 ORDER BY tr.created_at ASC, tr.id ASC`,
      [matchId]
    );
    res.json((result.rows as TravelReviewRow[]).map(formatTravelReview));
  } catch (err) {
    handleControllerError(res, 'reviews', err, '평가 목록을 불러오는 중 서버 오류가 발생했습니다.');
  }
};
