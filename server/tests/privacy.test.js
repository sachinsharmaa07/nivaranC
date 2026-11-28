/**
 * server/tests/privacy.test.js
 *
 * Phase 8c Test Suite: Consent, Legal Pages, Data Export & Account Anonymisation
 * Runs ONLY against MONGO_URI_TEST via the shared testDb.js guard.
 *
 * Covers all 6 areas in Phase-08-AbuseAndPrivacy-Spec.md (8c.4 & 8c.5):
 *  1. Registration checkboxes enforced (400 if unchecked), versions stored, GET /api/legal/meta public
 *  2. Consent gate: 403 CONSENT_REQUIRED on normal protected routes, exempt routes work,
 *     accept via POST /api/me/consent then proceed; ALL seeded demo roles (citizen, staff, admin, Super Admin) log in & work
 *  3. GET /api/me/export contains requester's own data only (no other person's PII or internal moderation/admin notes) & rate limited (3/day)
 *  4. Rectification (PATCH /api/me + email OTP) & Account deletion (DELETE /api/me):
 *     - Refused without OTP or confirm="DELETE"
 *     - Refused for staff, admin, Super Admin (400: "ask your administrator")
 *     - Citizen anonymized ("Deleted user"), old JWT -> 401, login blocked
 *     - Reports preserved & routed under "Deleted user", phone/email masked in text/comments
 *     - Fake photo adapter receives deletePhoto; audit log retained; DataErasure written with zero PII
 *     - Idempotent second service call harmless
 *  5. Grievance officer meta comes from env; "Not configured" missing warning in Super Admin setup status
 *  6. Passes after db:fresh:test and across repeated runs
 */

import { connectTestDB, disconnectTestDB, withConsent } from './helpers/testDb.js'

import http from 'http'
import express from 'express'
import cors from 'cors'
import dotenv from 'dotenv'
import bcrypt from 'bcryptjs'
import jwt from 'jsonwebtoken'
import mongoSanitize from 'express-mongo-sanitize'
import hpp from 'hpp'

dotenv.config()

import Municipality from '../models/Municipality.js'
import Department from '../models/Department.js'
import Category from '../models/Category.js'
import User from '../models/User.js'
import Report from '../models/Report.js'
import AuditLog from '../models/AuditLog.js'
import CityRequest from '../models/CityRequest.js'
import DataErasure from '../models/DataErasure.js'
import RateCounter from '../models/RateCounter.js'

import authRoutes from '../routes/authRoutes.js'
import reportRoutes from '../routes/reportRoutes.js'
import legalRoutes from '../routes/legalRoutes.js'
import meRoutes from '../routes/meRoutes.js'
import superadminRoutes from '../routes/superadminRoutes.js'
import adminModerationRoutes from '../routes/adminModerationRoutes.js'

import { createDefaultDepartments } from '../utils/departments.js'
import { setPhotoStorageAdapter, resetPhotoStorageAdapter } from '../services/photoStorage.js'
import { anonymizeCitizenAccount } from '../services/accountErasure.js'
import { PRIVACY_VERSION, TERMS_VERSION } from '../constants/legal.js'

const RUN_ID = `p8c_${Date.now()}_${Math.floor(Math.random() * 1000)}`
let passed = 0
let failed = 0

async function test(num, name, fn) {
  try {
    await fn()
    passed++
    console.log(`  ✅ Test ${num}: ${name}`)
  } catch (err) {
    failed++
    console.error(`  ❌ Test ${num}: ${name}`)
    console.error(`     Error: ${err.message}`)
    if (err.stack) console.error(err.stack.split('\n').slice(1, 4).join('\n'))
  }
}

function assert(cond, msg) {
  if (!cond) throw new Error(msg)
}

function buildTestApp() {
  const app = express()
  app.use(cors())
  app.use(express.json({ limit: '10mb' }))
  app.use(express.urlencoded({ extended: true, limit: '10mb' }))
  app.use(mongoSanitize())
  app.use(hpp())

  app.use('/api/auth', authRoutes)
  app.use('/api/reports', reportRoutes)
  app.use('/api/legal', legalRoutes)
  app.use('/api/me', meRoutes)
  app.use('/api/superadmin', superadminRoutes)
  app.use('/api/admin/moderation', adminModerationRoutes)

  return app
}

