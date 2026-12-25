import { Response } from 'express';
import pool, { query } from '../config/db';
import { AuthRequest } from '../middleware/auth';

type MessageType = 'TEXT' | 'IMAGE' | 'LOCATION' | 'SYSTEM';

interface ChatRoomRow {
  id: string | number;
  name: string;
  room_type: string;
  group_id: string | number | null;
  created_by: string | number | null;
  created_at: string | Date;
  updated_at: string | Date;
  last_read_at?: string | Date | null;
  unread_count?: string | number | null;
}

interface ChatRoomMemberRow {
  member_id: string | number;
  room_id: string | number;
  user_id: string | number;
  role: string;
  joined_at: string | Date;
  last_read_at: string | Date;
  nickname: string;
  profile_image_url: string | null;
  last_activity_at: string | Date | null;
}

interface ChatMessageRow {
  id: string | number;
  room_id: string | number;
  group_id: string | number | null;
  sender_id: string | number;
  sender_nickname: string;
  sender_profile_image_url: string | null;
  content: string;
  message_type: string;
  image_url: string | null;
  latitude: number | string | null;
  longitude: number | string | null;
  location_name: string | null;
  is_deleted: boolean;
  created_at: string | Date;
}

const ALLOWED_SEND_MESSAGE_TYPES = new Set<string>(['TEXT', 'IMAGE', 'LOCATION']);
const ONLINE_THRESHOLD_MS = 5 * 60 * 1000;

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

const parseFiniteNumber = (value: unknown): number | null => {
  if (value === undefined || value === null || value === '') return null;
  const num = Number(value);
  return Number.isFinite(num) ? num : null;
};

const getAuthUserId = (req: AuthRequest): number | null => {
  return parsePositiveInt(req.user?.id);
};

const toIsoString = (value: string | Date | null | undefined): string => {
  if (!value) return new Date().toISOString();
  const date = value instanceof Date ? value : new Date(value);
  return Number.isNaN(date.getTime()) ? new Date().toISOString() : date.toISOString();
};

const isRecentlyActive = (lastActivityAt: string | Date | null): boolean => {
  if (!lastActivityAt) return false;
  const time = new Date(lastActivityAt).getTime();
  if (Number.isNaN(time)) return false;
  return Date.now() - time <= ONLINE_THRESHOLD_MS;
};

const formatParticipant = (row: ChatRoomMemberRow) => {
  const userId = Number(row.user_id);
  const lastSeen = toIsoString(row.last_activity_at ?? row.joined_at);
  return {
    id: Number(row.member_id),
    userId,
    user: {
      id: userId,
      nickname: row.nickname,
      profileImageUrl: row.profile_image_url ?? undefined,
    },
    userName: row.nickname,
    nickname: row.nickname,
    profileImage: row.profile_image_url ?? undefined,
    profileImageUrl: row.profile_image_url ?? undefined,
    role: row.role,
    joinedAt: toIsoString(row.joined_at),
    isOnline: isRecentlyActive(row.last_activity_at),
    lastSeen,
  };
};

const formatMessage = (row: ChatMessageRow, myLastReadAt?: string | Date | null, currentUserId?: number) => {
  const senderId = Number(row.sender_id);
  const createdAt = toIsoString(row.created_at);
  const isDeleted = Boolean(row.is_deleted);

  let isRead = true;
  if (currentUserId !== undefined && senderId !== currentUserId && myLastReadAt) {
    const msgTime = new Date(createdAt).getTime();
    const readTime = new Date(myLastReadAt).getTime();
    if (!Number.isNaN(msgTime) && !Number.isNaN(readTime)) {
      isRead = msgTime <= readTime;
    }
  }

  return {
    id: Number(row.id),
    chatRoomId: Number(row.room_id),
    roomId: Number(row.room_id),
    groupId: row.group_id !== null ? Number(row.group_id) : undefined,
    senderId,
    sender: {
      id: senderId,
      nickname: row.sender_nickname,
      profileImageUrl: row.sender_profile_image_url ?? undefined,
    },
    senderName: row.sender_nickname,
    content: isDeleted ? '삭제된 메시지입니다.' : row.content,
    messageType: (row.message_type || 'TEXT') as MessageType,
    imageUrl: isDeleted ? undefined : row.image_url ?? undefined,
    locationLatitude:
      isDeleted || row.latitude === null ? undefined : Number(row.latitude),
    locationLongitude:
      isDeleted || row.longitude === null ? undefined : Number(row.longitude),
    locationName: isDeleted ? undefined : row.location_name ?? undefined,
    isDeleted,
    sentAt: createdAt,
    createdAt,
    isRead,
  };
};

