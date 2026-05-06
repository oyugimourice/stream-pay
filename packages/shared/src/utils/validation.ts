/**
 * Validation utilities
 * Functions for validating various data types and formats
 */

import {
  VALIDATION_PATTERNS,
  MIN_USDC_AMOUNT,
  MAX_USDC_AMOUNT,
  FEED_CONFIG,
  MIN_LIMIT,
  MAX_LIMIT
} from '../constants'

/**
 * Validation result interface
 */
export interface ValidationResult {
  valid: boolean
  error?: string
}

/**
 * Validate email address
 * @param email - Email address to validate
 * @returns Validation result
 * @example
 * isValidEmail('user@example.com') // true
 * isValidEmail('invalid-email') // false
 */
export function isValidEmail(email: string): boolean {
  if (!email || typeof email !== 'string') {
    return false
  }

  return VALIDATION_PATTERNS.EMAIL.test(email.trim())
}

/**
 * Validate email with detailed result
 * @param email - Email address to validate
 * @returns Validation result with error message
 */
export function validateEmail(email: string): ValidationResult {
  if (!email) {
    return { valid: false, error: 'Email is required' }
  }

  if (typeof email !== 'string') {
    return { valid: false, error: 'Email must be a string' }
  }

  const trimmed = email.trim()

  if (trimmed.length === 0) {
    return { valid: false, error: 'Email cannot be empty' }
  }

  if (trimmed.length > 255) {
    return { valid: false, error: 'Email is too long (max 255 characters)' }
  }

  if (!VALIDATION_PATTERNS.EMAIL.test(trimmed)) {
    return { valid: false, error: 'Invalid email format' }
  }

  return { valid: true }
}

/**
 * Validate username
 * @param username - Username to validate
 * @returns True if valid
 * @example
 * isValidUsername('john_doe') // true
 * isValidUsername('ab') // false (too short)
 */
export function isValidUsername(username: string): boolean {
  if (!username || typeof username !== 'string') {
    return false
  }

  return VALIDATION_PATTERNS.USERNAME.test(username)
}

/**
 * Validate username with detailed result
 * @param username - Username to validate
 * @returns Validation result with error message
 */
export function validateUsername(username: string): ValidationResult {
  if (!username) {
    return { valid: false, error: 'Username is required' }
  }

  if (typeof username !== 'string') {
    return { valid: false, error: 'Username must be a string' }
  }

  if (username.length < 3) {
    return { valid: false, error: 'Username must be at least 3 characters' }
  }

  if (username.length > 30) {
    return { valid: false, error: 'Username must be at most 30 characters' }
  }

  if (!VALIDATION_PATTERNS.USERNAME.test(username)) {
    return {
      valid: false,
      error: 'Username can only contain letters, numbers, underscores, and hyphens'
    }
  }

  return { valid: true }
}

/**
 * Validate Arc blockchain address
 * @param address - Blockchain address to validate
 * @returns True if valid
 * @example
 * isValidArcAddress('0x1234567890abcdef1234567890abcdef12345678') // true
 */
export function isValidArcAddress(address: string): boolean {
  if (!address || typeof address !== 'string') {
    return false
  }

  return VALIDATION_PATTERNS.ARC_ADDRESS.test(address)
}

/**
 * Validate Arc address with detailed result
 * @param address - Blockchain address to validate
 * @returns Validation result with error message
 */
export function validateArcAddress(address: string): ValidationResult {
  if (!address) {
    return { valid: false, error: 'Address is required' }
  }

  if (typeof address !== 'string') {
    return { valid: false, error: 'Address must be a string' }
  }

  if (!VALIDATION_PATTERNS.ARC_ADDRESS.test(address)) {
    return { valid: false, error: 'Invalid Arc blockchain address format' }
  }

  return { valid: true }
}

/**
 * Validate USDC amount
 * @param amount - Amount to validate (string or number)
 * @returns True if valid
 * @example
 * isValidAmount('1.234567') // true
 * isValidAmount('1.2345678') // false (too many decimals)
 */
export function isValidAmount(amount: string | number): boolean {
  if (amount === null || amount === undefined) {
    return false
  }

  const amountStr = typeof amount === 'number' ? amount.toString() : amount

  if (!VALIDATION_PATTERNS.USDC_AMOUNT.test(amountStr)) {
    return false
  }

  const numAmount = parseFloat(amountStr)

  if (isNaN(numAmount) || numAmount < 0) {
    return false
  }

  return true
}

/**
 * Validate USDC amount with detailed result
 * @param amount - Amount to validate
 * @param min - Minimum amount (default: MIN_USDC_AMOUNT)
 * @param max - Maximum amount (default: MAX_USDC_AMOUNT)
 * @returns Validation result with error message
 */
