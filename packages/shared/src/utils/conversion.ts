/**
 * Conversion utilities
 * Functions for converting between different data types and formats
 */

import { USDC_DECIMALS, MICRO_USDC } from '../constants'

/**
 * Convert USDC to cents (micro-USDC)
 * @param usdc - Amount in USDC (string or number)
 * @returns Amount in cents (micro-USDC)
 * @example
 * usdcToCents('1.234567') // 1234567
 * usdcToCents(1.5) // 1500000
 */
export function usdcToCents(usdc: string | number): number {
  const numUsdc = typeof usdc === 'string' ? parseFloat(usdc) : usdc

  if (isNaN(numUsdc)) {
    throw new Error('Invalid USDC amount')
  }

  // Multiply by 1,000,000 to convert to micro-USDC (cents)
  return Math.round(numUsdc * MICRO_USDC)
}

/**
 * Convert cents (micro-USDC) to USDC
 * @param cents - Amount in cents (micro-USDC)
 * @returns Amount in USDC as string
 * @example
 * centsToUsdc(1234567) // '1.234567'
 * centsToUsdc(1500000) // '1.500000'
 */
export function centsToUsdc(cents: number): string {
  if (!Number.isInteger(cents)) {
    throw new Error('Cents must be an integer')
  }

  if (cents < 0) {
    throw new Error('Cents cannot be negative')
  }

  // Divide by 1,000,000 to convert to USDC
  const usdc = cents / MICRO_USDC
  return usdc.toFixed(USDC_DECIMALS)
}

/**
 * Convert USDC to micro-USDC (for blockchain)
 * @param usdc - Amount in USDC (string or number)
 * @returns Amount in micro-USDC as bigint
 * @example
 * usdcToMicro('1.234567') // 1234567n
 * usdcToMicro(1.5) // 1500000n
 */
export function usdcToMicro(usdc: string | number): bigint {
  const numUsdc = typeof usdc === 'string' ? parseFloat(usdc) : usdc

  if (isNaN(numUsdc)) {
    throw new Error('Invalid USDC amount')
  }

  if (numUsdc < 0) {
    throw new Error('USDC amount cannot be negative')
  }

  // Convert to micro-USDC and return as bigint
  return BigInt(Math.round(numUsdc * MICRO_USDC))
}

/**
 * Convert micro-USDC to USDC
 * @param micro - Amount in micro-USDC (bigint or number)
 * @returns Amount in USDC as string
 * @example
 * microToUsdc(1234567n) // '1.234567'
 * microToUsdc(1500000) // '1.500000'
 */
export function microToUsdc(micro: bigint | number): string {
  const numMicro = typeof micro === 'bigint' ? Number(micro) : micro

  if (numMicro < 0) {
    throw new Error('Micro-USDC amount cannot be negative')
  }

  const usdc = numMicro / MICRO_USDC
  return usdc.toFixed(USDC_DECIMALS)
}

/**
 * Convert BigInt to string
 * @param value - BigInt value
 * @returns String representation
 * @example
 * bigIntToString(1234567890123456789n) // '1234567890123456789'
 */
export function bigIntToString(value: bigint): string {
  return value.toString()
}

/**
 * Convert string to BigInt
 * @param value - String value
 * @returns BigInt value
 * @example
 * stringToBigInt('1234567890123456789') // 1234567890123456789n
 */
export function stringToBigInt(value: string): bigint {
  try {
    return BigInt(value)
  } catch (error) {
    throw new Error(`Invalid BigInt string: ${value}`)
  }
}

/**
 * Convert Date to Unix timestamp (seconds)
 * @param date - Date object
 * @returns Unix timestamp in seconds
 * @example
 * dateToUnixTimestamp(new Date('2024-01-15')) // 1705276800
 */
export function dateToUnixTimestamp(date: Date): number {
  return Math.floor(date.getTime() / 1000)
}

/**
 * Convert Unix timestamp (seconds) to Date
 * @param timestamp - Unix timestamp in seconds
 * @returns Date object
 * @example
 * unixTimestampToDate(1705276800) // Date object for 2024-01-15
 */
