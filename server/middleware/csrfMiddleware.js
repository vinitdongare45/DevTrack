const unsafeMethods = new Set(['POST', 'PUT', 'PATCH', 'DELETE'])

const csrfProtection = (req, res, next) => {
  if (!unsafeMethods.has(req.method)) {
    return next()
  }

  const configuredOrigin = process.env.CLIENT_ORIGIN
  if (!configuredOrigin) {
    const error = new Error('Client origin is not configured')
    error.statusCode = 500
    return next(error)
  }

  let allowedOrigin
  try {
    allowedOrigin = new URL(configuredOrigin).origin
  } catch {
    const error = new Error('Client origin configuration is invalid')
    error.statusCode = 500
    return next(error)
  }

  const requestOrigin = req.get('origin')
  const referer = req.get('referer')
  let actualOrigin = requestOrigin

  if (!actualOrigin && referer) {
    try {
      actualOrigin = new URL(referer).origin
    } catch {
      actualOrigin = undefined
    }
  }

  if (!actualOrigin || actualOrigin === 'null' || actualOrigin !== allowedOrigin) {
    const error = new Error('Request origin is not allowed')
    error.statusCode = 403
    return next(error)
  }

  return next()
}

export default csrfProtection
