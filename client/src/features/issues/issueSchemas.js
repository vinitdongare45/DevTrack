import { z } from 'zod'

export const issueStatuses = ['open', 'in-progress', 'resolved', 'closed']
export const issuePriorities = ['low', 'medium', 'high', 'critical']

const objectId = z.string().regex(/^[a-f\d]{24}$/i, 'Enter a valid user ID')

export const issueSchema = z.object({
  title: z.string().trim().min(1, 'Enter a title').max(200, 'Use 200 characters or fewer'),
  description: z.string().max(10000, 'Use 10,000 characters or fewer'),
  status: z.enum(issueStatuses),
  priority: z.enum(issuePriorities),
  assignee: z.union([objectId, z.literal('')]).optional(),
}).strict()

export const validateIssueValues = (values) => {
  const parsed = issueSchema.safeParse(values)
  if (!parsed.success) {
    return {
      success: false,
      errors: Object.fromEntries(
        parsed.error.issues.map((issue) => [issue.path[0], issue.message]),
      ),
    }
  }
  return {
    success: true,
    data: {
      ...parsed.data,
      ...(parsed.data.assignee ? { assignee: parsed.data.assignee } : { assignee: null }),
    },
  }
}
