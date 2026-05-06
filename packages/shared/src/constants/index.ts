/**
 * Application constants
 * Shared constants used across all services
 */

/**
 * Feed categories
 */
export const FEED_CATEGORIES = [
  'CRYPTO',
  'STOCKS',
  'FOREX',
  'COMMODITIES',
  'WEATHER',
  'SPORTS',
  'NEWS',
  'CUSTOM'
] as const

export type FeedCategoryType = (typeof FEED_CATEGORIES)[number]

/**
 * User roles
 */
export const USER_ROLES = ['CONSUMER', 'PUBLISHER', 'ADMIN'] as const

export type UserRoleType = (typeof USER_ROLES)[number]

/**
 * Payment statuses
 */
export const PAYMENT_STATUSES = [
  'PENDING',
  'CONFIRMED',
  'FAILED',
  'REFUNDED'
] as const

export type PaymentStatusType = (typeof PAYMENT_STATUSES)[number]

/**
 * Session statuses
 */
export const SESSION_STATUSES = [
  'ACTIVE',
  'PAUSED',
  'ENDED',
  'EXPIRED'
] as const

export type SessionStatusType = (typeof SESSION_STATUSES)[number]

/**
 * Feed statuses
 */
export const FEED_STATUSES = [
  'ACTIVE',
  'INACTIVE',
  'DEPRECATED',
  'PENDING'
] as const

export type FeedStatusType = (typeof FEED_STATUSES)[number]

/**
 * Transaction types
 */
export const TRANSACTION_TYPES = [
  'DEPOSIT',
  'WITHDRAWAL',
  'PAYMENT',
  'REFUND',
  'FEE'
] as const

export type TransactionTypeType = (typeof TRANSACTION_TYPES)[number]

/**
 * Wallet types
 */
export const WALLET_TYPES = ['CUSTODIAL', 'NON_CUSTODIAL'] as const

export type WalletTypeType = (typeof WALLET_TYPES)[number]

/**
 * Error codes
 */
export const ERROR_CODES = {
  // Authentication errors (1xxx)
  INVALID_CREDENTIALS: 'AUTH_1001',
  TOKEN_EXPIRED: 'AUTH_1002',
  TOKEN_INVALID: 'AUTH_1003',
  UNAUTHORIZED: 'AUTH_1004',
  FORBIDDEN: 'AUTH_1005',
  SESSION_EXPIRED: 'AUTH_1006',

  // User errors (2xxx)
  USER_NOT_FOUND: 'USER_2001',
  USER_ALREADY_EXISTS: 'USER_2002',
  USER_INACTIVE: 'USER_2003',
  EMAIL_NOT_VERIFIED: 'USER_2004',
  INVALID_USER_ROLE: 'USER_2005',

  // Feed errors (3xxx)
  FEED_NOT_FOUND: 'FEED_3001',
  FEED_INACTIVE: 'FEED_3002',
  FEED_DEPRECATED: 'FEED_3003',
  FEED_ALREADY_EXISTS: 'FEED_3004',
  INVALID_FEED_SCHEMA: 'FEED_3005',
  FEED_UNAUTHORIZED: 'FEED_3006',

  // Session errors (4xxx)
  SESSION_NOT_FOUND: 'SESSION_4001',
  SESSION_INVALID: 'SESSION_4002',
  SESSION_ALREADY_ACTIVE: 'SESSION_4003',
  SESSION_PAUSED: 'SESSION_4004',
  SESSION_ENDED: 'SESSION_4005',

  // Payment errors (5xxx)
  INSUFFICIENT_BALANCE: 'PAYMENT_5001',
  PAYMENT_FAILED: 'PAYMENT_5002',
  PAYMENT_TIMEOUT: 'PAYMENT_5003',
  INVALID_AMOUNT: 'PAYMENT_5004',
  PAYMENT_ALREADY_PROCESSED: 'PAYMENT_5005',
  WITHDRAWAL_FAILED: 'PAYMENT_5006',
  DEPOSIT_FAILED: 'PAYMENT_5007',

  // Wallet errors (6xxx)
  WALLET_NOT_FOUND: 'WALLET_6001',
  WALLET_ALREADY_EXISTS: 'WALLET_6002',
  WALLET_INACTIVE: 'WALLET_6003',
  INVALID_WALLET_ADDRESS: 'WALLET_6004',
  WALLET_CREATION_FAILED: 'WALLET_6005',

  // Validation errors (7xxx)
  INVALID_INPUT: 'VALIDATION_7001',
  VALIDATION_ERROR: 'VALIDATION_7002',
  MISSING_REQUIRED_FIELD: 'VALIDATION_7003',
  INVALID_FORMAT: 'VALIDATION_7004',
  VALUE_OUT_OF_RANGE: 'VALIDATION_7005',

  // WebSocket errors (8xxx)
  WS_CONNECTION_FAILED: 'WS_8001',
  WS_AUTHENTICATION_FAILED: 'WS_8002',
  WS_MESSAGE_INVALID: 'WS_8003',
  WS_RATE_LIMIT_EXCEEDED: 'WS_8004',
  WS_PUBLISHER_OFFLINE: 'WS_8005',

  // System errors (9xxx)
  INTERNAL_SERVER_ERROR: 'SYSTEM_9001',
  SERVICE_UNAVAILABLE: 'SYSTEM_9002',
  DATABASE_ERROR: 'SYSTEM_9003',
  EXTERNAL_SERVICE_ERROR: 'SYSTEM_9004',
  RATE_LIMIT_EXCEEDED: 'SYSTEM_9005',
  TIMEOUT: 'SYSTEM_9006'
} as const