export function validateAmount(
  amount: string | number,
  min: string = MIN_USDC_AMOUNT,
  max: string = MAX_USDC_AMOUNT
): ValidationResult {
  if (amount === null || amount === undefined) {
    return { valid: false, error: 'Amount is required' }
  }

  const amountStr = typeof amount === 'number' ? amount.toString() : amount

  if (!VALIDATION_PATTERNS.USDC_AMOUNT.test(amountStr)) {
    return { valid: false, error: 'Invalid amount format (max 6 decimals)' }
  }

  const numAmount = parseFloat(amountStr)

  if (isNaN(numAmount)) {
    return { valid: false, error: 'Amount must be a valid number' }
  }

  if (numAmount < 0) {
    return { valid: false, error: 'Amount cannot be negative' }
  }

  const minAmount = parseFloat(min)
  const maxAmount = parseFloat(max)

  if (numAmount < minAmount) {
    return { valid: false, error: `Amount must be at least ${min} USDC` }
  }

  if (numAmount > maxAmount) {
    return { valid: false, error: `Amount cannot exceed ${max} USDC` }
  }

  return { valid: true }
}

/**
 * Validate URL
 * @param url - URL to validate
 * @returns True if valid
 * @example
 * isValidUrl('https://example.com') // true
 * isValidUrl('not-a-url') // false
 */
export function isValidUrl(url: string): boolean {
  if (!url || typeof url !== 'string') {
    return false
  }

  try {
    const urlObj = new URL(url)
    return urlObj.protocol === 'http:' || urlObj.protocol === 'https:'
  } catch {
    return false
  }
}

/**
 * Validate URL with detailed result
 * @param url - URL to validate
 * @param requireHttps - Whether to require HTTPS (default: false)
 * @returns Validation result with error message
 */
export function validateUrl(
  url: string,
  requireHttps: boolean = false
): ValidationResult {
  if (!url) {
    return { valid: false, error: 'URL is required' }
  }

  if (typeof url !== 'string') {
    return { valid: false, error: 'URL must be a string' }
  }

  try {
    const urlObj = new URL(url)

    if (requireHttps && urlObj.protocol !== 'https:') {
      return { valid: false, error: 'URL must use HTTPS protocol' }
    }

    if (urlObj.protocol !== 'http:' && urlObj.protocol !== 'https:') {
      return { valid: false, error: 'URL must use HTTP or HTTPS protocol' }
    }

    return { valid: true }
  } catch {
    return { valid: false, error: 'Invalid URL format' }
  }
}

/**
 * Validate UUID v4
 * @param uuid - UUID to validate
 * @returns True if valid
 * @example
 * isValidUUID('550e8400-e29b-41d4-a716-446655440000') // true
 */
export function isValidUUID(uuid: string): boolean {
  if (!uuid || typeof uuid !== 'string') {
    return false
  }

  return VALIDATION_PATTERNS.UUID.test(uuid)
}

/**
 * Validate slug (URL-friendly string)
 * @param slug - Slug to validate
 * @returns True if valid
 * @example
 * isValidSlug('my-feed-slug') // true
 * isValidSlug('My Feed Slug') // false
 */
export function isValidSlug(slug: string): boolean {
  if (!slug || typeof slug !== 'string') {
    return false
  }

  return VALIDATION_PATTERNS.SLUG.test(slug)
}

/**
 * Validate slug with detailed result
 * @param slug - Slug to validate
 * @returns Validation result with error message
 */
export function validateSlug(slug: string): ValidationResult {
  if (!slug) {
    return { valid: false, error: 'Slug is required' }
  }

  if (typeof slug !== 'string') {
    return { valid: false, error: 'Slug must be a string' }
  }

  if (slug.length < 3) {
    return { valid: false, error: 'Slug must be at least 3 characters' }
  }

  if (slug.length > FEED_CONFIG.MAX_SLUG_LENGTH) {
    return {
      valid: false,
      error: `Slug must be at most ${FEED_CONFIG.MAX_SLUG_LENGTH} characters`
    }
  }

  if (!VALIDATION_PATTERNS.SLUG.test(slug)) {
    return {
      valid: false,
      error: 'Slug can only contain lowercase letters, numbers, and hyphens'
    }
  }

  return { valid: true }
}

/**
 * Validate password strength
 * @param password - Password to validate
 * @param minLength - Minimum length (default: 8)
 * @returns Validation result with error message
 */
