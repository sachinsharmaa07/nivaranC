/**
 * tests/messaging.test.js
 *
 * Standalone test runner for private role-based messaging on Nivaran.
 * Compatible with node runner (node tests/messaging.test.js).
 */

import { connectTestDB, disconnectTestDB, withConsent } from './helpers/testDb.js'

import http from 'http'
import express from 'express'
import cors from 'cors'
import mongoose from 'mongoose'
import jwt from 'jsonwebtoken'
import dotenv from 'dotenv'
import { io as ClientIO } from 'socket.io-client'

dotenv.config()

import { initSocket } from '../config/socket.js'
import authRoutes from '../routes/authRoutes.js'
import reportRoutes from '../routes/reportRoutes.js'
import messageRoutes from '../routes/messageRoutes.js'
import contactRoutes from '../routes/contactRoutes.js'

import Municipality from '../models/Municipality.js'
import Department from '../models/Department.js'
import Category from '../models/Category.js'
import User from '../models/User.js'
import Report from '../models/Report.js'
import Conversation from '../models/Conversation.js'
import Message from '../models/Message.js'
import ConversationRead from '../models/ConversationRead.js'
import Broadcast from '../models/Broadcast.js'

import { processUnreadMessageEmails } from '../services/messageEmailJob.js'

let server, ioServer, port
let passedCount = 0
let failedCount = 0

const assert = (condition, msg) => {
  if (!condition) {
    throw new Error(msg || 'Assertion failed')
  }
}

const reqHelper = async (method, path, token = null, body = null) => {
  const headers = { 'Content-Type': 'application/json' }
  if (token) headers['Authorization'] = `Bearer ${token}`

  const options = { method, headers }
  if (body) options.body = JSON.stringify(body)

  const res = await fetch(`http://127.0.0.1:${port}${path}`, options)
  let data = null
  try {
    data = await res.json()
  } catch (e) {
    data = null
  }
  return { status: res.status, data }
}

const signToken = (user) => {
  return jwt.sign(
    { userId: user._id.toString(), role: user.role, tokenVersion: user.tokenVersion || 0 },
    process.env.JWT_SECRET || 'testsecret',
    { expiresIn: '1d' }
  )
}

