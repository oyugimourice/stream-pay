import { logger } from '../utils/logger'

// ─────────────────────────────────────────────────────────────
// SettlementQueue
//
// Manages pending settlements with retry logic:
// - Batches payments for efficient processing
// - Implements exponential backoff for retries
// - Maintains dead letter queue for persistent failures
// - Tracks settlement status and errors
// ─────────────────────────────────────────────────────────────

export interface PendingSettlement {
  paymentId: string
  sessionId: string
  consumerId: string
  consumerAddress: string
  publisherId: string
  publisherAddress: string
  feedId: string
  amountUsdc: number
  retryCount: number
  lastError?: string
  enqueuedAt: Date
  lastAttemptAt?: Date
}

export interface SettlementResult {
  success: boolean
  paymentId: string
  txHash?: string
  blockNumber?: bigint
  gasUsed?: bigint
  error?: string
}

export interface SettlementQueueConfig {
  maxRetries: number
  retryDelayMs: number
  batchSize: number
  processingIntervalMs: number
  onBatch: (settlements: PendingSettlement[]) => Promise<SettlementResult[]>
}

export class SettlementQueue {
  private queue: Map<string, PendingSettlement> = new Map()
  private deadLetterQueue: Map<string, PendingSettlement> = new Map()
  private processing: boolean = false
  private timer: NodeJS.Timeout | null = null
  private config: SettlementQueueConfig

  constructor(config: SettlementQueueConfig) {
    this.config = config
    logger.info({
      maxRetries: config.maxRetries,
      retryDelayMs: config.retryDelayMs,
      batchSize: config.batchSize,
      processingIntervalMs: config.processingIntervalMs,
    }, 'SettlementQueue initialized')
  }

  /**
   * Add a payment to the settlement queue
   */
  enqueue(settlement: Omit<PendingSettlement, 'retryCount' | 'enqueuedAt'>): void {
    const existing = this.queue.get(settlement.paymentId)
    
    if (existing) {
      logger.debug({ paymentId: settlement.paymentId }, 'Payment already in queue')
      return
    }

    const pendingSettlement: PendingSettlement = {
      ...settlement,
      retryCount: 0,
      enqueuedAt: new Date(),
    }

    this.queue.set(settlement.paymentId, pendingSettlement)
    
    logger.debug({
      paymentId: settlement.paymentId,
      queueSize: this.queue.size,
    }, 'Payment added to settlement queue')
  }

  /**
   * Start processing the queue at regular intervals
   */
  start(): void {
    if (this.timer) {
      logger.warn('Settlement queue already started')
      return
    }

    this.timer = setInterval(
      () => this.processQueue(),
      this.config.processingIntervalMs
    )

    logger.info('Settlement queue started')
  }

  /**
   * Stop processing the queue
   */
  stop(): void {
    if (this.timer) {
      clearInterval(this.timer)
      this.timer = null
      logger.info('Settlement queue stopped')
    }
  }

  /**
   * Process the next batch of settlements
   */
  private async processQueue(): Promise<void> {
    if (this.processing) {
      logger.debug('Settlement batch already processing, skipping')
      return
    }

    if (this.queue.size === 0) {
      return
    }

    this.processing = true

    try {
      // Get settlements ready for processing
      const readySettlements = this.getReadySettlements()

      if (readySettlements.length === 0) {
        return
      }

      logger.info({
        count: readySettlements.length,
        queueSize: this.queue.size,
      }, 'Processing settlement batch')

      // Process batch
      const results = await this.config.onBatch(readySettlements)

      // Handle results
      for (const result of results) {
        await this.handleResult(result)
      }

    } catch (error: any) {
      logger.error({
        error: error.message,
        stack: error.stack,
      }, 'Settlement batch processing failed')
    } finally {
      this.processing = false
    }
  }

  /**
   * Get settlements that are ready for processing
   * (not waiting for retry delay)
   */
  private getReadySettlements(): PendingSettlement[] {
    const now = Date.now()
    const ready: PendingSettlement[] = []

    for (const settlement of this.queue.values()) {
      // Check if settlement is ready (not in retry backoff)
      if (this.isReadyForProcessing(settlement, now)) {
        ready.push(settlement)
        
        if (ready.length >= this.config.batchSize) {
          break
        }
      }
    }

    return ready
  }

