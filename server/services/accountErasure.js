import crypto from 'crypto'
import bcrypt from 'bcryptjs'
import User from '../models/User.js'
import Report from '../models/Report.js'
import CityRequest from '../models/CityRequest.js'
import DataErasure from '../models/DataErasure.js'
import AuditLog from '../models/AuditLog.js'
import { deletePhoto } from './photoStorage.js'
import { disconnectUserSockets } from '../config/socket.js'
import { redactString, emitLog, redactError } from '../utils/redact.js'

const INDIAN_PHONE_PATTERN = /(?:\+91[\s-]?|0)?[6-9]\d{9}/g

/**
 * Mask personal email addresses and Indian 10-digit phone numbers in free text
 * left behind on preserved civic records when a citizen deletes their account.
 */
export function maskFreeTextPII(text) {
  if (!text || typeof text !== 'string') return text
  return redactString(text).replace(INDIAN_PHONE_PATTERN, '[REDACTED]')
}

/**
 * Idempotently anonymise a citizen account while preserving routed civic reports
 * and append-only audit logs. Safe to call twice on the same userId.
 */
export async function anonymizeCitizenAccount(userId) {
  const requestedAt = new Date()
  const user = await User.findById(userId)
  if (!user) {
    const err = new Error('User not found')
    err.statusCode = 404
    throw err
  }

  if (user.role !== 'citizen') {
    const err = new Error('Staff, admin, and Super Admin accounts cannot be self-deleted. Ask your administrator.')
    err.statusCode = 400
    throw err
  }

  const userRef = crypto.createHash('sha256').update(user._id.toString()).digest('hex')

  // Idempotent return if already erased
  if (user.deletedAt) {
    const existingRecord = await DataErasure.findOne({ userRef }).sort({ completedAt: -1 }).lean()
    return {
      alreadyDeleted: true,
      erasure: existingRecord || {
        userRef,
        requestedAt: user.deletedAt,
        completedAt: user.deletedAt,
        counts: { reportsUpdated: 0, photosDeleted: 0, commentsMasked: 0, waitlistEntriesCleared: 0 },
      },
    }
  }

  const anonSuffix = crypto.randomBytes(8).toString('hex')
  const anonEmail = `deleted-${anonSuffix}@deleted.invalid`
  const unusableHash = await bcrypt.hash(crypto.randomBytes(32).toString('hex'), 10)

  user.name = 'Deleted user'
  user.email = anonEmail
  user.pendingEmail = null
  user.passwordHash = unusableHash
  user.phone = undefined
  user.city = ''
  user.state = ''
  user.homeAddress = { text: '', lat: null, lng: null }
  user.profilePhoto = { url: null, fileId: null }
  user.otp = undefined
  user.otpExpiry = undefined
  user.lastOtpSentAt = undefined
  user.otpAttempts = 0
  user.otpPurpose = null
  user.passwordSetToken = null
  user.passwordSetTokenExpiry = null
  user.isActive = false
  user.deletedAt = requestedAt
  user.tokenVersion = (user.tokenVersion ?? 0) + 1
  await user.save()

  let reportsUpdated = 0
  let photosDeleted = 0
  let commentsMasked = 0
  let waitlistEntriesCleared = 0

  // 1. Update reports authored or commented on by this citizen (preserve status, routing, SLA)
  const affectedReports = await Report.find({
    $or: [
      { citizen: user._id },
      { reportedBy: user._id },
      { 'comments.author': user._id },
    ],
  })

  for (const report of affectedReports) {
    let dirty = false
    const isOwner = report.citizen && report.citizen.toString() === user._id.toString()

    if (isOwner) {
      if (report.photoUrl) {
        try {
          await deletePhoto(report.photoUrl)
        } catch (delErr) {
          emitLog('error', '[Erasure] Photo delete failed:', redactError(delErr))
        }
        report.photoUrl = null
        photosDeleted += 1
        dirty = true
      }

      if (report.title) {
        const maskedTitle = maskFreeTextPII(report.title)
        if (maskedTitle !== report.title) {
          report.title = maskedTitle
          dirty = true
        }
      }
      if (report.description) {
        const maskedDesc = maskFreeTextPII(report.description)
        if (maskedDesc !== report.description) {
          report.description = maskedDesc
          dirty = true
        }
      }
      if (report.disputeReason) {
        const maskedDispute = maskFreeTextPII(report.disputeReason)
        if (maskedDispute !== report.disputeReason) {
          report.disputeReason = maskedDispute
          dirty = true
        }
      }
      reportsUpdated += 1
    }

    if (Array.isArray(report.comments) && report.comments.length > 0) {
      for (const comment of report.comments) {
        if (comment.author && comment.author.toString() === user._id.toString()) {
          const maskedText = maskFreeTextPII(comment.text)
          if (maskedText !== comment.text) {
            comment.text = maskedText
            dirty = true
          }
          commentsMasked += 1
        }
      }
    }

    if (dirty || isOwner) {
      await report.save()
    }
  }

  // 2. Scrub any waitlist requester details tied to this user
  const cityRequests = await CityRequest.find({ 'requesters.user': user._id })
  const anonEmailHash = crypto.createHash('sha256').update(anonEmail).digest('hex')
  for (const reqDoc of cityRequests) {
    let changed = false
    for (const entry of reqDoc.requesters || []) {
      if (entry.user && entry.user.toString() === user._id.toString()) {
        entry.userName = 'Deleted user'
        entry.userEmail = ''
        entry.userPhone = ''
        entry.emailHash = anonEmailHash
        changed = true
        waitlistEntriesCleared += 1
      }
    }
    if (changed) {
      await reqDoc.save()
    }
  }

  // 3. Disconnect active sockets immediately
  disconnectUserSockets(user._id)

  // 4. Persist non-personal DataErasure record & append-only AuditLog
  const completedAt = new Date()
  const erasure = await DataErasure.create({
    userRef,
    requestedAt,
    completedAt,
    counts: {
      reportsUpdated,
      photosDeleted,
      commentsMasked,
      waitlistEntriesCleared,
    },
  })

  try {
    await AuditLog.create({
      actor: user._id,
      actorEmail: anonEmail,
      action: 'user.account_erased',
      targetMunicipality: user.municipality || null,
      targetUser: user._id,
      meta: {
        userRef,
        counts: erasure.counts,
      },
    })
  } catch (auditErr) {
    emitLog('error', '[Erasure] AuditLog error:', redactError(auditErr))
  }

  return {
    alreadyDeleted: false,
    erasure: erasure.toObject(),
  }
}
