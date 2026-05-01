import { WebSocketServer, WebSocket } from 'ws'
import { IncomingMessage } from 'http'
import { TickMeter, ConsumerSession } from '../services/tick-meter'
import { SessionManager } from '../services/session-manager'
import { logger } from '../utils/logger'
import { db } from '@streampay/database'
import { verifyStreamSessionToken } from '../middleware/auth'

export function setupConsumerWS(
  wss: WebSocketServer,
  tickMeter: TickMeter,
  sessionManager: SessionManager
) {
  wss.on('connection', async (ws: WebSocket, req: IncomingMessage) => {
    const url = new URL(req.url!, `ws://localhost`)
    const feedId = url.pathname.split('/').pop()
    const sessionId = url.searchParams.get('sessionId')
    const token = url.searchParams.get('token')

    if (!feedId || !sessionId || !token) {
      ws.close(1008, 'feedId, sessionId, and token required')
      return
    }

    const tokenPayload = (() => {
      try {
        return verifyStreamSessionToken(token)
      } catch (err) {
        logger.warn({ err, feedId, sessionId }, 'Consumer stream token validation failed')
        return null
      }
    })()

    if (
      !tokenPayload ||
      tokenPayload.sessionId !== sessionId ||
      tokenPayload.feedId !== feedId
    ) {
      ws.close(1008, 'Invalid stream token')
      return
    }

    // Load session from DB
    const session = await db.streamSession.findUnique({
      where: { id: sessionId },
      include: { feed: true, consumer: { include: { wallet: true } } },
    }).catch(() => null)

    if (!session) {
      ws.close(1008, 'Invalid session')
      return
    }

    if (session.feedId !== feedId) {
      ws.close(1008, 'Session/feed mismatch')
      return
    }

    if (session.consumerId !== tokenPayload.userId) {
      ws.close(1008, 'Session/user mismatch')
      return
    }

    if (session.feed.status !== 'ACTIVE') {
      ws.close(1008, 'Feed is not active')
      return
    }

    const consumerSession: ConsumerSession = {
      sessionId,
      consumerId: session.consumerId,
      feedId,
      pricePerTick: Number(session.feed.pricePerTickUsdc),
      ws,
    }

    // Sync Redis balance from DB
    const balanceUsdc = Number(session.consumer.wallet?.escrowBalanceUsdc ?? 0)
    await tickMeter.setBalance(session.consumerId, balanceUsdc)
    await sessionManager.markConnected(sessionId, `${sessionId}:${Date.now()}`)

    tickMeter.subscribe(consumerSession)
    logger.info({ sessionId, feedId }, 'Consumer subscribed')

    ws.on('close', () => {
      tickMeter.unsubscribe(consumerSession)
      sessionManager.endSession(sessionId)
    })

    ws.send(JSON.stringify({
      type: 'SESSION_STARTED',
      sessionId,
      feedId,
      balanceUsdc,
      pricePerTickUsdc: consumerSession.pricePerTick,
    }))

    if (balanceUsdc <= 0) {
      await sessionManager.pauseSession(sessionId)
      ws.send(JSON.stringify({
        type: 'STREAM_PAUSED',
        reason: 'INSUFFICIENT_BALANCE',
        sessionId,
        message: 'Top up your USDC balance to resume',
      }))
    }
  })
}