  /**
   * Check if a settlement is ready for processing
   */
  private isReadyForProcessing(settlement: PendingSettlement, now: number): boolean {
    // First attempt - always ready
    if (!settlement.lastAttemptAt) {
      return true
    }

    // Calculate exponential backoff delay
    const backoffMs = this.calculateBackoff(settlement.retryCount)
    const nextAttemptTime = settlement.lastAttemptAt.getTime() + backoffMs

    return now >= nextAttemptTime
  }

  /**
   * Calculate exponential backoff delay
   */
  private calculateBackoff(retryCount: number): number {
    // Exponential backoff: baseDelay * 2^retryCount
    // Max backoff: 5 minutes
    const backoff = this.config.retryDelayMs * Math.pow(2, retryCount)
    return Math.min(backoff, 5 * 60 * 1000)
  }

  /**
   * Handle settlement result
   */
  private async handleResult(result: SettlementResult): Promise<void> {
    const settlement = this.queue.get(result.paymentId)
    
    if (!settlement) {
      logger.warn({ paymentId: result.paymentId }, 'Settlement not found in queue')
      return
    }

    if (result.success) {
      // Success - remove from queue
      this.queue.delete(result.paymentId)
      
      logger.info({
        paymentId: result.paymentId,
        txHash: result.txHash,
        blockNumber: result.blockNumber?.toString(),
        gasUsed: result.gasUsed?.toString(),
        retryCount: settlement.retryCount,
      }, 'Settlement successful')
      
    } else {
      // Failure - retry or move to DLQ
      settlement.retryCount++
      settlement.lastError = result.error
      settlement.lastAttemptAt = new Date()

      if (settlement.retryCount >= this.config.maxRetries) {
        // Max retries reached - move to dead letter queue
        this.queue.delete(result.paymentId)
        this.deadLetterQueue.set(result.paymentId, settlement)
        
        logger.error({
          paymentId: result.paymentId,
          retryCount: settlement.retryCount,
          error: result.error,
        }, 'Settlement failed after max retries - moved to DLQ')
        
      } else {
        // Schedule retry
        const backoffMs = this.calculateBackoff(settlement.retryCount)
        
        logger.warn({
          paymentId: result.paymentId,
          retryCount: settlement.retryCount,
          maxRetries: this.config.maxRetries,
          nextRetryIn: `${Math.round(backoffMs / 1000)}s`,
          error: result.error,
        }, 'Settlement failed - will retry')
      }
    }
  }

  /**
   * Retry a specific payment (e.g., after manual intervention)
   */
  retryPayment(paymentId: string): boolean {
    // Check if in DLQ
    const dlqSettlement = this.deadLetterQueue.get(paymentId)
    if (dlqSettlement) {
      // Move back to main queue and reset retry count
      dlqSettlement.retryCount = 0
      dlqSettlement.lastAttemptAt = undefined
      this.queue.set(paymentId, dlqSettlement)
      this.deadLetterQueue.delete(paymentId)
      
      logger.info({ paymentId }, 'Payment moved from DLQ back to queue')
      return true
    }

    // Check if in main queue
    const settlement = this.queue.get(paymentId)
    if (settlement) {
      // Reset last attempt to trigger immediate retry
      settlement.lastAttemptAt = undefined
      
      logger.info({ paymentId }, 'Payment retry scheduled')
      return true
    }

    logger.warn({ paymentId }, 'Payment not found in queue or DLQ')
    return false
  }

  /**
   * Get queue statistics
   */
  getStats(): {
    queueSize: number
    dlqSize: number
    processing: boolean
    oldestEnqueued?: Date
  } {
    let oldestEnqueued: Date | undefined

    for (const settlement of this.queue.values()) {
      if (!oldestEnqueued || settlement.enqueuedAt < oldestEnqueued) {
        oldestEnqueued = settlement.enqueuedAt
      }
    }

    return {
      queueSize: this.queue.size,
      dlqSize: this.deadLetterQueue.size,
      processing: this.processing,
      oldestEnqueued,
    }
  }

  /**
   * Get dead letter queue entries
   */
  getDeadLetterQueue(): PendingSettlement[] {
    return Array.from(this.deadLetterQueue.values())
  }

  /**
   * Clear dead letter queue (after manual resolution)
   */
  clearDeadLetterQueue(): void {
    const size = this.deadLetterQueue.size
    this.deadLetterQueue.clear()
    logger.info({ clearedCount: size }, 'Dead letter queue cleared')
  }

  /**
   * Get pending settlement by payment ID
   */
  getSettlement(paymentId: string): PendingSettlement | undefined {
    return this.queue.get(paymentId) || this.deadLetterQueue.get(paymentId)
  }
}

// Made with Bob
