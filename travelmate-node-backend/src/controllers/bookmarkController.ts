import { Response } from 'express';
import { query } from '../config/db';
import { AuthRequest } from '../middleware/auth';
import {
  HttpError,
  ensureDbReady,
  getParamString,
  getQueryString,
  handleControllerError,
  optionalTrimmedString,
  parsePagination,
  parsePositiveInt,
  sendError,
  toIsoString,
} from '../utils/engagementHelpers';

const TARGET_TYPES = ['POST', 'LOCATION', 'NFT', 'USER', 'GROUP'] as const;
type TargetType = (typeof TARGET_TYPES)[number];

const TARGET_TYPE_LABELS: Record<TargetType, string> = {
  POST: '게시글',
  LOCATION: '장소',
  NFT: 'NFT',
  USER: '사용자',
  GROUP: '그룹',
};

const MAX_FOLDER_LENGTH = 50;
const MAX_NOTE_LENGTH = 500;
const MAX_BATCH_IDS = 200;

/** Per-type lookup used to validate targets and to build TargetInfo. */
const TARGET_QUERIES: Record<TargetType, string> = {
  POST: `SELECT p.id, p.title, LEFT(p.content, 200) AS description, NULL::text AS image_url,
                u.nickname AS author_name, p.author_id
         FROM posts p JOIN users u ON u.id = p.author_id
         WHERE p.id = ANY($1::bigint[])`,
  LOCATION: `SELECT cl.id, cl.name AS title, cl.description, cl.image_url,
                    NULL::text AS author_name, NULL::bigint AS author_id
             FROM collectible_locations cl
             WHERE cl.id = ANY($1::bigint[])`,
  NFT: `SELECT c.id, cl.name AS title, cl.description, cl.image_url,
               u.nickname AS author_name, c.user_id AS author_id
        FROM user_nft_collections c
        JOIN collectible_locations cl ON cl.id = c.location_id
        JOIN users u ON u.id = c.user_id
        WHERE c.id = ANY($1::bigint[])`,
  USER: `SELECT u.id, u.nickname AS title, u.bio AS description, u.profile_image_url AS image_url,
                u.nickname AS author_name, u.id AS author_id
         FROM users u
         WHERE u.id = ANY($1::bigint[])`,
  GROUP: `SELECT g.id, g.name AS title, g.description, g.cover_image AS image_url,
                 u.nickname AS author_name, g.creator_id AS author_id
          FROM travel_groups g JOIN users u ON u.id = g.creator_id
          WHERE g.id = ANY($1::bigint[])`,
};

interface TargetInfo {
  id: number;
  type: string;
  title: string;
  description?: string;
  imageUrl?: string;
  authorName?: string;
  authorId?: number;
}

const resolveTargets = async (type: TargetType, ids: number[]): Promise<Map<number, TargetInfo>> => {
  const map = new Map<number, TargetInfo>();
  if (ids.length === 0) return map;
  const result = await query(TARGET_QUERIES[type], [ids]);
  for (const row of result.rows) {
    const id = Number(row.id);
    map.set(id, {
      id,
      type,
      title: row.title ?? '',
      description: row.description ?? undefined,
      imageUrl: row.image_url ?? undefined,
      authorName: row.author_name ?? undefined,
      authorId: row.author_id != null ? Number(row.author_id) : undefined,
    });
  }
  return map;
};

interface BookmarkRow {
  id: string | number;
  target_type: TargetType;
  target_id: string | number;
  folder_name: string | null;
  note: string | null;
  created_at: Date | string;
}

const formatBookmark = (row: BookmarkRow, target?: TargetInfo) => ({
  id: Number(row.id),
  targetType: row.target_type,
  targetTypeDisplayName: TARGET_TYPE_LABELS[row.target_type] ?? row.target_type,
  targetId: Number(row.target_id),
  target,
  folderName: row.folder_name ?? undefined,
  note: row.note ?? undefined,
  createdAt: toIsoString(row.created_at),
});

const formatWithTargets = async (rows: BookmarkRow[]) => {
  const idsByType = new Map<TargetType, number[]>();
  for (const row of rows) {
    const list = idsByType.get(row.target_type) ?? [];
    list.push(Number(row.target_id));
    idsByType.set(row.target_type, list);
  }
  const targets = new Map<string, TargetInfo>();
  for (const [type, ids] of idsByType) {
    if (!TARGET_QUERIES[type]) continue;
    const resolved = await resolveTargets(type, ids);
    for (const [id, info] of resolved) targets.set(`${type}:${id}`, info);
  }
  return rows.map((row) => formatBookmark(row, targets.get(`${row.target_type}:${Number(row.target_id)}`)));
};

