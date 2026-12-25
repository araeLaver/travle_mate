import { Response } from 'express';
import pool, { isDatabaseConfigured, query } from '../config/db';
import { AuthRequest } from '../middleware/auth';

// ==================== Request Parsing Helpers (Express 5 + Strict TS) ====================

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
  defaultSize = 20,
  maxSize = 100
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

const toDateOnly = (val: unknown): string | null => {
  if (!val) return null;
  if (val instanceof Date) return val.toISOString().slice(0, 10);
  const str = String(val);
  if (/^\d{4}-\d{2}-\d{2}/.test(str)) return str.slice(0, 10);
  const parsed = new Date(str);
  return Number.isNaN(parsed.getTime()) ? null : parsed.toISOString().slice(0, 10);
};

const normalizeStringArray = (val: unknown): string[] => {
  if (Array.isArray(val)) {
    return val
      .map((item) => (typeof item === 'string' ? item.trim() : String(item ?? '').trim()))
      .filter((item) => item.length > 0);
  }
  if (typeof val === 'string') {
    const trimmed = val.trim();
    if (!trimmed) return [];
    if (trimmed.startsWith('[')) {
      try {
        const parsed = JSON.parse(trimmed);
        if (Array.isArray(parsed)) {
          return normalizeStringArray(parsed);
        }
      } catch {
        // Fall back to comma split
      }
    }
    return trimmed
      .split(',')
      .map((s) => s.trim())
      .filter((s) => s.length > 0);
  }
  return [];
};

const parseBudgetInput = (
  body: Record<string, unknown>
): { min: number | null; max: number | null; currency: string } => {
  let min: number | null = null;
  let max: number | null = null;
  let currency = 'KRW';

  const budgetObj = body.budget as Record<string, unknown> | undefined;
  if (budgetObj && typeof budgetObj === 'object') {
    if (budgetObj.min !== undefined && budgetObj.min !== null && budgetObj.min !== '') {
      const n = Number(budgetObj.min);
      if (Number.isFinite(n) && n >= 0) min = Math.round(n);
    }
    if (budgetObj.max !== undefined && budgetObj.max !== null && budgetObj.max !== '') {
      const n = Number(budgetObj.max);
      if (Number.isFinite(n) && n >= 0) max = Math.round(n);
    }
    if (typeof budgetObj.currency === 'string' && budgetObj.currency.trim()) {
      currency = budgetObj.currency.trim().slice(0, 10);
    }
  }

  if (min === null && max === null && typeof body.budgetRange === 'string') {
    const parts = body.budgetRange.split('-').map((p) => Number(p.trim()));
    if (parts.length === 2 && Number.isFinite(parts[0]) && Number.isFinite(parts[1])) {
      min = Math.round(parts[0]);
      max = Math.round(parts[1]);
    }
  }

  if (min === null && body.budgetMin !== undefined && body.budgetMin !== null) {
    const n = Number(body.budgetMin);
    if (Number.isFinite(n) && n >= 0) min = Math.round(n);
  }
  if (max === null && body.budgetMax !== undefined && body.budgetMax !== null) {
    const n = Number(body.budgetMax);
    if (Number.isFinite(n) && n >= 0) max = Math.round(n);
  }
  if (typeof body.budgetCurrency === 'string' && body.budgetCurrency.trim()) {
    currency = body.budgetCurrency.trim().slice(0, 10);
  }

  return { min, max, currency };
};

// ==================== Row Types & Formatters ====================

interface GroupRow {
  id: string | number;
  name: string;
  description: string | null;
  destination: string;
  start_date: Date | string | null;
  end_date: Date | string | null;
  max_members: number;
  current_members: number;
  travel_style: string | null;
  status: string;
  is_public: boolean;
  cover_image: string | null;
  tags: unknown;
  requirements: unknown;
  budget_min: number | null;
  budget_max: number | null;
  budget_currency: string | null;
  creator_id: string | number;
  creator_nickname?: string | null;
  creator_profile_image?: string | null;
  creator_travel_style?: string | null;
  created_at: Date | string;
  updated_at: Date | string;
}

interface MemberRow {
  id: string | number;
  group_id: string | number;
  user_id: string | number;
  role: string;
  status: string;
  joined_at: Date | string;
  last_read_at?: Date | string | null;
  nickname: string;
  profile_image_url: string | null;
  travel_style: string | null;
}

interface MessageRow {
  id: string | number;
  room_id: string | number;
  group_id: string | number;
  sender_id: string | number;
  sender_nickname: string;
  sender_profile_image_url: string | null;
  content: string;
  message_type: string;
  image_url: string | null;
  latitude: number | string | null;
  longitude: number | string | null;
  location_name: string | null;
  created_at: Date | string;
}

const formatGroupMemberForGroup = (m: MemberRow) => ({
  id: Number(m.id),
  userId: Number(m.user_id),
  nickname: m.nickname,
  name: m.nickname,
  profileImageUrl: m.profile_image_url ?? null,
  profileImage: m.profile_image_url ?? undefined,
  role: m.role === 'LEADER' ? 'CREATOR' : m.role,
  status: m.status === 'ACTIVE' ? 'ACCEPTED' : m.status,
  travelStyle: m.travel_style ?? undefined,
  joinedAt: toIsoString(m.joined_at),
  createdAt: toIsoString(m.joined_at),
});

const formatGroupMemberForList = (m: MemberRow) => {
  const upperRole = (m.role || 'MEMBER').toUpperCase();
  const mobileRole: 'OWNER' | 'ADMIN' | 'MEMBER' =
    upperRole === 'LEADER' || upperRole === 'CREATOR' || upperRole === 'OWNER'
      ? 'OWNER'
      : upperRole === 'ADMIN'
        ? 'ADMIN'
        : 'MEMBER';

  return {
    id: Number(m.id),
    userId: Number(m.user_id),
    nickname: m.nickname,
    name: m.nickname,
    profileImageUrl: m.profile_image_url ?? null,
    profileImage: m.profile_image_url ?? undefined,
    role: mobileRole,
    status: m.status,
    travelStyle: m.travel_style ?? undefined,
    joinedAt: toIsoString(m.joined_at),
    isOnline: false,
  };
};