const hydrateRooms = async (roomRows: ChatRoomRow[], currentUserId: number) => {
  if (roomRows.length === 0) return [];

  const roomIds = roomRows.map((row) => Number(row.id));

  const [membersResult, lastMessagesResult] = await Promise.all([
    query(
      `SELECT
         crm.id AS member_id,
         crm.room_id,
         crm.user_id,
         crm.role,
         crm.joined_at,
         crm.last_read_at,
         u.nickname,
         u.profile_image_url,
         u.last_activity_at
       FROM chat_room_members crm
       JOIN users u ON u.id = crm.user_id
       WHERE crm.room_id = ANY($1::bigint[])
       ORDER BY crm.joined_at ASC`,
      [roomIds]
    ),
    query(
      `SELECT DISTINCT ON (cm.room_id)
         cm.id,
         cm.room_id,
         cm.group_id,
         cm.sender_id,
         u.nickname AS sender_nickname,
         u.profile_image_url AS sender_profile_image_url,
         cm.content,
         cm.message_type,
         cm.image_url,
         cm.latitude,
         cm.longitude,
         cm.location_name,
         cm.is_deleted,
         cm.created_at
       FROM chat_messages cm
       JOIN users u ON u.id = cm.sender_id
       WHERE cm.room_id = ANY($1::bigint[])
       ORDER BY cm.room_id, cm.created_at DESC, cm.id DESC`,
      [roomIds]
    ),
  ]);

  const membersByRoom = new Map<number, ReturnType<typeof formatParticipant>[]>();
  for (const memberRow of membersResult.rows as ChatRoomMemberRow[]) {
    const rId = Number(memberRow.room_id);
    const list = membersByRoom.get(rId) ?? [];
    list.push(formatParticipant(memberRow));
    membersByRoom.set(rId, list);
  }

  const lastMessageByRoom = new Map<number, ChatMessageRow>();
  for (const msgRow of lastMessagesResult.rows as ChatMessageRow[]) {
    lastMessageByRoom.set(Number(msgRow.room_id), msgRow);
  }

  const hydrated = roomRows.map((roomRow) => {
    const roomId = Number(roomRow.id);
    const participants = membersByRoom.get(roomId) ?? [];
    const rawLastMsg = lastMessageByRoom.get(roomId);
    const lastMessage = rawLastMsg
      ? formatMessage(rawLastMsg, roomRow.last_read_at, currentUserId)
      : undefined;

    let displayName = roomRow.name;
    if (
      (!displayName || displayName.trim().length === 0) &&
      (roomRow.room_type === 'DIRECT' || roomRow.room_type === 'PRIVATE')
    ) {
      const other = participants.find((p) => p.userId !== currentUserId);
      if (other) {
        displayName = other.userName;
      }
    }

    return {
      id: roomId,
      name: displayName,
      roomName: displayName,
      roomType: roomRow.room_type,
      groupId: roomRow.group_id !== null ? Number(roomRow.group_id) : undefined,
      travelGroupId: roomRow.group_id !== null ? Number(roomRow.group_id) : undefined,
      createdBy: roomRow.created_by !== null ? Number(roomRow.created_by) : undefined,
      participants,
      members: participants,
      lastMessage,
      unreadCount: Number(roomRow.unread_count ?? 0),
      createdAt: toIsoString(roomRow.created_at),
      updatedAt: toIsoString(roomRow.updated_at),
      isActive: true,
    };
  });

  hydrated.sort((a, b) => {
    const aTime = new Date(a.lastMessage?.createdAt ?? a.updatedAt ?? a.createdAt).getTime();
    const bTime = new Date(b.lastMessage?.createdAt ?? b.updatedAt ?? b.createdAt).getTime();
    return bTime - aTime;
  });

  return hydrated;
};

