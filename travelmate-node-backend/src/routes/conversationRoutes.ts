import { Router } from 'express';
import * as conversationController from '../controllers/conversationController';
import { authenticateToken } from '../middleware/auth';

// Mounted at /api (paths are /conversations and /messages, matching travelmate-web).
const router = Router();

router.post('/conversations', authenticateToken, conversationController.startConversation);
router.get('/conversations', authenticateToken, conversationController.getMyConversations);
router.get('/messages', authenticateToken, conversationController.getMessages);
router.post('/messages', authenticateToken, conversationController.sendMessage);
router.put('/messages/:conversationId/read', authenticateToken, conversationController.markConversationRead);

export default router;
