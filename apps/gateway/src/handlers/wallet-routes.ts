// ─────────────────────────────────────────────────────────────
// Wallet Routes
// Handles wallet operations: balance, deposits, withdrawals
// ─────────────────────────────────────────────────────────────

import { Express } from 'express'
import { z } from 'zod'
import { AuthenticatedRequest, requireAuth } from '../middleware/auth'
import { logger } from '../utils/logger'

// Import services from payment-service
// Note: These will need to be exposed via an internal API or shared package
// For now, we'll create a wallet service client in the gateway

const withdrawalRequestSchema = z.object({
  amount: z.number().positive('Amount must be positive'),
  destinationAddress: z.string().regex(/^0x[a-fA-F0-9]{40}$/, 'Invalid Arc address format'),
})

/**
 * Wallet Service Client
 * Communicates with payment-service for wallet operations
 */
class WalletServiceClient {
  private baseUrl: string

  constructor() {
    this.baseUrl = process.env.PAYMENT_SERVICE_URL || 'http://localhost:4001'
  }

  async getWallet(userId: string) {
    const response = await fetch(`${this.baseUrl}/internal/wallets/${userId}`)
    if (!response.ok) throw new Error('Failed to fetch wallet')
    return response.json()
  }

  async getBalance(userId: string) {
    const response = await fetch(`${this.baseUrl}/internal/wallets/${userId}/balance`)
    if (!response.ok) throw new Error('Failed to fetch balance')
    return response.json()
  }

  async syncBalance(userId: string) {
    const response = await fetch(`${this.baseUrl}/internal/wallets/${userId}/sync`, {
      method: 'POST',
    })
    if (!response.ok) throw new Error('Failed to sync balance')
    return response.json()
  }

  async getDepositInstructions(userId: string) {
    const response = await fetch(`${this.baseUrl}/internal/wallets/${userId}/deposit`)
    if (!response.ok) throw new Error('Failed to get deposit instructions')
    return response.json()
  }

  async requestWithdrawal(userId: string, amount: number, destinationAddress: string) {
    const response = await fetch(`${this.baseUrl}/internal/wallets/${userId}/withdraw`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ amount, destinationAddress }),
    })
    if (!response.ok) {
      const error = await response.json()
      throw new Error(error.message || 'Failed to process withdrawal')
    }
    return response.json()
  }

  async getTransactions(userId: string, type?: string) {
    const url = new URL(`${this.baseUrl}/internal/wallets/${userId}/transactions`)
    if (type) url.searchParams.set('type', type)
    
    const response = await fetch(url.toString())
    if (!response.ok) throw new Error('Failed to fetch transactions')
    return response.json()
  }
}

const walletClient = new WalletServiceClient()

/**
 * Register wallet routes
 */
