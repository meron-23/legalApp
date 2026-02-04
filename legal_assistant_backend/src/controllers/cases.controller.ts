import { Request, Response } from 'express';
import { dbQuery, caseQueries } from '../utils/database.queries';
import { upload } from '../middleware/upload.middleware';

export const caseController = {
  searchCases: async (req: Request, res: Response) => {
    try {
      const {
        searchTerm,
        caseNumber,
        partyName,
        benchId,
        status,
        dateFrom,
        dateTo,
        page = 1,
        limit = 20,
      } = req.query;

      const offset = (Number(page) - 1) * Number(limit);

      // Use the search_cases function or custom query
      const query = `
        SELECT * FROM search_cases(
          $1, $2, $3, $4, $5, $6, $7, $8, $9
        )
      `;

      const result = await dbQuery(query, [
        searchTerm || null,
        caseNumber || null,
        partyName || null,
        benchId || null,
        status || null,
        dateFrom || null,
        dateTo || null,
        limit,
        offset,
      ]);

      // Get total count
      const countQuery = `
        SELECT COUNT(*) as total 
        FROM search_cases(
          $1, $2, $3, $4, $5, $6, $7, NULL, NULL
        )
      `;

      const countResult = await dbQuery(countQuery, [
        searchTerm || null,
        caseNumber || null,
        partyName || null,
        benchId || null,
        status || null,
        dateFrom || null,
        dateTo || null,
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
      console.error('Search cases error:', error);
      res.status(500).json({
        success: false,
        message: 'Internal server error',
      });
    }
  },

  getCaseDetails: async (req: Request, res: Response) => {
    try {
      const { id } = req.params;

      const result = await dbQuery(caseQueries.getCaseDetails, [id]);

      if (result.rows.length === 0) {
        return res.status(404).json({
          success: false,
          message: 'Case not found',
        });
      }

      // Get case timeline
      const timelineQuery = `
        SELECT * FROM get_case_timeline($1)
        ORDER BY event_date DESC, event_time DESC
      `;

      const timelineResult = await dbQuery(timelineQuery, [id]);

      res.json({
        success: true,
        data: {
          ...result.rows[0],
          timeline: timelineResult.rows,
        },
      });
    } catch (error) {
      console.error('Get case details error:', error);
      res.status(500).json({
        success: false,
        message: 'Internal server error',
      });
    }
  },
  
  addDocument: async (req: Request, res: Response) => {
    try {
      const { id } = req.params;
      const userId = (req as any).user.userId;
      
      if (!req.file) {
        return res.status(400).json({
          success: false,
          message: 'No file uploaded',
        });
      }

      // Check if user has access to case
      const caseCheck = await dbQuery(
        `SELECT created_by FROM cases WHERE id = $1`,
        [id]
      );

      if (caseCheck.rows.length === 0) {
        return res.status(404).json({
          success: false,
          message: 'Case not found',
        });
      }

      // User can upload if they created the case or are admin/staff
      const userCheck = await dbQuery(
        `SELECT user_type FROM users WHERE id = $1`,
        [userId]
      );

      const userType = userCheck.rows[0]?.user_type;
      const isCreator = caseCheck.rows[0].created_by === userId;
      
      if (!isCreator && !['admin', 'court_staff'].includes(userType)) {
        return res.status(403).json({
          success: false,
          message: 'Not authorized to add documents to this case',
        });
      }

      const result = await dbQuery(
        `INSERT INTO case_documents (
          case_id, document_name, document_type, file_path, 
          file_size, mime_type, uploaded_by
        ) VALUES ($1, $2, $3, $4, $5, $6, $7)
        RETURNING *`,
        [
          id,
          req.file.originalname,
          req.body.document_type || 'document',
          req.file.path,
          req.file.size,
          req.file.mimetype,
          userId,
        ]
      );

      res.json({
        success: true,
        message: 'Document uploaded successfully',
        data: result.rows[0],
      });
    } catch (error) {
      console.error('Add document error:', error);
      res.status(500).json({
        success: false,
        message: 'Internal server error',
      });
    }
  },

  // Get case documents
  getDocuments: async (req: Request, res: Response) => {
    try {
      const { id } = req.params;
      const userId = (req as any).user.userId;

      // Check access
      const caseCheck = await dbQuery(
        `SELECT created_by FROM cases WHERE id = $1`,
        [id]
      );

      if (caseCheck.rows.length === 0) {
        return res.status(404).json({
          success: false,
          message: 'Case not found',
        });
      }

      const userCheck = await dbQuery(
        `SELECT user_type FROM users WHERE id = $1`,
        [userId]
      );

      const userType = userCheck.rows[0]?.user_type;
      const isCreator = caseCheck.rows[0].created_by === userId;
      
      if (!isCreator && !['admin', 'court_staff', 'lawyer'].includes(userType)) {
        return res.status(403).json({
          success: false,
          message: 'Not authorized to view case documents',
        });
      }

      const result = await dbQuery(
        `SELECT 
          cd.*,
          u.full_name as uploaded_by_name
        FROM case_documents cd
        LEFT JOIN users u ON cd.uploaded_by = u.id
        WHERE cd.case_id = $1
        ORDER BY cd.uploaded_at DESC`,
        [id]
      );

      res.json({
        success: true,
        data: result.rows,
      });
    } catch (error) {
      console.error('Get documents error:', error);
      res.status(500).json({
        success: false,
        message: 'Internal server error',
      });
    }
  },

  getUserCases: async (req: Request, res: Response) => {
    try {
      const userId = (req as any).user.userId;
      const { status, page = 1, limit = 20 } = req.query;
      const offset = (Number(page) - 1) * Number(limit);

      const query = `
        SELECT 
          c.id,
          c.case_number,
          c.case_title,
          c.filing_date,
          c.case_status,
          c.case_type,
          b.bench_name,
          c.next_hearing_date,
          STRING_AGG(DISTINCT 
            CASE WHEN cp.party_type = 'plaintiff' THEN cp.party_name END, ', '
          ) FILTER (WHERE cp.party_type = 'plaintiff') as plaintiffs
        FROM cases c
        JOIN benches b ON c.bench_id = b.id
        LEFT JOIN case_parties cp ON c.id = cp.case_id
        WHERE c.created_by = $1
          AND ($2::text IS NULL OR c.case_status = $2)
        GROUP BY c.id, b.bench_name
        ORDER BY c.filing_date DESC
        LIMIT $3 OFFSET $4
      `;

      const result = await dbQuery(query, [userId, status || null, limit, offset]);

      const countQuery = `
        SELECT COUNT(*) as total 
        FROM cases 
        WHERE created_by = $1 
          AND ($2::text IS NULL OR case_status = $2)
      `;

      const countResult = await dbQuery(countQuery, [userId, status || null]);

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
      console.error('Get user cases error:', error);
      res.status(500).json({
        success: false,
        message: 'Internal server error',
      });
    }
  },

  addToFavorites: async (req: Request, res: Response) => {
    try {
      const userId = (req as any).user.userId;
      const { caseId } = req.body;

      // Check if case exists
      const caseCheck = await dbQuery('SELECT id FROM cases WHERE id = $1', [caseId]);
      if (caseCheck.rows.length === 0) {
        return res.status(404).json({
          success: false,
          message: 'Case not found',
        });
      }

      // Check if already favorited
      const existingFavorite = await dbQuery(
        'SELECT id FROM user_favorites WHERE user_id = $1 AND case_id = $2',
        [userId, caseId]
      );

      if (existingFavorite.rows.length > 0) {
        return res.status(400).json({
          success: false,
          message: 'Case already in favorites',
        });
      }

      await dbQuery(
        'INSERT INTO user_favorites (user_id, case_id) VALUES ($1, $2)',
        [userId, caseId]
      );

      res.json({
        success: true,
        message: 'Case added to favorites',
      });
    } catch (error) {
      console.error('Add to favorites error:', error);
      res.status(500).json({
        success: false,
        message: 'Internal server error',
      });
    }
  },

  getFavorites: async (req: Request, res: Response) => {
    try {
      const userId = (req as any).user.userId;

      const query = `
        SELECT 
          c.id,
          c.case_number,
          c.case_title,
          c.filing_date,
          c.case_status,
          b.bench_name,
          c.next_hearing_date
        FROM user_favorites uf
        JOIN cases c ON uf.case_id = c.id
        JOIN benches b ON c.bench_id = b.id
        WHERE uf.user_id = $1
        ORDER BY uf.created_at DESC
      `;

      const result = await dbQuery(query, [userId]);

      res.json({
        success: true,
        data: result.rows,
      });
    } catch (error) {
      console.error('Get favorites error:', error);
      res.status(500).json({
        success: false,
        message: 'Internal server error',
      });
    }
  },
};