/**
 * server/tests/abuse.test.js
 *
 * Phase 8a Test Suite: Abuse Controls
 * Runs ONLY against MONGO_URI_TEST via the shared testDb.js guard.
 *
 * Covers all 8 required areas from Phase-08-AbuseAndPrivacy-Spec.md (8a.5):
 *  1. Rate limiters & 429 shape (code: RATE_LIMITED, Retry-After), restart persistence, lockout & reset
 *  2. Counter store atomicity (concurrent hits) and TTL expiry (expired doc ignored)
 *  3. checkText flags (each flag positive) and 0 flags on 4 normal/Hinglish civic descriptions
 *  4. Flagged report lifecycle (saved, owner-visible, hidden from public/map/nearby/duplicates/stats, unrouted, no SLA, clear routes it, cross-city admin 404, hide/show photo)
 *  5. Reject -> strike -> auto-restriction -> 403 REPORTING_RESTRICTED -> lift; staff/admin/superadmin cannot be restricted; Super Admin refused
 *  6. Analytics exclude rejected and show flagged separately (brute-force equality on seeded data)
 *  7. Operator injection ($ne) and HTML stripping, over-length text
 *  8. Audit entries with reasons for clear, reject, hide_photo, show_photo, restrict_user, lift_restriction
 */

import { connectTestDB, disconnectTestDB, withConsent, testConsentRegisterFields } from './helpers/testDb.js'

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
import RateCounter from '../models/RateCounter.js'

import authRoutes from '../routes/authRoutes.js'
import reportRoutes from '../routes/reportRoutes.js'
import analyticsRoutes from '../routes/analyticsRoutes.js'
import publicRoutes from '../routes/publicRoutes.js'
import categoryRoutes from '../routes/categoryRoutes.js'
import adminModerationRoutes from '../routes/adminModerationRoutes.js'

import { hit, get, reset } from '../services/counterStore.js'
import { auth } from '../middleware/auth.js'
import { globalLimiter, uploadLimiter } from '../middleware/rateLimits.js'
import { checkText } from '../utils/contentChecks.js'
import { checkForDuplicate } from '../algorithms/duplicateDetection.js'
import { createDefaultDepartments } from '../utils/departments.js'

const RUN_ID = `abuse_${Date.now()}_${Math.floor(Math.random() * 1000)}`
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

  app.get('/api/health', (req, res) => res.json({ status: 'ok' }))
  app.use('/api', globalLimiter)

  app.use('/api/auth', authRoutes)
  app.use('/api/reports', reportRoutes)
  app.use('/api/categories', categoryRoutes)
  app.use('/api/analytics', analyticsRoutes)
  app.use('/api/public', publicRoutes)
  app.use('/api/admin/moderation', adminModerationRoutes)

  // Minimal upload-limiter probe route (authenticated + uploadLimiter)
  app.post('/api/test-upload-limit', auth, (req, res, next) => {
    if (req.headers['x-fake-file'] === '1') {
      req.file = { originalname: 'test.jpg', mimetype: 'image/jpeg', buffer: Buffer.from('abc') }
    }
    next()
  }, uploadLimiter, (req, res) => res.status(200).json({ ok: true }))

  app.use((err, req, res, next) => {
    res.status(err.statusCode || 500).json({ message: err.message || 'Error' })
  })
  return app
}

async function startServer(app) {
  return new Promise((resolve) => {
    const srv = http.createServer(app)
    srv.listen(0, '127.0.0.1', () => {
      resolve({ server: srv, port: srv.address().port })
    })
  })
}

async function stopServer(srv) {
  if (!srv) return
  await new Promise((resolve) => srv.close(resolve))
}

async function req(port, method, path, token = null, body = null, extraHeaders = {}) {
  const headers = { 'Content-Type': 'application/json', ...extraHeaders }
  if (token) headers['Authorization'] = `Bearer ${token}`
  const opts = { method, headers }
  if (body !== null) opts.body = JSON.stringify(body)
  const res = await fetch(`http://127.0.0.1:${port}${path}`, opts)
  let data = null
  try { data = await res.json() } catch { data = {} }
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
    process.env.JWT_SECRET || 'test_jwt_secret',
    { expiresIn: '1h' }
  )
}

