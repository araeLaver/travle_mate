import { Router } from 'express';
import { authenticateOptional, authenticateToken } from '../middleware/auth';
import { rateLimit } from '../middleware/rateLimit';
import * as aiController from '../controllers/aiController';

const router = Router();

// LLM-backed endpoints cost money per call: signed-in users get a generous
// hourly quota, anonymous visitors a small trial quota.
const generationLimit = rateLimit({
  name: 'ai-gen',
  windowMs: 60 * 60 * 1000,
  maxAuthenticated: Number(process.env.AI_HOURLY_LIMIT_USER || 30),
  maxAnonymous: Number(process.env.AI_HOURLY_LIMIT_GUEST || 5),
});

router.get('/status', aiController.getStatus);
router.post('/itinerary', authenticateOptional, generationLimit, aiController.generateItinerary);
router.post('/itinerary/save', authenticateToken, aiController.saveGeneratedItinerary);
router.post('/tips', authenticateOptional, generationLimit, aiController.getTravelTips);
router.post('/personalized', authenticateOptional, generationLimit, aiController.getPersonalized);
router.post('/chat', authenticateOptional, generationLimit, aiController.chat);
// DB-only (no LLM) — not rate limited beyond normal traffic.
router.post('/places', authenticateOptional, aiController.getPlaceRecommendations);
router.get('/quick', authenticateOptional, aiController.getPlaceRecommendations);
router.get('/analysis', authenticateToken, aiController.getUserAnalysis);

export default router;
