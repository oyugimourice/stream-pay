/**
 * WebSocket message types and interfaces
 * Used for real-time communication between publishers, consumers, and gateway
 */

/**
 * Publisher message types
 */
export type PublisherMessageType = 'TICK' | 'HEARTBEAT' | 'ERROR' | 'FEED_STATUS'

/**
 * Consumer message types
 */
export type ConsumerMessageType = 'SUBSCRIBE' | 'UNSUBSCRIBE' | 'HEARTBEAT' | 'ACK'

/**
 * Server-to-client message types
 */
export type ServerMessageType =
  | 'TICK'
  | 'STREAM_PAUSED'
  | 'STREAM_RESUMED'
  | 'BALANCE_UPDATE'
  | 'SESSION_STARTED'
  | 'SESSION_ENDED'
  | 'ERROR'
  | 'PING'
  | 'PONG'
  | 'SUBSCRIPTION_CONFIRMED'
  | 'SUBSCRIPTION_FAILED'

/**
 * Base WebSocket message
 */
export interface BaseWsMessage {
  /** Message type */
  type: string
  /** Message timestamp (Unix milliseconds) */
  timestamp: number
  /** Optional message ID for tracking */
  messageId?: string
}

/**
 * Publisher message - sent from publisher to gateway
 */
export interface PublisherMessage extends BaseWsMessage {
  type: PublisherMessageType
  /** Feed ID this message relates to */
  feedId: string
  /** Message payload */
  payload?: any
}

/**
 * Tick message from publisher
 */
export interface PublisherTickMessage extends PublisherMessage {
  type: 'TICK'
  payload: {
    /** Sequence number for this tick */
    sequence: string
    /** Tick data (validated against feed schema) */
    data: Record<string, any>
  }
}

/**
 * Publisher heartbeat message
 */
export interface PublisherHeartbeatMessage extends PublisherMessage {
  type: 'HEARTBEAT'
  payload?: {
    /** Number of active connections */
    activeConnections?: number
    /** Publisher status */
    status?: 'ONLINE' | 'DEGRADED'
  }
}

/**
 * Publisher error message
 */
export interface PublisherErrorMessage extends PublisherMessage {
  type: 'ERROR'
  payload: {
    /** Error code */
    code: string
    /** Error message */
    message: string
    /** Additional error details */
    details?: any
  }
}

/**
 * Feed status update from publisher
 */
export interface PublisherFeedStatusMessage extends PublisherMessage {
  type: 'FEED_STATUS'
  payload: {
    /** New feed status */
    status: 'ACTIVE' | 'PAUSED' | 'STOPPED'
    /** Reason for status change */
    reason?: string
  }
}

/**
 * Consumer message - sent from consumer to gateway
 */
export interface ConsumerMessage extends BaseWsMessage {
  type: ConsumerMessageType
  /** Session ID (if established) */
  sessionId?: string
  /** Feed ID (for subscribe/unsubscribe) */
  feedId?: string
  /** Message payload */
  payload?: any
}

/**
 * Consumer subscribe message
 */
export interface ConsumerSubscribeMessage extends ConsumerMessage {
  type: 'SUBSCRIBE'
  feedId: string
  payload?: {
    /** Consumer preferences */
    preferences?: Record<string, any>
  }
}

/**
 * Consumer unsubscribe message
 */
export interface ConsumerUnsubscribeMessage extends ConsumerMessage {
  type: 'UNSUBSCRIBE'
  sessionId: string
  payload?: {
    /** Reason for unsubscribing */
    reason?: string
  }
}

/**
 * Consumer heartbeat message
 */
export interface ConsumerHeartbeatMessage extends ConsumerMessage {
  type: 'HEARTBEAT'
  sessionId?: string
}

/**
 * Consumer acknowledgment message
 */
export interface ConsumerAckMessage extends ConsumerMessage {
  type: 'ACK'
  sessionId: string
  payload: {
    /** Sequence number being acknowledged */
    sequence: string
  }
}

/**
 * Server message - sent from gateway to consumer
 */
export interface ServerMessage extends BaseWsMessage {
  type: ServerMessageType
  /** Session ID this message relates to */
  sessionId?: string
  /** Message payload */
  payload?: any
}

/**
 * Tick message to consumer
 */
export interface ServerTickMessage extends ServerMessage {
  type: 'TICK'
  sessionId: string
  payload: {
    /** Feed ID */
    feedId: string
    /** Sequence number */
    sequence: string
    /** Tick data */
    data: Record<string, any>
    /** Emission timestamp */
    emittedAt: string
    /** Cost for this tick in USDC */
    cost: string
  }
}

