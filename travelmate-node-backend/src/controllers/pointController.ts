import { Response } from 'express';
import { PoolClient } from 'pg';
import pool, { query } from '../config/db';
import { AuthRequest } from '../middleware/auth';
import {
  HttpError,
  buildPage,
  ensureDbReady,
  getParamString,
  getQueryString,
  handleControllerError,
  optionalTrimmedString,
  parseLimit,
  parsePagination,
  parsePositiveInt,
  sendError,
  toIsoString,
} from '../utils/engagementHelpers';

const TRANSACTION_TYPES = ['EARN', 'SPEND', 'TRANSFER_IN', 'TRANSFER_OUT'] as const;
const MAX_TRANSFER_AMOUNT = 1_000_000;
/** Seasons are calendar quarters. */
const SEASON_START_SQL = `date_trunc('quarter', NOW())`;

interface TransactionRow {
  id: string | number;
  type: string;
  amount: number;
  balance_after: number;
  source: string;
  description: string | null;
  created_at: Date | string;
}

const formatTransaction = (row: TransactionRow) => ({
  id: Number(row.id),
  type: row.type,
  amount: Number(row.amount),
  balanceAfter: Number(row.balance_after),
  source: row.source,
  description: row.description ?? '',
  createdAt: toIsoString(row.created_at),
});

interface LeaderboardRow {
  rank: string | number;
  id: string | number;
  nickname: string;
  profile_image_url: string | null;
  points: string | number;
  total_nfts_collected: string | number | null;
}

const formatLeaderboardEntry = (row: LeaderboardRow) => ({
  rank: Number(row.rank),
  userId: Number(row.id),
  nickname: row.nickname,
  profileImageUrl: row.profile_image_url ?? undefined,
  totalPoints: Number(row.points ?? 0),
  totalNftsCollected: Number(row.total_nfts_collected ?? 0),
});

const computeRank = async (userId: number): Promise<number> => {
  const result = await query(
    `SELECT 1 + COUNT(*)::int AS rank
     FROM users u
     WHERE u.is_active = true
       AND COALESCE(u.total_points, 0) > (SELECT COALESCE(total_points, 0) FROM users WHERE id = $1)`,
    [userId]
  );
  return Number(result.rows[0]?.rank ?? 1);
};

const requireUserId = (req: AuthRequest): number => {
  const userId = Number(req.user?.id);
  if (!Number.isSafeInteger(userId) || userId <= 0) throw new HttpError(401, '인증이 필요합니다.');
  return userId;
};

/** GET /api/points/balance */
export const getBalance = async (req: AuthRequest, res: Response) => {
  if (!ensureDbReady(res)) return;
  try {
    const userId = requireUserId(req);
    const result = await query(
      `SELECT COALESCE(u.total_points, 0)::int AS total_points,
              COALESCE(SUM(pt.amount) FILTER (WHERE pt.type IN ('EARN', 'TRANSFER_IN')), 0)::int AS earned,
              COALESCE(SUM(pt.amount) FILTER (WHERE pt.type IN ('SPEND', 'TRANSFER_OUT')), 0)::int AS spent,
              COALESCE(SUM(pt.amount) FILTER (
                WHERE pt.type = 'EARN' AND pt.created_at >= ${SEASON_START_SQL}
              ), 0)::int AS season
       FROM users u
       LEFT JOIN point_transactions pt ON pt.user_id = u.id
       WHERE u.id = $1
       GROUP BY u.id`,
      [userId]
    );
    if (!result.rowCount) return sendError(res, 404, '사용자를 찾을 수 없습니다.');
    const row = result.rows[0];
    const totalPoints = Number(row.total_points);
    const spent = Number(row.spent);
    // Seeded/legacy balances may predate the ledger; never report earned < balance + spent.
    const lifetimeEarned = Math.max(Number(row.earned), totalPoints + spent);

    res.json({
      totalPoints,
      lifetimeEarned,
      lifetimeSpent: spent,
      seasonPoints: Number(row.season),
      currentRank: await computeRank(userId),
    });
  } catch (err) {
    handleControllerError(res, 'points', err, '포인트 잔액을 불러오는 중 서버 오류가 발생했습니다.');
  }
};

