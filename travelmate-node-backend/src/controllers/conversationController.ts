/**
 * 1:1 DM API used by travelmate-web's conversationService
 * (POST/GET /api/conversations, GET/POST /api/messages, PUT /api/messages/:conversationId/read).
 *
 * A "conversation" is a DIRECT chat room with exactly two members, stored in the same
 * chat_rooms / chat_room_members / chat_messages tables as /api/chat, so a DM is visible
 * from both APIs. Only the response shapes differ (mirrors the legacy Spring ConversationDto).
 */
import { Response } from 'express';
import pool, { query } from '../config/db';
import { AuthRequest } from '../middleware/auth';
import { sendPushToUser } from '../services/pushService';
import {
  getAuthUserId,
  parsePagination,
  parsePositiveInt,
  sendError,
  toIso,
} from '../utils/requestHelpers';

const MAX_MESSAGE_LENGTH = 2000;

const DIRECT_ROOM_FILTER = `cr.room_type IN ('DIRECT', 'PRIVATE')
  AND (SELECT COUNT(*) FROM chat_room_members m WHERE m.room_id = cr.id) = 2`;

interface MemberRow {
  user_id: string | number;
  last_read_at: string | Date;
  nickname: string;
  profile_image_url: string | null;
}

const toParticipant = (row: { user_id: string | number; nickname: string; profile_image_url: string | null }) => ({
  id: Number(row.user_id),
  nickname: row.nickname,
  profileImageUrl: row.profile_image_url ?? undefined,
});

const isReadBy = (readerLastReadAt: string | Date | null | undefined, createdAt: string | Date): boolean => {
  if (!readerLastReadAt) return false;
  return new Date(readerLastReadAt).getTime() >= new Date(createdAt).getTime();
};

const requireUser = (req: AuthRequest, res: Response): number | null => {
  const userId = getAuthUserId(req);
  if (userId === null) sendError(res, 401, 'Authentication required');
  return userId;
};

/** Loads both members of a DM the caller belongs to; null if not found / not a participant. */
const loadConversationMembers = async (conversationId: number, userId: number) => {
  const result = await query(
    `SELECT crm.user_id, crm.last_read_at, u.nickname, u.profile_image_url, cr.created_at AS room_created_at
     FROM chat_rooms cr
     JOIN chat_room_members crm ON crm.room_id = cr.id
     JOIN users u ON u.id = crm.user_id
     WHERE cr.id = $1 AND ${DIRECT_ROOM_FILTER}
     ORDER BY crm.user_id ASC`,
    [conversationId]
  );
  const members = result.rows as (MemberRow & { room_created_at: string | Date })[];
  if (members.length !== 2) return { status: 404 as const };
  const me = members.find((m) => Number(m.user_id) === userId);
  if (!me) return { status: 403 as const };
  const other = members.find((m) => Number(m.user_id) !== userId)!;
  return { status: 200 as const, members, me, other, createdAt: members[0].room_created_at };
};

const buildConversationResponse = async (conversationId: number, userId: number) => {
  const loaded = await loadConversationMembers(conversationId, userId);
  if (loaded.status !== 200) return null;
  const last = await query(
    'SELECT MAX(created_at) AS last_at FROM chat_messages WHERE room_id = $1 AND is_deleted = false',
    [conversationId]
  );
  return {
    id: conversationId,
    participant1: toParticipant(loaded.members[0]),
    participant2: toParticipant(loaded.members[1]),
    createdAt: toIso(loaded.createdAt),
    lastMessageAt: toIso(last.rows[0]?.last_at),
  };
};

const findExistingDirectRoom = async (
  executor: { query: typeof query },
  userId: number,
  targetUserId: number
): Promise<number | null> => {
  const existing = await executor.query(
    `SELECT cr.id
     FROM chat_rooms cr
     JOIN chat_room_members m1 ON m1.room_id = cr.id AND m1.user_id = $1
     JOIN chat_room_members m2 ON m2.room_id = cr.id AND m2.user_id = $2
     WHERE ${DIRECT_ROOM_FILTER}
     ORDER BY cr.updated_at DESC
     LIMIT 1`,
    [userId, targetUserId]
  );
  return existing.rows.length > 0 ? Number(existing.rows[0].id) : null;
};

