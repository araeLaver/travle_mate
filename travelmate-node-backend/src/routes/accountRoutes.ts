import { Router } from 'express';
import notificationRoutes from './notificationRoutes';
import pushRoutes from './pushRoutes';
import settingsRoutes from './settingsRoutes';
import locationRoutes from './locationRoutes';
import conversationRoutes from './conversationRoutes';

/**
 * Account-scoped APIs, mounted once at /api in index.ts:
 * /notifications, /push, /settings, /location, /conversations, /messages
 */
const router = Router();

router.use('/notifications', notificationRoutes);
router.use('/push', pushRoutes);
router.use('/settings', settingsRoutes);
router.use('/location', locationRoutes);
router.use('/', conversationRoutes);

export default router;
