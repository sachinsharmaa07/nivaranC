import Report from '../models/Report.js'
import Department from '../models/Department.js'
import Category from '../models/Category.js'
import User from '../models/User.js'
import Municipality from '../models/Municipality.js'
import CivicUpdate from '../models/CivicUpdate.js'
import { scopeFilter } from '../utils/scope.js'
import { sendControllerError } from '../utils/redact.js'

/**
 * 1. GET /api/analytics/overview (admin only)
 * Scoped to admin's municipality
 */
export const getOverviewAnalytics = async (req, res) => {
  try {
    const filter = scopeFilter(req)
    // Phase 8a: Exclude rejected from all dashboard metrics; report flagged as its own count
    const nonRejectedFilter = { ...filter, 'moderation.state': { $ne: 'rejected' } }

    const [stats] = await Report.aggregate([
      { $match: nonRejectedFilter },
      {
        $facet: {
          totals: [
            {
              $group: {
                _id: null,
                totalReports: { $sum: 1 },
                resolvedReports: {
                  $sum: { $cond: [{ $eq: ['$status', 'resolved'] }, 1, 0] },
                },
              },
            },
          ],
          flagged: [
            { $match: { 'moderation.state': 'flagged' } },
            { $count: 'count' },
          ],
          avgResolution: [
            {
              $match: {
                status: 'resolved',
                $or: [{ resolvedAt: { $ne: null } }, { updatedAt: { $ne: null } }],
              },
            },
            {
              $project: {
                resolutionTime: {
                  $divide: [
                    {
                      $subtract: [
                        { $ifNull: ['$resolvedAt', '$updatedAt'] },
                        '$createdAt',
                      ],
                    },
                    1000 * 60 * 60,
                  ],
                },
              },
            },
            {
              $match: { resolutionTime: { $gte: 0 } },
            },
            {
              $group: {
                _id: null,
                avgHours: { $avg: '$resolutionTime' },
              },
            },
          ],
        },
      },
    ])

    const totalReports = stats?.totals?.[0]?.totalReports || 0
    const resolvedReportsCount = stats?.totals?.[0]?.resolvedReports || 0
    const openReportsCount = totalReports - resolvedReportsCount
    const flaggedReports = stats?.flagged?.[0]?.count || 0
    const avgResolutionHours = stats?.avgResolution?.[0]?.avgHours
      ? Number(stats.avgResolution[0].avgHours.toFixed(1))
      : 0

    res.status(200).json({
      totalReports,
      resolvedReports: resolvedReportsCount,
      openReports: openReportsCount,
      flaggedReports,
      avgResolutionHours,
    })
  } catch (error) {
    return sendControllerError(res, error, 'Server error fetching analytics overview', 'getOverviewAnalytics error:')
  }
}

/**
 * 2. GET /api/analytics/by-category (admin only)
 * Count of reports grouped by category in this municipality using aggregation
 */
export const getCategoryAnalytics = async (req, res) => {
  try {
    const filter = scopeFilter(req)

    const [categories, reportStats] = await Promise.all([
      Category.find().select('name').lean(),
      Report.aggregate([
        { $match: { ...filter, 'moderation.state': { $ne: 'rejected' } } },
        {
          $group: {
            _id: '$category',
            total: { $sum: 1 },
            resolved: {
              $sum: { $cond: [{ $eq: ['$status', 'resolved'] }, 1, 0] },
            },
            open: {
              $sum: { $cond: [{ $ne: ['$status', 'resolved'] }, 1, 0] },
            },
          },
        },
      ]),
    ])

    const statsMap = new Map(reportStats.map((s) => [s._id ? s._id.toString() : null, s]))

    const result = categories.map((cat) => {
      const s = statsMap.get(cat._id.toString())
      return {
        name: cat.name,
        total: s?.total || 0,
        resolved: s?.resolved || 0,
        open: s?.open || 0,
      }
    })

    result.sort((a, b) => b.total - a.total)
    res.status(200).json({ categories: result })
  } catch (error) {
    return sendControllerError(res, error, 'Server error fetching category analytics', 'getCategoryAnalytics error:')
  }
}

/**
 * 3. GET /api/analytics/by-department (admin only)
 * Departments in this municipality
 */
