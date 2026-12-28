import { Router } from 'express';
import * as achievementController from '../controllers/achievementController';
import { authenticateOptional, authenticateToken } from '../middleware/auth';

const router = Router();

router.get('/', authenticateOptional, achievementController.getAllAchievements);
router.get('/type/:type', authenticateOptional, achievementController.getAchievementsByType);
router.get('/my', authenticateToken, achievementController.getMyAchievements);
router.get('/my/completed', authenticateToken, achievementController.getCompletedAchievements); // legacy Spring path
router.get('/completed', authenticateToken, achievementController.getCompletedAchievements);
router.get('/stats', authenticateToken, achievementController.getAchievementStats);

export default router;
