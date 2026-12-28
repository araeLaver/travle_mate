import { Response } from 'express';
import { query } from '../config/db';
import { AuthRequest } from '../middleware/auth';
import { isValidPushToken, registerPushToken, unregisterPushToken } from '../services/pushService';
import { getNotificationPreferences, updateNotificationPreferences } from '../services/settingsService';
import {
  getAuthUserId,
  parsePagination,
  parsePositiveInt,
  sendError,
  toIso,
  toPage,
} from '../utils/requestHelpers';

interface NotificationRow {
  id: string | number;
  type: string;
  title: string;
  message: string | null;
  data: Record<string, unknown> | null;
  is_read: boolean;
  read_at: string | Date | null;
  created_at: string | Date;
}

const NOTIFICATION_COLUMNS = 'id, type, title, message, data, is_read, read_at, created_at';
const MAX_BULK_IDS = 500;

/**
 * Serves both web (`message`, `actionUrl`, `relatedId`, `relatedType`) and
 * mobile (`body`, `data`) notification shapes.
 */
const formatNotification = (row: NotificationRow) => {
  const data = row.data && typeof row.data === 'object' ? row.data : {};
  const relatedIdRaw = data.relatedId ?? data.groupId ?? data.matchRequestId ?? data.postId;
  const relatedId = relatedIdRaw !== undefined && relatedIdRaw !== null ? Number(relatedIdRaw) : undefined;
  return {
    id: Number(row.id),
    type: row.type,
    title: row.title,
    message: row.message ?? '',
    body: row.message ?? '',
    data,
    actionUrl: typeof data.actionUrl === 'string' ? data.actionUrl : undefined,
    relatedId: Number.isFinite(relatedId) ? relatedId : undefined,
    relatedType: typeof data.relatedType === 'string' ? data.relatedType : undefined,
    isRead: Boolean(row.is_read),
    createdAt: toIso(row.created_at),
    readAt: toIso(row.read_at),
  };
};

const requireUser = (req: AuthRequest, res: Response): number | null => {
  const userId = getAuthUserId(req);
  if (userId === null) sendError(res, 401, 'Authentication required');
  return userId;
};

/** Accepts `[1,2]`, `{ ids: [...] }` or `{ notificationIds: [...] }`. */
const extractIds = (body: unknown): number[] | null => {
  const raw = Array.isArray(body)
    ? body
    : body && typeof body === 'object'
      ? ((body as any).notificationIds ?? (body as any).ids)
      : undefined;
  if (!Array.isArray(raw)) return null;
  const ids = Array.from(new Set(raw.map(parsePositiveInt).filter((id): id is number => id !== null)));
  return ids.slice(0, MAX_BULK_IDS);
};

// GET /api/notifications?page=&size=
export const listNotifications = async (req: AuthRequest, res: Response) => {
  const userId = requireUser(req, res);
  if (userId === null) return;
  const { page, size, offset } = parsePagination(req.query as Record<string, unknown>, 20);
  try {
    const [countResult, rowsResult] = await Promise.all([
      query('SELECT COUNT(*)::int AS count FROM notifications WHERE user_id = $1', [userId]),
      query(
        `SELECT ${NOTIFICATION_COLUMNS} FROM notifications
         WHERE user_id = $1 ORDER BY created_at DESC, id DESC LIMIT $2 OFFSET $3`,
        [userId, size, offset]
      ),
    ]);
    const content = (rowsResult.rows as NotificationRow[]).map(formatNotification);
    return res.json(toPage(content, Number(countResult.rows[0]?.count ?? 0), page, size));
  } catch (error) {
    console.error('List notifications error:', error);
    return sendError(res, 500, 'Server error fetching notifications');
  }
};

// GET /api/notifications/unread
export const listUnreadNotifications = async (req: AuthRequest, res: Response) => {
  const userId = requireUser(req, res);
  if (userId === null) return;
  try {
    const result = await query(
      `SELECT ${NOTIFICATION_COLUMNS} FROM notifications
       WHERE user_id = $1 AND is_read = false ORDER BY created_at DESC, id DESC LIMIT 100`,
      [userId]
    );
    return res.json((result.rows as NotificationRow[]).map(formatNotification));
  } catch (error) {
    console.error('List unread notifications error:', error);
    return sendError(res, 500, 'Server error fetching unread notifications');
  }
};

// GET /api/notifications/unread/count (web), /api/notifications/unread-count (mobile)
export const getUnreadCount = async (req: AuthRequest, res: Response) => {
  const userId = requireUser(req, res);
  if (userId === null) return;
  try {
    const result = await query(
      'SELECT COUNT(*)::int AS count FROM notifications WHERE user_id = $1 AND is_read = false',
      [userId]
    );
    return res.json({ count: Number(result.rows[0]?.count ?? 0) });
  } catch (error) {
    console.error('Unread notification count error:', error);
    return sendError(res, 500, 'Server error counting notifications');
  }
};

// POST /api/notifications/read  body: number[]
export const markManyAsRead = async (req: AuthRequest, res: Response) => {
  const userId = requireUser(req, res);
  if (userId === null) return;
  const ids = extractIds(req.body);
  if (ids === null) return sendError(res, 400, 'Body must be an array of notification ids');
  if (ids.length === 0) return res.json({ updated: 0 });
  try {
    const result = await query(
      `UPDATE notifications SET is_read = true, read_at = COALESCE(read_at, NOW())
       WHERE user_id = $1 AND id = ANY($2::bigint[]) AND is_read = false`,
      [userId, ids]
    );
    return res.json({ updated: result.rowCount ?? 0 });
  } catch (error) {
    console.error('Mark notifications read error:', error);
    return sendError(res, 500, 'Server error marking notifications as read');
  }
};

