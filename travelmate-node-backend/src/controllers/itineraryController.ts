import crypto from 'crypto';
import { Response } from 'express';
import pool, { isDatabaseConfigured, query } from '../config/db';
import { AuthRequest } from '../middleware/auth';

// ==================== Helpers (Express 5 + Strict TS) ====================

const getParamString = (val: string | string[] | undefined): string => {
  if (Array.isArray(val)) return val[0] ?? '';
  return val ?? '';
};

const parsePositiveInt = (val: string | string[] | undefined): number | null => {
  const raw = getParamString(val).trim();
  if (!/^\d+$/.test(raw)) return null;
  const num = Number(raw);
  return Number.isSafeInteger(num) && num > 0 ? num : null;
};

const getQueryString = (val: unknown): string | undefined => {
  if (typeof val === 'string') {
    const trimmed = val.trim();
    return trimmed.length > 0 ? trimmed : undefined;
  }
  if (Array.isArray(val) && typeof val[0] === 'string') {
    const trimmed = val[0].trim();
    return trimmed.length > 0 ? trimmed : undefined;
  }
  return undefined;
};

const parsePagination = (
  queryObj: Record<string, unknown>,
  defaultSize = 10,
  maxSize = 50
): { page: number; size: number; offset: number } => {
  const rawPage = Number(getQueryString(queryObj.page) ?? 0);
  const rawSize = Number(getQueryString(queryObj.size) ?? defaultSize);
  const page = Number.isFinite(rawPage) && rawPage >= 0 ? Math.floor(rawPage) : 0;
  const size =
    Number.isFinite(rawSize) && rawSize > 0
      ? Math.min(Math.floor(rawSize), maxSize)
      : defaultSize;
  return { page, size, offset: page * size };
};

const toIsoString = (val: unknown): string => {
  if (!val) return new Date().toISOString();
  if (val instanceof Date) return val.toISOString();
  const parsed = new Date(String(val));
  return Number.isNaN(parsed.getTime()) ? new Date().toISOString() : parsed.toISOString();
};

const toDateOnly = (val: unknown): string => {
  if (!val) return '';
  if (val instanceof Date) return val.toISOString().slice(0, 10);
  const str = String(val);
  if (/^\d{4}-\d{2}-\d{2}/.test(str)) return str.slice(0, 10);
  const parsed = new Date(str);
  return Number.isNaN(parsed.getTime()) ? '' : parsed.toISOString().slice(0, 10);
};

const computeDurationDays = (startDate: string, endDate: string): number => {
  if (!startDate || !endDate) return 1;
  const start = new Date(`${startDate}T00:00:00Z`).getTime();
  const end = new Date(`${endDate}T00:00:00Z`).getTime();
  if (Number.isNaN(start) || Number.isNaN(end) || end < start) return 1;
  return Math.max(1, Math.round((end - start) / 86400000) + 1);
};

const ensureDbReady = (res: Response): boolean => {
  if (!isDatabaseConfigured()) {
    res.status(503).json({ error: 'Database is not configured' });
    return false;
  }
  return true;
};

// ==================== Row Types & Formatters ====================

interface ItineraryRow {
  id: string | number;
  user_id: string | number;
  title: string;
  description: string | null;
  start_date: Date | string | null;
  end_date: Date | string | null;
  visibility: string;
  share_code: string | null;
  cover_image: string | null;
  view_count: number;
  like_count: number;
  copy_count: number;
  item_count?: number | string;
  owner_nickname?: string | null;
  owner_profile_image?: string | null;
  created_at: Date | string;
  updated_at: Date | string;
}

interface ItineraryItemRow {
  id: string | number;
  itinerary_id: string | number;
  day_number: number;
  order_index: number;
  type: string;
  title: string;
  notes: string | null;
  place_name: string | null;
  place_address: string | null;
  latitude: number | string | null;
  longitude: number | string | null;
  start_time: string | null;
  end_time: string | null;
  duration_minutes: number | null;
  estimated_cost: number | string | null;
  currency: string | null;
}