const fetchHydratedRoomForUser = async (roomId: number, userId: number) => {
  const roomResult = await query(
    `SELECT
       cr.id,
       cr.name,
       cr.room_type,
       cr.group_id,
       cr.created_by,
       cr.created_at,
       cr.updated_at,
       crm.last_read_at,
       (
         SELECT COUNT(*)
         FROM chat_messages cm
         WHERE cm.room_id = cr.id
           AND cm.is_deleted = false
           AND cm.sender_id <> $2
           AND cm.created_at > crm.last_read_at
       ) AS unread_count
     FROM chat_rooms cr
     JOIN chat_room_members crm ON crm.room_id = cr.id AND crm.user_id = $2
     WHERE cr.id = $1`,
    [roomId, userId]
  );

  if (roomResult.rows.length === 0) return null;
  const hydrated = await hydrateRooms(roomResult.rows as ChatRoomRow[], userId);
  return hydrated[0] ?? null;
};

const ensureRoomMembership = async (
  roomId: number,
  userId: number
): Promise<
  | { ok: true; room: { id: number; group_id: string | number | null }; lastReadAt: string | Date }
  | { ok: false; status: number; error: string }
> => {
  const roomCheck = await query('SELECT id, group_id FROM chat_rooms WHERE id = $1', [roomId]);
  if (roomCheck.rows.length === 0) {
    return { ok: false, status: 404, error: 'Chat room not found' };
  }

  const memberCheck = await query(
    'SELECT last_read_at FROM chat_room_members WHERE room_id = $1 AND user_id = $2',
    [roomId, userId]
  );
  if (memberCheck.rows.length === 0) {
    return { ok: false, status: 403, error: 'You are not a member of this chat room' };
  }

  return {
    ok: true,
    room: {
      id: Number(roomCheck.rows[0].id),
      group_id: roomCheck.rows[0].group_id,
    },
    lastReadAt: memberCheck.rows[0].last_read_at,
  };
};

// ==================== GET /api/chat/rooms ====================

export const getChatRooms = async (req: AuthRequest, res: Response) => {
  const userId = getAuthUserId(req);
  if (userId === null) {
    return res.status(401).json({ error: 'Authentication required' });
  }

  try {
    const roomsResult = await query(
      `SELECT
         cr.id,
         cr.name,
         cr.room_type,
         cr.group_id,
         cr.created_by,
         cr.created_at,
         cr.updated_at,
         crm.last_read_at,
         (
           SELECT COUNT(*)
           FROM chat_messages cm
           WHERE cm.room_id = cr.id
             AND cm.is_deleted = false
             AND cm.sender_id <> $1
             AND cm.created_at > crm.last_read_at
         ) AS unread_count
       FROM chat_rooms cr
       JOIN chat_room_members crm ON crm.room_id = cr.id AND crm.user_id = $1
       ORDER BY cr.updated_at DESC`,
      [userId]
    );

    const hydrated = await hydrateRooms(roomsResult.rows as ChatRoomRow[], userId);
    return res.json(hydrated);
  } catch (error) {
    console.error('Get chat rooms error:', error);
    return res.status(500).json({ error: 'Server error fetching chat rooms' });
  }
};

// ==================== GET /api/chat/rooms/:roomId ====================

export const getChatRoomById = async (req: AuthRequest, res: Response) => {
  const userId = getAuthUserId(req);
  if (userId === null) {
    return res.status(401).json({ error: 'Authentication required' });
  }

  const roomId = parsePositiveInt(req.params.roomId);
  if (roomId === null) {
    return res.status(400).json({ error: 'Valid roomId is required' });
  }

  try {
    const access = await ensureRoomMembership(roomId, userId);
    if (!access.ok) {
      return res.status(access.status).json({ error: access.error });
    }

    const room = await fetchHydratedRoomForUser(roomId, userId);
    if (!room) {
      return res.status(404).json({ error: 'Chat room not found' });
    }

    return res.json(room);
  } catch (error) {
    console.error('Get chat room detail error:', error);
    return res.status(500).json({ error: 'Server error fetching chat room' });
  }
};

