import express from 'express'
import { register, verifyOTP, resendOTP, login, setPassword, updateJurisdiction, getMe, logout } from '../controllers/authController.js'
import { authIpLimiter, otpSendIpLimiter, otpSendEmailLimiter } from '../middleware/rateLimits.js'
import { auth } from '../middleware/auth.js'
import upload from '../middleware/upload.js'

const router = express.Router()

router.post('/register', otpSendIpLimiter, upload.single('photo'), otpSendEmailLimiter, register)
router.post('/verify-otp', authIpLimiter, verifyOTP)
router.post('/resend-otp', otpSendIpLimiter, otpSendEmailLimiter, resendOTP)
router.post('/login', authIpLimiter, login)
router.post('/set-password', authIpLimiter, upload.single('photo'), setPassword)
router.post('/logout', auth, logout)
router.patch('/jurisdiction', auth, updateJurisdiction)
router.get('/me', auth, getMe)

export default router
