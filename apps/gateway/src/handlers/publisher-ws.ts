import { WebSocketServer, WebSocket } from 'ws'
import { IncomingMessage } from 'http'
import { TickMeter } from '../services/tick-meter'
import { logger } from '../utils/logger'
import { db } from '@streampay/database'
import { authenticatePublisherRequest } from '../middleware/auth'

export function setupPublisherWS(wss: WebSocketServer, tickMeter: TickMeter) {
  wss.on('connection', async (ws: WebSocket, req: IncomingMessage) => {
    // Extract feedId from path: /publish/:feedId
    const url = new URL(req.url!, `ws://localhost`)
    const feedId = url.pathname.split('/').pop()

    if (!feedId) {
      ws.close(1008, 'feedId required in path')
      return
    }

    const feed = await db.feed.findUnique({ where: { id: feedId } }).catch(() => null)
    if (!feed || feed.status !== 'ACTIVE') {
      ws.close(1008, 'Feed not found or inactive')
      return
    }

    const auth = await authenticatePublisherRequest(req, url).catch((err) => {
      logger.warn({ err, feedId }, 'Publisher authentication failed')
      return null
    })

    if (!auth) {
      ws.close(1008, 'Publisher authentication required')
      return
    }

    if (feed.publisherId !== auth.user.id) {
      ws.close(1008, 'API key is not allowed to publish this feed')
      return
    }

    logger.info({ feedId, publisherId: auth.user.id }, 'Publisher connected')

    ws.on('message', async (raw) => {
      try {
        const msg = JSON.parse(raw.toString())
        if (msg.type === 'TICK' && msg.payload) {
          await tickMeter.processTick(feedId, msg.payload)
        }
      } catch (err) {
        logger.error({ err, feedId, publisherId: auth.user.id }, 'Invalid publisher message')
      }
    })

    ws.on('close', () => logger.info({ feedId, publisherId: auth.user.id }, 'Publisher disconnected'))

    // Confirm connection
    ws.send(JSON.stringify({ type: 'CONNECTED', feedId, message: 'Ready to publish' }))
  })
}