// ==================== POST /api/chat/rooms ====================

export const createChatRoom = async (req: AuthRequest, res: Response) => {
  const userId = getAuthUserId(req);
  if (userId === null) {
    return res.status(401).json({ error: 'Authentication required' });
  }

  const body = (req.body ?? {}) as Record<string, unknown>;
  const rawName = typeof body.roomName === 'string'
    ? body.roomName.trim()
    : typeof body.name === 'string'
      ? body.name.trim()
      : '';
  const groupId = parsePositiveInt(body.travelGroupId ?? body.groupId);

  const rawParticipants: unknown[] = [];
  if (Array.isArray(body.participantIds)) rawParticipants.push(...body.participantIds);
  if (Array.isArray(body.memberIds)) rawParticipants.push(...body.memberIds);
  if (body.targetUserId !== undefined) rawParticipants.push(body.targetUserId);
  if (body.receiverId !== undefined) rawParticipants.push(body.receiverId);

  const participantSet = new Set<number>([userId]);
  for (const item of rawParticipants) {
    const parsed = parsePositiveInt(item);
    if (parsed !== null) {
      participantSet.add(parsed);
    }
  }
  const participantIds = Array.from(participantSet);
  const otherParticipantIds = participantIds.filter((id) => id !== userId);

  const rawRoomType =
    typeof body.roomType === 'string' ? body.roomType.trim().toUpperCase() : '';
  let roomType: string;
  if (rawRoomType && ['DIRECT', 'PRIVATE', 'GROUP', 'TRAVEL_GROUP'].includes(rawRoomType)) {
    roomType = rawRoomType;
  } else if (groupId !== null) {
    roomType = 'TRAVEL_GROUP';
  } else if (otherParticipantIds.length === 1) {
    roomType = 'DIRECT';
  } else {
    roomType = 'GROUP';
  }

  const isDirectRoom = roomType === 'DIRECT' || roomType === 'PRIVATE';

  if (isDirectRoom && otherParticipantIds.length !== 1) {
    return res.status(400).json({
      error: 'A 1:1 direct chat room requires exactly one other participant',
    });
  }

  try {
    // Verify all participants exist
    const usersCheck = await query(
      'SELECT id, nickname FROM users WHERE id = ANY($1::bigint[])',
      [participantIds]
    );
    if (usersCheck.rows.length !== participantIds.length) {
      return res.status(404).json({ error: 'One or more participants were not found' });
    }

    const nicknameById = new Map<number, string>();
    for (const row of usersCheck.rows as { id: string | number; nickname: string }[]) {
      nicknameById.set(Number(row.id), row.nickname);
    }

    // Reuse existing travel group room if groupId already has one
    if (groupId !== null) {
      const groupCheck = await query('SELECT id, name FROM travel_groups WHERE id = $1', [groupId]);
      if (groupCheck.rows.length === 0) {
        return res.status(404).json({ error: 'Travel group not found' });
      }

      const existingGroupRoom = await query(
        'SELECT id FROM chat_rooms WHERE group_id = $1 LIMIT 1',
        [groupId]
      );
      if (existingGroupRoom.rows.length > 0) {
        const existingRoomId = Number(existingGroupRoom.rows[0].id);
        for (const pId of participantIds) {
          await query(
            `INSERT INTO chat_room_members (room_id, user_id, role, joined_at, last_read_at)
             VALUES ($1, $2, 'MEMBER', NOW(), NOW())
             ON CONFLICT (room_id, user_id) DO NOTHING`,
            [existingRoomId, pId]
          );
        }
        const hydrated = await fetchHydratedRoomForUser(existingRoomId, userId);
        return res.status(200).json(hydrated);
      }
    }

    // Reuse existing 1:1 room between the exact same two users
    if (isDirectRoom) {
      const targetUserId = otherParticipantIds[0];
      const existingDirect = await query(
        `SELECT cr.id
         FROM chat_rooms cr
         JOIN chat_room_members m1 ON m1.room_id = cr.id AND m1.user_id = $1
         JOIN chat_room_members m2 ON m2.room_id = cr.id AND m2.user_id = $2
         WHERE cr.room_type IN ('DIRECT', 'PRIVATE')
           AND (SELECT COUNT(*) FROM chat_room_members m WHERE m.room_id = cr.id) = 2
         ORDER BY cr.updated_at DESC
         LIMIT 1`,
        [userId, targetUserId]
      );

      if (existingDirect.rows.length > 0) {
        const existingRoomId = Number(existingDirect.rows[0].id);
        const hydrated = await fetchHydratedRoomForUser(existingRoomId, userId);
        return res.status(200).json(hydrated);
      }
    }

    // Determine room name
    let finalRoomName = rawName.slice(0, 160);
    if (!finalRoomName) {
      if (isDirectRoom) {
        finalRoomName = nicknameById.get(otherParticipantIds[0]) ?? '1:1 채팅';
      } else if (groupId !== null) {
        const groupRes = await query('SELECT name FROM travel_groups WHERE id = $1', [groupId]);
        finalRoomName = (groupRes.rows[0]?.name as string | undefined) ?? '그룹 채팅방';
      } else {
        finalRoomName = '새 채팅방';
      }
    }

    // Create room and register members atomically
    const client = await pool.connect();
    let createdRoomId: number;
    try {
      await client.query('BEGIN');

      const roomInsert = await client.query(
        `INSERT INTO chat_rooms (name, room_type, group_id, created_by, created_at, updated_at)
         VALUES ($1, $2, $3, $4, NOW(), NOW())
         RETURNING id`,
        [finalRoomName, roomType, groupId, userId]
      );
      createdRoomId = Number(roomInsert.rows[0].id);

      for (const pId of participantIds) {
        const role = pId === userId ? 'ADMIN' : 'MEMBER';
        await client.query(
          `INSERT INTO chat_room_members (room_id, user_id, role, joined_at, last_read_at)
           VALUES ($1, $2, $3, NOW(), NOW())
           ON CONFLICT (room_id, user_id) DO NOTHING`,
          [createdRoomId, pId, role]
        );
      }

      await client.query('COMMIT');
    } catch (txError) {
      await client.query('ROLLBACK');
      throw txError;
    } finally {
      client.release();
    }

    const hydrated = await fetchHydratedRoomForUser(createdRoomId, userId);
    return res.status(201).json(hydrated);
  } catch (error) {
    console.error('Create chat room error:', error);
    return res.status(500).json({ error: 'Server error creating chat room' });
  }
};

