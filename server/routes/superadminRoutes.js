import express from 'express'
import { auth } from '../middleware/auth.js'
import { requireSuperAdmin } from '../middleware/requireSuperAdmin.js'
import { superadminWriteLimiter, uploadLimiter } from '../middleware/rateLimits.js'
import upload from '../middleware/upload.js'
import { verifyUploadedImage } from '../utils/imageSafety.js'
import {
  listMunicipalities,
  getMunicipality,
  createMunicipality,
  updateMunicipality,
  deactivateMunicipality,
  activateMunicipality,
  listCityAdmins,
  inviteCityAdmin,
  revokeCityAdmin,
  resetCityAdminPassword,
  listAuditLog,
  getOverview,
  getSuperAdminSetupStatus,
  listAllAdmins,
  updateAdmin,
  makePrimaryAdmin,
  reactivateAdmin,
  deactivateAdmin,
  listCityRequests,
  updateCityRequest,
  deleteCityRequest,
  getCityRequesters,
  listCivicUpdates,
  createCivicUpdate,
  updateCivicUpdate,
  deleteCivicUpdate,
} from '../controllers/superadminController.js'
import {
  listContactMessages,
  updateContactStatus,
  replyToContactMessage,
  deleteContactMessage,
} from '../controllers/contactController.js'

const router = express.Router()

// All superadmin routes require authentication + superadmin role
router.use(auth, requireSuperAdmin)

// ── Overview & Setup Status (counts & platform warnings only) ───────────────
router.get('/overview', getOverview)
router.get('/setup-status', getSuperAdminSetupStatus)

// ── Municipalities ──────────────────────────────────────────────────────────
router.get('/municipalities', listMunicipalities)
router.post('/municipalities', superadminWriteLimiter, createMunicipality)
router.get('/municipalities/:id', getMunicipality)
router.put('/municipalities/:id', superadminWriteLimiter, updateMunicipality)
router.patch('/municipalities/:id/deactivate', superadminWriteLimiter, deactivateMunicipality)
router.patch('/municipalities/:id/activate', superadminWriteLimiter, activateMunicipality)

// ── City Admins (Per-municipality) ──────────────────────────────────────────
router.get('/municipalities/:id/admins', listCityAdmins)
router.post('/municipalities/:id/admins', superadminWriteLimiter, inviteCityAdmin)
router.delete('/municipalities/:id/admins/:uid', superadminWriteLimiter, revokeCityAdmin)
router.post('/municipalities/:id/admins/:uid/reset-password', superadminWriteLimiter, resetCityAdminPassword)

// ── Admins (Platform-wide & Specific admin actions) ─────────────────────────
router.get('/admins', listAllAdmins)
router.patch('/admins/:id', superadminWriteLimiter, updateAdmin)
router.post('/admins/:id/make-primary', superadminWriteLimiter, makePrimaryAdmin)
router.post('/admins/:id/reactivate', superadminWriteLimiter, reactivateAdmin)
router.post('/admins/:id/deactivate', superadminWriteLimiter, deactivateAdmin)

// ── Audit Log ───────────────────────────────────────────────────────────────
router.get('/audit-log', listAuditLog)

// ── City Requests (Waitlist) ───────────────────────────────────────────────────
router.get('/city-requests', listCityRequests)
router.get('/city-requests/:id/requesters', getCityRequesters)
router.patch('/city-requests/:id', superadminWriteLimiter, updateCityRequest)
router.delete('/city-requests/:id', superadminWriteLimiter, deleteCityRequest)

// ── Civic Updates & Atelier Management ─────────────────────────────────────────
router.get('/updates', listCivicUpdates)
router.post('/updates', superadminWriteLimiter, upload.single('image'), verifyUploadedImage, uploadLimiter, createCivicUpdate)
router.put('/updates/:id', superadminWriteLimiter, upload.single('image'), verifyUploadedImage, uploadLimiter, updateCivicUpdate)
router.delete('/updates/:id', superadminWriteLimiter, deleteCivicUpdate)

// Contact Inquiries
router.get('/contacts', listContactMessages)
router.patch('/contacts/:id/status', superadminWriteLimiter, updateContactStatus)
router.post('/contacts/:id/reply', superadminWriteLimiter, replyToContactMessage)
router.delete('/contacts/:id', superadminWriteLimiter, deleteContactMessage)

export default router
