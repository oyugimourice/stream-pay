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

      const platformFeeBps = parseInt(process.env.PLATFORM_FEE_BPS || '500')
      const platformFee = roundUsdc(payment.amountUsdc * (platformFeeBps / 10000))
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
            status: 'SUBMITTED',
            circlePaymentId: circleResult.id || null,
            arcTxHash: circleResult.txHash || null,
          }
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

        const platformFeeUserId = process.env.PLATFORM_FEE_USER_ID
        if (platformFeeUserId && platformFee > 0) {
          await tx.transaction.create({
            data: {
              userId: platformFeeUserId,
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

subscriber.subscribe(PAYMENT_DUE_CHANNEL).catch((err) => {
  logger.error({ err, channel: PAYMENT_DUE_CHANNEL }, 'Failed to subscribe to payment events')
  process.exit(1)
})

queue.start()
logger.info('Payment service started')