const formatChatMessage = (
  row: MessageRow,
  currentUserId?: number,
  lastReadAt?: Date | string | null
) => {
  const senderId = Number(row.sender_id);
  const isMine = currentUserId !== undefined && senderId === Number(currentUserId);
  const createdMs = new Date(row.created_at).getTime();
  const readMs = lastReadAt ? new Date(lastReadAt).getTime() : 0;

  return {
    id: Number(row.id),
    groupId: Number(row.group_id),
    roomId: Number(row.room_id),
    senderId,
    senderNickname: row.sender_nickname,
    senderProfileImageUrl: row.sender_profile_image_url ?? null,
    content: row.content,
    messageType: row.message_type as 'TEXT' | 'IMAGE' | 'LOCATION' | 'SYSTEM',
    imageUrl: row.image_url ?? undefined,
    latitude:
      row.latitude !== null && row.latitude !== undefined ? Number(row.latitude) : undefined,
    longitude:
      row.longitude !== null && row.longitude !== undefined ? Number(row.longitude) : undefined,
    locationName: row.location_name ?? undefined,
    createdAt: toIsoString(row.created_at),
    isRead: isMine || (readMs > 0 && createdMs <= readMs),
    isMine,
  };
};

const formatGroupResponse = (
  row: GroupRow,
  members: MemberRow[],
  currentUserId?: number,
  extras?: {
    lastMessage?: ReturnType<typeof formatChatMessage>;
    unreadCount?: number;
  }
) => {
  const creatorId = Number(row.creator_id);
  const currentMembers = Math.max(Number(row.current_members ?? 0), members.length);
  const isMember =
    currentUserId !== undefined &&
    members.some((m) => Number(m.user_id) === Number(currentUserId));
  const isOwner = currentUserId !== undefined && creatorId === Number(currentUserId);

  const hasBudget =
    row.budget_min !== null &&
    row.budget_min !== undefined &&
    row.budget_max !== null &&
    row.budget_max !== undefined;

  const budget = hasBudget
    ? {
        min: Number(row.budget_min),
        max: Number(row.budget_max),
        currency: row.budget_currency || 'KRW',
      }
    : undefined;

  const budgetRange = hasBudget ? `${row.budget_min}-${row.budget_max}` : undefined;
  const startDate = toDateOnly(row.start_date) ?? toDateOnly(row.created_at);
  const endDate = toDateOnly(row.end_date) ?? startDate;
  const tags = normalizeStringArray(row.tags);
  const requirements = normalizeStringArray(row.requirements);

  return {
    id: Number(row.id),
    name: row.name,
    title: row.name,
    description: row.description ?? '',
    destination: row.destination || '미정',
    startDate,
    endDate,
    maxMembers: Number(row.max_members ?? 10),
    currentMembers,
    memberCount: currentMembers,
    travelStyle: row.travel_style || 'CULTURE',
    status: row.status || 'RECRUITING',
    coverImage: row.cover_image ?? null,
    groupImageUrl: row.cover_image ?? null,
    imageUrl: row.cover_image ?? null,
    tags,
    requirements,
    budget,
    budgetRange,
    creatorId,
    createdBy: String(creatorId),
    ownerId: creatorId,
    ownerNickname: row.creator_nickname || '여행자',
    creator: {
      id: creatorId,
      nickname: row.creator_nickname || '여행자',
      profileImageUrl: row.creator_profile_image ?? null,
      travelStyle: row.creator_travel_style ?? null,
    },
    members: members.map(formatGroupMemberForGroup),
    isPublic: Boolean(row.is_public),
    isMember,
    isOwner,
    createdAt: toIsoString(row.created_at),
    ...(extras?.lastMessage !== undefined ? { lastMessage: extras.lastMessage } : {}),
    ...(extras?.unreadCount !== undefined ? { unreadCount: extras.unreadCount } : {}),
  };
};

const fetchMembersByGroupIds = async (groupIds: number[]): Promise<Map<number, MemberRow[]>> => {
  const map = new Map<number, MemberRow[]>();
  if (groupIds.length === 0) return map;

  const result = await query(
    `SELECT m.id, m.group_id, m.user_id, m.role, m.status, m.joined_at, m.last_read_at,
            u.nickname, u.profile_image_url, u.travel_style
     FROM travel_group_members m
     JOIN users u ON m.user_id = u.id
     WHERE m.group_id = ANY($1::bigint[]) AND m.status = 'ACTIVE'
     ORDER BY CASE WHEN m.role IN ('LEADER', 'OWNER', 'CREATOR') THEN 0 ELSE 1 END, m.joined_at ASC`,
    [groupIds]
  );

  for (const row of result.rows as MemberRow[]) {
    const gid = Number(row.group_id);
    const list = map.get(gid) ?? [];
    list.push(row);
    map.set(gid, list);
  }
  return map;
};

const ensureDbReady = (res: Response): boolean => {
  if (!isDatabaseConfigured()) {
    res.status(503).json({ error: 'Database is not configured' });
    return false;
  }
  return true;
};

// ==================== Controllers ====================

/**
 * GET /api/groups
 * Public groups list for web (TravelGroupApiResponse[])
 * Supports ?status=, ?destination=, ?travelStyle=, ?search= (or ?query=)
 */