export function registerWalletRoutes(app: Express) {
  /**
   * GET /wallets/me
   * Get current user's wallet information
   */
  app.get('/wallets/me', requireAuth, async (req: AuthenticatedRequest, res) => {
    try {
      const userId = req.user!.id
      const wallet = await walletClient.getWallet(userId)

      res.json({ wallet })
    } catch (error) {
      logger.error({ error, userId: req.user!.id }, 'Failed to fetch wallet')
      res.status(500).json({
        error: 'Failed to fetch wallet information',
        message: error instanceof Error ? error.message : 'Unknown error',
      })
    }
  })

  /**
   * GET /wallets/balance
   * Get current user's wallet balance
   */
  app.get('/wallets/balance', requireAuth, async (req: AuthenticatedRequest, res) => {
    try {
      const userId = req.user!.id
      const balance = await walletClient.getBalance(userId)

      res.json(balance)
    } catch (error) {
      logger.error({ error, userId: req.user!.id }, 'Failed to fetch balance')
      res.status(500).json({
        error: 'Failed to fetch balance',
        message: error instanceof Error ? error.message : 'Unknown error',
      })
    }
  })

  /**
   * POST /wallets/balance/sync
   * Sync wallet balance from Circle API
   */
  app.post('/wallets/balance/sync', requireAuth, async (req: AuthenticatedRequest, res) => {
    try {
      const userId = req.user!.id
      const wallet = await walletClient.syncBalance(userId)

      logger.info({ userId, balance: wallet.balance }, 'Wallet balance synced')
      res.json({ wallet })
    } catch (error) {
      logger.error({ error, userId: req.user!.id }, 'Failed to sync balance')
      res.status(500).json({
        error: 'Failed to sync balance',
        message: error instanceof Error ? error.message : 'Unknown error',
      })
    }
  })

  /**
   * POST /wallets/deposit
   * Get deposit instructions
   */
  app.post('/wallets/deposit', requireAuth, async (req: AuthenticatedRequest, res) => {
    try {
      const userId = req.user!.id
      const depositInfo = await walletClient.getDepositInstructions(userId)

      logger.info({ userId, depositAddress: depositInfo.depositAddress }, 'Deposit instructions requested')
      res.json(depositInfo)
    } catch (error) {
      logger.error({ error, userId: req.user!.id }, 'Failed to get deposit instructions')
      res.status(500).json({
        error: 'Failed to get deposit instructions',
        message: error instanceof Error ? error.message : 'Unknown error',
      })
    }
  })

  /**
   * POST /wallets/withdraw
   * Request a withdrawal
   */
  app.post('/wallets/withdraw', requireAuth, async (req: AuthenticatedRequest, res) => {
    try {
      const userId = req.user!.id

      // Validate request body
      const parsed = withdrawalRequestSchema.safeParse(req.body)
      if (!parsed.success) {
        return res.status(400).json({
          error: 'Invalid request body',
          details: parsed.error.flatten(),
        })
      }

      const { amount, destinationAddress } = parsed.data

      // Request withdrawal
      const result = await walletClient.requestWithdrawal(userId, amount, destinationAddress)

      logger.info(
        { userId, amount, destinationAddress, transactionId: result.transactionId },
        'Withdrawal requested'
      )

      res.json(result)
    } catch (error) {
      logger.error({ error, userId: req.user!.id }, 'Withdrawal failed')
      res.status(400).json({
        error: 'Withdrawal failed',
        message: error instanceof Error ? error.message : 'Unknown error',
      })
    }
  })

  /**
   * GET /wallets/transactions
   * Get transaction history
   */
  app.get('/wallets/transactions', requireAuth, async (req: AuthenticatedRequest, res) => {
    try {
      const userId = req.user!.id
      const type = req.query.type as string | undefined

      const transactions = await walletClient.getTransactions(userId, type)

      res.json(transactions)
    } catch (error) {
      logger.error({ error, userId: req.user!.id }, 'Failed to fetch transactions')
      res.status(500).json({
        error: 'Failed to fetch transactions',
        message: error instanceof Error ? error.message : 'Unknown error',
      })
    }
  })

  /**
   * GET /wallets/transactions/deposits
   * Get deposit history
   */
  app.get('/wallets/transactions/deposits', requireAuth, async (req: AuthenticatedRequest, res) => {
    try {
      const userId = req.user!.id
      const transactions = await walletClient.getTransactions(userId, 'DEPOSIT')

      res.json(transactions)
    } catch (error) {
      logger.error({ error, userId: req.user!.id }, 'Failed to fetch deposit history')
      res.status(500).json({
        error: 'Failed to fetch deposit history',
        message: error instanceof Error ? error.message : 'Unknown error',
      })
    }
  })

  /**
   * GET /wallets/transactions/withdrawals
   * Get withdrawal history
   */
  app.get('/wallets/transactions/withdrawals', requireAuth, async (req: AuthenticatedRequest, res) => {
    try {
      const userId = req.user!.id
      const transactions = await walletClient.getTransactions(userId, 'WITHDRAWAL')

      res.json(transactions)
    } catch (error) {
      logger.error({ error, userId: req.user!.id }, 'Failed to fetch withdrawal history')
      res.status(500).json({
        error: 'Failed to fetch withdrawal history',
        message: error instanceof Error ? error.message : 'Unknown error',
      })
    }
  })
}

// Made with Bob