// ==================== GET /api/chat/rooms/:roomId/messages ====================

export const getRoomMessages = async (req: AuthRequest, res: Response) => {
  const userId = getAuthUserId(req);
  if (userId === null) {
    return res.status(401).json({ error: 'Authentication required' });
  }

  const roomId = parsePositiveInt(req.params.roomId);
  if (roomId === null) {
    return res.status(400).json({ error: 'Valid roomId is required' });
  }

  const page = parseNonNegativeInt(req.query.page, 0);
  const size = Math.min(100, Math.max(1, parsePositiveInt(req.query.size) ?? 50));
  const offset = page * size;

  try {
    const access = await ensureRoomMembership(roomId, userId);
    if (!access.ok) {
      return res.status(access.status).json({ error: access.error });
    }

    const countResult = await query(
      'SELECT COUNT(*) AS count FROM chat_messages WHERE room_id = $1',
      [roomId]
    );
    const totalElements = Number(countResult.rows[0]?.count ?? 0);

    const messagesResult = await query(
      `SELECT
         cm.id,
         cm.room_id,
         cm.group_id,
         cm.sender_id,
         u.nickname AS sender_nickname,
         u.profile_image_url AS sender_profile_image_url,
         cm.content,
         cm.message_type,
         cm.image_url,
         cm.latitude,
         cm.longitude,
         cm.location_name,
         cm.is_deleted,
         cm.created_at
       FROM chat_messages cm
       JOIN users u ON u.id = cm.sender_id
       WHERE cm.room_id = $1
       ORDER BY cm.created_at DESC, cm.id DESC
       LIMIT $2 OFFSET $3`,
      [roomId, size, offset]
    );

    const content = (messagesResult.rows as ChatMessageRow[]).map((row) =>
      formatMessage(row, access.lastReadAt, userId)
    );
    const totalPages = totalElements === 0 ? 0 : Math.ceil(totalElements / size);

    return res.json({
      content,
      totalElements,
      totalPages,
      number: page,
      size,
      first: page === 0,
      last: totalPages === 0 || page >= totalPages - 1,
      empty: content.length === 0,
    });
  } catch (error) {
    console.error('Get chat messages error:', error);
    return res.status(500).json({ error: 'Server error fetching chat messages' });
  }
};

