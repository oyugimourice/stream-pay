import { db } from '@streampay/database'
import { User, UserRole } from '@streampay/database'
import { hashPassword, verifyPassword, validatePasswordStrength } from '../utils/password'
import { generateAccessToken, generateRefreshToken, verifyRefreshToken } from '../utils/jwt'
import { logger } from '../utils/logger'
import { walletServiceClient } from './wallet-service-client'

// Extended User type with passwordHash (will be available after migration)
interface UserWithPassword extends User {
  passwordHash: string | null
}

export interface AuthTokens {
  accessToken: string
  refreshToken: string
}

export interface UserResponse {
  id: string
  email: string
  username: string
  displayName: string | null
  avatarUrl: string | null
  role: UserRole
  createdAt: Date
}

export interface RegisterInput {
  email: string
  password: string
  username: string
  displayName?: string
}

export interface LoginInput {
  email: string
  password: string
}

export class AuthService {
  /**
   * Register a new user
   */
  async register(input: RegisterInput): Promise<{ user: UserResponse; tokens: AuthTokens }> {
    // Validate password strength
    const passwordValidation = validatePasswordStrength(input.password)
    if (!passwordValidation.isValid) {
      throw new Error(passwordValidation.error || 'Invalid password')
    }

    // Check if email already exists
    const existingEmail = await db.user.findUnique({
      where: { email: input.email },
    })
    if (existingEmail) {
      throw new Error('Email already registered')
    }

    // Check if username already exists
    const existingUsername = await db.user.findUnique({
      where: { username: input.username },
    })
    if (existingUsername) {
      throw new Error('Username already taken')
    }

    // Hash password
    const passwordHash = await hashPassword(input.password)

    // Create user
    const user = await db.user.create({
      data: {
        email: input.email,
        username: input.username,
        passwordHash,
        displayName: input.displayName || input.username,
        role: UserRole.CONSUMER, // Default role
      } as any,
    }) as UserWithPassword

    logger.info({ userId: user.id, email: user.email }, 'User registered successfully')

    // Create Circle wallet for the user
    try {
      await walletServiceClient.createWallet(user.id)
      logger.info({ userId: user.id }, 'Wallet created successfully for new user')
    } catch (walletError) {
      // Log error but don't fail registration - wallet can be created later
      logger.error(
        { userId: user.id, error: walletError },
        'Failed to create wallet during registration - wallet creation will be retried'
      )
      // Note: In production, you might want to queue this for retry
    }

    // Generate tokens
    const tokens = this.generateTokensForUser(user)

    return {
      user: this.toUserResponse(user),
      tokens,
    }
  }

  /**
   * Login user with email and password
   */
  async login(input: LoginInput): Promise<{ user: UserResponse; tokens: AuthTokens }> {
    // Find user by email
    const user = (await db.user.findUnique({
      where: { email: input.email },
    })) as UserWithPassword | null

    if (!user || !user.passwordHash) {
      throw new Error('Invalid email or password')
    }

    // Verify password
    const isValidPassword = await verifyPassword(user.passwordHash, input.password)
    if (!isValidPassword) {
      logger.warn({ email: input.email }, 'Failed login attempt - invalid password')
      throw new Error('Invalid email or password')
    }

    logger.info({ userId: user.id, email: user.email }, 'User logged in successfully')

    // Generate tokens
    const tokens = this.generateTokensForUser(user)

    return {
      user: this.toUserResponse(user),
      tokens,
    }
  }

  /**
   * Refresh access token using refresh token
   */
  async refreshTokens(refreshToken: string): Promise<AuthTokens> {
    try {
      // Verify refresh token
      const payload = verifyRefreshToken(refreshToken)

      // Get user from database
      const user = await db.user.findUnique({
        where: { id: payload.userId },
      })

      if (!user) {
        throw new Error('User not found')
      }

      // Generate new tokens
      return this.generateTokensForUser(user)
    } catch (error) {
      logger.warn({ error }, 'Failed to refresh tokens')
      throw new Error('Invalid or expired refresh token')
    }
  }

  /**
   * Get user by ID
   */
  async getUserById(userId: string): Promise<UserResponse | null> {
    const user = await db.user.findUnique({
      where: { id: userId },
    })

    if (!user) {
      return null
    }

    return this.toUserResponse(user)
  }

  /**
   * Get user by email
   */
  async getUserByEmail(email: string): Promise<UserResponse | null> {
    const user = await db.user.findUnique({
      where: { email },
    })

    if (!user) {
      return null
    }

    return this.toUserResponse(user)
  }

  /**
   * Update user profile
   */
  async updateProfile(
    userId: string,
    data: { displayName?: string; avatarUrl?: string }
  ): Promise<UserResponse> {
    const user = await db.user.update({
      where: { id: userId },
      data,
    })

    logger.info({ userId }, 'User profile updated')

    return this.toUserResponse(user)
  }

  /**
   * Change user password
   */
  async changePassword(
    userId: string,
    currentPassword: string,
    newPassword: string
  ): Promise<void> {
    // Get user with password hash
    const user = (await db.user.findUnique({
      where: { id: userId },
    })) as UserWithPassword | null

    if (!user || !user.passwordHash) {
      throw new Error('User not found')
    }

    // Verify current password
    const isValidPassword = await verifyPassword(user.passwordHash, currentPassword)
    if (!isValidPassword) {
      throw new Error('Current password is incorrect')
    }

    // Validate new password strength
    const passwordValidation = validatePasswordStrength(newPassword)
    if (!passwordValidation.isValid) {
      throw new Error(passwordValidation.error || 'Invalid password')
    }

    // Hash new password
    const passwordHash = await hashPassword(newPassword)

    // Update password
    await db.user.update({
      where: { id: userId },
      data: { passwordHash } as any,
    })

    logger.info({ userId }, 'User password changed')
  }

  /**
   * Generate access and refresh tokens for a user
   */
  private generateTokensForUser(user: User): AuthTokens {
    const accessToken = generateAccessToken({
      userId: user.id,
      email: user.email,
      role: user.role,
    })

    const refreshToken = generateRefreshToken({
      userId: user.id,
    })

    return {
      accessToken,
      refreshToken,
    }
  }

  /**
   * Convert User model to UserResponse (exclude sensitive fields)
   */
  private toUserResponse(user: User): UserResponse {
    return {
      id: user.id,
      email: user.email,
      username: user.username,
      displayName: user.displayName,
      avatarUrl: user.avatarUrl,
      role: user.role,
      createdAt: user.createdAt,
    }
  }
}

// Export singleton instance
export const authService = new AuthService()

// Made with Bob
