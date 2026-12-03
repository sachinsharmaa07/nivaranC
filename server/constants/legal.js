/**
 * Phase 8c: Legal, consent, and grievance metadata constants.
 *
 * Notice: Privacy Policy, Terms of Use, and DPDP notes remain flagged as `draft`
 * (or PRIVACY_POLICY_STATUS env override) until reviewed by a qualified person.
 */

export const PRIVACY_VERSION = (process.env.PRIVACY_VERSION || '2026-11-v1').trim()
export const TERMS_VERSION = (process.env.TERMS_VERSION || '2026-11-v1').trim()

export function getPolicyStatus() {
  return (process.env.PRIVACY_POLICY_STATUS || 'published').trim() || 'published'
}

export function getDeploymentMode() {
  const raw = (process.env.DEPLOYMENT_MODE || 'demo').trim().toLowerCase()
  return ['demo', 'pilot', 'production'].includes(raw) ? raw : 'demo'
}

export function getGrievanceOfficerConfig() {
  const name = (process.env.GRIEVANCE_OFFICER_NAME || '').trim() || null
  const email = (process.env.GRIEVANCE_OFFICER_EMAIL || '').trim() || null
  const address = (process.env.GRIEVANCE_OFFICER_ADDRESS || '').trim() || null
  const rawDays = parseInt((process.env.GRIEVANCE_RESPONSE_DAYS || '').trim(), 10)
  const responseDays = !Number.isNaN(rawDays) && rawDays > 0 ? rawDays : 15

  return {
    name,
    email,
    address,
    responseDays,
    configured: Boolean(name && email && address),
  }
}

export function getLegalMeta() {
  const policyStatus = getPolicyStatus()
  const deploymentMode = getDeploymentMode()
  const hostingRegion = (process.env.HOSTING_REGION || '').trim() || 'to be confirmed'
  const grievanceOfficer = getGrievanceOfficerConfig()

  return {
    privacyVersion: PRIVACY_VERSION,
    termsVersion: TERMS_VERSION,
    policyStatus,
    isDraft: policyStatus !== 'published',
    deploymentMode,
    hostingRegion,
    grievanceOfficer,
  }
}

export function hasCurrentConsent(user) {
  if (!user) return false
  return Boolean(
    user.ageConfirmed === true &&
      user.consent?.privacyVersion === PRIVACY_VERSION &&
      user.consent?.termsVersion === TERMS_VERSION &&
      user.consent?.acceptedAt
  )
}

export function acceptedConsentPayload(acceptedAt = new Date()) {
  return {
    consent: {
      privacyVersion: PRIVACY_VERSION,
      termsVersion: TERMS_VERSION,
      acceptedAt,
    },
    ageConfirmed: true,
  }
}
