export const AUTH_COOKIE_NAME = 'devtrack_token'
export const TOKEN_ISSUER = 'devtrack'
export const TOKEN_AUDIENCE = 'devtrack-api'

export const getAuthConfig = () => {
  const { JWT_SECRET, JWT_EXPIRES_IN = '900' } = process.env
  const expiresInSeconds = Number(JWT_EXPIRES_IN)

  if (
    !JWT_SECRET ||
    Buffer.byteLength(JWT_SECRET) < 32 ||
    /^replace[-_ ]/i.test(JWT_SECRET)
  ) {
    throw new Error('JWT_SECRET must be a non-placeholder value of at least 32 bytes')
  }

  if (
    !Number.isSafeInteger(expiresInSeconds) ||
    expiresInSeconds < 60 ||
    expiresInSeconds > 3600
  ) {
    throw new Error('JWT_EXPIRES_IN must be between 60 and 3600 seconds')
  }

  return { secret: JWT_SECRET, expiresInSeconds }
}

export const authCookieOptions = (expiresInSeconds) => ({
  httpOnly: true,
  secure: process.env.NODE_ENV === 'production',
  sameSite: 'lax',
  path: '/',
  maxAge: expiresInSeconds * 1000,
})

export const clearAuthCookieOptions = () => ({
  httpOnly: true,
  secure: process.env.NODE_ENV === 'production',
  sameSite: 'lax',
  path: '/',
})