// ==================== POST /api/chat/rooms/:roomId/messages ====================

export const sendRoomMessage = async (req: AuthRequest, res: Response) => {
  const userId = getAuthUserId(req);
  if (userId === null) {
    return res.status(401).json({ error: 'Authentication required' });
  }

  const roomId = parsePositiveInt(req.params.roomId);
  if (roomId === null) {
    return res.status(400).json({ error: 'Valid roomId is required' });
  }

  const body = (req.body ?? {}) as Record<string, unknown>;
  const rawType =
    typeof body.messageType === 'string' && body.messageType.trim().length > 0
      ? body.messageType.trim().toUpperCase()
      : 'TEXT';

  if (!ALLOWED_SEND_MESSAGE_TYPES.has(rawType)) {
    return res.status(400).json({
      error: 'Invalid messageType. Allowed values: TEXT, IMAGE, LOCATION',
    });
  }

  const rawContent = typeof body.content === 'string' ? body.content.trim() : '';
  const imageUrl =
    typeof body.imageUrl === 'string' && body.imageUrl.trim().length > 0
      ? body.imageUrl.trim()
      : null;
  const latitude = parseFiniteNumber(body.locationLatitude ?? body.latitude);
  const longitude = parseFiniteNumber(body.locationLongitude ?? body.longitude);
  const locationName =
    typeof body.locationName === 'string' && body.locationName.trim().length > 0
      ? body.locationName.trim().slice(0, 255)
      : null;

  let content = rawContent;
  if (rawType === 'TEXT') {
    if (!content) {
      return res.status(400).json({ error: 'Message content is required for TEXT messages' });
    }
  } else if (rawType === 'IMAGE') {
    if (!imageUrl && !content) {
      return res.status(400).json({ error: 'imageUrl is required for IMAGE messages' });
    }
    if (!content) {
      content = '[이미지]';
    }
  } else if (rawType === 'LOCATION') {
    if (latitude === null || longitude === null) {
      return res.status(400).json({
        error: 'Valid locationLatitude/latitude and locationLongitude/longitude are required for LOCATION messages',
      });
    }
    if (!content) {
      content = locationName || '[위치 공유]';
    }
  }

  try {
    const access = await ensureRoomMembership(roomId, userId);
    if (!access.ok) {
      return res.status(access.status).json({ error: access.error });
    }

    const insertResult = await query(
      `INSERT INTO chat_messages (
         room_id,
         group_id,
         sender_id,
         content,
         message_type,
         image_url,
         latitude,
         longitude,
         location_name,
         is_deleted,
         created_at
       )
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, false, NOW())
       RETURNING id`,
      [
        roomId,
        access.room.group_id,
        userId,
        content,
        rawType,
        imageUrl,
        latitude,
        longitude,
        locationName,
      ]
    );

    const messageId = Number(insertResult.rows[0].id);

    await Promise.all([
      query('UPDATE chat_rooms SET updated_at = NOW() WHERE id = $1', [roomId]),
      query(
        'UPDATE chat_room_members SET last_read_at = NOW() WHERE room_id = $1 AND user_id = $2',
        [roomId, userId]
      ),
    ]);

    const messageResult = await query(
      `SELECT
         cm.id,
         cm.room_id,
         cm.group_id,
         cm.sender_id,
         u.nickname AS sender_nickname,
         u.profile_image_url AS sender_profile_image_url,
         cm.content,
         cm.message_type,
         cm.image_url,
         cm.latitude,
         cm.longitude,
         cm.location_name,
         cm.is_deleted,
         cm.created_at
       FROM chat_messages cm
       JOIN users u ON u.id = cm.sender_id
       WHERE cm.id = $1`,
      [messageId]
    );

    const formatted = formatMessage(
      messageResult.rows[0] as ChatMessageRow,
      new Date(),
      userId
    );
    return res.status(201).json(formatted);
  } catch (error) {
    console.error('Send chat message error:', error);
    return res.status(500).json({ error: 'Server error sending chat message' });
  }
};

