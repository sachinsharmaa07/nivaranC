import mongoose from 'mongoose'
import Conversation from '../models/Conversation.js'
import Message from '../models/Message.js'
import ConversationRead from '../models/ConversationRead.js'
import Broadcast from '../models/Broadcast.js'
import User from '../models/User.js'
import Report from '../models/Report.js'
import Municipality from '../models/Municipality.js'
import AuditLog from '../models/AuditLog.js'
import { canAccess, recipientsFor } from '../services/conversationAccess.js'
import { sanitizeText } from '../utils/sanitizeText.js'
import { parsePagination, buildPagination } from '../utils/pagination.js'
import { getIO } from '../config/socket.js'

const getIP = (req) =>
  req.headers['x-forwarded-for']?.split(',')[0]?.trim() ||
  req.socket?.remoteAddress ||
  req.ip ||
  'unknown'

/**
 * Emits real-time socket events for new message
 */
const emitNewMessage = async (conversation, messageDoc, unreadDelta = 1) => {
  try {
    const io = getIO()
    if (!io) return

    const preview = messageDoc.body.length > 140
      ? messageDoc.body.substring(0, 140) + '...'
      : messageDoc.body

    const payload = {
      conversationId: conversation._id.toString(),
      type: conversation.type,
      senderRole: messageDoc.senderRole,
      senderId: messageDoc.sender.toString(),
      preview,
      createdAt: messageDoc.createdAt,
      unreadDelta,
    }

    const convMuni = conversation.municipality.toString()

    if (conversation.type === 'citizen_admin') {
      if (messageDoc.senderRole === 'citizen') {
        io.to(`muni:${convMuni}:admins`).emit('message:new', payload)
      } else {
        io.to(`user:${conversation.citizen.toString()}`).emit('message:new', payload)
      }
    } else if (conversation.type === 'admin_staff') {
      if (messageDoc.senderRole === 'staff') {
        io.to(`muni:${convMuni}:admins`).emit('message:new', payload)
      } else {
        io.to(`user:${conversation.staff.toString()}`).emit('message:new', payload)
      }
    } else if (conversation.type === 'superadmin_cityadmin') {
      if (messageDoc.senderRole === 'superadmin') {
        io.to(`muni:${convMuni}:admins`).emit('message:new', payload)
      } else {
        io.to('superadmins').emit('message:new', payload)
      }
    }

    // Also notify sender's other tabs
    io.to(`user:${messageDoc.sender.toString()}`).emit('message:new', {
      ...payload,
      isOwnMessage: true,
      unreadDelta: 0,
    })
  } catch (err) {
    console.warn('[Socket emitNewMessage Warning]', err.message)
  }
}

/**
 * GET /api/messages/conversations
 */
