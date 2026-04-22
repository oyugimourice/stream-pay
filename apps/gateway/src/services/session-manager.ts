import { db } from '@streampay/database'
import { logger } from '../utils/logger'

export class SessionManager {
  async endSession(sessionId: string): Promise<void> {
    try {
      await db.streamSession.update({
        where: { id: sessionId },
        data: { status: 'ENDED', endedAt: new Date() },
      })
      logger.info({ sessionId }, 'Session ended')
    } catch (err) {
      logger.error({ err, sessionId }, 'Failed to end session')
    }
  }
}
