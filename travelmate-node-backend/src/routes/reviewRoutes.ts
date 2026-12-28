/**
 * Review routes — mounted at /api because they span several resource prefixes:
 *   /locations/:locationId/reviews   location reviews (web locationReviewService)
 *   /users/:userId/reviews           location reviews written by a user
 *   /reviews                         companion reviews (web travelReviewService, mobile ReviewScreen)
 *   /reviews/:reviewId               single location review
 */
import { Router } from 'express';
import * as reviewController from '../controllers/reviewController';
import { authenticateOptional, authenticateToken } from '../middleware/auth';

const router = Router();

// Location reviews (collection based)
router.get('/locations/:locationId/reviews', authenticateOptional, reviewController.getLocationReviews);
router.post('/locations/:locationId/reviews', authenticateToken, reviewController.createLocationReview);
router.get('/locations/:locationId/reviews/stats', authenticateOptional, reviewController.getLocationReviewStats);
router.get('/users/:userId/reviews', authenticateOptional, reviewController.getUserLocationReviews);

// Companion (travel) reviews — static routes MUST be registered before /reviews/:reviewId
router.post('/reviews', authenticateToken, reviewController.createTravelReview);
router.get('/reviews/user/:userId', authenticateOptional, reviewController.getTravelReviewsForUser);
router.get('/reviews/match/:matchId', authenticateToken, reviewController.getTravelReviewsForMatch);

// Single location review
router.get('/reviews/:reviewId', authenticateOptional, reviewController.getLocationReview);
router.put('/reviews/:reviewId', authenticateToken, reviewController.updateLocationReview);
router.delete('/reviews/:reviewId', authenticateToken, reviewController.deleteLocationReview);
router.post('/reviews/:reviewId/helpful', authenticateToken, reviewController.toggleHelpful);

export default router;
