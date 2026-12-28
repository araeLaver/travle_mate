import { query } from '../config/db';

export type PushPlatform = 'ANDROID' | 'IOS' | 'WEB';
export type PushProvider = 'EXPO' | 'FCM';

export interface RegisterPushTokenInput {
  token: string;
  /** Web sends deviceType: ANDROID|IOS|WEB; mobile (Expo) sends platform: ios|android. */
  platform?: unknown;
  deviceType?: unknown;
  deviceModel?: unknown;
  osVersion?: unknown;
  appVersion?: unknown;
}

const PLATFORMS = new Set<PushPlatform>(['ANDROID', 'IOS', 'WEB']);

const optString = (value: unknown, max: number): string | null =>
  typeof value === 'string' && value.trim().length > 0 ? value.trim().slice(0, max) : null;

export const detectProvider = (token: string): PushProvider =>
  /^Expo(nent)?PushToken\[.+\]$/.test(token) ? 'EXPO' : 'FCM';

/**
 * Resolves the platform from either `platform` (Expo: "ios" | "android") or `deviceType`
 * (web: "WEB" | "ANDROID" | "IOS"). Mobile sends the device model name in `deviceType`,
 * so unknown values fall back to the other field / provider default.
 */
export const resolvePlatform = (input: RegisterPushTokenInput, provider: PushProvider): PushPlatform => {
  for (const candidate of [input.platform, input.deviceType]) {
    if (typeof candidate === 'string') {
      const upper = candidate.trim().toUpperCase();
      if (PLATFORMS.has(upper as PushPlatform)) return upper as PushPlatform;
    }
  }
  return provider === 'EXPO' ? 'ANDROID' : 'WEB';
};

export const isValidPushToken = (token: unknown): token is string =>
  typeof token === 'string' && token.trim().length >= 10 && token.trim().length <= 4096;

const formatTokenRow = (row: Record<string, any>) => ({
  id: Number(row.id),
  token: row.token as string,
  provider: row.provider as PushProvider,
  platform: row.platform as PushPlatform,
  deviceType: row.platform as PushPlatform,
  deviceModel: row.device_model ?? undefined,
  osVersion: row.os_version ?? undefined,
  appVersion: row.app_version ?? undefined,
  active: Boolean(row.is_active),
  lastUsedAt: row.last_used_at instanceof Date ? row.last_used_at.toISOString() : row.last_used_at,
  createdAt: row.created_at instanceof Date ? row.created_at.toISOString() : row.created_at,
  updatedAt: row.updated_at instanceof Date ? row.updated_at.toISOString() : row.updated_at,
});

/**
 * Upserts a device push token. Tokens are globally unique: if a token was previously
 * registered by another account on the same device, ownership moves to the current user.
 */
export const registerPushToken = async (userId: number, input: RegisterPushTokenInput) => {
  const token = input.token.trim();
  const provider = detectProvider(token);
  const platform = resolvePlatform(input, provider);
  // Mobile sends the device model in `deviceType`; keep it when it is not a platform enum.
  const deviceModel =
    optString(input.deviceModel, 255) ??
    (typeof input.deviceType === 'string' && !PLATFORMS.has(input.deviceType.trim().toUpperCase() as PushPlatform)
      ? optString(input.deviceType, 255)
      : null);

  const result = await query(
    `INSERT INTO push_tokens
       (user_id, token, provider, platform, device_model, os_version, app_version, is_active, last_used_at, created_at, updated_at)
     VALUES ($1, $2, $3, $4, $5, $6, $7, true, NOW(), NOW(), NOW())
     ON CONFLICT (token) DO UPDATE SET
       user_id = EXCLUDED.user_id,
       provider = EXCLUDED.provider,
       platform = EXCLUDED.platform,
       device_model = COALESCE(EXCLUDED.device_model, push_tokens.device_model),
       os_version = COALESCE(EXCLUDED.os_version, push_tokens.os_version),
       app_version = COALESCE(EXCLUDED.app_version, push_tokens.app_version),
       is_active = true,
       last_used_at = NOW(),
       updated_at = NOW()
     RETURNING *`,
    [
      userId,
      token,
      provider,
      platform,
      deviceModel,
      optString(input.osVersion, 100),
      optString(input.appVersion, 50),
    ]
  );
  return formatTokenRow(result.rows[0]);
};

/** Deactivates a token, only if it belongs to the caller. Returns whether a row changed. */
export const unregisterPushToken = async (userId: number, token: string): Promise<boolean> => {
  const result = await query(
    `UPDATE push_tokens SET is_active = false, updated_at = NOW()
     WHERE token = $1 AND user_id = $2 AND is_active = true`,
    [token.trim(), userId]
  );
  return (result.rowCount ?? 0) > 0;
};

export interface PushPayload {
  title: string;
  body: string;
  data?: Record<string, string>;
}

/**
 * Delivery stub. Tokens are persisted so a sender can be plugged in later.
 * TODO: implement delivery — Expo tokens via https://exp.host/--/api/v2/push/send (plain HTTPS,
 * no SDK needed), FCM tokens via the FCM HTTP v1 API once service-account credentials are configured.
 * Also honour user_settings.notification_preferences before sending.
 */
export const sendPushToUser = async (userId: number, payload: PushPayload): Promise<{ queued: number }> => {
  const result = await query(
    'SELECT provider, COUNT(*)::int AS count FROM push_tokens WHERE user_id = $1 AND is_active = true GROUP BY provider',
    [userId]
  );
  const queued = result.rows.reduce((sum: number, row: any) => sum + Number(row.count), 0);
  if (queued > 0) {
    console.info(`[push] (stub) would send "${payload.title}" to user ${userId} on ${queued} device(s)`);
  }
  return { queued };
};