const formatItineraryItem = (row: ItineraryItemRow) => ({
  id: Number(row.id),
  itineraryId: Number(row.itinerary_id),
  dayNumber: Number(row.day_number ?? 1),
  orderIndex: Number(row.order_index ?? 0),
  type: row.type || 'ATTRACTION',
  title: row.title,
  notes: row.notes ?? undefined,
  description: row.notes ?? undefined,
  placeName: row.place_name ?? undefined,
  placeAddress: row.place_address ?? undefined,
  latitude:
    row.latitude !== null && row.latitude !== undefined ? Number(row.latitude) : undefined,
  longitude:
    row.longitude !== null && row.longitude !== undefined ? Number(row.longitude) : undefined,
  startTime: row.start_time ?? undefined,
  endTime: row.end_time ?? undefined,
  durationMinutes:
    row.duration_minutes !== null && row.duration_minutes !== undefined
      ? Number(row.duration_minutes)
      : undefined,
  estimatedCost:
    row.estimated_cost !== null && row.estimated_cost !== undefined
      ? Number(row.estimated_cost)
      : undefined,
  currency: row.currency ?? 'KRW',
});

const formatItinerary = (
  row: ItineraryRow,
  currentUserId?: number,
  items?: ItineraryItemRow[]
) => {
  const startDate = toDateOnly(row.start_date);
  const endDate = toDateOnly(row.end_date);
  const ownerId = Number(row.user_id);
  const ownerNickname = row.owner_nickname || '여행자';
  const itemCount =
    items !== undefined ? items.length : Number(row.item_count ?? 0);

  return {
    id: Number(row.id),
    title: row.title,
    description: row.description ?? '',
    startDate,
    endDate,
    duration: computeDurationDays(startDate, endDate),
    coverImage: row.cover_image ?? undefined,
    visibility: row.visibility || 'PUBLIC',
    shareCode: row.share_code ?? undefined,
    viewCount: Number(row.view_count ?? 0),
    likeCount: Number(row.like_count ?? 0),
    copyCount: Number(row.copy_count ?? 0),
    itemCount,
    owner: {
      id: ownerId,
      username: ownerNickname,
      nickname: ownerNickname,
      profileImage: row.owner_profile_image ?? undefined,
    },
    isOwner: currentUserId !== undefined && ownerId === Number(currentUserId),
    isLiked: false,
    createdAt: toIsoString(row.created_at),
    updatedAt: toIsoString(row.updated_at),
    ...(items !== undefined ? { items: items.map(formatItineraryItem) } : {}),
  };
};

const ITINERARY_SELECT = `
  SELECT i.*,
         u.nickname AS owner_nickname,
         u.profile_image_url AS owner_profile_image,
         (SELECT COUNT(*)::int FROM itinerary_items it WHERE it.itinerary_id = i.id) AS item_count
  FROM travel_itineraries i
  JOIN users u ON i.user_id = u.id
`;

// ==================== Controllers ====================

/**
 * GET /api/itineraries/popular
 * Public popular itineraries (accessible without auth)
 * Ordered by like_count DESC, view_count DESC
 */
export const getPopularItineraries = async (req: AuthRequest, res: Response) => {
  if (!ensureDbReady(res)) return;

  try {
    const currentUserId = req.user?.id;
    const { page, size, offset } = parsePagination(req.query as Record<string, unknown>, 10, 50);

    const [countResult, dataResult] = await Promise.all([
      query(`SELECT COUNT(*)::int AS total FROM travel_itineraries WHERE visibility = 'PUBLIC'`),
      query(
        `${ITINERARY_SELECT}
         WHERE i.visibility = 'PUBLIC'
         ORDER BY i.like_count DESC, i.view_count DESC, i.created_at DESC
         LIMIT $1 OFFSET $2`,
        [size, offset]
      ),
    ]);

    const totalElements = Number(countResult.rows[0]?.total ?? 0);
    const totalPages = totalElements === 0 ? 0 : Math.ceil(totalElements / size);
    const content = (dataResult.rows as ItineraryRow[]).map((row) =>
      formatItinerary(row, currentUserId)
    );

    res.json({
      content,
      totalElements,
      totalPages,
      page,
      size,
      number: page,
      first: page === 0,
      last: totalPages === 0 || page >= totalPages - 1,
    });
  } catch (error) {
    console.error('[itineraries] Fetch popular itineraries error:', error);
    res.status(500).json({ error: '인기 여행 일정을 불러오는 중 서버 오류가 발생했습니다.' });
  }
};

/**
 * GET /api/itineraries/public (& /search)
 * Public itineraries with optional ?keyword= search
 */