const listTransactions = async (req: AuthRequest, res: Response, type: string | undefined) => {
  if (!ensureDbReady(res)) return;
  try {
    const userId = requireUserId(req);
    let normalizedType: string | undefined;
    if (type) {
      normalizedType = type.toUpperCase();
      if (!(TRANSACTION_TYPES as readonly string[]).includes(normalizedType)) {
        return sendError(res, 400, '유효하지 않은 거래 유형입니다.');
      }
    }
    const { page, size, offset } = parsePagination(req.query as Record<string, unknown>, 20, 100);
    const params: unknown[] = [userId];
    let where = 'user_id = $1';
    if (normalizedType) {
      params.push(normalizedType);
      where += ` AND type = $${params.length}`;
    }

    const countResult = await query(
      `SELECT COUNT(*)::int AS total FROM point_transactions WHERE ${where}`,
      params
    );
    const rows = await query(
      `SELECT id, type, amount, balance_after, source, description, created_at
       FROM point_transactions WHERE ${where}
       ORDER BY created_at DESC, id DESC
       LIMIT $${params.length + 1} OFFSET $${params.length + 2}`,
      [...params, size, offset]
    );
    res.json(
      buildPage(
        (rows.rows as TransactionRow[]).map(formatTransaction),
        Number(countResult.rows[0]?.total ?? 0),
        page,
        size
      )
    );
  } catch (err) {
    handleControllerError(res, 'points', err, '거래 내역을 불러오는 중 서버 오류가 발생했습니다.');
  }
};

/** GET /api/points/transactions?page&size[&type] */
export const getTransactions = (req: AuthRequest, res: Response) =>
  listTransactions(req, res, getQueryString(req.query.type));

/** GET /api/points/transactions/type/:type?page&size */
export const getTransactionsByType = (req: AuthRequest, res: Response) =>
  listTransactions(req, res, getParamString(req.params.type).trim() || undefined);

/** POST /api/points/transfer { receiverId, amount, message? } */
export const transferPoints = async (req: AuthRequest, res: Response) => {
  if (!ensureDbReady(res)) return;
  let client: PoolClient | null = null;
  try {
    const senderId = requireUserId(req);
    const body = (req.body ?? {}) as Record<string, unknown>;
    const receiverId = parsePositiveInt(body.receiverId);
    const amount = typeof body.amount === 'number' ? body.amount : Number(body.amount);
    const message = optionalTrimmedString(body.message, '메시지', 200);

    if (!receiverId) return sendError(res, 400, '받는 사용자 ID가 올바르지 않습니다.');
    if (receiverId === senderId) return sendError(res, 400, '자신에게 포인트를 전송할 수 없습니다.');
    if (!Number.isSafeInteger(amount) || amount <= 0) {
      return sendError(res, 400, '전송 포인트는 1 이상의 정수여야 합니다.');
    }
    if (amount > MAX_TRANSFER_AMOUNT) {
      return sendError(res, 400, `한 번에 최대 ${MAX_TRANSFER_AMOUNT.toLocaleString()}P까지 전송할 수 있습니다.`);
    }

    client = await pool.connect();
    await client.query('BEGIN');
    // Lock both rows in id order to avoid deadlocks between opposite transfers.
    const locked = await client.query(
      `SELECT id, nickname, is_active, COALESCE(total_points, 0)::int AS total_points
       FROM users WHERE id = ANY($1::bigint[]) ORDER BY id FOR UPDATE`,
      [[senderId, receiverId]]
    );
    const sender = locked.rows.find((r) => Number(r.id) === senderId);
    const receiver = locked.rows.find((r) => Number(r.id) === receiverId);
    if (!sender) throw new HttpError(404, '사용자를 찾을 수 없습니다.');
    if (!receiver || receiver.is_active === false) {
      throw new HttpError(404, '받는 사용자를 찾을 수 없습니다.');
    }
    if (Number(sender.total_points) < amount) {
      throw new HttpError(400, `포인트가 부족합니다. 잔액: ${sender.total_points}`);
    }

    const senderBalance = Number(sender.total_points) - amount;
    const receiverBalance = Number(receiver.total_points) + amount;
    await client.query('UPDATE users SET total_points = $2, updated_at = NOW() WHERE id = $1', [
      senderId,
      senderBalance,
    ]);
    await client.query('UPDATE users SET total_points = $2, updated_at = NOW() WHERE id = $1', [
      receiverId,
      receiverBalance,
    ]);

    const suffix = message ? `: ${message}` : '';
    await client.query(
      `INSERT INTO point_transactions (user_id, type, amount, balance_after, source, description, related_user_id)
       VALUES ($1, 'TRANSFER_OUT', $2, $3, 'TRANSFER', $4, $5),
              ($5, 'TRANSFER_IN', $2, $6, 'TRANSFER', $7, $1)`,
      [
        senderId,
        amount,
        senderBalance,
        `${receiver.nickname}님에게 포인트 전송${suffix}`,
        receiverId,
        receiverBalance,
        `${sender.nickname}님으로부터 포인트 수신${suffix}`,
      ]
    );
    await client.query('COMMIT');

    res.json({
      success: true,
      message: '포인트를 전송했습니다.',
      receiverId,
      amount,
      balanceAfter: senderBalance,
    });
  } catch (err) {
    if (client) await client.query('ROLLBACK').catch(() => undefined);
    handleControllerError(res, 'points', err, '포인트 전송 중 서버 오류가 발생했습니다.');
  } finally {
    client?.release();
  }
};

