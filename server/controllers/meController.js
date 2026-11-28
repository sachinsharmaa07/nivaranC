import crypto from 'crypto'
import User from '../models/User.js'
import Report from '../models/Report.js'
import AuditLog from '../models/AuditLog.js'
import CityRequest from '../models/CityRequest.js'
import { sendOTPEmail } from '../utils/sendEmail.js'
import { validateText } from '../utils/sanitizeText.js'
import {
  PRIVACY_VERSION,
  TERMS_VERSION,
  acceptedConsentPayload,
  hasCurrentConsent,
} from '../constants/legal.js'
import { redactAuditDetails, sendControllerError, maskEmail, emitLog } from '../utils/redact.js'
import { envInt } from '../middleware/rateLimits.js'
import { anonymizeCitizenAccount } from '../services/accountErasure.js'

function serializeSelfProfile(user) {
  const now = new Date()
  const restrictedUntil =
    user.reportingRestrictedUntil && user.reportingRestrictedUntil > now
      ? user.reportingRestrictedUntil
      : null

  return {
    id: user._id,
    name: user.name,
    email: user.email,
    phone: user.phone || '',
    role: user.role,
    municipality: user.municipality || null,
    jurisdictionStatus: user.jurisdictionStatus || (user.municipality ? 'active' : 'pending_expansion'),
    requestedCity: user.requestedCity || null,
    homeAddress: user.homeAddress || { text: '', lat: null, lng: null },
    department: user.department || null,
    consent: user.consent || null,
    ageConfirmed: Boolean(user.ageConfirmed),
    consentRequired: !hasCurrentConsent(user),
    moderationStrikes: user.moderationStrikes || 0,
    reportingRestrictedUntil: restrictedUntil,
    createdAt: user.createdAt,
  }
}

/**
 * GET /api/me
 * Exempt from consent gate so logged-in user can always inspect their profile & consent state.
 */
export const getMyProfile = async (req, res) => {
  try {
    const user = await User.findById(req.user.userId)
      .populate('municipality', 'name state')
      .populate('department', 'name key')
      .select('-passwordHash -otp -otpExpiry -lastOtpSentAt -passwordSetToken -passwordSetTokenExpiry')
    if (!user) {
      return res.status(404).json({ message: 'User not found' })
    }
    return res.status(200).json({ user: serializeSelfProfile(user) })
  } catch (err) {
    return sendControllerError(res, err, 'Server error loading profile', 'getMyProfile error:')
  }
}

/**
 * POST /api/me/consent
 * Exempt from consent gate so legacy / invited users can review and accept Privacy Policy, Terms & 18+.
 */
export const acceptConsent = async (req, res) => {
  try {
    const { acceptTerms, acceptPrivacyTerms, ageConfirmed } = req.body || {}
    const acceptedTerms = acceptTerms === true || acceptPrivacyTerms === true
    const confirmedAge = ageConfirmed === true

    if (!acceptedTerms || !confirmedAge) {
      return res.status(400).json({
        message: 'Both Privacy Policy/Terms agreement and 18+ age confirmation are required.',
      })
    }

    const user = await User.findById(req.user.userId).populate('municipality', 'name state')
    if (!user) {
      return res.status(404).json({ message: 'User not found' })
    }

    const payload = acceptedConsentPayload(new Date())
    user.consent = payload.consent
    user.ageConfirmed = true
    await user.save()

    await AuditLog.create({
      actor: user._id,
      actorEmail: user.email,
      action: 'user.consent_accept',
      targetMunicipality: user.municipality?._id || user.municipality || null,
      targetUser: user._id,
      meta: {
        privacyVersion: PRIVACY_VERSION,
        termsVersion: TERMS_VERSION,
        ageConfirmed: true,
      },
      ip: req.ip,
    })

    return res.status(200).json({
      message: 'Consent recorded successfully',
      user: serializeSelfProfile(user),
    })
  } catch (err) {
    return sendControllerError(res, err, 'Server error saving consent', 'acceptConsent error:')
  }
}

/**
 * POST /api/me/otp
 * Issues a purpose-scoped OTP ('delete_account' or 'change_email') using the existing OTP flow.
 */
