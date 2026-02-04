import { Router } from 'express';
import { appointmentController } from '../controllers/appointments.controller';
import { authenticateToken, authorizeRoles } from '../middleware/auth.middleware';

const router = Router();

router.get('/', authenticateToken, appointmentController.getUserAppointments);
router.post('/', authenticateToken, appointmentController.createAppointment);
router.get('/:id', authenticateToken, appointmentController.getAppointmentDetails);
router.put('/:id/status', authenticateToken, appointmentController.updateAppointmentStatus);
router.put('/:id/response', authenticateToken, appointmentController.updateParticipantResponse);

export default router;