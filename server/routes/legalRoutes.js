import express from 'express'
import { getPublicLegalMeta } from '../controllers/legalController.js'

const router = express.Router()

router.get('/meta', getPublicLegalMeta)

export default router
