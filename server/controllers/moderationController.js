import Report from '../models/Report.js'
import User from '../models/User.js'
import Category from '../models/Category.js'
import CategoryConfig from '../models/CategoryConfig.js'
import AuditLog from '../models/AuditLog.js'
import { scopeFilter, findInScope } from '../utils/scope.js'
import { validateText } from '../utils/sanitizeText.js'
import { resolveDepartment } from '../services/resolveDepartment.js'
import { calculatePriorityScore, calculateDaysOpen } from '../algorithms/priorityScoring.js'
import { parsePagination, buildPagination } from '../utils/pagination.js'
import { envInt } from '../middleware/rateLimits.js'
import { presentReportForRole } from '../utils/presentReport.js'
import { sendControllerError } from '../utils/redact.js'

/**
 * GET /api/admin/moderation/reports?state=flagged
 * City admin only, tenant-scoped. Returns paginated reports with flags and reporter strike count.
 */
export const listModerationReports = async (req, res) => {
  try {
    const filter = scopeFilter(req)
    const stateParam = typeof req.query.state === 'string' ? req.query.state.trim() : 'flagged'

    const query = { ...filter }
    if (stateParam === 'flagged' || stateParam === 'rejected') {
      query['moderation.state'] = stateParam
    } else if (stateParam === 'ok') {
      query['moderation.state'] = { $nin: ['flagged', 'rejected'] }
    } else if (stateParam !== 'all') {
      return res.status(400).json({ message: 'Invalid state filter. Must be flagged, rejected, ok, or all' })
    }

    const { page, limit, skip } = parsePagination(req, { defaultLimit: 20, maxLimit: 100 })

    const [reports, total, flaggedCount, rejectedCount] = await Promise.all([
      Report.find(query)
        .populate('category', 'name severityWeight slaHours')
        .populate('department', 'name key')
        .populate('citizen', 'name email moderationStrikes reportingRestrictedUntil')
        .populate('moderation.reviewedBy', 'name email')
        .sort({ createdAt: -1, _id: -1 })
        .skip(skip)
        .limit(limit)
        .lean(),
      Report.countDocuments(query),
      Report.countDocuments({ ...filter, 'moderation.state': 'flagged' }),
      Report.countDocuments({ ...filter, 'moderation.state': 'rejected' }),
    ])

    const enriched = reports.map((r) => {
      const presented = presentReportForRole(r, { role: 'admin', userId: req.user.userId })
      return {
        ...presented,
        reporterStrikes: r.citizen?.moderationStrikes || 0,
        reporterRestrictedUntil: r.citizen?.reportingRestrictedUntil || null,
      }
    })

    res.status(200).json({
      reports: enriched,
      counts: { flagged: flaggedCount, rejected: rejectedCount },
      pagination: buildPagination({ page, limit, total }),
    })
  } catch (error) {
    return sendControllerError(res, error, 'Server error listing moderation reports', 'listModerationReports error:')
  }
}

/**
 * PATCH /api/admin/moderation/reports/:id
 * Body: { action: 'clear' | 'reject' | 'hide_photo' | 'show_photo' | 'approve_showcase' | 'revoke_showcase', reason }
 * City admin only, tenant-scoped, audit-logged.
 */
