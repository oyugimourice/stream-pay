import { createHash, timingSafeEqual } from 'crypto'
import { IncomingMessage } from 'http'
import { NextFunction, Request, Response } from 'express'
import jwt, { JwtPayload } from 'jsonwebtoken'
import { ApiKey, User, db } from '@streampay/database'
import { verifyAccessToken } from '../utils/jwt'

const SESSION_TOKEN_TTL_SECONDS = 10 * 60

export interface AuthenticatedUser {
  id: string
  email: string
  username: string
  role: User['role']
}

export interface AuthenticatedRequest extends Request {
  user?: AuthenticatedUser
}

export interface StreamSessionTokenPayload extends JwtPayload {
  purpose: 'stream_session'
  sessionId: string
  userId: string
  feedId: string
}

export interface AuthenticatedApiKey {
  apiKey: ApiKey
  user: AuthenticatedUser
}

function getJwtSecret(): string {
  const secret = process.env.GATEWAY_JWT_SECRET
  if (!secret || secret.length < 32) {
    throw new Error('GATEWAY_JWT_SECRET must be set to at least 32 characters')
  }
  return secret
}

function extractBearerToken(value: string | string[] | undefined): string | null {
  const header = Array.isArray(value) ? value[0] : value
  if (!header) return null

  const [scheme, token] = header.trim().split(/\s+/, 2)
  if (!scheme || !token || scheme.toLowerCase() !== 'bearer') return null
  return token
}

export function extractWebSocketBearerToken(req: IncomingMessage): string | null {
  const authorizationToken = extractBearerToken(req.headers.authorization)
  if (authorizationToken) return authorizationToken

  const protocolToken = extractBearerToken(req.headers['sec-websocket-protocol'])
  if (protocolToken) return protocolToken

  return null
}

function getUserIdFromJwt(token: string): string | null {
  const payload = jwt.verify(token, getJwtSecret()) as JwtPayload | string
  if (typeof payload === 'string') return null

  const userId = payload.sub ?? payload.userId
  return typeof userId === 'string' && userId.length > 0 ? userId : null
}

function toAuthenticatedUser(user: User): AuthenticatedUser {
  return {
    id: user.id,
    email: user.email,
    username: user.username,
    role: user.role,
  }
}

export async function requireAuth(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const token = extractBearerToken(req.headers.authorization)
    if (!token) {
      res.status(401).json({
        success: false,
        error: 'Missing bearer token'
      })
      return
    }

    // Try to verify as JWT access token first
    try {
      const payload = verifyAccessToken(token)
      const user = await db.user.findUnique({ where: { id: payload.userId } })
      
      if (!user) {
        res.status(401).json({
          success: false,
          error: 'User not found'
        })
        return
      }

      req.user = toAuthenticatedUser(user)
      next()
      return
    } catch (jwtError) {
      // If JWT verification fails, try API key authentication
      // This maintains backward compatibility with existing API key auth
      try {
        const userId = getUserIdFromJwt(token)
        if (userId) {
          const user = await db.user.findUnique({ where: { id: userId } })
          if (user) {
            req.user = toAuthenticatedUser(user)
            next()
            return
          }
        }
      } catch {
        // Fall through to error response
      }
    }

    res.status(401).json({
      success: false,
      error: 'Invalid or expired token'
    })
  } catch (error) {
    res.status(401).json({
      success: false,
      error: 'Authentication failed'
    })
  }
}

export function createStreamSessionToken(input: {
  sessionId: string
  userId: string
  feedId: string
}): string {
  return jwt.sign(
    {
      purpose: 'stream_session',
      sessionId: input.sessionId,
      userId: input.userId,
      feedId: input.feedId,
    },
    getJwtSecret(),
    {
      subject: input.userId,
      expiresIn: SESSION_TOKEN_TTL_SECONDS,
    }
  )
}

export function verifyStreamSessionToken(token: string): StreamSessionTokenPayload {
  const payload = jwt.verify(token, getJwtSecret()) as StreamSessionTokenPayload | string
  if (
    typeof payload === 'string' ||
    payload.purpose !== 'stream_session' ||
    !payload.sessionId ||
    !payload.userId ||
    !payload.feedId
  ) {
    throw new Error('Invalid stream session token')
  }

  return payload
}

function hashApiKey(apiKey: string): string {
  return createHash('sha256').update(apiKey).digest('hex')
}

function safeEqual(a: string, b: string): boolean {
  const left = Buffer.from(a)
  const right = Buffer.from(b)
  return left.length === right.length && timingSafeEqual(left, right)
}

function extractApiKey(req: IncomingMessage, url: URL): string | null {
  return (
    extractBearerToken(req.headers.authorization) ??
    extractBearerToken(req.headers['sec-websocket-protocol']) ??
    url.searchParams.get('apiKey')
  )
}

export async function authenticatePublisherRequest(
  req: IncomingMessage,
  url: URL
): Promise<AuthenticatedApiKey> {
  const rawApiKey = extractApiKey(req, url)
  if (!rawApiKey) {
    throw new Error('Publisher API key required')
  }

  const keyHash = hashApiKey(rawApiKey)
  const apiKey = await db.apiKey.findUnique({
    where: { keyHash },
    include: { user: true },
  })

  if (
    !apiKey ||
    !apiKey.isActive ||
    (apiKey.expiresAt && apiKey.expiresAt.getTime() <= Date.now()) ||
    !safeEqual(apiKey.keyHash, keyHash)
  ) {
    throw new Error('Invalid publisher API key')
  }

  await db.apiKey.update({
    where: { id: apiKey.id },
    data: { lastUsedAt: new Date() },
  })

  return {
    apiKey,
    user: toAuthenticatedUser(apiKey.user),
  }
}
