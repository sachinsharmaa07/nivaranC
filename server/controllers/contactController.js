import ContactMessage from '../models/ContactMessage.js'
import User from '../models/User.js'
import AuditLog from '../models/AuditLog.js'
import { sendContactReplyEmail } from '../utils/sendEmail.js'

const getIP = (req) =>
  req.headers['x-forwarded-for']?.split(',')[0]?.trim() ||
  req.socket?.remoteAddress ||
  req.ip ||
  'unknown'

/**
 * POST /api/contact
 * Public endpoint to submit a contact inquiry / query.
 * Supports optionalAuth so logged-in citizens are linked.
 */
export const submitContactMessage = async (req, res) => {
  try {
    const { name, email, phone, subject, category, message, municipality } = req.body

    if (!name || typeof name !== 'string' || !name.trim()) {
      return res.status(400).json({ message: 'Name is required' })
    }
    if (!email || typeof email !== 'string' || !email.trim()) {
      return res.status(400).json({ message: 'Email address is required' })
    }

    const emailStr = email.trim().toLowerCase()
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/
    if (!emailRegex.test(emailStr)) {
      return res.status(400).json({ message: 'Please provide a valid email address' })
    }

    if (!subject || typeof subject !== 'string' || !subject.trim()) {
      return res.status(400).json({ message: 'Subject line is required' })
    }
    if (!message || typeof message !== 'string' || !message.trim()) {
      return res.status(400).json({ message: 'Message content is required' })
    }

    if (message.trim().length < 10) {
      return res.status(400).json({ message: 'Message must be at least 10 characters long' })
    }

    const validCategories = [
      'general',
      'grievance_help',
      'ulb_partnership',
      'rti_inquiry',
      'technical_issue',
      'press_media',
    ]
    const chosenCategory = validCategories.includes(category) ? category : 'general'

    const contactDoc = await ContactMessage.create({
      name: name.trim(),
      email: emailStr,
      phone: (phone || '').trim(),
      subject: subject.trim(),
      category: chosenCategory,
      message: message.trim(),
      user: req.user?._id || req.user?.userId || null,
      municipality: municipality || null,
      ipAddress: getIP(req),
    })

    res.status(201).json({
      success: true,
      message: 'Your inquiry has been transmitted to the Nivaran Super Administration. Our team will review and respond promptly.',
      ticketNumber: contactDoc._id,
    })
  } catch (error) {
    console.error('submitContactMessage error:', error)
    res.status(500).json({ message: 'Failed to transmit contact inquiry. Please try again.' })
  }
}

/**
 * GET /api/superadmin/contacts
 * List all contact inquiries for SuperAdmin with filters, search, and pagination.
 */
export const listContactMessages = async (req, res) => {
  try {
    const page = Math.max(1, parseInt(req.query.page, 10) || 1)
    const limit = Math.min(100, Math.max(1, parseInt(req.query.limit, 10) || 15))
    const skip = (page - 1) * limit

    const filter = {}

    if (req.query.status && req.query.status !== 'all') {
      filter.status = req.query.status
    }
    if (req.query.category && req.query.category !== 'all') {
      filter.category = req.query.category
    }

    if (req.query.search && req.query.search.trim()) {
      const regex = new RegExp(req.query.search.trim(), 'i')
      filter.$or = [
        { name: regex },
        { email: regex },
        { subject: regex },
        { message: regex },
      ]
    }

    const [messages, total, counts] = await Promise.all([
      ContactMessage.find(filter)
        .populate('user', 'name email role')
        .populate('municipality', 'name state')
        .populate('replies.repliedBy', 'name role')
        .sort({ createdAt: -1 })
        .skip(skip)
        .limit(limit)
        .lean(),
      ContactMessage.countDocuments(filter),
      ContactMessage.aggregate([
        {
          $group: {
            _id: '$status',
            count: { $sum: 1 },
          },
        },
      ]),
    ])

    const stats = {
      total: 0,
      unread: 0,
      read: 0,
      replied: 0,
      archived: 0,
    }

    counts.forEach((c) => {
      if (stats[c._id] !== undefined) {
        stats[c._id] = c.count
      }
      stats.total += c.count
    })

    res.json({
      success: true,
      data: messages,
      messages,
      pagination: {
        page,
        limit,
        total,
        totalPages: Math.ceil(total / limit) || 1,
      },
      stats,
    })
  } catch (error) {
    console.error('listContactMessages error:', error)
    res.status(500).json({ message: 'Server error retrieving contact inquiries' })
  }
}