// POST /api/conversations  body: { targetUserId }
export const startConversation = async (req: AuthRequest, res: Response) => {
  const userId = requireUser(req, res);
  if (userId === null) return;
  const targetUserId = parsePositiveInt((req.body ?? {}).targetUserId);
  if (targetUserId === null) return sendError(res, 400, 'Valid targetUserId is required');
  if (targetUserId === userId) return sendError(res, 400, 'Cannot start a conversation with yourself');

  try {
    const target = await query('SELECT id, nickname FROM users WHERE id = $1 AND is_active = true', [targetUserId]);
    if (target.rows.length === 0) return sendError(res, 404, 'Target user not found');

    // Existing DM (possibly created through /api/chat/rooms) is always returned as-is.
    const existingId = await findExistingDirectRoom({ query }, userId, targetUserId);
    if (existingId !== null) {
      return res.status(200).json(await buildConversationResponse(existingId, userId));
    }

    // New DMs are limited to matched pairs, as in the legacy Spring backend.
    const matched = await query(
      `SELECT 1 FROM match_requests
       WHERE status IN ('ACCEPTED', 'COMPLETED')
         AND ((requester_id = $1 AND receiver_id = $2) OR (requester_id = $2 AND receiver_id = $1))
       LIMIT 1`,
      [userId, targetUserId]
    );
    if (matched.rows.length === 0) {
      return sendError(res, 403, '매칭된 사용자와만 대화를 시작할 수 있습니다.', 'NOT_MATCHED_PAIR');
    }

    const client = await pool.connect();
    let conversationId: number;
    let created = false;
    try {
      await client.query('BEGIN');
      // Serialize concurrent creation for the same pair, then re-check.
      await client.query('SELECT pg_advisory_xact_lock(hashtext($1))', [
        `dm:${Math.min(userId, targetUserId)}:${Math.max(userId, targetUserId)}`,
      ]);
      const raced = await findExistingDirectRoom(client as unknown as { query: typeof query }, userId, targetUserId);
      if (raced !== null) {
        conversationId = raced;
      } else {
        const room = await client.query(
          `INSERT INTO chat_rooms (name, room_type, created_by, created_at, updated_at)
           VALUES ($1, 'DIRECT', $2, NOW(), NOW()) RETURNING id`,
          [String(target.rows[0].nickname ?? '1:1 채팅').slice(0, 160), userId]
        );
        conversationId = Number(room.rows[0].id);
        await client.query(
          `INSERT INTO chat_room_members (room_id, user_id, role, joined_at, last_read_at)
           VALUES ($1, $2, 'ADMIN', NOW(), NOW()), ($1, $3, 'MEMBER', NOW(), NOW())
           ON CONFLICT (room_id, user_id) DO NOTHING`,
          [conversationId, userId, targetUserId]
        );
        created = true;
      }
      await client.query('COMMIT');
    } catch (txError) {
      await client.query('ROLLBACK');
      throw txError;
    } finally {
      client.release();
    }

    return res.status(created ? 201 : 200).json(await buildConversationResponse(conversationId, userId));
  } catch (error) {
    console.error('Start conversation error:', error);
    return sendError(res, 500, 'Server error starting conversation');
  }
};