const parseTargetType = (val: unknown): TargetType => {
  const raw = typeof val === 'string' ? val.trim().toUpperCase() : '';
  if (!(TARGET_TYPES as readonly string[]).includes(raw)) {
    throw new HttpError(400, `targetType은 ${TARGET_TYPES.join(', ')} 중 하나여야 합니다.`);
  }
  return raw as TargetType;
};

const parseTargetId = (val: unknown): number => {
  const id = parsePositiveInt(val);
  if (!id) throw new HttpError(400, 'targetId가 올바르지 않습니다.');
  return id;
};

const requireUserId = (req: AuthRequest): number => {
  const userId = Number(req.user?.id);
  if (!Number.isSafeInteger(userId) || userId <= 0) throw new HttpError(401, '인증이 필요합니다.');
  return userId;
};

const ensureTargetExists = async (type: TargetType, id: number) => {
  const found = await resolveTargets(type, [id]);
  if (!found.has(id)) throw new HttpError(404, '북마크 대상을 찾을 수 없습니다.');
};

const listBookmarks = async (
  req: AuthRequest,
  res: Response,
  filter: { column: 'target_type' | 'folder_name'; value: string } | null
) => {
  if (!ensureDbReady(res)) return;
  try {
    const userId = requireUserId(req);
    const { page, size, offset } = parsePagination(req.query as Record<string, unknown>, 20, 100);
    const params: unknown[] = [userId];
    let where = 'user_id = $1';
    if (filter) {
      params.push(filter.value);
      where += ` AND ${filter.column} = $${params.length}`;
    }
    const countResult = await query(`SELECT COUNT(*)::int AS total FROM bookmarks WHERE ${where}`, params);
    const result = await query(
      `SELECT id, target_type, target_id, folder_name, note, created_at
       FROM bookmarks WHERE ${where}
       ORDER BY created_at DESC, id DESC
       LIMIT $${params.length + 1} OFFSET $${params.length + 2}`,
      [...params, size, offset]
    );
    const totalCount = Number(countResult.rows[0]?.total ?? 0);
    res.json({
      bookmarks: await formatWithTargets(result.rows as BookmarkRow[]),
      totalCount,
      hasMore: offset + result.rows.length < totalCount,
      page,
      size,
    });
  } catch (err) {
    handleControllerError(res, 'bookmarks', err, '북마크 목록을 불러오는 중 서버 오류가 발생했습니다.');
  }
};

/** GET /api/bookmarks?page&size */
export const getMyBookmarks = (req: AuthRequest, res: Response) => listBookmarks(req, res, null);

/** GET /api/bookmarks/type/:targetType?page&size */
export const getBookmarksByType = async (req: AuthRequest, res: Response) => {
  let type: TargetType;
  try {
    type = parseTargetType(getParamString(req.params.targetType));
  } catch (err) {
    return handleControllerError(res, 'bookmarks', err, '잘못된 요청입니다.');
  }
  return listBookmarks(req, res, { column: 'target_type', value: type });
};

/** GET /api/bookmarks/folder/:folderName?page&size */
export const getBookmarksByFolder = (req: AuthRequest, res: Response) => {
  const folderName = getParamString(req.params.folderName).trim();
  if (!folderName || folderName.length > MAX_FOLDER_LENGTH) {
    return sendError(res, 400, '폴더 이름이 올바르지 않습니다.');
  }
  return listBookmarks(req, res, { column: 'folder_name', value: folderName });
};

/** POST /api/bookmarks { targetType, targetId, folderName?, note? } */
export const createBookmark = async (req: AuthRequest, res: Response) => {
  if (!ensureDbReady(res)) return;
  try {
    const userId = requireUserId(req);
    const body = (req.body ?? {}) as Record<string, unknown>;
    const targetType = parseTargetType(body.targetType);
    const targetId = parseTargetId(body.targetId);
    const folderName = optionalTrimmedString(body.folderName, '폴더 이름', MAX_FOLDER_LENGTH) ?? null;
    const note = optionalTrimmedString(body.note, '메모', MAX_NOTE_LENGTH) ?? null;

    await ensureTargetExists(targetType, targetId);
    const result = await query(
      `INSERT INTO bookmarks (user_id, target_type, target_id, folder_name, note)
       VALUES ($1, $2, $3, $4, $5)
       ON CONFLICT (user_id, target_type, target_id) DO NOTHING
       RETURNING id, target_type, target_id, folder_name, note, created_at`,
      [userId, targetType, targetId, folderName, note]
    );
    if (!result.rowCount) return sendError(res, 409, '이미 북마크한 항목입니다.');
    const [bookmark] = await formatWithTargets(result.rows as BookmarkRow[]);
    res.status(201).json(bookmark);
  } catch (err) {
    handleControllerError(res, 'bookmarks', err, '북마크 생성 중 서버 오류가 발생했습니다.');
  }
};

