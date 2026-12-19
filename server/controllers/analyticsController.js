import Issue from '../models/Issue.js'

const statuses = ['open', 'in-progress', 'resolved', 'closed']
const priorities = ['low', 'medium', 'high', 'critical']

const analyticsSummary = async (_req, res, next) => {
  try {
    const [result = {}] = await Issue.aggregate([
      {
        $facet: {
          summary: [
            {
              $group: {
                _id: null,
                totalIssues: { $sum: 1 },
                openCount: { $sum: { $cond: [{ $eq: ['$status', 'open'] }, 1, 0] } },
                inProgressCount: { $sum: { $cond: [{ $eq: ['$status', 'in-progress'] }, 1, 0] } },
                resolvedCount: { $sum: { $cond: [{ $eq: ['$status', 'resolved'] }, 1, 0] } },
                closedCount: { $sum: { $cond: [{ $eq: ['$status', 'closed'] }, 1, 0] } },
                lowCount: { $sum: { $cond: [{ $eq: ['$priority', 'low'] }, 1, 0] } },
                mediumCount: { $sum: { $cond: [{ $eq: ['$priority', 'medium'] }, 1, 0] } },
                highCount: { $sum: { $cond: [{ $eq: ['$priority', 'high'] }, 1, 0] } },
                criticalCount: { $sum: { $cond: [{ $eq: ['$priority', 'critical'] }, 1, 0] } },
                completedCount: {
                  $sum: {
                    $cond: [{ $in: ['$status', ['resolved', 'closed']] }, 1, 0],
                  },
                },
              },
            },
            {
              $project: {
                _id: 0,
                totalIssues: 1,
                completedCount: 1,
                statusCounts: {
                  open: '$openCount',
                  'in-progress': '$inProgressCount',
                  resolved: '$resolvedCount',
                  closed: '$closedCount',
                },
                priorityCounts: {
                  low: '$lowCount',
                  medium: '$mediumCount',
                  high: '$highCount',
                  critical: '$criticalCount',
                },
              },
            },
          ],
          recentlyUpdated: [
            { $sort: { updatedAt: -1, _id: -1 } },
            { $limit: 5 },
            {
              $project: {
                _id: 1,
                title: 1,
                status: 1,
                priority: 1,
                updatedAt: 1,
              },
            },
          ],
        },
      },
    ])

    const summary = result.summary?.[0]
    const totalIssues = summary?.totalIssues || 0
    const completedCount = summary?.completedCount || 0

    return res.status(200).json({
      data: {
        totalIssues,
        statusCounts: summary?.statusCounts ?? Object.fromEntries(statuses.map((status) => [status, 0])),
        priorityCounts: summary?.priorityCounts ?? Object.fromEntries(priorities.map((priority) => [priority, 0])),
        completionRate: totalIssues === 0 ? 0 : (completedCount / totalIssues) * 100,
        recentlyUpdated: result.recentlyUpdated || [],
      },
    })
  } catch (error) {
    return next(error)
  }
}

export default analyticsSummary
