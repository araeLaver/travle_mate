import { Response } from 'express';
import pool, { query } from '../config/db';
import { AuthRequest } from '../middleware/auth';
import { earnPoints } from '../services/pointLedger';
import {
  ensureDbReady,
  getParamString,
  handleControllerError,
  sendError,
  toIsoString,
} from '../utils/engagementHelpers';

const ACHIEVEMENT_TYPES = ['COLLECTION', 'EXPLORATION', 'SOCIAL', 'STREAK', 'SPECIAL'] as const;

interface AchievementRow {
  id: string | number;
  code: string;
  name: string;
  description: string;
  icon_url: string | null;
  badge_image_url: string | null;
  type: string;
  rarity: string;
  point_reward: number;
  grants_badge_nft: boolean;
  metric: string;
  target_progress: number;
  completed_at?: Date | string | null;
}

type Metrics = Record<string, number>;

/**
 * Computes every progress metric for a user in a single round-trip.
 * Metric names match `achievements.metric`.
 */
const loadMetrics = async (userId: number): Promise<Metrics> => {
  const result = await query(
    `SELECT
       (SELECT COUNT(*) FROM user_nft_collections WHERE user_id = $1)::int AS "NFT_COUNT",
       (SELECT COUNT(DISTINCT cl.region) FROM user_nft_collections c
          JOIN collectible_locations cl ON cl.id = c.location_id
          WHERE c.user_id = $1 AND cl.region IS NOT NULL)::int AS "REGION_COUNT",
       (SELECT COUNT(*) FROM user_nft_collections c
          JOIN collectible_locations cl ON cl.id = c.location_id
          WHERE c.user_id = $1 AND UPPER(cl.rarity) = 'LEGENDARY')::int AS "LEGENDARY_NFT_COUNT",
       (SELECT COUNT(*) FROM user_follows WHERE following_id = $1)::int AS "FOLLOWER_COUNT",
       (SELECT COUNT(*) FROM travel_group_members WHERE user_id = $1 AND status = 'ACTIVE')::int AS "GROUP_COUNT",
       (SELECT COUNT(*) FROM match_requests
          WHERE (requester_id = $1 OR receiver_id = $1) AND status IN ('ACCEPTED', 'COMPLETED'))::int AS "MATCH_COUNT",
       ((SELECT COUNT(*) FROM location_reviews WHERE user_id = $1)
        + (SELECT COUNT(*) FROM travel_reviews WHERE reviewer_id = $1))::int AS "REVIEW_COUNT",
       (SELECT COUNT(*) FROM travel_itineraries WHERE user_id = $1)::int AS "ITINERARY_COUNT",
       (SELECT COUNT(*) FROM posts WHERE author_id = $1)::int AS "POST_COUNT"`,
    [userId]
  );
  const row = result.rows[0] ?? {};
  const metrics: Metrics = {};
  for (const [key, value] of Object.entries(row)) metrics[key] = Number(value ?? 0);
  return metrics;
};

/**
 * Lazily evaluates achievements: any achievement whose target is reached is
 * recorded in user_achievements and its point reward is credited exactly once.
 */
const syncUserAchievements = async (
  userId: number,
  achievements: AchievementRow[],
  metrics: Metrics
): Promise<void> => {
  const reached = achievements.filter(
    (a) => !a.completed_at && (metrics[a.metric] ?? 0) >= Number(a.target_progress)
  );
  if (reached.length === 0) return;

  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    for (const achievement of reached) {
      const inserted = await client.query(
        `INSERT INTO user_achievements (user_id, achievement_id, points_awarded)
         VALUES ($1, $2, $3)
         ON CONFLICT (user_id, achievement_id) DO NOTHING
         RETURNING completed_at`,
        [userId, achievement.id, Number(achievement.point_reward)]
      );
      if (!inserted.rowCount) continue;
      achievement.completed_at = inserted.rows[0].completed_at;
      if (Number(achievement.point_reward) > 0) {
        await earnPoints(client, {
          userId,
          amount: Number(achievement.point_reward),
          source: 'ACHIEVEMENT',
          description: `업적 달성: ${achievement.name}`,
          referenceKey: `ACHIEVEMENT:${achievement.id}:USER:${userId}`,
        });
      }
    }
    await client.query('COMMIT');
  } catch (err) {
    await client.query('ROLLBACK').catch(() => undefined);
    throw err;
  } finally {
    client.release();
  }
};

const loadAchievements = async (
  userId: number | null,
  type?: string
): Promise<{ rows: AchievementRow[]; metrics: Metrics | null }> => {
  const params: unknown[] = [userId];
  let where = 'a.is_active = true';
  if (type) {
    params.push(type);
    where += ` AND a.type = $${params.length}`;
  }
  const result = await query(
    `SELECT a.*, ua.completed_at
     FROM achievements a
     LEFT JOIN user_achievements ua ON ua.achievement_id = a.id AND ua.user_id = $1
     WHERE ${where}
     ORDER BY a.sort_order ASC, a.id ASC`,
    params
  );
  const rows = result.rows as AchievementRow[];
  if (!userId) return { rows, metrics: null };

  const metrics = await loadMetrics(userId);
  await syncUserAchievements(userId, rows, metrics);
  return { rows, metrics };
};