// ==================== POST /api/chat/rooms/:roomId/read ====================

export const markRoomAsRead = async (req: AuthRequest, res: Response) => {
  const userId = getAuthUserId(req);
  if (userId === null) {
    return res.status(401).json({ error: 'Authentication required' });
  }

  const roomId = parsePositiveInt(req.params.roomId);
  if (roomId === null) {
    return res.status(400).json({ error: 'Valid roomId is required' });
  }

  try {
    const access = await ensureRoomMembership(roomId, userId);
    if (!access.ok) {
      return res.status(access.status).json({ error: access.error });
    }

    const updateResult = await query(
      `UPDATE chat_room_members
       SET last_read_at = NOW()
       WHERE room_id = $1 AND user_id = $2
       RETURNING last_read_at`,
      [roomId, userId]
    );

    return res.json({
      roomId,
      userId,
      lastReadAt: toIsoString(updateResult.rows[0]?.last_read_at),
      unreadCount: 0,
    });
  } catch (error) {
    console.error('Mark chat room as read error:', error);
    return res.status(500).json({ error: 'Server error marking chat room as read' });
  }
};

// ==================== GET /api/chat/rooms/:roomId/unread-count ====================

export const getRoomUnreadCount = async (req: AuthRequest, res: Response) => {
  const userId = getAuthUserId(req);
  if (userId === null) {
    return res.status(401).json({ error: 'Authentication required' });
  }

  const roomId = parsePositiveInt(req.params.roomId);
  if (roomId === null) {
    return res.status(400).json({ error: 'Valid roomId is required' });
  }

  try {
    const access = await ensureRoomMembership(roomId, userId);
    if (!access.ok) {
      return res.status(access.status).json({ error: access.error });
    }

    const countResult = await query(
      `SELECT COUNT(*) AS count
       FROM chat_messages
       WHERE room_id = $1
         AND is_deleted = false
         AND sender_id <> $2
         AND created_at > $3`,
      [roomId, userId, access.lastReadAt]
    );

    return res.json({ count: Number(countResult.rows[0]?.count ?? 0) });
  } catch (error) {
    console.error('Get room unread count error:', error);
    return res.status(500).json({ error: 'Server error fetching unread count' });
  }
};

// ==================== DELETE /api/chat/messages/:messageId ====================

export const deleteMessage = async (req: AuthRequest, res: Response) => {
  const userId = getAuthUserId(req);
  if (userId === null) {
    return res.status(401).json({ error: 'Authentication required' });
  }

  const messageId = parsePositiveInt(req.params.messageId);
  if (messageId === null) {
    return res.status(400).json({ error: 'Valid messageId is required' });
  }

  try {
    const messageCheck = await query(
      'SELECT id, sender_id, is_deleted FROM chat_messages WHERE id = $1',
      [messageId]
    );

    if (messageCheck.rows.length === 0) {
      return res.status(404).json({ error: 'Message not found' });
    }

    const row = messageCheck.rows[0] as {
      id: string | number;
      sender_id: string | number;
      is_deleted: boolean;
    };

    if (Number(row.sender_id) !== userId) {
      return res.status(403).json({ error: 'You can only delete your own messages' });
    }

    if (!row.is_deleted) {
      await query('UPDATE chat_messages SET is_deleted = true WHERE id = $1', [messageId]);
    }

    return res.json({
      id: messageId,
      isDeleted: true,
      message: 'Message deleted',
    });
  } catch (error) {
    console.error('Delete chat message error:', error);
    return res.status(500).json({ error: 'Server error deleting message' });
  }
};
