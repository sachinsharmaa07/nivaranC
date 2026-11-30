import { getDeliveryUrl } from '../services/photoStorage.js'
import { maskEmail } from './redact.js'

/**
 * Phase 8b: Role-based report presentation (photo visibility & data minimisation).
 *
 * Visibility matrix:
 *   - Unauthenticated / Public: NEVER returns photos or personal data.
 *   - Citizen (owner = primary reporter `report.citizen`): sees own `photoUrl` (unless `photoHidden`) & `resolutionPhotoUrl`.
 *   - Citizen (non-owner): NEVER sees photos (`photoUrl: null`, `resolutionPhotoUrl: null`) or others' email/phone.
 *   - Staff (same city): sees photos (`e_blur_faces` when PHOTO_BLUR_FACES=true; `null` if `photoHidden`), sees citizen display name ONLY (no email, no phone).
 *   - Admin / Super Admin (city views): sees photos even if `photoHidden` (with marker, `e_blur_faces` when PHOTO_BLUR_FACES=true), sees citizen display name + masked email (`s***@domain`), NEVER phone.
 */

function sanitizePersonForRole(person, role, { isSelf = false } = {}) {
  if (!person) return null
  if (typeof person !== 'object' || person._bsontype === 'ObjectId' || typeof person.toHexString === 'function') {
    return person
  }

  const out = { ...person }
  delete out.phone
  delete out.homeAddress
  delete out.passwordHash
  delete out.otp
  delete out.otpExpiry
  delete out.passwordSetToken

  if (role === 'staff') {
    delete out.email
    return out
  }

  if (role === 'admin' || role === 'superadmin') {
    if (out.email) {
      out.email = out.email.endsWith('@deleted.invalid') ? null : maskEmail(out.email)
    }
    return out
  }

  // Citizen caller
  if (!isSelf) {
    delete out.email
  }
  return out
}

export function isReportPrimaryOwner(report, userId) {
  if (!report || !userId) return false
  const citizenId = report.citizen?._id || report.citizen
  if (!citizenId) return false
  return citizenId.toString() === userId.toString()
}

export function presentReportForRole(reportDoc, { role = 'citizen', userId = null, blurFaces } = {}) {
  if (!reportDoc) return reportDoc
  const obj = typeof reportDoc.toObject === 'function' ? reportDoc.toObject() : { ...reportDoc }
  const isPrimaryOwner = isReportPrimaryOwner(obj, userId)
  const isPrivilegedCityViewer = role === 'admin' || role === 'staff' || role === 'superadmin'
  const modState = obj.moderation?.state || 'ok'
  const isPhotoHidden = Boolean(obj.moderation?.photoHidden)

  // 1. Photos
  if (role === 'public' || !role) {
    obj.photoUrl = null
    obj.resolutionPhotoUrl = null
  } else if (role === 'citizen') {
    if (!isPrimaryOwner) {
      obj.photoUrl = null
      obj.resolutionPhotoUrl = null
      if (isPhotoHidden) obj.photoHidden = true
    } else {
      obj.photoUrl = isPhotoHidden ? null : (obj.photoUrl || null)
      if (isPhotoHidden) obj.photoHidden = true
    }
  } else if (role === 'staff') {
    if (isPhotoHidden) {
      obj.photoUrl = null
      obj.photoHidden = true
    } else {
      obj.photoUrl = getDeliveryUrl(obj.photoUrl, { role: 'staff', blurFaces })
    }
    obj.resolutionPhotoUrl = getDeliveryUrl(obj.resolutionPhotoUrl, { role: 'staff', blurFaces })
  } else if (role === 'admin' || role === 'superadmin') {
    // City admins still see hidden photos with explicit marker so they can review/unhide
    obj.photoUrl = getDeliveryUrl(obj.photoUrl, { role, blurFaces })
    obj.resolutionPhotoUrl = getDeliveryUrl(obj.resolutionPhotoUrl, { role, blurFaces })
    if (isPhotoHidden) obj.photoHidden = true
  }

  // 2. Citizen / reportedBy / assignedTo data minimisation
  if (role === 'citizen' && !isPrimaryOwner && obj.isAnonymous) {
    obj.citizen = null
    obj.reportedBy = []
  } else {
    if (obj.citizen) {
      obj.citizen = sanitizePersonForRole(obj.citizen, role, { isSelf: isPrimaryOwner })
    }
    if (Array.isArray(obj.reportedBy)) {
      obj.reportedBy = obj.reportedBy.map((u) => {
        const uid = u?._id || u
        const selfMatch = Boolean(userId && uid && uid.toString() === userId.toString())
        return sanitizePersonForRole(u, role, { isSelf: selfMatch })
      })
    }
  }

  if (obj.assignedTo && typeof obj.assignedTo === 'object') {
    if (role === 'citizen') {
      obj.assignedTo = {
        _id: obj.assignedTo._id,
        name: obj.assignedTo.name,
      }
    } else {
      const cleanStaff = { ...obj.assignedTo }
      delete cleanStaff.phone
      if (role === 'staff' && cleanStaff.email) {
        delete cleanStaff.email
      } else if (cleanStaff.email && (role === 'admin' || role === 'superadmin')) {
        cleanStaff.email = maskEmail(cleanStaff.email)
      }
      obj.assignedTo = cleanStaff
    }
  }

  // 3. Preserve Phase 8a routing/moderation internal concealment rules
  if (role !== 'admin' && role !== 'superadmin') {
    delete obj.routedBy
    delete obj.routingHistory
    delete obj.locationMatch
    delete obj.reporterHomeMunicipality

    const isOwnerOrCoReporter =
      role === 'citizen' &&
      (isPrimaryOwner || (Array.isArray(obj.reportedBy) && obj.reportedBy.some((u) => (u?._id || u)?.toString() === userId?.toString())))

    if (isOwnerOrCoReporter && (modState === 'flagged' || modState === 'rejected')) {
      obj.moderation = {
        state: modState,
        photoHidden: isPhotoHidden,
        notice:
          modState === 'flagged'
            ? 'Your report has been received and will be reviewed before it appears publicly.'
            : 'This report was not approved for public listing.',
      }
    } else {
      delete obj.moderation
    }

    if (role === 'citizen') {
      delete obj.forwarding
    }
  }

  // Guarantee unauthenticated/public callers never receive personal objects
  if (!isPrivilegedCityViewer && role !== 'citizen') {
    obj.citizen = null
    obj.reportedBy = []
    obj.assignedTo = null
  }

  return obj
}
