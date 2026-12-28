import { Response } from 'express';
import { AuthRequest } from '../middleware/auth';
import { getNotificationPreferences, updateNotificationPreferences } from '../services/settingsService';
import { getAuthUserId, sendError } from '../utils/requestHelpers';

// GET /api/settings/notifications
export const getNotificationSettings = async (req: AuthRequest, res: Response) => {
  const userId = getAuthUserId(req);
  if (userId === null) return sendError(res, 401, 'Authentication required');
  try {
    return res.json(await getNotificationPreferences(userId, 'web'));
  } catch (error) {
    console.error('Get notification settings error:', error);
    return sendError(res, 500, 'Server error fetching notification settings');
  }
};

// PUT /api/settings/notifications  body: Partial<NotificationPreferences>
export const updateNotificationSettings = async (req: AuthRequest, res: Response) => {
  const userId = getAuthUserId(req);
  if (userId === null) return sendError(res, 401, 'Authentication required');
  if (!req.body || typeof req.body !== 'object' || Array.isArray(req.body)) {
    return sendError(res, 400, 'Body must be an object of boolean preferences');
  }
  try {
    return res.json(await updateNotificationPreferences(userId, 'web', req.body));
  } catch (error) {
    console.error('Update notification settings error:', error);
    return sendError(res, 500, 'Server error updating notification settings');
  }
};
