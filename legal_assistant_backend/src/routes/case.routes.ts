import { Router } from 'express';
import { caseController } from '../controllers/cases.controller';
import { authenticateToken } from '../middleware/auth.middleware';
import { upload } from '../middleware/upload.middleware';



const router = Router();

router.get('/search', authenticateToken, caseController.searchCases);
router.get('/user-cases', authenticateToken, caseController.getUserCases);
router.get('/:id', authenticateToken, caseController.getCaseDetails);
router.post('/favorites', authenticateToken, caseController.addToFavorites);
router.get('/favorites/list', authenticateToken, caseController.getFavorites);
router.post('/:id/documents', authenticateToken, upload.single('file'), caseController.addDocument);
router.get('/:id/documents', authenticateToken, caseController.getDocuments);

export default router;