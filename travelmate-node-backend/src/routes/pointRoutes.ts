import { Router } from 'express';
import * as pointController from '../controllers/pointController';
import { authenticateOptional, authenticateToken } from '../middleware/auth';

const router = Router();

router.get('/balance', authenticateToken, pointController.getBalance);
router.get('/transactions', authenticateToken, pointController.getTransactions);
router.get('/transactions/type/:type', authenticateToken, pointController.getTransactionsByType);
router.post('/transfer', authenticateToken, pointController.transferPoints);
router.get('/leaderboard', authenticateOptional, pointController.getLeaderboard);
router.get('/leaderboard/season', authenticateOptional, pointController.getSeasonLeaderboard);
router.get('/my-rank', authenticateToken, pointController.getMyRank);
router.get('/rank', authenticateToken, pointController.getMyRank); // legacy Spring path

export default router;
