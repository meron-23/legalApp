import { Request, Response } from 'express';
import { dbQuery } from '../utils/database.queries';

// Extend Express Request type to include 'file' property for file uploads
declare global {
  namespace Express {
    interface Request {
      file?: Express.Multer.File;
    }
  }
}

export const complaintController = {
  // Create complaint
  createComplaint: async (req: Request, res: Response) => {
    try {
      const userId = (req as any).user.userId;
      const { title, description, complaint_type, priority } = req.body;

      // Generate complaint number
      const date = new Date();
      const year = date.getFullYear();
      const month = String(date.getMonth() + 1).padStart(2, '0');
      const complaintNumber = `COMP-${year}${month}-${Math.floor(Math.random() * 10000).toString().padStart(4, '0')}`;

      const result = await dbQuery(
        `INSERT INTO complaints (
          complaint_number, user_id, title, description, 
          complaint_type, priority
        ) VALUES ($1, $2, $3, $4, $5, $6)
        RETURNING *`,
        [complaintNumber, userId, title, description, complaint_type, priority]
      );

      // Add initial tracking
      await dbQuery(
        `INSERT INTO complaint_tracking (
          complaint_id, status, note, updated_by
        ) VALUES ($1, $2, $3, $4)`,
        [result.rows[0].id, 'submitted', 'Complaint submitted', userId]
      );

      res.status(201).json({
        success: true,
        message: 'Complaint submitted successfully',
        data: result.rows[0],
      });
    } catch (error) {
      console.error('Create complaint error:', error);
      res.status(500).json({
        success: false,
        message: 'Internal server error',
      });
    }
  },

  // Get user complaints
  getUserComplaints: async (req: Request, res: Response) => {
    try {
      const userId = (req as any).user.userId;
      const { status, priority, page = 1, limit = 20 } = req.query;
      const offset = (Number(page) - 1) * Number(limit);

      const query = `
        SELECT 
          c.*,
          au.full_name as assigned_to_name,
          au.email as assigned_to_email
        FROM complaints c
        LEFT JOIN users au ON c.assigned_to = au.id
        WHERE c.user_id = $1
          AND ($2::text IS NULL OR c.status = $2)
          AND ($3::text IS NULL OR c.priority = $3)
        ORDER BY c.created_at DESC
        LIMIT $4 OFFSET $5
      `;

      const result = await dbQuery(query, [
        userId,
        status || null,
        priority || null,
        limit,
        offset,
      ]);

      const countQuery = `
        SELECT COUNT(*) as total 
        FROM complaints 
        WHERE user_id = $1
          AND ($2::text IS NULL OR status = $2)
          AND ($3::text IS NULL OR priority = $3)
      `;

      const countResult = await dbQuery(countQuery, [
        userId,
        status || null,
        priority || null,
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
      console.error('Get complaints error:', error);
      res.status(500).json({
        success: false,
        message: 'Internal server error',
      });
    }
  },

  // Get complaint details with tracking
  getComplaintDetails: async (req: Request, res: Response) => {
    try {
      const { id } = req.params;
      const userId = (req as any).user.userId;

      // Check if user owns the complaint or is admin/staff
      const complaintCheck = await dbQuery(
        `SELECT user_id, assigned_to FROM complaints WHERE id = $1`,
        [id]
      );

      if (complaintCheck.rows.length === 0) {
        return res.status(404).json({
          success: false,
          message: 'Complaint not found',
        });
      }

      const complaint = complaintCheck.rows[0];
      const isOwner = complaint.user_id === userId;
      const isAssigned = complaint.assigned_to === userId;

      if (!isOwner && !isAssigned) {
        // Check if user is admin or staff
        const userCheck = await dbQuery(
          `SELECT user_type FROM users WHERE id = $1`,
          [userId]
        );

        if (!['admin', 'court_staff'].includes(userCheck.rows[0]?.user_type)) {
          return res.status(403).json({
            success: false,
            message: 'Not authorized to view this complaint',
          });
        }
      }

      // Get complaint details
      const complaintQuery = `
        SELECT 
          c.*,
          u.full_name as user_name,
          u.email as user_email,
          au.full_name as assigned_to_name,
          au.email as assigned_to_email,
          json_agg(
            json_build_object(
              'id', ca.id,
              'file_name', ca.file_name,
              'file_path', ca.file_path,
              'uploaded_at', ca.uploaded_at
            )
          ) FILTER (WHERE ca.id IS NOT NULL) as attachments
        FROM complaints c
        JOIN users u ON c.user_id = u.id
        LEFT JOIN users au ON c.assigned_to = au.id
        LEFT JOIN complaint_attachments ca ON c.id = ca.complaint_id
        WHERE c.id = $1
        GROUP BY c.id, u.full_name, u.email, au.full_name, au.email
      `;

      const complaintResult = await dbQuery(complaintQuery, [id]);

      // Get tracking history
      const trackingQuery = `
        SELECT 
          ct.*,
          u.full_name as updated_by_name
        FROM complaint_tracking ct
        LEFT JOIN users u ON ct.updated_by = u.id
        WHERE ct.complaint_id = $1
        ORDER BY ct.updated_at DESC
      `;

      const trackingResult = await dbQuery(trackingQuery, [id]);

      res.json({
        success: true,
        data: {
          ...complaintResult.rows[0],
          tracking: trackingResult.rows,
        },
      });
    } catch (error) {
      console.error('Get complaint details error:', error);
      res.status(500).json({
        success: false,
        message: 'Internal server error',
      });
    }
  },

  // Update complaint (for staff/admin)
  updateComplaint: async (req: Request, res: Response) => {
    try {
      const userId = (req as any).user.userId;
      const { id } = req.params;
      const { status, assigned_to, resolution } = req.body;

      // Check if user is authorized (admin or staff)
      const userCheck = await dbQuery(
        `SELECT user_type FROM users WHERE id = $1`,
        [userId]
      );

      const userType = userCheck.rows[0]?.user_type;
      if (!['admin', 'court_staff'].includes(userType)) {
        return res.status(403).json({
          success: false,
          message: 'Not authorized to update complaints',
        });
      }

      // Build update query dynamically
      const updates: string[] = [];
      const values: any[] = [];
      let paramCount = 1;

      if (status !== undefined) {
        updates.push(`status = $${paramCount++}`);
        values.push(status);
      }

      if (assigned_to !== undefined) {
        updates.push(`assigned_to = $${paramCount++}`);
        values.push(assigned_to);
      }

      if (resolution !== undefined) {
        updates.push(`resolution = $${paramCount++}`);
        values.push(resolution);
      }

      if (status === 'resolved') {
        updates.push(`resolved_at = CURRENT_TIMESTAMP`);
      }

      updates.push(`updated_at = CURRENT_TIMESTAMP`);

      values.push(id);
      const query = `
        UPDATE complaints 
        SET ${updates.join(', ')}
        WHERE id = $${paramCount}
        RETURNING *
      `;

      const result = await dbQuery(query, values);

      if (result.rows.length === 0) {
        return res.status(404).json({
          success: false,
          message: 'Complaint not found',
        });
      }

      // Add tracking entry if status changed
      if (status) {
        await dbQuery(
          `INSERT INTO complaint_tracking (
            complaint_id, status, note, updated_by
          ) VALUES ($1, $2, $3, $4)`,
          [id, status, 'Status updated by staff', userId]
        );
      }

      res.json({
        success: true,
        message: 'Complaint updated successfully',
        data: result.rows[0],
      });
    } catch (error) {
      console.error('Update complaint error:', error);
      res.status(500).json({
        success: false,
        message: 'Internal server error',
      });
    }
  },

  // Add attachment to complaint
  addAttachment: async (req: Request, res: Response) => {
    try {
      const { id } = req.params;
      const userId = (req as any).user.userId;
      
      if (!req.file) {
        return res.status(400).json({
          success: false,
          message: 'No file uploaded',
        });
      }

      // Check if user owns the complaint
      const complaintCheck = await dbQuery(
        `SELECT user_id FROM complaints WHERE id = $1`,
        [id]
      );

      if (complaintCheck.rows.length === 0) {
        return res.status(404).json({
          success: false,
          message: 'Complaint not found',
        });
      }

      if (complaintCheck.rows[0].user_id !== userId) {
        return res.status(403).json({
          success: false,
          message: 'Not authorized to add attachment to this complaint',
        });
      }

      const result = await dbQuery(
        `INSERT INTO complaint_attachments (
          complaint_id, file_name, file_path, file_size, mime_type
        ) VALUES ($1, $2, $3, $4, $5)
        RETURNING *`,
        [
          id,
          req.file.originalname,
          req.file.path,
          req.file.size,
          req.file.mimetype,
        ]
      );

      res.json({
        success: true,
        message: 'Attachment added successfully',
        data: result.rows[0],
      });
    } catch (error) {
      console.error('Add attachment error:', error);
      res.status(500).json({
        success: false,
        message: 'Internal server error',
      });
    }
  },
};