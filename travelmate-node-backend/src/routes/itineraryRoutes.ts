import { Router } from 'express';
import * as itineraryController from '../controllers/itineraryController';
import { authenticateOptional, authenticateToken } from '../middleware/auth';

const router = Router();

// Static routes MUST come before /:id
router.get('/popular', authenticateOptional, itineraryController.getPopularItineraries);
router.get('/public', authenticateOptional, itineraryController.getPublicItineraries);
router.get('/search', authenticateOptional, itineraryController.getPublicItineraries);
router.get('/my', authenticateToken, itineraryController.getMyItineraries);
router.get('/share/:shareCode', authenticateOptional, itineraryController.getItineraryByShareCode);

router.get('/', authenticateOptional, itineraryController.getItineraries);
router.post('/', authenticateToken, itineraryController.createItinerary);
router.get('/:id', authenticateOptional, itineraryController.getItineraryById);

export default router;
