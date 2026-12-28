import { Router } from 'express';
import * as locationController from '../controllers/locationController';

const router = Router();

// Public: travelmate-web calls this with a plain fetch (no Authorization header).
router.get('/address', locationController.getAddressFromCoords);

export default router;
