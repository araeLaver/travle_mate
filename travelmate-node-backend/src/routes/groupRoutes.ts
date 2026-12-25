import { Router } from 'express';
import * as groupController from '../controllers/groupController';
import { authenticateOptional, authenticateToken } from '../middleware/auth';

const router = Router();

// Static routes MUST be registered before /:groupId
router.get('/', authenticateOptional, groupController.getGroups);
router.post('/', authenticateToken, groupController.createGroup);
router.get('/public', authenticateOptional, groupController.getPublicGroups);
router.get('/my', authenticateToken, groupController.getMyGroups);
router.get('/my-groups', authenticateToken, groupController.getMyGroups);
router.get('/unread-counts', authenticateToken, groupController.getUnreadCounts);

// Parameterized group routes
router.get('/:groupId', authenticateOptional, groupController.getGroupById);
router.post('/:groupId/join', authenticateToken, groupController.joinGroup);
router.post('/:groupId/leave', authenticateToken, groupController.leaveGroup);
router.delete('/:groupId/leave', authenticateToken, groupController.leaveGroup);
router.get('/:groupId/members', authenticateOptional, groupController.getGroupMembers);
router.get('/:groupId/messages', authenticateToken, groupController.getGroupMessages);
router.post('/:groupId/messages', authenticateToken, groupController.sendGroupMessage);
router.post('/:groupId/messages/read', authenticateToken, groupController.markGroupMessagesRead);

export default router;