export const getPublicItineraries = async (req: AuthRequest, res: Response) => {
  if (!ensureDbReady(res)) return;

  try {
    const currentUserId = req.user?.id;
    const keyword =
      getQueryString(req.query.keyword) || getQueryString(req.query.search);
    const { page, size, offset } = parsePagination(req.query as Record<string, unknown>, 10, 50);

    const conditions: string[] = [`i.visibility = 'PUBLIC'`];
    const params: unknown[] = [];

    if (keyword) {
      params.push(`%${keyword}%`);
      const idx = params.length;
      conditions.push(`(i.title ILIKE $${idx} OR COALESCE(i.description, '') ILIKE $${idx})`);
    }

    const whereClause = conditions.join(' AND ');

    const countResult = await query(
      `SELECT COUNT(*)::int AS total FROM travel_itineraries i WHERE ${whereClause}`,
      params
    );
    const totalElements = Number(countResult.rows[0]?.total ?? 0);
    const totalPages = totalElements === 0 ? 0 : Math.ceil(totalElements / size);

    const dataParams = [...params, size, offset];
    const dataResult = await query(
      `${ITINERARY_SELECT}
       WHERE ${whereClause}
       ORDER BY i.created_at DESC
       LIMIT $${dataParams.length - 1} OFFSET $${dataParams.length}`,
      dataParams
    );

    const content = (dataResult.rows as ItineraryRow[]).map((row) =>
      formatItinerary(row, currentUserId)
    );

    res.json({
      content,
      totalElements,
      totalPages,
      page,
      size,
      number: page,
      first: page === 0,
      last: totalPages === 0 || page >= totalPages - 1,
    });
  } catch (error) {
    console.error('[itineraries] Fetch public itineraries error:', error);
    res.status(500).json({ error: '공개 여행 일정을 불러오는 중 서버 오류가 발생했습니다.' });
  }
};

/**
 * GET /api/itineraries/my
 * Authenticated user's own itineraries (paginated)
 */
export const getMyItineraries = async (req: AuthRequest, res: Response) => {
  if (!ensureDbReady(res)) return;

  const userId = req.user?.id;
  if (!userId) {
    return res.status(401).json({ error: '인증이 필요합니다.' });
  }

  try {
    const { page, size, offset } = parsePagination(req.query as Record<string, unknown>, 10, 50);

    const [countResult, dataResult] = await Promise.all([
      query('SELECT COUNT(*)::int AS total FROM travel_itineraries WHERE user_id = $1', [userId]),
      query(
        `${ITINERARY_SELECT}
         WHERE i.user_id = $1
         ORDER BY i.created_at DESC
         LIMIT $2 OFFSET $3`,
        [userId, size, offset]
      ),
    ]);

    const totalElements = Number(countResult.rows[0]?.total ?? 0);
    const totalPages = totalElements === 0 ? 0 : Math.ceil(totalElements / size);
    const content = (dataResult.rows as ItineraryRow[]).map((row) =>
      formatItinerary(row, userId)
    );

    res.json({
      content,
      totalElements,
      totalPages,
      page,
      size,
      number: page,
      first: page === 0,
      last: totalPages === 0 || page >= totalPages - 1,
    });
  } catch (error) {
    console.error('[itineraries] Fetch my itineraries error:', error);
    res.status(500).json({ error: '내 여행 일정을 불러오는 중 서버 오류가 발생했습니다.' });
  }
};

/**
 * GET /api/itineraries
 * Authenticated: user's itineraries + public itineraries
 * Unauthenticated: public itineraries only
 */
export const getItineraries = async (req: AuthRequest, res: Response) => {
  if (!ensureDbReady(res)) return;

  const userId = req.user?.id;

  try {
    const result = userId
      ? await query(
          `${ITINERARY_SELECT}
           WHERE i.user_id = $1 OR i.visibility = 'PUBLIC'
           ORDER BY i.created_at DESC`,
          [userId]
        )
      : await query(
          `${ITINERARY_SELECT}
           WHERE i.visibility = 'PUBLIC'
           ORDER BY i.created_at DESC`
        );

    const payload = (result.rows as ItineraryRow[]).map((row) =>
      formatItinerary(row, userId)
    );
    res.json(payload);
  } catch (error) {
    console.error('[itineraries] Fetch itineraries error:', error);
    res.status(500).json({ error: '여행 일정 목록을 불러오는 중 서버 오류가 발생했습니다.' });
  }
};

/**
 * POST /api/itineraries
 * Create itinerary (+ optional items array saved transactionally)
 */