export const getGroups = async (req: AuthRequest, res: Response) => {
  if (!ensureDbReady(res)) return;

  try {
    const currentUserId = req.user?.id;
    const status = getQueryString(req.query.status);
    const destination = getQueryString(req.query.destination);
    const travelStyle = getQueryString(req.query.travelStyle);
    const search = getQueryString(req.query.search) || getQueryString(req.query.query);

    const conditions: string[] = ['g.is_public = true'];
    const params: unknown[] = [];

    if (status) {
      params.push(status);
      conditions.push(`UPPER(g.status) = UPPER($${params.length})`);
    }
    if (destination) {
      params.push(`%${destination}%`);
      conditions.push(`g.destination ILIKE $${params.length}`);
    }
    if (travelStyle) {
      params.push(travelStyle);
      conditions.push(`UPPER(COALESCE(g.travel_style, '')) = UPPER($${params.length})`);
    }
    if (search) {
      params.push(`%${search}%`);
      const idx = params.length;
      conditions.push(
        `(g.name ILIKE $${idx} OR COALESCE(g.description, '') ILIKE $${idx} OR g.destination ILIKE $${idx} OR g.tags::text ILIKE $${idx})`
      );
    }

    const sql = `
      SELECT g.*,
             u.nickname AS creator_nickname,
             u.profile_image_url AS creator_profile_image,
             u.travel_style AS creator_travel_style
      FROM travel_groups g
      JOIN users u ON g.creator_id = u.id
      WHERE ${conditions.join(' AND ')}
      ORDER BY g.created_at DESC
    `;

    const result = await query(sql, params);
    const rows = result.rows as GroupRow[];
    const groupIds = rows.map((r) => Number(r.id));
    const membersMap = await fetchMembersByGroupIds(groupIds);

    const payload = rows.map((row) =>
      formatGroupResponse(row, membersMap.get(Number(row.id)) ?? [], currentUserId)
    );

    res.json(payload);
  } catch (error) {
    console.error('[groups] Failed to fetch groups:', error);
    res.status(500).json({ error: '그룹 목록을 불러오는 중 서버 오류가 발생했습니다.' });
  }
};

/**
 * GET /api/groups/public
 * Paginated public groups list for mobile ({ content, totalElements, totalPages, page, size })
 */
