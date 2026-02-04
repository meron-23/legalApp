import { Request, Response } from 'express';
import { dbQuery } from '../utils/database.queries';

export const announcementController = {
  // Get announcements for user
  getAnnouncements: async (req: Request, res: Response) => {
    try {
      const userId = (req as any).user.userId;
      const { type, priority, unreadOnly, page = 1, limit = 20 } = req.query;
      const offset = (Number(page) - 1) * Number(limit);

      const query = `
        SELECT 
          a.*,
          u.full_name as created_by_name,
          ar.read_status,
          ar.read_at
        FROM announcements a
        JOIN users u ON a.created_by = u.id
        LEFT JOIN announcement_recipients ar ON a.id = ar.announcement_id AND ar.user_id = $1
        WHERE a.is_published = true
          AND (a.expiry_date IS NULL OR a.expiry_date >= CURRENT_DATE)
          AND ($2::text IS NULL OR a.announcement_type = $2)
          AND ($3::text IS NULL OR a.priority = $3)
          AND ($4::boolean IS NULL OR ar.read_status = false)
        ORDER BY 
          CASE a.priority 
            WHEN 'urgent' THEN 1
            WHEN 'high' THEN 2
            WHEN 'normal' THEN 3
            WHEN 'low' THEN 4
          END,
          a.publish_date DESC
        LIMIT $5 OFFSET $6
      `;

      const result = await dbQuery(query, [
        userId,
        type || null,
        priority || null,
        unreadOnly === 'true' ? false : null,
        limit,
        offset,
      ]);

      const countQuery = `
        SELECT COUNT(*) as total 
        FROM announcements a
        LEFT JOIN announcement_recipients ar ON a.id = ar.announcement_id AND ar.user_id = $1
        WHERE a.is_published = true
          AND (a.expiry_date IS NULL OR a.expiry_date >= CURRENT_DATE)
          AND ($2::text IS NULL OR a.announcement_type = $2)
          AND ($3::text IS NULL OR a.priority = $3)
          AND ($4::boolean IS NULL OR ar.read_status = false)
      `;

      const countResult = await dbQuery(countQuery, [
        userId,
        type || null,
        priority || null,
        unreadOnly === 'true' ? false : null,
      ]);

      res.json({
        success: true,
        data: result.rows,
        pagination: {
          page: Number(page),
          limit: Number(limit),
          total: parseInt(countResult.rows[0].total),
          totalPages: Math.ceil(parseInt(countResult.rows[0].total) / Number(limit)),
        },
      });
    } catch (error) {
      console.error('Get announcements error:', error);
      res.status(500).json({
        success: false,
        message: 'Internal server error',
      });
    }
  },

  // Mark announcement as read
  markAsRead: async (req: Request, res: Response) => {
    try {
      const userId = (req as any).user.userId;
      const { id } = req.params;

      // Check if announcement exists and is published
      const announcementCheck = await dbQuery(
        `SELECT 1 FROM announcements 
         WHERE id = $1 AND is_published = true 
         AND (expiry_date IS NULL OR expiry_date >= CURRENT_DATE)`,
        [id]
      );

      if (announcementCheck.rows.length === 0) {
        return res.status(404).json({
          success: false,
          message: 'Announcement not found or expired',
        });
      }

      // Insert or update recipient status
      const result = await dbQuery(
        `INSERT INTO announcement_recipients (announcement_id, user_id, read_status, read_at)
         VALUES ($1, $2, true, CURRENT_TIMESTAMP)
         ON CONFLICT (announcement_id, user_id) 
         DO UPDATE SET read_status = true, read_at = CURRENT_TIMESTAMP
         RETURNING *`,
        [id, userId]
      );

      res.json({
        success: true,
        message: 'Announcement marked as read',
        data: result.rows[0],
      });
    } catch (error) {
      console.error('Mark as read error:', error);
      res.status(500).json({
        success: false,
        message: 'Internal server error',
      });
    }
  },

  // Create announcement (admin only)
  createAnnouncement: async (req: Request, res: Response) => {
    try {
      const userId = (req as any).user.userId;
      const {
        title,
        content,
        announcement_type,
        priority,
        publish_date,
        expiry_date,
        is_published,
        recipient_types,
      } = req.body;

      // Check if user is admin
      const userCheck = await dbQuery(
        `SELECT user_type FROM users WHERE id = $1`,
        [userId]
      );

      if (userCheck.rows[0]?.user_type !== 'admin') {
        return res.status(403).json({
          success: false,
          message: 'Only admins can create announcements',
        });
      }

      const result = await dbQuery(
        `INSERT INTO announcements (
          title, content, announcement_type, priority,
          publish_date, expiry_date, is_published, created_by
        ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8)
        RETURNING *`,
        [
          title,
          content,
          announcement_type,
          priority,
          publish_date || new Date().toISOString().split('T')[0],
          expiry_date,
          is_published !== false,
          userId,
        ]
      );

      const announcement = result.rows[0];

      // Add recipients if specified
      if (recipient_types && Array.isArray(recipient_types)) {
        // Get users of specified types
        const usersQuery = `
          SELECT id FROM users 
          WHERE user_type = ANY($1) AND is_active = true
        `;
        
        const usersResult = await dbQuery(usersQuery, [recipient_types]);
        
        // Add each user as recipient
        for (const user of usersResult.rows) {
          await dbQuery(
            `INSERT INTO announcement_recipients (announcement_id, user_id)
             VALUES ($1, $2)`,
            [announcement.id, user.id]
          );
        }
      }

      res.status(201).json({
        success: true,
        message: 'Announcement created successfully',
        data: announcement,
      });
    } catch (error) {
      console.error('Create announcement error:', error);
      res.status(500).json({
        success: false,
        message: 'Internal server error',
      });
    }
  },

  // Get unread count
  getUnreadCount: async (req: Request, res: Response) => {
    try {
      const userId = (req as any).user.userId;

      const query = `
        SELECT COUNT(*) as unread_count
        FROM announcements a
        LEFT JOIN announcement_recipients ar ON a.id = ar.announcement_id AND ar.user_id = $1
        WHERE a.is_published = true
          AND (a.expiry_date IS NULL OR a.expiry_date >= CURRENT_DATE)
          AND (ar.read_status = false OR ar.read_status IS NULL)
      `;

      const result = await dbQuery(query, [userId]);

      res.json({
        success: true,
        data: {
          unread_count: parseInt(result.rows[0].unread_count),
        },
      });
    } catch (error) {
      console.error('Get unread count error:', error);
      res.status(500).json({
        success: false,
        message: 'Internal server error',
      });
    }
  },
};