/** GET /api/points/leaderboard?limit= (public) */
export const getLeaderboard = async (req: AuthRequest, res: Response) => {
  if (!ensureDbReady(res)) return;
  try {
    const limit = parseLimit(req.query.limit, 50, 100);
    const result = await query(
      `SELECT RANK() OVER (ORDER BY COALESCE(u.total_points, 0) DESC) AS rank,
              u.id, u.nickname, u.profile_image_url,
              COALESCE(u.total_points, 0) AS points, u.total_nfts_collected
       FROM users u
       WHERE u.is_active = true
       ORDER BY COALESCE(u.total_points, 0) DESC, COALESCE(u.total_nfts_collected, 0) DESC, u.id ASC
       LIMIT $1`,
      [limit]
    );
    res.json((result.rows as LeaderboardRow[]).map(formatLeaderboardEntry));
  } catch (err) {
    handleControllerError(res, 'points', err, '리더보드를 불러오는 중 서버 오류가 발생했습니다.');
  }
};

/** GET /api/points/leaderboard/season?limit= (public). Season = current calendar quarter, EARN only. */
export const getSeasonLeaderboard = async (req: AuthRequest, res: Response) => {
  if (!ensureDbReady(res)) return;
  try {
    const limit = parseLimit(req.query.limit, 50, 100);
    const result = await query(
      `WITH season AS (
         SELECT user_id, SUM(amount)::int AS points
         FROM point_transactions
         WHERE type = 'EARN' AND created_at >= ${SEASON_START_SQL}
         GROUP BY user_id
       )
       SELECT RANK() OVER (ORDER BY s.points DESC) AS rank,
              u.id, u.nickname, u.profile_image_url, s.points, u.total_nfts_collected
       FROM season s
       JOIN users u ON u.id = s.user_id
       WHERE u.is_active = true
       ORDER BY s.points DESC, u.id ASC
       LIMIT $1`,
      [limit]
    );
    res.json((result.rows as LeaderboardRow[]).map(formatLeaderboardEntry));
  } catch (err) {
    handleControllerError(res, 'points', err, '시즌 리더보드를 불러오는 중 서버 오류가 발생했습니다.');
  }
};

/** GET /api/points/my-rank (alias: /api/points/rank) — returns a bare number. */
export const getMyRank = async (req: AuthRequest, res: Response) => {
  if (!ensureDbReady(res)) return;
  try {
    const userId = requireUserId(req);
    res.json(await computeRank(userId));
  } catch (err) {
    handleControllerError(res, 'points', err, '랭킹을 불러오는 중 서버 오류가 발생했습니다.');
  }
};