export const createItinerary = async (req: AuthRequest, res: Response) => {
  if (!ensureDbReady(res)) return;

  const userId = req.user?.id;
  if (!userId) {
    return res.status(401).json({ error: '인증이 필요합니다.' });
  }

  const body = (req.body ?? {}) as Record<string, unknown>;
  const title = typeof body.title === 'string' ? body.title.trim() : '';
  if (!title) {
    return res.status(400).json({ error: '일정 제목은 필수입니다.' });
  }

  const description = typeof body.description === 'string' ? body.description.trim() : null;
  const startDate = toDateOnly(body.startDate) || null;
  const endDate = toDateOnly(body.endDate) || null;
  const rawVisibility = typeof body.visibility === 'string' ? body.visibility.toUpperCase() : 'PRIVATE';
  const allowedVisibilities = new Set(['PRIVATE', 'LINK_ONLY', 'FOLLOWERS', 'PUBLIC']);
  const visibility = allowedVisibilities.has(rawVisibility) ? rawVisibility : 'PRIVATE';
  const coverImage =
    typeof body.coverImage === 'string' && body.coverImage.trim() ? body.coverImage.trim() : null;
  const items = Array.isArray(body.items) ? (body.items as Array<Record<string, unknown>>) : [];
  const shareCode = crypto.randomBytes(4).toString('hex');

  let client;
  try {
    client = await pool.connect();
    await client.query('BEGIN');

    const result = await client.query(
      `INSERT INTO travel_itineraries (
         user_id, title, description, start_date, end_date,
         visibility, share_code, cover_image,
         view_count, like_count, copy_count, created_at, updated_at
       )
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, 0, 0, 0, NOW(), NOW())
       RETURNING *`,
      [userId, title, description, startDate, endDate, visibility, shareCode, coverImage]
    );

    const created = result.rows[0] as ItineraryRow;
    const itineraryId = Number(created.id);
    const insertedItems: ItineraryItemRow[] = [];

    for (let idx = 0; idx < items.length; idx += 1) {
      const item = items[idx] ?? {};
      const itemTitle = typeof item.title === 'string' ? item.title.trim() : '';
      if (!itemTitle) continue;

      const dayNumber =
        Number.isFinite(Number(item.dayNumber)) && Number(item.dayNumber) >= 1
          ? Math.floor(Number(item.dayNumber))
          : 1;
      const orderIndex =
        Number.isFinite(Number(item.orderIndex)) && Number(item.orderIndex) >= 0
          ? Math.floor(Number(item.orderIndex))
          : idx;
      const itemType =
        typeof item.type === 'string' && item.type.trim()
          ? item.type.trim().toUpperCase().slice(0, 50)
          : 'ATTRACTION';
      const notes =
        typeof item.notes === 'string'
          ? item.notes
          : typeof item.description === 'string'
            ? item.description
            : null;
      const placeName = typeof item.placeName === 'string' ? item.placeName.trim() : null;
      const placeAddress = typeof item.placeAddress === 'string' ? item.placeAddress.trim() : null;
      const latitude =
        item.latitude !== undefined && item.latitude !== null && Number.isFinite(Number(item.latitude))
          ? Number(item.latitude)
          : null;
      const longitude =
        item.longitude !== undefined &&
        item.longitude !== null &&
        Number.isFinite(Number(item.longitude))
          ? Number(item.longitude)
          : null;
      const startTime = typeof item.startTime === 'string' ? item.startTime.trim().slice(0, 20) : null;
      const endTime = typeof item.endTime === 'string' ? item.endTime.trim().slice(0, 20) : null;
      const durationMinutes =
        item.durationMinutes !== undefined &&
        item.durationMinutes !== null &&
        Number.isFinite(Number(item.durationMinutes))
          ? Math.floor(Number(item.durationMinutes))
          : null;
      const estimatedCost =
        item.estimatedCost !== undefined &&
        item.estimatedCost !== null &&
        Number.isFinite(Number(item.estimatedCost))
          ? Number(item.estimatedCost)
          : null;
      const currency =
        typeof item.currency === 'string' && item.currency.trim()
          ? item.currency.trim().slice(0, 10)
          : 'KRW';

      const itemRes = await client.query(
        `INSERT INTO itinerary_items (
           itinerary_id, day_number, order_index, type, title, notes,
           place_name, place_address, latitude, longitude,
           start_time, end_time, duration_minutes, estimated_cost, currency,
           created_at, updated_at
         )
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15, NOW(), NOW())
         RETURNING *`,
        [
          itineraryId,
          dayNumber,
          orderIndex,
          itemType,
          itemTitle.slice(0, 255),
          notes,
          placeName,
          placeAddress,
          latitude,
          longitude,
          startTime,
          endTime,
          durationMinutes,
          estimatedCost,
          currency,
        ]
      );
      insertedItems.push(itemRes.rows[0] as ItineraryItemRow);
    }

    const ownerResult = await client.query(
      'SELECT nickname, profile_image_url FROM users WHERE id = $1',
      [userId]
    );
    const owner = ownerResult.rows[0] as
      | { nickname: string; profile_image_url: string | null }
      | undefined;

    await client.query('COMMIT');

    res.status(201).json(
      formatItinerary(
        {
          ...created,
          owner_nickname: owner?.nickname ?? '여행자',
          owner_profile_image: owner?.profile_image_url ?? null,
        },
        userId,
        insertedItems
      )
    );
  } catch (error) {
    if (client) {
      await client.query('ROLLBACK').catch(() => undefined);
    }
    console.error('[itineraries] Create itinerary error:', error);
    res.status(500).json({ error: '여행 일정 생성 중 서버 오류가 발생했습니다.' });
  } finally {
    client?.release();
  }
};