export type ErrorCodeType = (typeof ERROR_CODES)[keyof typeof ERROR_CODES]

/**
 * HTTP status codes
 */
export const HTTP_STATUS = {
  OK: 200,
  CREATED: 201,
  ACCEPTED: 202,
  NO_CONTENT: 204,
  BAD_REQUEST: 400,
  UNAUTHORIZED: 401,
  FORBIDDEN: 403,
  NOT_FOUND: 404,
  CONFLICT: 409,
  UNPROCESSABLE_ENTITY: 422,
  TOO_MANY_REQUESTS: 429,
  INTERNAL_SERVER_ERROR: 500,
  SERVICE_UNAVAILABLE: 503,
  GATEWAY_TIMEOUT: 504
} as const

/**
 * USDC constants
 */
export const USDC_DECIMALS = 6
export const MICRO_USDC = 1_000_000 // 1 USDC = 1,000,000 micro-USDC
export const MIN_USDC_AMOUNT = '0.000001' // Minimum USDC amount (1 micro-USDC)
export const MAX_USDC_AMOUNT = '1000000' // Maximum USDC amount (1 million USDC)

/**
 * Pagination defaults
 */
export const DEFAULT_PAGE = 1
export const DEFAULT_LIMIT = 20
export const MAX_LIMIT = 100
export const MIN_LIMIT = 1

/**
 * Rate limiting
 */
export const RATE_LIMIT = {
  WINDOW_MS: 15 * 60 * 1000, // 15 minutes
  MAX_REQUESTS: 100, // Max requests per window
  WS_MAX_MESSAGES_PER_SECOND: 10, // Max WebSocket messages per second
  TICK_RATE_LIMIT: 1000 // Max ticks per second per feed
} as const

/**
 * Session timeouts
 */
export const SESSION_TIMEOUT = {
  IDLE_TIMEOUT_MS: 5 * 60 * 1000, // 5 minutes of inactivity
  MAX_DURATION_MS: 24 * 60 * 60 * 1000, // 24 hours max session
  HEARTBEAT_INTERVAL_MS: 30 * 1000, // 30 seconds heartbeat
  HEARTBEAT_TIMEOUT_MS: 60 * 1000 // 60 seconds without heartbeat = timeout
} as const

/**
 * JWT token expiry
 */
export const TOKEN_EXPIRY = {
  ACCESS_TOKEN: '15m', // 15 minutes
  REFRESH_TOKEN: '7d', // 7 days
  SESSION_TOKEN: '24h' // 24 hours
} as const

