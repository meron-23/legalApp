import { Router } from 'express';
import { complaintController } from '../controllers/complaints.controller';
import { authenticateToken, authorizeRoles } from '../middleware/auth.middleware';
import { upload } from '../middleware/upload.middleware';

const router = Router();

router.post('/', authenticateToken, complaintController.createComplaint);
router.get('/', authenticateToken, complaintController.getUserComplaints);
router.get('/:id', authenticateToken, complaintController.getComplaintDetails);
router.put('/:id', authenticateToken, authorizeRoles('admin', 'court_staff'), complaintController.updateComplaint);
router.post('/:id/attachments', authenticateToken, upload.single('file'), complaintController.addAttachment);

export default router;