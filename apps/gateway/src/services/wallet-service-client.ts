// ─────────────────────────────────────────────────────────────
// Wallet Service Client
// Communicates with payment-service for wallet operations
// ─────────────────────────────────────────────────────────────

import { logger } from '../utils/logger'

export interface WalletInfo {
  id: string
  circleWalletId: string | null
  depositAddress: string | null
  balance: string
  escrowBalance: string
  lastSyncedAt: Date | null
}

export class WalletServiceClient {
  private baseUrl: string

  constructor() {
    this.baseUrl = process.env.PAYMENT_SERVICE_URL || 'http://localhost:4001'
  }

  /**
   * Create a new wallet for a user
   * Called during user registration
   */
  async createWallet(userId: string): Promise<WalletInfo> {
    try {
      const response = await fetch(`${this.baseUrl}/internal/wallets/create`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ userId }),
      })

      if (!response.ok) {
        const error = await response.json().catch(() => ({ message: 'Unknown error' }))
        throw new Error(error.message || 'Failed to create wallet')
      }

      return await response.json()
    } catch (error) {
      logger.error({ userId, error }, 'Failed to create wallet via payment service')
      throw error
    }
  }

  /**
   * Get wallet by user ID
   */
  async getWallet(userId: string): Promise<WalletInfo | null> {
    try {
      const response = await fetch(`${this.baseUrl}/internal/wallets/${userId}`)
      
      if (response.status === 404) {
        return null
      }

      if (!response.ok) {
        throw new Error('Failed to fetch wallet')
      }

      return await response.json()
    } catch (error) {
      logger.error({ userId, error }, 'Failed to fetch wallet')
      throw error
    }
  }

  /**
   * Get wallet balance
   */
  async getBalance(userId: string): Promise<{
    walletBalance: string
    escrowBalance: string
    totalBalance: string
  }> {
    try {
      const response = await fetch(`${this.baseUrl}/internal/wallets/${userId}/balance`)
      
      if (!response.ok) {
        throw new Error('Failed to fetch balance')
      }

      return await response.json()
    } catch (error) {
      logger.error({ userId, error }, 'Failed to fetch balance')
      throw error
    }
  }
}

// Export singleton instance
export const walletServiceClient = new WalletServiceClient()

// Made with Bob