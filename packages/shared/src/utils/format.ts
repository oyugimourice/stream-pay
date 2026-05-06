/**
 * Formatting utilities
 * Functions for formatting various data types for display
 */

import { USDC_DECIMALS, DEFAULTS } from '../constants'

/**
 * Format USDC amount for display
 * @param amount - Amount in USDC (string or number)
 * @param decimals - Number of decimal places (default: 6)
 * @param includeSymbol - Whether to include $ symbol (default: true)
 * @returns Formatted USDC string
 * @example
 * formatUSDC('1.234567') // '$1.234567'
 * formatUSDC('1.234567', 2) // '$1.23'
 * formatUSDC('1.234567', 2, false) // '1.23'
 */
export function formatUSDC(
  amount: string | number,
  decimals: number = USDC_DECIMALS,
  includeSymbol: boolean = true
): string {
  const numAmount = typeof amount === 'string' ? parseFloat(amount) : amount

  if (isNaN(numAmount)) {
    return includeSymbol ? '$0.00' : '0.00'
  }

  const formatted = numAmount.toFixed(decimals)
  return includeSymbol ? `$${formatted}` : formatted
}

/**
 * Format USDC amount with thousands separators
 * @param amount - Amount in USDC (string or number)
 * @param decimals - Number of decimal places (default: 2)
 * @param includeSymbol - Whether to include $ symbol (default: true)
 * @returns Formatted USDC string with commas
 * @example
 * formatUSDCWithCommas('1234567.89') // '$1,234,567.89'
 * formatUSDCWithCommas('1234567.89', 0) // '$1,234,568'
 */
export function formatUSDCWithCommas(
  amount: string | number,
  decimals: number = 2,
  includeSymbol: boolean = true
): string {
  const numAmount = typeof amount === 'string' ? parseFloat(amount) : amount

  if (isNaN(numAmount)) {
    return includeSymbol ? '$0.00' : '0.00'
  }

  const formatted = numAmount.toLocaleString('en-US', {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals
  })

  return includeSymbol ? `$${formatted}` : formatted
}

/**
 * Format blockchain address (truncate middle)
 * @param address - Full blockchain address
 * @param startChars - Number of characters to show at start (default: 6)
 * @param endChars - Number of characters to show at end (default: 4)
 * @returns Truncated address
 * @example
 * formatAddress('0x1234567890abcdef1234567890abcdef12345678')
 * // '0x1234...5678'
 */
export function formatAddress(
  address: string,
  startChars: number = 6,
  endChars: number = 4
): string {
  if (!address || address.length <= startChars + endChars) {
    return address
  }

  return `${address.slice(0, startChars)}...${address.slice(-endChars)}`
}

/**
 * Format date to ISO string
 * @param date - Date object or timestamp
 * @returns ISO date string
 * @example
 * formatDate(new Date()) // '2024-01-15T10:30:00.000Z'
 */
export function formatDate(date: Date | number | string): string {
  const dateObj = date instanceof Date ? date : new Date(date)

  if (isNaN(dateObj.getTime())) {
    return ''
  }

  return dateObj.toISOString()
}

/**
 * Format date to human-readable string
 * @param date - Date object or timestamp
 * @param includeTime - Whether to include time (default: true)
 * @returns Formatted date string
 * @example
 * formatDateHuman(new Date()) // 'Jan 15, 2024, 10:30 AM'
 * formatDateHuman(new Date(), false) // 'Jan 15, 2024'
 */
export function formatDateHuman(
  date: Date | number | string,
  includeTime: boolean = true
): string {
  const dateObj = date instanceof Date ? date : new Date(date)

  if (isNaN(dateObj.getTime())) {
    return ''
  }

  const options: Intl.DateTimeFormatOptions = {
    year: 'numeric',
    month: 'short',
    day: 'numeric'
  }

  if (includeTime) {
    options.hour = 'numeric'
    options.minute = '2-digit'
    options.hour12 = true
  }

  return dateObj.toLocaleString('en-US', options)
}

/**
 * Format relative time (e.g., "2 hours ago")
 * @param date - Date object or timestamp
 * @returns Relative time string
 * @example
 * formatRelativeTime(Date.now() - 3600000) // '1 hour ago'
 * formatRelativeTime(Date.now() + 3600000) // 'in 1 hour'
 */
export function formatRelativeTime(date: Date | number | string): string {
  const dateObj = date instanceof Date ? date : new Date(date)

  if (isNaN(dateObj.getTime())) {
    return ''
  }

  const now = Date.now()
  const diffMs = dateObj.getTime() - now
  const diffSec = Math.abs(Math.floor(diffMs / 1000))
  const isPast = diffMs < 0

  const units: [string, number][] = [
    ['year', 31536000],
    ['month', 2592000],
    ['week', 604800],
    ['day', 86400],
    ['hour', 3600],
    ['minute', 60],
    ['second', 1]
  ]

  for (const [unit, seconds] of units) {
    if (diffSec >= seconds) {
      const value = Math.floor(diffSec / seconds)
      const plural = value !== 1 ? 's' : ''
      return isPast
        ? `${value} ${unit}${plural} ago`
        : `in ${value} ${unit}${plural}`
    }
  }

  return 'just now'
}