// GET /api/conversations
export const getMyConversations = async (req: AuthRequest, res: Response) => {
  const userId = requireUser(req, res);
  if (userId === null) return;
  try {
    const result = await query(
      `SELECT
         cr.id,
         cr.created_at,
         me.last_read_at AS my_last_read_at,
         other.user_id AS other_user_id,
         other.last_read_at AS other_last_read_at,
         u.nickname AS other_nickname,
         u.profile_image_url AS other_profile_image_url,
         lm.id AS lm_id,
         lm.sender_id AS lm_sender_id,
         lm.content AS lm_content,
         lm.created_at AS lm_created_at,
         (
           SELECT COUNT(*)::int FROM chat_messages cm
           WHERE cm.room_id = cr.id AND cm.is_deleted = false
             AND cm.sender_id <> $1 AND cm.created_at > me.last_read_at
         ) AS unread_count
       FROM chat_rooms cr
       JOIN chat_room_members me ON me.room_id = cr.id AND me.user_id = $1
       JOIN chat_room_members other ON other.room_id = cr.id AND other.user_id <> $1
       JOIN users u ON u.id = other.user_id
       LEFT JOIN LATERAL (
         SELECT id, sender_id, content, created_at FROM chat_messages
         WHERE room_id = cr.id AND is_deleted = false
         ORDER BY created_at DESC, id DESC LIMIT 1
       ) lm ON true
       WHERE ${DIRECT_ROOM_FILTER}
       ORDER BY COALESCE(lm.created_at, cr.created_at) DESC, cr.id DESC`,
      [userId]
    );

    const list = result.rows.map((row: any) => {
      const lastMessage = row.lm_id
        ? {
            id: Number(row.lm_id),
            senderId: Number(row.lm_sender_id),
            content: row.lm_content as string,
            // Read by the recipient (the member who did not send it).
            isRead: isReadBy(
              Number(row.lm_sender_id) === userId ? row.other_last_read_at : row.my_last_read_at,
              row.lm_created_at
            ),
            createdAt: toIso(row.lm_created_at),
          }
        : undefined;
      return {
        id: Number(row.id),
        otherUser: {
          id: Number(row.other_user_id),
          nickname: row.other_nickname,
          profileImageUrl: row.other_profile_image_url ?? undefined,
        },
        lastMessage,
        unreadCount: Number(row.unread_count ?? 0),
        createdAt: toIso(row.created_at),
        lastMessageAt: lastMessage?.createdAt,
      };
    });
    return res.json(list);
  } catch (error) {
    console.error('Get conversations error:', error);
    return sendError(res, 500, 'Server error fetching conversations');
  }
};

// GET /api/messages?conversationId=&page=&size=  (newest first)
export const getMessages = async (req: AuthRequest, res: Response) => {
  const userId = requireUser(req, res);
  if (userId === null) return;
  const conversationId = parsePositiveInt(req.query.conversationId);
  if (conversationId === null) return sendError(res, 400, 'Valid conversationId is required');
  const { page, size, offset } = parsePagination(req.query as Record<string, unknown>, 10);

  try {
    const loaded = await loadConversationMembers(conversationId, userId);
    if (loaded.status === 404) return sendError(res, 404, 'Conversation not found');
    if (loaded.status === 403) {
      return sendError(res, 403, 'You are not a participant of this conversation', 'NOT_CONVERSATION_PARTICIPANT');
    }
    const lastReadByUser = new Map<number, string | Date>(
      loaded.members.map((m) => [Number(m.user_id), m.last_read_at])
    );

    const [countResult, rowsResult] = await Promise.all([
      query('SELECT COUNT(*)::int AS count FROM chat_messages WHERE room_id = $1 AND is_deleted = false', [
        conversationId,
      ]),
      query(
        `SELECT cm.id, cm.sender_id, cm.content, cm.created_at, u.nickname, u.profile_image_url
         FROM chat_messages cm
         JOIN users u ON u.id = cm.sender_id
         WHERE cm.room_id = $1 AND cm.is_deleted = false
         ORDER BY cm.created_at DESC, cm.id DESC
         LIMIT $2 OFFSET $3`,
        [conversationId, size, offset]
      ),
    ]);
    const totalElements = Number(countResult.rows[0]?.count ?? 0);
    const messages = rowsResult.rows.map((row: any) => {
      const senderId = Number(row.sender_id);
      const recipientId = senderId === userId ? Number(loaded.other.user_id) : userId;
      return {
        id: Number(row.id),
        conversationId,
        senderId,
        senderNickname: row.nickname,
        senderProfileImageUrl: row.profile_image_url ?? undefined,
        content: row.content,
        isRead: isReadBy(lastReadByUser.get(recipientId), row.created_at),
        createdAt: toIso(row.created_at),
      };
    });

    return res.json({
      messages,
      page,
      size,
      hasNext: offset + messages.length < totalElements,
      totalElements,
    });
  } catch (error) {
    console.error('Get conversation messages error:', error);
    return sendError(res, 500, 'Server error fetching messages');
  }
};

