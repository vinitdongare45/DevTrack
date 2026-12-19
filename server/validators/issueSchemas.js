import mongoose from 'mongoose'
import { z } from 'zod'

const statuses = ['open', 'in-progress', 'resolved', 'closed']
const priorities = ['low', 'medium', 'high', 'critical']
const searchQuerySchema = z
  .string()
  .trim()
  .min(1)
  .max(200)
  .transform((value) =>
    value
      .replace(/[^\p{L}\p{N}_\s]/gu, ' ')
      .trim()
      .replace(/\s+/g, ' '),
  )
  .refine((value) => value.length > 0, 'Search must include letters or numbers')
const objectIdSchema = z
  .string()
  .refine(
    (value) => /^[a-f\d]{24}$/i.test(value) && mongoose.isValidObjectId(value),
    'Invalid MongoDB ObjectId',
  )

const createIssueSchema = z
  .object({
    title: z.string().trim().min(1).max(200),
    description: z.string().max(10000).optional(),
    status: z.enum(statuses).optional(),
    priority: z.enum(priorities).optional(),
    assignee: objectIdSchema.nullable().optional(),
  })
  .strict()

const updateIssueSchema = z
  .object({
    title: z.string().trim().min(1).max(200).optional(),
    description: z.string().max(10000).optional(),
    status: z.enum(statuses).optional(),
    priority: z.enum(priorities).optional(),
    assignee: objectIdSchema.nullable().optional(),
  })
  .strict()
  .refine((value) => Object.keys(value).length > 0, 'At least one field is required')

const issueParamsSchema = z
  .object({
    id: objectIdSchema,
  })
  .strict()

const positiveInteger = (defaultValue, maximum = Number.MAX_SAFE_INTEGER) =>
  z
    .string()
    .regex(/^[1-9]\d*$/, 'Must be a positive integer')
    .transform(Number)
    .refine((value) => Number.isSafeInteger(value) && value <= maximum)
    .default(defaultValue)

const issueQuerySchema = z
  .object({
    q: searchQuerySchema.optional(),
    status: z.enum(statuses).optional(),
    priority: z.enum(priorities).optional(),
    assignee: objectIdSchema.optional(),
    page: positiveInteger(1),
    limit: positiveInteger(10, 100),
    sortBy: z.enum(['createdAt', 'updatedAt', 'title', 'status', 'priority'])
      .default('createdAt'),
    sortOrder: z.enum(['asc', 'desc']).default('desc'),
  })
  .strict()
  .refine(
    ({ page, limit }) => Number.isSafeInteger((page - 1) * limit),
    'Pagination offset is too large',
  )

export {
  createIssueSchema,
  issueParamsSchema,
  issueQuerySchema,
  updateIssueSchema,
}