export const getConversations = async (req, res) => {
  try {
    const user = req.user
    const userId = user._id.toString()
    const { type, status, unread } = req.query
    const { page, limit, skip } = parsePagination(req, { defaultLimit: 20, maxLimit: 100 })

    const filter = {}

    // Enforce role-based scoping at query level
    if (user.role === 'citizen') {
      filter.citizen = user._id
      filter.type = 'citizen_admin'
    } else if (user.role === 'staff') {
      filter.staff = user._id
      filter.type = 'admin_staff'
      filter.municipality = user.municipality
    } else if (user.role === 'admin') {
      filter.municipality = user.municipality
      if (type) {
        if (!['citizen_admin', 'admin_staff', 'superadmin_cityadmin'].includes(type)) {
          return res.status(404).json({ message: 'Conversation not found' })
        }
        filter.type = type
      }
    } else if (user.role === 'superadmin') {
      filter.type = 'superadmin_cityadmin'
    }

    if (status && ['open', 'closed'].includes(status)) {
      filter.status = status
    }

    // If filtering by unread, query conversation reads for this user
    if (unread === 'true') {
      const unreadReads = await ConversationRead.find({
        user: user._id,
        unreadCount: { $gt: 0 },
      }).select('conversation').lean()
      const unreadConvIds = unreadReads.map((r) => r.conversation)
      filter._id = { $in: unreadConvIds }
    }

    const [conversations, total] = await Promise.all([
      Conversation.find(filter)
        .populate('municipality', 'name state')
        .populate('citizen', 'name') // display name ONLY
        .populate('staff', 'name designation')
        .populate({
          path: 'report',
          select: 'status ticketId description category',
          populate: { path: 'category', select: 'name' },
        })
        .sort({ lastMessageAt: -1 })
        .skip(skip)
        .limit(limit)
        .lean(),
      Conversation.countDocuments(filter),
    ])

    // Get unread counts for caller on these conversations
    const convIds = conversations.map((c) => c._id)
    const reads = await ConversationRead.find({
      conversation: { $in: convIds },
      user: user._id,
    }).lean()

    const readMap = new Map()
    reads.forEach((r) => readMap.set(r.conversation.toString(), r.unreadCount))

    // Total unread for this user across all conversations
    const totalUnreadAgg = await ConversationRead.aggregate([
      { $match: { user: user._id } },
      { $group: { _id: null, total: { $sum: '$unreadCount' } } },
    ])
    const unreadTotal = totalUnreadAgg[0]?.total || 0

    // Format conversations for client with privacy safeguards
    const formatted = conversations.map((c) => {
      const muniName = c.municipality?.name || 'City Office'
      let participantLabel = ''
      let participantName = ''

      if (user.role === 'citizen') {
        participantLabel = `${muniName} Municipal Office`
        participantName = 'Municipal Administration'
      } else if (user.role === 'staff') {
        participantLabel = `${muniName} Admin Team`
        participantName = 'City Administrator'
      } else if (user.role === 'admin') {
        if (c.type === 'citizen_admin') {
          participantLabel = 'Citizen'
          participantName = c.citizen?.name || 'Citizen'
        } else if (c.type === 'admin_staff') {
          participantLabel = c.staff?.designation ? `Staff (${c.staff.designation})` : 'Staff'
          participantName = c.staff?.name || 'Staff Member'
        } else if (c.type === 'superadmin_cityadmin') {
          participantLabel = 'Super Admin'
          participantName = 'Apex Platform Administration'
        }
      } else if (user.role === 'superadmin') {
        participantLabel = `${muniName} Admin Team`
        participantName = `${muniName} Administration`
      }

      return {
        _id: c._id,
        type: c.type,
        municipality: c.municipality,
        subject: c.subject,
        status: c.status,
        lastMessageAt: c.lastMessageAt,
        lastMessagePreview: c.lastMessagePreview,
        lastSenderRole: c.lastSenderRole,
        messageCount: c.messageCount,
        unreadCount: readMap.get(c._id.toString()) || 0,
        participantLabel,
        participantName,
        report: c.report ? {
          _id: c.report._id,
          title: c.report.category?.name || c.report.description?.substring(0, 50) || 'Civic Report',
          status: c.report.status,
          ticketId: c.report.ticketId,
        } : null,
      }
    })

    res.json({
      conversations: formatted,
      unreadTotal,
      pagination: buildPagination({ page, limit, total }),
    })
  } catch (error) {
    console.error('getConversations error:', error)
    res.status(500).json({ message: 'Failed to retrieve conversations' })
  }
}

/**
 * POST /api/messages/conversations
 * Start a new conversation or return existing singleton thread
 */
