import { Router } from 'express';
import * as pushController from '../controllers/pushController';
import { authenticateToken } from '../middleware/auth';

const router = Router();
router.use(authenticateToken);

router.post('/register', pushController.register);
router.post('/unregister', pushController.unregister);
router.post('/subscribe/:topic', pushController.subscribe);
router.delete('/subscribe/:topic', pushController.unsubscribe);

export default router;
