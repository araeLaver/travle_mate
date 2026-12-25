import { Router } from 'express';
import * as chatController from '../controllers/chatController';
import { authenticateToken } from '../middleware/auth';

const router = Router();

// Chat rooms
router.get('/rooms', authenticateToken, chatController.getChatRooms);
router.post('/rooms', authenticateToken, chatController.createChatRoom);
router.get('/rooms/:roomId', authenticateToken, chatController.getChatRoomById);

// Room messages & read tracking
router.get('/rooms/:roomId/messages', authenticateToken, chatController.getRoomMessages);
router.post('/rooms/:roomId/messages', authenticateToken, chatController.sendRoomMessage);
router.post('/rooms/:roomId/read', authenticateToken, chatController.markRoomAsRead);
router.get('/rooms/:roomId/unread-count', authenticateToken, chatController.getRoomUnreadCount);

// Soft-delete own message
router.delete('/messages/:messageId', authenticateToken, chatController.deleteMessage);

export default router;