export const createConversation = async (req, res) => {
  try {
    const user = req.user
    const role = user.role
    const { subject, body, reportId, type, staffId, municipalityId } = req.body

    // Check if user is blocked from messaging
    if (user.messagingBlockedUntil && new Date(user.messagingBlockedUntil) > new Date()) {
      return res.status(403).json({
        message: 'Your messaging privileges have been temporarily restricted by the city administration.',
        code: 'MESSAGING_BLOCKED',
        blockedUntil: user.messagingBlockedUntil,
      })
    }

    const cleanBody = sanitizeText(body)
    if (!cleanBody || cleanBody.length < 1 || cleanBody.length > 2000) {
      return res.status(400).json({ message: 'Message body must be between 1 and 2,000 characters' })
    }

    let targetConv = null
    let targetType = type
    let targetMuni = null
    let citizenId = null
    let staffUser = null
    let finalSubject = ''
    let linkedReport = null

    // ── Citizen Flow ──
    if (role === 'citizen') {
      targetType = 'citizen_admin'
      citizenId = user._id
      targetMuni = user.municipality

      // Check open threads limit (max 3 open per city)
      const openThreadsCount = await Conversation.countDocuments({
        citizen: user._id,
        municipality: targetMuni,
        status: 'open',
      })
      const maxOpen = parseInt(process.env.CITIZEN_OPEN_THREADS_MAX, 10) || 3
      if (openThreadsCount >= maxOpen) {
        return res.status(409).json({
          message: `You currently have ${openThreadsCount} open conversations with this city office. Please close an existing thread before starting a new one.`,
          code: 'TOO_MANY_OPEN_THREADS',
        })
      }

      // Check daily new thread limit (max 3 per day)
      const startOfDay = new Date()
      startOfDay.setHours(0, 0, 0, 0)
      const threadsToday = await Conversation.countDocuments({
        citizen: user._id,
        createdAt: { $gte: startOfDay },
      })
      const maxDaily = parseInt(process.env.CITIZEN_NEW_THREADS_PER_DAY, 10) || 3
      if (threadsToday >= maxDaily) {
        return res.status(429).json({
          message: 'Daily thread creation limit reached (maximum 3 new conversations per day).',
          code: 'RATE_LIMITED',
        })
      }

      // If reportId provided, validate ownership and cross-city routing
      if (reportId) {
        if (!mongoose.Types.ObjectId.isValid(reportId)) {
          return res.status(404).json({ message: 'Report not found' })
        }
        linkedReport = await Report.findById(reportId)
        if (!linkedReport || linkedReport.citizen.toString() !== user._id.toString()) {
          return res.status(404).json({ message: 'Report not found' })
        }

        // Cross-city report: thread routes to the REPORT'S city
        targetMuni = linkedReport.municipality

        // Singleton check: exactly one thread per (citizen, report)
        const existingReportThread = await Conversation.findOne({
          citizen: user._id,
          report: linkedReport._id,
        })
        if (existingReportThread) {
          // Idempotent return existing
          return res.status(200).json({
            message: 'Existing conversation returned',
            conversation: existingReportThread,
            isExisting: true,
          })
        }
      }

      const cleanSubject = sanitizeText(subject, { maxLength: 120 })
      if (!cleanSubject || cleanSubject.length < 3 || cleanSubject.length > 120) {
        return res.status(400).json({ message: 'Subject must be between 3 and 120 characters' })
      }
      finalSubject = cleanSubject
    }

    // ── Staff Flow ──
    else if (role === 'staff') {
      if (type !== 'admin_staff') {
        return res.status(404).json({ message: 'Conversation not found' })
      }
      targetType = 'admin_staff'
      targetMuni = user.municipality
      staffUser = user

      // Check existing singleton
      const existingStaffThread = await Conversation.findOne({
        type: 'admin_staff',
        municipality: targetMuni,
        staff: user._id,
      })
      if (existingStaffThread) {
        return res.status(200).json({
          message: 'Existing conversation returned',
          conversation: existingStaffThread,
          isExisting: true,
        })
      }

      finalSubject = `Staff Direct: ${user.name}`
    }

    // ── City Admin Flow ──
    else if (role === 'admin') {
      targetMuni = user.municipality

      if (type === 'admin_staff') {
        if (!staffId || !mongoose.Types.ObjectId.isValid(staffId)) {
          return res.status(404).json({ message: 'Staff member not found' })
        }
        staffUser = await User.findOne({
          _id: staffId,
          municipality: targetMuni,
          role: 'staff',
          applicationStatus: 'approved',
          isActive: true,
        })
        if (!staffUser) {
          return res.status(404).json({ message: 'Staff member not found' })
        }

        const existingStaffThread = await Conversation.findOne({
          type: 'admin_staff',
          municipality: targetMuni,
          staff: staffUser._id,
        })
        if (existingStaffThread) {
          return res.status(200).json({
            message: 'Existing conversation returned',
            conversation: existingStaffThread,
            isExisting: true,
          })
        }

        finalSubject = `Staff Direct: ${staffUser.name}`
      } else if (type === 'superadmin_cityadmin') {
        const existingSuperThread = await Conversation.findOne({
          type: 'superadmin_cityadmin',
          municipality: targetMuni,
        })
        if (existingSuperThread) {
          return res.status(200).json({
            message: 'Existing conversation returned',
            conversation: existingSuperThread,
            isExisting: true,
          })
        }

        const muniDoc = await Municipality.findById(targetMuni)
        finalSubject = `Liaison: ${muniDoc?.name || 'City'} Admin & Super Admin`
      } else {
        return res.status(404).json({ message: 'Invalid conversation initiation' })
      }
    }

    // ── Super Admin Flow ──
    else if (role === 'superadmin') {
      if (type !== 'superadmin_cityadmin' || !municipalityId) {
        return res.status(404).json({ message: 'Municipality required' })
      }
      if (!mongoose.Types.ObjectId.isValid(municipalityId)) {
        return res.status(404).json({ message: 'Municipality not found' })
      }

      const muniDoc = await Municipality.findById(municipalityId)
      if (!muniDoc) {
        return res.status(404).json({ message: 'Municipality not found' })
      }
      targetMuni = muniDoc._id
      targetType = 'superadmin_cityadmin'

      const existingSuperThread = await Conversation.findOne({
        type: 'superadmin_cityadmin',
        municipality: targetMuni,
      })
      if (existingSuperThread) {
        return res.status(200).json({
          message: 'Existing conversation returned',
          conversation: existingSuperThread,
          isExisting: true,
        })
      }

      finalSubject = `Liaison: ${muniDoc.name} Admin & Super Admin`
    } else {
      return res.status(404).json({ message: 'Conversation not found' })
    }

    // Create Conversation
    const conversation = await Conversation.create({
      type: targetType,
      municipality: targetMuni,
      citizen: citizenId,
      staff: staffUser ? staffUser._id : null,
      subject: finalSubject,
      report: linkedReport ? linkedReport._id : null,
      status: 'open',
      lastMessageAt: new Date(),
      lastMessagePreview: cleanBody.substring(0, 140),
      lastSenderRole: role,
      messageCount: 1,
      createdBy: user._id,
    })

    // Create Initial Message
    const messageDoc = await Message.create({
      conversation: conversation._id,
      municipality: targetMuni,
      sender: user._id,
      senderRole: role,
      body: cleanBody,
      report: linkedReport ? linkedReport._id : null,
      isBroadcast: false,
    })

    // Create ConversationRead row for sender (0 unread)
    await ConversationRead.create({
      conversation: conversation._id,
      user: user._id,
      unreadCount: 0,
      lastReadAt: new Date(),
      firstUnreadAt: null,
    })

    // Increment ConversationRead for recipients atomically
    const recipients = await recipientsFor(conversation, user)
    const now = new Date()
    for (const rId of recipients) {
      await ConversationRead.findOneAndUpdate(
        { conversation: conversation._id, user: rId },
        {
          $inc: { unreadCount: 1 },
          $setOnInsert: { firstUnreadAt: now },
        },
        { upsert: true, new: true }
      )
    }

    // Real-time notification
    emitNewMessage(conversation, messageDoc, 1)

    res.status(201).json({
      message: 'Conversation started successfully',
      conversation,
      firstMessage: messageDoc,
    })
  } catch (error) {
    if (error.code === 11000) {
      // Duplicate key: return existing thread
      const existing = await Conversation.findOne(error.keyValue || {})
      if (existing) {
        return res.status(200).json({
          message: 'Existing conversation returned',
          conversation: existing,
          isExisting: true,
        })
      }
    }
    console.error('createConversation error:', error)
    res.status(500).json({ message: 'Failed to create conversation' })
  }
}

