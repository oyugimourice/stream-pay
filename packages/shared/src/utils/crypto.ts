/**
 * Cryptographic utilities
 * Functions for generating IDs, keys, hashes, and random strings
 */

/**
 * Generate a random UUID v4
 * @returns UUID v4 string
 * @example
 * generateUUID() // '550e8400-e29b-41d4-a716-446655440000'
 */
export function generateUUID(): string {
  // Use crypto.randomUUID if available (Node.js 16.7.0+, modern browsers)
  if (typeof crypto !== 'undefined' && crypto.randomUUID) {
    return crypto.randomUUID()
  }

  // Fallback implementation
  return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, (c) => {
    const r = (Math.random() * 16) | 0
    const v = c === 'x' ? r : (r & 0x3) | 0x8
    return v.toString(16)
  })
}

/**
 * Generate a session ID
 * @returns Session ID string (UUID v4)
 * @example
 * generateSessionId() // 'sess_550e8400e29b41d4a716446655440000'
 */
export function generateSessionId(): string {
  const uuid = generateUUID().replace(/-/g, '')
  return `sess_${uuid}`
}

/**
 * Generate an API key
 * @param prefix - Optional prefix for the key (default: 'sk')
 * @returns API key string
 * @example
 * generateApiKey() // 'sk_1a2b3c4d5e6f7g8h9i0j'
 * generateApiKey('pk') // 'pk_1a2b3c4d5e6f7g8h9i0j'
 */
export function generateApiKey(prefix: string = 'sk'): string {
  const randomPart = generateRandomString(32, 'alphanumeric')
  return `${prefix}_${randomPart}`
}

/**
 * Generate a random string
 * @param length - Length of the string
 * @param charset - Character set to use ('alphanumeric', 'hex', 'base64', 'numeric')
 * @returns Random string
 * @example
 * generateRandomString(16) // 'a1b2c3d4e5f6g7h8'
 * generateRandomString(8, 'numeric') // '12345678'
 */
export function generateRandomString(
  length: number,
  charset: 'alphanumeric' | 'hex' | 'base64' | 'numeric' = 'alphanumeric'
): string {
  const charsets = {
    alphanumeric: 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789',
    hex: '0123456789abcdef',
    base64: 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/',
    numeric: '0123456789'
  }

  const chars = charsets[charset]
  let result = ''

  // Use crypto.getRandomValues if available
  if (typeof crypto !== 'undefined' && crypto.getRandomValues) {
    const randomValues = new Uint8Array(length)
    crypto.getRandomValues(randomValues)

    for (let i = 0; i < length; i++) {
      result += chars[randomValues[i] % chars.length]
    }
  } else {
    // Fallback to Math.random
    for (let i = 0; i < length; i++) {
      result += chars[Math.floor(Math.random() * chars.length)]
    }
  }

  return result
}

/**
 * Generate a random token
 * @param length - Length of the token (default: 32)
 * @returns Random token string
 * @example
 * generateToken() // 'a1b2c3d4e5f6g7h8i9j0k1l2m3n4o5p6'
 */
export function generateToken(length: number = 32): string {
  return generateRandomString(length, 'hex')
}

/**
 * Generate a random numeric code
 * @param length - Length of the code (default: 6)
 * @returns Random numeric code
 * @example
 * generateNumericCode(6) // '123456'
 */
export function generateNumericCode(length: number = 6): string {
  return generateRandomString(length, 'numeric')
}

/**
 * Generate a verification code
 * @param length - Length of the code (default: 6)
 * @returns Verification code
 * @example
 * generateVerificationCode() // '123456'
 */
export function generateVerificationCode(length: number = 6): string {
  return generateNumericCode(length)
}

/**
 * Generate a nonce (number used once)
 * @returns Nonce string
 * @example
 * generateNonce() // '1234567890123456'
 */
export function generateNonce(): string {
  const timestamp = Date.now().toString()
  const random = generateRandomString(8, 'hex')
  return `${timestamp}${random}`
}

/**
 * Hash a string using a simple hash function
 * Note: This is NOT cryptographically secure. Use for non-security purposes only.
 * @param str - String to hash
 * @returns Hash string
 * @example
 * simpleHash('hello') // '5d41402abc4b2a76b9719d911017c592'
 */
export function simpleHash(str: string): string {
  let hash = 0

  for (let i = 0; i < str.length; i++) {
    const char = str.charCodeAt(i)
    hash = (hash << 5) - hash + char
    hash = hash & hash // Convert to 32-bit integer
  }

  return Math.abs(hash).toString(16).padStart(8, '0')
}

/**
 * Generate a checksum for data integrity
 * @param data - Data to checksum
 * @returns Checksum string
 * @example
 * generateChecksum('data') // 'a1b2c3d4'
 */
export function generateChecksum(data: string): string {
  return simpleHash(data).slice(0, 8)
}

/**
 * Verify a checksum
 * @param data - Original data
 * @param checksum - Checksum to verify
 * @returns True if checksum is valid
 * @example
 * verifyChecksum('data', 'a1b2c3d4') // true
 */
export function verifyChecksum(data: string, checksum: string): boolean {
  return generateChecksum(data) === checksum
}

/**
 * Generate a slug from a string
 * @param str - String to slugify
 * @param maxLength - Maximum length (default: 50)
 * @returns Slug string
 * @example
 * generateSlug('Hello World!') // 'hello-world'
 * generateSlug('My Feed Name') // 'my-feed-name'
 */
export function generateSlug(str: string, maxLength: number = 50): string {
  return str
    .toLowerCase()
    .trim()
    .replace(/[^\w\s-]/g, '') // Remove special characters
    .replace(/[\s_-]+/g, '-') // Replace spaces and underscores with hyphens
    .replace(/^-+|-+$/g, '') // Remove leading/trailing hyphens
    .slice(0, maxLength)
}

