import 'dotenv/config'
import { config, logConfiguration } from './config'
import { db } from '@streampay/database'
import { PaymentQueue } from './queue/payment-queue'
import { CircleClient } from './circle/circle-client'
import { BlockchainClient } from './settlement/blockchain-client'
import { SettlementService } from './settlement/settlement-service'
import { BalanceSyncService } from './settlement/balance-sync'
import { logger } from './utils/logger'
import Redis from 'ioredis'
import { PaymentDueEvent } from '@streampay/shared'

// ─────────────────────────────────────────────────────────────
// Payment Service
//
// Receives payment_due events from the Gateway (via Redis pub/sub)
// Batches them into 100ms windows
// Submits to Circle Nanopayments API
// Records confirmed transactions in Neon DB
// Settles payments on-chain via StreamEscrow contract
// ─────────────────────────────────────────────────────────────

// Log configuration on startup
logConfiguration()

// Initialize Circle client for off-chain payments
const circle = new CircleClient()

// Initialize blockchain client for on-chain settlements
const blockchainClient = new BlockchainClient({
  rpcUrl: config.blockchain.rpcUrl,
  privateKey: config.blockchain.settlementPrivateKey,
  escrowContractAddress: config.blockchain.escrowContractAddress,
  gasLimit: config.blockchain.settlementGasLimit,
})

// Initialize settlement service
const settlementService = new SettlementService({
  blockchainClient,
  batchSize: config.blockchain.settlementBatchSize,
  processingIntervalMs: config.blockchain.settlementIntervalMs,
  maxRetries: config.blockchain.settlementMaxRetries,
  retryDelayMs: config.blockchain.settlementRetryDelayMs,
})

// Initialize balance sync service
const balanceSyncService = new BalanceSyncService({
  blockchainClient,
  syncIntervalMs: config.balanceSync.syncIntervalMs,
  discrepancyThresholdUsdc: config.balanceSync.discrepancyThresholdUsdc,
})

// Initialize Redis subscriber and payment queue
const subscriber = new Redis(config.redis.url)
const queue = new PaymentQueue({
  batchIntervalMs: config.service.batchIntervalMs,
  maxBatchSize: config.service.maxBatchSize,
  onBatch: processBatch,
})

interface PendingPayment {
  sessionId: string
  consumerId: string
  feedId: string
  amountUsdc: number
  ticksCovered: number
  firstSequence: string
  lastSequence: string
}

function roundUsdc(amount: number): number {
  return Number(amount.toFixed(10))
}

