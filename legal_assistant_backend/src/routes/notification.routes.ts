import { Router } from 'express';
import { notificationController } from '../controllers/notification.controller';
import { authenticateToken } from '../middleware/auth.middleware';

const router = Router();

router.post('/register-token', authenticateToken, notificationController.registerToken);
router.post('/unregister-token', authenticateToken, notificationController.unregisterToken);
router.get('/settings', authenticateToken, notificationController.getSettings);
router.put('/settings', authenticateToken, notificationController.updateSettings);

export default router;