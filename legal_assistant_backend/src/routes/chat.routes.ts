import { Router } from 'express';
import { chatController } from '../controllers/chat.controller';
import { authenticateToken, authorizeRoles } from '../middleware/auth.middleware';

const router = Router();

router.post('/start', authenticateToken, chatController.startSession);
router.post('/message', authenticateToken, chatController.sendMessage);
router.get('/sessions', authenticateToken, chatController.getUserSessions);
router.get('/:sessionId/history', authenticateToken, chatController.getChatHistory);
router.post('/:sessionId/end', authenticateToken, chatController.endSession);
router.post('/faq', authenticateToken, authorizeRoles('admin'), chatController.addFAQ);
router.get('/faq/search', authenticateToken, chatController.searchFAQs);

export default router;