export function unixTimestampToDate(timestamp: number): Date {
  return new Date(timestamp * 1000)
}

/**
 * Convert Date to Unix timestamp (milliseconds)
 * @param date - Date object
 * @returns Unix timestamp in milliseconds
 * @example
 * dateToUnixTimestampMs(new Date('2024-01-15')) // 1705276800000
 */
export function dateToUnixTimestampMs(date: Date): number {
  return date.getTime()
}

/**
 * Convert Unix timestamp (milliseconds) to Date
 * @param timestamp - Unix timestamp in milliseconds
 * @returns Date object
 * @example
 * unixTimestampMsToDate(1705276800000) // Date object for 2024-01-15
 */
export function unixTimestampMsToDate(timestamp: number): Date {
  return new Date(timestamp)
}

/**
 * Convert string to boolean
 * @param value - String value ('true', 'false', '1', '0', 'yes', 'no')
 * @returns Boolean value
 * @example
 * stringToBoolean('true') // true
 * stringToBoolean('0') // false
 */
export function stringToBoolean(value: string): boolean {
  const normalized = value.toLowerCase().trim()

  if (['true', '1', 'yes', 'on'].includes(normalized)) {
    return true
  }

  if (['false', '0', 'no', 'off'].includes(normalized)) {
    return false
  }

  throw new Error(`Cannot convert "${value}" to boolean`)
}

/**
 * Convert boolean to string
 * @param value - Boolean value
 * @param format - Output format ('true/false', '1/0', 'yes/no')
 * @returns String representation
 * @example
 * booleanToString(true) // 'true'
 * booleanToString(true, '1/0') // '1'
 */
export function booleanToString(
  value: boolean,
  format: 'true/false' | '1/0' | 'yes/no' = 'true/false'
): string {
  switch (format) {
    case '1/0':
      return value ? '1' : '0'
    case 'yes/no':
      return value ? 'yes' : 'no'
    default:
      return value ? 'true' : 'false'
  }
}

/**
 * Convert object to query string
 * @param obj - Object to convert
 * @returns Query string
 * @example
 * objectToQueryString({ page: 1, limit: 20 }) // 'page=1&limit=20'
 */
export function objectToQueryString(obj: Record<string, any>): string {
  const params = new URLSearchParams()

  Object.entries(obj).forEach(([key, value]) => {
    if (value !== null && value !== undefined) {
      params.append(key, String(value))
    }
  })

  return params.toString()
}

/**
 * Convert query string to object
 * @param queryString - Query string
 * @returns Object
 * @example
 * queryStringToObject('page=1&limit=20') // { page: '1', limit: '20' }
 */
export function queryStringToObject(queryString: string): Record<string, string> {
  const params = new URLSearchParams(queryString)
  const obj: Record<string, string> = {}

  params.forEach((value, key) => {
    obj[key] = value
  })

  return obj
}

/**
 * Convert bytes to hex string
 * @param bytes - Byte array
 * @returns Hex string
 * @example
 * bytesToHex(new Uint8Array([255, 0, 128])) // 'ff0080'
 */
export function bytesToHex(bytes: Uint8Array): string {
  return Array.from(bytes)
    .map((byte) => byte.toString(16).padStart(2, '0'))
    .join('')
}

/**
 * Convert hex string to bytes
 * @param hex - Hex string
 * @returns Byte array
 * @example
 * hexToBytes('ff0080') // Uint8Array([255, 0, 128])
 */
export function hexToBytes(hex: string): Uint8Array {
  // Remove 0x prefix if present
  const cleanHex = hex.startsWith('0x') ? hex.slice(2) : hex

  if (cleanHex.length % 2 !== 0) {
    throw new Error('Hex string must have even length')
  }

  const bytes = new Uint8Array(cleanHex.length / 2)

  for (let i = 0; i < cleanHex.length; i += 2) {
    bytes[i / 2] = parseInt(cleanHex.slice(i, i + 2), 16)
  }

  return bytes
}

