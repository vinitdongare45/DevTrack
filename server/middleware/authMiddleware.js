import jwt from 'jsonwebtoken'
import {
  AUTH_COOKIE_NAME,
  getAuthConfig,
  TOKEN_AUDIENCE,
  TOKEN_ISSUER,
} from '../config/auth.js'
import User from '../models/User.js'

const requireAuth = async (req, _res, next) => {
  try {
    const token = req.cookies?.[AUTH_COOKIE_NAME]
    if (!token) {
      const error = new Error('Authentication required')
      error.statusCode = 401
      throw error
    }

    const { secret } = getAuthConfig()
    const payload = jwt.verify(token, secret, {
      algorithms: ['HS256'],
      audience: TOKEN_AUDIENCE,
      issuer: TOKEN_ISSUER,
    })
    if (
      typeof payload === 'string' ||
      typeof payload.sub !== 'string' ||
      !Number.isSafeInteger(payload.tokenVersion)
    ) {
      const error = new Error('Authentication required')
      error.statusCode = 401
      throw error
    }

    const user = await User.findById(payload.sub).select('+tokenVersion')
    if (!user || user.tokenVersion !== payload.tokenVersion) {
      const error = new Error('Authentication required')
      error.statusCode = 401
      throw error
    }

    req.user = user
    return next()
  } catch (error) {
    if (
      error.name === 'TokenExpiredError' ||
      error.name === 'JsonWebTokenError' ||
      error.name === 'NotBeforeError' ||
      error.name === 'CastError'
    ) {
      error.statusCode = 401
      error.message = 'Authentication required'
    }
    return next(error)
  }
}

const revokeAuthToken = async (req, _res, next) => {
  const token = req.cookies?.[AUTH_COOKIE_NAME]
  if (!token) {
    return next()
  }

  try {
    const { secret } = getAuthConfig()
    const payload = jwt.verify(token, secret, {
      algorithms: ['HS256'],
      audience: TOKEN_AUDIENCE,
      issuer: TOKEN_ISSUER,
    })
    if (
      typeof payload !== 'string' &&
      typeof payload.sub === 'string' &&
      Number.isSafeInteger(payload.tokenVersion)
    ) {
      await User.updateOne(
        { _id: payload.sub, tokenVersion: payload.tokenVersion },
        { $inc: { tokenVersion: 1 } },
      )
    }
    return next()
  } catch (error) {
    if (
      error.name === 'TokenExpiredError' ||
      error.name === 'JsonWebTokenError' ||
      error.name === 'NotBeforeError' ||
      error.name === 'CastError'
    ) {
      return next()
    }
    return next(error)
  }
}

export { revokeAuthToken }
export default requireAuth