/**
 * GET /api/messages/conversations/:id
 * Conversation Header details
 */
export const getConversationById = async (req, res) => {
  try {
    const { id } = req.params
    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(404).json({ message: 'Conversation not found' })
    }

    const conversation = await Conversation.findById(id)
      .populate('municipality', 'name state')
      .populate('citizen', 'name')
      .populate('staff', 'name designation')
      .populate({
        path: 'report',
        select: 'status ticketId description category',
        populate: { path: 'category', select: 'name' },
      })
      .lean()

    if (!conversation || !canAccess(req.user, conversation)) {
      return res.status(404).json({ message: 'Conversation not found' })
    }

    if (conversation.report) {
      conversation.report = {
        _id: conversation.report._id,
        title: conversation.report.category?.name || conversation.report.description?.substring(0, 50) || 'Civic Report',
        status: conversation.report.status,
        ticketId: conversation.report.ticketId,
      }
    }

    res.json({ conversation })
  } catch (error) {
    console.error('getConversationById error:', error)
    res.status(500).json({ message: 'Failed to retrieve conversation' })
  }
}

/**
 * GET /api/messages/conversations/:id/messages
 * Stable Cursor Pagination: newest first from before cursor
 */
export const getMessages = async (req, res) => {
  try {
    const { id } = req.params
    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(404).json({ message: 'Conversation not found' })
    }

    const conversation = await Conversation.findById(id).lean()
    if (!conversation || !canAccess(req.user, conversation)) {
      return res.status(404).json({ message: 'Conversation not found' })
    }

    const limit = Math.min(100, Math.max(1, parseInt(req.query.limit, 10) || 30))
    const { before } = req.query

    const filter = { conversation: conversation._id }
    if (before && mongoose.Types.ObjectId.isValid(before)) {
      filter._id = { $lt: new mongoose.Types.ObjectId(before) }
    }

    const messages = await Message.find(filter)
      .populate('sender', 'name role')
      .populate({
        path: 'report',
        select: 'status ticketId description category',
        populate: { path: 'category', select: 'name' },
      })
      .sort({ _id: -1 })
      .limit(limit + 1)
      .lean()

    let nextCursor = null
    if (messages.length > limit) {
      const nextItem = messages.pop()
      nextCursor = nextItem._id
    }

    // Format sender display name with privacy protection
    const formatted = messages.map((m) => {
      let senderName = m.sender?.name || 'User'
      if (req.user.role !== 'citizen' && m.senderRole === 'citizen') {
        senderName = m.sender?.name || 'Citizen'
      }
      return {
        _id: m._id,
        conversation: m.conversation,
        senderId: m.sender?._id || m.sender,
        senderRole: m.senderRole,
        senderName,
        body: m.body,
        isBroadcast: m.isBroadcast,
        report: m.report ? {
          _id: m.report._id,
          title: m.report.category?.name || m.report.description?.substring(0, 50) || 'Civic Report',
          status: m.report.status,
          ticketId: m.report.ticketId,
        } : null,
        createdAt: m.createdAt,
      }
    })

    res.json({
      messages: formatted,
      nextCursor,
      paginationNotice: 'Cursor-based pagination via ?before=<id>&limit=<n> (stable during incoming real-time messages)',
    })
  } catch (error) {
    console.error('getMessages error:', error)
    res.status(500).json({ message: 'Failed to retrieve messages' })
  }
}

