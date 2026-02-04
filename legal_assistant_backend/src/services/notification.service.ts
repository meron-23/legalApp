import { dbQuery } from '../utils/database.queries';
import { firebaseService } from './firebase.service';

export const notificationService = {
  // Save device token
  saveDeviceToken: async (userId: string, token: string, platform: string) => {
    try {
      // Create device_tokens table first
      await dbQuery(`
        CREATE TABLE IF NOT EXISTS device_tokens (
          id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
          user_id UUID REFERENCES users(id) ON DELETE CASCADE,
          token TEXT NOT NULL,
          platform VARCHAR(50),
          last_active TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
          created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
          UNIQUE(user_id, token)
        )
      `);

      await dbQuery(
        `INSERT INTO device_tokens (user_id, token, platform, last_active)
         VALUES ($1, $2, $3, CURRENT_TIMESTAMP)
         ON CONFLICT (user_id, token) 
         DO UPDATE SET last_active = CURRENT_TIMESTAMP, platform = EXCLUDED.platform`,
        [userId, token, platform]
      );

      return { success: true };
    } catch (error) {
      console.error('Save device token error:', error);
      return { success: false, error };
    }
  },

  // Send case update notification
  sendCaseUpdateNotification: async (caseId: string, title: string, message: string) => {
    try {
      // Get all users associated with the case
      const usersResult = await dbQuery(
        `SELECT DISTINCT u.id 
         FROM cases c
         LEFT JOIN case_parties cp ON c.id = cp.case_id
         LEFT JOIN users u ON c.created_by = u.id OR u.full_name = cp.party_name
         WHERE c.id = $1 AND u.id IS NOT NULL`,
        [caseId]
      );

      const userIds = usersResult.rows.map(row => row.id);
      
      if (userIds.length === 0) return;

      // Get device tokens for these users
      const tokensResult = await dbQuery(
        `SELECT token FROM device_tokens WHERE user_id = ANY($1)`,
        [userIds]
      );

      const tokens = tokensResult.rows.map(row => row.token);
      
      if (tokens.length === 0) return;

      // Send notifications
      await firebaseService.sendNotificationToMultiple(
        tokens,
        title,
        message,
        {
          type: 'case_update',
          caseId: caseId,
          click_action: 'FLUTTER_NOTIFICATION_CLICK',
        }
      );
    } catch (error) {
      console.error('Send case update notification error:', error);
    }
  },

  // Send appointment reminder
  sendAppointmentReminder: async (appointmentId: string) => {
    try {
      const appointmentResult = await dbQuery(
        `SELECT a.title, a.appointment_date, a.start_time, a.location,
                json_agg(ap.user_id) as participant_ids
         FROM appointments a
         LEFT JOIN appointment_participants ap ON a.id = ap.appointment_id
         WHERE a.id = $1
         GROUP BY a.id`,
        [appointmentId]
      );

      if (appointmentResult.rows.length === 0) return;

      const appointment = appointmentResult.rows[0];
      const participantIds = appointment.participant_ids.filter((id: null) => id !== null);
        if (participantIds.length === 0) return;
      // Get device tokens
      const tokensResult = await dbQuery(
        `SELECT token FROM device_tokens WHERE user_id = ANY($1)`,
        [participantIds]
      );

      const tokens = tokensResult.rows.map(row => row.token);
      
      if (tokens.length === 0) return;

      const title = 'Appointment Reminder';
      const message = `You have an appointment: ${appointment.title} at ${appointment.start_time}`;

      await firebaseService.sendNotificationToMultiple(
        tokens,
        title,
        message,
        {
          type: 'appointment_reminder',
          appointmentId: appointmentId,
          click_action: 'FLUTTER_NOTIFICATION_CLICK',
        }
      );
    } catch (error) {
      console.error('Send appointment reminder error:', error);
    }
  },

  // Send announcement notification
  sendAnnouncementNotification: async (announcementId: string) => {
    try {
      const announcementResult = await dbQuery(
        `SELECT a.title, a.content 
         FROM announcements a 
         WHERE a.id = $1`,
        [announcementId]
      );

      if (announcementResult.rows.length === 0) return;

      const announcement = announcementResult.rows[0];

      // Get all device tokens
      const tokensResult = await dbQuery(
        `SELECT token FROM device_tokens`
      );

      const tokens = tokensResult.rows.map(row => row.token);
      
      if (tokens.length === 0) return;

      const title = 'New Announcement';
      const message = announcement.title;

      await firebaseService.sendNotificationToMultiple(
        tokens,
        title,
        message,
        {
          type: 'announcement',
          announcementId: announcementId,
          click_action: 'FLUTTER_NOTIFICATION_CLICK',
        }
      );
    } catch (error) {
      console.error('Send announcement notification error:', error);
    }
  },
};