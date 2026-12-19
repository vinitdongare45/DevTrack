import bcrypt from 'bcrypt'
import jwt from 'jsonwebtoken'
import {
  AUTH_COOKIE_NAME,
  authCookieOptions,
  clearAuthCookieOptions,
  getAuthConfig,
  TOKEN_AUDIENCE,
  TOKEN_ISSUER,
} from '../config/auth.js'
import User from '../models/User.js'

const PASSWORD_ROUNDS = 12

const issueToken = (user) => {
  const { secret, expiresInSeconds } = getAuthConfig()
  const token = jwt.sign({ tokenVersion: user.tokenVersion }, secret, {
    algorithm: 'HS256',
    subject: String(user._id),
    audience: TOKEN_AUDIENCE,
    issuer: TOKEN_ISSUER,
    expiresIn: expiresInSeconds,
  })
  return { token, expiresInSeconds }
}

const sendUserWithCookie = (res, user, statusCode = 200) => {
  const { token, expiresInSeconds } = issueToken(user)
  res.cookie(AUTH_COOKIE_NAME, token, authCookieOptions(expiresInSeconds))
  return res.status(statusCode).json({ user: user.toJSON() })
}

const register = async (req, res, next) => {
  try {
    const { name, email, password } = req.body
    const passwordHash = await bcrypt.hash(password, PASSWORD_ROUNDS)
    const user = await User.create({ name, email, passwordHash })
    return sendUserWithCookie(res, user, 201)
  } catch (error) {
    if (error.code === 11000) {
      error.statusCode = 409
      error.message = 'An account with this email already exists'
    }
    return next(error)
  }
}

const login = async (req, res, next) => {
  try {
    const { email, password } = req.body
    const user = await User.findOne({ email }).select('+passwordHash +tokenVersion')
    let passwordMatches = false
    if (user) {
      passwordMatches = await bcrypt.compare(password, user.passwordHash)
    } else {
      await bcrypt.hash(password, PASSWORD_ROUNDS)
    }

    if (!user || !passwordMatches) {
      const error = new Error('Invalid email or password')
      error.statusCode = 401
      throw error
    }

    return sendUserWithCookie(res, user)
  } catch (error) {
    return next(error)
  }
}

const logout = (_req, res) => {
  res.clearCookie(AUTH_COOKIE_NAME, clearAuthCookieOptions())
  return res.status(204).end()
}

const me = (req, res) => res.status(200).json({ user: req.user.toJSON() })

export { login, logout, me, register }