async function startServer(app) {
  return new Promise((resolve) => {
    const srv = http.createServer(app)
    srv.listen(0, '127.0.0.1', () => resolve({ server: srv, port: srv.address().port }))
  })
}

async function stopServer(srv) {
  if (!srv) return
  await new Promise((resolve) => srv.close(resolve))
}

async function reqJson(port, method, path, token = null, body = null) {
  const headers = { 'Content-Type': 'application/json' }
  if (token) headers['Authorization'] = `Bearer ${token}`
  const opts = { method, headers }
  if (body !== null) opts.body = JSON.stringify(body)
  const res = await fetch(`http://127.0.0.1:${port}${path}`, opts)
  const data = await res.json().catch(() => ({}))
  return { status: res.status, headers: res.headers, data }
}

function signToken(user) {
  return jwt.sign(
    {
      userId: user._id,
      role: user.role,
      municipality: user.municipality || null,
      tokenVersion: user.tokenVersion ?? 0,
    },
    process.env.JWT_SECRET,
    { expiresIn: '1d' }
  )
}

async function runTests() {
  console.log('\n==================================================')
  console.log('🧪 Running Phase 8c Consent, Legal & Privacy Rights Suite')
  console.log('==================================================\n')

  await connectTestDB()

  const savedEnv = {
    EXPORT_DAILY_LIMIT: process.env.EXPORT_DAILY_LIMIT,
    RL_OTP_SEND_PER_EMAIL: process.env.RL_OTP_SEND_PER_EMAIL,
    RL_OTP_SEND_PER_IP_HOUR: process.env.RL_OTP_SEND_PER_IP_HOUR,
    RL_AUTH_PER_IP: process.env.RL_AUTH_PER_IP,
    REPORT_MIN_GAP_SECONDS: process.env.REPORT_MIN_GAP_SECONDS,
    REPORT_DAILY_LIMIT: process.env.REPORT_DAILY_LIMIT,
    GRIEVANCE_OFFICER_NAME: process.env.GRIEVANCE_OFFICER_NAME,
    GRIEVANCE_OFFICER_EMAIL: process.env.GRIEVANCE_OFFICER_EMAIL,
    GRIEVANCE_OFFICER_ADDRESS: process.env.GRIEVANCE_OFFICER_ADDRESS,
    GRIEVANCE_RESPONSE_DAYS: process.env.GRIEVANCE_RESPONSE_DAYS,
    DEPLOYMENT_MODE: process.env.DEPLOYMENT_MODE,
    PRIVACY_POLICY_STATUS: process.env.PRIVACY_POLICY_STATUS,
  }

  process.env.RL_OTP_SEND_PER_EMAIL = '100'
  process.env.RL_OTP_SEND_PER_IP_HOUR = '200'
  process.env.RL_AUTH_PER_IP = '200'
  process.env.REPORT_MIN_GAP_SECONDS = '0'
  process.env.REPORT_DAILY_LIMIT = '100'
  process.env.EXPORT_DAILY_LIMIT = '3'

  const createdUserIds = []
  const createdReportIds = []
  const createdMuniIds = []
  const createdDeptIds = []
  const createdReqIds = []
  const deletedPhotoCalls = []
  let serverInst = null

  try {
    setPhotoStorageAdapter({
      async uploadPhoto(buf, opts) {
        return {
          url: `https://res.cloudinary.com/demo/image/upload/v1700000001/nivaran/reports/${opts.filename || 'photo.jpg'}`,
          publicId: opts.filename || 'photo.jpg',
          provider: 'fake',
        }
      },
      async deletePhoto(urlOrId) {
        deletedPhotoCalls.push(urlOrId)
        return { deleted: true }
      },
    })

    const app = buildTestApp()
    const started = await startServer(app)
    serverInst = started.server
    const port = started.port

    // Seed isolated test municipality, departments, and users
    const muni = await Municipality.create({
      name: `PrivacyCity_${RUN_ID}`,
      state: 'Punjab',
      type: 'corporation',
      isActive: true,
      centroid: { lat: 31.326, lng: 75.576 },
    })
    createdMuniIds.push(muni._id)
    const depts = await createDefaultDepartments(muni._id)
    createdDeptIds.push(...depts.map((d) => d._id))
    const roadsDept = depts.find((d) => d.sector === 'ROADS' && d.isPrimary)
    const potholeCat = await Category.findOne({ name: 'Pothole' })
    assert(potholeCat, 'Pothole category must exist in seeded test DB')

    const passHash = await bcrypt.hash('PrivacyPass@123', 10)
    const adminUser = await User.create(
      withConsent({
        name: `PrivAdmin ${RUN_ID}`,
        email: `${RUN_ID}_admin@nivaran.gov`,
        passwordHash: passHash,
        role: 'admin',
        municipality: muni._id,
        isVerified: true,
        isPrimaryAdmin: true,
        applicationStatus: 'approved',
      })
    )
    const staffUser = await User.create(
      withConsent({
        name: `PrivStaff ${RUN_ID}`,
        email: `${RUN_ID}_staff@nivaran.gov`,
        passwordHash: passHash,
        role: 'staff',
        municipality: muni._id,
        department: roadsDept._id,
        isVerified: true,
        applicationStatus: 'approved',
        employeeId: `EMP_8C_${RUN_ID}`,
        designation: 'Engineer',
      })
    )
    const superAdmin = await User.create(
      withConsent({
        name: `PrivSuper ${RUN_ID}`,
        email: `${RUN_ID}_sa@nivaran.gov`,
        passwordHash: passHash,
        role: 'superadmin',
        municipality: null,
        isVerified: true,
      })
    )
    const otherCitizen = await User.create(
      withConsent({
        name: `OtherPerson ${RUN_ID}`,
        email: `${RUN_ID}_other@example.com`,
        phone: '+919988776655',
        passwordHash: passHash,
        role: 'citizen',
        municipality: muni._id,
        isVerified: true,
      })
    )
    const targetCitizen = await User.create(
      withConsent({
        name: `Meera Citizen ${RUN_ID}`,
        email: `${RUN_ID}_meera@example.com`,
        phone: '+919876501234',
        homeAddress: { text: 'House 42 Model Town', lat: 31.326, lng: 75.576 },
        passwordHash: passHash,
        role: 'citizen',
        municipality: muni._id,
        isVerified: true,
      })
    )

    createdUserIds.push(adminUser._id, staffUser._id, superAdmin._id, otherCitizen._id, targetCitizen._id)
    const adminToken = signToken(adminUser)
    const staffToken = signToken(staffUser)
    const saToken = signToken(superAdmin)
    const otherToken = signToken(otherCitizen)
    let meeraToken = signToken(targetCitizen)

    // ─────────────────────────────────────────────────────────────────────────
    // 1. Registration checkboxes enforced & GET /api/legal/meta public
    // ─────────────────────────────────────────────────────────────────────────
    await test(1, 'Registration requires both Privacy/Terms & 18+ checkboxes (400 if omitted) and stores versions; /api/legal/meta public', async () => {
      const metaRes = await reqJson(port, 'GET', '/api/legal/meta')
      assert(metaRes.status === 200, `Expected 200 from /api/legal/meta, got ${metaRes.status}`)
      assert(metaRes.data.privacyVersion === PRIVACY_VERSION, 'privacyVersion mismatch')
      assert(metaRes.data.termsVersion === TERMS_VERSION, 'termsVersion mismatch')
      assert(metaRes.data.policyStatus === 'draft' && metaRes.data.isDraft === true, 'Expected draft status by default')

      // Missing acceptTerms
      const noTerms = await reqJson(port, 'POST', '/api/auth/register', null, {
        name: 'No Terms Citizen',
        email: `${RUN_ID}_noterms@example.com`,
        password: 'Password@123',
        role: 'citizen',
        municipality: muni._id,
        acceptTerms: false,
        ageConfirmed: true,
      })
      assert(noTerms.status === 400, `Expected 400 without acceptTerms, got ${noTerms.status}`)

      // Missing ageConfirmed
      const under18 = await reqJson(port, 'POST', '/api/auth/register', null, {
        name: 'Under18 Staff',
        email: `${RUN_ID}_under18@nivaran.gov`,
        password: 'Password@123',
        role: 'staff',
        municipality: muni._id,
        department: roadsDept._id,
        employeeId: `EMP_U18_${RUN_ID}`,
        designation: 'Officer',
        acceptTerms: true,
        ageConfirmed: false,
      })
      assert(under18.status === 400, `Expected 400 without ageConfirmed, got ${under18.status}`)

      // Valid citizen registration stores versions & timestamp
      const regEmail = `${RUN_ID}_newcit@example.com`
      const okReg = await reqJson(port, 'POST', '/api/auth/register', null, {
        name: 'Consenting Citizen',
        email: regEmail,
        password: 'Password@123',
        role: 'citizen',
        municipality: muni._id,
        acceptTerms: true,
        ageConfirmed: true,
      })
      assert(okReg.status === 201, `Expected 201 for valid registration, got ${okReg.status}: ${JSON.stringify(okReg.data)}`)

      const saved = await User.findOne({ email: regEmail })
      createdUserIds.push(saved._id)
      assert(saved.ageConfirmed === true, 'ageConfirmed must be stored true')
      assert(saved.consent?.privacyVersion === PRIVACY_VERSION, 'privacyVersion must be stored')
      assert(saved.consent?.termsVersion === TERMS_VERSION, 'termsVersion must be stored')
      assert(Boolean(saved.consent?.acceptedAt), 'acceptedAt timestamp must be stored')
    })

    // ─────────────────────────────────────────────────────────────────────────
    // 2. Consent gate + Demo login verification for all roles
    // ─────────────────────────────────────────────────────────────────────────
    await test(2, 'Consent gate returns 403 CONSENT_REQUIRED for legacy user, allows exempt endpoints, unlocks after accept; all demo logins work', async () => {
      const legacyUser = await User.create({
        name: `Legacy User ${RUN_ID}`,
        email: `${RUN_ID}_legacy@example.com`,
        passwordHash: passHash,
        role: 'citizen',
        municipality: muni._id,
        isVerified: true,
        consent: { privacyVersion: null, termsVersion: null, acceptedAt: null },
        ageConfirmed: false,
      })
      createdUserIds.push(legacyUser._id)

      const loginLegacy = await reqJson(port, 'POST', '/api/auth/login', null, {
        email: legacyUser.email,
        password: 'PrivacyPass@123',
      })
      assert(loginLegacy.status === 200 && loginLegacy.data.token, 'Legacy user login must still issue JWT for consent gate')
      assert(loginLegacy.data.user.consentRequired === true, 'Legacy login must mark consentRequired=true')
      const legacyToken = loginLegacy.data.token

      // Blocked normal routes
      const blockedReports = await reqJson(port, 'GET', '/api/reports/mine', legacyToken)
      assert(blockedReports.status === 403 && blockedReports.data.code === 'CONSENT_REQUIRED', `Expected 403 CONSENT_REQUIRED, got ${blockedReports.status}`)
      const blockedExport = await reqJson(port, 'GET', '/api/me/export', legacyToken)
      assert(blockedExport.status === 403 && blockedExport.data.code === 'CONSENT_REQUIRED', 'Export must be blocked before consent')

      // Allowed exempt routes
      const authMe = await reqJson(port, 'GET', '/api/auth/me', legacyToken)
      assert(authMe.status === 200 && authMe.data.user.consentRequired === true, '/api/auth/me must stay allowed')
      const meProfile = await reqJson(port, 'GET', '/api/me', legacyToken)
      assert(meProfile.status === 200, 'GET /api/me must stay allowed')
      const pubMeta = await reqJson(port, 'GET', '/api/legal/meta', legacyToken)
      assert(pubMeta.status === 200, 'GET /api/legal/meta must stay allowed')

      // Reject incomplete consent accept
      const badAccept = await reqJson(port, 'POST', '/api/me/consent', legacyToken, {
        acceptTerms: true,
        ageConfirmed: false,
      })
      assert(badAccept.status === 400, 'Incomplete consent accept must fail 400')

      // Accept consent and proceed
      const goodAccept = await reqJson(port, 'POST', '/api/me/consent', legacyToken, {
        acceptTerms: true,
        ageConfirmed: true,
      })
      assert(goodAccept.status === 200 && goodAccept.data.user.consentRequired === false, 'Valid consent accept must clear consentRequired')

      const afterReports = await reqJson(port, 'GET', '/api/reports/mine', legacyToken)
      assert(afterReports.status === 200, `Reports must succeed after accepting consent, got ${afterReports.status}`)

      // Logout endpoint also invalidates JWT via tokenVersion even without prior consent (test logout!)
      const logoutRes = await reqJson(port, 'POST', '/api/auth/logout', legacyToken)
      assert(logoutRes.status === 200, 'POST /api/auth/logout must succeed')
      const staleAfterLogout = await reqJson(port, 'GET', '/api/reports/mine', legacyToken)
      assert(staleAfterLogout.status === 401, `Old JWT after logout must return 401, got ${staleAfterLogout.status}`)

      // Verify ALL seeded demo roles (citizen, staff, admin) + superadmin log in with consent valid
      const demoCreds = [
        { email: 'citizen1.jalandhar@example.com', pass: 'Demo@123', checkRoute: '/api/reports/mine', role: 'citizen' },
        { email: 'staff.roads.jalandhar@nivaran.gov', pass: 'Demo@123', checkRoute: '/api/reports/assigned', role: 'staff' },
        { email: 'admin.jalandhar@nivaran.gov', pass: 'Demo@123', checkRoute: '/api/reports', role: 'admin' },
      ]
      for (const cred of demoCreds) {
        const resLogin = await reqJson(port, 'POST', '/api/auth/login', null, {
          email: cred.email,
          password: cred.pass,
        })
        assert(resLogin.status === 200 && resLogin.data.token, `Demo login failed for ${cred.email}: ${resLogin.status}`)
        assert(resLogin.data.user.consentRequired === false, `Seeded demo user ${cred.email} must already have consentRequired=false`)
        const roleRoute = await reqJson(port, 'GET', cred.checkRoute, resLogin.data.token)
        assert(roleRoute.status === 200, `Demo ${cred.role} route ${cred.checkRoute} failed: ${roleRoute.status}`)
      }
      const saLogin = await reqJson(port, 'POST', '/api/auth/login', null, {
        email: superAdmin.email,
        password: 'PrivacyPass@123',
      })
      assert(saLogin.status === 200 && saLogin.data.user.consentRequired === false, 'Super Admin login must work cleanly')
    })

    // Create seeded records owned by targetCitizen for Export & Deletion tests
    const openReport = await Report.create({
      ticketId: `CIV-8C-OPEN-${RUN_ID}`,
      municipality: muni._id,
      citizen: targetCitizen._id,
      category: potholeCat._id,
      department: roadsDept._id,
      assignedTo: staffUser._id,
      routedBy: 'sector_primary',
      title: `Broken road call ${targetCitizen.email}`,
      description: `Large pothole near Model Town call +919876501234 or email ${targetCitizen.email}`,
      photoUrl: `https://res.cloudinary.com/demo/image/upload/v1700000001/nivaran/reports/meera-photo-${RUN_ID}.jpg`,
      location: { lat: 31.326, lng: 75.576 },
      geoPoint: { type: 'Point', coordinates: [75.576, 31.326] },
      status: 'in_progress',
      reportedBy: [targetCitizen._id],
      comments: [
        {
          author: otherCitizen._id,
          authorRole: 'citizen',
          text: 'Other neighbor comment here',
        },
        {
          author: targetCitizen._id,
          authorRole: 'citizen',
          text: 'My follow up phone 9876501234',
        },
      ],
      moderation: {
        state: 'ok',
        flags: ['internal_flag_hidden_from_export'],
        reason: 'Secret admin moderation note',
      },
    })
    createdReportIds.push(openReport._id)

    const waitlistDoc = await CityRequest.create({
      name: `testtown_${RUN_ID.toLowerCase()}`,
      displayName: `TestTown_${RUN_ID}`,
      state: 'Punjab',
      requestCount: 1,
      requesters: [
        {
          emailHash: 'placeholder_hash',
          user: targetCitizen._id,
          userName: targetCitizen.name,
          userEmail: targetCitizen.email,
          userPhone: targetCitizen.phone,
        },
      ],
    })
    createdReqIds.push(waitlistDoc._id)

    await AuditLog.create({
      actor: adminUser._id,
      actorEmail: adminUser.email,
      action: 'moderation.reject',
      targetMunicipality: muni._id,
      targetUser: targetCitizen._id,
      meta: { secretAdminNote: 'Internal flag explanation', email: adminUser.email },
    })

    // ─────────────────────────────────────────────────────────────────────────
    // 3. Export my data (own data only + 3/day rate limit)
    // ─────────────────────────────────────────────────────────────────────────
    await test(3, 'GET /api/me/export returns own data only (no other person PII or moderation notes) & enforces 3/day limit', async () => {
      const exp1 = await reqJson(port, 'GET', '/api/me/export', meeraToken)
      assert(exp1.status === 200, `Expected 200 on export, got ${exp1.status}: ${JSON.stringify(exp1.data)}`)

      const dump = exp1.data
      assert(dump.profile?.email === targetCitizen.email, 'Export must contain requester own email')
      assert(dump.consent?.privacyVersion === PRIVACY_VERSION, 'Export must contain consent record')
      assert(dump.reports.length === 1 && dump.reports[0].ticketId === openReport.ticketId, 'Export must include requester report')
      assert(dump.reports[0].photoUrl === openReport.photoUrl, 'Export must include requester own photoUrl')
      assert(dump.comments.some((c) => c.text.includes('9876501234')), 'Export must include requester comments')
      assert(dump.cityRequests.length === 1, 'Export must include requester city request summary')

      const expStr = JSON.stringify(dump)
      assert(!expStr.includes(otherCitizen.email) && !expStr.includes(otherCitizen.phone), 'Export must NEVER include other users email or phone')
      assert(!expStr.includes('internal_flag_hidden_from_export'), 'Export must NEVER include moderation flags')
      assert(!expStr.includes('Secret admin moderation note') && !expStr.includes('Internal flag explanation'), 'Export must NEVER include internal admin notes')

      // Check other commenter appears with role & display name only (no author _id / email / phone)
      const otherComment = dump.reports[0].comments.find((c) => c.text.includes('neighbor comment'))
      assert(otherComment && otherComment.authorRole === 'citizen' && otherComment.authorName === otherCitizen.name, 'Other commenter should show role & name only')
      assert(!otherComment.author && !otherComment._id, 'Other commenter IDs must not leak')

      // Rate limit: hits 2 & 3 succeed, 4th returns 429
      const exp2 = await reqJson(port, 'GET', '/api/me/export', meeraToken)
      const exp3 = await reqJson(port, 'GET', '/api/me/export', meeraToken)
      const exp4 = await reqJson(port, 'GET', '/api/me/export', meeraToken)
      assert(exp2.status === 200 && exp3.status === 200, 'Exports 2 and 3 within daily limit must succeed')
      assert(exp4.status === 429 && exp4.data.code === 'RATE_LIMITED', `4th export must be 429 RATE_LIMITED, got ${exp4.status}`)
    })

    // ─────────────────────────────────────────────────────────────────────────
    // 4. Rectification & Account deletion / anonymisation
    // ─────────────────────────────────────────────────────────────────────────
    await test(4, 'Rectification works; DELETE /api/me refuses staff/admin/SA & bad OTP/confirm; anonymises citizen, keeps routed reports, deletes photos, 401 old JWT', async () => {
      // 4a. Rectification: PATCH name & phone, and email requires OTP
      const patchRes = await reqJson(port, 'PATCH', '/api/me', meeraToken, {
        name: `Meera Updated ${RUN_ID}`,
        phone: '+919811223344',
      })
      assert(patchRes.status === 200 && patchRes.data.user.phone === '+919811223344', 'Profile name/phone PATCH must succeed')

      const emailNoOtp = await reqJson(port, 'PATCH', '/api/me', meeraToken, {
        email: `${RUN_ID}_meera_new@example.com`,
      })
      assert(emailNoOtp.status === 400, 'Email change without OTP must return 400')

      const reqEmailOtp = await reqJson(port, 'POST', '/api/me/otp', meeraToken, {
        purpose: 'change_email',
        newEmail: `${RUN_ID}_meera_new@example.com`,
      })
      assert(reqEmailOtp.status === 200, `Email change OTP send failed: ${reqEmailOtp.status}`)
      const meeraAfterOtp = await User.findById(targetCitizen._id)
      const emailOk = await reqJson(port, 'PATCH', '/api/me', meeraToken, {
        email: `${RUN_ID}_meera_new@example.com`,
        otp: meeraAfterOtp.otp,
      })
      assert(emailOk.status === 200 && emailOk.data.user.email === `${RUN_ID}_meera_new@example.com`, 'Email change with valid OTP must succeed')

      // 4b. Staff, Admin & Super Admin self-delete refused (400: "ask your administrator")
      for (const [label, tok] of [['staff', staffToken], ['admin', adminToken], ['superadmin', saToken]]) {
        const deny = await reqJson(port, 'DELETE', '/api/me', tok, { otp: '123456', confirm: 'DELETE' })
        assert(deny.status === 400 && deny.data.message.toLowerCase().includes('ask your administrator'), `${label} self-delete must be 400`)
      }

      // 4c. Citizen deletion guards (missing OTP / missing confirm)
      const reqDelOtp = await reqJson(port, 'POST', '/api/me/otp', meeraToken, { purpose: 'delete_account' })
      assert(reqDelOtp.status === 200, `Delete OTP request failed: ${reqDelOtp.status}`)
      const meeraDelOtpUser = await User.findById(targetCitizen._id)

      const noConfirm = await reqJson(port, 'DELETE', '/api/me', meeraToken, {
        otp: meeraDelOtpUser.otp,
        confirm: 'wrong',
      })
      assert(noConfirm.status === 400, 'Delete without confirm="DELETE" must fail 400')

      const badOtp = await reqJson(port, 'DELETE', '/api/me', meeraToken, {
        otp: '000000',
        confirm: 'DELETE',
      })
      assert(badOtp.status === 400, 'Delete with wrong OTP must fail 400')

      // 4d. Perform real deletion
      const delOk = await reqJson(port, 'DELETE', '/api/me', meeraToken, {
        otp: meeraDelOtpUser.otp,
        confirm: 'DELETE',
      })
      assert(delOk.status === 200 && delOk.data.erasure?.counts?.photosDeleted === 1, `Expected successful deletion with 1 photo deleted, got ${JSON.stringify(delOk.data)}`)

      // Fake adapter received deletePhoto call
      assert(deletedPhotoCalls.includes(openReport.photoUrl), 'Fake photo adapter must have received photo deletion')

      // Old JWT now returns 401
      const oldJwtRes = await reqJson(port, 'GET', '/api/me', meeraToken)
      assert(oldJwtRes.status === 401, `Deleted user old JWT must return 401, got ${oldJwtRes.status}`)

      // Cannot log in with old or updated email
      const oldLogin = await reqJson(port, 'POST', '/api/auth/login', null, {
        email: `${RUN_ID}_meera_new@example.com`,
        password: 'PrivacyPass@123',
      })
      assert(oldLogin.status === 401, 'Deleted user login must return 401')

      // DB User record anonymised
      const erasedUser = await User.findById(targetCitizen._id)
      assert(erasedUser.name === 'Deleted user', 'User name must be anonymised')
      assert(erasedUser.email.endsWith('@deleted.invalid'), 'User email must be replaced with @deleted.invalid')
      assert(!erasedUser.phone && !erasedUser.homeAddress?.text, 'Phone and homeAddress must be wiped')
      assert(erasedUser.isActive === false && Boolean(erasedUser.deletedAt), 'isActive=false and deletedAt must be set')

      // Report still exists & routed under "Deleted user", photoUrl cleared, PII masked in text/comments
      const keptReport = await Report.findById(openReport._id).populate('citizen', 'name email')
      assert(keptReport && keptReport.citizen.name === 'Deleted user', 'Report must stay with Deleted user')
      assert(keptReport.status === 'in_progress' && keptReport.department.toString() === roadsDept._id.toString(), 'Open ticket routing & status must remain intact')
      assert(keptReport.photoUrl === null, 'Report photoUrl must be cleared')
      assert(!keptReport.description.includes('9876501234') && !keptReport.description.includes(targetCitizen.email), 'Report text PII must be masked')
      assert(!keptReport.comments[1].text.includes('9876501234'), 'Comment PII must be masked')

      // Waitlist PII scrubbed
      const keptWaitlist = await CityRequest.findById(waitlistDoc._id)
      assert(keptWaitlist.requesters[0].userName === 'Deleted user' && keptWaitlist.requesters[0].userEmail === '', 'Waitlist requester PII must be cleared')

      // Audit logs retained & DataErasure created without PII
      const auditCount = await AuditLog.countDocuments({ targetUser: targetCitizen._id })
      assert(auditCount >= 1, 'Append-only AuditLog entries must remain')

      const erasureDoc = await DataErasure.findOne().sort({ completedAt: -1 }).lean()
      assert(erasureDoc && erasureDoc.counts.reportsUpdated === 1 && erasureDoc.counts.photosDeleted === 1, 'DataErasure record must store counts')
      const erasureStr = JSON.stringify(erasureDoc)
      assert(!erasureStr.includes('meera') && !erasureStr.includes('9876501234'), 'DataErasure must contain zero personal data')

      // Idempotent second call at service level is harmless
      const secondCall = await anonymizeCitizenAccount(targetCitizen._id)
      assert(secondCall.alreadyDeleted === true, 'Second erasure call must be idempotent and harmless')
    })

    // ─────────────────────────────────────────────────────────────────────────
    // 5. Grievance env config & Super Admin setup-status warning
    // ─────────────────────────────────────────────────────────────────────────
    await test(5, 'Grievance meta reads env vars & missing officer config triggers warning in Super Admin setup status', async () => {
      delete process.env.GRIEVANCE_OFFICER_NAME
      delete process.env.GRIEVANCE_OFFICER_EMAIL
      delete process.env.GRIEVANCE_OFFICER_ADDRESS
      process.env.GRIEVANCE_RESPONSE_DAYS = '15'

      const missingMeta = await reqJson(port, 'GET', '/api/legal/meta')
      assert(missingMeta.status === 200 && missingMeta.data.grievanceOfficer.configured === false, 'Unconfigured officer must report configured=false')
      assert(missingMeta.data.grievanceOfficer.name === null && missingMeta.data.grievanceOfficer.email === null, 'Missing officer fields must be null')

      const saSetupMissing = await reqJson(port, 'GET', '/api/superadmin/setup-status', saToken)
      assert(saSetupMissing.status === 200 && saSetupMissing.data.grievanceOfficerConfigured === false, 'Super Admin setup status must flag unconfigured officer')
      assert(saSetupMissing.data.warnings.some((w) => w.key === 'grievance_officer'), 'Super Admin setup status must include grievance_officer warning item')

      const saOverviewMissing = await reqJson(port, 'GET', '/api/superadmin/overview', saToken)
      assert(saOverviewMissing.status === 200 && saOverviewMissing.data.setupStatus?.warnings?.length >= 1, 'Super Admin overview must include setupStatus warnings')

      // Configure officer via env
      process.env.GRIEVANCE_OFFICER_NAME = 'Asha Verma'
      process.env.GRIEVANCE_OFFICER_EMAIL = 'grievance@nivaran.example.in'
      process.env.GRIEVANCE_OFFICER_ADDRESS = 'Sector 17, Chandigarh'
      process.env.GRIEVANCE_RESPONSE_DAYS = '21'

      const configuredMeta = await reqJson(port, 'GET', '/api/legal/meta')
      assert(
        configuredMeta.data.grievanceOfficer.configured === true &&
          configuredMeta.data.grievanceOfficer.name === 'Asha Verma' &&
          configuredMeta.data.grievanceOfficer.responseDays === 21,
        'Configured officer fields must reflect env values'
      )

      const saSetupOk = await reqJson(port, 'GET', '/api/superadmin/setup-status', saToken)
      assert(saSetupOk.data.grievanceOfficerConfigured === true && saSetupOk.data.ready === true && saSetupOk.data.warnings.length === 0, 'Configured officer clears warning')
    })
  } finally {
    resetPhotoStorageAdapter()

    for (const [k, v] of Object.entries(savedEnv)) {
      if (v === undefined) delete process.env[k]
      else process.env[k] = v
    }

    try {
      if (createdReportIds.length) await Report.deleteMany({ _id: { $in: createdReportIds } })
      if (createdReqIds.length) await CityRequest.deleteMany({ _id: { $in: createdReqIds } })
      if (createdUserIds.length) {
        await AuditLog.deleteMany({ $or: [{ actor: { $in: createdUserIds } }, { targetUser: { $in: createdUserIds } }] })
        await User.deleteMany({ _id: { $in: createdUserIds } })
      }
      if (createdDeptIds.length) await Department.deleteMany({ _id: { $in: createdDeptIds } })
      if (createdMuniIds.length) await Municipality.deleteMany({ _id: { $in: createdMuniIds } })
      await DataErasure.deleteMany({})
      await RateCounter.deleteMany({})
    } catch (cleanErr) {
      console.warn('[cleanup] Warning:', cleanErr.message)
    }

    await stopServer(serverInst)
    await disconnectTestDB()
  }

  console.log(`\n──────────────────────────────────────────────────`)
  console.log(`Results: ${passed} passed, ${failed} failed out of ${passed + failed}`)
  if (failed === 0) {
    console.log('🎉 All Phase 8c Consent, Legal & Privacy Rights tests passed!\n')
    process.exit(0)
  } else {
    console.error(`💥 ${failed} privacy test(s) failed!\n`)
    process.exit(1)
  }
}

runTests().catch((err) => {
  console.error('Fatal error running privacy test suite:', err)
  process.exit(1)
})
