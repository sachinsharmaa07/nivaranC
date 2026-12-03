import express from 'express'
import {
  getPublicTransparency,
  getPublicResolvedShowcase,
  getPublicLiveFeed,
  getPublicCivicUpdates,
} from '../controllers/analyticsController.js'

const router = express.Router()

// Publicly accessible - NO authentication required
router.get('/transparency', getPublicTransparency)
router.get('/resolved-showcase', getPublicResolvedShowcase)
router.get('/live-feed', getPublicLiveFeed)
router.get('/civic-updates', getPublicCivicUpdates)

export default router
