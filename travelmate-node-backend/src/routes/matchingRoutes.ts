import { Router } from 'express';
import * as matchingController from '../controllers/matchingController';
import { authenticateOptional, authenticateToken } from '../middleware/auth';

const router = Router();

// Recommendations (supports both authenticated and guest browsing)
router.get('/recommendations', authenticateOptional, matchingController.getRecommendations);

// Mobile MatchingScreen tabs (?type=received|sent|active)
router.get('/', authenticateToken, matchingController.getMatches);

// Match history (ACCEPTED / COMPLETED)
router.get('/history', authenticateToken, matchingController.getMatchHistory);

// Web paginated request lists & pending count
router.get('/requests/received', authenticateToken, matchingController.getReceivedRequests);
router.get('/requests/sent', authenticateToken, matchingController.getSentRequests);
router.get('/requests/pending/count', authenticateToken, matchingController.getPendingCount);

// Send match request (web uses /requests, mobile uses /request)
router.post('/requests', authenticateToken, matchingController.createMatchRequest);
router.post('/request', authenticateToken, matchingController.createMatchRequest);

// Web respond & cancel endpoints
router.put('/requests/:requestId/respond', authenticateToken, matchingController.respondToMatchRequest);
router.delete('/requests/:requestId', authenticateToken, matchingController.cancelMatchRequest);

// Mobile action endpoints
router.post('/:requestId/accept', authenticateToken, matchingController.acceptMatchRequest);
router.post('/:requestId/reject', authenticateToken, matchingController.rejectMatchRequest);
router.post('/:requestId/complete', authenticateToken, matchingController.completeMatchRequest);
router.post('/:requestId/cancel', authenticateToken, matchingController.cancelMatchRequest);

export default router;
