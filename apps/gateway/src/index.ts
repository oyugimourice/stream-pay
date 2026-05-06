import 'dotenv/config'
import express from 'express'
import { createServer } from 'http'
import { WebSocketServer } from 'ws'
import { db } from '@streampay/database'
import { registerRoutes } from './handlers/routes'
import { authRoutes } from './handlers/auth-routes'
import { registerWalletRoutes } from './handlers/wallet-routes'
import { setupPublisherWS } from './handlers/publisher-ws'
import { setupConsumerWS } from './handlers/consumer-ws'
import { TickMeter } from './services/tick-meter'
import { SessionManager } from './services/session-manager'
import { logger } from './utils/logger'
import Redis from 'ioredis'
import { PaymentDueEvent } from '@streampay/shared'

const PORT = parseInt(process.env.GATEWAY_PORT || '4000')
const PAYMENT_DUE_CHANNEL = process.env.PAYMENT_DUE_CHANNEL || 'streampay:payment_due'

async function bootstrap() {
  await db.$connect()

  const app = express()
  app.use(express.json())

  // Auth routes (registration, login, token refresh)
  app.use('/auth', authRoutes)

  // Wallet routes (balance, deposits, withdrawals)
  registerWalletRoutes(app)

  // HTTP REST routes (feed registry, session start, balance queries)
  registerRoutes(app)

  const httpServer = createServer(app)

  // Publisher WebSocket server (publishers stream data to gateway)
  const publisherWss = new WebSocketServer({ noServer: true })
  // Consumer WebSocket server (consumers receive data ticks)
  const consumerWss = new WebSocketServer({ noServer: true })

  // Shared services
  const tickMeter = new TickMeter()
  const sessionManager = new SessionManager()
  const redisPublisher = new Redis(process.env.REDIS_URL || 'redis://localhost:6379')

  setupPublisherWS(publisherWss, tickMeter)
  setupConsumerWS(consumerWss, tickMeter, sessionManager)

  tickMeter.on('payment_due', async (event: PaymentDueEvent) => {
    await redisPublisher.publish(PAYMENT_DUE_CHANNEL, JSON.stringify(event))
  })

  tickMeter.on('balance_exhausted', async ({ sessionId }) => {
    await sessionManager.pauseSession(sessionId)
  })

  tickMeter.on('tick', async ({ feedId, sequence, payload, emittedAt }) => {
    try {
      await db.$transaction([
        db.tickLog.create({
          data: {
            feedId,
            sequence,
            payload,
            emittedAt,
          },
        }),
        db.feed.update({
          where: { id: feedId },
          data: {
            totalTicksEmitted: { increment: 1n },
            activeSubscribers: tickMeter.getActiveSubscriberCount(feedId),
          },
        }),
      ])
    } catch (err) {
      logger.error({ err, feedId }, 'Failed to persist tick data')
    }
  })

  // Route upgrade requests to correct WS server by path
  httpServer.on('upgrade', (request, socket, head) => {
    const url = new URL(request.url!, `ws://localhost:${PORT}`)
    if (url.pathname.startsWith('/publish')) {
      publisherWss.handleUpgrade(request, socket, head, (ws) =>
        publisherWss.emit('connection', ws, request))
    } else if (url.pathname.startsWith('/stream')) {
      consumerWss.handleUpgrade(request, socket, head, (ws) =>
        consumerWss.emit('connection', ws, request))
    } else {
      socket.destroy()
    }
  })

  httpServer.listen(PORT, () => {
    logger.info(`StreamPay Gateway running on port ${PORT}`)
    logger.info(`Publisher WS: ws://localhost:${PORT}/publish/:feedId`)
    logger.info(`Consumer WS:  ws://localhost:${PORT}/stream/:feedId`)
  })
}

bootstrap().catch((err) => {
  logger.error({ err }, 'Gateway failed to start')
  process.exit(1)
})
