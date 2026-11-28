/**
 * server/tests/photos.test.js
 *
 * Phase 8b Test Suite: Photo Safety, Data Minimisation & Log Hygiene
 * Runs ONLY against MONGO_URI_TEST via the shared testDb.js guard.
 *
 * Covers all 7 required areas from Phase-08-AbuseAndPrivacy-Spec.md (8b.5):
 *  1. Wrong type / declared-type mismatch / oversize / file-count limits rejected (400)
 *  2. EXIF GPS removed & max-side resize verified via sharp metadata()
 *  3. Fake image moderation provider flags report (`image_review`, unrouted, no SLA)
 *  4. Photo visibility matrix (owner, other citizen, same-city staff, same-city admin,
 *     other-city admin, anonymous/public, Super Admin) including `photoHidden`
 *  5. Data minimisation (staff sees no citizen email/phone; admin sees masked email & no phone;
 *     Super Admin city views safe; public endpoints return zero personal data & zero photos)
 *  6. Redacted log capture (no password, OTP, bearer token, raw email, or body) &
 *     production 500 error responses leak no stack or internal message
 *  7. Delivery URL construction with and without PHOTO_BLUR_FACES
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
import sharp from 'sharp'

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
import publicRoutes from '../routes/publicRoutes.js'
import staffRoutes from '../routes/staffRoutes.js'
import superadminRoutes from '../routes/superadminRoutes.js'
import adminModerationRoutes from '../routes/adminModerationRoutes.js'

import { prepareImage, detectImageType } from '../utils/imageSafety.js'
import {
  setPhotoStorageAdapter,
  resetPhotoStorageAdapter,
  getDeliveryUrl,
} from '../services/photoStorage.js'
import {
  setImageModerationProvider,
  resetImageModerationProvider,
} from '../services/imageModeration.js'
import {
  createRequestLogger,
  emitLog,
  redactError,
  setLogSink,
  resetLogSink,
  maskEmail,
} from '../utils/redact.js'
import { createDefaultDepartments } from '../utils/departments.js'

const RUN_ID = `p8b_${Date.now()}_${Math.floor(Math.random() * 1000)}`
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
  app.use(createRequestLogger())

  app.use('/api/auth', authRoutes)
  app.use('/api/reports', reportRoutes)
  app.use('/api/public', publicRoutes)
  app.use('/api/staff', staffRoutes)
  app.use('/api/superadmin', superadminRoutes)
  app.use('/api/admin/moderation', adminModerationRoutes)

  // Test route to exercise global production error handler
  app.get('/api/test-boom', () => {
    const err = new Error('SENSITIVE_DB_PASSWORD_SECRET=abc123 user=victim@gmail.com')
    err.statusCode = 500
    throw err
  })

  app.use((err, req, res, next) => {
    const safeErr = redactError(err)
    emitLog('error', `[HTTP Error] ${req.method} ${req.originalUrl}`, safeErr)

    let status = err.statusCode || 500
    let message = err.message || 'Something went wrong!'

    if (err.name === 'MulterError') {
      status = 400
      if (err.code === 'LIMIT_FILE_SIZE') {
        message = 'Uploaded file is too large. Maximum size is 5 MB.'
      } else if (err.code === 'LIMIT_FILE_COUNT') {
        message = 'Too many files uploaded. Maximum 1 file is allowed.'
      } else {
        message = err.message || 'Invalid file upload'
      }
    }

    if (process.env.NODE_ENV === 'production' && status >= 500) {
      message = 'Internal server error'
    }

    res.status(status).json({ message })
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

async function reqJson(port, method, path, token = null, body = null, extraHeaders = {}) {
  const headers = { 'Content-Type': 'application/json', ...extraHeaders }
  if (token) headers['Authorization'] = `Bearer ${token}`
  const opts = { method, headers }
  if (body !== null) opts.body = JSON.stringify(body)
  const res = await fetch(`http://127.0.0.1:${port}${path}`, opts)
  let data = {}
  try { data = await res.json() } catch { data = {} }
  return { status: res.status, data }
}

async function reqMultipart(port, method, path, token, fields = {}, fileSpec = null) {
  const form = new FormData()
  for (const [k, v] of Object.entries(fields)) {
    form.append(k, String(v))
  }
  const files = Array.isArray(fileSpec) ? fileSpec : (fileSpec ? [fileSpec] : [])
  for (const f of files) {
    const blob = new Blob([f.buffer], { type: f.mimetype })
    form.append(f.fieldName || 'photo', blob, f.filename || 'photo.jpg')
  }
  const headers = {}
  if (token) headers['Authorization'] = `Bearer ${token}`
  const res = await fetch(`http://127.0.0.1:${port}${path}`, {
    method,
    headers,
    body: form,
  })
  let data = {}
  try { data = await res.json() } catch { data = {} }
  return { status: res.status, data }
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
  console.log('🧪 Running Phase 8b Photo Safety & Privacy Test Suite')
  console.log('==================================================\n')

  await connectTestDB()

  const envKeys = [
    'REPORT_MIN_GAP_SECONDS',
    'REPORT_DAILY_LIMIT',
    'SPAM_BURST_MAX',
    'API_GLOBAL_LIMIT',
    'RL_AUTH_PER_IP',
    'PHOTO_BLUR_FACES',
    'PHOTO_MAX_SIDE_PX',
    'PHOTO_QUALITY',
    'NODE_ENV',
  ]
  const savedEnv = Object.fromEntries(envKeys.map((k) => [k, process.env[k]]))

  process.env.REPORT_MIN_GAP_SECONDS = '0'
  process.env.REPORT_DAILY_LIMIT = '100'
  process.env.SPAM_BURST_MAX = '100'
  process.env.API_GLOBAL_LIMIT = '1000'
  process.env.RL_AUTH_PER_IP = '100'
  process.env.PHOTO_BLUR_FACES = 'false'

  const createdUserIds = []
  const createdReportIds = []
  const createdMuniIds = []
  const createdDeptIds = []
  const uploadedPayloads = []

  let serverInst = null
  let port = null

  try {
    // Configure fake storage adapter (real Cloudinary/ImageKit never called)
    setPhotoStorageAdapter({
      async uploadPhoto(buffer, opts) {
        uploadedPayloads.push({ buffer, ...opts })
        const publicId = `nivaran/test/${uploadedPayloads.length}`
        return {
          url: `https://res.cloudinary.com/demo/image/upload/v1700000000/${publicId}.jpg`,
          publicId,
          provider: 'fake',
        }
      },
      async deletePhoto() {
        return { deleted: true }
      },
    })

    const started = await startServer(buildTestApp())
    serverInst = started.server
    port = started.port

    const muniA = await Municipality.create({
      name: `PhotoCityA_${RUN_ID}`,
      state: 'Punjab',
      type: 'corporation',
      lgdCode: `LGD_PA_${RUN_ID}`,
      isActive: true,
      centroid: { lat: 31.326, lng: 75.576 },
    })
    const muniB = await Municipality.create({
      name: `PhotoCityB_${RUN_ID}`,
      state: 'Punjab',
      type: 'council',
      lgdCode: `LGD_PB_${RUN_ID}`,
      isActive: true,
      centroid: { lat: 30.901, lng: 75.857 },
    })
    createdMuniIds.push(muniA._id, muniB._id)

    const deptsA = await createDefaultDepartments(muniA._id)
    const deptsB = await createDefaultDepartments(muniB._id)
    createdDeptIds.push(...deptsA.map((d) => d._id), ...deptsB.map((d) => d._id))
    const roadsDeptA = deptsA.find((d) => d.sector === 'ROADS' && d.isPrimary)

    const passHash = await bcrypt.hash('PhotoTest@123', 10)
    const adminA = await User.create(withConsent({
      name: `PhotoAdminA ${RUN_ID}`,
      email: `${RUN_ID}_admina@nivaran.gov`,
      phone: '+919876543210',
      passwordHash: passHash,
      role: 'admin',
      municipality: muniA._id,
      isVerified: true,
      isPrimaryAdmin: true,
      applicationStatus: 'approved',
    }))
    const adminB = await User.create(withConsent({
      name: `PhotoAdminB ${RUN_ID}`,
      email: `${RUN_ID}_adminb@nivaran.gov`,
      passwordHash: passHash,
      role: 'admin',
      municipality: muniB._id,
      isVerified: true,
      isPrimaryAdmin: true,
      applicationStatus: 'approved',
    }))
    const superAdmin = await User.create(withConsent({
      name: `PhotoSuper ${RUN_ID}`,
      email: `${RUN_ID}_sa@nivaran.gov`,
      passwordHash: passHash,
      role: 'superadmin',
      municipality: null,
      isVerified: true,
    }))
    const staffA = await User.create(withConsent({
      name: `PhotoStaffA ${RUN_ID}`,
      email: `${RUN_ID}_staffa@nivaran.gov`,
      phone: '+919811111111',
      passwordHash: passHash,
      role: 'staff',
      municipality: muniA._id,
      department: roadsDeptA._id,
      isVerified: true,
      applicationStatus: 'approved',
      employeeId: `EMP_P8B_${RUN_ID}`,
      designation: 'Engineer',
    }))
    const citizenA1 = await User.create(withConsent({
      name: `Ramesh Kumar ${RUN_ID}`,
      email: `shiva.owner.${RUN_ID}@gmail.com`,
      phone: '+919812345678',
      passwordHash: passHash,
      role: 'citizen',
      municipality: muniA._id,
      isVerified: true,
    }))
    const citizenA2 = await User.create(withConsent({
      name: `OtherCitizen ${RUN_ID}`,
      email: `other.cit.${RUN_ID}@gmail.com`,
      phone: '+919899998888',
      passwordHash: passHash,
      role: 'citizen',
      municipality: muniA._id,
      isVerified: true,
    }))
    const citizenB1 = await User.create(withConsent({
      name: `CrossCityCit ${RUN_ID}`,
      email: `cross.cit.${RUN_ID}@gmail.com`,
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
    assert(potholeCat, 'Pothole category must exist')

    // Build reusable sample buffers
    const validPng = await sharp({
      create: { width: 120, height: 90, channels: 3, background: { r: 20, g: 120, b: 200 } },
    }).png().toBuffer()

    const validJpegWithExif = await sharp({
      create: { width: 2000, height: 1200, channels: 3, background: { r: 180, g: 70, b: 30 } },
    })
      .withExif({
        IFD0: { Make: 'TestPhoneCam', Model: 'X900' },
        IFD3: {
          GPSLatitudeRef: 'N',
          GPSLatitude: '31/1 19/1 0/1',
          GPSLongitudeRef: 'E',
          GPSLongitude: '75/1 34/1 0/1',
        },
      })
      .jpeg({ quality: 92 })
      .toBuffer()

    // ─────────────────────────────────────────────────────────────────────────
    // 1. Wrong file type / spoofed magic bytes / declared mismatch / oversize
    // ─────────────────────────────────────────────────────────────────────────
    await test(1, 'Upload safety rejects spoofed PDF-as-JPG, SVG-as-PNG, PNG-as-JPG mismatch, bad mime, and >5MB oversize (400)', async () => {
      const pdfBytes = Buffer.from('%PDF-1.4\n1 0 obj\n<< /Type /Catalog >>\nendobj\n%%EOF')
      const pdfSpoof = await reqMultipart(port, 'POST', '/api/reports', citA1Token, {
        category: potholeCat._id,
        description: `Spoofed PDF upload test near market ${RUN_ID}`,
        lat: muniA.centroid.lat,
        lng: muniA.centroid.lng,
        forceNew: true,
      }, { buffer: pdfBytes, mimetype: 'image/jpeg', filename: 'photo.jpg' })
      assert(pdfSpoof.status === 400, `PDF renamed photo.jpg must return 400, got ${pdfSpoof.status}: ${JSON.stringify(pdfSpoof.data)}`)

      const svgSpoof = await reqMultipart(port, 'POST', '/api/reports', citA1Token, {
        category: potholeCat._id,
        description: `Spoofed SVG upload test near market ${RUN_ID}`,
        lat: muniA.centroid.lat,
        lng: muniA.centroid.lng,
        forceNew: true,
      }, { buffer: Buffer.from('<svg xmlns="http://www.w3.org/2000/svg"><script>alert(1)</script></svg>'), mimetype: 'image/png', filename: 'evil.png' })
      assert(svgSpoof.status === 400, `SVG renamed .png must return 400, got ${svgSpoof.status}`)

      const mismatch = await reqMultipart(port, 'POST', '/api/reports', citA1Token, {
        category: potholeCat._id,
        description: `PNG bytes claiming jpeg ${RUN_ID}`,
        lat: muniA.centroid.lat,
        lng: muniA.centroid.lng,
        forceNew: true,
      }, { buffer: validPng, mimetype: 'image/jpeg', filename: 'lie.jpg' })
      assert(mismatch.status === 400, `PNG bytes claiming image/jpeg must return 400, got ${mismatch.status}`)

      const badMime = await reqMultipart(port, 'POST', '/api/reports', citA1Token, {
        category: potholeCat._id,
        description: `Direct PDF mime ${RUN_ID}`,
        lat: muniA.centroid.lat,
        lng: muniA.centroid.lng,
        forceNew: true,
      }, { buffer: pdfBytes, mimetype: 'application/pdf', filename: 'doc.pdf' })
      assert(badMime.status === 400, `PDF mime must return 400, got ${badMime.status}`)

      const bigBuf = Buffer.alloc(5 * 1024 * 1024 + 512, 0xff)
      bigBuf[0] = 0xff; bigBuf[1] = 0xd8; bigBuf[2] = 0xff
      const oversize = await reqMultipart(port, 'POST', '/api/reports', citA1Token, {
        category: potholeCat._id,
        description: `Oversized file test ${RUN_ID}`,
        lat: muniA.centroid.lat,
        lng: muniA.centroid.lng,
        forceNew: true,
      }, { buffer: bigBuf, mimetype: 'image/jpeg', filename: 'huge.jpg' })
      assert(oversize.status === 400, `Oversized >5MB file must return 400, got ${oversize.status}: ${JSON.stringify(oversize.data)}`)

      const twoFiles = await reqMultipart(port, 'POST', '/api/reports', citA1Token, {
        category: potholeCat._id,
        description: `Two files count limit test ${RUN_ID}`,
        lat: muniA.centroid.lat,
        lng: muniA.centroid.lng,
        forceNew: true,
      }, [
        { buffer: validPng, mimetype: 'image/png', filename: 'a.png', fieldName: 'photo' },
        { buffer: validPng, mimetype: 'image/png', filename: 'b.png', fieldName: 'photo' },
      ])
      assert(twoFiles.status === 400, `Uploading >1 file must return 400, got ${twoFiles.status}`)

      assert(detectImageType(pdfBytes) === null, 'detectImageType must return null for PDF bytes')
    })

    // ─────────────────────────────────────────────────────────────────────────
    // 2. EXIF GPS removed & resize verified via sharp metadata
    // ─────────────────────────────────────────────────────────────────────────
    let cleanReportId = null
    await test(2, 'prepareImage strips EXIF/GPS/camera metadata & caps longest side <=1600px (verified on upload buffer)', async () => {
      const beforeMeta = await sharp(validJpegWithExif).metadata()
      assert(Boolean(beforeMeta.exif), 'Input fixture must contain EXIF metadata before prepareImage')
      assert(beforeMeta.width === 2000, `Expected 2000px input width, got ${beforeMeta.width}`)

      const prepared = await prepareImage(validJpegWithExif, { declaredMime: 'image/jpeg' })
      const afterMeta = await sharp(prepared.buffer).metadata()
      assert(!afterMeta.exif, 'EXIF metadata (including GPS/camera) must be completely stripped')
      assert(!afterMeta.xmp && !afterMeta.iptc, 'XMP and IPTC metadata must be stripped')
      assert(Math.max(afterMeta.width, afterMeta.height) <= 1600, `Expected max side <= 1600, got ${afterMeta.width}x${afterMeta.height}`)
      assert(afterMeta.width === 1600 && afterMeta.height === 960, `Expected 1600x960 proportional resize, got ${afterMeta.width}x${afterMeta.height}`)

      // Also verify upload pipeline through POST /api/reports sends stripped buffer to storage adapter
      const countBefore = uploadedPayloads.length
      const upRes = await reqMultipart(port, 'POST', '/api/reports', citA1Token, {
        category: potholeCat._id,
        description: `Real EXIF pothole upload near Clock Tower ${RUN_ID}`,
        lat: muniA.centroid.lat,
        lng: muniA.centroid.lng,
        forceNew: true,
      }, { buffer: validJpegWithExif, mimetype: 'image/jpeg', filename: 'gps_pothole.jpg' })
      assert(upRes.status === 201, `Valid photo report upload failed: ${upRes.status} ${JSON.stringify(upRes.data)}`)
      cleanReportId = upRes.data.report.id
      createdReportIds.push(cleanReportId)

      assert(uploadedPayloads.length === countBefore + 1, 'Storage adapter must receive stripped photo buffer')
      const storedMeta = await sharp(uploadedPayloads[uploadedPayloads.length - 1].buffer).metadata()
      assert(!storedMeta.exif && storedMeta.width <= 1600, 'Buffer passed to storage adapter must have no EXIF and <=1600px')
    })

    // ─────────────────────────────────────────────────────────────────────────
    // 3. Fake image moderation provider flags report (`image_review`)
    // ─────────────────────────────────────────────────────────────────────────
    await test(3, 'Fake image moderation provider flags report with image_review, unrouted, no SLA', async () => {
      setImageModerationProvider(async () => ({ ok: false, labels: ['unsafe_demo'] }))
      try {
        const modRes = await reqMultipart(port, 'POST', '/api/reports', citA1Token, {
          category: potholeCat._id,
          description: `Clean text description with flagged photo near market ${RUN_ID}`,
          lat: muniA.centroid.lat,
          lng: muniA.centroid.lng,
          forceNew: true,
        }, { buffer: validPng, mimetype: 'image/png', filename: 'flagged.png' })

        assert(modRes.status === 201, `Image-flagged report must still save (201), got ${modRes.status}`)
        assert(modRes.data.moderation?.state === 'flagged', 'Owner response must include moderation.state=flagged')
        createdReportIds.push(modRes.data.report.id)

        const dbDoc = await Report.findById(modRes.data.report.id)
        assert(dbDoc.moderation?.state === 'flagged', 'DB state must be flagged')
        assert(dbDoc.moderation?.flags.includes('image_review'), 'DB flags must include image_review')
        assert(dbDoc.department === null && dbDoc.slaDeadline === null, 'Image-flagged report must remain unrouted with no SLA')
      } finally {
        resetImageModerationProvider()
      }
    })

    // ─────────────────────────────────────────────────────────────────────────
    // 4 & 5. Photo visibility matrix + Data minimisation across roles & public
    // ─────────────────────────────────────────────────────────────────────────
    await test(4, 'Photo visibility matrix & photoHidden across owner, other citizen, staff, admin, cross-city, public, and Super Admin', async () => {
      // Mark clean report as resolved with resolutionPhotoUrl so public showcase & before/after rules are exercised
      await Report.findByIdAndUpdate(cleanReportId, {
        status: 'resolved',
        resolvedAt: new Date(),
        resolutionPhotoUrl: 'https://res.cloudinary.com/demo/image/upload/v1700000001/nivaran/resolutions/fixed.jpg',
        resolutionNote: 'Resurfaced cleanly',
      })

      // Also create an open report with photo by citizenA1 for /nearby and duplicate-check tests
      const openRes = await reqMultipart(port, 'POST', '/api/reports', citA1Token, {
        category: potholeCat._id,
        description: `Open photo pothole near bus stand ${RUN_ID}`,
        lat: muniA.centroid.lat,
        lng: muniA.centroid.lng,
        forceNew: true,
      }, { buffer: validPng, mimetype: 'image/png', filename: 'open.png' })
      assert(openRes.status === 201, 'Open photo report must succeed')
      const openPhotoId = openRes.data.report.id
      createdReportIds.push(openPhotoId)

      // Owner sees own photo on detail, /mine, and /nearby
      const ownerDet = await reqJson(port, 'GET', `/api/reports/${openPhotoId}`, citA1Token)
      assert(ownerDet.status === 200 && Boolean(ownerDet.data.report.photoUrl), 'Owner must see own photoUrl in detail')
      const ownerMine = await reqJson(port, 'GET', '/api/reports/mine', citA1Token)
      const ownerMineItem = ownerMine.data.reports.find((r) => r._id === openPhotoId)
      assert(Boolean(ownerMineItem?.photoUrl), 'Owner must see own photoUrl in /mine')
      const ownerNearby = await reqJson(port, 'GET', `/api/reports/nearby?lat=${muniA.centroid.lat}&lng=${muniA.centroid.lng}&radius=5000`, citA1Token)
      const ownerNearbyItem = ownerNearby.data.reports.find((r) => r.id === openPhotoId)
      assert(Boolean(ownerNearbyItem?.photoUrl), 'Owner sees own photoUrl in /nearby')

      // Other citizen in same city NEVER sees photos (detail, nearby, possibleDuplicate)
      const otherDet = await reqJson(port, 'GET', `/api/reports/${openPhotoId}`, citA2Token)
      assert(otherDet.status === 200 && otherDet.data.report.photoUrl === null && otherDet.data.report.resolutionPhotoUrl === null, 'Other citizen must never see photos in detail')
      const otherNearby = await reqJson(port, 'GET', `/api/reports/nearby?lat=${muniA.centroid.lat}&lng=${muniA.centroid.lng}&radius=5000`, citA2Token)
      assert(otherNearby.data.reports.every((r) => r.photoUrl === null), 'Other citizen must never receive another citizen photo in /nearby')
      const dupProbe = await reqJson(port, 'POST', '/api/reports', citA2Token, {
        category: potholeCat._id,
        description: `Citizen two duplicate probe near bus stand ${RUN_ID}`,
        lat: muniA.centroid.lat,
        lng: muniA.centroid.lng,
      })
      if (dupProbe.data.possibleDuplicate) {
        assert(dupProbe.data.existingReport.photoUrl === null, 'Duplicate prompt must never expose another citizen photoUrl')
      }

      // Same-city staff sees photoUrl on detail & assigned/department queues
      const staffDet = await reqJson(port, 'GET', `/api/reports/${openPhotoId}`, staffAToken)
      assert(staffDet.status === 200 && Boolean(staffDet.data.report.photoUrl), 'Same-city staff sees photoUrl')
      const staffAssigned = await reqJson(port, 'GET', '/api/reports/assigned', staffAToken)
      const staffAssItem = staffAssigned.data.reports.find((r) => r._id === openPhotoId)
      assert(Boolean(staffAssItem?.photoUrl), 'Same-city staff sees photoUrl in /assigned')

      // Same-city admin sees photoUrl
      const adminDet = await reqJson(port, 'GET', `/api/reports/${openPhotoId}`, adminAToken)
      assert(adminDet.status === 200 && Boolean(adminDet.data.report.photoUrl), 'Same-city admin sees photoUrl')

      // Other-city admin gets 404
      const crossAdminDet = await reqJson(port, 'GET', `/api/reports/${openPhotoId}`, adminBToken)
      assert(crossAdminDet.status === 404, `Cross-city admin must get 404, got ${crossAdminDet.status}`)

      // Public / unauthenticated endpoints NEVER expose photos
      const showcase = await reqJson(port, 'GET', '/api/public/resolved-showcase?limit=10')
      assert(showcase.status === 200, 'Public showcase returns 200')
      for (const item of showcase.data.reports) {
        assert(!item.beforePhoto && !item.afterPhoto && !item.photoUrl && !item.resolutionPhotoUrl, 'Public showcase must never return photos')
      }
      const liveFeed = await reqJson(port, 'GET', '/api/public/live-feed')
      assert(!JSON.stringify(liveFeed.data).includes('res.cloudinary.com/demo/image/upload/v1700'), 'Public live feed must never contain uploaded photo URLs')

      // Super Admin overview/municipality/reports access check
      const saReportTry = await reqJson(port, 'GET', `/api/reports/${openPhotoId}`, saToken)
      assert(saReportTry.status === 403, `Super Admin direct report access stays refused (403), got ${saReportTry.status}`)

      // moderation.photoHidden: hidden from owner AND staff, still visible to city admin with marker
      const hideRes = await reqJson(port, 'PATCH', `/api/admin/moderation/reports/${openPhotoId}`, adminAToken, {
        action: 'hide_photo',
        reason: 'Contains visible vehicle plate',
      })
      assert(hideRes.status === 200, `hide_photo failed: ${hideRes.status}`)

      const ownerAfterHide = await reqJson(port, 'GET', `/api/reports/${openPhotoId}`, citA1Token)
      assert(ownerAfterHide.data.report.photoUrl === null && ownerAfterHide.data.report.photoHidden === true, 'Owner photoUrl must be null when photoHidden')
      const staffAfterHide = await reqJson(port, 'GET', `/api/reports/${openPhotoId}`, staffAToken)
      assert(staffAfterHide.data.report.photoUrl === null && staffAfterHide.data.report.photoHidden === true, 'Staff photoUrl must be null when photoHidden')
      const adminAfterHide = await reqJson(port, 'GET', `/api/reports/${openPhotoId}`, adminAToken)
      assert(Boolean(adminAfterHide.data.report.photoUrl) && adminAfterHide.data.report.moderation?.photoHidden === true, 'Admin still sees photoUrl + photoHidden marker')
    })

    await test(5, 'Data minimisation: staff sees display name only; admin sees masked email & no phone; public has zero PII', async () => {
      const targetId = createdReportIds[createdReportIds.length - 1]

      // Staff views (detail, assigned, department)
      const staffDet = await reqJson(port, 'GET', `/api/reports/${targetId}`, staffAToken)
      assert(staffDet.data.report.citizen?.name?.includes('Ramesh Kumar'), 'Staff must see citizen display name')
      assert(staffDet.data.report.citizen?.email === undefined, `Staff must NOT receive citizen email, got ${staffDet.data.report.citizen?.email}`)
      assert(staffDet.data.report.citizen?.phone === undefined, 'Staff must NOT receive citizen phone')

      const staffDept = await reqJson(port, 'GET', '/api/reports/department', staffAToken)
      for (const r of staffDept.data.reports) {
        assert(!r.citizen?.email && !r.citizen?.phone, 'Department queue must expose neither email nor phone')
      }

      // Admin views (detail, list, disputed, moderation, staff tickets)
      const adminDet = await reqJson(port, 'GET', `/api/reports/${targetId}`, adminAToken)
      assert(adminDet.data.report.citizen?.name?.includes('Ramesh Kumar'), 'Admin sees citizen display name')
      assert(
        adminDet.data.report.citizen?.email === maskEmail(citizenA1.email) &&
          !adminDet.data.report.citizen?.email?.includes('shiva.owner'),
        `Admin must receive masked email, got ${adminDet.data.report.citizen?.email}`
      )
      assert(adminDet.data.report.citizen?.phone === undefined, 'Admin must NOT receive citizen phone in report detail')

      const adminList = await reqJson(port, 'GET', '/api/reports', adminAToken)
      const listItem = adminList.data.reports.find((r) => r._id === targetId)
      assert(listItem?.citizen?.email === maskEmail(citizenA1.email) && !listItem?.citizen?.phone, 'Admin report list must mask email & omit phone')

      const modQueue = await reqJson(port, 'GET', '/api/admin/moderation/reports?state=flagged', adminAToken)
      for (const mr of modQueue.data.reports) {
        assert(!mr.citizen?.phone, 'Moderation list must omit phone')
        if (mr.citizen?.email) assert(mr.citizen.email.includes('***@'), 'Moderation list must mask email')
      }

      const staffTickets = await reqJson(port, 'GET', `/api/staff/${staffA._id}/tickets`, adminAToken)
      assert(staffTickets.status === 200, 'Admin staff tickets must succeed')
      for (const st of staffTickets.data.tickets) {
        assert(!st.citizen?.phone, 'Staff ticket history must omit citizen phone')
        if (st.citizen?.email) assert(st.citizen.email.includes('***@'), 'Staff ticket history must mask citizen email')
      }

      // Super Admin audit log masks emails
      const saAudit = await reqJson(port, 'GET', '/api/superadmin/audit-log?limit=20', saToken)
      assert(saAudit.status === 200, 'Super Admin audit log returns 200')
      const auditStr = JSON.stringify(saAudit.data)
      assert(!auditStr.includes(adminA.email), 'Super Admin audit log must mask admin email')

      // Public endpoints contain zero citizen personal data
      const pubTrans = await reqJson(port, 'GET', `/api/public/transparency?municipality=${muniA._id}`)
      const pubLive = await reqJson(port, 'GET', '/api/public/live-feed')
      const pubStr = JSON.stringify({ pubTrans: pubTrans.data, pubLive: pubLive.data })
      assert(!pubStr.includes(citizenA1.email) && !pubStr.includes(citizenA1.phone) && !pubStr.includes('Ramesh Kumar'), 'Public endpoints must contain zero personal data')
    })

    // ─────────────────────────────────────────────────────────────────────────
    // 6. Log capture & production error hygiene
    // ─────────────────────────────────────────────────────────────────────────
    await test(6, 'Redacted request/error/audit logging captures no password, OTP, token, or raw email; prod 500 hides stack', async () => {
      const captured = []
      setLogSink((entry) => captured.push(JSON.stringify(entry)))

      try {
        const secretPass = 'VerySecretPass#9911'
        const secretOtp = '884422'
        const secretBearer = 'super_secret_bearer_token_value_123'

        await reqJson(
          port,
          'POST',
          '/api/auth/login',
          null,
          { email: citizenA1.email, password: secretPass },
          { Authorization: `Bearer ${secretBearer}` }
        )

        await reqJson(port, 'POST', '/api/auth/verify-otp', null, {
          email: citizenA1.email,
          otp: secretOtp,
        })

        // Production 500 error check
        process.env.NODE_ENV = 'production'
        const boomRes = await reqJson(port, 'GET', '/api/test-boom', citA1Token)
        assert(boomRes.status === 500, `Expected 500 from error route, got ${boomRes.status}`)
        const boomBody = JSON.stringify(boomRes.data)
        assert(!boomBody.includes('SENSITIVE_DB_PASSWORD_SECRET') && !boomBody.includes('victim@gmail.com'), 'Production 500 must not leak internal error text')
        assert(!boomBody.includes('stack') && boomRes.data.message === 'Internal server error', `Expected generic production error, got ${boomBody}`)

        const allLogs = captured.join('\n')
        assert(allLogs.includes('POST /api/auth/login -> 401'), 'Request logger must record failed login method/path/status')
        assert(allLogs.includes('[Auth] Failed login attempt') && allLogs.includes(maskEmail(citizenA1.email)), 'Failed login log must emit masked email')
        assert(allLogs.includes('[Auth] Failed OTP attempt') && allLogs.includes(maskEmail(citizenA1.email)), 'Failed OTP log must emit masked email')
        assert(!allLogs.includes(secretPass), 'Logs must never contain password')
        assert(!allLogs.includes(secretOtp), 'Logs must never contain OTP')
        assert(!allLogs.includes(secretBearer), 'Logs must never contain Authorization Bearer token')
        assert(!allLogs.includes('shiva.owner'), 'Logs must never contain unmasked citizen email')
        assert(!allLogs.includes('victim@gmail.com'), 'Error logs must mask inline emails')
      } finally {
        process.env.NODE_ENV = savedEnv.NODE_ENV
        resetLogSink()
      }
    })

    // ─────────────────────────────────────────────────────────────────────────
    // 7. Delivery URL construction with & without PHOTO_BLUR_FACES
    // ─────────────────────────────────────────────────────────────────────────
    await test(7, 'getDeliveryUrl adds Cloudinary e_blur_faces for staff/admin only when PHOTO_BLUR_FACES=true', async () => {
      const sampleCloudinary = 'https://res.cloudinary.com/demo/image/upload/v1700000000/nivaran/reports/sample.jpg'

      process.env.PHOTO_BLUR_FACES = 'false'
      assert(getDeliveryUrl(sampleCloudinary, { role: 'staff' }) === sampleCloudinary, 'Blur off -> unchanged staff URL')
      assert(getDeliveryUrl(sampleCloudinary, { role: 'admin' }) === sampleCloudinary, 'Blur off -> unchanged admin URL')
      assert(getDeliveryUrl(sampleCloudinary, { role: 'citizen' }) === sampleCloudinary, 'Blur off -> unchanged citizen URL')

      process.env.PHOTO_BLUR_FACES = 'true'
      const staffUrl = getDeliveryUrl(sampleCloudinary, { role: 'staff' })
      const adminUrl = getDeliveryUrl(sampleCloudinary, { role: 'admin' })
      const citizenUrl = getDeliveryUrl(sampleCloudinary, { role: 'citizen' })

      assert(
        staffUrl === 'https://res.cloudinary.com/demo/image/upload/e_blur_faces/v1700000000/nivaran/reports/sample.jpg',
        `Expected e_blur_faces in staff URL, got ${staffUrl}`
      )
      assert(
        adminUrl === 'https://res.cloudinary.com/demo/image/upload/e_blur_faces/v1700000000/nivaran/reports/sample.jpg',
        `Expected e_blur_faces in admin URL, got ${adminUrl}`
      )
      assert(citizenUrl === sampleCloudinary, `Citizen URL must never add e_blur_faces, got ${citizenUrl}`)

      // Also verify API endpoint reflects blurred delivery URL for staff/admin when PHOTO_BLUR_FACES=true
      const staffBlurred = await reqJson(port, 'GET', `/api/reports/${cleanReportId}`, staffAToken)
      assert(staffBlurred.data.report.photoUrl?.includes('/e_blur_faces/'), 'Live staff endpoint must return blurred URL when PHOTO_BLUR_FACES=true')

      const ownerUnblurred = await reqJson(port, 'GET', `/api/reports/${cleanReportId}`, citA1Token)
      assert(!ownerUnblurred.data.report.photoUrl?.includes('e_blur_faces'), 'Owner endpoint must never blur owner view')
    })
  } finally {
    resetPhotoStorageAdapter()
    resetImageModerationProvider()
    resetLogSink()

    for (const [k, v] of Object.entries(savedEnv)) {
      if (v === undefined) delete process.env[k]
      else process.env[k] = v
    }

    try {
      if (createdReportIds.length) await Report.deleteMany({ _id: { $in: createdReportIds } })
      if (createdUserIds.length) {
        await AuditLog.deleteMany({ actor: { $in: createdUserIds } })
        await User.deleteMany({ _id: { $in: createdUserIds } })
      }
      if (createdDeptIds.length) await Department.deleteMany({ _id: { $in: createdDeptIds } })
      if (createdMuniIds.length) await Municipality.deleteMany({ _id: { $in: createdMuniIds } })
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
    console.log('🎉 All Phase 8b Photo Safety & Privacy tests passed!\n')
    process.exit(0)
  } else {
    console.error(`💥 ${failed} photo privacy test(s) failed!\n`)
    process.exit(1)
  }
}

runTests().catch((err) => {
  console.error('Fatal error running photos test suite:', err)
  process.exit(1)
})
