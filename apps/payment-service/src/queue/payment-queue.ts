// ─────────────────────────────────────────────────────────────
// PaymentQueue
//
// Batches incoming tick payments into windows of `batchIntervalMs`
// to reduce Circle API call frequency while keeping settlement
// near-real-time (100ms default latency).
//
// Economics: 100ms window means ~10 API calls/second per session
// instead of 1 API call per tick. At 1 tick/sec that's still 1
// call/sec — but at 10 ticks/sec it saves 10x in API overhead.
// ─────────────────────────────────────────────────────────────

interface QueueItem {
  sessionId: string
  consumerId: string
  feedId: string
  amountUsdc: number
  ticksCovered: number
  firstSequence: string
  lastSequence: string
}

interface QueueConfig {
  batchIntervalMs: number
  maxBatchSize: number
  onBatch: (items: QueueItem[]) => Promise<void>
}

export class PaymentQueue {
  private queue: QueueItem[] = []
  private timer: NodeJS.Timeout | null = null
  private config: QueueConfig

  constructor(config: QueueConfig) {
    this.config = config
  }

  // Accumulate items — consolidates same session's payments
  enqueue(
    item: Omit<QueueItem, 'ticksCovered' | 'firstSequence' | 'lastSequence'> & {
      ticksCovered?: number
      sequence: string
    }
  ): void {
    const existing = this.queue.find((q) => q.sessionId === item.sessionId)
    if (existing) {
      // Merge: sum amounts and tick counts for same session
      existing.amountUsdc += item.amountUsdc
      existing.ticksCovered += item.ticksCovered ?? 1
      existing.lastSequence = item.sequence
    } else {
      this.queue.push({
        sessionId: item.sessionId,
        consumerId: item.consumerId,
        feedId: item.feedId,
        amountUsdc: item.amountUsdc,
        ticksCovered: item.ticksCovered ?? 1,
        firstSequence: item.sequence,
        lastSequence: item.sequence,
      })
    }

    // Flush immediately if at capacity
    if (this.queue.length >= this.config.maxBatchSize) {
      this.flush()
    }
  }

  private async flush(): Promise<void> {
    if (this.queue.length === 0) return
    const batch = this.queue.splice(0)
    await this.config.onBatch(batch).catch(console.error)
  }

  start(): void {
    this.timer = setInterval(() => this.flush(), this.config.batchIntervalMs)
  }

  stop(): void {
    if (this.timer) clearInterval(this.timer)
    this.flush()  // Drain remaining items
  }
}
