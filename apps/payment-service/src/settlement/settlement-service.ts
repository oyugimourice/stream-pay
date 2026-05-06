import { db } from '@streampay/database'
import { BlockchainClient, SettlementParams } from './blockchain-client'
import { SettlementQueue, PendingSettlement, SettlementResult } from './settlement-queue'
import { logger } from '../utils/logger'
import { ethers } from 'ethers'

// ─────────────────────────────────────────────────────────────
// SettlementService
//
// Orchestrates on-chain payment settlement:
// - Queues payments for settlement
// - Batches settlements by publisher
// - Calls StreamEscrow.settlePayment() for each batch
// - Updates payment status to CONFIRMED
// - Records transaction hashes and gas costs
// - Handles failures with retry logic
// ─────────────────────────────────────────────────────────────

export interface SettlementServiceConfig {
  blockchainClient: BlockchainClient
  batchSize: number
  processingIntervalMs: number
  maxRetries: number
  retryDelayMs: number
}

export interface SettlementStatus {
  paymentId: string
  status: 'PENDING' | 'PROCESSING' | 'CONFIRMED' | 'FAILED' | 'IN_DLQ'
  retryCount: number
  lastError?: string
  txHash?: string
  blockNumber?: bigint
}

export class SettlementService {
  private blockchainClient: BlockchainClient
  private settlementQueue: SettlementQueue
  private config: SettlementServiceConfig

  constructor(config: SettlementServiceConfig) {
    this.config = config
    this.blockchainClient = config.blockchainClient

    // Initialize settlement queue
    this.settlementQueue = new SettlementQueue({
      maxRetries: config.maxRetries,
      retryDelayMs: config.retryDelayMs,
      batchSize: config.batchSize,
      processingIntervalMs: config.processingIntervalMs,
      onBatch: (settlements) => this.processBatch(settlements),
    })

    logger.info('SettlementService initialized')
  }

  /**
   * Start the settlement service
   */
  start(): void {
    this.settlementQueue.start()
    logger.info('SettlementService started')
  }

  /**
   * Stop the settlement service
   */
  stop(): void {
    this.settlementQueue.stop()
    logger.info('SettlementService stopped')
  }

  /**
   * Queue a payment for settlement
   */
  async queuePayment(paymentId: string): Promise<void> {
    try {
      // Fetch payment details from database
      const payment = await db.payment.findUnique({
        where: { id: paymentId },
        include: {
          session: {
            include: {
              consumer: { include: { wallet: true } },
              feed: { include: { publisher: { include: { wallet: true } } } },
            },
          },
        },
      })

      if (!payment) {
        throw new Error(`Payment ${paymentId} not found`)
      }

      if (payment.status === 'CONFIRMED') {
        logger.debug({ paymentId }, 'Payment already confirmed, skipping')
        return
      }

      const consumerWallet = payment.session.consumer.wallet
      const publisherWallet = payment.session.feed.publisher.wallet

      if (!consumerWallet?.arcAddress) {
        throw new Error('Consumer Arc address not found')
      }

      if (!publisherWallet?.arcAddress) {
        throw new Error('Publisher Arc address not found')
      }

      // Add to settlement queue
      this.settlementQueue.enqueue({
        paymentId: payment.id,
        sessionId: payment.sessionId,
        consumerId: payment.session.consumerId,
        consumerAddress: consumerWallet.arcAddress,
        publisherId: payment.session.feed.publisherId,
        publisherAddress: publisherWallet.arcAddress,
        feedId: payment.session.feedId,
        amountUsdc: Number(payment.amountUsdc),
      })

      logger.info({ paymentId }, 'Payment queued for settlement')
    } catch (error: any) {
      logger.error({
        error: error.message,
        paymentId,
      }, 'Failed to queue payment for settlement')
      throw error
    }
  }

  /**
   * Process a batch of settlements
   */
  private async processBatch(settlements: PendingSettlement[]): Promise<SettlementResult[]> {
    const results: SettlementResult[] = []

    // Group settlements by publisher for efficient batching
    const byPublisher = this.groupByPublisher(settlements)

    for (const [publisherId, publisherSettlements] of byPublisher.entries()) {
      logger.info({
        publisherId,
        count: publisherSettlements.length,
      }, 'Processing settlements for publisher')

      for (const settlement of publisherSettlements) {
        const result = await this.settlePayment(settlement)
        results.push(result)
      }
    }

    return results
  }