// POST /api/notifications/read/all (web), PATCH /api/notifications/read-all (mobile)
export const markAllAsRead = async (req: AuthRequest, res: Response) => {
  const userId = requireUser(req, res);
  if (userId === null) return;
  try {
    const result = await query(
      `UPDATE notifications SET is_read = true, read_at = COALESCE(read_at, NOW())
       WHERE user_id = $1 AND is_read = false`,
      [userId]
    );
    return res.json({ updated: result.rowCount ?? 0 });
  } catch (error) {
    console.error('Mark all notifications read error:', error);
    return sendError(res, 500, 'Server error marking notifications as read');
  }
};

// PATCH|POST /api/notifications/:id/read
export const markAsRead = async (req: AuthRequest, res: Response) => {
  const userId = requireUser(req, res);
  if (userId === null) return;
  const id = parsePositiveInt(req.params.id);
  if (id === null) return sendError(res, 400, 'Valid notification id is required');
  try {
    const result = await query(
      `UPDATE notifications SET is_read = true, read_at = COALESCE(read_at, NOW())
       WHERE id = $1 AND user_id = $2
       RETURNING ${NOTIFICATION_COLUMNS}`,
      [id, userId]
    );
    if (result.rows.length === 0) return sendError(res, 404, 'Notification not found');
    return res.json(formatNotification(result.rows[0] as NotificationRow));
  } catch (error) {
    console.error('Mark notification read error:', error);
    return sendError(res, 500, 'Server error marking notification as read');
  }
};

// DELETE /api/notifications/:id
export const deleteNotification = async (req: AuthRequest, res: Response) => {
  const userId = requireUser(req, res);
  if (userId === null) return;
  const id = parsePositiveInt(req.params.id);
  if (id === null) return sendError(res, 400, 'Valid notification id is required');
  try {
    const result = await query('DELETE FROM notifications WHERE id = $1 AND user_id = $2', [id, userId]);
    if ((result.rowCount ?? 0) === 0) return sendError(res, 404, 'Notification not found');
    return res.json({ id, deleted: true });
  } catch (error) {
    console.error('Delete notification error:', error);
    return sendError(res, 500, 'Server error deleting notification');
  }
};

// GET /api/notifications/preferences (mobile shape)
export const getMobilePreferences = async (req: AuthRequest, res: Response) => {
  const userId = requireUser(req, res);
  if (userId === null) return;
  try {
    return res.json(await getNotificationPreferences(userId, 'mobile'));
  } catch (error) {
    console.error('Get notification preferences error:', error);
    return sendError(res, 500, 'Server error fetching notification preferences');
  }
};

// PUT /api/notifications/preferences (mobile shape)
export const updateMobilePreferences = async (req: AuthRequest, res: Response) => {
  const userId = requireUser(req, res);
  if (userId === null) return;
  try {
    return res.json(await updateNotificationPreferences(userId, 'mobile', req.body));
  } catch (error) {
    console.error('Update notification preferences error:', error);
    return sendError(res, 500, 'Server error updating notification preferences');
  }
};

// POST /api/notifications/register-device (mobile, Expo token)  body: { token, platform, deviceType }
// POST /api/system/notifications/fcm-token (legacy)              body: { token }
export const registerDevice = async (req: AuthRequest, res: Response) => {
  const userId = requireUser(req, res);
  if (userId === null) return;
  const body = (req.body ?? {}) as Record<string, unknown>;
  if (!isValidPushToken(body.token)) return sendError(res, 400, 'Valid push token is required');
  try {
    return res.json(await registerPushToken(userId, { ...body, token: body.token }));
  } catch (error) {
    console.error('Register device error:', error);
    return sendError(res, 500, 'Server error registering device');
  }
};

// DELETE /api/notifications/unregister-device (mobile)  body: { token }
export const unregisterDevice = async (req: AuthRequest, res: Response) => {
  const userId = requireUser(req, res);
  if (userId === null) return;
  const token = (req.body ?? {}).token;
  if (!isValidPushToken(token)) return sendError(res, 400, 'Valid push token is required');
  try {
    const deactivated = await unregisterPushToken(userId, token);
    return res.json({ success: true, deactivated });
  } catch (error) {
    console.error('Unregister device error:', error);
    return sendError(res, 500, 'Server error unregistering device');
  }
};

// ---- Legacy handlers still mounted under /api/system (systemRoutes.ts) ----

/** GET /api/system/notifications — legacy: plain array of the latest 50. */
export const getNotifications = async (req: AuthRequest, res: Response) => {
  const userId = requireUser(req, res);
  if (userId === null) return;
  try {
    const result = await query(
      `SELECT ${NOTIFICATION_COLUMNS} FROM notifications WHERE user_id = $1 ORDER BY created_at DESC LIMIT 50`,
      [userId]
    );
    return res.json((result.rows as NotificationRow[]).map(formatNotification));
  } catch (error) {
    console.error('Fetch notifications error:', error);
    return sendError(res, 500, 'Server error fetching notifications');
  }
};

/** Legacy name: previously wrote to a non-existent users.fcm_token column; now stores in push_tokens. */
export const registerFcmToken = registerDevice;