/**
 * POST /api/messages/conversations/:id/messages
 * Add a message to an active conversation
 */
export const postMessage = async (req, res) => {
  try {
    const { id } = req.params
    const user = req.user
    const { body, reportId } = req.body

    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(404).json({ message: 'Conversation not found' })
    }

    const conversation = await Conversation.findById(id)
    if (!conversation || !canAccess(user, conversation)) {
      return res.status(404).json({ message: 'Conversation not found' })
    }

    // Closed conversation cannot receive messages
    if (conversation.status === 'closed') {
      return res.status(409).json({
        message: 'This conversation is closed. An administrator must reopen it to send messages.',
        code: 'CONVERSATION_CLOSED',
      })
    }

    // Check citizen blocking
    if (user.messagingBlockedUntil && new Date(user.messagingBlockedUntil) > new Date()) {
      return res.status(403).json({
        message: 'Your messaging privileges have been temporarily restricted by the city administration.',
        code: 'MESSAGING_BLOCKED',
        blockedUntil: user.messagingBlockedUntil,
      })
    }

    const cleanBody = sanitizeText(body)
    if (!cleanBody || cleanBody.length < 1 || cleanBody.length > 2000) {
      return res.status(400).json({ message: 'Message body must be between 1 and 2,000 characters' })
    }

    // Optional linked report verification
    let linkedReportId = null
    if (reportId) {
      if (!mongoose.Types.ObjectId.isValid(reportId)) {
        return res.status(404).json({ message: 'Report not found' })
      }
      const rep = await Report.findById(reportId)
      if (rep) {
        if (user.role === 'citizen' && rep.citizen.toString() !== user._id.toString()) {
          return res.status(404).json({ message: 'Report not found' })
        }
        linkedReportId = rep._id
      }
    }

    const messageDoc = await Message.create({
      conversation: conversation._id,
      municipality: conversation.municipality,
      sender: user._id,
      senderRole: user.role,
      body: cleanBody,
      report: linkedReportId,
      isBroadcast: false,
    })

    // Update conversation summary
    conversation.lastMessageAt = new Date()
    conversation.lastMessagePreview = cleanBody.substring(0, 140)
    conversation.lastSenderRole = user.role
    conversation.messageCount += 1
    await conversation.save()

    // Mark sender as read
    await ConversationRead.findOneAndUpdate(
      { conversation: conversation._id, user: user._id },
      { unreadCount: 0, lastReadAt: new Date() },
      { upsert: true }
    )

    // Atomically increment unread counter for recipients
    const recipients = await recipientsFor(conversation, user)
    const now = new Date()
    for (const rId of recipients) {
      const readDoc = await ConversationRead.findOne({
        conversation: conversation._id,
        user: rId,
      })

      if (!readDoc) {
        await ConversationRead.create({
          conversation: conversation._id,
          user: rId,
          unreadCount: 1,
          firstUnreadAt: now,
          lastReadAt: now,
        })
      } else {
        readDoc.unreadCount += 1
        if (!readDoc.firstUnreadAt || readDoc.unreadCount === 1) {
          readDoc.firstUnreadAt = now
        }
        await readDoc.save()
      }
    }

    // Real-time dispatch
    emitNewMessage(conversation, messageDoc, 1)

    res.status(201).json({
      message: 'Message sent',
      data: messageDoc,
    })
  } catch (error) {
    console.error('postMessage error:', error)
    res.status(500).json({ message: 'Failed to post message' })
  }
}

/**
 * POST /api/messages/conversations/:id/read
 * Idempotently mark conversation as read for caller
 */