async function processBatch(payments: PendingPayment[]): Promise<void> {
  if (payments.length === 0) return

  logger.info({ count: payments.length }, 'Processing payment batch')

  for (const payment of payments) {
    try {
      const session = await db.streamSession.findUnique({
        where: { id: payment.sessionId },
        include: {
          consumer: { include: { wallet: true } },
          feed: { include: { publisher: { include: { wallet: true } } } }
        }
      })

      if (!session) continue

      if (session.consumerId !== payment.consumerId || session.feedId !== payment.feedId) {
        throw new Error('Payment event does not match the stream session')
      }

      const consumerWallet = session.consumer.wallet
      if (!consumerWallet?.circleWalletId) {
        throw new Error('Consumer Circle wallet is missing')
      }

      const publisherWallet = session.feed.publisher.wallet
      if (!publisherWallet?.arcAddress) {
        throw new Error('Publisher payout wallet is missing')
      }

      const platformFee = roundUsdc(payment.amountUsdc * (config.platform.feeBps / 10000))
      const publisherAmount = roundUsdc(payment.amountUsdc - platformFee)
      const idempotencyKey = [
        payment.sessionId,
        payment.firstSequence,
        payment.lastSequence,
        Math.round(payment.amountUsdc * 1_000_000),
      ].join(':')

      // Submit to Circle Nanopayments API
      const circleResult = await circle.submitNanopayment({
        fromWalletId: consumerWallet.circleWalletId,
        toAddress: publisherWallet.arcAddress,
        amountUsdc: publisherAmount,
        idempotencyKey,
      })

      await db.$transaction(async (tx) => {
        const paymentRecord = await tx.payment.create({
          data: {
            sessionId: payment.sessionId,
            amountUsdc: payment.amountUsdc,
            ticksCovered: payment.ticksCovered,
            platformFeeUsdc: platformFee,
            status: 'PENDING', // Changed from SUBMITTED - will be CONFIRMED after on-chain settlement
            circlePaymentId: circleResult.id || null,
            arcTxHash: circleResult.txHash || null,
          }
        })

        // Queue payment for on-chain settlement
        await settlementService.queuePayment(paymentRecord.id).catch((err) => {
          logger.error({
            error: err.message,
            paymentId: paymentRecord.id
          }, 'Failed to queue payment for settlement')
        })

        await tx.streamSession.update({
          where: { id: payment.sessionId },
          data: {
            ticksReceived: { increment: payment.ticksCovered },
            totalSpentUsdc: { increment: payment.amountUsdc },
            totalPayments: { increment: 1 },
            lastTickAt: new Date(),
          }
        })

        await tx.wallet.update({
          where: { userId: session.consumerId },
          data: {
            escrowBalanceUsdc: { decrement: payment.amountUsdc },
            totalSpent: { increment: payment.amountUsdc },
          },
        })

        await tx.wallet.update({
          where: { userId: session.feed.publisherId },
          data: {
            walletBalanceUsdc: { increment: publisherAmount },
            totalEarned: { increment: publisherAmount },
          },
        })

        await tx.feed.update({
          where: { id: session.feedId },
          data: {
            totalRevenue: { increment: publisherAmount },
          },
        })

        await tx.transaction.createMany({
          data: [
            {
              userId: session.consumerId,
              type: 'TICK_PAYMENT',
              amountUsdc: -payment.amountUsdc,
              arcTxHash: circleResult.txHash || null,
              paymentId: paymentRecord.id,
              feedId: session.feedId,
              sessionId: session.id,
              memo: `Paid ${payment.ticksCovered} tick(s) for ${session.feed.name}`,
            },
            {
              userId: session.feed.publisherId,
              type: 'TICK_PAYMENT',
              amountUsdc: publisherAmount,
              arcTxHash: circleResult.txHash || null,
              paymentId: paymentRecord.id,
              feedId: session.feedId,
              sessionId: session.id,
              memo: `Earned from ${payment.ticksCovered} tick(s) on ${session.feed.name}`,
            },
          ],
        })

        if (config.platform.feeUserId && platformFee > 0) {
          await tx.transaction.create({
            data: {
              userId: config.platform.feeUserId,
              type: 'PLATFORM_FEE',
              amountUsdc: platformFee,
              arcTxHash: circleResult.txHash || null,
              paymentId: paymentRecord.id,
              feedId: session.feedId,
              sessionId: session.id,
              memo: `Platform fee for ${payment.ticksCovered} tick(s) on ${session.feed.name}`,
            },
          })
        }
      })

    } catch (err) {
      logger.error({ err, sessionId: payment.sessionId }, 'Payment batch item failed')
    }
  }
}

subscriber.on('message', (_channel, rawMessage) => {
  try {
    const event = JSON.parse(rawMessage) as PaymentDueEvent
    queue.enqueue({
      sessionId: event.sessionId,
      consumerId: event.consumerId,
      feedId: event.feedId,
      amountUsdc: event.amountUsdc,
      sequence: event.sequence,
    })
  } catch (err) {
    logger.error({ err, rawMessage }, 'Failed to parse payment event')
  }
})

// Subscribe to payment events
subscriber.subscribe(config.redis.channels.paymentDue).catch((err) => {
  logger.error({ err, channel: config.redis.channels.paymentDue }, 'Failed to subscribe to payment events')
  process.exit(1)
})

// Start all services
queue.start()
settlementService.start()
balanceSyncService.start()

logger.info('Payment service started with settlement and balance sync')

// Graceful shutdown
process.on('SIGTERM', () => {
  logger.info('SIGTERM received, shutting down gracefully')
  queue.stop()
  settlementService.stop()
  balanceSyncService.stop()
  subscriber.disconnect()
  process.exit(0)
})

process.on('SIGINT', () => {
  logger.info('SIGINT received, shutting down gracefully')
  queue.stop()
  settlementService.stop()
  balanceSyncService.stop()
  subscriber.disconnect()
  process.exit(0)
})
