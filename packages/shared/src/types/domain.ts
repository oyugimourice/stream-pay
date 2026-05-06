/**
 * Domain model types
 * Core business entities used across the application
 */

/**
 * User roles in the system
 */
export type UserRole = 'CONSUMER' | 'PUBLISHER' | 'ADMIN'

/**
 * Feed categories
 */
export type FeedCategory =
  | 'CRYPTO'
  | 'STOCKS'
  | 'FOREX'
  | 'COMMODITIES'
  | 'WEATHER'
  | 'SPORTS'
  | 'NEWS'
  | 'CUSTOM'

/**
 * Feed status
 */
export type FeedStatus = 'ACTIVE' | 'INACTIVE' | 'DEPRECATED' | 'PENDING'

/**
 * Session status
 */
export type SessionStatus = 'ACTIVE' | 'PAUSED' | 'ENDED' | 'EXPIRED'

/**
 * Payment status
 */
export type PaymentStatus = 'PENDING' | 'CONFIRMED' | 'FAILED' | 'REFUNDED'

/**
 * Transaction type
 */
export type TransactionType = 'DEPOSIT' | 'WITHDRAWAL' | 'PAYMENT' | 'REFUND' | 'FEE'

/**
 * Wallet type
 */
export type WalletType = 'CUSTODIAL' | 'NON_CUSTODIAL'

/**
 * User entity
 */
export interface User {
  /** Unique user identifier */
  id: string
  /** User email address */
  email: string
  /** Unique username */
  username: string
  /** Display name */
  displayName: string
  /** User role */
  role: UserRole
  /** Arc blockchain wallet address (optional) */
  walletAddress?: string
  /** Account creation timestamp */
  createdAt: Date
  /** Last update timestamp */
  updatedAt: Date
  /** Whether email is verified */
  emailVerified: boolean
  /** Whether account is active */
  isActive: boolean
}

/**
 * User creation input
 */
export interface CreateUserInput {
  email: string
  username: string
  displayName: string
  password: string
  role?: UserRole
}

/**
 * User update input
 */
export interface UpdateUserInput {
  displayName?: string
  walletAddress?: string
  emailVerified?: boolean
  isActive?: boolean
}

/**
 * Feed entity
 */
export interface Feed {
  /** Unique feed identifier */
  id: string
  /** Feed name */
  name: string
  /** URL-friendly slug */
  slug: string
  /** Feed description */
  description: string
  /** Feed category */
  category: FeedCategory
  /** Price per tick in USDC */
  pricePerTick: string
  /** Tick interval in milliseconds */
  tickIntervalMs: number
  /** JSON schema for tick data validation */
  tickSchema: Record<string, any>
  /** Publisher user ID */
  publisherId: string
  /** Feed status */
  status: FeedStatus
  /** Number of active subscribers */
  subscriberCount: number
  /** Total ticks emitted */
  totalTicksEmitted: string
  /** Icon emoji */
  iconEmoji: string
  /** Whether feed is verified */
  isVerified: boolean
  /** Feed creation timestamp */
  createdAt: Date
  /** Last update timestamp */
  updatedAt: Date
}

/**
 * Feed creation input
 */
export interface CreateFeedInput {
  name: string
  slug: string
  description: string
  category: FeedCategory
  pricePerTick: string
  tickIntervalMs: number
  tickSchema: Record<string, any>
  iconEmoji?: string
}

/**
 * Feed update input
 */
export interface UpdateFeedInput {
  name?: string
  description?: string
  pricePerTick?: string
  tickIntervalMs?: number
  tickSchema?: Record<string, any>
  status?: FeedStatus
  iconEmoji?: string
}

/**
 * Stream session entity
 */
export interface StreamSession {
  /** Unique session identifier */
  id: string
  /** Feed ID */
  feedId: string
  /** Consumer user ID */
  consumerId: string
  /** Session status */
  status: SessionStatus
  /** Number of ticks consumed */
  ticksConsumed: number
  /** Total cost in USDC */
  totalCost: string
  /** Session start timestamp */
  startedAt: Date
  /** Session end timestamp (if ended) */
  endedAt?: Date
  /** Last activity timestamp */
  lastActivityAt: Date
  /** Session metadata */
  metadata?: Record<string, any>
}