/**
 * PATCH /api/superadmin/contacts/:id/status
 * Mark message status (read, unread, archived) or save internal admin notes
 */
export const updateContactStatus = async (req, res) => {
  try {
    const { id } = req.params
    const { status, adminNotes } = req.body

    const messageDoc = await ContactMessage.findById(id)
    if (!messageDoc) {
      return res.status(404).json({ message: 'Contact inquiry not found' })
    }

    if (status && ['unread', 'read', 'replied', 'archived'].includes(status)) {
      messageDoc.status = status
    }
    if (adminNotes !== undefined) {
      messageDoc.adminNotes = adminNotes.trim()
    }

    await messageDoc.save()

    res.json({
      success: true,
      message: 'Contact inquiry updated successfully',
      data: messageDoc,
      contact: messageDoc,
    })
  } catch (error) {
    console.error('updateContactStatus error:', error)
    res.status(500).json({ message: 'Failed to update contact inquiry' })
  }
}

/**
 * POST /api/superadmin/contacts/:id/reply
 * Send official SuperAdmin reply via email to the inquirer and record the reply trail
 */
export const replyToContactMessage = async (req, res) => {
  try {
    const { id } = req.params
    const { replyMessage } = req.body

    if (!replyMessage || typeof replyMessage !== 'string' || !replyMessage.trim()) {
      return res.status(400).json({ message: 'Reply message cannot be empty' })
    }

    const messageDoc = await ContactMessage.findById(id)
    if (!messageDoc) {
      return res.status(404).json({ message: 'Contact inquiry not found' })
    }

    const adminUser = await User.findById(req.user._id || req.user.userId)
    const adminName = adminUser?.name || 'Super Administration'

    const replyEntry = {
      message: replyMessage.trim(),
      repliedBy: adminUser?._id || null,
      repliedByName: adminName,
      sentAt: new Date(),
    }

    messageDoc.replies.push(replyEntry)
    messageDoc.status = 'replied'
    await messageDoc.save()

    // Send email to the recipient
    await sendContactReplyEmail(messageDoc.email, {
      recipientName: messageDoc.name,
      subject: messageDoc.subject,
      replyMessage: replyMessage.trim(),
      repliedByName: adminName,
    })

    // Log in SuperAdmin audit trail
    await AuditLog.create({
      actor: req.user._id || req.user.userId,
      actorModel: 'User',
      action: 'contact.reply',
      targetModel: 'ContactMessage',
      targetId: messageDoc._id,
      meta: {
        recipientEmail: messageDoc.email,
        subject: messageDoc.subject,
        replyLength: replyMessage.trim().length,
      },
      ip: getIP(req),
    }).catch(() => {}) // audit error shouldn't fail request

    res.json({
      success: true,
      message: 'Official response delivered successfully via email and recorded in thread.',
      data: messageDoc,
      contact: messageDoc,
    })
  } catch (error) {
    console.error('replyToContactMessage error:', error)
    res.status(500).json({ message: 'Failed to deliver reply' })
  }
}

/**
 * DELETE /api/superadmin/contacts/:id
 * Permanently delete or archive a contact inquiry
 */
export const deleteContactMessage = async (req, res) => {
  try {
    const { id } = req.params
    const messageDoc = await ContactMessage.findByIdAndDelete(id)
    if (!messageDoc) {
      return res.status(404).json({ message: 'Contact inquiry not found' })
    }

    await AuditLog.create({
      actor: req.user._id || req.user.userId,
      actorModel: 'User',
      action: 'contact.delete',
      targetModel: 'ContactMessage',
      targetId: id,
      meta: {
        email: messageDoc.email,
        subject: messageDoc.subject,
      },
      ip: getIP(req),
    }).catch(() => {})

    res.json({ message: 'Inquiry record removed from system' })
  } catch (error) {
    console.error('deleteContactMessage error:', error)
    res.status(500).json({ message: 'Failed to delete inquiry record' })
  }
}
