import { z } from 'zod'

const email = z.string().trim().email().max(254)
const password = z.string().min(8).max(72).refine(
  (value) => new TextEncoder().encode(value).length <= 72,
  'Password must be at most 72 bytes',
)

export const loginSchema = z.object({
  email,
  password: z.string().min(1).max(72),
}).strict()

export const registerSchema = z.object({
  name: z.string().trim().min(2).max(100),
  email,
  password,
}).strict()
