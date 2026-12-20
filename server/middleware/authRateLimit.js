const RATE_LIMIT = 10
const WINDOW_MS = 15 * 60 * 1000
const MAX_ENTRIES = 5000

const reject = (res, retryAfter, message) => {
  res.set('Retry-After', String(retryAfter))
  return res.status(429).json({ message })
}

const createRateLimiter = ({
  limit = RATE_LIMIT,
  windowMs = WINDOW_MS,
  maxEntries = MAX_ENTRIES,
  now = Date.now,
  message = 'Too many authentication attempts. Try again later.',
} = {}) => {
  const entries = new Map()

  return (req, res, next) => {
    const timestamp = now()
    for (const [key, entry] of entries) {
      if (entry.expiresAt <= timestamp) entries.delete(key)
    }

    const address = req.socket?.remoteAddress || 'unknown'
    const entry = entries.get(address)
    if (entry) {
      if (entry.count >= limit) {
        return reject(
          res,
          Math.max(1, Math.ceil((entry.expiresAt - timestamp) / 1000)),
          message,
        )
      }
      entry.count += 1
      return next()
    }

    if (entries.size >= maxEntries) {
      const nextExpiry = Math.min(...Array.from(entries.values(), ({ expiresAt }) => expiresAt))
      return reject(
        res,
        Math.max(1, Math.ceil((nextExpiry - timestamp) / 1000)),
        message,
      )
    }

    entries.set(address, { count: 1, expiresAt: timestamp + windowMs })
    return next()
  }
}

const loginRateLimit = createRateLimiter()
const registerRateLimit = createRateLimiter()

export { createRateLimiter, loginRateLimit, registerRateLimit }