const formatAchievement = (row: AchievementRow, metrics: Metrics | null) => {
  const target = Number(row.target_progress);
  const isCompleted = Boolean(row.completed_at);
  const progress = metrics ? Math.min(metrics[row.metric] ?? 0, target) : 0;
  return {
    id: Number(row.id),
    code: row.code,
    name: row.name,
    description: row.description,
    iconUrl: row.icon_url ?? undefined,
    badgeImageUrl: row.badge_image_url ?? undefined,
    type: row.type,
    rarity: row.rarity,
    pointReward: Number(row.point_reward),
    grantsBadgeNft: Boolean(row.grants_badge_nft),
    currentProgress: isCompleted ? target : progress,
    targetProgress: target,
    isCompleted,
    completedAt: row.completed_at ? toIsoString(row.completed_at) : undefined,
  };
};

const currentUserId = (req: AuthRequest): number | null => {
  const id = Number(req.user?.id);
  return Number.isSafeInteger(id) && id > 0 ? id : null;
};

/** GET /api/achievements — catalog; includes the caller's progress when authenticated. */
export const getAllAchievements = async (req: AuthRequest, res: Response) => {
  if (!ensureDbReady(res)) return;
  try {
    const { rows, metrics } = await loadAchievements(currentUserId(req));
    res.json(rows.map((r) => formatAchievement(r, metrics)));
  } catch (err) {
    handleControllerError(res, 'achievements', err, '업적 목록을 불러오는 중 서버 오류가 발생했습니다.');
  }
};

/** GET /api/achievements/type/:type */
export const getAchievementsByType = async (req: AuthRequest, res: Response) => {
  if (!ensureDbReady(res)) return;
  const type = getParamString(req.params.type).trim().toUpperCase();
  if (!(ACHIEVEMENT_TYPES as readonly string[]).includes(type)) {
    return sendError(res, 400, '유효하지 않은 업적 유형입니다.');
  }
  try {
    const { rows, metrics } = await loadAchievements(currentUserId(req), type);
    res.json(rows.map((r) => formatAchievement(r, metrics)));
  } catch (err) {
    handleControllerError(res, 'achievements', err, '업적 목록을 불러오는 중 서버 오류가 발생했습니다.');
  }
};

/** GET /api/achievements/my */
export const getMyAchievements = async (req: AuthRequest, res: Response) => {
  if (!ensureDbReady(res)) return;
  const userId = currentUserId(req);
  if (!userId) return sendError(res, 401, '인증이 필요합니다.');
  try {
    const { rows, metrics } = await loadAchievements(userId);
    res.json(rows.map((r) => formatAchievement(r, metrics)));
  } catch (err) {
    handleControllerError(res, 'achievements', err, '내 업적을 불러오는 중 서버 오류가 발생했습니다.');
  }
};

/** GET /api/achievements/completed (alias: /api/achievements/my/completed) */
export const getCompletedAchievements = async (req: AuthRequest, res: Response) => {
  if (!ensureDbReady(res)) return;
  const userId = currentUserId(req);
  if (!userId) return sendError(res, 401, '인증이 필요합니다.');
  try {
    const { rows, metrics } = await loadAchievements(userId);
    res.json(rows.filter((r) => r.completed_at).map((r) => formatAchievement(r, metrics)));
  } catch (err) {
    handleControllerError(res, 'achievements', err, '완료된 업적을 불러오는 중 서버 오류가 발생했습니다.');
  }
};

/** GET /api/achievements/stats */
export const getAchievementStats = async (req: AuthRequest, res: Response) => {
  if (!ensureDbReady(res)) return;
  const userId = currentUserId(req);
  if (!userId) return sendError(res, 401, '인증이 필요합니다.');
  try {
    const { rows } = await loadAchievements(userId);
    const completed = rows.filter((r) => r.completed_at);
    const awarded = await query(
      'SELECT COALESCE(SUM(points_awarded), 0)::int AS total FROM user_achievements WHERE user_id = $1',
      [userId]
    );
    res.json({
      totalAchievements: rows.length,
      completedAchievements: completed.length,
      totalPointsFromAchievements: Number(awarded.rows[0]?.total ?? 0),
      badgeNftsEarned: completed.filter((r) => r.grants_badge_nft).length,
    });
  } catch (err) {
    handleControllerError(res, 'achievements', err, '업적 통계를 불러오는 중 서버 오류가 발생했습니다.');
  }
};