export const getDepartmentAnalytics = async (req, res) => {
  try {
    const filter = scopeFilter(req)
    const departments = await Department.find(filter).select('name')
    const reports = await Report.find({ ...filter, 'moderation.state': { $ne: 'rejected' } }).select('department status createdAt resolvedAt updatedAt rating isDisputed')

    const deptMap = {}
    departments.forEach((d) => {
      deptMap[d._id.toString()] = {
        departmentId: d._id,
        name: d.name,
        total: 0,
        resolved: 0,
        open: 0,
        disputed: 0,
        totalHours: 0,
        resolvedCountForHours: 0,
        totalRatingScore: 0,
        ratedCount: 0,
      }
    })

    reports.forEach((r) => {
      if (r.department) {
        const deptId = r.department.toString()
        if (deptMap[deptId]) {
          deptMap[deptId].total += 1
          if (r.status === 'resolved') {
            deptMap[deptId].resolved += 1
            const completionTime = r.resolvedAt || r.updatedAt
            if (completionTime && r.createdAt) {
              const diffHours = (new Date(completionTime) - new Date(r.createdAt)) / (1000 * 60 * 60)
              if (diffHours >= 0) {
                deptMap[deptId].totalHours += diffHours
                deptMap[deptId].resolvedCountForHours += 1
              }
            }
          } else if (r.status === 'disputed') {
            deptMap[deptId].disputed += 1
          } else {
            deptMap[deptId].open += 1
          }

          if (r.rating && typeof r.rating.score === 'number') {
            deptMap[deptId].totalRatingScore += r.rating.score
            deptMap[deptId].ratedCount += 1
          }
        }
      }
    })

    const result = Object.values(deptMap).map((d) => {
      const avgResolutionHours = d.resolvedCountForHours > 0
        ? Number((d.totalHours / d.resolvedCountForHours).toFixed(1))
        : 0
      const avgRating = d.ratedCount > 0
        ? Number((d.totalRatingScore / d.ratedCount).toFixed(1))
        : null
      const resolutionRate = d.total > 0
        ? Number(((d.resolved / d.total) * 100).toFixed(1))
        : 0
      const disputeRate = d.total > 0
        ? Number(((d.disputed / d.total) * 100).toFixed(1))
        : 0

      return {
        departmentId: d.departmentId,
        name: d.name,
        total: d.total,
        resolved: d.resolved,
        open: d.open,
        disputed: d.disputed,
        resolutionRate,
        disputeRate,
        avgResolutionHours,
        avgRating,
      }
    }).sort((a, b) => b.total - a.total)

    res.status(200).json({ departments: result })
  } catch (error) {
    return sendControllerError(res, error, 'Server error fetching department analytics', 'getDepartmentAnalytics error:')
  }
}

/**
 * 4. GET /api/analytics/trends (admin only)
 * Reports in municipality created vs resolved per day over the last 30 days
 */
export const getTrendAnalytics = async (req, res) => {
  try {
    const filter = scopeFilter(req)
    const days = 30
    const now = new Date()
    const startDate = new Date(now.getTime() - days * 24 * 60 * 60 * 1000)
    startDate.setHours(0, 0, 0, 0)

    const trendMap = {}
    for (let i = 0; i <= days; i++) {
      const d = new Date(startDate.getTime() + i * 24 * 60 * 60 * 1000)
      const key = d.toISOString().split('T')[0]
      trendMap[key] = {
        date: key,
        created: 0,
        resolved: 0,
      }
    }

    const reports = await Report.find({
      ...filter,
      'moderation.state': { $ne: 'rejected' },
      $or: [
        { createdAt: { $gte: startDate } },
        { resolvedAt: { $gte: startDate } },
        { status: 'resolved', updatedAt: { $gte: startDate } },
      ],
    }).select('createdAt resolvedAt updatedAt status')

    reports.forEach((r) => {
      if (r.createdAt && r.createdAt >= startDate) {
        const createKey = new Date(r.createdAt).toISOString().split('T')[0]
        if (trendMap[createKey]) {
          trendMap[createKey].created += 1
        }
      }

      if (r.status === 'resolved') {
        const resolveTime = r.resolvedAt || r.updatedAt
        if (resolveTime && new Date(resolveTime) >= startDate) {
          const resolveKey = new Date(resolveTime).toISOString().split('T')[0]
          if (trendMap[resolveKey]) {
            trendMap[resolveKey].resolved += 1
          }
        }
      }
    })

    const trends = Object.values(trendMap).sort((a, b) => a.date.localeCompare(b.date))
    res.status(200).json({ trends })
  } catch (error) {
    return sendControllerError(res, error, 'Server error fetching trend analytics', 'getTrendAnalytics error:')
  }
}

/**
 * 5. GET /api/analytics/staff-leaderboard (admin only)
 * Staff within admin's municipality ranked
 */
