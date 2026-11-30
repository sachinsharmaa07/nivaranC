import cron from 'node-cron'
import Report from '../models/Report.js'
import Category from '../models/Category.js'

/**
 * SLA Escalation Cron Job
 * Runs every hour (or configurable interval).
 * Checks reports where:
 *   - status !== 'resolved'
 *   - slaDeadline < new Date()
 *   - isEscalated === false
 *
 * For each match:
 *   - sets isEscalated: true
 *   - sets escalatedAt: new Date()
 *   - boosts priorityScore by +50 flat points to ensure breach reports
 *     visibly rise to the top of staff & admin queues immediately.
 *   - logs the escalation
 */
export const checkSlaEscalations = async () => {
  try {
    const now = new Date()
    const breachedReports = await Report.find({
      status: { $ne: 'resolved' },
      slaDeadline: { $ne: null, $lt: now },
      isEscalated: false,
      // Phase 8a: flagged and rejected reports have no SLA escalation
      'moderation.state': { $nin: ['flagged', 'rejected'] },
    }).populate('category')

    if (breachedReports.length === 0) {
      return
    }

    console.log(`[SLA Escalation] Found ${breachedReports.length} reports breaching SLA deadline.`)

    for (const report of breachedReports) {
      report.isEscalated = true
      report.escalatedAt = now
      report.priorityScore = (report.priorityScore || 0) + 50
      await report.save()

      console.log(`[SLA Escalation] Escalated ticket ${report.ticketId} (Category: ${report.category?.name || 'N/A'}, New Priority: ${report.priorityScore})`)

      // Real-time notification to municipal administrators of the ticket's municipality
      const { notifyAdmins } = await import('../utils/notify.js')
      if (report.municipality) {
        await notifyAdmins(report.municipality, 'ticket_escalated', {
          id: report._id,
          ticketId: report.ticketId,
          category: report.category?.name || 'Civic Issue',
          priorityScore: report.priorityScore,
          slaDeadline: report.slaDeadline,
          escalatedAt: report.escalatedAt,
          message: `🚨 Ticket ${report.ticketId} has breached its SLA and auto-escalated (+50 Priority)`,
        })
      }

      // Admin email notification fallback scoped to this municipality (production or explicit dev opt-in)
      if (process.env.NODE_ENV === 'production' || process.env.ENABLE_DEV_SLA_EMAILS === 'true') {
        const User = (await import('../models/User.js')).default
        const admins = await User.find({
          role: 'admin',
          municipality: report.municipality,
        }).select('email')

        const { sendEscalationEmail } = await import('../utils/sendEmail.js')
        for (const admin of admins) {
          if (admin.email) {
            sendEscalationEmail(admin.email, {
              ticketId: report.ticketId,
              category: report.category?.name || 'Civic Issue',
              priorityScore: report.priorityScore,
            }).catch(() => {})
          }
        }
      }
    }
  } catch (error) {
    console.error('[SLA Escalation] Error checking SLA escalations:', error)
  }
}

export const initSlaCron = () => {
  if (process.env.DISABLE_SLA_CRON === 'true') {
    return
  }
  console.log('[SLA Escalation] Initializing hourly SLA escalation cron job...')
  
  setTimeout(() => {
    checkSlaEscalations()
  }, 5000)

  cron.schedule('0 * * * *', () => {
    console.log('[SLA Escalation] Running scheduled hourly SLA escalation check...')
    checkSlaEscalations()
  })
}
