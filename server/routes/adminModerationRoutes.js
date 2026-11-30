import express from 'express'
import {
  listModerationReports,
  moderateReport,
  restrictUser,
} from '../controllers/moderationController.js'
import { auth } from '../middleware/auth.js'
import { roleCheck } from '../middleware/roleCheck.js'

const router = express.Router()

// City admin only; Super Admin refused (no municipality context)
router.use(auth, roleCheck('admin'))
router.use((req, res, next) => {
  if (!req.user?.municipality) {
    return res.status(403).json({ message: 'Only city administrators can access moderation' })
  }
  next()
})

router.get('/reports', listModerationReports)
router.patch('/reports/:id', moderateReport)
router.patch('/users/:id/restriction', restrictUser)

export default router