export const getStaffLeaderboard = async (req, res) => {
  try {
    const filter = scopeFilter(req)
    const staffMembers = await User.find({ role: 'staff', municipality: filter.municipality, applicationStatus: 'approved' })
      .populate('department', 'name')
      .select('name email department')

    const leaderboard = await Promise.all(
      staffMembers.map(async (staff) => {
        const resolvedReports = await Report.find({
          municipality: filter.municipality,
          assignedTo: staff._id,
          status: 'resolved',
          'moderation.state': { $ne: 'rejected' },
        }).select('rating')

        const totalResolved = resolvedReports.length
        const ratedReports = resolvedReports.filter((r) => r.rating && typeof r.rating.score === 'number')
        const avgRating = ratedReports.length > 0
          ? Number((ratedReports.reduce((acc, curr) => acc + curr.rating.score, 0) / ratedReports.length).toFixed(1))
          : null

        const openAssigned = await Report.countDocuments({
          municipality: filter.municipality,
          assignedTo: staff._id,
          status: { $ne: 'resolved' },
          'moderation.state': { $nin: ['flagged', 'rejected'] },
        })

        return {
          staffId: staff._id,
          name: staff.name,
          department: staff.department?.name || 'General',
          totalResolved,
          avgRating,
          openAssigned,
        }
      })
    )

    leaderboard.sort((a, b) => b.totalResolved - a.totalResolved || (b.avgRating || 0) - (a.avgRating || 0))
    res.status(200).json({ leaderboard })
  } catch (error) {
    return sendControllerError(res, error, 'Server error fetching staff leaderboard', 'getStaffLeaderboard error:')
  }
}

/**
 * 6. GET /api/analytics/zones (admin only)
 * Group reports in municipality by lat/lng bucket
 */
export const getZoneAnalytics = async (req, res) => {
  try {
    const filter = scopeFilter(req)
    const openReports = await Report.find({ ...filter, status: { $ne: 'resolved' }, 'moderation.state': { $ne: 'rejected' } })
      .populate('department', 'name')
      .select('location status ticketId')

    const zoneMap = {}

    openReports.forEach((r) => {
      if (r.location?.lat && r.location?.lng) {
        const latBucket = r.location.lat.toFixed(2)
        const lngBucket = r.location.lng.toFixed(2)
        const zoneKey = `Sector ${latBucket}, ${lngBucket}`

        if (!zoneMap[zoneKey]) {
          zoneMap[zoneKey] = {
            zone: zoneKey,
            lat: Number(latBucket),
            lng: Number(lngBucket),
            openCount: 0,
            departments: {},
          }
        }
        zoneMap[zoneKey].openCount += 1
        const deptName = r.department?.name || 'General'
        zoneMap[zoneKey].departments[deptName] = (zoneMap[zoneKey].departments[deptName] || 0) + 1
      }
    })

    const zones = Object.values(zoneMap).sort((a, b) => b.openCount - a.openCount)
    res.status(200).json({ zones })
  } catch (error) {
    return sendControllerError(res, error, 'Server error fetching zone analytics', 'getZoneAnalytics error:')
  }
}

/**
 * 7. GET /api/public/transparency (NO AUTH REQUIRED)
 * Public transparency. Optional ?municipality=... query parameter, defaults to first active municipality or all.
 */
