import Redis from 'ioredis'
import { EventEmitter } from 'events'
import { logger } from '../utils/logger'
import { PaymentDueEvent } from '@streampay/shared'

// ─────────────────────────────────────────────────────────────
// TickMeter
//
// The core of StreamPay's real-time billing.
// Responsibilities:
//   1. Receive ticks from publishers
//   2. Fan-out to subscribed consumers
//   3. Deduct consumer balance per tick (Redis, fast)
//   4. Enqueue Nanopayments when balance is deducted
//   5. Pause/resume streams based on balance
// ─────────────────────────────────────────────────────────────

export interface Tick {
  feedId: string
  sequence: bigint
  payload: Record<string, unknown>
  emittedAt: Date
}

export interface ConsumerSession {
  sessionId: string
  consumerId: string
  feedId: string
  pricePerTick: number // In USDC (e.g. 0.0001)
  ws: import('ws').WebSocket
}

const redis = new Redis(process.env.REDIS_URL || 'redis://localhost:6379')

// ─── Redis key helpers ────────────────────────────────────────
const balanceKey = (consumerId: string) => `balance:${consumerId}`
const sessionKey = (sessionId: string) => `session:${sessionId}`

export class TickMeter extends EventEmitter {
  // Map: feedId → Set of active consumer sessions
  private subscriptions = new Map<string, Set<ConsumerSession>>()

  // Map: feedId → current sequence number
  private sequences = new Map<string, bigint>()

  // ── Consumer balance management ───────────────────────────

  async setBalance(consumerId: string, balanceUsdc: number): Promise<void> {
    // Store as micro-USDC integer to avoid float precision issues
    const microUsdc = Math.round(balanceUsdc * 1_000_000)
    await redis.set(balanceKey(consumerId), microUsdc)
  }

  async getBalance(consumerId: string): Promise<number> {
    const raw = await redis.get(balanceKey(consumerId))
    return raw ? parseInt(raw) / 1_000_000 : 0
  }

  // Returns false if insufficient balance (stream should pause)
  async deductBalance(consumerId: string, amountUsdc: number): Promise<boolean> {
    const microUsdc = Math.round(amountUsdc * 1_000_000)
    // Atomic decrement — if result < 0, reverse it and return false
    const newBalance = await redis.decrby(balanceKey(consumerId), microUsdc)
    if (newBalance < 0) {
      await redis.incrby(balanceKey(consumerId), microUsdc) // reverse
      return false
    }
    return true
  }

  // ── Subscription management ───────────────────────────────

  subscribe(session: ConsumerSession): void {
    if (!this.subscriptions.has(session.feedId)) {
      this.subscriptions.set(session.feedId, new Set())
    }
    this.subscriptions.get(session.feedId)!.add(session)
    logger.info({ sessionId: session.sessionId, feedId: session.feedId }, 'Consumer subscribed')
  }

  unsubscribe(session: ConsumerSession): void {
    this.subscriptions.get(session.feedId)?.delete(session)
    logger.info({ sessionId: session.sessionId }, 'Consumer unsubscribed')
  }

  // ── Core tick processing ──────────────────────────────────

  async processTick(feedId: string, rawPayload: unknown): Promise<void> {
    const seq = (this.sequences.get(feedId) ?? 0n) + 1n
    this.sequences.set(feedId, seq)

    const tick: Tick = {
      feedId,
      sequence: seq,
      payload: rawPayload as Record<string, unknown>,
      emittedAt: new Date(),
    }

    const subscribers = this.subscriptions.get(feedId)
    if (!subscribers || subscribers.size === 0) return

    // Process each subscriber in parallel
    await Promise.allSettled(
      Array.from(subscribers).map((session) => this.deliverTick(tick, session))
    )

    // Emit for logging / indexer
    this.emit('tick', tick)
  }

  private async deliverTick(tick: Tick, session: ConsumerSession): Promise<void> {
    const { sessionId, consumerId, pricePerTick, ws } = session

    // 1. Try to deduct balance (instant Redis operation)
    const paid = await this.deductBalance(consumerId, pricePerTick)

    if (!paid) {
      // Balance exhausted — pause stream and notify consumer
      ws.send(JSON.stringify({
        type: 'STREAM_PAUSED',
        reason: 'INSUFFICIENT_BALANCE',
        sessionId,
        message: 'Top up your USDC balance to resume',
      }))
      this.emit('balance_exhausted', { sessionId, consumerId, feedId: tick.feedId })
      return
    }

    // 2. Deliver tick to consumer WebSocket
    const balanceUsdc = await this.getBalance(consumerId)

    ws.send(JSON.stringify({
      type: 'TICK',
      feedId: tick.feedId,
      sequence: tick.sequence.toString(),
      payload: tick.payload,
      emittedAt: tick.emittedAt.toISOString(),
    }))
    ws.send(JSON.stringify({
      type: 'BALANCE_UPDATE',
      sessionId,
      consumerId,
      balanceUsdc,
    }))

    // 3. Enqueue Nanopayment (batched in payment service)
    const paymentDue: PaymentDueEvent = {
      sessionId,
      consumerId,
      feedId: tick.feedId,
      amountUsdc: pricePerTick,
      sequence: tick.sequence.toString(),
      emittedAt: tick.emittedAt.toISOString(),
    }
    this.emit('payment_due', paymentDue)
  }

  getActiveSubscriberCount(feedId: string): number {
    return this.subscriptions.get(feedId)?.size ?? 0
  }
}
