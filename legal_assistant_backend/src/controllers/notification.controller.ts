import { Request, Response } from 'express';
import { notificationService } from '../services/notification.service';
import { dbQuery } from '../utils/database.queries';

export const notificationController = {
  // Register device token
  registerToken: async (req: Request, res: Response) => {
    try {
      const userId = (req as any).user.userId;
      const { token, platform } = req.body;

      if (!token) {
        return res.status(400).json({
          success: false,
          message: 'Device token is required',
        });
      }

      const result = await notificationService.saveDeviceToken(userId, token, platform);

      if (result.success) {
        res.json({
          success: true,
          message: 'Device token registered successfully',
        });
      } else {
        res.status(500).json({
          success: false,
          message: 'Failed to register device token',
        });
      }
    } catch (error) {
      console.error('Register token error:', error);
      res.status(500).json({
        success: false,
        message: 'Internal server error',
      });
    }
  },

  // Unregister device token
  unregisterToken: async (req: Request, res: Response) => {
    try {
      const userId = (req as any).user.userId;
      const { token } = req.body;

      if (!token) {
        return res.status(400).json({
          success: false,
          message: 'Device token is required',
        });
      }

      await dbQuery(
        `DELETE FROM device_tokens WHERE user_id = $1 AND token = $2`,
        [userId, token]
      );

      res.json({
        success: true,
        message: 'Device token unregistered successfully',
      });
    } catch (error) {
      console.error('Unregister token error:', error);
      res.status(500).json({
        success: false,
        message: 'Internal server error',
      });
    }
  },

  // Get user notification settings
  getSettings: async (req: Request, res: Response) => {
    try {
      const userId = (req as any).user.userId;

      // Create notification_settings table if not exists
      await dbQuery(`
        CREATE TABLE IF NOT EXISTS notification_settings (
          id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
          user_id UUID REFERENCES users(id) ON DELETE CASCADE UNIQUE,
          case_updates BOOLEAN DEFAULT true,
          appointment_reminders BOOLEAN DEFAULT true,
          announcements BOOLEAN DEFAULT true,
          complaint_updates BOOLEAN DEFAULT true,
          push_notifications BOOLEAN DEFAULT true,
          email_notifications BOOLEAN DEFAULT true,
          sms_notifications BOOLEAN DEFAULT false,
          updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
        )
      `);

      const result = await dbQuery(
        `SELECT * FROM notification_settings WHERE user_id = $1`,
        [userId]
      );

      if (result.rows.length === 0) {
        // Create default settings
        await dbQuery(
          `INSERT INTO notification_settings (user_id) VALUES ($1)`,
          [userId]
        );

        const defaultResult = await dbQuery(
          `SELECT * FROM notification_settings WHERE user_id = $1`,
          [userId]
        );

        res.json({
          success: true,
          data: defaultResult.rows[0],
        });
      } else {
        res.json({
          success: true,
          data: result.rows[0],
        });
      }
    } catch (error) {
      console.error('Get notification settings error:', error);
      res.status(500).json({
        success: false,
        message: 'Internal server error',
      });
    }
  },

  // Update notification settings
  updateSettings: async (req: Request, res: Response) => {
    try {
      const userId = (req as any).user.userId;
      const settings = req.body;

      const updates: string[] = [];
      const values: any[] = [];
      let paramCount = 1;

      Object.keys(settings).forEach(key => {
        updates.push(`${key} = $${paramCount}`);
        values.push(settings[key]);
        paramCount++;
      });

      updates.push('updated_at = CURRENT_TIMESTAMP');
      values.push(userId);

      const query = `
        INSERT INTO notification_settings (user_id, ${Object.keys(settings).join(', ')})
        VALUES ($${paramCount}, ${Object.keys(settings).map((_, i) => `$${i + 1}`).join(', ')})
        ON CONFLICT (user_id) 
        DO UPDATE SET ${updates.join(', ')}
        RETURNING *
      `;

      const result = await dbQuery(query, [...values, userId]);

      res.json({
        success: true,
        message: 'Notification settings updated',
        data: result.rows[0],
      });
    } catch (error) {
      console.error('Update notification settings error:', error);
      res.status(500).json({
        success: false,
        message: 'Internal server error',
      });
    }
  },
};