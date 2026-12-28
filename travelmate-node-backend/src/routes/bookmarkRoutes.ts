import { Router } from 'express';
import * as bookmarkController from '../controllers/bookmarkController';
import { authenticateToken } from '../middleware/auth';

const router = Router();

// All bookmark endpoints are user-specific.
router.use(authenticateToken);

// Static routes MUST be registered before /:bookmarkId
router.get('/', bookmarkController.getMyBookmarks);
router.post('/', bookmarkController.createBookmark);
router.post('/toggle', bookmarkController.toggleBookmark);
router.get('/status', bookmarkController.getBookmarkStatus);
router.post('/status/batch', bookmarkController.getBatchBookmarkStatus);
router.get('/stats', bookmarkController.getBookmarkStats);
router.put('/folders/rename', bookmarkController.renameFolder);
router.get('/type/:targetType', bookmarkController.getBookmarksByType);
router.get('/folder/:folderName', bookmarkController.getBookmarksByFolder);

router.put('/:bookmarkId', bookmarkController.updateBookmark);
router.delete('/:bookmarkId', bookmarkController.deleteBookmark);

export default router;
