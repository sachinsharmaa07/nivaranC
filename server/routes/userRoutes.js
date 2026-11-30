import express from 'express'
import { auth } from '../middleware/auth.js'
import { getProfile, updateProfile, changePassword, uploadProfilePhoto, deleteProfilePhoto } from '../controllers/userController.js'
import upload from '../middleware/upload.js'

const router = express.Router()

router.get('/me', auth, getProfile)
router.patch('/me', auth, updateProfile)
router.post('/me/change-password', auth, changePassword)

// Profile photo endpoints — available to all authenticated roles
router.post('/me/photo', auth, upload.single('photo'), uploadProfilePhoto)
router.delete('/me/photo', auth, deleteProfilePhoto)

export default router
