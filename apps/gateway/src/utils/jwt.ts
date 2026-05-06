import jwt, { JwtPayload, SignOptions } from 'jsonwebtoken'

// JWT token types
export interface AccessTokenPayload extends JwtPayload {
  userId: string
  email: string
  role: string
}

export interface RefreshTokenPayload extends JwtPayload {
  userId: string
  tokenVersion?: number // For token revocation
}

// Get JWT secret from environment
function getJwtSecret(): string {
  const secret = process.env.JWT_SECRET || process.env.GATEWAY_JWT_SECRET
  if (!secret || secret.length < 32) {
    throw new Error('JWT_SECRET must be set to at least 32 characters')
  }
  return secret
}

// Get token expiry times from environment with defaults
function getAccessTokenExpiry(): string | number {
  return process.env.JWT_ACCESS_EXPIRY || '15m'
}

function getRefreshTokenExpiry(): string | number {
  return process.env.JWT_REFRESH_EXPIRY || '7d'
}

/**
 * Generate an access token for authenticated requests
 */
export function generateAccessToken(payload: {
  userId: string
  email: string
  role: string
}): string {
  const tokenPayload: AccessTokenPayload = {
    userId: payload.userId,
    email: payload.email,
    role: payload.role,
  }

  const options: SignOptions = {
    subject: payload.userId,
    expiresIn: getAccessTokenExpiry() as string | number,
    algorithm: 'HS256',
  }

  return jwt.sign(tokenPayload, getJwtSecret(), options)
}

/**
 * Generate a refresh token for obtaining new access tokens
 */
export function generateRefreshToken(payload: {
  userId: string
  tokenVersion?: number
}): string {
  const tokenPayload: RefreshTokenPayload = {
    userId: payload.userId,
    tokenVersion: payload.tokenVersion,
  }

  const options: SignOptions = {
    subject: payload.userId,
    expiresIn: getRefreshTokenExpiry() as string | number,
    algorithm: 'HS256',
  }

  return jwt.sign(tokenPayload, getJwtSecret(), options)
}

/**
 * Verify and decode an access token
 */
export function verifyAccessToken(token: string): AccessTokenPayload {
  try {
    const decoded = jwt.verify(token, getJwtSecret(), {
      algorithms: ['HS256'],
    }) as AccessTokenPayload

    if (!decoded.userId || !decoded.email || !decoded.role) {
      throw new Error('Invalid access token payload')
    }

    return decoded
  } catch (error) {
    if (error instanceof jwt.TokenExpiredError) {
      throw new Error('Access token expired')
    }
    if (error instanceof jwt.JsonWebTokenError) {
      throw new Error('Invalid access token')
    }
    throw error
  }
}

/**
 * Verify and decode a refresh token
 */
export function verifyRefreshToken(token: string): RefreshTokenPayload {
  try {
    const decoded = jwt.verify(token, getJwtSecret(), {
      algorithms: ['HS256'],
    }) as RefreshTokenPayload

    if (!decoded.userId) {
      throw new Error('Invalid refresh token payload')
    }

    return decoded
  } catch (error) {
    if (error instanceof jwt.TokenExpiredError) {
      throw new Error('Refresh token expired')
    }
    if (error instanceof jwt.JsonWebTokenError) {
      throw new Error('Invalid refresh token')
    }
    throw error
  }
}

/**
 * Decode a token without verification (for debugging/logging)
 */
export function decodeToken(token: string): JwtPayload | null {
  try {
    return jwt.decode(token) as JwtPayload
  } catch {
    return null
  }
}

/**
 * Extract token from Authorization header
 */
export function extractBearerToken(
  authHeader: string | string[] | undefined
): string | null {
  const header = Array.isArray(authHeader) ? authHeader[0] : authHeader
  if (!header) return null

  const [scheme, token] = header.trim().split(/\s+/, 2)
  if (!scheme || !token || scheme.toLowerCase() !== 'bearer') return null

  return token
}

// Made with Bob
