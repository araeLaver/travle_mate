import { Router } from 'express';
import * as notificationController from '../controllers/notificationController';
import { authenticateToken } from '../middleware/auth';

const router = Router();
router.use(authenticateToken);

// Static routes MUST be registered before /:id
router.get('/', notificationController.listNotifications);
router.get('/unread', notificationController.listUnreadNotifications);
router.get('/unread/count', notificationController.getUnreadCount); // web
router.get('/unread-count', notificationController.getUnreadCount); // mobile
router.post('/read', notificationController.markManyAsRead);
router.post('/read/all', notificationController.markAllAsRead); // web
router.patch('/read-all', notificationController.markAllAsRead); // mobile
router.get('/preferences', notificationController.getMobilePreferences); // mobile
router.put('/preferences', notificationController.updateMobilePreferences); // mobile
router.post('/register-device', notificationController.registerDevice); // mobile (Expo push token)
router.delete('/unregister-device', notificationController.unregisterDevice); // mobile

// Parameterized
router.patch('/:id/read', notificationController.markAsRead);
router.post('/:id/read', notificationController.markAsRead);
router.delete('/:id', notificationController.deleteNotification);

export default router;
