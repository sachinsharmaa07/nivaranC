import express from 'express'
import { submitContactMessage } from '../controllers/contactController.js'
import { optionalAuth } from '../middleware/auth.js'
import { authLimiter } from '../middleware/rateLimiters.js'

const router = express.Router()

// POST /api/contact - Public contact submission with optional authentication linking
router.post('/', authLimiter, optionalAuth, submitContactMessage)

export default router
