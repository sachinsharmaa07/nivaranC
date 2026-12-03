import express from 'express'
import {
  getAllStaff,
  getStaffTickets,
  getStaffApplications,
  approveStaffApplication,
  rejectStaffApplication,
  revokeStaff,
  reconsiderStaffApplication,
} from '../controllers/staffController.js'
import { auth } from '../middleware/auth.js'
import { roleCheck } from '../middleware/roleCheck.js'

const router = express.Router()

// All routes are admin-only
// Step 3: Staff application management routes (admin only) - must come before parameterized routes
router.get('/applications', auth, roleCheck('admin'), getStaffApplications)
router.post('/applications/:id/approve', auth, roleCheck('admin'), approveStaffApplication)
router.patch('/applications/:id/approve', auth, roleCheck('admin'), approveStaffApplication)
router.post('/applications/:id/reject', auth, roleCheck('admin'), rejectStaffApplication)
router.patch('/applications/:id/reject', auth, roleCheck('admin'), rejectStaffApplication)
router.post('/applications/:id/reconsider', auth, roleCheck('admin'), reconsiderStaffApplication)
router.patch('/applications/:id/reconsider', auth, roleCheck('admin'), reconsiderStaffApplication)
router.post('/applications/:id/revoke', auth, roleCheck('admin'), revokeStaff)
router.patch('/applications/:id/revoke', auth, roleCheck('admin'), revokeStaff)

router.get('/', auth, roleCheck('admin'), getAllStaff)
router.get('/:id/tickets', auth, roleCheck('admin'), getStaffTickets)
router.post('/:id/revoke', auth, roleCheck('admin'), revokeStaff)
router.patch('/:id/revoke', auth, roleCheck('admin'), revokeStaff)
router.post('/:id/approve', auth, roleCheck('admin'), approveStaffApplication)
router.patch('/:id/approve', auth, roleCheck('admin'), approveStaffApplication)
router.post('/:id/reject', auth, roleCheck('admin'), rejectStaffApplication)
router.patch('/:id/reject', auth, roleCheck('admin'), rejectStaffApplication)

export default router
