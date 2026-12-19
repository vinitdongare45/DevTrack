import Issue from '../models/Issue.js'
import User from '../models/User.js'

const publicUserFields = '_id name email'
const issuePopulation = [
  { path: 'reporter', select: publicUserFields },
  { path: 'assignee', select: publicUserFields },
]

const makeError = (message, statusCode) => {
  const error = new Error(message)
  error.statusCode = statusCode
  return error
}

const getAssignee = async (assigneeId) => {
  if (assigneeId == null) {
    return null
  }

  const user = await User.findById(assigneeId).select('_id')
  if (!user) {
    throw makeError('Assignee not found', 404)
  }
  return user._id
}

const listIssues = async (req, res, next) => {
  try {
    const { q, status, priority, assignee, page, limit, sortBy, sortOrder } =
      req.validatedQuery
    const filter = {}

    if (q) {
      filter.$text = { $search: q }
    }
    if (status) {
      filter.status = status
    }
    if (priority) {
      filter.priority = priority
    }
    if (assignee) {
      filter.assignee = assignee
    }

    const direction = sortOrder === 'asc' ? 1 : -1
    const sort = { [sortBy]: direction, _id: direction }
    const skip = (page - 1) * limit
    const [issues, total] = await Promise.all([
      Issue.find(filter)
        .sort(sort)
        .skip(skip)
        .limit(limit)
        .populate(issuePopulation),
      Issue.countDocuments(filter),
    ])

    return res.status(200).json({
      data: issues.map((issue) => issue.toJSON()),
      meta: {
        page,
        limit,
        total,
        totalPages: Math.ceil(total / limit),
      },
    })
  } catch (error) {
    return next(error)
  }
}

const createIssue = async (req, res, next) => {
  try {
    const issueData = { ...req.body, reporter: req.user._id }
    if (Object.hasOwn(issueData, 'assignee')) {
      issueData.assignee = await getAssignee(issueData.assignee)
    }

    const issue = await Issue.create(issueData)
    const populatedIssue = await Issue.findById(issue._id).populate(issuePopulation)
    return res.status(201).json({ data: populatedIssue.toJSON() })
  } catch (error) {
    return next(error)
  }
}

const getIssue = async (req, res, next) => {
  try {
    const issue = await Issue.findById(req.params.id).populate(issuePopulation)
    if (!issue) {
      throw makeError('Issue not found', 404)
    }
    return res.status(200).json({ data: issue.toJSON() })
  } catch (error) {
    return next(error)
  }
}

const updateIssue = async (req, res, next) => {
  try {
    const update = { ...req.body }
    if (Object.hasOwn(update, 'assignee')) {
      update.assignee = await getAssignee(update.assignee)
    }

    const issue = await Issue.findByIdAndUpdate(req.params.id, update, {
      returnDocument: 'after',
      runValidators: true,
    }).populate(issuePopulation)

    if (!issue) {
      throw makeError('Issue not found', 404)
    }
    return res.status(200).json({ data: issue.toJSON() })
  } catch (error) {
    return next(error)
  }
}

const deleteIssue = async (req, res, next) => {
  try {
    const issue = await Issue.findByIdAndDelete(req.params.id)
    if (!issue) {
      throw makeError('Issue not found', 404)
    }
    return res.status(204).end()
  } catch (error) {
    return next(error)
  }
}

export {
  createIssue,
  deleteIssue,
  getIssue,
  listIssues,
  updateIssue,
}
