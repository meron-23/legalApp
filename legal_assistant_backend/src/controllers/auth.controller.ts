import { Request, Response } from 'express';
import bcrypt from 'bcrypt';
import jwt from 'jsonwebtoken';
import { dbQuery } from '../utils/database.queries';
import { SignOptions } from 'jsonwebtoken';


export const authController = {
  register: async (req: Request, res: Response) => {
    try {
      const { email, password, full_name, phone_number, user_type } = req.body;

      // Check if user exists
      const existingUser = await dbQuery(
        'SELECT id FROM users WHERE email = $1',
        [email]
      );

      if (existingUser.rows.length > 0) {
        return res.status(400).json({
          success: false,
          message: 'User with this email already exists',
        });
      }

      // Hash password
      const saltRounds = 10;
      const passwordHash = await bcrypt.hash(password, saltRounds);

      // Create user
      const result = await dbQuery(
        `INSERT INTO users (email, password_hash, full_name, phone_number, user_type) 
         VALUES ($1, $2, $3, $4, $5) 
         RETURNING id, email, full_name, user_type, created_at`,
        [email, passwordHash, full_name, phone_number, user_type]
      );

      const user = result.rows[0];

      // Generate JWT token
      const signOptions: SignOptions = {
        expiresIn: process.env.JWT_EXPIRES_IN as SignOptions['expiresIn'],
        };

      const token = jwt.sign(
        {
            userId: user.id,
            email: user.email,
            userType: user.user_type,
        },
        process.env.JWT_SECRET as string,
        signOptions
        );

      res.status(201).json({
        success: true,
        message: 'User registered successfully',
        data: {
          user: {
            id: user.id,
            email: user.email,
            full_name: user.full_name,
            user_type: user.user_type,
          },
          token,
        },
      });
    } catch (error) {
      console.error('Registration error:', error);
      res.status(500).json({
        success: false,
        message: 'Internal server error',
      });
    }
  },

  login: async (req: Request, res: Response) => {
    try {
      const { email, password } = req.body;

      // Find user
      const result = await dbQuery(
        'SELECT * FROM users WHERE email = $1 AND is_active = true',
        [email]
      );

      if (result.rows.length === 0) {
        return res.status(401).json({
          success: false,
          message: 'Invalid credentials',
        });
      }

      const user = result.rows[0];

      // Verify password
      const isValidPassword = await bcrypt.compare(password, user.password_hash);

      if (!isValidPassword) {
        return res.status(401).json({
          success: false,
          message: 'Invalid credentials',
        });
      }

      // Generate JWT token
      const signOptions: SignOptions = {
        expiresIn: process.env.JWT_EXPIRES_IN as SignOptions['expiresIn'],
        };
      const token = jwt.sign(
        {
            userId: user.id,
            email: user.email,
            userType: user.user_type,
        },
        process.env.JWT_SECRET as string,
        signOptions
        );


      res.json({
        success: true,
        message: 'Login successful',
        data: {
          user: {
            id: user.id,
            email: user.email,
            full_name: user.full_name,
            user_type: user.user_type,
            phone_number: user.phone_number,
          },
          token,
        },
      });
    } catch (error) {
      console.error('Login error:', error);
      res.status(500).json({
        success: false,
        message: 'Internal server error',
      });
    }
  },

  getProfile: async (req: Request, res: Response) => {
    try {
      const userId = (req as any).user.userId;

      const result = await dbQuery(
        'SELECT id, email, full_name, phone_number, user_type, created_at FROM users WHERE id = $1',
        [userId]
      );

      if (result.rows.length === 0) {
        return res.status(404).json({
          success: false,
          message: 'User not found',
        });
      }

      res.json({
        success: true,
        data: result.rows[0],
      });
    } catch (error) {
      console.error('Get profile error:', error);
      res.status(500).json({
        success: false,
        message: 'Internal server error',
      });
    }
  },

  updateProfile: async (req: Request, res: Response) => {
    try {
      const userId = (req as any).user.userId;
      const { full_name, phone_number } = req.body;

      const result = await dbQuery(
        `UPDATE users 
         SET full_name = $1, phone_number = $2, updated_at = CURRENT_TIMESTAMP 
         WHERE id = $3 
         RETURNING id, email, full_name, phone_number, user_type`,
        [full_name, phone_number, userId]
      );

      res.json({
        success: true,
        message: 'Profile updated successfully',
        data: result.rows[0],
      });
    } catch (error) {
      console.error('Update profile error:', error);
      res.status(500).json({
        success: false,
        message: 'Internal server error',
      });
    }
  },
};