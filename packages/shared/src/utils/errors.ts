/**
 * Error utilities
 * Custom error classes and error handling utilities
 */

import { ERROR_CODES, HTTP_STATUS } from '../constants'
import type { ApiError } from '../types/api'

/**
 * Base application error class
 */
export class AppError extends Error {
  public readonly code: string
  public readonly statusCode: number
  public readonly details?: any
  public readonly isOperational: boolean

  constructor(
    code: string,
    message: string,
    statusCode: number = HTTP_STATUS.INTERNAL_SERVER_ERROR,
    details?: any,
    isOperational: boolean = true
  ) {
    super(message)
    this.name = this.constructor.name
    this.code = code
    this.statusCode = statusCode
    this.details = details
    this.isOperational = isOperational

    // Maintains proper stack trace for where our error was thrown
    Error.captureStackTrace(this, this.constructor)
  }

  /**
   * Convert error to API error format
   */
  toApiError(): ApiError {
    return {
      code: this.code,
      message: this.message,
      details: this.details
    }
  }

  /**
   * Convert error to JSON
   */
  toJSON() {
    return {
      name: this.name,
      code: this.code,
      message: this.message,
      statusCode: this.statusCode,
      details: this.details,
      stack: this.stack
    }
  }
}

/**
 * Authentication error
 */
export class AuthenticationError extends AppError {
  constructor(message: string = 'Authentication failed', details?: any) {
    super(
      ERROR_CODES.UNAUTHORIZED,
      message,
      HTTP_STATUS.UNAUTHORIZED,
      details
    )
  }
}

/**
 * Authorization error (forbidden)
 */
export class AuthorizationError extends AppError {
  constructor(message: string = 'Access forbidden', details?: any) {
    super(
      ERROR_CODES.FORBIDDEN,
      message,
      HTTP_STATUS.FORBIDDEN,
      details
    )
  }
}

/**
 * Validation error
 */
export class ValidationError extends AppError {
  constructor(message: string = 'Validation failed', details?: any) {
    super(
      ERROR_CODES.VALIDATION_ERROR,
      message,
      HTTP_STATUS.BAD_REQUEST,
      details
    )
  }
}

/**
 * Not found error
 */
export class NotFoundError extends AppError {
  constructor(resource: string = 'Resource', details?: any) {
    super(
      ERROR_CODES.USER_NOT_FOUND, // Generic not found code
      `${resource} not found`,
      HTTP_STATUS.NOT_FOUND,
      details
    )
  }
}

/**
 * Conflict error
 */
export class ConflictError extends AppError {
  constructor(message: string = 'Resource already exists', details?: any) {
    super(
      ERROR_CODES.USER_ALREADY_EXISTS, // Generic conflict code
      message,
      HTTP_STATUS.CONFLICT,
      details
    )
  }
}

/**
 * Payment error
 */
export class PaymentError extends AppError {
  constructor(message: string = 'Payment failed', code?: string, details?: any) {
    super(
      code || ERROR_CODES.PAYMENT_FAILED,
      message,
      HTTP_STATUS.BAD_REQUEST,
      details
    )
  }
}

/**
 * Insufficient balance error
 */
export class InsufficientBalanceError extends PaymentError {
  constructor(message: string = 'Insufficient balance', details?: any) {
    super(message, ERROR_CODES.INSUFFICIENT_BALANCE, details)
  }
}

/**
 * Rate limit error
 */
export class RateLimitError extends AppError {
  constructor(message: string = 'Rate limit exceeded', details?: any) {
    super(
      ERROR_CODES.RATE_LIMIT_EXCEEDED,
      message,
      HTTP_STATUS.TOO_MANY_REQUESTS,
      details
    )
  }
}

/**
 * External service error
 */
export class ExternalServiceError extends AppError {
  constructor(
    service: string,
    message: string = 'External service error',
    details?: any
  ) {
    super(
      ERROR_CODES.EXTERNAL_SERVICE_ERROR,
      `${service}: ${message}`,
      HTTP_STATUS.SERVICE_UNAVAILABLE,
      details
    )
  }
}

/**
 * Database error
 */
export class DatabaseError extends AppError {
  constructor(message: string = 'Database error', details?: any) {
    super(
      ERROR_CODES.DATABASE_ERROR,
      message,
      HTTP_STATUS.INTERNAL_SERVER_ERROR,
      details,
      false // Not operational - indicates a system issue
    )
  }
}

