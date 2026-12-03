import express from 'express'
import { auth } from '../middleware/auth.js'
import {
  messageMinuteLimiter,
  messageHourLimiter,
  broadcastLimiter,
} from '../middleware/messageLimits.js'
import {
  getConversations,
  createConversation,
  getConversationById,
  getMessages,
  postMessage,
  markConversationRead,
  updateConversationStatus,
  getUnreadCount,
  broadcastToCities,
  broadcastToStaff,
  blockCitizenMessaging,
} from '../controllers/messageController.js'

const router = express.Router()

// All messaging endpoints require authentication
router.use(auth)

// Unread badge count (O(1))
router.get('/unread-count', getUnreadCount)

// Conversation routes
router.get('/conversations', getConversations)
router.post('/conversations', messageMinuteLimiter, messageHourLimiter, createConversation)
router.get('/conversations/:id', getConversationById)
router.patch('/conversations/:id', updateConversationStatus)

// Messages inside conversation
router.get('/conversations/:id/messages', getMessages)
router.post(
  '/conversations/:id/messages',
  messageMinuteLimiter,
  messageHourLimiter,
  postMessage
)
router.post('/conversations/:id/read', markConversationRead)

// Broadcasts
router.post('/broadcast/cities', broadcastLimiter, broadcastToCities)
router.post('/broadcast/staff', broadcastLimiter, broadcastToStaff)

// Citizen blocking (City admin only)
router.patch('/citizens/:id/block', blockCitizenMessaging)

export default router