export const markConversationRead = async (req, res) => {
  try {
    const { id } = req.params
    const user = req.user

    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(404).json({ message: 'Conversation not found' })
    }

    const conversation = await Conversation.findById(id).lean()
    if (!conversation || !canAccess(user, conversation)) {
      return res.status(404).json({ message: 'Conversation not found' })
    }

    await ConversationRead.findOneAndUpdate(
      { conversation: conversation._id, user: user._id },
      {
        unreadCount: 0,
        lastReadAt: new Date(),
        firstUnreadAt: null,
      },
      { upsert: true }
    )

    res.json({ message: 'Conversation marked as read' })
  } catch (error) {
    console.error('markConversationRead error:', error)
    res.status(500).json({ message: 'Failed to mark conversation as read' })
  }
}

/**
 * PATCH /api/messages/conversations/:id
 * Close or reopen conversation
 */
export const updateConversationStatus = async (req, res) => {
  try {
    const { id } = req.params
    const user = req.user
    const { status } = req.body

    if (!['open', 'closed'].includes(status)) {
      return res.status(400).json({ message: 'Status must be open or closed' })
    }

    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(404).json({ message: 'Conversation not found' })
    }

    const conversation = await Conversation.findById(id)
    if (!conversation || !canAccess(user, conversation)) {
      return res.status(404).json({ message: 'Conversation not found' })
    }

    // Citizen can close their own thread but cannot reopen it
    if (user.role === 'citizen') {
      if (status === 'open') {
        return res.status(404).json({ message: 'Action not allowed' })
      }
    }

    const previousStatus = conversation.status
    conversation.status = status
    if (status === 'closed') {
      conversation.closedBy = user._id
      conversation.closedAt = new Date()
    } else {
      conversation.closedBy = null
      conversation.closedAt = null
    }

    await conversation.save()

    // Audit log
    await AuditLog.create({
      actor: user._id,
      actorModel: 'User',
      action: status === 'closed' ? 'conversation.close' : 'conversation.reopen',
      targetModel: 'Conversation',
      targetId: conversation._id,
      meta: {
        previousStatus,
        newStatus: status,
        type: conversation.type,
      },
      ip: getIP(req),
    }).catch(() => {})

    // Notify participants via socket
    try {
      const io = getIO()
      if (io) {
        const payload = { conversationId: conversation._id.toString(), status }
        io.to(`muni:${conversation.municipality.toString()}:admins`).emit('conversation:updated', payload)
        if (conversation.citizen) io.to(`user:${conversation.citizen.toString()}`).emit('conversation:updated', payload)
        if (conversation.staff) io.to(`user:${conversation.staff.toString()}`).emit('conversation:updated', payload)
        if (conversation.type === 'superadmin_cityadmin') io.to('superadmins').emit('conversation:updated', payload)
      }
    } catch (e) {}

    res.json({
      message: `Conversation ${status === 'closed' ? 'closed' : 'reopened'} successfully`,
      conversation,
    })
  } catch (error) {
    console.error('updateConversationStatus error:', error)
    res.status(500).json({ message: 'Failed to update conversation status' })
  }
}

/**
 * GET /api/messages/unread-count
 * Fast O(1) unread badge calculation
 */
export const getUnreadCount = async (req, res) => {
  try {
    const user = req.user

    const agg = await ConversationRead.aggregate([
      { $match: { user: user._id, unreadCount: { $gt: 0 } } },
      {
        $lookup: {
          from: 'conversations',
          localField: 'conversation',
          foreignField: '_id',
          as: 'conv',
        },
      },
      { $unwind: '$conv' },
      {
        $group: {
          _id: '$conv.type',
          count: { $sum: '$unreadCount' },
        },
      },
    ])

    const byType = {
      citizen_admin: 0,
      admin_staff: 0,
      superadmin_cityadmin: 0,
    }

    let total = 0
    agg.forEach((item) => {
      if (byType[item._id] !== undefined) {
        byType[item._id] = item.count
      }
      total += item.count
    })

    res.json({ total, byType })
  } catch (error) {
    console.error('getUnreadCount error:', error)
    res.status(500).json({ message: 'Failed to retrieve unread counts' })
  }
}

/**
 * POST /api/messages/broadcast/cities
 * Super Admin broadcast to live cities
 */