/**
 * WebSocket error
 */
export class WebSocketError extends AppError {
  constructor(message: string = 'WebSocket error', code?: string, details?: any) {
    super(
      code || ERROR_CODES.WS_CONNECTION_FAILED,
      message,
      HTTP_STATUS.BAD_REQUEST,
      details
    )
  }
}

/**
 * Session error
 */
export class SessionError extends AppError {
  constructor(message: string = 'Session error', code?: string, details?: any) {
    super(
      code || ERROR_CODES.SESSION_NOT_FOUND,
      message,
      HTTP_STATUS.BAD_REQUEST,
      details
    )
  }
}

/**
 * Feed error
 */
export class FeedError extends AppError {
  constructor(message: string = 'Feed error', code?: string, details?: any) {
    super(
      code || ERROR_CODES.FEED_NOT_FOUND,
      message,
      HTTP_STATUS.BAD_REQUEST,
      details
    )
  }
}

/**
 * Wallet error
 */
export class WalletError extends AppError {
  constructor(message: string = 'Wallet error', code?: string, details?: any) {
    super(
      code || ERROR_CODES.WALLET_NOT_FOUND,
      message,
      HTTP_STATUS.BAD_REQUEST,
      details
    )
  }
}

/**
 * Create error from code
 * @param code - Error code
 * @param message - Error message
 * @param statusCode - HTTP status code
 * @param details - Additional error details
 * @returns AppError instance
 */
export function createError(
  code: string,
  message: string,
  statusCode?: number,
  details?: any
): AppError {
  return new AppError(code, message, statusCode, details)
}

/**
 * Create error from error code constant
 * @param errorCode - Error code from ERROR_CODES
 * @param message - Custom error message (optional)
 * @param details - Additional error details
 * @returns AppError instance
 */
export function createErrorFromCode(
  errorCode: keyof typeof ERROR_CODES,
  message?: string,
  details?: any
): AppError {
  const code = ERROR_CODES[errorCode]
  const defaultMessage = getDefaultMessageForCode(errorCode)
  const statusCode = getStatusCodeForErrorCode(errorCode)

  return new AppError(
    code,
    message || defaultMessage,
    statusCode,
    details
  )
}

/**
 * Get default message for error code
 */
function getDefaultMessageForCode(errorCode: keyof typeof ERROR_CODES): string {
  const messages: Record<string, string> = {
    INVALID_CREDENTIALS: 'Invalid credentials',
    TOKEN_EXPIRED: 'Token has expired',
    TOKEN_INVALID: 'Invalid token',
    UNAUTHORIZED: 'Unauthorized access',
    FORBIDDEN: 'Access forbidden',
    USER_NOT_FOUND: 'User not found',
    USER_ALREADY_EXISTS: 'User already exists',
    FEED_NOT_FOUND: 'Feed not found',
    FEED_INACTIVE: 'Feed is inactive',
    SESSION_NOT_FOUND: 'Session not found',
    SESSION_INVALID: 'Invalid session',
    INSUFFICIENT_BALANCE: 'Insufficient balance',
    PAYMENT_FAILED: 'Payment failed',
    VALIDATION_ERROR: 'Validation error',
    INTERNAL_SERVER_ERROR: 'Internal server error'
  }

  return messages[errorCode] || 'An error occurred'
}

/**
 * Get HTTP status code for error code
 */
