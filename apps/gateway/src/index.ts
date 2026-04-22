import 'dotenv/config'
import express from 'express'
import { createServer } from 'http'
import { WebSocketServer } from 'ws'
import { db } from '@streampay/database'
import { registerRoutes } from './handlers/routes'
import { setupPublisherWS } from './handlers/publisher-ws'
import { setupConsumerWS } from './handlers/consumer-ws'
import { TickMeter } from './services/tick-meter'
import { SessionManager } from './services/session-manager'
import { logger } from './utils/logger'

const PORT = parseInt(process.env.GATEWAY_PORT || '4000')

async function bootstrap() {
  const app = express()
  app.use(express.json())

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

  setupPublisherWS(publisherWss, tickMeter)
  setupConsumerWS(consumerWss, tickMeter, sessionManager)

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
