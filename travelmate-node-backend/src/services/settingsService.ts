import { query } from '../config/db';

/** Shape used by travelmate-web (GET/PUT /api/settings/notifications). */
export const WEB_NOTIFICATION_DEFAULTS = {
  follow: true,
  message: true,
  nftCollected: true,
  mintingComplete: true,
  groupInvite: true,
  reviewHelpful: true,
  email: false,
  push: true,
};

/** Shape used by travelmate-mobile (GET/PUT /api/notifications/preferences). */
export const MOBILE_NOTIFICATION_DEFAULTS = {
  enabled: true,
  followNotifications: true,
  likeNotifications: true,
  commentNotifications: true,
  groupNotifications: true,
  nftNotifications: true,
  nearbyNotifications: true,
  marketingNotifications: false,
};

type PrefMap = Record<string, boolean>;

/** Keys that mean the same thing across web and mobile; kept in sync on write. */
const KEY_ALIASES: Array<[string, string]> = [
  ['follow', 'followNotifications'],
  ['groupInvite', 'groupNotifications'],
  ['nftCollected', 'nftNotifications'],
  ['push', 'enabled'],
];

const pickBooleans = (input: unknown, allowed: Record<string, boolean>): PrefMap => {
  const out: PrefMap = {};
  if (!input || typeof input !== 'object' || Array.isArray(input)) return out;
  for (const [key, value] of Object.entries(input as Record<string, unknown>)) {
    if (key in allowed && typeof value === 'boolean') out[key] = value;
  }
  return out;
};

const loadStored = async (userId: number): Promise<PrefMap> => {
  const result = await query('SELECT notification_preferences FROM user_settings WHERE user_id = $1', [userId]);
  const stored = result.rows[0]?.notification_preferences;
  return stored && typeof stored === 'object' ? (stored as PrefMap) : {};
};

const view = <T extends Record<string, boolean>>(stored: PrefMap, defaults: T): T => {
  const out = { ...defaults } as Record<string, boolean>;
  for (const key of Object.keys(defaults)) {
    if (typeof stored[key] === 'boolean') out[key] = stored[key];
  }
  return out as T;
};

export type NotificationPrefsVariant = 'web' | 'mobile';

const defaultsFor = (variant: NotificationPrefsVariant) =>
  variant === 'web' ? WEB_NOTIFICATION_DEFAULTS : MOBILE_NOTIFICATION_DEFAULTS;

export const getNotificationPreferences = async (userId: number, variant: NotificationPrefsVariant) =>
  view(await loadStored(userId), defaultsFor(variant));

/**
 * Partially updates preferences. Unknown keys and non-boolean values are ignored.
 * Returns the full, merged preferences in the caller's shape.
 */
export const updateNotificationPreferences = async (
  userId: number,
  variant: NotificationPrefsVariant,
  patch: unknown
) => {
  const defaults = defaultsFor(variant);
  const updates = pickBooleans(patch, defaults);
  for (const [a, b] of KEY_ALIASES) {
    if (a in updates) updates[b] = updates[a];
    else if (b in updates) updates[a] = updates[b];
  }

  const result = await query(
    `INSERT INTO user_settings (user_id, notification_preferences, created_at, updated_at)
     VALUES ($1, $2::jsonb, NOW(), NOW())
     ON CONFLICT (user_id) DO UPDATE SET
       notification_preferences = user_settings.notification_preferences || EXCLUDED.notification_preferences,
       updated_at = NOW()
     RETURNING notification_preferences`,
    [userId, JSON.stringify(updates)]
  );
  return view((result.rows[0]?.notification_preferences ?? {}) as PrefMap, defaults);
};
