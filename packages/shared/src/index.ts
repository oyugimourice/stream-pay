/**
 * @streampay/shared — Shared TypeScript types, constants, and utilities
 * Used by gateway, payment-service, and web app
 */

// ─────────────────────────────────────────────────────────────
// Types
// ─────────────────────────────────────────────────────────────

// API types
export * from './types/api'

// Domain types
export * from './types/domain'

// WebSocket types
export * from './types/websocket'

// ─────────────────────────────────────────────────────────────
// Constants
// ─────────────────────────────────────────────────────────────

export * from './constants'

// ─────────────────────────────────────────────────────────────
// Utilities
// ─────────────────────────────────────────────────────────────

// Format utilities
export * from './utils/format'

// Validation utilities
export * from './utils/validation'

// Conversion utilities
export * from './utils/conversion'

// Error utilities
export * from './utils/errors'

// Crypto utilities
export * from './utils/crypto'

// ─────────────────────────────────────────────────────────────
// Legacy exports (for backward compatibility)
// ─────────────────────────────────────────────────────────────

// Re-export some commonly used items for convenience
export type {
  ApiResponse,
  ApiError,
  ResponseMeta,
  PaginatedResponse,
  PaginationParams
} from './types/api'

export type {
  User,
  Feed,
  StreamSession,
  Wallet,
  Transaction,
  Payment,
  TickData,
  UserRole,
  FeedCategory,
  FeedStatus,
  SessionStatus,
  PaymentStatus,
  TransactionType,
  WalletType
} from './types/domain'

export type {
  PublisherMessage,
  ConsumerMessage,
  ServerMessage,
  ServerTickMessage,
  ServerErrorMessage,
  WsConnectionState
} from './types/websocket'

export {
  ERROR_CODES,
  HTTP_STATUS,
  USDC_DECIMALS,
  MICRO_USDC,
  FEED_CATEGORIES,
  USER_ROLES,
  PAYMENT_STATUSES,
  SESSION_STATUSES,
  FEED_STATUSES,
  TRANSACTION_TYPES,
  WALLET_TYPES
} from './constants'

export {
  AppError,
  AuthenticationError,
  AuthorizationError,
  ValidationError,
  NotFoundError,
  ConflictError,
  PaymentError,
  InsufficientBalanceError,
  RateLimitError,
  createError,
  isAppError,
  getErrorMessage
} from './utils/errors'

export {
  formatUSDC,
  formatAddress,
  formatDate,
  formatDateHuman,
  formatRelativeTime
} from './utils/format'

export {
  isValidEmail,
  isValidUsername,
  isValidArcAddress,
  isValidAmount,
  validateEmail,
  validateUsername,
  validateAmount
} from './utils/validation'

export {
  usdcToCents,
  centsToUsdc,
  usdcToMicro,
  microToUsdc,
  bigIntToString,
  stringToBigInt
} from './utils/conversion'

export {
  generateUUID,
  generateSessionId,
  generateApiKey,
  generateRandomString,
  generateToken,
  generateSlug
} from './utils/crypto'

// ─────────────────────────────────────────────────────────────
// Legacy WebSocket types (for backward compatibility)
// ─────────────────────────────────────────────────────────────

export type WsMessageType =
  | 'TICK'
  | 'STREAM_PAUSED'
  | 'STREAM_RESUMED'
  | 'BALANCE_UPDATE'
  | 'SESSION_STARTED'
  | 'SESSION_ENDED'
  | 'ERROR'
  | 'PING'
  | 'PONG'

export interface WsMessage {
  type: WsMessageType
  sessionId?: string
  [key: string]: unknown
}

export interface TickMessage extends WsMessage {
  type: 'TICK'
  feedId: string
  sequence: string
  payload: Record<string, unknown>
  emittedAt: string
}

export interface BalanceUpdateMessage extends WsMessage {
  type: 'BALANCE_UPDATE'
  balanceUsdc: number
  consumerId: string
}

export interface StreamPausedMessage extends WsMessage {
  type: 'STREAM_PAUSED'
  reason: 'INSUFFICIENT_BALANCE' | 'PUBLISHER_OFFLINE' | 'FEED_DEPRECATED'
  message: string
}

// ─────────────────────────────────────────────────────────────
// Legacy REST API types (for backward compatibility)
// ─────────────────────────────────────────────────────────────

export interface FeedSummary {
  id: string
  name: string
  slug: string
  description: string
  category: string
  pricePerTickUsdc: number
  tickIntervalMs: number
  iconEmoji: string
  activeSubscribers: number
  totalTicksEmitted: string
  isVerified: boolean
  publisher: {
    username: string
    displayName: string
  }
}

export interface SessionStartRequest {
  feedId: string
  consumerId?: string
}

export interface SessionStartResponse {
  sessionId: string
  sessionToken: string
  wsUrl: string
  feedId: string
  pricePerTickUsdc: number
  currentBalanceUsdc: number
}

export interface PaymentDueEvent {
  sessionId: string
  consumerId: string
  feedId: string
  amountUsdc: number
  sequence: string
  emittedAt: string
}

// ─────────────────────────────────────────────────────────────
// Legacy economics helpers (for backward compatibility)
// ─────────────────────────────────────────────────────────────

export function formatUsdc(amount: number, decimals = 6): string {
  return amount.toFixed(decimals)
}

export function estimateCost(
  pricePerTick: number,
  tickIntervalMs: number,
  durationMs: number
): number {
  const ticks = Math.floor(durationMs / tickIntervalMs)
  return ticks * pricePerTick
}
