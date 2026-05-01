// ─────────────────────────────────────────────────────────────
// @streampay/shared — Shared TypeScript types
// Used by gateway, payment-service, and web app
// ─────────────────────────────────────────────────────────────

// ── WebSocket message types ───────────────────────────────────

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

// ── REST API types ─────────────────────────────────────────────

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

// ── Economics helpers ──────────────────────────────────────────

export const USDC_DECIMALS = 6
export const MICRO_USDC = 1_000_000  // 1 USDC = 1_000_000 micro-USDC

export function formatUsdc(amount: number, decimals = 6): string {
  return amount.toFixed(decimals)
}

export function usdcToMicro(usdc: number): bigint {
  return BigInt(Math.round(usdc * MICRO_USDC))
}

export function microToUsdc(micro: bigint): number {
  return Number(micro) / MICRO_USDC
}

// Estimate cost for a given duration
export function estimateCost(
  pricePerTick: number,
  tickIntervalMs: number,
  durationMs: number
): number {
  const ticks = Math.floor(durationMs / tickIntervalMs)
  return ticks * pricePerTick
}
