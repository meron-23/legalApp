import { Request, Response } from 'express';
import { dbQuery } from '../utils/database.queries';

export const appointmentController = {
  // Get user appointments
  getUserAppointments: async (req: Request, res: Response) => {
    try {
      const userId = (req as any).user.userId;
      const { status, dateFrom, dateTo, type, page = 1, limit = 20 } = req.query;
      const offset = (Number(page) - 1) * Number(limit);

      const query = `
        SELECT 
          a.id,
          a.title,
          a.description,
          a.appointment_type,
          a.appointment_date,
          a.start_time,
          a.end_time,
          a.location,
          a.status,
          b.bench_name,
          cl.level_name as court_level,
          c.case_number,
          c.case_title,
          json_agg(
            json_build_object(
              'user_id', ap.user_id,
              'full_name', u.full_name,
              'email', u.email,
              'participant_type', ap.participant_type,
              'status', ap.status
            )
          ) FILTER (WHERE ap.user_id IS NOT NULL) as participants
        FROM appointments a
        LEFT JOIN benches b ON a.bench_id = b.id
        LEFT JOIN court_levels cl ON b.court_level_id = cl.id
        LEFT JOIN cases c ON a.case_id = c.id
        LEFT JOIN appointment_participants ap ON a.id = ap.appointment_id
        LEFT JOIN users u ON ap.user_id = u.id
        WHERE EXISTS (
          SELECT 1 FROM appointment_participants ap2 
          WHERE ap2.appointment_id = a.id AND ap2.user_id = $1
        )
        AND ($2::text IS NULL OR a.status = $2)
        AND ($3::date IS NULL OR a.appointment_date >= $3)
        AND ($4::date IS NULL OR a.appointment_date <= $4)
        AND ($5::text IS NULL OR a.appointment_type = $5)
        GROUP BY a.id, b.bench_name, cl.level_name, c.case_number, c.case_title
        ORDER BY a.appointment_date, a.start_time
        LIMIT $6 OFFSET $7
      `;

      const result = await dbQuery(query, [
        userId,
        status || null,
        dateFrom || null,
        dateTo || null,
        type || null,
        limit,
        offset,
      ]);

      res.json({
        success: true,
        data: result.rows,
      });
    } catch (error) {
      console.error('Get appointments error:', error);
      res.status(500).json({
        success: false,
        message: 'Internal server error',
      });
    }
  },

  // Create appointment
  createAppointment: async (req: Request, res: Response) => {
    try {
      const userId = (req as any).user.userId;
      const {
        title,
        description,
        appointment_type,
        appointment_date,
        start_time,
        end_time,
        bench_id,
        case_id,
        location,
        participant_ids,
      } = req.body;

      // Validate time
      if (start_time >= end_time) {
        return res.status(400).json({
          success: false,
          message: 'End time must be after start time',
        });
      }

      // Create appointment
      const appointmentResult = await dbQuery(
        `INSERT INTO appointments (
          title, description, appointment_type, appointment_date,
          start_time, end_time, bench_id, case_id, location, created_by
        ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10)
        RETURNING *`,
        [
          title,
          description,
          appointment_type,
          appointment_date,
          start_time,
          end_time,
          bench_id || null,
          case_id || null,
          location,
          userId,
        ]
      );

      const appointment = appointmentResult.rows[0];

      // Add participants
      if (participant_ids && Array.isArray(participant_ids)) {
        for (const participantId of participant_ids) {
          await dbQuery(
            `INSERT INTO appointment_participants (
              appointment_id, user_id, participant_type, status
            ) VALUES ($1, $2, $3, $4)`,
            [appointment.id, participantId, 'invited', 'invited']
          );
        }
      }

      // Add creator as participant
      await dbQuery(
        `INSERT INTO appointment_participants (
          appointment_id, user_id, participant_type, status
        ) VALUES ($1, $2, $3, $4)`,
        [appointment.id, userId, 'organizer', 'accepted']
      );

      res.status(201).json({
        success: true,
        message: 'Appointment created successfully',
        data: appointment,
      });
    } catch (error) {
      console.error('Create appointment error:', error);
      res.status(500).json({
        success: false,
        message: 'Internal server error',
      });
    }
  },

  // Update appointment status
  updateAppointmentStatus: async (req: Request, res: Response) => {
    try {
      const userId = (req as any).user.userId;
      const { id } = req.params;
      const { status } = req.body;

      // Check if user is participant
      const participantCheck = await dbQuery(
        `SELECT 1 FROM appointment_participants 
         WHERE appointment_id = $1 AND user_id = $2`,
        [id, userId]
      );

      if (participantCheck.rows.length === 0) {
        return res.status(403).json({
          success: false,
          message: 'Not authorized to update this appointment',
        });
      }

      const result = await dbQuery(
        `UPDATE appointments 
         SET status = $1, updated_at = CURRENT_TIMESTAMP 
         WHERE id = $2 
         RETURNING *`,
        [status, id]
      );

      if (result.rows.length === 0) {
        return res.status(404).json({
          success: false,
          message: 'Appointment not found',
        });
      }

      res.json({
        success: true,
        message: 'Appointment status updated',
        data: result.rows[0],
      });
    } catch (error) {
      console.error('Update appointment error:', error);
      res.status(500).json({
        success: false,
        message: 'Internal server error',
      });
    }
  },

  // Update participant response
  updateParticipantResponse: async (req: Request, res: Response) => {
    try {
      const userId = (req as any).user.userId;
      const { id } = req.params;
      const { status, response_note } = req.body;

      const result = await dbQuery(
        `UPDATE appointment_participants 
         SET status = $1, response_note = $2, updated_at = CURRENT_TIMESTAMP 
         WHERE appointment_id = $3 AND user_id = $4 
         RETURNING *`,
        [status, response_note, id, userId]
      );

      if (result.rows.length === 0) {
        return res.status(404).json({
          success: false,
          message: 'Participant not found',
        });
      }

      res.json({
        success: true,
        message: 'Response updated',
        data: result.rows[0],
      });
    } catch (error) {
      console.error('Update participant error:', error);
      res.status(500).json({
        success: false,
        message: 'Internal server error',
      });
    }
  },

  // Get appointment details
  getAppointmentDetails: async (req: Request, res: Response) => {
    try {
      const { id } = req.params;

      const query = `
        SELECT 
          a.*,
          b.bench_name,
          cl.level_name as court_level,
          c.case_number,
          c.case_title,
          u.full_name as created_by_name,
          json_agg(
            json_build_object(
              'user_id', ap.user_id,
              'full_name', u2.full_name,
              'email', u2.email,
              'participant_type', ap.participant_type,
              'status', ap.status,
              'response_note', ap.response_note
            )
          ) FILTER (WHERE ap.user_id IS NOT NULL) as participants
        FROM appointments a
        LEFT JOIN benches b ON a.bench_id = b.id
        LEFT JOIN court_levels cl ON b.court_level_id = cl.id
        LEFT JOIN cases c ON a.case_id = c.id
        LEFT JOIN users u ON a.created_by = u.id
        LEFT JOIN appointment_participants ap ON a.id = ap.appointment_id
        LEFT JOIN users u2 ON ap.user_id = u2.id
        WHERE a.id = $1
        GROUP BY a.id, b.bench_name, cl.level_name, c.case_number, 
                 c.case_title, u.full_name
      `;

      const result = await dbQuery(query, [id]);

      if (result.rows.length === 0) {
        return res.status(404).json({
          success: false,
          message: 'Appointment not found',
        });
      }

      res.json({
        success: true,
        data: result.rows[0],
      });
    } catch (error) {
      console.error('Get appointment details error:', error);
      res.status(500).json({
        success: false,
        message: 'Internal server error',
      });
    }
  },
};