export const moderateReport = async (req, res) => {
  try {
    const { id } = req.params
    const { action, reason } = req.body
    const adminUser = req.user

    const ALLOWED_ACTIONS = ['clear', 'reject', 'hide_photo', 'show_photo', 'approve_showcase', 'revoke_showcase']
    if (!action || typeof action !== 'string' || !ALLOWED_ACTIONS.includes(action)) {
      return res.status(400).json({
        message: `Invalid action. Must be one of: ${ALLOWED_ACTIONS.join(', ')}`,
      })
    }

    const { value: cleanReason, error: reasonErr } = validateText(reason, 'notes', {
      required: true,
      minLength: 5,
      label: 'Reason',
    })
    if (reasonErr) {
      return res.status(400).json({ message: reasonErr })
    }

    const report = await findInScope(Report, req, id, 'category')

    if (!report.moderation) {
      report.moderation = { state: 'ok', flags: [], photoHidden: false, strikeApplied: false }
    }

    const previousState = report.moderation.state || 'ok'
    const now = new Date()
    let strikeDelta = 0
    let reporterRestrictedUntil = null

    if (action === 'clear') {
      // Remove strike if this report previously applied one
      if (report.moderation.strikeApplied) {
        report.moderation.strikeApplied = false
        strikeDelta = -1
        const reporter = await User.findById(report.citizen)
        if (reporter) {
          reporter.moderationStrikes = Math.max(0, (reporter.moderationStrikes || 0) - 1)

          // If auto-restricted and remaining rejected reports in last 30d dropped below threshold, lift
          if (reporter.reportingRestrictedUntil && reporter.reportingRestrictedUntil > now) {
            const threshold = envInt('STRIKES_FOR_RESTRICTION', 3)
            const thirtyDaysAgo = new Date(now.getTime() - 30 * 24 * 60 * 60 * 1000)
            const otherRejected = await Report.countDocuments({
              _id: { $ne: report._id },
              citizen: reporter._id,
              'moderation.state': 'rejected',
              'moderation.reviewedAt': { $gte: thirtyDaysAgo },
            })
            if (otherRejected < threshold && reporter.restrictionReason?.startsWith('Auto-restricted')) {
              reporter.reportingRestrictedUntil = null
              reporter.isRestricted = false
              reporter.restrictedUntil = null
              reporter.restrictionReason = null
            }
          }
          await reporter.save()
        }
      }

      report.moderation.state = 'ok'
      report.moderation.reviewedBy = adminUser.userId
      report.moderation.reviewedAt = now
      report.moderation.reason = cleanReason

      // If report was flagged at creation (never routed or SLA'd yet), route and start SLA now
      const needsRouting = !report.department && (!report.routingHistory || report.routingHistory.length === 0)
      if (needsRouting) {
        const categoryId = report.category?._id || report.category
        const resolution = await resolveDepartment({
          municipalityId: report.municipality,
          categoryId,
        })

        let targetDept = resolution.department || null
        let routedBy = resolution.routedBy || 'none'
        let departmentUnresolved = resolution.disabled ? false : Boolean(resolution.unresolved)

        report.department = targetDept ? targetDept._id : null
        report.routedBy = routedBy
        report.departmentUnresolved = departmentUnresolved

        if (targetDept) {
          report.routingHistory.push({
            at: now,
            action: 'auto',
            fromDepartment: null,
            toDepartment: targetDept._id,
            byUser: null,
            reason: `Auto-routed via ${routedBy} after moderation clear`,
          })

          // Auto-assign municipal staff with lowest open workload
          if (!targetDept.isExternal) {
            const deptStaff = await User.find({
              role: 'staff',
              department: targetDept._id,
              municipality: report.municipality,
              isVerified: true,
              applicationStatus: 'approved',
            })
            if (deptStaff.length > 0) {
              const workloads = await Promise.all(
                deptStaff.map(async (s) => ({
                  staff: s,
                  count: await Report.countDocuments({
                    municipality: report.municipality,
                    assignedTo: s._id,
                    status: { $ne: 'resolved' },
                  }),
                }))
              )
              workloads.sort((a, b) => a.count - b.count)
              report.assignedTo = workloads[0].staff._id
            }
          }
        }
      }

      if (!report.slaDeadline && report.status !== 'resolved') {
        const categoryId = report.category?._id || report.category
        const catDoc = report.category?.slaHours ? report.category : await Category.findById(categoryId)
        const catConfig = await CategoryConfig.findOne({
          municipality: report.municipality,
          category: categoryId,
        })
        const effectiveSeverity = (catConfig && typeof catConfig.severityOverride === 'number')
          ? catConfig.severityOverride
          : (catDoc?.severityWeight || 1)
        const effectiveSlaHours = (catConfig && typeof catConfig.slaHoursOverride === 'number')
          ? catConfig.slaHoursOverride
          : (catDoc?.slaHours || 48)

        report.slaDeadline = new Date(now.getTime() + effectiveSlaHours * 60 * 60 * 1000)
        const daysOpen = calculateDaysOpen(report.createdAt)
        report.priorityScore = calculatePriorityScore({
          reportCount: report.reportCount,
          severityWeight: effectiveSeverity,
          daysOpen,
          upvotes: report.upvotes?.length || 0,
        })
      }

      await report.save()
    } else if (action === 'reject') {
      report.moderation.state = 'rejected'
      report.moderation.reviewedBy = adminUser.userId
      report.moderation.reviewedAt = now
      report.moderation.reason = cleanReason
      report.assignedTo = null
      report.slaDeadline = null

      const shouldApplyStrike = !report.moderation.strikeApplied
      if (shouldApplyStrike) {
        report.moderation.strikeApplied = true
        strikeDelta = 1
      }
      await report.save()

      if (shouldApplyStrike) {
        const reporter = await User.findById(report.citizen)
        if (reporter) {
          reporter.moderationStrikes = (reporter.moderationStrikes || 0) + 1

          const strikesThreshold = envInt('STRIKES_FOR_RESTRICTION', 3)
          const restrictionDays = envInt('RESTRICTION_DAYS', 7)
          const thirtyDaysAgo = new Date(now.getTime() - 30 * 24 * 60 * 60 * 1000)

          const recentRejected = await Report.countDocuments({
            citizen: reporter._id,
            'moderation.state': 'rejected',
            'moderation.reviewedAt': { $gte: thirtyDaysAgo },
          })

          if (reporter.role === 'citizen' && recentRejected >= strikesThreshold) {
            const until = new Date(now.getTime() + restrictionDays * 24 * 60 * 60 * 1000)
            reporter.reportingRestrictedUntil = until
            reporter.isRestricted = true
            reporter.restrictedUntil = until
            reporter.restrictionReason = `Auto-restricted after ${recentRejected} rejected reports in 30 days`
            reporterRestrictedUntil = until
          }
          await reporter.save()
        }
      }
    } else if (action === 'hide_photo') {
      report.moderation.photoHidden = true
      report.moderation.showcaseApproved = false
      report.moderation.reviewedBy = adminUser.userId
      report.moderation.reviewedAt = now
      report.moderation.reason = cleanReason
      await report.save()
    } else if (action === 'show_photo') {
      report.moderation.photoHidden = false
      report.moderation.reviewedBy = adminUser.userId
      report.moderation.reviewedAt = now
      report.moderation.reason = cleanReason
      await report.save()
    } else if (action === 'approve_showcase') {
      if (report.status !== 'resolved') {
        return res.status(400).json({ message: 'Only resolved reports can be approved for the public showcase' })
      }
      if (report.moderation.photoHidden) {
        return res.status(400).json({ message: 'Unhide the photo before approving for the public showcase' })
      }
      report.moderation.showcaseApproved = true
      report.moderation.reviewedBy = adminUser.userId
      report.moderation.reviewedAt = now
      report.moderation.reason = cleanReason
      await report.save()
    } else if (action === 'revoke_showcase') {
      report.moderation.showcaseApproved = false
      report.moderation.reviewedBy = adminUser.userId
      report.moderation.reviewedAt = now
      report.moderation.reason = cleanReason
      await report.save()
    }

    await AuditLog.create({
      actor: adminUser.userId,
      actorEmail: adminUser.email,
      action: `moderation.${action}`,
      targetMunicipality: adminUser.municipality,
      targetUser: report.citizen,
      meta: {
        reportId: report._id,
        ticketId: report.ticketId,
        previousState,
        newState: report.moderation.state,
        photoHidden: report.moderation.photoHidden,
        strikeDelta,
        reporterRestrictedUntil,
        reason: cleanReason,
      },
      ip: req.ip,
    })

    const populated = await Report.findById(report._id)
      .populate('category', 'name severityWeight slaHours')
      .populate('department', 'name key agencyType isExternal')
      .populate('citizen', 'name email moderationStrikes reportingRestrictedUntil')
      .populate('assignedTo', 'name email')
      .populate('moderation.reviewedBy', 'name email')

    res.status(200).json({
      message: `Moderation action '${action}' applied successfully`,
      report: presentReportForRole(populated, { role: 'admin', userId: adminUser.userId }),
    })
  } catch (error) {
    return sendControllerError(res, error, 'Server error moderating report', 'moderateReport error:')
  }
}