/**
 * GET /api/itineraries/:id
 * PUBLIC itineraries accessible without login; PRIVATE restricted to owner
 * Non-numeric :id returns 400
 */
export const getItineraryById = async (req: AuthRequest, res: Response) => {
  if (!ensureDbReady(res)) return;

  const itineraryId = parsePositiveInt(req.params.id);
  if (!itineraryId) {
    return res.status(400).json({ error: '유효하지 않은 일정 ID입니다.' });
  }

  const userId = req.user?.id;

  try {
    const result = await query(
      `${ITINERARY_SELECT}
       WHERE i.id = $1`,
      [itineraryId]
    );

    const itinerary = result.rows[0] as ItineraryRow | undefined;
    if (!itinerary) {
      return res.status(404).json({ error: '일정을 찾을 수 없습니다.' });
    }

    if (
      itinerary.visibility === 'PRIVATE' &&
      (userId === undefined || Number(itinerary.user_id) !== Number(userId))
    ) {
      return res.status(403).json({ error: '비공개 일정입니다.' });
    }

    const itemsResult = await query(
      'SELECT * FROM itinerary_items WHERE itinerary_id = $1 ORDER BY day_number ASC, order_index ASC',
      [itineraryId]
    );

    await query(
      'UPDATE travel_itineraries SET view_count = view_count + 1 WHERE id = $1',
      [itineraryId]
    ).catch(() => undefined);

    res.json(
      formatItinerary(
        { ...itinerary, view_count: Number(itinerary.view_count ?? 0) + 1 },
        userId,
        itemsResult.rows as ItineraryItemRow[]
      )
    );
  } catch (error) {
    console.error('[itineraries] Fetch itinerary detail error:', error);
    res.status(500).json({ error: '여행 일정을 불러오는 중 서버 오류가 발생했습니다.' });
  }
};

/**
 * GET /api/itineraries/share/:shareCode
 * Public/link-shared itinerary lookup by share code
 */
export const getItineraryByShareCode = async (req: AuthRequest, res: Response) => {
  if (!ensureDbReady(res)) return;

  const shareCode = getParamString(req.params.shareCode).trim();
  if (!shareCode) {
    return res.status(400).json({ error: '유효하지 않은 공유 코드입니다.' });
  }

  const userId = req.user?.id;

  try {
    const result = await query(
      `${ITINERARY_SELECT}
       WHERE i.share_code = $1`,
      [shareCode]
    );

    const itinerary = result.rows[0] as ItineraryRow | undefined;
    if (!itinerary) {
      return res.status(404).json({ error: '일정을 찾을 수 없습니다.' });
    }

    if (
      itinerary.visibility === 'PRIVATE' &&
      (userId === undefined || Number(itinerary.user_id) !== Number(userId))
    ) {
      return res.status(403).json({ error: '비공개 일정입니다.' });
    }

    const itemsResult = await query(
      'SELECT * FROM itinerary_items WHERE itinerary_id = $1 ORDER BY day_number ASC, order_index ASC',
      [Number(itinerary.id)]
    );

    res.json(formatItinerary(itinerary, userId, itemsResult.rows as ItineraryItemRow[]));
  } catch (error) {
    console.error('[itineraries] Fetch itinerary by share code error:', error);
    res.status(500).json({ error: '공유 여행 일정을 불러오는 중 서버 오류가 발생했습니다.' });
  }
};
