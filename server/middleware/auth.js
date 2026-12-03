import jwt from 'jsonwebtoken'
import User from '../models/User.js'
import { emitLog, redactError } from '../utils/redact.js'
import { hasCurrentConsent, PRIVACY_VERSION, TERMS_VERSION } from '../constants/legal.js'

const CONSENT_EXEMPT_ROUTES = [
  { method: 'GET', path: '/api/auth/me' },
  { method: 'POST', path: '/api/auth/logout' },
  { method: 'GET', path: '/api/me' },
  { method: 'POST', path: '/api/me/consent' },
]

function isConsentExemptRequest(req) {
  const cleanPath = (req.originalUrl || req.url || '').split('?')[0]
  if (cleanPath.startsWith('/api/legal/')) return true
  return CONSENT_EXEMPT_ROUTES.some(
    (rule) => rule.method === req.method && cleanPath === rule.path
  )
}

export const auth = async (req, res, next) => {
  try {
    const authHeader = req.headers.authorization

    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      return res.status(401).json({ message: 'No token provided' })
    }

    const token = authHeader.substring(7) // Remove 'Bearer ' prefix

    const decoded = jwt.verify(token, process.env.JWT_SECRET)

    // Load user from database to verify status, municipality, and tokenVersion
    const user = await User.findById(decoded.userId)
    if (!user) {
      return res.status(401).json({ message: 'User not found' })
    }

    // Check tokenVersion (defaults to 0 if missing in old tokens or db)
    const tokenVersionInToken = decoded.tokenVersion ?? 0
    const userTokenVersion = user.tokenVersion ?? 0
    if (tokenVersionInToken !== userTokenVersion) {
      return res.status(401).json({ message: 'Session expired, please login again' })
    }

    // Phase 8c: Deleted / anonymised accounts cannot authenticate
    if (user.deletedAt) {
      return res.status(401).json({ message: 'Account is no longer active' })
    }

    // Phase 8a: Check lockout
    if (user.lockoutUntil && user.lockoutUntil > new Date()) {
      return res.status(423).json({ message: 'Account temporarily locked. Try again later.' })
    }

    // Reject deactivated accounts (belt-and-suspenders; revoke also bumps tokenVersion)
    if (user.isActive === false) {
      return res.status(403).json({ message: 'Account deactivated. Contact the Super Admin.' })
    }

    const consentValid = hasCurrentConsent(user)

    // Phase 8c: Enforce consent & age gate on all protected routes except consent/profile read/logout/legal meta
    if (!consentValid && !isConsentExemptRequest(req)) {
      return res.status(403).json({
        code: 'CONSENT_REQUIRED',
        message: 'Please review and accept the updated Privacy Policy and Terms (and confirm age 18+) before continuing.',
        requiredVersions: {
          privacyVersion: PRIVACY_VERSION,
          termsVersion: TERMS_VERSION,
        },
      })
    }

    const restrictedUntilDate = user.reportingRestrictedUntil || user.restrictedUntil || null
    const currentlyRestricted = Boolean(restrictedUntilDate && new Date(restrictedUntilDate) > new Date())

    req.user = {
      _id: user._id,
      userId: user._id,
      name: user.name,
      email: user.email,
      role: user.role,
      municipality: user.municipality || null,
      department: user.department || null,
      consent: user.consent || null,
      ageConfirmed: Boolean(user.ageConfirmed),
      consentRequired: !consentValid,
      // Phase 8a: restriction awareness
      isRestricted: currentlyRestricted,
      reportingRestrictedUntil: currentlyRestricted ? restrictedUntilDate : null,
      restrictedUntil: currentlyRestricted ? restrictedUntilDate : null,
      moderationStrikes: user.moderationStrikes || 0,
      // Messaging & application context
      applicationStatus: user.applicationStatus || null,
      isActive: user.isActive,
      messagingBlockedUntil: user.messagingBlockedUntil || null,
      messageEmailNotifications: user.messageEmailNotifications ?? true,
    }

    next()
  } catch (error) {
    if (error.name === 'JsonWebTokenError') {
      return res.status(401).json({ message: 'Invalid token' })
    }
    if (error.name === 'TokenExpiredError') {
      return res.status(401).json({ message: 'Token expired' })
    }
    emitLog('error', 'Auth middleware error:', redactError(error))
    res.status(500).json({ message: 'Server error during authentication' })
  }
}

/**
 * Optional authentication middleware: if Authorization header with Bearer token is present,
 * verifies it and attaches req.user. If no token, continues as guest without error.
 */
export const optionalAuth = async (req, res, next) => {
  const authHeader = req.headers.authorization
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    return next()
  }
  return auth(req, res, next)
}

/**
 * Phase 8a: Block restricted users from reporting / commenting / uploading.
 * Reading endpoints remain allowed.
 */
export const restrictionCheck = (req, res, next) => {
  const until = req.user?.reportingRestrictedUntil || req.user?.restrictedUntil
  if (until && new Date(until) > new Date()) {
    return res.status(403).json({
      message: 'Your reporting privileges are temporarily restricted due to policy violations.',
      code: 'REPORTING_RESTRICTED',
      until,
    })
  }
  next()
}