/**
 * Generate a unique slug with random suffix
 * @param str - String to slugify
 * @param suffixLength - Length of random suffix (default: 6)
 * @returns Unique slug string
 * @example
 * generateUniqueSlug('Hello World') // 'hello-world-a1b2c3'
 */
export function generateUniqueSlug(str: string, suffixLength: number = 6): string {
  const baseSlug = generateSlug(str, 40)
  const suffix = generateRandomString(suffixLength, 'alphanumeric').toLowerCase()
  return `${baseSlug}-${suffix}`
}

/**
 * Mask sensitive data (e.g., email, phone)
 * @param value - Value to mask
 * @param visibleStart - Number of visible characters at start (default: 3)
 * @param visibleEnd - Number of visible characters at end (default: 3)
 * @param maskChar - Character to use for masking (default: '*')
 * @returns Masked string
 * @example
 * maskSensitiveData('user@example.com') // 'use*****com'
 * maskSensitiveData('1234567890', 2, 2) // '12******90'
 */
export function maskSensitiveData(
  value: string,
  visibleStart: number = 3,
  visibleEnd: number = 3,
  maskChar: string = '*'
): string {
  if (!value || value.length <= visibleStart + visibleEnd) {
    return value
  }

  const start = value.slice(0, visibleStart)
  const end = value.slice(-visibleEnd)
  const maskLength = value.length - visibleStart - visibleEnd

  return `${start}${maskChar.repeat(maskLength)}${end}`
}

/**
 * Mask email address
 * @param email - Email address to mask
 * @returns Masked email
 * @example
 * maskEmail('user@example.com') // 'u***@example.com'
 */
export function maskEmail(email: string): string {
  if (!email || !email.includes('@')) {
    return email
  }

  const [localPart, domain] = email.split('@')

  if (localPart.length <= 2) {
    return `${localPart[0]}***@${domain}`
  }

  const maskedLocal = `${localPart[0]}${'*'.repeat(localPart.length - 2)}${
    localPart[localPart.length - 1]
  }`

  return `${maskedLocal}@${domain}`
}

/**
 * Generate a deterministic ID from multiple values
 * @param values - Values to combine
 * @returns Deterministic ID
 * @example
 * generateDeterministicId('user', '123', 'feed', '456') // 'a1b2c3d4e5f6g7h8'
 */
export function generateDeterministicId(...values: string[]): string {
  const combined = values.join(':')
  return simpleHash(combined)
}

/**
 * Generate a short ID (like YouTube video IDs)
 * @param length - Length of the ID (default: 11)
 * @returns Short ID
 * @example
 * generateShortId() // 'dQw4w9WgXcQ'
 */
export function generateShortId(length: number = 11): string {
  const chars = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_'
  let result = ''

  if (typeof crypto !== 'undefined' && crypto.getRandomValues) {
    const randomValues = new Uint8Array(length)
    crypto.getRandomValues(randomValues)

    for (let i = 0; i < length; i++) {
      result += chars[randomValues[i] % chars.length]
    }
  } else {
    for (let i = 0; i < length; i++) {
      result += chars[Math.floor(Math.random() * chars.length)]
    }
  }

  return result
}

/**
 * Generate a transaction ID
 * @returns Transaction ID
 * @example
 * generateTransactionId() // 'txn_1234567890abcdef'
 */
export function generateTransactionId(): string {
  const timestamp = Date.now().toString(36)
  const random = generateRandomString(8, 'hex')
  return `txn_${timestamp}${random}`
}

/**
 * Generate a reference number
 * @param prefix - Prefix for the reference (default: 'REF')
 * @returns Reference number
 * @example
 * generateReferenceNumber() // 'REF-20240115-A1B2C3'
 */
export function generateReferenceNumber(prefix: string = 'REF'): string {
  const date = new Date()
  const dateStr = date.toISOString().slice(0, 10).replace(/-/g, '')
  const random = generateRandomString(6, 'alphanumeric').toUpperCase()
  return `${prefix}-${dateStr}-${random}`
}

/**
 * Constant-time string comparison (prevents timing attacks)
 * @param a - First string
 * @param b - Second string
 * @returns True if strings are equal
 */
export function constantTimeCompare(a: string, b: string): boolean {
  if (a.length !== b.length) {
    return false
  }

  let result = 0
  for (let i = 0; i < a.length; i++) {
    result |= a.charCodeAt(i) ^ b.charCodeAt(i)
  }

  return result === 0
}

/**
 * Generate a random integer between min and max (inclusive)
 * @param min - Minimum value
 * @param max - Maximum value
 * @returns Random integer
 * @example
 * randomInt(1, 100) // 42
 */
export function randomInt(min: number, max: number): number {
  if (min > max) {
    throw new Error('min must be less than or equal to max')
  }

  const range = max - min + 1

  if (typeof crypto !== 'undefined' && crypto.getRandomValues) {
    const randomBuffer = new Uint32Array(1)
    crypto.getRandomValues(randomBuffer)
    return min + (randomBuffer[0] % range)
  }

  return min + Math.floor(Math.random() * range)
}

/**
 * Shuffle an array using Fisher-Yates algorithm
 * @param array - Array to shuffle
 * @returns Shuffled array (new array)
 * @example
 * shuffleArray([1, 2, 3, 4, 5]) // [3, 1, 5, 2, 4]
 */
export function shuffleArray<T>(array: T[]): T[] {
  const result = [...array]

  for (let i = result.length - 1; i > 0; i--) {
    const j = randomInt(0, i)
    ;[result[i], result[j]] = [result[j], result[i]]
  }

  return result
}

// Made with Bob