export const broadcastToCities = async (req, res) => {
  try {
    const user = req.user
    if (user.role !== 'superadmin') {
      return res.status(404).json({ message: 'Endpoint not found' })
    }

    const { subject, body, municipalityIds } = req.body
    const cleanSubject = sanitizeText(subject, { maxLength: 120 })
    const cleanBody = sanitizeText(body)

    if (!cleanSubject || cleanSubject.length < 3) {
      return res.status(400).json({ message: 'Subject must be at least 3 characters' })
    }
    if (!cleanBody || cleanBody.length < 1) {
      return res.status(400).json({ message: 'Body cannot be empty' })
    }

    // Target query: only live cities
    const muniFilter = { isActive: true }
    if (municipalityIds && Array.isArray(municipalityIds) && municipalityIds.length > 0) {
      muniFilter._id = { $in: municipalityIds }
    }

    const targetMunis = await Municipality.find(muniFilter).select('_id name').lean()

    const broadcastDoc = await Broadcast.create({
      kind: 'superadmin_to_cities',
      sender: user._id,
      municipalities: targetMunis.map((m) => m._id),
      subject: cleanSubject,
      body: cleanBody,
      recipientCount: targetMunis.length,
    })

    // Deliver into each city's superadmin_cityadmin thread
    for (const muni of targetMunis) {
      let conv = await Conversation.findOne({
        type: 'superadmin_cityadmin',
        municipality: muni._id,
      })

      if (!conv) {
        conv = await Conversation.create({
          type: 'superadmin_cityadmin',
          municipality: muni._id,
          subject: `Liaison: ${muni.name} Admin & Super Admin`,
          status: 'open',
          lastMessageAt: new Date(),
          lastMessagePreview: `[Announcement] ${cleanBody.substring(0, 120)}`,
          lastSenderRole: 'superadmin',
          messageCount: 1,
          createdBy: user._id,
        })
      } else {
        conv.lastMessageAt = new Date()
        conv.lastMessagePreview = `[Announcement] ${cleanBody.substring(0, 120)}`
        conv.lastSenderRole = 'superadmin'
        conv.messageCount += 1
        await conv.save()
      }

      const msg = await Message.create({
        conversation: conv._id,
        municipality: muni._id,
        sender: user._id,
        senderRole: 'superadmin',
        body: `📢 [Broadcast Announcement: ${cleanSubject}]\n\n${cleanBody}`,
        isBroadcast: true,
        broadcastId: broadcastDoc._id,
      })

      // Notify recipients in that city
      const recipients = await recipientsFor(conv, user)
      const now = new Date()
      for (const rId of recipients) {
        await ConversationRead.findOneAndUpdate(
          { conversation: conv._id, user: rId },
          {
            $inc: { unreadCount: 1 },
            $setOnInsert: { firstUnreadAt: now },
          },
          { upsert: true }
        )
      }

      emitNewMessage(conv, msg, 1)
    }

    // Audit log
    await AuditLog.create({
      actor: user._id,
      actorModel: 'User',
      action: 'broadcast.cities',
      targetModel: 'Broadcast',
      targetId: broadcastDoc._id,
      meta: {
        subject: cleanSubject,
        citiesCount: targetMunis.length,
      },
      ip: getIP(req),
    }).catch(() => {})

    res.status(201).json({
      message: `Broadcast delivered to ${targetMunis.length} cities`,
      recipientCities: targetMunis.length,
      broadcastId: broadcastDoc._id,
    })
  } catch (error) {
    console.error('broadcastToCities error:', error)
    res.status(500).json({ message: 'Failed to dispatch broadcast' })
  }
}

/**
 * POST /api/messages/broadcast/staff
 * City Admin broadcast to active staff members
 */
