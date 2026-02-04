import * as admin from 'firebase-admin';
import path from 'path';

// Initialize Firebase Admin
const serviceAccount = require(path.join(__dirname, '../../firebase-service-account.json'));

if (!admin.apps.length) {
  admin.initializeApp({
    credential: admin.credential.cert(serviceAccount),
  });
}

export const firebaseService = {
  // Send notification to device
  sendNotification: async (token: string, title: string, body: string, data?: any) => {
    try {
      const message = {
        token: token,
        notification: {
          title: title,
          body: body,
        },
        data: data || {},
        android: {
          priority: "high" as "high",
        },
        apns: {
          payload: {
            aps: {
              sound: 'default',
              badge: 1,
            },
          },
        },
      };

      const response = await admin.messaging().send(message);
      return { success: true, messageId: response };
    } catch (error) {
      console.error('Error sending notification:', error);
      return { success: false, error: error };
    }
  },

  // Send notification to multiple devices
  sendNotificationToMultiple: async (tokens: string[], title: string, body: string, data?: any) => {
    try {
      const message = {
        notification: {
          title: title,
          body: body,
        },
        data: data || {},
        tokens: tokens,
      };

      const response = await admin.messaging().sendEachForMulticast(message);
      return {
        success: true,
        successCount: response.successCount,
        failureCount: response.failureCount,
        responses: response.responses,
      };
    } catch (error) {
      console.error('Error sending multicast notification:', error);
      return { success: false, error: error };
    }
  },

  // Send to topic
  sendNotificationToTopic: async (topic: string, title: string, body: string, data?: any) => {
    try {
      const message = {
        notification: {
          title: title,
          body: body,
        },
        data: data || {},
        topic: topic,
      };

      const response = await admin.messaging().send(message);
      return { success: true, messageId: response };
    } catch (error) {
      console.error('Error sending topic notification:', error);
      return { success: false, error: error };
    }
  },
};