import { dbQuery } from '../utils/database.queries';
import OpenAI from 'openai';

// Initialize OpenAI (optional)
const openai = process.env.OPENAI_API_KEY 
  ? new OpenAI({ apiKey: process.env.OPENAI_API_KEY })
  : null;

export const chatService = {
  // Create chat session
  createSession: async (userId: string, context?: string) => {
    try {
      const sessionId = `chat_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
      
      const result = await dbQuery(
        `INSERT INTO chat_sessions (user_id, session_id, session_context)
         VALUES ($1, $2, $3)
         RETURNING *`,
        [userId, sessionId, context]
      );

      return { success: true, session: result.rows[0] };
    } catch (error) {
      console.error('Create chat session error:', error);
      return { success: false, error };
    }
  },

  // Send message
  sendMessage: async (sessionId: string, userId: string, message: string) => {
    try {
      // Save user message
      await dbQuery(
        `INSERT INTO chat_messages (session_id, message_text, sender_type)
         VALUES ($1, $2, 'user')`,
        [sessionId, message]
      );

      // Get FAQ responses first
      const faqResult = await dbQuery(
        `SELECT question, answer, relevance_score 
         FROM faq_knowledge_base 
         WHERE is_active = true 
         AND (question ILIKE $1 OR answer ILIKE $1 OR $1 ILIKE ANY(tags))
         ORDER BY relevance_score DESC 
         LIMIT 3`,
        [`%${message}%`]
      );

      let botResponse = '';
      
      if (faqResult.rows.length > 0) {
        // Use FAQ response
        const bestMatch = faqResult.rows[0];
        botResponse = bestMatch.answer;
        
        // Update relevance score
        await dbQuery(
          `UPDATE faq_knowledge_base 
           SET relevance_score = relevance_score + 1 
           WHERE id = $1`,
          [bestMatch.id]
        );
      } else if (openai) {
        // Use OpenAI for complex queries
        const completion = await openai.chat.completions.create({
          model: "gpt-3.5-turbo",
          messages: [
            {
              role: "system",
              content: `You are a legal assistant chatbot for Ethiopian court system. 
                       Provide helpful information about court procedures, case tracking, 
                       appointments, and legal assistance. If you don't know something, 
                       suggest contacting court staff. Keep responses concise and clear.`
            },
            {
              role: "user",
              content: message
            }
          ],
          max_tokens: 500,
        });

        botResponse = completion.choices[0].message.content || 'I cannot answer that question. Please contact court staff for assistance.';
      } else {
        // Fallback response
        botResponse = 'Thank you for your message. For specific legal questions, please contact court staff or check the FAQ section.';
      }

      // Save bot response
      await dbQuery(
        `INSERT INTO chat_messages (session_id, message_text, sender_type)
         VALUES ($1, $2, 'bot')`,
        [sessionId, botResponse]
      );

      return { 
        success: true, 
        response: botResponse,
        suggestions: chatService.generateSuggestions(message)
      };
    } catch (error) {
      console.error('Send message error:', error);
      return { 
        success: false, 
        response: 'Sorry, I encountered an error. Please try again.',
        error 
      };
    }
  },

  // Generate suggestions based on message
  generateSuggestions: (message: string) => {
    const suggestions = [];
    const lowerMessage = message.toLowerCase();

    if (lowerMessage.includes('case') || lowerMessage.includes('file')) {
      suggestions.push('How to file a new case?');
      suggestions.push('Case tracking information');
      suggestions.push('Required documents for filing');
    }

    if (lowerMessage.includes('appointment') || lowerMessage.includes('schedule')) {
      suggestions.push('Schedule an appointment');
      suggestions.push('Reschedule appointment');
      suggestions.push('Appointment reminders');
    }

    if (lowerMessage.includes('complaint') || lowerMessage.includes('issue')) {
      suggestions.push('File a complaint');
      suggestions.push('Check complaint status');
      suggestions.push('Complaint resolution process');
    }

    if (lowerMessage.includes('document') || lowerMessage.includes('upload')) {
      suggestions.push('Document requirements');
      suggestions.push('How to upload documents');
      suggestions.push('Accepted file formats');
    }

    return suggestions.slice(0, 3); // Return max 3 suggestions
  },

  // Get chat history
  getChatHistory: async (sessionId: string, userId: string) => {
    try {
      // Verify session belongs to user
      const sessionCheck = await dbQuery(
        `SELECT 1 FROM chat_sessions WHERE session_id = $1 AND user_id = $2`,
        [sessionId, userId]
      );

      if (sessionCheck.rows.length === 0) {
        return { success: false, error: 'Session not found' };
      }

      const result = await dbQuery(
        `SELECT * FROM chat_messages 
         WHERE session_id = $1 
         ORDER BY created_at ASC 
         LIMIT 50`,
        [sessionId]
      );

      return { success: true, messages: result.rows };
    } catch (error) {
      console.error('Get chat history error:', error);
      return { success: false, error };
    }
  },

  // Get user chat sessions
  getUserSessions: async (userId: string) => {
    try {
      const result = await dbQuery(
        `SELECT cs.*, 
                (SELECT message_text FROM chat_messages 
                 WHERE session_id = cs.session_id 
                 ORDER BY created_at DESC LIMIT 1) as last_message,
                (SELECT created_at FROM chat_messages 
                 WHERE session_id = cs.session_id 
                 ORDER BY created_at DESC LIMIT 1) as last_activity
         FROM chat_sessions cs
         WHERE cs.user_id = $1
         ORDER BY cs.started_at DESC
         LIMIT 20`,
        [userId]
      );

      return { success: true, sessions: result.rows };
    } catch (error) {
      console.error('Get user sessions error:', error);
      return { success: false, error };
    }
  },

  // End chat session
  endSession: async (sessionId: string, userId: string) => {
    try {
      await dbQuery(
        `UPDATE chat_sessions 
         SET ended_at = CURRENT_TIMESTAMP 
         WHERE session_id = $1 AND user_id = $2`,
        [sessionId, userId]
      );

      return { success: true };
    } catch (error) {
      console.error('End session error:', error);
      return { success: false, error };
    }
  },

  // Add FAQ to knowledge base
  addFAQ: async (question: string, answer: string, category?: string, tags?: string[]) => {
    try {
      const result = await dbQuery(
        `INSERT INTO faq_knowledge_base (question, answer, category, tags)
         VALUES ($1, $2, $3, $4)
         RETURNING *`,
        [question, answer, category, tags]
      );

      return { success: true, faq: result.rows[0] };
    } catch (error) {
      console.error('Add FAQ error:', error);
      return { success: false, error };
    }
  },
};