export const getPublicGroups = async (req: AuthRequest, res: Response) => {
  if (!ensureDbReady(res)) return;

  try {
    const currentUserId = req.user?.id;
    const search = getQueryString(req.query.search) || getQueryString(req.query.query);
    const { page, size, offset } = parsePagination(req.query as Record<string, unknown>, 20, 100);

    const conditions: string[] = ['g.is_public = true'];
    const params: unknown[] = [];

    if (search) {
      params.push(`%${search}%`);
      const idx = params.length;
      conditions.push(
        `(g.name ILIKE $${idx} OR COALESCE(g.description, '') ILIKE $${idx} OR g.destination ILIKE $${idx})`
      );
    }

    const whereClause = conditions.join(' AND ');

    const countResult = await query(
      `SELECT COUNT(*)::int AS total FROM travel_groups g WHERE ${whereClause}`,
      params
    );
    const totalElements = Number(countResult.rows[0]?.total ?? 0);
    const totalPages = totalElements === 0 ? 0 : Math.ceil(totalElements / size);

    const dataParams = [...params, size, offset];
    const dataResult = await query(
      `SELECT g.*,
              u.nickname AS creator_nickname,
              u.profile_image_url AS creator_profile_image,
              u.travel_style AS creator_travel_style
       FROM travel_groups g
       JOIN users u ON g.creator_id = u.id
       WHERE ${whereClause}
       ORDER BY g.created_at DESC
       LIMIT $${dataParams.length - 1} OFFSET $${dataParams.length}`,
      dataParams
    );

    const rows = dataResult.rows as GroupRow[];
    const groupIds = rows.map((r) => Number(r.id));
    const membersMap = await fetchMembersByGroupIds(groupIds);

    const content = rows.map((row) =>
      formatGroupResponse(row, membersMap.get(Number(row.id)) ?? [], currentUserId)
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
    console.error('[groups] Failed to fetch public groups:', error);
    res.status(500).json({ error: '공개 그룹 목록을 불러오는 중 서버 오류가 발생했습니다.' });
  }
};

/**
 * GET /api/groups/my & GET /api/groups/my-groups
 * Groups the authenticated user belongs to, including lastMessage & unreadCount
 */
export const getMyGroups = async (req: AuthRequest, res: Response) => {
  if (!ensureDbReady(res)) return;

  const userId = req.user?.id;
  if (!userId) {
    return res.status(401).json({ error: '인증이 필요합니다.' });
  }

  try {
    const groupsResult = await query(
      `SELECT g.*,
              u.nickname AS creator_nickname,
              u.profile_image_url AS creator_profile_image,
              u.travel_style AS creator_travel_style,
              my_m.last_read_at AS my_last_read_at,
              my_m.joined_at AS my_joined_at
       FROM travel_group_members my_m
       JOIN travel_groups g ON my_m.group_id = g.id
       JOIN users u ON g.creator_id = u.id
       WHERE my_m.user_id = $1 AND my_m.status = 'ACTIVE'
       ORDER BY g.updated_at DESC, my_m.joined_at DESC`,
      [userId]
    );

    const rows = groupsResult.rows as Array<
      GroupRow & { my_last_read_at: Date | string | null; my_joined_at: Date | string }
    >;

    if (rows.length === 0) {
      return res.json([]);
    }

    const groupIds = rows.map((r) => Number(r.id));
    const [membersMap, lastMsgResult, unreadResult] = await Promise.all([
      fetchMembersByGroupIds(groupIds),
      query(
        `SELECT DISTINCT ON (cm.group_id)
                cm.id, cm.room_id, cm.group_id, cm.sender_id, cm.content, cm.message_type,
                cm.image_url, cm.latitude, cm.longitude, cm.location_name, cm.created_at,
                u.nickname AS sender_nickname,
                u.profile_image_url AS sender_profile_image_url
         FROM chat_messages cm
         JOIN users u ON cm.sender_id = u.id
         WHERE cm.group_id = ANY($1::bigint[]) AND cm.is_deleted = false
         ORDER BY cm.group_id, cm.created_at DESC`,
        [groupIds]
      ),
      query(
        `SELECT m.group_id, COUNT(cm.id)::int AS unread_count
         FROM travel_group_members m
         LEFT JOIN chat_messages cm
           ON cm.group_id = m.group_id
          AND cm.is_deleted = false
          AND cm.sender_id <> $1
          AND cm.created_at > m.last_read_at
         WHERE m.user_id = $1 AND m.status = 'ACTIVE' AND m.group_id = ANY($2::bigint[])
         GROUP BY m.group_id`,
        [userId, groupIds]
      ),
    ]);

    const lastMessageByGroup = new Map<number, MessageRow>();
    for (const msg of lastMsgResult.rows as MessageRow[]) {
      lastMessageByGroup.set(Number(msg.group_id), msg);
    }

    const unreadByGroup = new Map<number, number>();
    for (const row of unreadResult.rows as Array<{ group_id: string | number; unread_count: number }>) {
      unreadByGroup.set(Number(row.group_id), Number(row.unread_count ?? 0));
    }

    const payload = rows.map((row) => {
      const gid = Number(row.id);
      const lastMsgRow = lastMessageByGroup.get(gid);
      const lastMessage = lastMsgRow
        ? formatChatMessage(lastMsgRow, userId, row.my_last_read_at)
        : undefined;
      const unreadCount = unreadByGroup.get(gid) ?? 0;

      return formatGroupResponse(row, membersMap.get(gid) ?? [], userId, {
        lastMessage,
        unreadCount,
      });
    });

    payload.sort((a, b) => {
      const timeA = a.lastMessage
        ? new Date(a.lastMessage.createdAt).getTime()
        : new Date(a.createdAt).getTime();
      const timeB = b.lastMessage
        ? new Date(b.lastMessage.createdAt).getTime()
        : new Date(b.createdAt).getTime();
      return timeB - timeA;
    });

    res.json(payload);
  } catch (error) {
    console.error('[groups] Failed to fetch my groups:', error);
    res.status(500).json({ error: '내 그룹 목록을 불러오는 중 서버 오류가 발생했습니다.' });
  }
};

/**
 * GET /api/groups/unread-counts
 * Returns { [groupId]: unreadCount }
 */
export const getUnreadCounts = async (req: AuthRequest, res: Response) => {
  if (!ensureDbReady(res)) return;

  const userId = req.user?.id;
  if (!userId) {
    return res.status(401).json({ error: '인증이 필요합니다.' });
  }

  try {
    const result = await query(
      `SELECT m.group_id, COUNT(cm.id)::int AS unread_count
       FROM travel_group_members m
       LEFT JOIN chat_messages cm
         ON cm.group_id = m.group_id
        AND cm.is_deleted = false
        AND cm.sender_id <> $1
        AND cm.created_at > m.last_read_at
       WHERE m.user_id = $1 AND m.status = 'ACTIVE'
       GROUP BY m.group_id`,
      [userId]
    );

    const counts: Record<number, number> = {};
    for (const row of result.rows as Array<{ group_id: string | number; unread_count: number }>) {
      counts[Number(row.group_id)] = Number(row.unread_count ?? 0);
    }

    res.json(counts);
  } catch (error) {
    console.error('[groups] Failed to fetch unread counts:', error);
    res.status(500).json({ error: '읽지 않은 메시지 수를 조회하는 중 서버 오류가 발생했습니다.' });
  }
};

/**
 * GET /api/groups/:groupId
 * Group detail + members
 */
export const getGroupById = async (req: AuthRequest, res: Response) => {
  if (!ensureDbReady(res)) return;

  const groupId = parsePositiveInt(req.params.groupId);
  if (!groupId) {
    return res.status(400).json({ error: '유효하지 않은 그룹 ID입니다.' });
  }

  try {
    const currentUserId = req.user?.id;
    const result = await query(
      `SELECT g.*,
              u.nickname AS creator_nickname,
              u.profile_image_url AS creator_profile_image,
              u.travel_style AS creator_travel_style
       FROM travel_groups g
       JOIN users u ON g.creator_id = u.id
       WHERE g.id = $1`,
      [groupId]
    );

    if (result.rows.length === 0) {
      return res.status(404).json({ error: '그룹을 찾을 수 없습니다.' });
    }

    const row = result.rows[0] as GroupRow;
    const membersMap = await fetchMembersByGroupIds([groupId]);
    const members = membersMap.get(groupId) ?? [];

    if (!row.is_public) {
      const isMember =
        currentUserId !== undefined &&
        members.some((m) => Number(m.user_id) === Number(currentUserId));
      if (!isMember) {
        return res.status(403).json({ error: '비공개 그룹입니다.' });
      }
    }

    res.json(formatGroupResponse(row, members, currentUserId));
  } catch (error) {
    console.error('[groups] Failed to fetch group detail:', error);
    res.status(500).json({ error: '그룹 상세 정보를 불러오는 중 서버 오류가 발생했습니다.' });
  }
};

/**
 * POST /api/groups
 * Create a new travel group + add creator as LEADER + create linked chat_rooms
 */
export const createGroup = async (req: AuthRequest, res: Response) => {
  if (!ensureDbReady(res)) return;

  const userId = req.user?.id;
  if (!userId) {
    return res.status(401).json({ error: '인증이 필요합니다.' });
  }

  const body = (req.body ?? {}) as Record<string, unknown>;
  const name = String(body.name ?? body.title ?? '').trim();
  if (!name) {
    return res.status(400).json({ error: '그룹 이름은 필수입니다.' });
  }
  if (name.length > 120) {
    return res.status(400).json({ error: '그룹 이름은 120자 이내여야 합니다.' });
  }

  const description = typeof body.description === 'string' ? body.description.trim() : '';
  const destination =
    typeof body.destination === 'string' && body.destination.trim()
      ? body.destination.trim().slice(0, 160)
      : '미정';
  const startDate = toDateOnly(body.startDate);
  const endDate = toDateOnly(body.endDate);
  const rawMax = Number(body.maxMembers ?? 10);
  const maxMembers =
    Number.isFinite(rawMax) && rawMax >= 2 ? Math.min(Math.floor(rawMax), 100) : 10;
  const travelStyle =
    typeof body.travelStyle === 'string' && body.travelStyle.trim()
      ? body.travelStyle.trim().slice(0, 60)
      : 'CULTURE';
  const isPublic = body.isPublic !== undefined ? Boolean(body.isPublic) : true;
  const coverImage =
    typeof body.coverImage === 'string' && body.coverImage.trim()
      ? body.coverImage.trim()
      : typeof body.groupImageUrl === 'string' && body.groupImageUrl.trim()
        ? body.groupImageUrl.trim()
        : typeof body.imageUrl === 'string' && body.imageUrl.trim()
          ? body.imageUrl.trim()
          : null;
  const tags = normalizeStringArray(body.tags);
  const requirements = normalizeStringArray(body.requirements);
  const budget = parseBudgetInput(body);

  let client;
  try {
    client = await pool.connect();
    await client.query('BEGIN');

    const insertGroupResult = await client.query(
      `INSERT INTO travel_groups (
         name, description, destination, start_date, end_date,
         max_members, current_members, travel_style, status, is_public,
         cover_image, tags, requirements,
         budget_min, budget_max, budget_currency,
         creator_id, created_at, updated_at
       )
       VALUES (
         $1, $2, $3, $4, $5,
         $6, 1, $7, 'RECRUITING', $8,
         $9, $10::jsonb, $11::jsonb,
         $12, $13, $14,
         $15, NOW(), NOW()
       )
       RETURNING *`,
      [
        name,
        description,
        destination,
        startDate,
        endDate,
        maxMembers,
        travelStyle,
        isPublic,
        coverImage,
        JSON.stringify(tags),
        JSON.stringify(requirements),
        budget.min,
        budget.max,
        budget.currency,
        userId,
      ]
    );

    const createdGroup = insertGroupResult.rows[0] as GroupRow;
    const groupId = Number(createdGroup.id);

    await client.query(
      `INSERT INTO travel_group_members (group_id, user_id, role, status, joined_at, last_read_at)
       VALUES ($1, $2, 'LEADER', 'ACTIVE', NOW(), NOW())
       ON CONFLICT (group_id, user_id) DO UPDATE SET role = 'LEADER', status = 'ACTIVE'`,
      [groupId, userId]
    );

    const chatRoomResult = await client.query(
      `INSERT INTO chat_rooms (name, room_type, group_id, created_by, created_at, updated_at)
       VALUES ($1, 'GROUP', $2, $3, NOW(), NOW())
       ON CONFLICT (group_id) DO UPDATE SET name = EXCLUDED.name, updated_at = NOW()
       RETURNING id`,
      [name.slice(0, 160), groupId, userId]
    );

    const roomId = Number(chatRoomResult.rows[0].id);
    await client.query(
      `INSERT INTO chat_room_members (room_id, user_id, role, joined_at, last_read_at)
       VALUES ($1, $2, 'LEADER', NOW(), NOW())
       ON CONFLICT (room_id, user_id) DO NOTHING`,
      [roomId, userId]
    );

    const creatorResult = await client.query(
      'SELECT nickname, profile_image_url, travel_style FROM users WHERE id = $1',
      [userId]
    );
    const creatorRow = creatorResult.rows[0] as
      | { nickname: string; profile_image_url: string | null; travel_style: string | null }
      | undefined;

    const membersResult = await client.query(
      `SELECT m.id, m.group_id, m.user_id, m.role, m.status, m.joined_at, m.last_read_at,
              u.nickname, u.profile_image_url, u.travel_style
       FROM travel_group_members m
       JOIN users u ON m.user_id = u.id
       WHERE m.group_id = $1 AND m.status = 'ACTIVE'`,
      [groupId]
    );

    await client.query('COMMIT');

    const enrichedGroup: GroupRow = {
      ...createdGroup,
      creator_nickname: creatorRow?.nickname ?? '여행자',
      creator_profile_image: creatorRow?.profile_image_url ?? null,
      creator_travel_style: creatorRow?.travel_style ?? null,
    };

    res.status(201).json(
      formatGroupResponse(enrichedGroup, membersResult.rows as MemberRow[], userId)
    );
  } catch (error) {
    if (client) {
      await client.query('ROLLBACK').catch(() => undefined);
    }
    console.error('[groups] Failed to create group:', error);
    res.status(500).json({ error: '그룹 생성 중 서버 오류가 발생했습니다.' });
  } finally {
    client?.release();
  }
};

/**
 * POST /api/groups/:groupId/join
 * Capacity check + duplicate check + insert member + increment current_members + auto FULL status
 */
export const joinGroup = async (req: AuthRequest, res: Response) => {
  if (!ensureDbReady(res)) return;

  const userId = req.user?.id;
  if (!userId) {
    return res.status(401).json({ error: '인증이 필요합니다.' });
  }

  const groupId = parsePositiveInt(req.params.groupId);
  if (!groupId) {
    return res.status(400).json({ error: '유효하지 않은 그룹 ID입니다.' });
  }

  let client;
  try {
    client = await pool.connect();
    await client.query('BEGIN');

    const groupResult = await client.query(
      'SELECT * FROM travel_groups WHERE id = $1 FOR UPDATE',
      [groupId]
    );
    if (groupResult.rows.length === 0) {
      await client.query('ROLLBACK');
      return res.status(404).json({ error: '그룹을 찾을 수 없습니다.' });
    }

    const group = groupResult.rows[0] as GroupRow;

    const existingMember = await client.query(
      'SELECT id, status FROM travel_group_members WHERE group_id = $1 AND user_id = $2',
      [groupId, userId]
    );
    if (existingMember.rows.length > 0 && existingMember.rows[0].status === 'ACTIVE') {
      await client.query('ROLLBACK');
      return res.status(409).json({ error: '이미 가입된 그룹입니다.' });
    }

    if (
      Number(group.current_members) >= Number(group.max_members) ||
      group.status.toUpperCase() === 'FULL'
    ) {
      await client.query('ROLLBACK');
      return res.status(400).json({ error: '그룹 정원이 가득 찼습니다.' });
    }

    await client.query(
      `INSERT INTO travel_group_members (group_id, user_id, role, status, joined_at, last_read_at)
       VALUES ($1, $2, 'MEMBER', 'ACTIVE', NOW(), NOW())
       ON CONFLICT (group_id, user_id)
       DO UPDATE SET status = 'ACTIVE', joined_at = NOW(), last_read_at = NOW()`,
      [groupId, userId]
    );

    const updatedGroupResult = await client.query(
      `UPDATE travel_groups
       SET current_members = current_members + 1,
           status = CASE WHEN current_members + 1 >= max_members THEN 'FULL' ELSE status END,
           updated_at = NOW()
       WHERE id = $1
       RETURNING *`,
      [groupId]
    );

    const chatRoomResult = await client.query(
      `INSERT INTO chat_rooms (name, room_type, group_id, created_by, created_at, updated_at)
       VALUES ($1, 'GROUP', $2, $3, NOW(), NOW())
       ON CONFLICT (group_id) DO UPDATE SET updated_at = NOW()
       RETURNING id`,
      [group.name.slice(0, 160), groupId, Number(group.creator_id)]
    );
    const roomId = Number(chatRoomResult.rows[0].id);

    await client.query(
      `INSERT INTO chat_room_members (room_id, user_id, role, joined_at, last_read_at)
       VALUES ($1, $2, 'MEMBER', NOW(), NOW())
       ON CONFLICT (room_id, user_id) DO NOTHING`,
      [roomId, userId]
    );

    await client.query('COMMIT');

    const updatedGroup = updatedGroupResult.rows[0] as GroupRow;
    res.json({
      message: '그룹에 가입되었습니다.',
      groupId,
      currentMembers: Number(updatedGroup.current_members),
      maxMembers: Number(updatedGroup.max_members),
      status: updatedGroup.status,
    });
  } catch (error) {
    if (client) {
      await client.query('ROLLBACK').catch(() => undefined);
    }
    console.error('[groups] Failed to join group:', error);
    res.status(500).json({ error: '그룹 가입 중 서버 오류가 발생했습니다.' });
  } finally {
    client?.release();
  }
};

/**
 * POST /api/groups/:groupId/leave & DELETE /api/groups/:groupId/leave
 * Leave group + decrement current_members + reopen RECRUITING if FULL
 */
export const leaveGroup = async (req: AuthRequest, res: Response) => {
  if (!ensureDbReady(res)) return;

  const userId = req.user?.id;
  if (!userId) {
    return res.status(401).json({ error: '인증이 필요합니다.' });
  }

  const groupId = parsePositiveInt(req.params.groupId);
  if (!groupId) {
    return res.status(400).json({ error: '유효하지 않은 그룹 ID입니다.' });
  }

  let client;
  try {
    client = await pool.connect();
    await client.query('BEGIN');

    const groupResult = await client.query(
      'SELECT * FROM travel_groups WHERE id = $1 FOR UPDATE',
      [groupId]
    );
    if (groupResult.rows.length === 0) {
      await client.query('ROLLBACK');
      return res.status(404).json({ error: '그룹을 찾을 수 없습니다.' });
    }

    const group = groupResult.rows[0] as GroupRow;

    const memberResult = await client.query(
      `SELECT id, role FROM travel_group_members
       WHERE group_id = $1 AND user_id = $2 AND status = 'ACTIVE'`,
      [groupId, userId]
    );
    if (memberResult.rows.length === 0) {
      await client.query('ROLLBACK');
      return res.status(400).json({ error: '가입되지 않은 그룹입니다.' });
    }

    const memberRole = String(memberResult.rows[0].role || '').toUpperCase();
    if (
      (memberRole === 'LEADER' || memberRole === 'OWNER') &&
      Number(group.current_members) > 1
    ) {
      await client.query('ROLLBACK');
      return res
        .status(400)
        .json({ error: '리더는 다른 멤버가 남아 있을 때 탈퇴할 수 없습니다.' });
    }

    await client.query(
      'DELETE FROM travel_group_members WHERE group_id = $1 AND user_id = $2',
      [groupId, userId]
    );

    await client.query(
      `DELETE FROM chat_room_members
       WHERE user_id = $1
         AND room_id IN (SELECT id FROM chat_rooms WHERE group_id = $2)`,
      [userId, groupId]
    );

    const updatedGroupResult = await client.query(
      `UPDATE travel_groups
       SET current_members = GREATEST(0, current_members - 1),
           status = CASE WHEN UPPER(status) = 'FULL' THEN 'RECRUITING' ELSE status END,
           updated_at = NOW()
       WHERE id = $1
       RETURNING current_members, status`,
      [groupId]
    );

    await client.query('COMMIT');

    res.json({
      message: '그룹에서 탈퇴했습니다.',
      groupId,
      currentMembers: Number(updatedGroupResult.rows[0]?.current_members ?? 0),
      status: updatedGroupResult.rows[0]?.status ?? 'RECRUITING',
    });
  } catch (error) {
    if (client) {
      await client.query('ROLLBACK').catch(() => undefined);
    }
    console.error('[groups] Failed to leave group:', error);
    res.status(500).json({ error: '그룹 탈퇴 중 서버 오류가 발생했습니다.' });
  } finally {
    client?.release();
  }
};

/**
 * GET /api/groups/:groupId/members
 * Returns GroupMember[]
 */
export const getGroupMembers = async (req: AuthRequest, res: Response) => {
  if (!ensureDbReady(res)) return;

  const groupId = parsePositiveInt(req.params.groupId);
  if (!groupId) {
    return res.status(400).json({ error: '유효하지 않은 그룹 ID입니다.' });
  }

  try {
    const groupCheck = await query('SELECT id, is_public FROM travel_groups WHERE id = $1', [
      groupId,
    ]);
    if (groupCheck.rows.length === 0) {
      return res.status(404).json({ error: '그룹을 찾을 수 없습니다.' });
    }

    const membersMap = await fetchMembersByGroupIds([groupId]);
    const members = membersMap.get(groupId) ?? [];

    if (!groupCheck.rows[0].is_public) {
      const currentUserId = req.user?.id;
      const isMember =
        currentUserId !== undefined &&
        members.some((m) => Number(m.user_id) === Number(currentUserId));
      if (!isMember) {
        return res.status(403).json({ error: '비공개 그룹 멤버는 조회할 수 없습니다.' });
      }
    }

    res.json(members.map(formatGroupMemberForList));
  } catch (error) {
    console.error('[groups] Failed to fetch group members:', error);
    res.status(500).json({ error: '그룹 멤버 목록을 불러오는 중 서버 오류가 발생했습니다.' });
  }
};

/**
 * GET /api/groups/:groupId/messages
 * Paginated group chat messages ({ content, totalElements, totalPages })
 */
export const getGroupMessages = async (req: AuthRequest, res: Response) => {
  if (!ensureDbReady(res)) return;

  const userId = req.user?.id;
  if (!userId) {
    return res.status(401).json({ error: '인증이 필요합니다.' });
  }

  const groupId = parsePositiveInt(req.params.groupId);
  if (!groupId) {
    return res.status(400).json({ error: '유효하지 않은 그룹 ID입니다.' });
  }

  try {
    const groupResult = await query('SELECT id FROM travel_groups WHERE id = $1', [groupId]);
    if (groupResult.rows.length === 0) {
      return res.status(404).json({ error: '그룹을 찾을 수 없습니다.' });
    }

    const memberResult = await query(
      `SELECT last_read_at FROM travel_group_members
       WHERE group_id = $1 AND user_id = $2 AND status = 'ACTIVE'`,
      [groupId, userId]
    );
    if (memberResult.rows.length === 0) {
      return res.status(403).json({ error: '그룹 멤버만 채팅 메시지를 조회할 수 있습니다.' });
    }

    const lastReadAt = memberResult.rows[0].last_read_at as Date | string | null;
    const { page, size, offset } = parsePagination(req.query as Record<string, unknown>, 50, 100);

    const [countResult, messagesResult] = await Promise.all([
      query(
        'SELECT COUNT(*)::int AS total FROM chat_messages WHERE group_id = $1 AND is_deleted = false',
        [groupId]
      ),
      query(
        `SELECT cm.id, cm.room_id, cm.group_id, cm.sender_id, cm.content, cm.message_type,
                cm.image_url, cm.latitude, cm.longitude, cm.location_name, cm.created_at,
                u.nickname AS sender_nickname,
                u.profile_image_url AS sender_profile_image_url
         FROM chat_messages cm
         JOIN users u ON cm.sender_id = u.id
         WHERE cm.group_id = $1 AND cm.is_deleted = false
         ORDER BY cm.created_at DESC
         LIMIT $2 OFFSET $3`,
        [groupId, size, offset]
      ),
    ]);

    const totalElements = Number(countResult.rows[0]?.total ?? 0);
    const totalPages = totalElements === 0 ? 0 : Math.ceil(totalElements / size);
    const content = (messagesResult.rows as MessageRow[]).map((row) =>
      formatChatMessage(row, userId, lastReadAt)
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
    console.error('[groups] Failed to fetch group messages:', error);
    res.status(500).json({ error: '채팅 메시지를 불러오는 중 서버 오류가 발생했습니다.' });
  }
};

/**
 * POST /api/groups/:groupId/messages
 * Send a group chat message (TEXT / IMAGE / LOCATION)
 */
export const sendGroupMessage = async (req: AuthRequest, res: Response) => {
  if (!ensureDbReady(res)) return;

  const userId = req.user?.id;
  if (!userId) {
    return res.status(401).json({ error: '인증이 필요합니다.' });
  }

  const groupId = parsePositiveInt(req.params.groupId);
  if (!groupId) {
    return res.status(400).json({ error: '유효하지 않은 그룹 ID입니다.' });
  }

  const body = (req.body ?? {}) as Record<string, unknown>;
  const rawType = String(body.messageType ?? 'TEXT').toUpperCase();
  if (!['TEXT', 'IMAGE', 'LOCATION'].includes(rawType)) {
    return res.status(400).json({ error: '지원하지 않는 메시지 유형입니다. (TEXT, IMAGE, LOCATION)' });
  }

  const imageUrl =
    typeof body.imageUrl === 'string' && body.imageUrl.trim() ? body.imageUrl.trim() : null;
  const locationName =
    typeof body.locationName === 'string' && body.locationName.trim()
      ? body.locationName.trim().slice(0, 255)
      : null;
  const latitude =
    body.latitude !== undefined && body.latitude !== null && Number.isFinite(Number(body.latitude))
      ? Number(body.latitude)
      : null;
  const longitude =
    body.longitude !== undefined &&
    body.longitude !== null &&
    Number.isFinite(Number(body.longitude))
      ? Number(body.longitude)
      : null;

  let content = typeof body.content === 'string' ? body.content.trim() : '';
  if (rawType === 'TEXT' && !content) {
    return res.status(400).json({ error: '메시지 내용을 입력해주세요.' });
  }
  if (rawType === 'IMAGE') {
    if (!imageUrl) {
      return res.status(400).json({ error: '이미지 URL이 필요합니다.' });
    }
    if (!content) content = '이미지를 보냈습니다.';
  }
  if (rawType === 'LOCATION') {
    if (latitude === null || longitude === null) {
      return res.status(400).json({ error: '위치 좌표(latitude, longitude)가 필요합니다.' });
    }
    if (!content) content = locationName || '위치를 공유했습니다.';
  }

  let client;
  try {
    client = await pool.connect();
    await client.query('BEGIN');

    const groupResult = await client.query(
      'SELECT id, name, creator_id FROM travel_groups WHERE id = $1',
      [groupId]
    );
    if (groupResult.rows.length === 0) {
      await client.query('ROLLBACK');
      return res.status(404).json({ error: '그룹을 찾을 수 없습니다.' });
    }

    const memberResult = await client.query(
      `SELECT id FROM travel_group_members
       WHERE group_id = $1 AND user_id = $2 AND status = 'ACTIVE'`,
      [groupId, userId]
    );
    if (memberResult.rows.length === 0) {
      await client.query('ROLLBACK');
      return res.status(403).json({ error: '그룹 멤버만 메시지를 보낼 수 있습니다.' });
    }

    const group = groupResult.rows[0] as { id: string | number; name: string; creator_id: string | number };
    const roomResult = await client.query(
      `INSERT INTO chat_rooms (name, room_type, group_id, created_by, created_at, updated_at)
       VALUES ($1, 'GROUP', $2, $3, NOW(), NOW())
       ON CONFLICT (group_id) DO UPDATE SET updated_at = NOW()
       RETURNING id`,
      [group.name.slice(0, 160), groupId, Number(group.creator_id)]
    );
    const roomId = Number(roomResult.rows[0].id);

    const insertedResult = await client.query(
      `INSERT INTO chat_messages (
         room_id, group_id, sender_id, content, message_type,
         image_url, latitude, longitude, location_name, is_deleted, created_at
       )
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, false, NOW())
       RETURNING *`,
      [roomId, groupId, userId, content, rawType, imageUrl, latitude, longitude, locationName]
    );

    await client.query(
      `UPDATE travel_group_members SET last_read_at = NOW()
       WHERE group_id = $1 AND user_id = $2`,
      [groupId, userId]
    );

    await client.query('UPDATE travel_groups SET updated_at = NOW() WHERE id = $1', [groupId]);

    const senderResult = await client.query(
      'SELECT nickname, profile_image_url FROM users WHERE id = $1',
      [userId]
    );

    await client.query('COMMIT');

    const inserted = insertedResult.rows[0] as MessageRow;
    const sender = senderResult.rows[0] as
      | { nickname: string; profile_image_url: string | null }
      | undefined;

    const message = formatChatMessage(
      {
        ...inserted,
        sender_nickname: sender?.nickname ?? '여행자',
        sender_profile_image_url: sender?.profile_image_url ?? null,
      },
      userId,
      new Date()
    );

    res.status(201).json(message);
  } catch (error) {
    if (client) {
      await client.query('ROLLBACK').catch(() => undefined);
    }
    console.error('[groups] Failed to send group message:', error);
    res.status(500).json({ error: '메시지 전송 중 서버 오류가 발생했습니다.' });
  } finally {
    client?.release();
  }
};

/**
 * POST /api/groups/:groupId/messages/read
 * Update last_read_at = NOW() for the current user in the group
 */
export const markGroupMessagesRead = async (req: AuthRequest, res: Response) => {
  if (!ensureDbReady(res)) return;

  const userId = req.user?.id;
  if (!userId) {
    return res.status(401).json({ error: '인증이 필요합니다.' });
  }

  const groupId = parsePositiveInt(req.params.groupId);
  if (!groupId) {
    return res.status(400).json({ error: '유효하지 않은 그룹 ID입니다.' });
  }

  try {
    const updateResult = await query(
      `UPDATE travel_group_members
       SET last_read_at = NOW()
       WHERE group_id = $1 AND user_id = $2 AND status = 'ACTIVE'
       RETURNING last_read_at`,
      [groupId, userId]
    );

    if (updateResult.rows.length === 0) {
      const groupCheck = await query('SELECT id FROM travel_groups WHERE id = $1', [groupId]);
      if (groupCheck.rows.length === 0) {
        return res.status(404).json({ error: '그룹을 찾을 수 없습니다.' });
      }
      return res.status(403).json({ error: '그룹 멤버가 아닙니다.' });
    }

    await query(
      `UPDATE chat_room_members
       SET last_read_at = NOW()
       WHERE user_id = $1
         AND room_id IN (SELECT id FROM chat_rooms WHERE group_id = $2)`,
      [userId, groupId]
    ).catch(() => undefined);

    res.json({
      message: '읽음 처리되었습니다.',
      readAt: toIsoString(updateResult.rows[0].last_read_at),
    });
  } catch (error) {
    console.error('[groups] Failed to mark messages read:', error);
    res.status(500).json({ error: '읽음 처리 중 서버 오류가 발생했습니다.' });
  }
};