/** POST /api/bookmarks/toggle?targetType&targetId */
export const toggleBookmark = async (req: AuthRequest, res: Response) => {
  if (!ensureDbReady(res)) return;
  try {
    const userId = requireUserId(req);
    const body = (req.body ?? {}) as Record<string, unknown>;
    const targetType = parseTargetType(getQueryString(req.query.targetType) ?? body.targetType);
    const targetId = parseTargetId(getQueryString(req.query.targetId) ?? body.targetId);

    const deleted = await query(
      'DELETE FROM bookmarks WHERE user_id = $1 AND target_type = $2 AND target_id = $3 RETURNING id',
      [userId, targetType, targetId]
    );
    if (deleted.rowCount) {
      return res.json({ targetType, targetId, isBookmarked: false });
    }

    await ensureTargetExists(targetType, targetId);
    const inserted = await query(
      `INSERT INTO bookmarks (user_id, target_type, target_id)
       VALUES ($1, $2, $3)
       ON CONFLICT (user_id, target_type, target_id) DO UPDATE SET updated_at = NOW()
       RETURNING folder_name`,
      [userId, targetType, targetId]
    );
    res.json({
      targetType,
      targetId,
      isBookmarked: true,
      folderName: inserted.rows[0]?.folder_name ?? undefined,
    });
  } catch (err) {
    handleControllerError(res, 'bookmarks', err, '북마크 처리 중 서버 오류가 발생했습니다.');
  }
};

/** PUT /api/bookmarks/:bookmarkId { folderName?, note? } */
export const updateBookmark = async (req: AuthRequest, res: Response) => {
  if (!ensureDbReady(res)) return;
  try {
    const userId = requireUserId(req);
    const bookmarkId = parsePositiveInt(req.params.bookmarkId);
    if (!bookmarkId) return sendError(res, 400, '유효하지 않은 북마크 ID입니다.');
    const body = (req.body ?? {}) as Record<string, unknown>;
    const folderName = optionalTrimmedString(body.folderName, '폴더 이름', MAX_FOLDER_LENGTH);
    const note = optionalTrimmedString(body.note, '메모', MAX_NOTE_LENGTH);

    const sets: string[] = [];
    const params: unknown[] = [bookmarkId, userId];
    if (folderName !== undefined) {
      params.push(folderName);
      sets.push(`folder_name = $${params.length}`);
    }
    if (note !== undefined) {
      params.push(note);
      sets.push(`note = $${params.length}`);
    }
    sets.push('updated_at = NOW()');

    const result = await query(
      `UPDATE bookmarks SET ${sets.join(', ')}
       WHERE id = $1 AND user_id = $2
       RETURNING id, target_type, target_id, folder_name, note, created_at`,
      params
    );
    if (!result.rowCount) return sendError(res, 404, '북마크를 찾을 수 없습니다.');
    const [bookmark] = await formatWithTargets(result.rows as BookmarkRow[]);
    res.json(bookmark);
  } catch (err) {
    handleControllerError(res, 'bookmarks', err, '북마크 수정 중 서버 오류가 발생했습니다.');
  }
};

/** DELETE /api/bookmarks/:bookmarkId */
export const deleteBookmark = async (req: AuthRequest, res: Response) => {
  if (!ensureDbReady(res)) return;
  try {
    const userId = requireUserId(req);
    const bookmarkId = parsePositiveInt(req.params.bookmarkId);
    if (!bookmarkId) return sendError(res, 400, '유효하지 않은 북마크 ID입니다.');
    const result = await query('DELETE FROM bookmarks WHERE id = $1 AND user_id = $2', [
      bookmarkId,
      userId,
    ]);
    if (!result.rowCount) return sendError(res, 404, '북마크를 찾을 수 없습니다.');
    res.status(204).send();
  } catch (err) {
    handleControllerError(res, 'bookmarks', err, '북마크 삭제 중 서버 오류가 발생했습니다.');
  }
};