function getStatusCodeForErrorCode(errorCode: keyof typeof ERROR_CODES): number {
  const code = ERROR_CODES[errorCode]

  // Auth errors (1xxx)
  if (code.startsWith('AUTH_')) {
    return code === ERROR_CODES.FORBIDDEN
      ? HTTP_STATUS.FORBIDDEN
      : HTTP_STATUS.UNAUTHORIZED
  }

  // User errors (2xxx)
  if (code.startsWith('USER_')) {
    return code === ERROR_CODES.USER_NOT_FOUND
      ? HTTP_STATUS.NOT_FOUND
      : code === ERROR_CODES.USER_ALREADY_EXISTS
      ? HTTP_STATUS.CONFLICT
      : HTTP_STATUS.BAD_REQUEST
  }

  // Feed errors (3xxx)
  if (code.startsWith('FEED_')) {
    return code === ERROR_CODES.FEED_NOT_FOUND
      ? HTTP_STATUS.NOT_FOUND
      : HTTP_STATUS.BAD_REQUEST
  }

  // Session errors (4xxx)
  if (code.startsWith('SESSION_')) {
    return code === ERROR_CODES.SESSION_NOT_FOUND
      ? HTTP_STATUS.NOT_FOUND
      : HTTP_STATUS.BAD_REQUEST
  }

  // Payment errors (5xxx)
  if (code.startsWith('PAYMENT_')) {
    return HTTP_STATUS.BAD_REQUEST
  }

  // Wallet errors (6xxx)
  if (code.startsWith('WALLET_')) {
    return code === ERROR_CODES.WALLET_NOT_FOUND
      ? HTTP_STATUS.NOT_FOUND
      : HTTP_STATUS.BAD_REQUEST
  }

  // Validation errors (7xxx)
  if (code.startsWith('VALIDATION_')) {
    return HTTP_STATUS.BAD_REQUEST
  }

  // WebSocket errors (8xxx)
  if (code.startsWith('WS_')) {
    return code === ERROR_CODES.WS_RATE_LIMIT_EXCEEDED
      ? HTTP_STATUS.TOO_MANY_REQUESTS
      : HTTP_STATUS.BAD_REQUEST
  }

  // System errors (9xxx)
  if (code.startsWith('SYSTEM_')) {
    return code === ERROR_CODES.SERVICE_UNAVAILABLE
      ? HTTP_STATUS.SERVICE_UNAVAILABLE
      : code === ERROR_CODES.RATE_LIMIT_EXCEEDED
      ? HTTP_STATUS.TOO_MANY_REQUESTS
      : HTTP_STATUS.INTERNAL_SERVER_ERROR
  }

  return HTTP_STATUS.INTERNAL_SERVER_ERROR
}

/**
 * Check if error is an AppError
 */
export function isAppError(error: any): error is AppError {
  return error instanceof AppError
}

/**
 * Check if error is operational (expected error)
 */
export function isOperationalError(error: any): boolean {
  if (isAppError(error)) {
    return error.isOperational
  }
  return false
}

/**
 * Extract error message from any error type
 */
export function getErrorMessage(error: unknown): string {
  if (error instanceof Error) {
    return error.message
  }

  if (typeof error === 'string') {
    return error
  }

  if (error && typeof error === 'object' && 'message' in error) {
    return String(error.message)
  }

  return 'An unknown error occurred'
}

/**
 * Extract error code from any error type
 */
export function getErrorCode(error: unknown): string {
  if (isAppError(error)) {
    return error.code
  }

  if (error && typeof error === 'object' && 'code' in error) {
    return String(error.code)
  }

  return ERROR_CODES.INTERNAL_SERVER_ERROR
}

/**
 * Convert any error to AppError
 */
export function toAppError(error: unknown): AppError {
  if (isAppError(error)) {
    return error
  }

  const message = getErrorMessage(error)
  const code = getErrorCode(error)

  return new AppError(
    code,
    message,
    HTTP_STATUS.INTERNAL_SERVER_ERROR,
    error,
    false
  )
}

/**
 * Format error for logging
 */
export function formatErrorForLogging(error: unknown): Record<string, any> {
  if (isAppError(error)) {
    return {
      name: error.name,
      code: error.code,
      message: error.message,
      statusCode: error.statusCode,
      details: error.details,
      stack: error.stack,
      isOperational: error.isOperational
    }
  }

  if (error instanceof Error) {
    return {
      name: error.name,
      message: error.message,
      stack: error.stack
    }
  }

  return {
    error: String(error)
  }
}

/**
 * Wrap async function with error handling
 */
export function wrapAsync<T extends (...args: any[]) => Promise<any>>(
  fn: T
): T {
  return (async (...args: any[]) => {
    try {
      return await fn(...args)
    } catch (error) {
      throw toAppError(error)
    }
  }) as T
}

/**
 * Error handler middleware helper
 */
export function handleError(error: unknown): {
  statusCode: number
  body: ApiError
} {
  const appError = toAppError(error)

  return {
    statusCode: appError.statusCode,
    body: appError.toApiError()
  }
}

// Made with Bob
