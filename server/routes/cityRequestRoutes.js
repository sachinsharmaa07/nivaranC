import express from 'express'
import { createCityRequest, getMyCityRequestStatus } from '../controllers/cityRequestController.js'
import { auth, optionalAuth } from '../middleware/auth.js'
import { authLimiter } from '../middleware/rateLimiters.js'

const router = express.Router()

// POST /api/city-requests (accepts optionalAuth so logged-in citizens are linked)
router.post('/', authLimiter, optionalAuth, createCityRequest)

// GET /api/city-requests/my-status (for authenticated citizens to track their requested city status)
router.get('/my-status', auth, getMyCityRequestStatus)

export default router
