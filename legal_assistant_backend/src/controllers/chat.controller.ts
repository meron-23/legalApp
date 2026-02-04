import { Request, Response } from 'express';
// import { chatService } from '../services/chat.service';
import { chatService } from '../services/chat.services';
import { dbQuery } from '../utils/database.queries';

export const chatController = {
  // Start new chat session
  startSession: async (req: Request, res: Response) => {
    try {
      const userId = (req as any).user.userId;
      const { context } = req.body;

      const result = await chatService.createSession(userId, context);

      if (result.success) {
        res.json({
          success: true,
          data: result.session,
        });
      } else {
        res.status(500).json({
          success: false,
          message: 'Failed to start chat session',
        });
      }
    } catch (error) {
      console.error('Start session error:', error);
      res.status(500).json({
        success: false,
        message: 'Internal server error',
      });
    }
  },

  // Send message
  sendMessage: async (req: Request, res: Response) => {
    try {
      const userId = (req as any).user.userId;
      const { sessionId, message } = req.body;

      if (!sessionId || !message) {
        return res.status(400).json({
          success: false,
          message: 'Session ID and message are required',
        });
      }

      const result = await chatService.sendMessage(sessionId, userId, message);

      if (result.success) {
        res.json({
          success: true,
          data: {
            response: result.response,
            suggestions: result.suggestions,
          },
        });
      } else {
        res.status(500).json({
          success: false,
          message: 'Failed to send message',
        });
      }
    } catch (error) {
      console.error('Send message error:', error);
      res.status(500).json({
        success: false,
        message: 'Internal server error',
      });
    }
  },

  // Get chat history
  getChatHistory: async (req: Request, res: Response) => {
    try {
      const userId = (req as any).user.userId;
      let { sessionId } = req.params;
      if (Array.isArray(sessionId)) {
        sessionId = sessionId[0];
      }

      const result = await chatService.getChatHistory(sessionId, userId);

      if (result.success) {
        res.json({
          success: true,
          data: result.messages,
        });
      } else {
        res.status(404).json({
          success: false,
          message: 'Chat history not found',
        });
      }
    } catch (error) {
      console.error('Get chat history error:', error);
      res.status(500).json({
        success: false,
        message: 'Internal server error',
      });
    }
  },

  // Get user sessions
  getUserSessions: async (req: Request, res: Response) => {
    try {
      const userId = (req as any).user.userId;

      const result = await chatService.getUserSessions(userId);

      if (result.success) {
        res.json({
          success: true,
          data: result.sessions,
        });
      } else {
        res.status(500).json({
          success: false,
          message: 'Failed to get chat sessions',
        });
      }
    } catch (error) {
      console.error('Get user sessions error:', error);
      res.status(500).json({
        success: false,
        message: 'Internal server error',
      });
    }
  },

  // End session
  endSession: async (req: Request, res: Response) => {
    try {
      const userId = (req as any).user.userId;
      let { sessionId } = req.params;
      if (Array.isArray(sessionId)) {
        sessionId = sessionId[0];
      }

      const result = await chatService.endSession(sessionId, userId);

      if (result.success) {
        res.json({
          success: true,
          message: 'Chat session ended',
        });
      } else {
        res.status(404).json({
          success: false,
          message: 'Session not found',
        });
      }
    } catch (error) {
      console.error('End session error:', error);
      res.status(500).json({
        success: false,
        message: 'Internal server error',
      });
    }
  },

  // Add FAQ (admin only)
  addFAQ: async (req: Request, res: Response) => {
    try {
      const userId = (req as any).user.userId;
      
      // Check if user is admin
      const userCheck = await dbQuery(
        `SELECT user_type FROM users WHERE id = $1`,
        [userId]
      );

      if (userCheck.rows[0]?.user_type !== 'admin') {
        return res.status(403).json({
          success: false,
          message: 'Only admins can add FAQs',
        });
      }

      const { question, answer, category, tags } = req.body;

      if (!question || !answer) {
        return res.status(400).json({
          success: false,
          message: 'Question and answer are required',
        });
      }

      const result = await chatService.addFAQ(question, answer, category, tags);

      if (result.success) {
        res.status(201).json({
          success: true,
          message: 'FAQ added successfully',
          data: result.faq,
        });
      } else {
        res.status(500).json({
          success: false,
          message: 'Failed to add FAQ',
        });
      }
    } catch (error) {
      console.error('Add FAQ error:', error);
      res.status(500).json({
        success: false,
        message: 'Internal server error',
      });
    }
  },

  // Search FAQs
  searchFAQs: async (req: Request, res: Response) => {
    try {
      const { query, category } = req.query;

      let sql = `SELECT * FROM faq_knowledge_base WHERE is_active = true`;
      const params: any[] = [];
      let paramCount = 1;

      if (query) {
        sql += ` AND (question ILIKE $${paramCount} OR answer ILIKE $${paramCount} OR $${paramCount} ILIKE ANY(tags))`;
        params.push(`%${query}%`);
        paramCount++;
      }

      if (category) {
        sql += ` AND category = $${paramCount}`;
        params.push(category);
        paramCount++;
      }

      sql += ` ORDER BY relevance_score DESC LIMIT 20`;

      const result = await dbQuery(sql, params);

      res.json({
        success: true,
        data: result.rows,
      });
    } catch (error) {
      console.error('Search FAQs error:', error);
      res.status(500).json({
        success: false,
        message: 'Internal server error',
      });
    }
  },
};