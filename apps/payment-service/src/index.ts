import 'dotenv/config'
import { db } from '@streampay/database'
import { PaymentQueue } from './queue/payment-queue'
import { CircleClient } from './circle/circle-client'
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
// ─────────────────────────────────────────────────────────────

const circle = new CircleClient()
const subscriber = new Redis(process.env.REDIS_URL || 'redis://localhost:6379')
const PAYMENT_DUE_CHANNEL = process.env.PAYMENT_DUE_CHANNEL || 'streampay:payment_due'
const queue = new PaymentQueue({
  batchIntervalMs: parseInt(process.env.PAYMENT_BATCH_INTERVAL_MS || '100'),
  maxBatchSize: parseInt(process.env.PAYMENT_MAX_BATCH_SIZE || '50'),
  onBatch: processBatch,
})

interface PendingPayment {
  sessionId: string
  consumerId: string
  feedId: string
  amountUsdc: number
  ticksCovered: number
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

      const platformFeeBps = parseInt(process.env.PLATFORM_FEE_BPS || '500')
      const platformFee = payment.amountUsdc * (platformFeeBps / 10000)
      const publisherAmount = payment.amountUsdc - platformFee

      // Submit to Circle Nanopayments API
      const circleResult = await circle.submitNanopayment({
        fromWalletId: session.consumer.wallet!.circleWalletId!,
        toAddress: session.feed.publisher.wallet!.arcAddress,
        amountUsdc: publisherAmount,
        idempotencyKey: `${payment.sessionId}:${payment.ticksCovered}:${Math.round(payment.amountUsdc * 1_000_000)}`,
      })

      // Record payment in DB
      await db.payment.create({
        data: {
          sessionId: payment.sessionId,
          amountUsdc: payment.amountUsdc,
          ticksCovered: payment.ticksCovered,
          platformFeeUsdc: platformFee,
          status: 'SUBMITTED',
          circlePaymentId: circleResult.id,
          arcTxHash: circleResult.txHash || null,
        }
      })

      // Update session stats
      await db.streamSession.update({
        where: { id: payment.sessionId },
        data: {
          totalSpentUsdc: { increment: payment.amountUsdc },
          totalPayments: { increment: 1 },
          lastTickAt: new Date(),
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
    })
  } catch (err) {
    logger.error({ err, rawMessage }, 'Failed to parse payment event')
  }
})

subscriber.subscribe(PAYMENT_DUE_CHANNEL).catch((err) => {
  logger.error({ err, channel: PAYMENT_DUE_CHANNEL }, 'Failed to subscribe to payment events')
  process.exit(1)
})

queue.start()
logger.info('Payment service started')
