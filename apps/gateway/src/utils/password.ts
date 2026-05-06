import * as argon2 from 'argon2'

// Argon2 configuration for optimal security
const ARGON2_OPTIONS: argon2.Options & { raw?: false } = {
  type: argon2.argon2id, // Argon2id is recommended for password hashing
  memoryCost: 65536, // 64 MB
  timeCost: 3, // 3 iterations
  parallelism: 4, // 4 parallel threads
  raw: false,
}

/**
 * Hash a password using Argon2id
 * @param password - Plain text password to hash
 * @returns Argon2 hash string
 */
export async function hashPassword(password: string): Promise<string> {
  try {
    return await argon2.hash(password, ARGON2_OPTIONS)
  } catch (error) {
    throw new Error('Failed to hash password')
  }
}

/**
 * Verify a password against an Argon2 hash
 * @param hash - Argon2 hash from database
 * @param password - Plain text password to verify
 * @returns true if password matches, false otherwise
 */
export async function verifyPassword(
  hash: string,
  password: string
): Promise<boolean> {
  try {
    return await argon2.verify(hash, password)
  } catch (error) {
    // If verification fails due to invalid hash format, return false
    return false
  }
}

/**
 * Validate password strength
 * @param password - Password to validate
 * @returns Object with isValid flag and error message if invalid
 */
export function validatePasswordStrength(password: string): {
  isValid: boolean
  error?: string
} {
  if (!password || password.length < 8) {
    return {
      isValid: false,
      error: 'Password must be at least 8 characters long',
    }
  }

  if (password.length > 128) {
    return {
      isValid: false,
      error: 'Password must not exceed 128 characters',
    }
  }

  // Check for at least one letter and one number (basic strength requirement)
  const hasLetter = /[a-zA-Z]/.test(password)
  const hasNumber = /[0-9]/.test(password)

  if (!hasLetter || !hasNumber) {
    return {
      isValid: false,
      error: 'Password must contain at least one letter and one number',
    }
  }

  return { isValid: true }
}

/**
 * Check if a password needs rehashing (e.g., if security parameters changed)
 * @param hash - Existing Argon2 hash
 * @returns true if password should be rehashed
 */
export function needsRehash(hash: string): boolean {
  try {
    return argon2.needsRehash(hash, ARGON2_OPTIONS)
  } catch {
    // If we can't determine, assume it needs rehashing
    return true
  }
}

// Made with Bob