export const requestActionOTP = async (req, res) => {
  try {
    const { purpose, newEmail } = req.body || {}
    if (!purpose || !['delete_account', 'change_email'].includes(purpose)) {
      return res.status(400).json({ message: "Invalid OTP purpose. Must be 'delete_account' or 'change_email'." })
    }

    const user = await User.findById(req.user.userId)
    if (!user) {
      return res.status(404).json({ message: 'User not found' })
    }

    if (purpose === 'delete_account' && user.role !== 'citizen') {
      return res.status(400).json({
        message: 'Staff, admin, and Super Admin accounts cannot be self-deleted. Ask your administrator.',
      })
    }

    let recipientEmail = user.email
    if (purpose === 'change_email') {
      if (!newEmail || typeof newEmail !== 'string' || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(newEmail.trim())) {
        return res.status(400).json({ message: 'A valid new email address is required' })
      }
      const cleanNewEmail = newEmail.trim().toLowerCase()
      if (cleanNewEmail === user.email) {
        return res.status(400).json({ message: 'New email must differ from your current email' })
      }
      const duplicate = await User.findOne({ email: cleanNewEmail, _id: { $ne: user._id } })
      if (duplicate) {
        return res.status(409).json({ message: 'That email address is already registered' })
      }
      user.pendingEmail = cleanNewEmail
      recipientEmail = cleanNewEmail
    } else {
      user.pendingEmail = null
    }

    // Cooldown check (60s) mirroring resendOTP
    if (user.lastOtpSentAt && user.otpPurpose === purpose) {
      const elapsedSec = (Date.now() - user.lastOtpSentAt.getTime()) / 1000
      if (elapsedSec < 60) {
        const retryAfterSeconds = Math.ceil(60 - elapsedSec)
        return res.status(429).json({
          message: `Please wait ${retryAfterSeconds} seconds before requesting another OTP`,
          code: 'RATE_LIMITED',
          retryAfterSeconds,
        })
      }
    }

    const otp = crypto.randomInt(100000, 1000000).toString()
    user.otp = otp
    user.otpExpiry = new Date(Date.now() + 10 * 60 * 1000)
    user.lastOtpSentAt = new Date()
    user.otpAttempts = 0
    user.otpPurpose = purpose
    await user.save()

    await sendOTPEmail(recipientEmail, otp, { purpose })

    return res.status(200).json({
      message: `Verification OTP sent for ${purpose === 'delete_account' ? 'account deletion' : 'email change'}.`,
      purpose,
    })
  } catch (err) {
    return sendControllerError(res, err, 'Server error sending verification OTP', 'requestActionOTP error:')
  }
}

/**
 * PATCH /api/me
 * Allows authenticated users to rectify profile fields (name, phone, homeAddress).
 * Changing email requires a valid 'change_email' OTP sent to the new address.
 */
export const updateMyProfile = async (req, res) => {
  try {
    const { name, phone, homeAddress, email, otp } = req.body || {}
    const user = await User.findById(req.user.userId).populate('municipality', 'name state')
    if (!user) {
      return res.status(404).json({ message: 'User not found' })
    }

    if (name !== undefined) {
      const { value: cleanName, error: nameErr } = validateText(name, 'name', { required: true, label: 'Name' })
      if (nameErr) return res.status(400).json({ message: nameErr })
      user.name = cleanName
    }

    if (phone !== undefined) {
      if (phone === null || String(phone).trim() === '') {
        user.phone = undefined
      } else {
        const cleanPhone = String(phone).trim()
        if (!/^\+91[0-9]{10}$/.test(cleanPhone)) {
          return res.status(400).json({ message: 'Invalid phone format. Use +91XXXXXXXXXX' })
        }
        user.phone = cleanPhone
      }
    }

    if (homeAddress && typeof homeAddress === 'object') {
      const { value: cleanAddr, error: addrErr } = validateText(homeAddress.text, 'notes', { label: 'Home address' })
      if (addrErr) return res.status(400).json({ message: addrErr })
      user.homeAddress = {
        text: cleanAddr || '',
        lat: typeof homeAddress.lat === 'number' ? homeAddress.lat : null,
        lng: typeof homeAddress.lng === 'number' ? homeAddress.lng : null,
      }
    }

    if (email !== undefined) {
      if (typeof email !== 'string' || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
        return res.status(400).json({ message: 'Invalid email address format' })
      }
      const cleanEmail = email.trim().toLowerCase()
      if (cleanEmail !== user.email) {
        if (!otp || typeof otp !== 'string') {
          return res.status(400).json({ message: 'OTP verification is required to change your email address.' })
        }
        const now = new Date()
        if (
          user.otpPurpose !== 'change_email' ||
          user.pendingEmail !== cleanEmail ||
          !user.otp ||
          user.otp !== otp.trim() ||
          !user.otpExpiry ||
          user.otpExpiry < now
        ) {
          emitLog('warn', '[Auth] Failed email-change OTP attempt', {
            email: maskEmail(user.email),
            ip: req.ip,
            reason: 'invalid_or_expired_otp',
          })
          return res.status(400).json({ message: 'Invalid or expired OTP for email change' })
        }

        const duplicate = await User.findOne({ email: cleanEmail, _id: { $ne: user._id } })
        if (duplicate) {
          return res.status(409).json({ message: 'That email address is already registered' })
        }

        user.email = cleanEmail
        user.pendingEmail = null
        user.otp = undefined
        user.otpExpiry = undefined
        user.otpPurpose = null
        user.otpAttempts = 0
      }
    }

    await user.save()

    return res.status(200).json({
      message: 'Profile updated successfully',
      user: serializeSelfProfile(user),
    })
  } catch (err) {
    return sendControllerError(res, err, 'Server error updating profile', 'updateMyProfile error:')
  }
}

