import express from 'express'
import { auth } from '../middleware/auth.js'
import { getProfile, updateProfile, changePassword } from '../controllers/userController.js'

const router = express.Router()

router.get('/me', auth, getProfile)
router.patch('/me', auth, updateProfile)
router.post('/me/change-password', auth, changePassword)

export default router