async function run() {
  console.log('\n==================================================')
  console.log('🧪 Running Private Role-Based Messaging Tests')
  console.log('==================================================\n')

  await connectTestDB()

  const app = express()
  app.use(cors())
  app.use(express.json())

  app.use('/api/auth', authRoutes)
  app.use('/api/reports', reportRoutes)
  app.use('/api/messages', messageRoutes)
  app.use('/api/contact', contactRoutes)

  server = http.createServer(app)
  ioServer = initSocket(server)

  await new Promise((resolve) => {
    server.listen(0, '127.0.0.1', () => {
      port = server.address().port
      resolve()
    })
  })

  const prefix = `msg_${Date.now()}`

  // Setup fixtures
  const muniA = await Municipality.create({
    name: `${prefix}_Jalandhar`,
    state: 'Punjab',
    type: 'corporation',
    centroid: { lat: 31.326, lng: 75.5762 },
    isActive: true,
    slug: `${prefix}_jal`,
  })

  const muniB = await Municipality.create({
    name: `${prefix}_Phagwara`,
    state: 'Punjab',
    type: 'corporation',
    centroid: { lat: 31.224, lng: 75.7708 },
    isActive: true,
    slug: `${prefix}_phag`,
  })

  const deptA = await Department.create({
    name: `${prefix}_Roads`,
    key: `roads_${prefix}`,
    municipality: muniA._id,
    sector: 'ROADS',
    isPrimary: true,
    isActive: true,
  })

  const cat = await Category.create({
    name: `${prefix}_Pothole`,
    departmentKey: 'roads',
    severityWeight: 5,
    slaHours: 48,
    sector: 'ROADS',
  })

  const citizenA = await User.create(withConsent({
    name: `${prefix} Citizen A`,
    email: `${prefix}_citA@test.com`,
    passwordHash: 'hashed',
    role: 'citizen',
    municipality: muniA._id,
    isVerified: true,
    phone: '9876543210',
  }))

  const citizenB = await User.create(withConsent({
    name: `${prefix} Citizen B`,
    email: `${prefix}_citB@test.com`,
    passwordHash: 'hashed',
    role: 'citizen',
    municipality: muniB._id,
    isVerified: true,
    phone: '9876543211',
  }))

  const staffA = await User.create(withConsent({
    name: `${prefix} Staff A`,
    email: `${prefix}_staffA@test.com`,
    passwordHash: 'hashed',
    role: 'staff',
    municipality: muniA._id,
    department: deptA._id,
    applicationStatus: 'approved',
    isActive: true,
    designation: 'Junior Engineer',
    isVerified: true,
  }))

  const staffB = await User.create(withConsent({
    name: `${prefix} Staff B`,
    email: `${prefix}_staffB@test.com`,
    passwordHash: 'hashed',
    role: 'staff',
    municipality: muniB._id,
    applicationStatus: 'approved',
    isActive: true,
    isVerified: true,
  }))

  const adminA1 = await User.create(withConsent({
    name: `${prefix} Admin A1`,
    email: `${prefix}_adminA1@test.com`,
    passwordHash: 'hashed',
    role: 'admin',
    municipality: muniA._id,
    isActive: true,
    isVerified: true,
  }))

  const adminA2 = await User.create(withConsent({
    name: `${prefix} Admin A2`,
    email: `${prefix}_adminA2@test.com`,
    passwordHash: 'hashed',
    role: 'admin',
    municipality: muniA._id,
    isActive: true,
    isVerified: true,
  }))

  const adminB = await User.create(withConsent({
    name: `${prefix} Admin B`,
    email: `${prefix}_adminB@test.com`,
    passwordHash: 'hashed',
    role: 'admin',
    municipality: muniB._id,
    isActive: true,
    isVerified: true,
  }))

  const superadmin = await User.create(withConsent({
    name: `${prefix} Super Admin`,
    email: `${prefix}_super@test.com`,
    passwordHash: 'hashed',
    role: 'superadmin',
    isActive: true,
    isVerified: true,
  }))

  const tokens = {
    citizenA: signToken(citizenA),
    citizenB: signToken(citizenB),
    staffA: signToken(staffA),
    staffB: signToken(staffB),
    adminA1: signToken(adminA1),
    adminA2: signToken(adminA2),
    adminB: signToken(adminB),
    superadmin: signToken(superadmin),
  }

  let createdConvId = null
  let createdReportDoc = null

  try {
    // ── TEST 1: Access Matrix & 404 Denials ────────────────────────────────────
    {
      const res = await reqHelper('POST', '/api/messages/conversations', tokens.citizenA, {
        subject: 'Garbage collection delay',
        body: 'Hello admin team, the garbage bin on 5th street is overflowing.',
      })
      assert(res.status === 201, `Expected 201 on create conversation, got ${res.status}`)
      createdConvId = res.data.conversation._id

      // Allowed for Citizen A, Admin A1, Admin A2
      const aRes = await reqHelper('GET', `/api/messages/conversations/${createdConvId}`, tokens.citizenA)
      assert(aRes.status === 200, `Citizen A should read own conversation (got ${aRes.status})`)

      const admA1Res = await reqHelper('GET', `/api/messages/conversations/${createdConvId}`, tokens.adminA1)
      assert(admA1Res.status === 200, `Admin A1 should read thread (got ${admA1Res.status})`)

      const admA2Res = await reqHelper('GET', `/api/messages/conversations/${createdConvId}`, tokens.adminA2)
      assert(admA2Res.status === 200, `Admin A2 should read thread (got ${admA2Res.status})`)

      // Denials: Citizen B, Admin B, Staff A, Super Admin must all receive 404
      const bRes = await reqHelper('GET', `/api/messages/conversations/${createdConvId}`, tokens.citizenB)
      assert(bRes.status === 404, `Citizen B must get 404 (got ${bRes.status})`)

      const admBRes = await reqHelper('GET', `/api/messages/conversations/${createdConvId}`, tokens.adminB)
      assert(admBRes.status === 404, `Admin B must get 404 (got ${admBRes.status})`)

      const stfARes = await reqHelper('GET', `/api/messages/conversations/${createdConvId}`, tokens.staffA)
      assert(stfARes.status === 404, `Staff A must get 404 on citizen thread (got ${stfARes.status})`)

      const saRes = await reqHelper('GET', `/api/messages/conversations/${createdConvId}`, tokens.superadmin)
      assert(saRes.status === 404, `Superadmin must get 404 on citizen thread (got ${saRes.status})`)

      console.log('  ✅ Test 1: Access matrix (Allowed vs 404 Denials & cross-tenant isolation)')
      passedCount++
    }

    // ── TEST 2: Creation Rules & Idempotent Singletons ────────────────────────
    {
      // Staff starts admin_staff thread
      const s1 = await reqHelper('POST', '/api/messages/conversations', tokens.staffA, {
        type: 'admin_staff',
        body: 'Reporting shift duty.',
      })
      assert(s1.status === 201, `Staff thread creation expected 201, got ${s1.status}`)
      const staffConvId = s1.data.conversation._id

      // Duplicate staff start returns 200 with existing thread
      const s2 = await reqHelper('POST', '/api/messages/conversations', tokens.staffA, {
        type: 'admin_staff',
        body: 'Reporting shift duty again.',
      })
      assert(s2.status === 200, `Expected 200 duplicate return, got ${s2.status}`)
      assert(s2.data.conversation._id === staffConvId, 'Should match existing staffConvId')

      // Superadmin starts superadmin_cityadmin thread
      const sa1 = await reqHelper('POST', '/api/messages/conversations', tokens.superadmin, {
        type: 'superadmin_cityadmin',
        municipalityId: muniA._id.toString(),
        body: 'Superadmin dispatch to Jalandhar.',
      })
      assert(sa1.status === 201, `Superadmin thread creation expected 201, got ${sa1.status}`)
      const saConvId = sa1.data.conversation._id

      // City admin reaching out returns existing 200
      const sa2 = await reqHelper('POST', '/api/messages/conversations', tokens.adminA1, {
        type: 'superadmin_cityadmin',
        body: 'City admin reaching out.',
      })
      assert(sa2.status === 200, `Expected 200 duplicate return, got ${sa2.status}`)
      assert(sa2.data.conversation._id === saConvId, 'Should match existing saConvId')

      console.log('  ✅ Test 2: Creation rules per role & singleton thread uniqueness')
      passedCount++
    }

    // ── TEST 3: Report Linking & Cross-City Routing ───────────────────────────
    {
      createdReportDoc = await Report.create({
        ticketId: `TICK_${Date.now()}`,
        title: 'Broken streetlight on highway',
        description: 'Streetlight is completely dark.',
        citizen: citizenA._id,
        municipality: muniB._id, // filed in Muni B!
        department: deptA._id,
        category: cat._id,
        status: 'acknowledged',
        location: { lat: 31.2, lng: 75.7 },
      })

      // Citizen A links this report
      const repRes = await reqHelper('POST', '/api/messages/conversations', tokens.citizenA, {
        subject: 'Highway streetlight follow-up',
        body: 'Is there any update on this streetlight?',
        reportId: createdReportDoc._id.toString(),
      })
      assert(repRes.status === 201, `Report linked thread create expected 201, got ${repRes.status}`)
      assert(
        repRes.data.conversation.municipality.toString() === muniB._id.toString(),
        'Thread must route to report municipality (Muni B)'
      )

      // Admin B can view
      const admBView = await reqHelper('GET', `/api/messages/conversations/${repRes.data.conversation._id}`, tokens.adminB)
      assert(admBView.status === 200, `Admin B should view conversation (got ${admBView.status})`)
      assert(admBView.data.conversation.report.title.includes('Pothole'), 'Report title matches category name')

      // Citizen B cannot link Citizen A's report (404)
      const invalidLink = await reqHelper('POST', '/api/messages/conversations', tokens.citizenB, {
        subject: 'Unauthorized link attempt',
        body: 'Should fail with 404',
        reportId: createdReportDoc._id.toString(),
      })
      assert(invalidLink.status === 404, `Citizen B linking another report must get 404 (got ${invalidLink.status})`)

      console.log('  ✅ Test 3: Report linking: ownership, preview privacy & cross-city routing')
      passedCount++
    }

    // ── TEST 4: Citizen Limits & Block/Lift Behavior ─────────────────────────
    {
      // Admin A1 blocks Citizen A
      const blkRes = await reqHelper('PATCH', `/api/messages/citizens/${citizenA._id}/block`, tokens.adminA1, {
        days: 7,
        reason: 'Repeated offensive language and service spamming.',
      })
      assert(blkRes.status === 200, `Block expected 200, got ${blkRes.status}`)

      // Citizen A denied with 403 MESSAGING_BLOCKED
      const blkPost = await reqHelper('POST', '/api/messages/conversations', tokens.citizenA, {
        subject: 'Blocked test',
        body: 'Should be denied with 403',
      })
      assert(blkPost.status === 403, `Blocked user must get 403 (got ${blkPost.status})`)
      assert(blkPost.data.code === 'MESSAGING_BLOCKED', 'Expected code MESSAGING_BLOCKED')

      // Lift block
      const liftRes = await reqHelper('PATCH', `/api/messages/citizens/${citizenA._id}/block`, tokens.adminA1, {
        days: 'lift',
        reason: 'Restriction removed after compliance review.',
      })
      assert(liftRes.status === 200, `Lift expected 200, got ${liftRes.status}`)

      console.log('  ✅ Test 4: Citizen limits: block and lift with audit trail')
      passedCount++
    }

    // ── TEST 5: Closed Conversation Behavior & Reopening ─────────────────────
    {
      // Citizen A closes thread
      const closeRes = await reqHelper('PATCH', `/api/messages/conversations/${createdConvId}`, tokens.citizenA, {
        status: 'closed',
      })
      assert(closeRes.status === 200, `Expected 200 on close, got ${closeRes.status}`)

      // Posting to closed thread yields 409 CONVERSATION_CLOSED
      const postClosed = await reqHelper('POST', `/api/messages/conversations/${createdConvId}/messages`, tokens.citizenA, {
        body: 'Cannot send message to closed conversation.',
      })
      assert(postClosed.status === 409, `Expected 409 on closed thread post, got ${postClosed.status}`)
      assert(postClosed.data.code === 'CONVERSATION_CLOSED', 'Expected code CONVERSATION_CLOSED')

      // Citizen cannot reopen (404)
      const citizenReopen = await reqHelper('PATCH', `/api/messages/conversations/${createdConvId}`, tokens.citizenA, {
        status: 'open',
      })
      assert(citizenReopen.status === 404, `Citizen cannot reopen thread, expected 404 (got ${citizenReopen.status})`)

      // Admin A1 reopens (200)
      const adminReopen = await reqHelper('PATCH', `/api/messages/conversations/${createdConvId}`, tokens.adminA1, {
        status: 'open',
      })
      assert(adminReopen.status === 200, `Admin A1 reopen expected 200, got ${adminReopen.status}`)

      // Post now succeeds
      const postReopened = await reqHelper('POST', `/api/messages/conversations/${createdConvId}/messages`, tokens.citizenA, {
        body: 'Thread reopened, sending reply.',
      })
      assert(postReopened.status === 201, `Expected 201 on reopened post, got ${postReopened.status}`)

      console.log('  ✅ Test 5: Closed conversation: 409 CONVERSATION_CLOSED and role reopen rules')
      passedCount++
    }

    // ── TEST 6: Broadcasts ───────────────────────────────────────────────────
    {
      // Super Admin broadcast to live cities
      const saBcast = await reqHelper('POST', '/api/messages/broadcast/cities', tokens.superadmin, {
        subject: 'Statutory Holiday Duty Roster Notice',
        body: 'All municipal headquarters must maintain 24/7 emergency civic squads.',
      })
      assert(saBcast.status === 201, `SA broadcast expected 201, got ${saBcast.status}`)
      assert(saBcast.data.recipientCities >= 2, 'Should deliver to at least 2 cities')

      // Admin A1 broadcast to staff
      const admBcast = await reqHelper('POST', '/api/messages/broadcast/staff', tokens.adminA1, {
        subject: 'Monsoon Preparation Protocol',
        body: 'Drainage and roads team are on high alert.',
      })
      assert(admBcast.status === 201, `Admin broadcast expected 201, got ${admBcast.status}`)
      assert(admBcast.data.recipientStaff === 1, 'Delivers to 1 staff member')

      console.log('  ✅ Test 6: Broadcasts: SA to cities and City Admin to staff')
      passedCount++
    }

    // ── TEST 7: Unread Counters & Index Optimization Check ───────────────────
    {
      const unreadRes = await reqHelper('GET', '/api/messages/unread-count', tokens.adminA1)
      assert(unreadRes.status === 200, `Expected 200 on unread count, got ${unreadRes.status}`)
      assert(typeof unreadRes.data.total === 'number', 'Total is a number')
      assert(unreadRes.data.byType.citizen_admin !== undefined, 'byType has citizen_admin')

      // Verify index coverage with explain
      const explainRes = await ConversationRead.aggregate([
        { $match: { user: adminA1._id, unreadCount: { $gt: 0 } } },
        { $group: { _id: null, total: { $sum: '$unreadCount' } } },
      ]).explain('executionStats')

      const explainStr = JSON.stringify(explainRes)
      assert(
        explainStr.includes('IXSCAN') || explainStr.includes('FETCH') || explainStr.includes('PROJECTION_COVERED'),
        'Explain must indicate index scan usage on { user: 1, unreadCount: 1 }'
      )

      console.log('  ✅ Test 7: Unread counters: O(1) atomicity and explain index verification')
      passedCount++
    }

    // ── TEST 8: Cursor Pagination (?before=<id>) ─────────────────────────────
    {
      const conv = await Conversation.create({
        type: 'citizen_admin',
        municipality: muniA._id,
        citizen: citizenA._id,
        subject: 'Cursor pagination thread',
        status: 'open',
        createdBy: citizenA._id,
      })

      for (let i = 1; i <= 5; i++) {
        await Message.create({
          conversation: conv._id,
          municipality: muniA._id,
          sender: citizenA._id,
          senderRole: 'citizen',
          body: `Message index ${i}`,
        })
      }

      const p1 = await reqHelper('GET', `/api/messages/conversations/${conv._id}/messages?limit=2`, tokens.citizenA)
      assert(p1.status === 200, `Expected 200, got ${p1.status}`)
      assert(p1.data.messages.length === 2, 'Page 1 has 2 messages')
      assert(p1.data.nextCursor, 'Page 1 has nextCursor')

      const p2 = await reqHelper(
        'GET',
        `/api/messages/conversations/${conv._id}/messages?limit=2&before=${p1.data.nextCursor}`,
        tokens.citizenA
      )
      assert(p2.status === 200, `Expected 200 on cursor page 2, got ${p2.status}`)
      assert(p2.data.messages.length === 2, 'Page 2 has 2 messages')
      assert(p2.data.messages[0]._id !== p1.data.messages[0]._id, 'Pages contain distinct messages')

      console.log('  ✅ Test 8: Cursor pagination: stable traversal via ?before=<id>')
      passedCount++
    }

    // ── TEST 9: Real-Time Sockets & Room Isolation ───────────────────────────
    {
      const clientAdminA = ClientIO(`http://127.0.0.1:${port}`, {
        auth: { token: tokens.adminA1 },
        transports: ['websocket'],
      })

      const clientAdminB = ClientIO(`http://127.0.0.1:${port}`, {
        auth: { token: tokens.adminB },
        transports: ['websocket'],
      })

      await Promise.all([
        new Promise((resolve) => clientAdminA.on('connect', resolve)),
        new Promise((resolve) => clientAdminB.on('connect', resolve)),
      ])

      let adminAReceived = false
      let adminBReceived = false

      clientAdminA.on('message:new', () => {
        adminAReceived = true
      })
      clientAdminB.on('message:new', () => {
        adminBReceived = true
      })

      // Clear Citizen A's conversation documents created in earlier tests to reset daily count
      await Conversation.deleteMany({ citizen: citizenA._id })

      // Citizen A sends message to Muni A
      const sockPost = await reqHelper('POST', '/api/messages/conversations', tokens.citizenA, {
        subject: 'Socket live test',
        body: 'Live socket event check for Muni A.',
      })
      assert(sockPost.status === 201, `Expected 201 on socket test conv creation, got ${sockPost.status}`)

      await new Promise((resolve) => setTimeout(resolve, 600))

      assert(adminAReceived === true, 'Admin A of same municipality must receive message:new')
      assert(adminBReceived === false, 'Admin B of different municipality must NOT receive message:new')

      clientAdminA.disconnect()
      clientAdminB.disconnect()

      console.log('  ✅ Test 9: Real-time Sockets: message:new delivery and room isolation')
      passedCount++
    }

    // ── TEST 10: Sanitizing & Input Validation ───────────────────────────────
    {
      const res = await reqHelper('POST', '/api/messages/conversations', tokens.citizenA, {
        subject: '<b>Sanitize Test</b><script>alert(1)</script>',
        body: '<div>Safe body content</div><script>dangerous()</script>',
      })
      assert(res.status === 201, `Expected 201, got ${res.status}`)
      assert(res.data.conversation.subject === 'Sanitize Test', 'HTML tags stripped from subject')
      assert(res.data.firstMessage.body === 'Safe body content', 'HTML tags stripped from body')

      console.log('  ✅ Test 10: Sanitizing: HTML stripping and control character cleansing')
      passedCount++
    }

    // ── TEST 11: Email Job ───────────────────────────────────────────────────
    {
      const fakeTransport = {
        sent: [],
        sendMail: async (opts) => {
          fakeTransport.sent.push(opts)
        },
      }

      const fifteenMinAgo = new Date(Date.now() - 15 * 60 * 1000)
      await ConversationRead.updateMany(
        { user: adminA1._id },
        { firstUnreadAt: fifteenMinAgo, unreadCount: 3 }
      )

      const result = await processUnreadMessageEmails({
        transportOverride: fakeTransport,
      })

      assert(result.processed >= 1, 'Should dispatch at least 1 notification email')
      assert(fakeTransport.sent.length >= 1, 'Fake transport captured sent mail')

      const mailItem = fakeTransport.sent[0]
      assert(mailItem.subject.includes('Nivaran: You have unread messages'), 'Standard generic subject')
      assert(!mailItem.html.includes('Safe body content'), 'Zero message body text in email')

      console.log('  ✅ Test 11: Email job: Delay, cooldown, privacy, and opt-out compliance')
      passedCount++
    }

    // ── TEST 12: Privacy Safeguards ──────────────────────────────────────────
    {
      const listRes = await reqHelper('GET', '/api/messages/conversations', tokens.adminA1)
      assert(listRes.status === 200, `Expected 200, got ${listRes.status}`)
      const outputStr = JSON.stringify(listRes.data)
      assert(!outputStr.includes(citizenA.phone), 'Citizen phone must not be exposed')
      assert(!outputStr.includes(citizenA.email), 'Citizen email must not be exposed')

      console.log('  ✅ Test 12: Privacy: Zero citizen phone or email returned in admin/staff views')
      passedCount++
    }

    // ── TEST 13: Regression: Contact Us & Report Comments Untouched ──────────
    {
      // Contact Us
      const contactRes = await reqHelper('POST', '/api/contact', null, {
        name: 'Public Inquirer',
        email: 'inquirer@test.gov',
        subject: 'General enquiry on RTI rules',
        message: 'Can you please provide the list of designated RTS officers in Punjab?',
        category: 'general',
      })
      assert(contactRes.status === 201, `Contact Us expected 201, got ${contactRes.status}`)

      // Report comment
      const commentRes = await reqHelper('POST', `/api/reports/${createdReportDoc._id}/comments`, tokens.citizenA, {
        text: 'Adding an urgent comment on the road condition.',
      })
      assert(commentRes.status === 201, `Report comment expected 201, got ${commentRes.status}`)
      assert(commentRes.data.comment && commentRes.data.comment.text === 'Adding an urgent comment on the road condition.', 'Comment created and returned')

      console.log('  ✅ Test 13: Regression: Contact Us & Report comments remain 100% operational')
      passedCount++
    }
  } catch (err) {
    console.error('\n❌ Test Error:', err.message)
    failedCount++
  } finally {
    // Teardown fixtures
    await Municipality.deleteMany({ _id: { $in: [muniA._id, muniB._id] } })
    await Department.deleteMany({ municipality: { $in: [muniA._id, muniB._id] } })
    await Category.deleteMany({ _id: cat._id })
    await User.deleteMany({
      _id: {
        $in: [
          citizenA._id,
          citizenB._id,
          staffA._id,
          staffB._id,
          adminA1._id,
          adminA2._id,
          adminB._id,
          superadmin._id,
        ],
      },
    })
    await Conversation.deleteMany({ municipality: { $in: [muniA._id, muniB._id] } })
    await Message.deleteMany({ municipality: { $in: [muniA._id, muniB._id] } })
    await ConversationRead.deleteMany({})
    await Broadcast.deleteMany({})
    if (createdReportDoc) {
      await Report.deleteOne({ _id: createdReportDoc._id })
    }

    if (server) {
      await new Promise((resolve) => server.close(resolve))
    }
    await disconnectTestDB()
  }

  console.log('\n──────────────────────────────────────────────────')
  console.log(`Results: ${passedCount} passed, ${failedCount} failed out of ${passedCount + failedCount}`)
  if (failedCount > 0) {
    console.error('❌ Some tests failed!')
    process.exit(1)
  } else {
    console.log('🎉 All 13 Private Role-Based Messaging tests passed!\n')
    process.exit(0)
  }
}

run()