export const broadcastToStaff = async (req, res) => {
  try {
    const user = req.user
    if (user.role !== 'admin' || !user.municipality) {
      return res.status(404).json({ message: 'Endpoint not found' })
    }

    const { subject, body, departmentId } = req.body
    const cleanSubject = sanitizeText(subject, { maxLength: 120 })
    const cleanBody = sanitizeText(body)

    if (!cleanSubject || cleanSubject.length < 3) {
      return res.status(400).json({ message: 'Subject must be at least 3 characters' })
    }
    if (!cleanBody || cleanBody.length < 1) {
      return res.status(400).json({ message: 'Body cannot be empty' })
    }

    // Query active, approved staff in this municipality only
    const staffFilter = {
      role: 'staff',
      municipality: user.municipality,
      applicationStatus: 'approved',
      isActive: true,
    }

    if (departmentId && mongoose.Types.ObjectId.isValid(departmentId)) {
      staffFilter.department = departmentId
    }

    const staffList = await User.find(staffFilter).select('_id name').lean()

    const broadcastDoc = await Broadcast.create({
      kind: 'admin_to_staff',
      sender: user._id,
      municipalities: [user.municipality],
      departmentId: departmentId || null,
      subject: cleanSubject,
      body: cleanBody,
      recipientCount: staffList.length,
    })

    // Deliver into each staff member's direct admin_staff thread
    for (const staffMember of staffList) {
      let conv = await Conversation.findOne({
        type: 'admin_staff',
        municipality: user.municipality,
        staff: staffMember._id,
      })

      if (!conv) {
        conv = await Conversation.create({
          type: 'admin_staff',
          municipality: user.municipality,
          staff: staffMember._id,
          subject: `Staff Direct: ${staffMember.name}`,
          status: 'open',
          lastMessageAt: new Date(),
          lastMessagePreview: `[Announcement] ${cleanBody.substring(0, 120)}`,
          lastSenderRole: 'admin',
          messageCount: 1,
          createdBy: user._id,
        })
      } else {
        conv.lastMessageAt = new Date()
        conv.lastMessagePreview = `[Announcement] ${cleanBody.substring(0, 120)}`
        conv.lastSenderRole = 'admin'
        conv.messageCount += 1
        await conv.save()
      }

      const msg = await Message.create({
        conversation: conv._id,
        municipality: user.municipality,
        sender: user._id,
        senderRole: 'admin',
        body: `📢 [Staff Announcement: ${cleanSubject}]\n\n${cleanBody}`,
        isBroadcast: true,
        broadcastId: broadcastDoc._id,
      })

      // Increment staff member's unread counter
      const now = new Date()
      await ConversationRead.findOneAndUpdate(
        { conversation: conv._id, user: staffMember._id },
        {
          $inc: { unreadCount: 1 },
          $setOnInsert: { firstUnreadAt: now },
        },
        { upsert: true }
      )

      emitNewMessage(conv, msg, 1)
    }

    // Audit log
    await AuditLog.create({
      actor: user._id,
      actorModel: 'User',
      action: 'broadcast.staff',
      targetModel: 'Broadcast',
      targetId: broadcastDoc._id,
      meta: {
        subject: cleanSubject,
        staffCount: staffList.length,
        departmentId: departmentId || 'all',
      },
      ip: getIP(req),
    }).catch(() => {})

    res.status(201).json({
      message: `Announcement delivered to ${staffList.length} staff members`,
      recipientStaff: staffList.length,
      broadcastId: broadcastDoc._id,
    })
  } catch (error) {
    console.error('broadcastToStaff error:', error)
    res.status(500).json({ message: 'Failed to dispatch staff announcement' })
  }
}

/**
 * PATCH /api/messages/citizens/:id/block
 * City admin blocks or lifts messaging for a citizen of their city
 */
export const blockCitizenMessaging = async (req, res) => {
  try {
    const user = req.user
    if (user.role !== 'admin' || !user.municipality) {
      return res.status(404).json({ message: 'Action not permitted' })
    }

    const { id } = req.params
    const { days, reason } = req.body

    if (!reason || typeof reason !== 'string' || reason.trim().length < 5) {
      return res.status(400).json({ message: 'A justification reason of at least 5 characters is required' })
    }

    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(404).json({ message: 'Citizen not found' })
    }

    // Strictly ensure target is a citizen of THIS city
    const targetCitizen = await User.findOne({
      _id: id,
      role: 'citizen',
      municipality: user.municipality,
    })

    if (!targetCitizen) {
      return res.status(404).json({ message: 'Citizen not found' })
    }

    let blockedUntil = null
    let actionType = 'citizen.messaging.lift'

    if (days === 'lift') {
      targetCitizen.messagingBlockedUntil = null
    } else {
      const numDays = parseInt(days, 10)
      if (isNaN(numDays) || numDays < 1 || numDays > 90) {
        return res.status(400).json({ message: 'Restriction days must be between 1 and 90, or "lift"' })
      }
      blockedUntil = new Date(Date.now() + numDays * 24 * 60 * 60 * 1000)
      targetCitizen.messagingBlockedUntil = blockedUntil
      actionType = 'citizen.messaging.block'
    }

    await targetCitizen.save()

    // Audit log
    await AuditLog.create({
      actor: user._id,
      actorModel: 'User',
      action: actionType,
      targetModel: 'User',
      targetId: targetCitizen._id,
      meta: {
        reason: reason.trim(),
        days,
        blockedUntil,
      },
      ip: getIP(req),
    }).catch(() => {})

    res.json({
      message: days === 'lift'
        ? `Messaging restriction lifted for ${targetCitizen.name}`
        : `Messaging privileges suspended for ${targetCitizen.name} until ${blockedUntil.toISOString()}`,
      messagingBlockedUntil: targetCitizen.messagingBlockedUntil,
    })
  } catch (error) {
    console.error('blockCitizenMessaging error:', error)
    res.status(500).json({ message: 'Failed to update citizen messaging restriction' })
  }
}
