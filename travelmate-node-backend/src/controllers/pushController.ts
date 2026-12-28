import { Response } from 'express';
import { query } from '../config/db';
import { AuthRequest } from '../middleware/auth';
import { isValidPushToken, registerPushToken, unregisterPushToken } from '../services/pushService';
import { getAuthUserId, sendError } from '../utils/requestHelpers';

const TOPIC_PATTERN = /^[A-Za-z0-9\-_.~%]{1,100}$/;

const requireUser = (req: AuthRequest, res: Response): number | null => {
  const userId = getAuthUserId(req);
  if (userId === null) sendError(res, 401, 'Authentication required');
  return userId;
};

// POST /api/push/register  body: { token, deviceType, deviceModel?, osVersion?, appVersion? }
export const register = async (req: AuthRequest, res: Response) => {
  const userId = requireUser(req, res);
  if (userId === null) return;
  const body = (req.body ?? {}) as Record<string, unknown>;
  if (!isValidPushToken(body.token)) return sendError(res, 400, 'Valid push token is required');
  try {
    return res.json(await registerPushToken(userId, { ...body, token: body.token }));
  } catch (error) {
    console.error('Push register error:', error);
    return sendError(res, 500, 'Server error registering push token');
  }
};

// POST /api/push/unregister  body: { token }
export const unregister = async (req: AuthRequest, res: Response) => {
  const userId = requireUser(req, res);
  if (userId === null) return;
  const token = (req.body ?? {}).token;
  if (!isValidPushToken(token)) return sendError(res, 400, 'Valid push token is required');
  try {
    const deactivated = await unregisterPushToken(userId, token);
    return res.json({ success: true, deactivated });
  } catch (error) {
    console.error('Push unregister error:', error);
    return sendError(res, 500, 'Server error unregistering push token');
  }
};

// POST /api/push/subscribe/:topic
export const subscribe = async (req: AuthRequest, res: Response) => {
  const userId = requireUser(req, res);
  if (userId === null) return;
  const topic = String(req.params.topic ?? '');
  if (!TOPIC_PATTERN.test(topic)) return sendError(res, 400, 'Invalid topic name');
  try {
    await query(
      `INSERT INTO push_topic_subscriptions (user_id, topic) VALUES ($1, $2)
       ON CONFLICT (user_id, topic) DO NOTHING`,
      [userId, topic]
    );
    return res.json({ topic, subscribed: true });
  } catch (error) {
    console.error('Push subscribe error:', error);
    return sendError(res, 500, 'Server error subscribing to topic');
  }
};

// DELETE /api/push/subscribe/:topic
export const unsubscribe = async (req: AuthRequest, res: Response) => {
  const userId = requireUser(req, res);
  if (userId === null) return;
  const topic = String(req.params.topic ?? '');
  if (!TOPIC_PATTERN.test(topic)) return sendError(res, 400, 'Invalid topic name');
  try {
    await query('DELETE FROM push_topic_subscriptions WHERE user_id = $1 AND topic = $2', [userId, topic]);
    return res.json({ topic, subscribed: false });
  } catch (error) {
    console.error('Push unsubscribe error:', error);
    return sendError(res, 500, 'Server error unsubscribing from topic');
  }
};