/**
 * Stream paused message
 */
export interface ServerStreamPausedMessage extends ServerMessage {
  type: 'STREAM_PAUSED'
  sessionId: string
  payload: {
    /** Reason for pause */
    reason: 'INSUFFICIENT_BALANCE' | 'PUBLISHER_OFFLINE' | 'FEED_INACTIVE' | 'MANUAL'
    /** Human-readable message */
    message: string
  }
}

/**
 * Stream resumed message
 */
export interface ServerStreamResumedMessage extends ServerMessage {
  type: 'STREAM_RESUMED'
  sessionId: string
  payload: {
    /** Resume message */
    message: string
  }
}

/**
 * Balance update message
 */
export interface ServerBalanceUpdateMessage extends ServerMessage {
  type: 'BALANCE_UPDATE'
  payload: {
    /** Consumer ID */
    consumerId: string
    /** Current balance in USDC */
    balance: string
    /** Escrow balance in USDC */
    escrowBalance: string
  }
}

/**
 * Session started message
 */
export interface ServerSessionStartedMessage extends ServerMessage {
  type: 'SESSION_STARTED'
  sessionId: string
  payload: {
    /** Feed ID */
    feedId: string
    /** Feed name */
    feedName: string
    /** Price per tick */
    pricePerTick: string
    /** Current balance */
    currentBalance: string
  }
}

/**
 * Session ended message
 */
export interface ServerSessionEndedMessage extends ServerMessage {
  type: 'SESSION_ENDED'
  sessionId: string
  payload: {
    /** Reason for ending */
    reason: 'CONSUMER_REQUEST' | 'INSUFFICIENT_BALANCE' | 'TIMEOUT' | 'ERROR'
    /** Total ticks consumed */
    ticksConsumed: number
    /** Total cost */
    totalCost: string
    /** Session duration in milliseconds */
    duration: number
  }
}

/**
 * Error message to consumer
 */
export interface ServerErrorMessage extends ServerMessage {
  type: 'ERROR'
  payload: {
    /** Error code */
    code: string
    /** Error message */
    message: string
    /** Additional error details */
    details?: any
  }
}

/**
 * Ping message (keep-alive)
 */
export interface ServerPingMessage extends ServerMessage {
  type: 'PING'
}

/**
 * Pong message (keep-alive response)
 */
export interface ServerPongMessage extends ServerMessage {
  type: 'PONG'
}

/**
 * Subscription confirmed message
 */
export interface ServerSubscriptionConfirmedMessage extends ServerMessage {
  type: 'SUBSCRIPTION_CONFIRMED'
  sessionId: string
  payload: {
    /** Feed ID */
    feedId: string
    /** Feed name */
    feedName: string
    /** Price per tick */
    pricePerTick: string
  }
}

/**
 * Subscription failed message
 */
export interface ServerSubscriptionFailedMessage extends ServerMessage {
  type: 'SUBSCRIPTION_FAILED'
  payload: {
    /** Feed ID that failed */
    feedId: string
    /** Error code */
    code: string
    /** Error message */
    message: string
  }
}

/**
 * WebSocket connection state
 */
export type WsConnectionState = 'CONNECTING' | 'CONNECTED' | 'DISCONNECTED' | 'ERROR'

/**
 * WebSocket event types
 */
export type WsEventType = 'OPEN' | 'CLOSE' | 'ERROR' | 'MESSAGE'

/**
 * Type guard for publisher messages
 */
export function isPublisherMessage(msg: any): msg is PublisherMessage {
  return (
    msg &&
    typeof msg === 'object' &&
    'type' in msg &&
    'feedId' in msg &&
    'timestamp' in msg
  )
}

/**
 * Type guard for consumer messages
 */
export function isConsumerMessage(msg: any): msg is ConsumerMessage {
  return msg && typeof msg === 'object' && 'type' in msg && 'timestamp' in msg
}

/**
 * Type guard for server messages
 */
export function isServerMessage(msg: any): msg is ServerMessage {
  return msg && typeof msg === 'object' && 'type' in msg && 'timestamp' in msg
}

/**
 * Type guard for tick messages
 */
export function isTickMessage(msg: ServerMessage): msg is ServerTickMessage {
  return msg.type === 'TICK'
}

/**
 * Type guard for error messages
 */
export function isErrorMessage(msg: ServerMessage): msg is ServerErrorMessage {
  return msg.type === 'ERROR'
}

// Made with Bob