  /**
   * Settle a single payment on-chain
   */
  private async settlePayment(settlement: PendingSettlement): Promise<SettlementResult> {
    const { paymentId, consumerAddress, publisherAddress, amountUsdc, feedId, sessionId } = settlement

    try {
      // Convert USDC amount to wei (6 decimals)
      const amountWei = ethers.parseUnits(amountUsdc.toString(), 6)

      // Prepare settlement parameters
      const params: SettlementParams = {
        consumer: consumerAddress,
        publisher: publisherAddress,
        amount: amountWei,
        feedId,
        sessionId,
      }

      // Submit settlement transaction
      const receipt = await this.blockchainClient.settlePayment(params)

      // Update payment status in database
      await db.payment.update({
        where: { id: paymentId },
        data: {
          status: 'CONFIRMED',
          arcTxHash: receipt.hash,
          arcBlockNumber: BigInt(receipt.blockNumber),
          settledAt: new Date(),
        },
      })

      logger.info({
        paymentId,
        txHash: receipt.hash,
        blockNumber: receipt.blockNumber,
        gasUsed: receipt.gasUsed.toString(),
      }, 'Payment settled successfully')

      return {
        success: true,
        paymentId,
        txHash: receipt.hash,
        blockNumber: BigInt(receipt.blockNumber),
        gasUsed: receipt.gasUsed,
      }
    } catch (error: any) {
      logger.error({
        error: error.message,
        paymentId,
        consumerAddress,
        publisherAddress,
        amountUsdc,
      }, 'Settlement failed')

      // Update payment with error
      await db.payment.update({
        where: { id: paymentId },
        data: {
          retryCount: { increment: 1 },
          lastError: error.message,
        },
      }).catch((dbError) => {
        logger.error({
          error: dbError.message,
          paymentId,
        }, 'Failed to update payment error in database')
      })

      return {
        success: false,
        paymentId,
        error: error.message,
      }
    }
  }

  /**
   * Group settlements by publisher for efficient processing
   */
  private groupByPublisher(settlements: PendingSettlement[]): Map<string, PendingSettlement[]> {
    const grouped = new Map<string, PendingSettlement[]>()

    for (const settlement of settlements) {
      const existing = grouped.get(settlement.publisherId) || []
      existing.push(settlement)
      grouped.set(settlement.publisherId, existing)
    }

    return grouped
  }

  /**
   * Retry a failed settlement
   */
  async retrySettlement(paymentId: string): Promise<void> {
    const success = this.settlementQueue.retryPayment(paymentId)
    
    if (!success) {
      // Payment not in queue, try to re-queue it
      await this.queuePayment(paymentId)
    }

    logger.info({ paymentId }, 'Settlement retry initiated')
  }

  /**
   * Get settlement status for a payment
   */
  async getSettlementStatus(paymentId: string): Promise<SettlementStatus> {
    // Check database first
    const payment = await db.payment.findUnique({
      where: { id: paymentId },
      select: {
        id: true,
        status: true,
        retryCount: true,
        lastError: true,
        arcTxHash: true,
        arcBlockNumber: true,
      },
    })

    if (!payment) {
      throw new Error(`Payment ${paymentId} not found`)
    }

    // Check if in queue
    const queuedSettlement = this.settlementQueue.getSettlement(paymentId)
    
    let status: SettlementStatus['status'] = 'PENDING'
    
    if (payment.status === 'CONFIRMED') {
      status = 'CONFIRMED'
    } else if (queuedSettlement) {
      // Check if in DLQ
      const dlq = this.settlementQueue.getDeadLetterQueue()
      const inDlq = dlq.some((s) => s.paymentId === paymentId)
      status = inDlq ? 'IN_DLQ' : 'PROCESSING'
    } else if (payment.status === 'FAILED') {
      status = 'FAILED'
    }

    return {
      paymentId: payment.id,
      status,
      retryCount: payment.retryCount,
      lastError: payment.lastError || undefined,
      txHash: payment.arcTxHash || undefined,
      blockNumber: payment.arcBlockNumber ? BigInt(payment.arcBlockNumber.toString()) : undefined,
    }
  }

  /**
   * Get queue statistics
   */
  getQueueStats() {
    return this.settlementQueue.getStats()
  }

  /**
   * Get dead letter queue entries
   */
  getDeadLetterQueue() {
    return this.settlementQueue.getDeadLetterQueue()
  }

  /**
   * Clear dead letter queue
   */
  clearDeadLetterQueue(): void {
    this.settlementQueue.clearDeadLetterQueue()
  }

  /**
   * Health check for settlement service
   */
  async healthCheck(): Promise<{
    healthy: boolean
    blockchainHealthy: boolean
    queueSize: number
    dlqSize: number
  }> {
    const blockchainHealthy = await this.blockchainClient.healthCheck()
    const stats = this.settlementQueue.getStats()

    return {
      healthy: blockchainHealthy && stats.dlqSize < 100, // Arbitrary threshold
      blockchainHealthy,
      queueSize: stats.queueSize,
      dlqSize: stats.dlqSize,
    }
  }
}

// Made with Bob