async function runTests() {
  console.log('\n==================================================')
  console.log('🧪 Running Phase 8a Abuse Controls Test Suite')
  console.log('==================================================\n')

  await connectTestDB()

  // Save & restore env overrides cleanly
  const envKeys = [
    'RL_OTP_SEND_PER_EMAIL', 'RL_OTP_SEND_PER_EMAIL_WINDOW_MIN',
    'RL_OTP_SEND_PER_IP_HOUR', 'RL_AUTH_PER_IP', 'RL_AUTH_PER_IP_WINDOW_MIN',
    'LOCKOUT_MAX_ATTEMPTS', 'LOCKOUT_MINUTES',
    'REPORT_DAILY_LIMIT', 'REPORT_MIN_GAP_SECONDS',
    'COMMENT_HOURLY_LIMIT', 'UPLOAD_HOURLY_LIMIT',
    'API_GLOBAL_LIMIT', 'STRIKES_FOR_RESTRICTION', 'RESTRICTION_DAYS',
    'SPAM_BURST_MAX',
  ]
  const savedEnv = Object.fromEntries(envKeys.map((k) => [k, process.env[k]]))

  // Permissive defaults unless overridden by a specific test
  process.env.RL_OTP_SEND_PER_EMAIL = '50'
  process.env.RL_OTP_SEND_PER_IP_HOUR = '50'
  process.env.RL_AUTH_PER_IP = '50'
  process.env.LOCKOUT_MAX_ATTEMPTS = '5'
  process.env.LOCKOUT_MINUTES = '15'
  process.env.REPORT_DAILY_LIMIT = '50'
  process.env.REPORT_MIN_GAP_SECONDS = '0'
  process.env.COMMENT_HOURLY_LIMIT = '50'
  process.env.UPLOAD_HOURLY_LIMIT = '50'
  process.env.API_GLOBAL_LIMIT = '500'
  process.env.STRIKES_FOR_RESTRICTION = '3'
  process.env.RESTRICTION_DAYS = '7'
  process.env.SPAM_BURST_MAX = '50'

  const createdUserIds = []
  const createdReportIds = []
  const createdMuniIds = []
  const createdDeptIds = []
  const createdCounterKeys = []

  let serverInst = null
  let port = null

  try {
    const started = await startServer(buildTestApp())
    serverInst = started.server
    port = started.port

    // Clean any leftover fixtures from crashed runs
    await User.deleteMany({ email: /^abuse_/ })
    await Report.deleteMany({ description: /abuse_\d+/ })

    // Create two isolated test cities + depts + users
    const muniA = await Municipality.create({
      name: `AbuseCityA_${RUN_ID}`,
      state: 'Punjab',
      type: 'corporation',
      lgdCode: `LGD_AA_${RUN_ID}`,
      isActive: true,
      centroid: { lat: 31.326, lng: 75.576 },
    })
    createdMuniIds.push(muniA._id)

    const muniB = await Municipality.create({
      name: `AbuseCityB_${RUN_ID}`,
      state: 'Punjab',
      type: 'council',
      lgdCode: `LGD_AB_${RUN_ID}`,
      isActive: true,
      centroid: { lat: 30.901, lng: 75.857 },
    })
    createdMuniIds.push(muniB._id)

    const deptsA = await createDefaultDepartments(muniA._id)
    const deptsB = await createDefaultDepartments(muniB._id)
    createdDeptIds.push(...deptsA.map((d) => d._id), ...deptsB.map((d) => d._id))
    const roadsDeptA = deptsA.find((d) => d.sector === 'ROADS' && d.isPrimary)

    const passHash = await bcrypt.hash('AbuseTest@123', 10)
    const adminA = await User.create(withConsent({
      name: `AdminA ${RUN_ID}`,
      email: `${RUN_ID}_admina@nivaran.gov`,
      passwordHash: passHash,
      role: 'admin',
      municipality: muniA._id,
      isVerified: true,
      isPrimaryAdmin: true,
      applicationStatus: 'approved',
    }))
    const adminB = await User.create(withConsent({
      name: `AdminB ${RUN_ID}`,
      email: `${RUN_ID}_adminb@nivaran.gov`,
      passwordHash: passHash,
      role: 'admin',
      municipality: muniB._id,
      isVerified: true,
      isPrimaryAdmin: true,
      applicationStatus: 'approved',
    }))
    const superAdmin = await User.create(withConsent({
      name: `SuperAdmin ${RUN_ID}`,
      email: `${RUN_ID}_sa@nivaran.gov`,
      passwordHash: passHash,
      role: 'superadmin',
      municipality: null,
      isVerified: true,
    }))
    const staffA = await User.create(withConsent({
      name: `StaffA ${RUN_ID}`,
      email: `${RUN_ID}_staffa@nivaran.gov`,
      passwordHash: passHash,
      role: 'staff',
      municipality: muniA._id,
      department: roadsDeptA._id,
      isVerified: true,
      applicationStatus: 'approved',
      employeeId: `EMP_${RUN_ID}`,
      designation: 'Engineer',
    }))
    const citizenA1 = await User.create(withConsent({
      name: `CitizenA1 ${RUN_ID}`,
      email: `${RUN_ID}_cita1@example.com`,
      passwordHash: passHash,
      role: 'citizen',
      municipality: muniA._id,
      isVerified: true,
    }))
    const citizenA2 = await User.create(withConsent({
      name: `CitizenA2 ${RUN_ID}`,
      email: `${RUN_ID}_cita2@example.com`,
      passwordHash: passHash,
      role: 'citizen',
      municipality: muniA._id,
      isVerified: true,
    }))
    const citizenB1 = await User.create(withConsent({
      name: `CitizenB1 ${RUN_ID}`,
      email: `${RUN_ID}_citb1@example.com`,
      passwordHash: passHash,
      role: 'citizen',
      municipality: muniB._id,
      isVerified: true,
    }))
    createdUserIds.push(
      adminA._id, adminB._id, superAdmin._id, staffA._id,
      citizenA1._id, citizenA2._id, citizenB1._id
    )

    const adminAToken = signToken(adminA)
    const adminBToken = signToken(adminB)
    const saToken = signToken(superAdmin)
    const staffAToken = signToken(staffA)
    const citA1Token = signToken(citizenA1)
    const citA2Token = signToken(citizenA2)

    const potholeCat = await Category.findOne({ name: 'Pothole' }) || await Category.findOne()
    assert(potholeCat, 'Seeded category Pothole must exist')

    // ─────────────────────────────────────────────────────────────────────────
    // Area 2: Counter store atomicity & TTL expiry
    // ─────────────────────────────────────────────────────────────────────────
    await test(1, 'Counter store: TTL index exists, atomic concurrent hits reach exact count, expired docs ignored', async () => {
      const atomicKey = `${RUN_ID}:atomic`
      createdCounterKeys.push(atomicKey)
      await reset(atomicKey)

      const results = await Promise.all(
        Array.from({ length: 10 }, () => hit(atomicKey, 60_000))
      )
      const counts = results.map((r) => r.count).sort((a, b) => a - b)
      assert(counts[counts.length - 1] === 10, `Expected max concurrent count 10, got ${JSON.stringify(counts)}`)
      const current = await get(atomicKey)
      assert(current && current.count === 10, `Expected get() === 10, got ${current?.count}`)

      // TTL index verification
      const indexes = await RateCounter.collection.indexes()
      const ttlIdx = indexes.find((idx) => idx.key?.expiresAt === 1 && idx.expireAfterSeconds === 0)
      assert(Boolean(ttlIdx), 'RateCounter must have TTL index on expiresAt with expireAfterSeconds: 0')

      // Insert already-expired document and verify get() ignores it and hit() resets to 1
      const expiredKey = `${RUN_ID}:expired`
      createdCounterKeys.push(expiredKey)
      await RateCounter.deleteOne({ key: expiredKey })
      await RateCounter.create({
        key: expiredKey,
        count: 99,
        expiresAt: new Date(Date.now() - 10_000),
      })

      const readExpired = await get(expiredKey)
      assert(readExpired === null, `Expected get() on expired doc to return null, got ${JSON.stringify(readExpired)}`)

      const resetHit = await hit(expiredKey, 60_000)
      assert(resetHit.count === 1, `Expected hit() after expiry to reset count to 1, got ${resetHit.count}`)
    })

    // ─────────────────────────────────────────────────────────────────────────
    // Area 1: Rate limiters, 429 shape, restart persistence & account lockout
    // ─────────────────────────────────────────────────────────────────────────
    await test(2, 'Rate limiters: OTP email/IP, auth IP, global skip /api/health, 429 shape, and restart persistence', async () => {
      try {
        await RateCounter.deleteMany({})

        // 2a. Auth IP limiter + persistence across server restart
        process.env.RL_AUTH_PER_IP = '3'
        for (let i = 0; i < 3; i++) {
          const r = await req(port, 'POST', '/api/auth/login', null, {
            email: 'nobody@example.com',
            password: 'wrong',
          })
          assert(r.status === 401, `Expected 401 before limit, got ${r.status}`)
        }

        // Restart server cleanly (Mongo counter must survive restart!)
        await stopServer(serverInst)
        const restarted = await startServer(buildTestApp())
        serverInst = restarted.server
        port = restarted.port

        const rBlocked = await req(port, 'POST', '/api/auth/login', null, {
          email: 'nobody@example.com',
          password: 'wrong',
        })
        assert(rBlocked.status === 429, `Expected 429 after server restart, got ${rBlocked.status}`)
        assert(rBlocked.data.code === 'RATE_LIMITED', `Expected code RATE_LIMITED, got ${rBlocked.data.code}`)
        assert(Number(rBlocked.headers.get('retry-after')) >= 1, 'Expected Retry-After header on 429')

        // 2b. OTP send per email (reset IP bucket first)
        await RateCounter.deleteMany({})
        process.env.RL_OTP_SEND_PER_EMAIL = '2'
        process.env.RL_OTP_SEND_PER_IP_HOUR = '20'
        const otpEmail = `${RUN_ID}_otp_rate@example.com`
        // Request 1 & 2 hit counter (resend-otp returns 404 for unknown user AFTER otpSendEmailLimiter counts)
        await req(port, 'POST', '/api/auth/resend-otp', null, { email: otpEmail })
        await req(port, 'POST', '/api/auth/resend-otp', null, { email: otpEmail })
        const otpEmail3 = await req(port, 'POST', '/api/auth/resend-otp', null, { email: otpEmail })
        assert(otpEmail3.status === 429 && otpEmail3.data.code === 'RATE_LIMITED', `Expected 429 RATE_LIMITED on OTP email limit, got ${otpEmail3.status}`)
        assert(Number(otpEmail3.headers.get('retry-after')) >= 1, 'Expected Retry-After on OTP email 429')

        // 2c. OTP send per IP
        await RateCounter.deleteMany({})
        process.env.RL_OTP_SEND_PER_EMAIL = '50'
        process.env.RL_OTP_SEND_PER_IP_HOUR = '2'
        await req(port, 'POST', '/api/auth/resend-otp', null, { email: `${RUN_ID}_a@example.com` })
        await req(port, 'POST', '/api/auth/resend-otp', null, { email: `${RUN_ID}_b@example.com` })
        const otpIp3 = await req(port, 'POST', '/api/auth/resend-otp', null, { email: `${RUN_ID}_c@example.com` })
        assert(otpIp3.status === 429 && otpIp3.data.code === 'RATE_LIMITED', `Expected 429 RATE_LIMITED on OTP IP limit, got ${otpIp3.status}`)

        // 2d. Global limiter + /api/health exemption
        await RateCounter.deleteMany({})
        process.env.API_GLOBAL_LIMIT = '2'
        await req(port, 'GET', '/api/categories')
        await req(port, 'GET', '/api/categories')
        const g3 = await req(port, 'GET', '/api/categories')
        assert(g3.status === 429 && g3.data.code === 'RATE_LIMITED', `Expected 429 on global limit, got ${g3.status}`)
        const healthRes = await req(port, 'GET', '/api/health')
        assert(healthRes.status === 200, `Health check must never be rate limited, got ${healthRes.status}`)
      } finally {
        process.env.RL_AUTH_PER_IP = '100'
        process.env.RL_OTP_SEND_PER_EMAIL = '50'
        process.env.RL_OTP_SEND_PER_IP_HOUR = '50'
        process.env.API_GLOBAL_LIMIT = '500'
        await RateCounter.deleteMany({})
      }
    })

    await test(3, 'User-id limiters: report min-gap & daily limit, comment hourly, upload hourly (user A blocked, user B unaffected)', async () => {
      try {
        await RateCounter.deleteMany({})
        // 3a. Report min-gap (user-scoped, NOT IP)
        process.env.REPORT_MIN_GAP_SECONDS = '30'
        process.env.REPORT_DAILY_LIMIT = '10'
        const repA1 = await req(port, 'POST', '/api/reports', citA1Token, {
          category: potholeCat._id,
          description: `Pothole near Model Town circle ${RUN_ID} one`,
          lat: muniA.centroid.lat,
          lng: muniA.centroid.lng,
          forceNew: true,
        })
        assert(repA1.status === 201, `First report must succeed, got ${repA1.status}`)
        createdReportIds.push(repA1.data.report.id)

        const repA2Gap = await req(port, 'POST', '/api/reports', citA1Token, {
          category: potholeCat._id,
          description: `Pothole near Model Town circle ${RUN_ID} two`,
          lat: muniA.centroid.lat,
          lng: muniA.centroid.lng,
          forceNew: true,
        })
        assert(repA2Gap.status === 429 && repA2Gap.data.code === 'RATE_LIMITED', `Expected 429 on min gap, got ${repA2Gap.status}`)
        assert(Number(repA2Gap.headers.get('retry-after')) >= 1, 'Expected Retry-After on report gap 429')

        // Different user on same IP is NOT blocked
        const repB1 = await req(port, 'POST', '/api/reports', citA2Token, {
          category: potholeCat._id,
          description: `Streetlight fault near Bus Stand ${RUN_ID} other user`,
          lat: muniA.centroid.lat,
          lng: muniA.centroid.lng,
          forceNew: true,
        })
        assert(repB1.status === 201, `Second user on same IP must not be blocked, got ${repB1.status}`)
        createdReportIds.push(repB1.data.report.id)

        // 3b. Daily cap
        await RateCounter.deleteMany({})
        process.env.REPORT_MIN_GAP_SECONDS = '0'
        process.env.REPORT_DAILY_LIMIT = '2'
        const d1 = await req(port, 'POST', '/api/reports', citA2Token, {
          category: potholeCat._id,
          description: `Daily cap report one ${RUN_ID}`,
          lat: muniA.centroid.lat,
          lng: muniA.centroid.lng,
          forceNew: true,
        })
        const d2 = await req(port, 'POST', '/api/reports', citA2Token, {
          category: potholeCat._id,
          description: `Daily cap report two ${RUN_ID}`,
          lat: muniA.centroid.lat,
          lng: muniA.centroid.lng,
          forceNew: true,
        })
        assert(d1.status === 201 && d2.status === 201, 'First 2 daily reports must succeed')
        createdReportIds.push(d1.data.report.id, d2.data.report.id)
        const d3 = await req(port, 'POST', '/api/reports', citA2Token, {
          category: potholeCat._id,
          description: `Daily cap report three ${RUN_ID}`,
          lat: muniA.centroid.lat,
          lng: muniA.centroid.lng,
          forceNew: true,
        })
        assert(d3.status === 429 && d3.data.code === 'RATE_LIMITED', `Expected 429 on daily cap, got ${d3.status}`)

        // 3c. Comment hourly limit
        process.env.COMMENT_HOURLY_LIMIT = '2'
        const c1 = await req(port, 'POST', `/api/reports/${repA1.data.report.id}/comments`, citA1Token, { text: 'First follow-up note' })
        const c2 = await req(port, 'POST', `/api/reports/${repA1.data.report.id}/comments`, citA1Token, { text: 'Second follow-up note' })
        const c3 = await req(port, 'POST', `/api/reports/${repA1.data.report.id}/comments`, citA1Token, { text: 'Third follow-up note' })
        assert(c1.status === 201 && c2.status === 201, 'First 2 comments must succeed')
        assert(c3.status === 429 && c3.data.code === 'RATE_LIMITED', `Expected 429 on comment limit, got ${c3.status}`)

        // 3d. Upload hourly limit (counts only when req.file exists)
        process.env.UPLOAD_HOURLY_LIMIT = '2'
        const uNoFile = await req(port, 'POST', '/api/test-upload-limit', citA1Token, {})
        assert(uNoFile.status === 200, 'Non-file request should not consume upload limit')
        const u1 = await req(port, 'POST', '/api/test-upload-limit', citA1Token, {}, { 'x-fake-file': '1' })
        const u2 = await req(port, 'POST', '/api/test-upload-limit', citA1Token, {}, { 'x-fake-file': '1' })
        const u3 = await req(port, 'POST', '/api/test-upload-limit', citA1Token, {}, { 'x-fake-file': '1' })
        assert(u1.status === 200 && u2.status === 200, 'First 2 uploads must succeed')
        assert(u3.status === 429 && u3.data.code === 'RATE_LIMITED', `Expected 429 on upload limit, got ${u3.status}`)
      } finally {
        process.env.REPORT_MIN_GAP_SECONDS = '0'
        process.env.REPORT_DAILY_LIMIT = '50'
        process.env.COMMENT_HOURLY_LIMIT = '50'
        process.env.UPLOAD_HOURLY_LIMIT = '50'
        await RateCounter.deleteMany({})
      }
    })

    await test(4, 'Per-account lockout after 5 wrong passwords or 5 wrong OTPs; resets after lockout window', async () => {
      process.env.LOCKOUT_MAX_ATTEMPTS = '5'
      process.env.LOCKOUT_MINUTES = '15'

      // 4a. Password lockout on citizenA1
      for (let i = 1; i <= 4; i++) {
        const failRes = await req(port, 'POST', '/api/auth/login', null, {
          email: citizenA1.email,
          password: 'WrongPassword!',
        })
        assert(failRes.status === 401, `Attempt ${i} should be 401, got ${failRes.status}`)
      }
      const lockRes = await req(port, 'POST', '/api/auth/login', null, {
        email: citizenA1.email,
        password: 'WrongPassword!',
      })
      assert(lockRes.status === 423 && lockRes.data.code === 'ACCOUNT_LOCKED', `5th wrong password must lock account (423), got ${lockRes.status}`)

      // Even correct password is blocked while locked
      const lockedCorrect = await req(port, 'POST', '/api/auth/login', null, {
        email: citizenA1.email,
        password: 'AbuseTest@123',
      })
      assert(lockedCorrect.status === 423 && lockedCorrect.data.code === 'ACCOUNT_LOCKED', 'Correct password must be blocked while locked')

      // Simulate lockout window expiring
      await User.findByIdAndUpdate(citizenA1._id, {
        lockoutUntil: new Date(Date.now() - 1000),
      })
      const afterWindow = await req(port, 'POST', '/api/auth/login', null, {
        email: citizenA1.email,
        password: 'AbuseTest@123',
      })
      assert(afterWindow.status === 200 && afterWindow.data.token, `Login after lockout window must succeed, got ${afterWindow.status}`)
      const reloaded = await User.findById(citizenA1._id)
      assert(reloaded.failedLoginAttempts === 0 && !reloaded.lockoutUntil, 'Successful login must reset lockout counters')

      // 4b. OTP lockout on unverified user
      const otpUser = await User.create({
        name: `OtpLock ${RUN_ID}`,
        email: `${RUN_ID}_otplock@example.com`,
        passwordHash: passHash,
        role: 'citizen',
        municipality: muniA._id,
        isVerified: false,
        otp: '654321',
        otpExpiry: new Date(Date.now() + 10 * 60 * 1000),
      })
      createdUserIds.push(otpUser._id)

      for (let i = 1; i <= 4; i++) {
        const badOtp = await req(port, 'POST', '/api/auth/verify-otp', null, {
          email: otpUser.email,
          otp: '000000',
        })
        assert(badOtp.status === 400, `OTP attempt ${i} should be 400, got ${badOtp.status}`)
      }
      const otpLock = await req(port, 'POST', '/api/auth/verify-otp', null, {
        email: otpUser.email,
        otp: '000000',
      })
      assert(otpLock.status === 423 && otpLock.data.code === 'ACCOUNT_LOCKED', `5th wrong OTP must lock (423), got ${otpLock.status}`)

      // Correct OTP while locked still blocked
      const otpLockedCorrect = await req(port, 'POST', '/api/auth/verify-otp', null, {
        email: otpUser.email,
        otp: '654321',
      })
      assert(otpLockedCorrect.status === 423, 'Correct OTP must be blocked during lockout')

      // Expire lockout and verify attempts reset cleanly (check DB state before welcome email)
      await User.findByIdAndUpdate(otpUser._id, {
        lockoutUntil: new Date(Date.now() - 1000),
      })
      const otpRetry = await req(port, 'POST', '/api/auth/verify-otp', null, {
        email: otpUser.email,
        otp: '654321',
      })
      // Note: verify-otp sends welcome email via SMTP; even if offline SMTP fails 500, user isVerified & counters reset!
      const otpReloaded = await User.findById(otpUser._id)
      assert(otpReloaded.isVerified === true && otpReloaded.otpAttempts === 0, `Expected user verified and otpAttempts reset (status ${otpRetry.status})`)
    })

    // ─────────────────────────────────────────────────────────────────────────
    // Area 3: checkText positive & negative samples
    // ─────────────────────────────────────────────────────────────────────────
    await test(5, 'checkText: every flag fires on positive samples and 0 flags on normal/Hinglish descriptions', async () => {
      const fProf = checkText({ description: 'This municipality is fuuuucking useless and chutiya' })
      assert(fProf.flags.includes('profanity'), `Expected profanity flag, got ${JSON.stringify(fProf.flags)}`)

      const fLink = checkText({ description: 'Check cheap loans at https://spam-offers.example.com right now' })
      assert(fLink.flags.includes('contains_link'), `Expected contains_link flag, got ${JSON.stringify(fLink.flags)}`)

      const fPhone = checkText({ description: 'Call my cousin on +91 98765 43210 about the road' })
      assert(fPhone.flags.includes('contains_phone_or_email'), `Expected contains_phone_or_email for phone, got ${JSON.stringify(fPhone.flags)}`)

      const fEmail = checkText({ description: 'Please send money to scammer.user@example.com immediately' })
      assert(fEmail.flags.includes('contains_phone_or_email'), `Expected contains_phone_or_email for email, got ${JSON.stringify(fEmail.flags)}`)

      const fRepChar = checkText({ description: 'Broken pipe leaking aaaaaaaaaa everywhere near ward' })
      assert(fRepChar.flags.includes('repeated_text'), `Expected repeated_text for char repeat, got ${JSON.stringify(fRepChar.flags)}`)

      const fRepWord = checkText({ description: 'water water water water water water' })
      assert(fRepWord.flags.includes('repeated_text'), `Expected repeated_text for word repeat, got ${JSON.stringify(fRepWord.flags)}`)

      const fShort = checkText({ description: 'short' })
      assert(fShort.flags.includes('too_short_or_gibberish'), `Expected too_short_or_gibberish for short text, got ${JSON.stringify(fShort.flags)}`)

      const fGib = checkText({ description: 'qwerty' })
      assert(fGib.flags.includes('too_short_or_gibberish'), `Expected too_short_or_gibberish for gibberish, got ${JSON.stringify(fGib.flags)}`)

      // Normal civic descriptions (must have ZERO flags)
      const normals = [
        'Deep pothole on GT Road near Model Town market causing traffic slowdown',
        'Garbage bin overflowing outside Sector 4 park since last three days',
        'Streetlight pole number 14 near Government School gate is not working at night',
        'Gali number 4 ke bahar streetlight kharab hai aur sadak pe paani jama hai',
      ]
      for (const desc of normals) {
        const res = checkText({ description: desc })
        assert(res.flags.length === 0, `False positive on "${desc}": ${JSON.stringify(res.flags)}`)
      }
    })

    // ─────────────────────────────────────────────────────────────────────────
    // Area 4: Flagged report lifecycle & spam_burst / repeated_text / photoHidden
    // ─────────────────────────────────────────────────────────────────────────
    let flaggedReportId = null
    await test(6, 'Flagged lifecycle: phone number flagged, unrouted, no SLA, hidden everywhere except owner & city admin; clear routes it; cross-city 404', async () => {
      const resFlag = await req(port, 'POST', '/api/reports', citA1Token, {
        category: potholeCat._id,
        description: `Pothole near clock tower call me on 9876543210 ${RUN_ID}`,
        lat: muniA.centroid.lat,
        lng: muniA.centroid.lng,
        forceNew: true,
      })
      assert(resFlag.status === 201, `Flagged report must still save (201), got ${resFlag.status}`)
      assert(resFlag.data.moderation?.state === 'flagged', 'Owner create response must include moderation.state=flagged')
      assert(resFlag.data.moderation?.notice?.includes('reviewed'), 'Owner must receive neutral review notice')

      flaggedReportId = resFlag.data.report.id
      createdReportIds.push(flaggedReportId)

      const dbFlagged = await Report.findById(flaggedReportId)
      assert(dbFlagged.moderation?.state === 'flagged', 'DB moderation.state must be flagged')
      assert(dbFlagged.moderation?.flags.includes('contains_phone_or_email'), 'DB flags must include contains_phone_or_email')
      assert(dbFlagged.department === null, 'Flagged report must NOT be routed')
      assert(dbFlagged.routedBy === 'none', 'Flagged report routedBy must be none')
      assert(dbFlagged.assignedTo === null, 'Flagged report must NOT be auto-assigned')
      assert(dbFlagged.slaDeadline === null, 'Flagged report must have NO SLA deadline')

      // Owner sees it in /mine and /:id
      const mineRes = await req(port, 'GET', '/api/reports/mine', citA1Token)
      assert(mineRes.status === 200 && mineRes.data.reports.some((r) => r._id === flaggedReportId), 'Owner must see flagged report in /mine')
      const ownerDetail = await req(port, 'GET', `/api/reports/${flaggedReportId}`, citA1Token)
      assert(ownerDetail.status === 200 && ownerDetail.data.report.moderation?.state === 'flagged', 'Owner sees flagged detail')
      assert(!ownerDetail.data.report.moderation?.flags, 'Citizen must not see internal flags')

      // Other citizen & staff get 404; hidden from nearby, map, dept, assigned, duplicates, public
      const otherCitDetail = await req(port, 'GET', `/api/reports/${flaggedReportId}`, citA2Token)
      assert(otherCitDetail.status === 404, `Other citizen must get 404 on flagged report, got ${otherCitDetail.status}`)
      const staffDetail = await req(port, 'GET', `/api/reports/${flaggedReportId}`, staffAToken)
      assert(staffDetail.status === 404, `Staff must get 404 on flagged report, got ${staffDetail.status}`)

      const nearbyRes = await req(port, 'GET', `/api/reports/nearby?lat=${muniA.centroid.lat}&lng=${muniA.centroid.lng}&radius=5000`, citA2Token)
      assert(!nearbyRes.data.reports.some((r) => r.id === flaggedReportId), 'Flagged report must be excluded from /nearby')

      const mapRes = await req(port, 'GET', '/api/reports/map', adminAToken)
      assert(!mapRes.data.reports.some((r) => r._id === flaggedReportId), 'Flagged report must be excluded from /map')

      const deptRes = await req(port, 'GET', '/api/reports/department', staffAToken)
      assert(!deptRes.data.reports.some((r) => r._id === flaggedReportId), 'Flagged report must be excluded from /department')

      const dupFound = await checkForDuplicate({
        category: potholeCat._id,
        location: { lat: muniA.centroid.lat, lng: muniA.centroid.lng },
        municipality: muniA._id,
      })
      assert(!dupFound || dupFound._id.toString() !== flaggedReportId, 'Flagged report must be excluded from duplicate matching')

      const liveFeed = await req(port, 'GET', '/api/public/live-feed')
      assert(!liveFeed.data.triage.some((r) => r.id === dbFlagged.ticketId), 'Flagged report must be excluded from public live-feed')
      assert(!liveFeed.data.mapPins.some((p) => p.ticketId === dbFlagged.ticketId), 'Flagged report must be excluded from public mapPins')

      // Cross-city admin gets 404 on moderation endpoints
      const crossModGet = await req(port, 'PATCH', `/api/admin/moderation/reports/${flaggedReportId}`, adminBToken, {
        action: 'clear',
        reason: 'Cross city attempt',
      })
      assert(crossModGet.status === 404, `Cross-city admin must get 404, got ${crossModGet.status}`)

      // City A admin sees it in moderation list and clears it
      const modList = await req(port, 'GET', '/api/admin/moderation/reports?state=flagged', adminAToken)
      assert(modList.status === 200 && modList.data.reports.some((r) => r._id === flaggedReportId), 'Admin A must see flagged report in moderation queue')

      const clearRes = await req(port, 'PATCH', `/api/admin/moderation/reports/${flaggedReportId}`, adminAToken, {
        action: 'clear',
        reason: 'Genuine pothole verified by moderator',
      })
      assert(clearRes.status === 200, `Admin clear failed: ${clearRes.status}`)

      const dbCleared = await Report.findById(flaggedReportId)
      assert(dbCleared.moderation.state === 'ok', 'Cleared report state must be ok')
      assert(dbCleared.department && dbCleared.department.toString() === roadsDeptA._id.toString(), 'Cleared report must route to Roads dept')
      assert(dbCleared.slaDeadline !== null, 'Cleared report must start SLA timer')

      // Now visible in nearby & map!
      const nearbyAfter = await req(port, 'GET', `/api/reports/nearby?lat=${muniA.centroid.lat}&lng=${muniA.centroid.lng}&radius=5000`, citA2Token)
      assert(nearbyAfter.data.reports.some((r) => r.id === flaggedReportId), 'Cleared report must appear in /nearby')

      // Test hide_photo and show_photo
      await Report.findByIdAndUpdate(flaggedReportId, { photoUrl: 'https://example.com/demo.jpg' })
      const hideRes = await req(port, 'PATCH', `/api/admin/moderation/reports/${flaggedReportId}`, adminAToken, {
        action: 'hide_photo',
        reason: 'Number plate visible in photo',
      })
      assert(hideRes.status === 200, 'hide_photo must succeed')
      const citViewHidden = await req(port, 'GET', `/api/reports/${flaggedReportId}`, citA2Token)
      assert(citViewHidden.data.report.photoUrl === null, 'Hidden photo must be null for non-admin')
      const adminViewHidden = await req(port, 'GET', `/api/reports/${flaggedReportId}`, adminAToken)
      assert(adminViewHidden.data.report.photoUrl === 'https://example.com/demo.jpg', 'Admin still sees photoUrl')

      const showRes = await req(port, 'PATCH', `/api/admin/moderation/reports/${flaggedReportId}`, adminAToken, {
        action: 'show_photo',
        reason: 'Verified safe to display again',
      })
      assert(showRes.status === 200, 'show_photo must succeed')
    })

    await test(7, 'API-level repeated_text (24h duplicate description) and spam_burst (>3 reports in 10 min) flag automatically', async () => {
      // 24h repeated_text
      const dupText = `Water leak near railway crossing ${RUN_ID} unique`
      const rFirst = await req(port, 'POST', '/api/reports', citA1Token, {
        category: potholeCat._id,
        description: dupText,
        lat: muniA.centroid.lat,
        lng: muniA.centroid.lng,
        forceNew: true,
      })
      assert(rFirst.status === 201 && !rFirst.data.moderation, 'First report should be clean')
      createdReportIds.push(rFirst.data.report.id)

      const rRepeat = await req(port, 'POST', '/api/reports', citA1Token, {
        category: potholeCat._id,
        description: dupText,
        lat: muniA.centroid.lat,
        lng: muniA.centroid.lng,
        forceNew: true,
      })
      assert(rRepeat.status === 201 && rRepeat.data.moderation?.state === 'flagged', 'Same description within 24h must be flagged')
      createdReportIds.push(rRepeat.data.report.id)
      const dbRep = await Report.findById(rRepeat.data.report.id)
      assert(dbRep.moderation.flags.includes('repeated_text'), 'Must carry repeated_text flag')

      try {
        process.env.SPAM_BURST_MAX = '3'
        const burstUser = await User.create(withConsent({
          name: `BurstUser ${RUN_ID}`,
          email: `${RUN_ID}_burst@example.com`,
          passwordHash: passHash,
          role: 'citizen',
          municipality: muniA._id,
          isVerified: true,
        }))
        createdUserIds.push(burstUser._id)
        const burstToken = signToken(burstUser)

        for (let i = 1; i <= 3; i++) {
          const br = await req(port, 'POST', '/api/reports', burstToken, {
            category: potholeCat._id,
            description: `Normal distinct civic issue number ${i} in sector ${i} ${RUN_ID}`,
            lat: muniA.centroid.lat,
            lng: muniA.centroid.lng,
            forceNew: true,
          })
          assert(br.status === 201 && !br.data.moderation, `Burst report ${i} (<=3) must be clean`)
          createdReportIds.push(br.data.report.id)
        }
        const burst4 = await req(port, 'POST', '/api/reports', burstToken, {
          category: potholeCat._id,
          description: `Normal distinct civic issue number 4 in sector 4 ${RUN_ID}`,
          lat: muniA.centroid.lat,
          lng: muniA.centroid.lng,
          forceNew: true,
        })
        assert(burst4.status === 201 && burst4.data.moderation?.state === 'flagged', '4th report in 10 min must be flagged as spam_burst')
        createdReportIds.push(burst4.data.report.id)
        const dbBurst = await Report.findById(burst4.data.report.id)
        assert(dbBurst.moderation.flags.includes('spam_burst'), 'Must carry spam_burst flag')
      } finally {
        process.env.SPAM_BURST_MAX = '50'
      }
    })

    // ─────────────────────────────────────────────────────────────────────────
    // Area 5: Reject -> strike -> auto-restriction -> 403 -> lift; role guards
    // ─────────────────────────────────────────────────────────────────────────
    await test(8, 'Reject -> 3 strikes -> auto-restriction -> 403 REPORTING_RESTRICTED -> clear removes strike; lift & role guards', async () => {
      process.env.STRIKES_FOR_RESTRICTION = '3'
      process.env.RESTRICTION_DAYS = '7'

      const spammer = await User.create(withConsent({
        name: `Spammer ${RUN_ID}`,
        email: `${RUN_ID}_spammer@example.com`,
        passwordHash: passHash,
        role: 'citizen',
        municipality: muniA._id,
        isVerified: true,
      }))
      createdUserIds.push(spammer._id)
      const spammerToken = signToken(spammer)

      const spamReportIds = []
      for (let i = 1; i <= 3; i++) {
        const sr = await req(port, 'POST', '/api/reports', spammerToken, {
          category: potholeCat._id,
          description: `Fake spam submission number ${i} near market ${RUN_ID}`,
          lat: muniA.centroid.lat,
          lng: muniA.centroid.lng,
          forceNew: true,
        })
        assert(sr.status === 201, `Spam submission ${i} failed`)
        spamReportIds.push(sr.data.report.id)
        createdReportIds.push(sr.data.report.id)

        const rej = await req(port, 'PATCH', `/api/admin/moderation/reports/${sr.data.report.id}`, adminAToken, {
          action: 'reject',
          reason: `Confirmed spam submission #${i}`,
        })
        assert(rej.status === 200, `Reject ${i} failed: ${rej.status}`)
      }

      const spammerAfter = await User.findById(spammer._id)
      assert(spammerAfter.moderationStrikes === 3, `Expected 3 strikes, got ${spammerAfter.moderationStrikes}`)
      assert(spammerAfter.reportingRestrictedUntil && spammerAfter.reportingRestrictedUntil > new Date(), 'User must be auto-restricted')

      // Restricted citizen gets 403 REPORTING_RESTRICTED on report & comment, but GET /mine stays 200
      const blockedSubmit = await req(port, 'POST', '/api/reports', spammerToken, {
        category: potholeCat._id,
        description: `Blocked submission while restricted ${RUN_ID}`,
        lat: muniA.centroid.lat,
        lng: muniA.centroid.lng,
      })
      assert(blockedSubmit.status === 403 && blockedSubmit.data.code === 'REPORTING_RESTRICTED' && blockedSubmit.data.until, `Expected 403 REPORTING_RESTRICTED, got ${blockedSubmit.status}: ${JSON.stringify(blockedSubmit.data)}`)

      const blockedComment = await req(port, 'POST', `/api/reports/${flaggedReportId}/comments`, spammerToken, {
        text: 'Trying to comment while restricted',
      })
      assert(blockedComment.status === 403 && blockedComment.data.code === 'REPORTING_RESTRICTED', 'Restricted user cannot comment')

      const allowedRead = await req(port, 'GET', '/api/reports/mine', spammerToken)
      assert(allowedRead.status === 200, `Reading must stay allowed when restricted, got ${allowedRead.status}`)

      // Clearing one of the rejected reports removes its strike (and lifts auto-restriction)
      const clearStrikeRes = await req(port, 'PATCH', `/api/admin/moderation/reports/${spamReportIds[2]}`, adminAToken, {
        action: 'clear',
        reason: 'Re-evaluated and cleared from spam',
      })
      assert(clearStrikeRes.status === 200, 'Clearing rejected report failed')
      const afterClear = await User.findById(spammer._id)
      assert(afterClear.moderationStrikes === 2, `Expected strikes decremented to 2, got ${afterClear.moderationStrikes}`)
      assert(!afterClear.reportingRestrictedUntil, 'Auto-restriction should lift when strikes drop below threshold')

      // Manual restrict + lift
      const manualRestrict = await req(port, 'PATCH', `/api/admin/moderation/users/${spammer._id}/restriction`, adminAToken, {
        action: 'restrict',
        days: 14,
        reason: 'Manual restriction for repeated abuse',
      })
      assert(manualRestrict.status === 200, `Manual restrict failed: ${manualRestrict.status}`)
      const blockedManual = await req(port, 'POST', '/api/reports', spammerToken, {
        category: potholeCat._id,
        description: `Blocked after manual restrict ${RUN_ID}`,
        lat: muniA.centroid.lat,
        lng: muniA.centroid.lng,
      })
      assert(blockedManual.status === 403 && blockedManual.data.code === 'REPORTING_RESTRICTED', 'Manual restriction must block submit')

      const liftRes = await req(port, 'PATCH', `/api/admin/moderation/users/${spammer._id}/restriction`, adminAToken, {
        action: 'lift',
        reason: 'User apologized and restriction lifted',
      })
      assert(liftRes.status === 200, `Lift failed: ${liftRes.status}`)
      const unblocked = await req(port, 'POST', '/api/reports', spammerToken, {
        category: potholeCat._id,
        description: `Allowed after restriction lifted ${RUN_ID}`,
        lat: muniA.centroid.lat,
        lng: muniA.centroid.lng,
        forceNew: true,
      })
      assert(unblocked.status === 201, `Lifted user should be able to report again, got ${unblocked.status}`)
      createdReportIds.push(unblocked.data.report.id)

      // Role & tenant guards on restriction endpoint
      const restrictStaff = await req(port, 'PATCH', `/api/admin/moderation/users/${staffA._id}/restriction`, adminAToken, {
        action: 'restrict',
        days: 7,
        reason: 'Invalid staff restriction attempt',
      })
      assert(restrictStaff.status === 403, `Admin must not restrict staff, got ${restrictStaff.status}`)

      const restrictAdmin = await req(port, 'PATCH', `/api/admin/moderation/users/${adminA._id}/restriction`, adminAToken, {
        action: 'restrict',
        days: 7,
        reason: 'Invalid admin restriction attempt',
      })
      assert(restrictAdmin.status === 403, `Admin must not restrict admin, got ${restrictAdmin.status}`)

      const restrictSA = await req(port, 'PATCH', `/api/admin/moderation/users/${superAdmin._id}/restriction`, adminAToken, {
        action: 'restrict',
        days: 7,
        reason: 'Invalid superadmin restriction attempt',
      })
      assert(restrictSA.status === 403, `Admin must not restrict Super Admin, got ${restrictSA.status}`)

      const restrictOtherCity = await req(port, 'PATCH', `/api/admin/moderation/users/${citizenB1._id}/restriction`, adminAToken, {
        action: 'restrict',
        days: 7,
        reason: 'Cross-city citizen attempt',
      })
      assert(restrictOtherCity.status === 404, `Cross-city user restriction must return 404, got ${restrictOtherCity.status}`)

      // Super Admin refused on all /api/admin/moderation endpoints
      const saList = await req(port, 'GET', '/api/admin/moderation/reports?state=flagged', saToken)
      assert(saList.status === 403, `Super Admin must get 403 on moderation list, got ${saList.status}`)
      const saPatch = await req(port, 'PATCH', `/api/admin/moderation/reports/${flaggedReportId}`, saToken, {
        action: 'clear',
        reason: 'Super Admin attempt',
      })
      assert(saPatch.status === 403, `Super Admin must get 403 on moderation patch, got ${saPatch.status}`)
    })

    // ─────────────────────────────────────────────────────────────────────────
    // Area 6: Analytics exclude rejected and show flagged separately
    // ─────────────────────────────────────────────────────────────────────────
    await test(9, 'Analytics exclude rejected and show flagged separately (brute-force equality on seeded/city data)', async () => {
      // Snapshot baseline for muniA
      const baseOv = await req(port, 'GET', '/api/analytics/overview', adminAToken)
      const basePub = await req(port, 'GET', `/api/public/transparency?municipality=${muniA._id}`)
      assert(baseOv.status === 200 && basePub.status === 200, 'Baseline analytics must return 200')

      // Create 1 ok, 1 flagged, and 1 rejected report in muniA
      const rOk = await req(port, 'POST', '/api/reports', citA1Token, {
        category: potholeCat._id,
        description: `Analytics clean pothole issue ${RUN_ID}`,
        lat: muniA.centroid.lat,
        lng: muniA.centroid.lng,
        forceNew: true,
      })
      const rFlag = await req(port, 'POST', '/api/reports', citA1Token, {
        category: potholeCat._id,
        description: `Analytics flagged link https://bad.example.com ${RUN_ID}`,
        lat: muniA.centroid.lat,
        lng: muniA.centroid.lng,
        forceNew: true,
      })
      const rRejCreate = await req(port, 'POST', '/api/reports', citA2Token, {
        category: potholeCat._id,
        description: `Analytics spam to be rejected ${RUN_ID}`,
        lat: muniA.centroid.lat,
        lng: muniA.centroid.lng,
        forceNew: true,
      })
      assert(rOk.status === 201 && rFlag.status === 201 && rRejCreate.status === 201, 'Analytics test reports created')
      createdReportIds.push(rOk.data.report.id, rFlag.data.report.id, rRejCreate.data.report.id)

      await req(port, 'PATCH', `/api/admin/moderation/reports/${rRejCreate.data.report.id}`, adminAToken, {
        action: 'reject',
        reason: 'Analytics rejection verification',
      })

      const afterOv = await req(port, 'GET', '/api/analytics/overview', adminAToken)
      const afterPub = await req(port, 'GET', `/api/public/transparency?municipality=${muniA._id}`)
      const afterCat = await req(port, 'GET', '/api/analytics/by-category', adminAToken)
      const afterDept = await req(port, 'GET', '/api/analytics/by-department', adminAToken)

      // Admin overview excludes rejected (+2 = 1 ok + 1 flagged, NOT +3) and shows flaggedReports +1
      assert(
        afterOv.data.totalReports === baseOv.data.totalReports + 2,
        `Expected totalReports ${baseOv.data.totalReports + 2} (excluding rejected), got ${afterOv.data.totalReports}`
      )
      assert(
        afterOv.data.flaggedReports === baseOv.data.flaggedReports + 1,
        `Expected flaggedReports ${baseOv.data.flaggedReports + 1}, got ${afterOv.data.flaggedReports}`
      )

      // Public transparency excludes BOTH flagged and rejected (+1 ok only)
      assert(
        afterPub.data.summary.totalReported === basePub.data.summary.totalReported + 1,
        `Expected public totalReported ${basePub.data.summary.totalReported + 1}, got ${afterPub.data.summary.totalReported}`
      )

      // Brute-force equality against DB for overview, by-category & by-department
      const dbNonRejectedTotal = await Report.countDocuments({
        municipality: muniA._id,
        'moderation.state': { $ne: 'rejected' },
      })
      const dbFlaggedTotal = await Report.countDocuments({
        municipality: muniA._id,
        'moderation.state': 'flagged',
      })
      const dbDeptRoutedTotal = await Report.countDocuments({
        municipality: muniA._id,
        department: { $ne: null },
        'moderation.state': { $ne: 'rejected' },
      })
      const catSum = afterCat.data.categories.reduce((acc, c) => acc + c.total, 0)
      const deptSum = afterDept.data.departments.reduce((acc, d) => acc + d.total, 0)
      assert(afterOv.data.totalReports === dbNonRejectedTotal, `Overview totalReports ${afterOv.data.totalReports} must equal non-rejected DB count ${dbNonRejectedTotal}`)
      assert(afterOv.data.flaggedReports === dbFlaggedTotal, `Overview flaggedReports ${afterOv.data.flaggedReports} must equal flagged DB count ${dbFlaggedTotal}`)
      assert(catSum === dbNonRejectedTotal, `Category sum ${catSum} must equal non-rejected DB count ${dbNonRejectedTotal}`)
      assert(deptSum === dbDeptRoutedTotal, `Department sum ${deptSum} must equal dept-routed non-rejected DB count ${dbDeptRoutedTotal}`)

      // Also verify brute-force equality on seeded Jalandhar data
      const jalandhar = await Municipality.findOne({ name: 'Jalandhar' })
      if (jalandhar) {
        const jalPub = await req(port, 'GET', `/api/public/transparency?municipality=${jalandhar._id}`)
        const dbJalClean = await Report.countDocuments({
          municipality: jalandhar._id,
          'moderation.state': { $nin: ['flagged', 'rejected'] },
        })
        assert(jalPub.status === 200 && jalPub.data.summary.totalReported === dbJalClean, `Seeded Jalandhar public totalReported ${jalPub.data?.summary?.totalReported} must equal DB clean count ${dbJalClean}`)
      }
    })

    // ─────────────────────────────────────────────────────────────────────────
    // Area 7: Operator injection ($ne), HTML stripping, over-length text
    // ─────────────────────────────────────────────────────────────────────────
    await test(10, 'Request hardening: $ne injection neutralized, HTML stripped, over-length text rejected (400)', async () => {
      // 7a. $ne login injection
      const neLogin = await req(port, 'POST', '/api/auth/login', null, {
        email: { $ne: '' },
        password: { $ne: '' },
      })
      assert(neLogin.status === 400 || neLogin.status === 401, `$ne login must be rejected, got ${neLogin.status}`)
      assert(!neLogin.data.token, 'No token may be issued on $ne injection')

      // 7b. $ne query string injection on admin reports
      const neQuery = await req(port, 'GET', '/api/reports?status[$ne]=resolved', adminAToken)
      assert(neQuery.status === 200, `Sanitized $ne query must not crash with 500, got ${neQuery.status}`)

      // 7c. HTML stripping in report & comment
      const htmlReport = await req(port, 'POST', '/api/reports', citA1Token, {
        category: potholeCat._id,
        title: '<b>Road</b> <script>alert(1)</script>Issue',
        description: '<div>Pothole</div> <script>steal()</script>near main square market road',
        lat: muniA.centroid.lat,
        lng: muniA.centroid.lng,
        forceNew: true,
      })
      assert(htmlReport.status === 201, `HTML-stripped report failed: ${htmlReport.status}`)
      createdReportIds.push(htmlReport.data.report.id)
      assert(!htmlReport.data.report.description.includes('<script>') && !htmlReport.data.report.description.includes('<div>'), 'HTML tags must be stripped from description')
      const dbHtmlRep = await Report.findById(htmlReport.data.report.id)
      assert(dbHtmlRep.title === 'Road Issue', `Expected stripped title "Road Issue", got "${dbHtmlRep.title}"`)

      const htmlComment = await req(port, 'POST', `/api/reports/${htmlReport.data.report.id}/comments`, citA1Token, {
        text: '<img src=x onerror=alert(1)>Please fix <b>soon</b>',
      })
      assert(htmlComment.status === 201, 'HTML-stripped comment should save')
      assert(htmlComment.data.comment.text === 'Please fix soon', `Expected "Please fix soon", got "${htmlComment.data.comment.text}"`)

      // 7d. Over-length checks (title > 120, description > 2000, comment > 1000, name > 80)
      const longTitle = await req(port, 'POST', '/api/reports', citA1Token, {
        category: potholeCat._id,
        title: 'T'.repeat(121),
        description: 'Valid pothole description near market road',
        lat: muniA.centroid.lat,
        lng: muniA.centroid.lng,
      })
      assert(longTitle.status === 400, `Title > 120 chars must be 400, got ${longTitle.status}`)

      const longDesc = await req(port, 'POST', '/api/reports', citA1Token, {
        category: potholeCat._id,
        description: 'D'.repeat(2001),
        lat: muniA.centroid.lat,
        lng: muniA.centroid.lng,
      })
      assert(longDesc.status === 400, `Description > 2000 chars must be 400, got ${longDesc.status}`)

      const longComment = await req(port, 'POST', `/api/reports/${htmlReport.data.report.id}/comments`, citA1Token, {
        text: 'C'.repeat(1001),
      })
      assert(longComment.status === 400, `Comment > 1000 chars must be 400, got ${longComment.status}`)

      const longName = await req(port, 'POST', '/api/auth/register', null, {
        name: 'N'.repeat(81),
        email: `${RUN_ID}_longname@example.com`,
        password: 'Password123!',
        role: 'citizen',
        municipality: muniA._id,
        ...testConsentRegisterFields(),
      })
      assert(longName.status === 400, `Name > 80 chars must be 400, got ${longName.status}`)
    })

    // ─────────────────────────────────────────────────────────────────────────
    // Area 8: Audit log entries with reasons
    // ─────────────────────────────────────────────────────────────────────────
    await test(11, 'AuditLog records clear, reject, hide_photo, show_photo, restrict_user, and lift_restriction with reasons', async () => {
      const actionsNeeded = [
        'moderation.clear',
        'moderation.reject',
        'moderation.hide_photo',
        'moderation.show_photo',
        'moderation.restrict_user',
        'moderation.lift_restriction',
      ]
      const logs = await AuditLog.find({
        actor: adminA._id,
        action: { $in: actionsNeeded },
      }).lean()

      for (const act of actionsNeeded) {
        const entry = logs.find((l) => l.action === act)
        assert(entry, `Missing AuditLog entry for ${act}`)
        assert(entry.meta?.reason && entry.meta.reason.length >= 5, `AuditLog for ${act} must record reason`)
      }
    })
  } finally {
    // Restore env
    for (const [k, v] of Object.entries(savedEnv)) {
      if (v === undefined) delete process.env[k]
      else process.env[k] = v
    }

    // Cleanup fixtures
    try {
      if (createdReportIds.length) await Report.deleteMany({ _id: { $in: createdReportIds } })
      if (createdUserIds.length) {
        await AuditLog.deleteMany({ actor: { $in: createdUserIds } })
        await User.deleteMany({ _id: { $in: createdUserIds } })
      }
      if (createdDeptIds.length) await Department.deleteMany({ _id: { $in: createdDeptIds } })
      if (createdMuniIds.length) await Municipality.deleteMany({ _id: { $in: createdMuniIds } })
      if (createdCounterKeys.length) await RateCounter.deleteMany({ key: { $in: createdCounterKeys } })
      await RateCounter.deleteMany({})
    } catch (cleanErr) {
      console.warn('[cleanup] Warning:', cleanErr.message)
    }

    await stopServer(serverInst)
    await disconnectTestDB()

    console.log('\n──────────────────────────────────────────────────')
    console.log(`Results: ${passed} passed, ${failed} failed out of ${passed + failed}`)
    if (failed > 0) {
      console.error(`💥 ${failed} abuse control test(s) failed!`)
      process.exit(1)
    } else {
      console.log('🎉 All Phase 8a Abuse Controls tests passed!\n')
      process.exit(0)
    }
  }
}

runTests().catch((err) => {
  console.error('Unhandled abuse test failure:', err)
  process.exit(1)
})