/**
 * Format duration in milliseconds to human-readable string
 * @param durationMs - Duration in milliseconds
 * @param short - Use short format (default: false)
 * @returns Formatted duration string
 * @example
 * formatDuration(3661000) // '1 hour, 1 minute, 1 second'
 * formatDuration(3661000, true) // '1h 1m 1s'
 */
export function formatDuration(durationMs: number, short: boolean = false): string {
  if (durationMs < 0) {
    return '0s'
  }

  const seconds = Math.floor(durationMs / 1000)
  const minutes = Math.floor(seconds / 60)
  const hours = Math.floor(minutes / 60)
  const days = Math.floor(hours / 24)

  const parts: string[] = []

  if (days > 0) {
    parts.push(short ? `${days}d` : `${days} day${days !== 1 ? 's' : ''}`)
  }
  if (hours % 24 > 0) {
    parts.push(
      short ? `${hours % 24}h` : `${hours % 24} hour${hours % 24 !== 1 ? 's' : ''}`
    )
  }
  if (minutes % 60 > 0) {
    parts.push(
      short
        ? `${minutes % 60}m`
        : `${minutes % 60} minute${minutes % 60 !== 1 ? 's' : ''}`
    )
  }
  if (seconds % 60 > 0 || parts.length === 0) {
    parts.push(
      short
        ? `${seconds % 60}s`
        : `${seconds % 60} second${seconds % 60 !== 1 ? 's' : ''}`
    )
  }

  return short ? parts.join(' ') : parts.join(', ')
}

/**
 * Format number with thousands separators
 * @param num - Number to format
 * @param decimals - Number of decimal places (default: 0)
 * @returns Formatted number string
 * @example
 * formatNumber(1234567) // '1,234,567'
 * formatNumber(1234567.89, 2) // '1,234,567.89'
 */
export function formatNumber(num: number, decimals: number = 0): string {
  if (isNaN(num)) {
    return '0'
  }

  return num.toLocaleString('en-US', {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals
  })
}

/**
 * Format percentage
 * @param value - Value to format as percentage (0-1 or 0-100)
 * @param decimals - Number of decimal places (default: 2)
 * @param isDecimal - Whether value is in decimal form (default: true)
 * @returns Formatted percentage string
 * @example
 * formatPercentage(0.1234) // '12.34%'
 * formatPercentage(12.34, 2, false) // '12.34%'
 */
export function formatPercentage(
  value: number,
  decimals: number = 2,
  isDecimal: boolean = true
): string {
  if (isNaN(value)) {
    return '0%'
  }

  const percentage = isDecimal ? value * 100 : value
  return `${percentage.toFixed(decimals)}%`
}

/**
 * Format file size in bytes to human-readable string
 * @param bytes - Size in bytes
 * @param decimals - Number of decimal places (default: 2)
 * @returns Formatted size string
 * @example
 * formatFileSize(1024) // '1.00 KB'
 * formatFileSize(1048576) // '1.00 MB'
 */
export function formatFileSize(bytes: number, decimals: number = 2): string {
  if (bytes === 0) return '0 Bytes'
  if (bytes < 0) return 'Invalid size'

  const k = 1024
  const sizes = ['Bytes', 'KB', 'MB', 'GB', 'TB']
  const i = Math.floor(Math.log(bytes) / Math.log(k))

  return `${(bytes / Math.pow(k, i)).toFixed(decimals)} ${sizes[i]}`
}

/**
 * Truncate string with ellipsis
 * @param str - String to truncate
 * @param maxLength - Maximum length
 * @param ellipsis - Ellipsis string (default: '...')
 * @returns Truncated string
 * @example
 * truncateString('Hello World', 8) // 'Hello...'
 */
export function truncateString(
  str: string,
  maxLength: number,
  ellipsis: string = '...'
): string {
  if (!str || str.length <= maxLength) {
    return str
  }

  return str.slice(0, maxLength - ellipsis.length) + ellipsis
}

/**
 * Format username with @ prefix
 * @param username - Username
 * @returns Formatted username
 * @example
 * formatUsername('john_doe') // '@john_doe'
 */
export function formatUsername(username: string): string {
  if (!username) return ''
  return username.startsWith('@') ? username : `@${username}`
}

/**
 * Format tick count with abbreviation
 * @param count - Tick count
 * @returns Formatted count string
 * @example
 * formatTickCount(1234) // '1.2K'
 * formatTickCount(1234567) // '1.2M'
 */
export function formatTickCount(count: number): string {
  if (count < 1000) {
    return count.toString()
  }

  if (count < 1000000) {
    return `${(count / 1000).toFixed(1)}K`
  }

  if (count < 1000000000) {
    return `${(count / 1000000).toFixed(1)}M`
  }

  return `${(count / 1000000000).toFixed(1)}B`
}

/**
 * Format session status for display
 * @param status - Session status
 * @returns Formatted status string
 * @example
 * formatSessionStatus('ACTIVE') // 'Active'
 * formatSessionStatus('PAUSED') // 'Paused'
 */
export function formatSessionStatus(status: string): string {
  return status.charAt(0) + status.slice(1).toLowerCase()
}

/**
 * Format feed category for display
 * @param category - Feed category
 * @returns Formatted category string
 * @example
 * formatFeedCategory('CRYPTO') // 'Crypto'
 * formatFeedCategory('STOCKS') // 'Stocks'
 */
export function formatFeedCategory(category: string): string {
  return category.charAt(0) + category.slice(1).toLowerCase()
}

// Made with Bob