export const getPublicTransparency = async (req, res) => {
  try {
    let muniFilter = {}
    if (typeof req.query.municipality === 'string' && req.query.municipality.trim()) {
      muniFilter.municipality = req.query.municipality.trim()
    } else {
      const defaultMuni = await Municipality.findOne({ isActive: true }).sort({ name: 1 })
      if (defaultMuni) {
        muniFilter.municipality = defaultMuni._id
      }
    }

    const departments = await Department.find(muniFilter).select('name description')
    // Phase 8a: exclude flagged and rejected reports from public stats
    const reports = await Report.find({
      ...muniFilter,
      'moderation.state': { $nin: ['flagged', 'rejected'] },
    }).select('department status createdAt resolvedAt updatedAt')

    const deptMap = {}
    departments.forEach((d) => {
      deptMap[d._id.toString()] = {
        name: d.name,
        description: d.description || '',
        totalReported: 0,
        totalResolved: 0,
        openIssues: 0,
        totalResolutionHours: 0,
        resolvedWithTimeCount: 0,
      }
    })

    let overallTotal = 0
    let overallResolved = 0

    reports.forEach((r) => {
      overallTotal += 1
      if (r.status === 'resolved') overallResolved += 1

      if (r.department) {
        const deptId = r.department.toString()
        if (deptMap[deptId]) {
          deptMap[deptId].totalReported += 1
          if (r.status === 'resolved') {
            deptMap[deptId].totalResolved += 1
            const completionTime = r.resolvedAt || r.updatedAt
            if (completionTime && r.createdAt) {
              const diffHours = (new Date(completionTime) - new Date(r.createdAt)) / (1000 * 60 * 60)
              if (diffHours >= 0) {
                deptMap[deptId].totalResolutionHours += diffHours
                deptMap[deptId].resolvedWithTimeCount += 1
              }
            }
          } else {
            deptMap[deptId].openIssues += 1
          }
        }
      }
    })

    const departmentStats = Object.values(deptMap).map((d) => {
      const resolutionRate = d.totalReported > 0
        ? Number(((d.totalResolved / d.totalReported) * 100).toFixed(1))
        : 0
      const avgResolutionHours = d.resolvedWithTimeCount > 0
        ? Number((d.totalResolutionHours / d.resolvedWithTimeCount).toFixed(1))
        : 0

      return {
        department: d.name,
        description: d.description,
        totalReported: d.totalReported,
        totalResolved: d.totalResolved,
        openIssues: d.openIssues,
        resolutionRate,
        avgResolutionHours,
      }
    }).sort((a, b) => b.totalReported - a.totalReported)

    const overallResolutionRate = overallTotal > 0
      ? Number(((overallResolved / overallTotal) * 100).toFixed(1))
      : 0

    res.status(200).json({
      summary: {
        totalReported: overallTotal,
        totalResolved: overallResolved,
        overallResolutionRate,
      },
      departments: departmentStats,
      lastUpdated: new Date(),
    })
  } catch (error) {
    console.error('Error fetching public transparency data:', error)
    res.status(500).json({ message: 'Server error fetching transparency data' })
  }
}

/**
 * 8. GET /api/public/resolved-showcase (public)
 * Returns the latest resolved reports that have both citizen photoUrl and resolutionPhotoUrl
 * for the Ground Truth Verification carousel on the Landing page.
 */
export const getPublicResolvedShowcase = async (req, res) => {
  try {
    const limit = Math.min(10, Math.max(1, parseInt(req.query.limit, 10) || 5))

    const query = {
      status: 'resolved',
      'moderation.state': { $nin: ['flagged', 'rejected'] },
    }

    const resolvedReports = await Report.find(query)
      .populate('municipality', 'name state')
      .populate('department', 'name')
      .populate('category', 'name')
      .sort({ resolvedAt: -1, updatedAt: -1, _id: -1 })
      .limit(limit)
      .select('ticketId title description address ward resolutionNote resolvedAt createdAt municipality department category photoUrl resolutionPhotoUrl moderation.showcaseApproved moderation.photoHidden')
      .lean()

    const formatted = resolvedReports.map((r) => {
      let slaHoursText = 'Verified SLA'
      if (r.createdAt && r.resolvedAt) {
        const diffHrs = Math.round((new Date(r.resolvedAt) - new Date(r.createdAt)) / (1000 * 60 * 60))
        if (diffHrs > 0) {
          slaHoursText = `${diffHrs}h SLA`
        }
      }

      const wardDisplay = r.ward != null && r.ward !== ''
        ? `Ward ${r.ward}`
        : (r.address?.locality || 'Ward Verified')

      const cityName = r.municipality?.name || 'Municipal'
      const deptName = r.department?.name || r.category?.name || 'Civic Infrastructure'

      // Phase 8b: Public endpoints hide photos by default; only return them if explicitly approved by City Admin
      const canShowPhotos = Boolean(
        r.moderation?.showcaseApproved === true &&
        r.moderation?.photoHidden !== true &&
        r.photoUrl &&
        r.resolutionPhotoUrl
      )

      return {
        id: r._id,
        ticketId: r.ticketId,
        title: r.title,
        cityName,
        wardDisplay,
        deptName,
        beforeLabel: `Reported Issue · ${wardDisplay}`,
        afterLabel: `Resolved & Audited · ${slaHoursText}`,
        resolutionNote: r.resolutionNote || 'Photographic completion certified by Municipal Assistant Engineer.',
        resolvedAt: r.resolvedAt || r.createdAt,
        ...(canShowPhotos ? { beforePhoto: r.photoUrl, afterPhoto: r.resolutionPhotoUrl } : {}),
      }
    })

    res.status(200).json({ reports: formatted })
  } catch (error) {
    console.error('Error fetching public resolved showcase:', error)
    res.status(500).json({ message: 'Server error fetching resolved showcase' })
  }
}

