/**
 * Point ledger.
 *
 * `users.total_points` is the authoritative balance; every change is also
 * recorded in `point_transactions`. Callers must pass a PoolClient that is
 * already inside a transaction.
 */
import { PoolClient } from 'pg';

export type PointTransactionType = 'EARN' | 'SPEND' | 'TRANSFER_IN' | 'TRANSFER_OUT';
export type PointSource =
  | 'NFT_COLLECT'
  | 'ACHIEVEMENT'
  | 'MARKETPLACE_SALE'
  | 'MARKETPLACE_PURCHASE'
  | 'TRANSFER'
  | 'DAILY_BONUS'
  | 'EVENT'
  | 'REFERRAL'
  | 'ADMIN';

export interface EarnPointsOptions {
  userId: number;
  amount: number;
  source: PointSource;
  description: string;
  /** Unique key that makes the award idempotent (e.g. `ACHIEVEMENT:3:USER:7`). */
  referenceKey?: string;
}

/**
 * Credits points to a user. Returns the new balance, or null when the
 * referenceKey was already used (award skipped).
 */
export const earnPoints = async (
  client: PoolClient,
  { userId, amount, source, description, referenceKey }: EarnPointsOptions
): Promise<number | null> => {
  if (!Number.isSafeInteger(amount) || amount <= 0) {
    throw new Error('amount must be a positive integer');
  }

  if (referenceKey) {
    const existing = await client.query(
      'SELECT 1 FROM point_transactions WHERE reference_key = $1',
      [referenceKey]
    );
    if (existing.rowCount) return null;
  }

  const updated = await client.query(
    `UPDATE users SET total_points = COALESCE(total_points, 0) + $2, updated_at = NOW()
     WHERE id = $1 RETURNING total_points`,
    [userId, amount]
  );
  if (!updated.rowCount) throw new Error(`user ${userId} not found`);
  const balanceAfter = Number(updated.rows[0].total_points);

  await client.query(
    `INSERT INTO point_transactions (user_id, type, amount, balance_after, source, description, reference_key)
     VALUES ($1, 'EARN', $2, $3, $4, $5, $6)`,
    [userId, amount, balanceAfter, source, description, referenceKey ?? null]
  );
  return balanceAfter;
};