/**
 * PATCH /api/admin/moderation/users/:id/restriction
 * Body: { action: 'restrict' | 'lift', days: 1..90, reason }
 * City admin only, tenant-scoped, citizens only (never staff/admin/superadmin), audit-logged.
 */
export const restrictUser = async (req, res) => {
  try {
    const { id } = req.params
    const { action, days, reason } = req.body
    const adminUser = req.user
    const filter = scopeFilter(req)

    if (!action || typeof action !== 'string' || !['restrict', 'lift'].includes(action)) {
      return res.status(400).json({ message: "Invalid action. Must be 'restrict' or 'lift'" })
    }

    const { value: cleanReason, error: reasonErr } = validateText(reason, 'notes', {
      required: true,
      minLength: 5,
      label: 'Reason',
    })
    if (reasonErr) {
      return res.status(400).json({ message: reasonErr })
    }

    const targetUser = await User.findById(id)
    if (!targetUser) {
      return res.status(404).json({ message: 'User not found' })
    }

    // Refuse restricting staff, admins, or Super Admin
    if (targetUser.role !== 'citizen') {
      return res.status(403).json({
        message: 'Staff, admin, and Super Admin accounts cannot be restricted via moderation',
      })
    }

    // Tenant isolation: citizen must belong to this admin's municipality
    if (!targetUser.municipality || targetUser.municipality.toString() !== filter.municipality.toString()) {
      return res.status(404).json({ message: 'User not found' })
    }

    if (action === 'restrict') {
      const daysNum = Number(days)
      if (!Number.isInteger(daysNum) || daysNum < 1 || daysNum > 90) {
        return res.status(400).json({ message: 'days must be an integer between 1 and 90' })
      }
      const until = new Date(Date.now() + daysNum * 24 * 60 * 60 * 1000)
      targetUser.reportingRestrictedUntil = until
      targetUser.isRestricted = true
      targetUser.restrictedUntil = until
      targetUser.restrictionReason = cleanReason
      await targetUser.save()

      await AuditLog.create({
        actor: adminUser.userId,
        actorEmail: adminUser.email,
        action: 'moderation.restrict_user',
        targetMunicipality: filter.municipality,
        targetUser: targetUser._id,
        meta: {
          days: daysNum,
          until,
          reason: cleanReason,
        },
        ip: req.ip,
      })

      return res.status(200).json({
        message: `Citizen restricted from reporting for ${daysNum} day(s)`,
        user: {
          _id: targetUser._id,
          name: targetUser.name,
          moderationStrikes: targetUser.moderationStrikes || 0,
          reportingRestrictedUntil: targetUser.reportingRestrictedUntil,
          restrictionReason: targetUser.restrictionReason,
        },
      })
    }

    // action === 'lift'
    targetUser.reportingRestrictedUntil = null
    targetUser.isRestricted = false
    targetUser.restrictedUntil = null
    targetUser.restrictionReason = null
    await targetUser.save()

    await AuditLog.create({
      actor: adminUser.userId,
      actorEmail: adminUser.email,
      action: 'moderation.lift_restriction',
      targetMunicipality: filter.municipality,
      targetUser: targetUser._id,
      meta: {
        reason: cleanReason,
      },
      ip: req.ip,
    })

    return res.status(200).json({
      message: 'Citizen reporting restriction lifted',
      user: {
        _id: targetUser._id,
        name: targetUser.name,
        moderationStrikes: targetUser.moderationStrikes || 0,
        reportingRestrictedUntil: null,
        restrictionReason: null,
      },
    })
  } catch (error) {
    return sendControllerError(res, error, 'Server error updating user restriction', 'restrictUser error:')
  }
}
