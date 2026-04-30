import { db } from '@streampay/database'
import { logger } from '../utils/logger'

export class SessionManager {
  async markConnected(sessionId: string, wsConnectionId: string): Promise<void> {
    try {
      await db.streamSession.update({
        where: { id: sessionId },
        data: {
          status: 'ACTIVE',
          wsConnectionId,
          pausedAt: null,
          endedAt: null,
        },
      })
    } catch (err) {
      logger.error({ err, sessionId }, 'Failed to mark session connected')
    }
  }

  async pauseSession(sessionId: string): Promise<void> {
    try {
      await db.streamSession.update({
        where: { id: sessionId },
        data: {
          status: 'PAUSED',
          pausedAt: new Date(),
          wsConnectionId: null,
        },
      })
      logger.info({ sessionId }, 'Session paused')
    } catch (err) {
      logger.error({ err, sessionId }, 'Failed to pause session')
    }
  }

  async endSession(sessionId: string): Promise<void> {
    try {
      await db.streamSession.update({
        where: { id: sessionId },
        data: { status: 'ENDED', endedAt: new Date(), wsConnectionId: null },
      })
      logger.info({ sessionId }, 'Session ended')
    } catch (err) {
      logger.error({ err, sessionId }, 'Failed to end session')
    }
  }
}