/**
 * Convert string to base64
 * @param str - String to encode
 * @returns Base64 encoded string
 * @example
 * stringToBase64('Hello World') // 'SGVsbG8gV29ybGQ='
 */
export function stringToBase64(str: string): string {
  if (typeof Buffer !== 'undefined') {
    // Node.js environment
    return Buffer.from(str, 'utf-8').toString('base64')
  } else {
    // Browser environment
    return btoa(str)
  }
}

/**
 * Convert base64 to string
 * @param base64 - Base64 encoded string
 * @returns Decoded string
 * @example
 * base64ToString('SGVsbG8gV29ybGQ=') // 'Hello World'
 */
export function base64ToString(base64: string): string {
  if (typeof Buffer !== 'undefined') {
    // Node.js environment
    return Buffer.from(base64, 'base64').toString('utf-8')
  } else {
    // Browser environment
    return atob(base64)
  }
}

/**
 * Convert milliseconds to seconds
 * @param ms - Milliseconds
 * @returns Seconds
 * @example
 * msToSeconds(5000) // 5
 */
export function msToSeconds(ms: number): number {
  return Math.floor(ms / 1000)
}

/**
 * Convert seconds to milliseconds
 * @param seconds - Seconds
 * @returns Milliseconds
 * @example
 * secondsToMs(5) // 5000
 */
export function secondsToMs(seconds: number): number {
  return seconds * 1000
}

/**
 * Convert minutes to milliseconds
 * @param minutes - Minutes
 * @returns Milliseconds
 * @example
 * minutesToMs(5) // 300000
 */
export function minutesToMs(minutes: number): number {
  return minutes * 60 * 1000
}

/**
 * Convert hours to milliseconds
 * @param hours - Hours
 * @returns Milliseconds
 * @example
 * hoursToMs(2) // 7200000
 */
export function hoursToMs(hours: number): number {
  return hours * 60 * 60 * 1000
}

/**
 * Convert days to milliseconds
 * @param days - Days
 * @returns Milliseconds
 * @example
 * daysToMs(1) // 86400000
 */
export function daysToMs(days: number): number {
  return days * 24 * 60 * 60 * 1000
}

/**
 * Safe JSON parse with fallback
 * @param json - JSON string
 * @param fallback - Fallback value if parse fails
 * @returns Parsed object or fallback
 * @example
 * safeJsonParse('{"key":"value"}') // { key: 'value' }
 * safeJsonParse('invalid', {}) // {}
 */
export function safeJsonParse<T = any>(json: string, fallback: T): T {
  try {
    return JSON.parse(json) as T
  } catch {
    return fallback
  }
}

/**
 * Safe JSON stringify
 * @param obj - Object to stringify
 * @param fallback - Fallback string if stringify fails
 * @returns JSON string or fallback
 * @example
 * safeJsonStringify({ key: 'value' }) // '{"key":"value"}'
 */
export function safeJsonStringify(obj: any, fallback: string = '{}'): string {
  try {
    return JSON.stringify(obj)
  } catch {
    return fallback
  }
}

/**
 * Convert enum value to array of values
 * @param enumObj - Enum object
 * @returns Array of enum values
 * @example
 * enum Status { ACTIVE = 'ACTIVE', INACTIVE = 'INACTIVE' }
 * enumToArray(Status) // ['ACTIVE', 'INACTIVE']
 */
export function enumToArray<T extends Record<string, string>>(enumObj: T): string[] {
  return Object.values(enumObj)
}

/**
 * Convert array to enum-like object
 * @param arr - Array of strings
 * @returns Enum-like object
 * @example
 * arrayToEnum(['ACTIVE', 'INACTIVE'])
 * // { ACTIVE: 'ACTIVE', INACTIVE: 'INACTIVE' }
 */
export function arrayToEnum<T extends string>(
  arr: T[]
): Record<T, T> {
  return arr.reduce((acc, val) => {
    acc[val] = val
    return acc
  }, {} as Record<T, T>)
}

// Made with Bob
