import { Express } from 'express'
import { db } from '@streampay/database'

export function registerRoutes(app: Express) {
  // Health check
  app.get('/health', async (_req, res) => {
    try {
      await db.$queryRaw`SELECT 1`
      res.json({ status: 'ok', db: 'connected', timestamp: new Date().toISOString() })
    } catch {
      res.status(503).json({ status: 'error', db: 'disconnected' })
    }
  })

  // List all active feeds
  app.get('/feeds', async (_req, res) => {
    try {
      const feeds = await db.feed.findMany({
        where: { status: 'ACTIVE' },
        include: { publisher: { select: { username: true, displayName: true } } },
        orderBy: { activeSubscribers: 'desc' },
      })
      res.json({ feeds })
    } catch (err) {
      res.status(500).json({ error: 'Failed to fetch feeds' })
    }
  })

  // Get a single feed by slug
  app.get('/feeds/:slug', async (req, res) => {
    try {
      const feed = await db.feed.findUnique({
        where: { slug: req.params.slug },
        include: { publisher: { select: { username: true, displayName: true } } },
      })
      if (!feed) return res.status(404).json({ error: 'Feed not found' })
      res.json({ feed })
    } catch {
      res.status(500).json({ error: 'Failed to fetch feed' })
    }
  })

  // Start a stream session (returns WS endpoint)
  app.post('/sessions/start', async (req, res) => {
    const { feedId, consumerId } = req.body
    if (!feedId || !consumerId) {
      return res.status(400).json({ error: 'feedId and consumerId required' })
    }
    try {
      const feed = await db.feed.findUnique({ where: { id: feedId } })
      if (!feed) return res.status(404).json({ error: 'Feed not found' })

      const consumer = await db.user.findUnique({
        where: { id: consumerId },
        include: { wallet: true },
      })
      if (!consumer?.wallet) return res.status(404).json({ error: 'Consumer wallet not found' })

      const session = await db.streamSession.create({
        data: {
          consumerId,
          feedId,
          openingBalanceUsdc: consumer.wallet.escrowBalanceUsdc,
          status: 'ACTIVE',
        },
      })

      const wsUrl = `${process.env.GATEWAY_WS_URL || 'ws://localhost:4000'}/stream/${feedId}?sessionId=${session.id}`
      res.json({
        sessionId: session.id,
        wsUrl,
        feedId,
        pricePerTickUsdc: Number(feed.pricePerTickUsdc),
        currentBalanceUsdc: Number(consumer.wallet.escrowBalanceUsdc),
      })
    } catch {
      res.status(500).json({ error: 'Failed to start session' })
    }
  })

  // Get consumer balance
  app.get('/balance/:consumerId', async (req, res) => {
    try {
      const wallet = await db.wallet.findFirst({
        where: { userId: req.params.consumerId },
      })
      if (!wallet) return res.status(404).json({ error: 'Wallet not found' })
      res.json({ balanceUsdc: Number(wallet.escrowBalanceUsdc) })
    } catch {
      res.status(500).json({ error: 'Failed to fetch balance' })
    }
  })

  // Transaction history
  app.get('/transactions/:userId', async (req, res) => {
    try {
      const transactions = await db.transaction.findMany({
        where: { userId: req.params.userId },
        orderBy: { createdAt: 'desc' },
        take: 100,
      })
      res.json({ transactions })
    } catch {
      res.status(500).json({ error: 'Failed to fetch transactions' })
    }
  })
}