/** GET /api/bookmarks/status?targetType&targetId */
export const getBookmarkStatus = async (req: AuthRequest, res: Response) => {
  if (!ensureDbReady(res)) return;
  try {
    const userId = requireUserId(req);
    const targetType = parseTargetType(getQueryString(req.query.targetType));
    const targetId = parseTargetId(getQueryString(req.query.targetId));
    const result = await query(
      'SELECT id, folder_name FROM bookmarks WHERE user_id = $1 AND target_type = $2 AND target_id = $3',
      [userId, targetType, targetId]
    );
    const row = result.rows[0];
    res.json({
      targetType,
      targetId,
      isBookmarked: Boolean(row),
      bookmarkId: row ? Number(row.id) : undefined,
      folderName: row?.folder_name ?? undefined,
    });
  } catch (err) {
    handleControllerError(res, 'bookmarks', err, '북마크 상태를 불러오는 중 서버 오류가 발생했습니다.');
  }
};

/** POST /api/bookmarks/status/batch { targetType, targetIds[] } */
export const getBatchBookmarkStatus = async (req: AuthRequest, res: Response) => {
  if (!ensureDbReady(res)) return;
  try {
    const userId = requireUserId(req);
    const body = (req.body ?? {}) as Record<string, unknown>;
    const targetType = parseTargetType(body.targetType);
    if (!Array.isArray(body.targetIds)) return sendError(res, 400, 'targetIds 배열이 필요합니다.');
    if (body.targetIds.length > MAX_BATCH_IDS) {
      return sendError(res, 400, `targetIds는 최대 ${MAX_BATCH_IDS}개까지 조회할 수 있습니다.`);
    }
    const ids = Array.from(
      new Set(body.targetIds.map((v) => parsePositiveInt(v)).filter((v): v is number => v !== null))
    );
    const status: Record<number, boolean> = {};
    for (const id of ids) status[id] = false;
    if (ids.length > 0) {
      const result = await query(
        `SELECT target_id FROM bookmarks
         WHERE user_id = $1 AND target_type = $2 AND target_id = ANY($3::bigint[])`,
        [userId, targetType, ids]
      );
      for (const row of result.rows) status[Number(row.target_id)] = true;
    }
    res.json({ targetType, bookmarkStatus: status });
  } catch (err) {
    handleControllerError(res, 'bookmarks', err, '북마크 상태를 불러오는 중 서버 오류가 발생했습니다.');
  }
};

/** GET /api/bookmarks/stats */
export const getBookmarkStats = async (req: AuthRequest, res: Response) => {
  if (!ensureDbReady(res)) return;
  try {
    const userId = requireUserId(req);
    const byType = await query(
      'SELECT target_type, COUNT(*)::int AS count FROM bookmarks WHERE user_id = $1 GROUP BY target_type',
      [userId]
    );
    const folders = await query(
      `SELECT DISTINCT folder_name FROM bookmarks
       WHERE user_id = $1 AND folder_name IS NOT NULL
       ORDER BY folder_name ASC`,
      [userId]
    );
    const countByType: Record<string, number> = {};
    let totalBookmarks = 0;
    for (const row of byType.rows) {
      countByType[row.target_type] = Number(row.count);
      totalBookmarks += Number(row.count);
    }
    res.json({
      userId,
      totalBookmarks,
      countByType,
      folders: folders.rows.map((r) => r.folder_name as string),
    });
  } catch (err) {
    handleControllerError(res, 'bookmarks', err, '북마크 통계를 불러오는 중 서버 오류가 발생했습니다.');
  }
};

/** PUT /api/bookmarks/folders/rename { oldFolderName, newFolderName } → number of updated bookmarks */
export const renameFolder = async (req: AuthRequest, res: Response) => {
  if (!ensureDbReady(res)) return;
  try {
    const userId = requireUserId(req);
    const body = (req.body ?? {}) as Record<string, unknown>;
    const oldName = optionalTrimmedString(body.oldFolderName, '기존 폴더 이름', MAX_FOLDER_LENGTH);
    const newName = optionalTrimmedString(body.newFolderName, '새 폴더 이름', MAX_FOLDER_LENGTH);
    if (!oldName || !newName) return sendError(res, 400, '기존/새 폴더 이름이 모두 필요합니다.');
    const result = await query(
      `UPDATE bookmarks SET folder_name = $3, updated_at = NOW()
       WHERE user_id = $1 AND folder_name = $2`,
      [userId, oldName, newName]
    );
    res.json(result.rowCount ?? 0);
  } catch (err) {
    handleControllerError(res, 'bookmarks', err, '폴더 이름 변경 중 서버 오류가 발생했습니다.');
  }
};