/**
 * 8. GET /api/public/live-feed
 * Returns latest active reports for public landing telemetry and live GIS map pins across all municipalities.
 * Strictly non-PII, sanitised.
 */
export const getPublicLiveFeed = async (req, res) => {
  try {
    const [recentReports, mapPoints, totalActiveCount] = await Promise.all([
      // 1. Latest 6 reports for triage stream (exclude flagged & rejected)
      Report.find({
        status: { $ne: 'deleted' },
        'moderation.state': { $nin: ['flagged', 'rejected'] },
      })
        .sort({ updatedAt: -1, createdAt: -1 })
        .limit(6)
        .select('ticketId description status location priorityScore createdAt updatedAt municipality department category')
        .populate('municipality', 'name state')
        .populate('department', 'name')
        .populate('category', 'name')
        .lean(),

      // 2. Light map pins across all municipalities (exclude flagged & rejected)
      Report.find({
        status: { $in: ['reported', 'acknowledged', 'in_progress', 'resolved'] },
        'location.lat': { $exists: true, $ne: null },
        'moderation.state': { $nin: ['flagged', 'rejected'] },
      })
        .sort({ updatedAt: -1 })
        .limit(60)
        .select('ticketId status location priorityScore category municipality')
        .populate('category', 'name')
        .populate('municipality', 'name')
        .lean(),

      // 3. Count of active issues (exclude flagged & rejected)
      Report.countDocuments({
        status: { $in: ['reported', 'acknowledged', 'in_progress'] },
        'moderation.state': { $nin: ['flagged', 'rejected'] },
      }),
    ])

    const formattedTriage = recentReports.map((r) => {
      // Status to tone
      let tone = 'orange'
      let statusLabel = 'Reported'
      if (r.status === 'in_progress') {
        tone = 'orange'
        statusLabel = 'Crew Assigned'
      } else if (r.status === 'acknowledged') {
        tone = 'cyan'
        statusLabel = 'Under Review'
      } else if (r.status === 'resolved') {
        tone = 'green'
        statusLabel = 'Verified Resolved'
      } else if (r.status === 'disputed') {
        tone = 'orange'
        statusLabel = 'Dispute Escalated'
      }

      return {
        id: r.ticketId || `CIV-${r._id.toString().slice(-5).toUpperCase()}`,
        title: r.category?.name || 'Civic Infrastructure Issue',
        description: r.description || '',
        location: r.municipality?.name ? `${r.municipality.name} Municipal Corp` : 'Civic Sector',
        status: statusLabel,
        rawStatus: r.status,
        tone,
        time: r.updatedAt || r.createdAt,
        ulb: r.department?.name || r.municipality?.name || 'Municipal Corp',
        priorityScore: r.priorityScore || 0,
      }
    })

    const formattedMapPins = mapPoints
      .filter((p) => p.location && typeof p.location.lat === 'number' && typeof p.location.lng === 'number')
      .map((p) => {
        let tone = '#f59e0b' // amber
        if (p.status === 'in_progress') tone = '#ea580c' // orange
        else if (p.status === 'resolved') tone = '#10b981' // emerald
        else if (p.priorityScore >= 50) tone = '#dc2626' // red high priority

        return {
          id: p._id,
          ticketId: p.ticketId,
          lat: p.location.lat,
          lng: p.location.lng,
          label: p.category?.name || 'Civic Incident',
          city: p.municipality?.name || 'Municipal Sector',
          tone,
          status: p.status,
          priorityScore: p.priorityScore || 0,
        }
      })

    res.status(200).json({
      triage: formattedTriage,
      mapPins: formattedMapPins,
      activeCount: totalActiveCount,
    })
  } catch (error) {
    console.error('Error fetching public live feed:', error)
    res.status(500).json({ message: 'Server error fetching live feed' })
  }
}

/**
 * 9. GET /api/public/civic-updates
 * Returns active updates for the landing page Civic Atelier carousel.
 */
export const getPublicCivicUpdates = async (req, res) => {
  try {
    const updates = await CivicUpdate.find({ isActive: true, isDeleted: { $ne: true } })
      .sort({ order: 1, createdAt: -1 })
      .select('title label body image link linkText tag createdAt')
      .lean()

    res.status(200).json({ updates })
  } catch (error) {
    console.error('Error fetching public civic updates:', error)
    res.status(500).json({ message: 'Server error fetching civic updates' })
  }
}