/**
 * GET /api/me/export
 * Rate-limited (3/day per userId). Returns requester's own profile, consent,
 * reports (with status history and photo URLs, excluding internal admin/moderation data
 * and other users' personal data), comments written by them, and audit entries about them.
 */
export const exportMyData = async (req, res) => {
  try {
    const userId = req.user.userId
    const user = await User.findById(userId)
      .populate('municipality', 'name state')
      .populate('department', 'name key')
      .select('-passwordHash -otp -otpExpiry -lastOtpSentAt -passwordSetToken -passwordSetTokenExpiry')
      .lean()

    if (!user) {
      return res.status(404).json({ message: 'User not found' })
    }

    const [reports, cityRequests, auditLogs] = await Promise.all([
      Report.find({ $or: [{ citizen: userId }, { reportedBy: userId }] })
        .populate('municipality', 'name state')
        .populate('category', 'name')
        .populate('department', 'name key')
        .populate('comments.author', 'name role')
        .sort({ createdAt: -1 })
        .lean(),
      CityRequest.find({ 'requesters.user': userId })
        .select('displayName state status requesters.$')
        .lean(),
      AuditLog.find({ $or: [{ targetUser: userId }, { actor: userId }] })
        .sort({ createdAt: -1 })
        .limit(200)
        .lean(),
    ])

    const commentsWritten = []

    const exportedReports = reports.map((r) => {
      const isPrimaryOwner = r.citizen && r.citizen.toString() === userId.toString()
      const statusHistory = [
        { event: 'reported', at: r.createdAt },
        ...(r.resolvedAt ? [{ event: 'resolved', at: r.resolvedAt }] : []),
      ]

      const sanitizedComments = (r.comments || []).map((c) => {
        const authorObj = c.author && typeof c.author === 'object' ? c.author : null
        const authorId = authorObj?._id || c.author
        const isMine = Boolean(authorId && authorId.toString() === userId.toString())

        if (isMine) {
          commentsWritten.push({
            reportId: r._id,
            ticketId: r.ticketId,
            text: c.text,
            createdAt: c.createdAt,
          })
        }

        return {
          authorRole: c.authorRole || authorObj?.role || 'user',
          authorName: authorObj?.name || (c.authorRole === 'citizen' ? 'Citizen' : 'Municipal Staff'),
          text: c.text,
          createdAt: c.createdAt,
        }
      })

      return {
        _id: r._id,
        ticketId: r.ticketId,
        title: r.title || '',
        description: r.description,
        category: r.category?.name || null,
        department: r.department?.name || null,
        municipality: r.municipality?.name || null,
        status: r.status,
        location: r.location || null,
        photoUrl: isPrimaryOwner ? (r.photoUrl || null) : null,
        resolutionPhotoUrl: isPrimaryOwner ? (r.resolutionPhotoUrl || null) : null,
        resolutionNote: r.resolutionNote || null,
        rating: isPrimaryOwner && r.rating ? r.rating : null,
        isDisputed: Boolean(r.isDisputed),
        disputeReason: isPrimaryOwner ? (r.disputeReason || null) : null,
        statusHistory,
        comments: sanitizedComments,
        createdAt: r.createdAt,
        updatedAt: r.updatedAt,
      }
    })

    // Also include comments the user wrote on reports they didn't create or join
    const seenReportIds = new Set(reports.map((r) => r._id.toString()))
    const otherCommentedReports = await Report.find({
      'comments.author': userId,
      _id: { $nin: [...seenReportIds] },
    })
      .select('ticketId comments')
      .lean()

    for (const r of otherCommentedReports) {
      for (const c of r.comments || []) {
        if (c.author && c.author.toString() === userId.toString()) {
          commentsWritten.push({
            reportId: r._id,
            ticketId: r.ticketId,
            text: c.text,
            createdAt: c.createdAt,
          })
        }
      }
    }

    const exportedCityRequests = cityRequests.map((cr) => ({
      cityName: cr.displayName,
      state: cr.state,
      status: cr.status,
      requestedAt: cr.requesters?.[0]?.at || null,
    }))

    const exportedAuditEntries = auditLogs.map((log) => {
      const safe = redactAuditDetails({ actorEmail: log.actorEmail, meta: log.meta })
      return {
        _id: log._id,
        action: log.action,
        createdAt: log.createdAt,
        isSelfActor: Boolean(log.actor && log.actor.toString() === userId.toString()),
        isTargetSelf: Boolean(log.targetUser && log.targetUser.toString() === userId.toString()),
        actorEmail: log.actor && log.actor.toString() === userId.toString() ? safe.actorEmail : undefined,
        meta: log.action.startsWith('moderation.') ? {} : safe.meta,
      }
    })

    return res.status(200).json({
      exportedAt: new Date().toISOString(),
      legalVersions: {
        privacyVersion: PRIVACY_VERSION,
        termsVersion: TERMS_VERSION,
      },
      profile: {
        id: user._id,
        name: user.name,
        email: user.email,
        phone: user.phone || '',
        role: user.role,
        municipality: user.municipality?.name || null,
        department: user.department?.name || null,
        jurisdictionStatus: user.jurisdictionStatus || (user.municipality ? 'active' : 'pending_expansion'),
        homeAddress: user.homeAddress || null,
        isVerified: Boolean(user.isVerified),
        createdAt: user.createdAt,
        updatedAt: user.updatedAt,
      },
      consent: {
        privacyVersion: user.consent?.privacyVersion || null,
        termsVersion: user.consent?.termsVersion || null,
        acceptedAt: user.consent?.acceptedAt || null,
        ageConfirmed: Boolean(user.ageConfirmed),
      },
      reports: exportedReports,
      comments: commentsWritten,
      cityRequests: exportedCityRequests,
      auditEntries: exportedAuditEntries,
      notifications: {
        mode: 'realtime_socket_only',
        items: [],
      },
    })
  } catch (err) {
    return sendControllerError(res, err, 'Server error exporting personal data', 'exportMyData error:')
  }
}