/**
 * WebSocket configuration
 */
export const WS_CONFIG = {
  PING_INTERVAL_MS: 30 * 1000, // 30 seconds
  PONG_TIMEOUT_MS: 10 * 1000, // 10 seconds
  RECONNECT_DELAY_MS: 5 * 1000, // 5 seconds
  MAX_RECONNECT_ATTEMPTS: 5,
  MESSAGE_QUEUE_SIZE: 100
} as const

/**
 * Feed configuration
 */
export const FEED_CONFIG = {
  MIN_TICK_INTERVAL_MS: 100, // 100ms minimum (10 ticks/second max)
  MAX_TICK_INTERVAL_MS: 60 * 60 * 1000, // 1 hour maximum
  MIN_PRICE_PER_TICK: '0.000001', // 1 micro-USDC
  MAX_PRICE_PER_TICK: '100', // 100 USDC
  MAX_FEED_NAME_LENGTH: 100,
  MAX_FEED_DESCRIPTION_LENGTH: 500,
  MAX_SLUG_LENGTH: 50
} as const

/**
 * Validation patterns
 */
export const VALIDATION_PATTERNS = {
  EMAIL: /^[^\s@]+@[^\s@]+\.[^\s@]+$/,
  USERNAME: /^[a-zA-Z0-9_-]{3,30}$/,
  SLUG: /^[a-z0-9-]+$/,
  // Arc blockchain address pattern (adjust based on actual Arc address format)
  ARC_ADDRESS: /^0x[a-fA-F0-9]{40}$/,
  // USDC amount pattern (up to 6 decimals)
  USDC_AMOUNT: /^\d+(\.\d{1,6})?$/,
  // UUID v4 pattern
  UUID: /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i
} as const

/**
 * Cache TTL (Time To Live) in seconds
 */
export const CACHE_TTL = {
  USER: 300, // 5 minutes
  FEED: 600, // 10 minutes
  SESSION: 60, // 1 minute
  WALLET: 120, // 2 minutes
  FEED_LIST: 300 // 5 minutes
} as const

/**
 * Queue configuration
 */
export const QUEUE_CONFIG = {
  PAYMENT_QUEUE: 'payment-queue',
  SETTLEMENT_QUEUE: 'settlement-queue',
  NOTIFICATION_QUEUE: 'notification-queue',
  MAX_RETRIES: 3,
  RETRY_DELAY_MS: 5000, // 5 seconds
  BATCH_SIZE: 10
} as const

/**
 * Blockchain configuration
 */
export const BLOCKCHAIN_CONFIG = {
  CONFIRMATION_BLOCKS: 12, // Number of blocks for confirmation
  GAS_LIMIT: 300000,
  MAX_GAS_PRICE: '100', // In Gwei
  SETTLEMENT_THRESHOLD: '100', // Minimum amount for settlement in USDC
  SETTLEMENT_INTERVAL_MS: 60 * 60 * 1000 // 1 hour
} as const

/**
 * Environment types
 */
export const ENVIRONMENTS = ['development', 'staging', 'production'] as const

export type EnvironmentType = (typeof ENVIRONMENTS)[number]

/**
 * Log levels
 */
export const LOG_LEVELS = ['error', 'warn', 'info', 'debug', 'trace'] as const

export type LogLevelType = (typeof LOG_LEVELS)[number]

/**
 * API versions
 */
export const API_VERSION = 'v1'
export const API_PREFIX = `/api/${API_VERSION}`

/**
 * Service names
 */
export const SERVICES = {
  GATEWAY: 'gateway',
  PAYMENT: 'payment-service',
  WEB: 'web'
} as const

/**
 * Default values
 */
export const DEFAULTS = {
  CURRENCY: 'USDC',
  TIMEZONE: 'UTC',
  LOCALE: 'en-US',
  DATE_FORMAT: 'YYYY-MM-DD',
  DATETIME_FORMAT: 'YYYY-MM-DD HH:mm:ss',
  DECIMAL_PLACES: 6
} as const

// Made with Bob
