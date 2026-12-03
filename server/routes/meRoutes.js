import express from 'express'
import { auth } from '../middleware/auth.js'
import {
  otpSendIpLimiter,
  otpSendEmailLimiter,
  exportDailyLimiter,
} from '../middleware/rateLimits.js'
import {
  getMyProfile,
  acceptConsent,
  requestActionOTP,
  updateMyProfile,
  exportMyData,
  deleteMyAccount,
} from '../controllers/meController.js'

const router = express.Router()

// Exempt from consent gate (enforced in middleware/auth.js)
router.get('/', auth, getMyProfile)
router.post('/consent', auth, acceptConsent)

// Gated by current consent
router.patch('/', auth, updateMyProfile)
router.post('/otp', auth, otpSendIpLimiter, otpSendEmailLimiter, requestActionOTP)
router.get('/export', auth, exportDailyLimiter, exportMyData)
router.delete('/', auth, deleteMyAccount)

export default router
