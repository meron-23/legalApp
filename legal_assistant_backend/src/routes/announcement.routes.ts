import { Router } from 'express';
import { announcementController } from '../controllers/announcements.controller';
import { authenticateToken, authorizeRoles } from '../middleware/auth.middleware';

const router = Router();

router.get('/', authenticateToken, announcementController.getAnnouncements);
router.get('/unread-count', authenticateToken, announcementController.getUnreadCount);
router.post('/:id/read', authenticateToken, announcementController.markAsRead);
router.post('/', authenticateToken, authorizeRoles('admin'), announcementController.createAnnouncement);

export default router;