// POST /api/messages  body: { conversationId, content }
export const sendMessage = async (req: AuthRequest, res: Response) => {
  const userId = requireUser(req, res);
  if (userId === null) return;
  const body = (req.body ?? {}) as Record<string, unknown>;
  const conversationId = parsePositiveInt(body.conversationId);
  if (conversationId === null) return sendError(res, 400, 'Valid conversationId is required');
  const content = typeof body.content === 'string' ? body.content.trim() : '';
  if (!content) return sendError(res, 400, 'Message content is required');
  if (content.length > MAX_MESSAGE_LENGTH) {
    return sendError(res, 400, `Message content must be at most ${MAX_MESSAGE_LENGTH} characters`);
  }

  try {
    const loaded = await loadConversationMembers(conversationId, userId);
    if (loaded.status === 404) return sendError(res, 404, 'Conversation not found');
    if (loaded.status === 403) {
      return sendError(res, 403, 'You are not a participant of this conversation', 'NOT_CONVERSATION_PARTICIPANT');
    }

    const inserted = await query(
      `INSERT INTO chat_messages (room_id, sender_id, content, message_type, is_deleted, created_at)
       VALUES ($1, $2, $3, 'TEXT', false, NOW())
       RETURNING id, created_at`,
      [conversationId, userId, content]
    );
    await Promise.all([
      query('UPDATE chat_rooms SET updated_at = NOW() WHERE id = $1', [conversationId]),
      query('UPDATE chat_room_members SET last_read_at = NOW() WHERE room_id = $1 AND user_id = $2', [
        conversationId,
        userId,
      ]),
    ]);

    // Best-effort push (delivery is currently a stub).
    sendPushToUser(Number(loaded.other.user_id), {
      title: loaded.me.nickname,
      body: content.slice(0, 120),
      data: { type: 'MESSAGE', conversationId: String(conversationId) },
    }).catch(() => undefined);

    return res.status(201).json({
      id: Number(inserted.rows[0].id),
      conversationId,
      senderId: userId,
      senderNickname: loaded.me.nickname,
      senderProfileImageUrl: loaded.me.profile_image_url ?? undefined,
      content,
      isRead: false,
      createdAt: toIso(inserted.rows[0].created_at),
    });
  } catch (error) {
    console.error('Send conversation message error:', error);
    return sendError(res, 500, 'Server error sending message');
  }
};

// PUT /api/messages/:conversationId/read  → 204
export const markConversationRead = async (req: AuthRequest, res: Response) => {
  const userId = requireUser(req, res);
  if (userId === null) return;
  const conversationId = parsePositiveInt(req.params.conversationId);
  if (conversationId === null) return sendError(res, 400, 'Valid conversationId is required');

  try {
    const loaded = await loadConversationMembers(conversationId, userId);
    if (loaded.status === 404) return sendError(res, 404, 'Conversation not found');
    if (loaded.status === 403) {
      return sendError(res, 403, 'You are not a participant of this conversation', 'NOT_CONVERSATION_PARTICIPANT');
    }
    await query('UPDATE chat_room_members SET last_read_at = NOW() WHERE room_id = $1 AND user_id = $2', [
      conversationId,
      userId,
    ]);
    return res.status(204).end();
  } catch (error) {
    console.error('Mark conversation read error:', error);
    return sendError(res, 500, 'Server error marking conversation as read');
  }
};