export function validatePassword(
  password: string,
  minLength: number = 8
): ValidationResult {
  if (!password) {
    return { valid: false, error: 'Password is required' }
  }

  if (typeof password !== 'string') {
    return { valid: false, error: 'Password must be a string' }
  }

  if (password.length < minLength) {
    return {
      valid: false,
      error: `Password must be at least ${minLength} characters`
    }
  }

  if (password.length > 128) {
    return { valid: false, error: 'Password is too long (max 128 characters)' }
  }

  // Check for at least one uppercase letter
  if (!/[A-Z]/.test(password)) {
    return {
      valid: false,
      error: 'Password must contain at least one uppercase letter'
    }
  }

  // Check for at least one lowercase letter
  if (!/[a-z]/.test(password)) {
    return {
      valid: false,
      error: 'Password must contain at least one lowercase letter'
    }
  }

  // Check for at least one number
  if (!/\d/.test(password)) {
    return { valid: false, error: 'Password must contain at least one number' }
  }

  return { valid: true }
}

/**
 * Validate pagination parameters
 * @param page - Page number
 * @param limit - Items per page
 * @returns Validation result with error message
 */
export function validatePagination(
  page: number,
  limit: number
): ValidationResult {
  if (!Number.isInteger(page) || page < 1) {
    return { valid: false, error: 'Page must be a positive integer' }
  }

  if (!Number.isInteger(limit) || limit < MIN_LIMIT || limit > MAX_LIMIT) {
    return {
      valid: false,
      error: `Limit must be between ${MIN_LIMIT} and ${MAX_LIMIT}`
    }
  }

  return { valid: true }
}

/**
 * Validate tick interval
 * @param intervalMs - Interval in milliseconds
 * @returns Validation result with error message
 */
export function validateTickInterval(intervalMs: number): ValidationResult {
  if (!Number.isInteger(intervalMs) || intervalMs < 0) {
    return { valid: false, error: 'Tick interval must be a positive integer' }
  }

  if (intervalMs < FEED_CONFIG.MIN_TICK_INTERVAL_MS) {
    return {
      valid: false,
      error: `Tick interval must be at least ${FEED_CONFIG.MIN_TICK_INTERVAL_MS}ms`
    }
  }

  if (intervalMs > FEED_CONFIG.MAX_TICK_INTERVAL_MS) {
    return {
      valid: false,
      error: `Tick interval cannot exceed ${FEED_CONFIG.MAX_TICK_INTERVAL_MS}ms`
    }
  }

  return { valid: true }
}

/**
 * Validate feed name
 * @param name - Feed name
 * @returns Validation result with error message
 */
export function validateFeedName(name: string): ValidationResult {
  if (!name) {
    return { valid: false, error: 'Feed name is required' }
  }

  if (typeof name !== 'string') {
    return { valid: false, error: 'Feed name must be a string' }
  }

  const trimmed = name.trim()

  if (trimmed.length === 0) {
    return { valid: false, error: 'Feed name cannot be empty' }
  }

  if (trimmed.length > FEED_CONFIG.MAX_FEED_NAME_LENGTH) {
    return {
      valid: false,
      error: `Feed name must be at most ${FEED_CONFIG.MAX_FEED_NAME_LENGTH} characters`
    }
  }

  return { valid: true }
}

/**
 * Validate feed description
 * @param description - Feed description
 * @returns Validation result with error message
 */
export function validateFeedDescription(description: string): ValidationResult {
  if (!description) {
    return { valid: false, error: 'Feed description is required' }
  }

  if (typeof description !== 'string') {
    return { valid: false, error: 'Feed description must be a string' }
  }

  const trimmed = description.trim()

  if (trimmed.length === 0) {
    return { valid: false, error: 'Feed description cannot be empty' }
  }

  if (trimmed.length > FEED_CONFIG.MAX_FEED_DESCRIPTION_LENGTH) {
    return {
      valid: false,
      error: `Feed description must be at most ${FEED_CONFIG.MAX_FEED_DESCRIPTION_LENGTH} characters`
    }
  }

  return { valid: true }
}

/**
 * Sanitize string input (remove dangerous characters)
 * @param input - Input string
 * @returns Sanitized string
 */
export function sanitizeString(input: string): string {
  if (!input || typeof input !== 'string') {
    return ''
  }

  // Remove null bytes and control characters
  return input.replace(/[\x00-\x1F\x7F]/g, '').trim()
}

/**
 * Validate and sanitize object keys
 * @param obj - Object to validate
 * @param allowedKeys - Array of allowed keys
 * @returns Validation result with error message
 */
export function validateObjectKeys(
  obj: Record<string, any>,
  allowedKeys: string[]
): ValidationResult {
  if (!obj || typeof obj !== 'object') {
    return { valid: false, error: 'Input must be an object' }
  }

  const keys = Object.keys(obj)
  const invalidKeys = keys.filter((key) => !allowedKeys.includes(key))

  if (invalidKeys.length > 0) {
    return {
      valid: false,
      error: `Invalid keys: ${invalidKeys.join(', ')}`
    }
  }

  return { valid: true }
}

// Made with Bob
