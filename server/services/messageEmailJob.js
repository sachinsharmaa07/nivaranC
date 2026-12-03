import cron from 'node-cron'
import ConversationRead from '../models/ConversationRead.js'
import Conversation from '../models/Conversation.js'
import User from '../models/User.js'
import { sendEmail } from '../utils/sendEmail.js'

/**
 * server/services/messageEmailJob.js
 *
 * Runs every 5 minutes (configurable).
 * Finds ConversationRead rows where:
 *   - unreadCount > 0
 *   - firstUnreadAt < now - MESSAGE_EMAIL_DELAY_MIN (default 10 min)
 *   - lastEmailedAt is null OR lastEmailedAt < firstUnreadAt AND lastEmailedAt < now - MESSAGE_EMAIL_COOLDOWN_MIN (default 60 min)
 *
 * PRIVACY RULE:
 * The email contains NO message body, NO personal chat snippet, and NO citizen personal identifiers.
 * Only: "You have N unread message(s) from <role label> on Nivaran" and a secure link to the portal.
 */

export const processUnreadMessageEmails = async ({ overrideNow = null, transportOverride = null } = {}) => {
  const isEnabled = process.env.MESSAGE_EMAIL_ENABLED !== 'false'
  if (!isEnabled) {
    return { skipped: true, reason: 'disabled' }
  }

  // Check if mailer is configured
  const mailConfigured = Boolean(process.env.EMAIL_USER && process.env.EMAIL_PASS) || Boolean(transportOverride)
  if (!mailConfigured) {
    // If mailer is not configured, skip silently and log counted line
    console.log('[MessageEmailJob] Mail transport not configured. Skipping unread message emails.')
    return { skipped: true, reason: 'unconfigured' }
  }

  try {
    const now = overrideNow ? new Date(overrideNow) : new Date()
    const delayMin = parseInt(process.env.MESSAGE_EMAIL_DELAY_MIN, 10) || 10
    const cooldownMin = parseInt(process.env.MESSAGE_EMAIL_COOLDOWN_MIN, 10) || 60

    const delayThreshold = new Date(now.getTime() - delayMin * 60 * 1000)
    const cooldownThreshold = new Date(now.getTime() - cooldownMin * 60 * 1000)

    // Find candidate unread rows
    const candidateReads = await ConversationRead.find({
      unreadCount: { $gt: 0 },
      firstUnreadAt: { $ne: null, $lte: delayThreshold },
      $or: [
        { lastEmailedAt: null },
        {
          $and: [
            { lastEmailedAt: { $lt: delayThreshold } },
            { lastEmailedAt: { $lte: cooldownThreshold } },
          ],
        },
      ],
    })
      .populate('user', 'email name role messageEmailNotifications isActive')
      .populate({
        path: 'conversation',
        select: 'type municipality lastSenderRole',
        populate: { path: 'municipality', select: 'name' },
      })
      .limit(100) // Batch processing
      .lean()

    if (candidateReads.length === 0) {
      return { processed: 0 }
    }

    let sentCount = 0

    for (const readRow of candidateReads) {
      const targetUser = readRow.user
      const conv = readRow.conversation

      if (!targetUser || !conv || targetUser.isActive === false) continue
      // Check opt-out
      if (targetUser.messageEmailNotifications === false) continue

      // Resolve friendly sender role label (NO message text)
      let senderRoleLabel = 'Civic Liaison'
      if (conv.lastSenderRole === 'admin') {
        senderRoleLabel = `${conv.municipality?.name || 'City'} Municipal Office`
      } else if (conv.lastSenderRole === 'staff') {
        senderRoleLabel = 'Municipal Field Staff'
      } else if (conv.lastSenderRole === 'citizen') {
        senderRoleLabel = 'Citizen Inquirer'
      } else if (conv.lastSenderRole === 'superadmin') {
        senderRoleLabel = 'Apex Administration'
      }

      // Resolve portal link
      const clientUrl = (process.env.CLIENT_URL || 'http://localhost:5173').split(',')[0].trim()
      let portalPath = '/messages'
      if (targetUser.role === 'admin') portalPath = '/admin/messages'
      else if (targetUser.role === 'staff') portalPath = '/staff/messages'
      else if (targetUser.role === 'superadmin') portalPath = '/superadmin/messages'

      const portalLink = `${clientUrl}${portalPath}`
      const subject = `Nivaran: You have unread messages from ${senderRoleLabel}`

      const html = `
        <div style="font-family: 'Segoe UI', Arial, sans-serif; max-width: 580px; margin: 0 auto; padding: 24px; color: #1e293b; background-color: #ffffff; border: 1px solid #e2e8f0; border-radius: 14px;">
          <div style="border-bottom: 2px solid #E65100; padding-bottom: 12px; margin-bottom: 18px;">
            <h2 style="color: #0f172a; margin: 0; font-size: 20px;">Nivaran Civic Operations</h2>
            <p style="margin: 4px 0 0 0; color: #64748b; font-size: 11px; text-transform: uppercase; letter-spacing: 0.8px;">
              Secure Internal Messaging
            </p>
          </div>
          <p style="font-size: 14px; margin-bottom: 12px;">Hello,</p>
          <p style="font-size: 14px; line-height: 1.5; color: #334155;">
            You have <strong>${readRow.unreadCount} unread message(s)</strong> awaiting your response from <strong>${senderRoleLabel}</strong> on Nivaran.
          </p>
          <p style="font-size: 13px; color: #64748b; line-height: 1.5;">
            To preserve confidentiality and citizen privacy, message details are not displayed in email notifications.
          </p>
          <div style="text-align: center; margin: 24px 0;">
            <a href="${portalLink}" style="background-color: #E65100; color: #ffffff; text-decoration: none; padding: 12px 24px; border-radius: 8px; font-weight: bold; font-size: 13px; display: inline-block;">
              Open Messages in Portal
            </a>
          </div>
          <div style="margin-top: 28px; padding-top: 14px; border-top: 1px solid #f1f5f9; font-size: 11px; color: #94a3b8; text-align: center;">
            <p style="margin: 0;">You received this email because notification preferences are enabled for your account.</p>
          </div>
        </div>
      `

      try {
        if (transportOverride) {
          await transportOverride.sendMail({
            from: process.env.EMAIL_USER || 'no-reply@nivaran.gov',
            to: targetUser.email,
            subject,
            html,
          })
        } else {
          await sendEmail(targetUser.email, subject, html)
        }

        sentCount += 1

        // Update lastEmailedAt on the row
        await ConversationRead.findByIdAndUpdate(readRow._id, {
          lastEmailedAt: now,
        })
      } catch (sendErr) {
        console.error(`[MessageEmailJob] Failed to send to ${targetUser.email}:`, sendErr.message)
      }
    }

    console.log(`[MessageEmailJob] Successfully dispatched ${sentCount} unread notification email(s).`)
    return { processed: sentCount }
  } catch (error) {
    console.error('[MessageEmailJob Error]:', error.message)
    return { error: error.message }
  }
}

/**
 * Initializes the recurring node-cron scheduler (runs once daily at 9:00 AM)
 */
export const initMessageEmailCron = () => {
  cron.schedule('0 9 * * *', async () => {
    await processUnreadMessageEmails()
  })
  console.log('✅ Unread Message Email Cron scheduled (daily at 9:00 AM)')
}