/**
 * Session creation input
 */
export interface CreateSessionInput {
  feedId: string
  consumerId: string
  metadata?: Record<string, any>
}

/**
 * Session update input
 */
export interface UpdateSessionInput {
  status?: SessionStatus
  ticksConsumed?: number
  totalCost?: string
  endedAt?: Date
  lastActivityAt?: Date
}

/**
 * Wallet entity
 */
export interface Wallet {
  /** Unique wallet identifier */
  id: string
  /** User ID */
  userId: string
  /** Wallet type */
  type: WalletType
  /** Blockchain address */
  address: string
  /** Balance in USDC (string to avoid precision issues) */
  balance: string
  /** Escrow balance in USDC */
  escrowBalance: string
  /** Wallet creation timestamp */
  createdAt: Date
  /** Last update timestamp */
  updatedAt: Date
  /** Whether wallet is active */
  isActive: boolean
}

/**
 * Transaction entity
 */
export interface Transaction {
  /** Unique transaction identifier */
  id: string
  /** User ID */
  userId: string
  /** Wallet ID */
  walletId: string
  /** Transaction type */
  type: TransactionType
  /** Amount in USDC */
  amount: string
  /** Transaction status */
  status: PaymentStatus
  /** Blockchain transaction hash (if applicable) */
  txHash?: string
  /** Related session ID (for payments) */
  sessionId?: string
  /** Related feed ID (for payments) */
  feedId?: string
  /** Transaction description */
  description?: string
  /** Transaction metadata */
  metadata?: Record<string, any>
  /** Transaction creation timestamp */
  createdAt: Date
  /** Last update timestamp */
  updatedAt: Date
}

/**
 * Transaction creation input
 */
export interface CreateTransactionInput {
  userId: string
  walletId: string
  type: TransactionType
  amount: string
  status?: PaymentStatus
  txHash?: string
  sessionId?: string
  feedId?: string
  description?: string
  metadata?: Record<string, any>
}

/**
 * Payment entity (for tick-based payments)
 */
export interface Payment {
  /** Unique payment identifier */
  id: string
  /** Session ID */
  sessionId: string
  /** Consumer user ID */
  consumerId: string
  /** Publisher user ID */
  publisherId: string
  /** Feed ID */
  feedId: string
  /** Amount in USDC */
  amount: string
  /** Payment status */
  status: PaymentStatus
  /** Number of ticks paid for */
  tickCount: number
  /** Transaction ID */
  transactionId?: string
  /** Payment creation timestamp */
  createdAt: Date
  /** Last update timestamp */
  updatedAt: Date
}

/**
 * Tick data (emitted by publishers)
 */
export interface TickData {
  /** Feed ID */
  feedId: string
  /** Sequence number */
  sequence: string
  /** Tick payload (validated against feed schema) */
  payload: Record<string, any>
  /** Emission timestamp */
  emittedAt: Date
  /** Publisher ID */
  publisherId: string
}

/**
 * Publisher statistics
 */
export interface PublisherStats {
  /** Publisher user ID */
  publisherId: string
  /** Total feeds created */
  totalFeeds: number
  /** Active feeds */
  activeFeeds: number
  /** Total subscribers across all feeds */
  totalSubscribers: number
  /** Total revenue in USDC */
  totalRevenue: string
  /** Total ticks emitted */
  totalTicksEmitted: string
}

/**
 * Consumer statistics
 */
export interface ConsumerStats {
  /** Consumer user ID */
  consumerId: string
  /** Total sessions */
  totalSessions: number
  /** Active sessions */
  activeSessions: number
  /** Total spent in USDC */
  totalSpent: string
  /** Total ticks consumed */
  totalTicksConsumed: number
  /** Subscribed feeds */
  subscribedFeeds: string[]
}

/**
 * Feed with publisher info (for marketplace)
 */
export interface FeedWithPublisher extends Feed {
  publisher: {
    id: string
    username: string
    displayName: string
    isVerified: boolean
  }
}

/**
 * Session with feed info
 */
export interface SessionWithFeed extends StreamSession {
  feed: {
    id: string
    name: string
    category: FeedCategory
    pricePerTick: string
    iconEmoji: string
  }
}
