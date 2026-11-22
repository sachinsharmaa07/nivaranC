import express from 'express'
import { register, verifyOTP, resendOTP, login, setPassword, updateJurisdiction } from '../controllers/authController.js'
import { authLimiter } from '../middleware/rateLimiters.js'
import { auth } from '../middleware/auth.js'

const router = express.Router()

router.post('/register', authLimiter, register)
router.post('/verify-otp', authLimiter, verifyOTP)
router.post('/resend-otp', authLimiter, resendOTP)
router.post('/login', authLimiter, login)
router.post('/set-password', authLimiter, setPassword)
router.patch('/jurisdiction', auth, updateJurisdiction)

export default router