/**
 * DELETE /api/me
 * Citizen-only account deletion & anonymisation.
 * Requires OTP (purpose='delete_account') and body { confirm: 'DELETE' }.
 */
export const deleteMyAccount = async (req, res) => {
  try {
    const userId = req.user.userId
    const { otp, confirm } = req.body || {}

    const user = await User.findById(userId)
    if (!user) {
      return res.status(404).json({ message: 'User not found' })
    }

    if (user.role !== 'citizen') {
      return res.status(400).json({
        message: 'Staff, admin, and Super Admin accounts cannot be self-deleted. Ask your administrator.',
      })
    }

    if (confirm !== 'DELETE') {
      return res.status(400).json({ message: "Confirmation text 'DELETE' is required." })
    }

    if (!otp || typeof otp !== 'string') {
      return res.status(400).json({ message: 'Verification OTP is required to delete your account.' })
    }

    const now = new Date()
    const maxAttempts = envInt('LOCKOUT_MAX_ATTEMPTS', 5)
    const lockoutMinutes = envInt('LOCKOUT_MINUTES', 15)

    if (user.lockoutUntil && user.lockoutUntil > now) {
      return res.status(423).json({
        message: 'Account temporarily locked due to too many failed attempts. Please try again later.',
        code: 'ACCOUNT_LOCKED',
        lockedUntil: user.lockoutUntil,
      })
    }

    if (
      user.otpPurpose !== 'delete_account' ||
      !user.otp ||
      user.otp !== otp.trim() ||
      !user.otpExpiry ||
      user.otpExpiry < now
    ) {
      user.otpAttempts = (user.otpAttempts || 0) + 1
      if (user.otpAttempts >= maxAttempts) {
        user.lockoutUntil = new Date(now.getTime() + lockoutMinutes * 60 * 1000)
        await user.save()
        emitLog('warn', '[Auth] Failed delete-account OTP attempt', {
          email: maskEmail(user.email),
          ip: req.ip,
          reason: 'account_locked',
        })
        return res.status(423).json({
          message: `Too many invalid OTP attempts. Account locked for ${lockoutMinutes} minutes.`,
          code: 'ACCOUNT_LOCKED',
          lockedUntil: user.lockoutUntil,
        })
      }
      await user.save()
      emitLog('warn', '[Auth] Failed delete-account OTP attempt', {
        email: maskEmail(user.email),
        ip: req.ip,
        reason: 'invalid_or_expired_otp',
      })
      return res.status(400).json({ message: 'Invalid or expired OTP' })
    }

    const result = await anonymizeCitizenAccount(user._id)

    return res.status(200).json({
      message: 'Your account has been anonymised and deactivated. Civic records remain preserved under "Deleted user".',
      alreadyDeleted: result.alreadyDeleted,
      erasure: {
        completedAt: result.erasure.completedAt,
        counts: result.erasure.counts,
      },
    })
  } catch (err) {
    return sendControllerError(res, err, 'Server error deleting account', 'deleteMyAccount error:')
  }
}
