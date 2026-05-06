import { Router, Response } from 'express'
import { authService } from '../services/auth-service'
import { validate, registerSchema, loginSchema, refreshTokenSchema } from '../middleware/validate'
import { requireAuth, AuthenticatedRequest } from '../middleware/auth'
import { logger } from '../utils/logger'

const router = Router()

/**
 * POST /auth/register
 * Register a new user
 */
router.post('/register', validate(registerSchema), async (req, res: Response) => {
  try {
    const { user, tokens } = await authService.register(req.body)

    res.status(201).json({
      success: true,
      data: {
        user,
        accessToken: tokens.accessToken,
        refreshToken: tokens.refreshToken,
      },
    })
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Registration failed'
    
    // Determine appropriate status code
    let statusCode = 500
    if (message.includes('already registered') || message.includes('already taken')) {
      statusCode = 409 // Conflict
    } else if (message.includes('Invalid') || message.includes('must')) {
      statusCode = 400 // Bad Request
    }

    logger.error({ error, body: req.body }, 'Registration failed')
    res.status(statusCode).json({
      success: false,
      error: message,
    })
  }
})

/**
 * POST /auth/login
 * Login with email and password
 */
router.post('/login', validate(loginSchema), async (req, res: Response) => {
  try {
    const { user, tokens } = await authService.login(req.body)

    res.status(200).json({
      success: true,
      data: {
        user,
        accessToken: tokens.accessToken,
        refreshToken: tokens.refreshToken,
      },
    })
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Login failed'
    
    logger.warn({ email: req.body.email }, 'Login failed')
    res.status(401).json({
      success: false,
      error: message,
    })
  }
})

/**
 * POST /auth/refresh
 * Refresh access token using refresh token
 */
router.post('/refresh', validate(refreshTokenSchema), async (req, res: Response) => {
  try {
    const { refreshToken } = req.body
    const tokens = await authService.refreshTokens(refreshToken)

    res.status(200).json({
      success: true,
      data: {
        accessToken: tokens.accessToken,
        refreshToken: tokens.refreshToken,
      },
    })
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Token refresh failed'
    
    logger.warn({ error }, 'Token refresh failed')
    res.status(401).json({
      success: false,
      error: message,
    })
  }
})

/**
 * GET /auth/me
 * Get current authenticated user info
 */
router.get('/me', requireAuth, async (req: AuthenticatedRequest, res: Response) => {
  try {
    if (!req.user) {
      res.status(401).json({
        success: false,
        error: 'Not authenticated',
      })
      return
    }

    const user = await authService.getUserById(req.user.id)
    
    if (!user) {
      res.status(404).json({
        success: false,
        error: 'User not found',
      })
      return
    }

    res.status(200).json({
      success: true,
      data: { user },
    })
  } catch (error) {
    logger.error({ error, userId: req.user?.id }, 'Failed to get user info')
    res.status(500).json({
      success: false,
      error: 'Failed to get user info',
    })
  }
})

/**
 * POST /auth/logout
 * Logout (client-side token removal, optional endpoint)
 */
router.post('/logout', requireAuth, async (req: AuthenticatedRequest, res: Response) => {
  try {
    // In a JWT-based system, logout is typically handled client-side
    // by removing the tokens. This endpoint is here for consistency
    // and can be extended to implement token blacklisting if needed.
    
    logger.info({ userId: req.user?.id }, 'User logged out')
    
    res.status(200).json({
      success: true,
      message: 'Logged out successfully',
    })
  } catch (error) {
    logger.error({ error, userId: req.user?.id }, 'Logout failed')
    res.status(500).json({
      success: false,
      error: 'Logout failed',
    })
  }
})

/**
 * Health check endpoint for auth service
 */
router.get('/health', (req, res: Response) => {
  res.status(200).json({
    success: true,
    service: 'auth',
    timestamp: new Date().toISOString(),
  })
})

export { router as authRoutes }

// Made with Bob
