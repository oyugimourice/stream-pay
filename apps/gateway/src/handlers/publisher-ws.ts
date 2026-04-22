import { WebSocketServer, WebSocket } from 'ws'
import { IncomingMessage } from 'http'
import { TickMeter } from '../services/tick-meter'
import { logger } from '../utils/logger'

export function setupPublisherWS(wss: WebSocketServer, tickMeter: TickMeter) {
  wss.on('connection', (ws: WebSocket, req: IncomingMessage) => {
    // Extract feedId from path: /publish/:feedId
    const url = new URL(req.url!, `ws://localhost`)
    const feedId = url.pathname.split('/').pop()

    if (!feedId) {
      ws.close(1008, 'feedId required in path')
      return
    }

    logger.info({ feedId }, 'Publisher connected')

    ws.on('message', async (raw) => {
      try {
        const msg = JSON.parse(raw.toString())
        if (msg.type === 'TICK' && msg.payload) {
          await tickMeter.processTick(feedId, msg.payload)
        }
      } catch (err) {
        logger.error({ err, feedId }, 'Invalid publisher message')
      }
    })

    ws.on('close', () => logger.info({ feedId }, 'Publisher disconnected'))

    // Confirm connection
    ws.send(JSON.stringify({ type: 'CONNECTED', feedId, message: 'Ready to publish' }))
  })
}
