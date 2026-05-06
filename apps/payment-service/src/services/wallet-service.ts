// ─────────────────────────────────────────────────────────────
// WalletService
// Handles wallet creation, balance sync, and wallet operations
// ─────────────────────────────────────────────────────────────

import { db } from '@streampay/database'
import { CircleClient } from '../circle/circle-client'
import { logger } from '../utils/logger'

export interface WalletInfo {
  id: string
  circleWalletId: string | null
  depositAddress: string | null
  balance: string
  escrowBalance: string
  lastSyncedAt: Date | null
}

export class WalletService {
  private circleClient: CircleClient

  constructor() {
    this.circleClient = new CircleClient()
  }

  /**
   * Create a new wallet for a user
   * Called during user registration
   */
  async createWallet(userId: string): Promise<WalletInfo> {
    try {
      logger.info({ userId }, 'Creating Circle wallet for user')

      // Create wallet via Circle API
      const circleWallet = await this.circleClient.createWallet(userId)

      // Store wallet in database
      const wallet = await db.wallet.create({
        data: {
          userId,
          circleWalletId: circleWallet.id,
          arcAddress: circleWallet.address,
          depositAddress: circleWallet.address,
          walletBalanceUsdc: 0,
          escrowBalanceUsdc: 0,
          lastSyncedAt: new Date(),
        } as any, // Type assertion needed until Prisma client is regenerated
      })

      logger.info(
        { userId, walletId: wallet.id, circleWalletId: circleWallet.id },
        'Wallet created successfully'
      )

      return this.toWalletInfo(wallet)
    } catch (error) {
      logger.error({ userId, error }, 'Failed to create wallet')
      throw new Error(`Failed to create wallet: ${error instanceof Error ? error.message : 'Unknown error'}`)
    }
  }

  /**
   * Get wallet by user ID
   */
  async getWalletByUserId(userId: string): Promise<WalletInfo | null> {
    const wallet = await db.wallet.findUnique({
      where: { userId },
    })

    if (!wallet) {
      return null
    }

    return this.toWalletInfo(wallet)
  }

  /**
   * Get wallet by Circle wallet ID
   */
  async getWalletByCircleId(circleWalletId: string): Promise<WalletInfo | null> {
    const wallet = await db.wallet.findUnique({
      where: { circleWalletId },
    })

    if (!wallet) {
      return null
    }

    return this.toWalletInfo(wallet)
  }

  /**
   * Sync wallet balance from Circle API
   * Updates the cached balance in the database
   */
  async syncWalletBalance(userId: string): Promise<WalletInfo> {
    const wallet = await db.wallet.findUnique({
      where: { userId },
    })

    if (!wallet || !wallet.circleWalletId) {
      throw new Error('Wallet not found')
    }

    try {
      // Get balance from Circle
      const balance = await this.circleClient.getWalletBalance(wallet.circleWalletId)

      // Update database
      const updatedWallet = await db.wallet.update({
        where: { userId },
        data: {
          walletBalanceUsdc: balance,
          lastSyncedAt: new Date(),
        } as any, // Type assertion needed until Prisma client is regenerated
      })

      logger.info(
        { userId, balance, circleWalletId: wallet.circleWalletId },
        'Wallet balance synced'
      )

      return this.toWalletInfo(updatedWallet)
    } catch (error) {
      logger.error({ userId, error }, 'Failed to sync wallet balance')
      throw new Error(`Failed to sync wallet balance: ${error instanceof Error ? error.message : 'Unknown error'}`)
    }
  }

  /**
   * Get wallet balance (from database cache)
   * For real-time critical operations, use syncWalletBalance first
   */
  async getWalletBalance(userId: string): Promise<{
    walletBalance: string
    escrowBalance: string
    totalBalance: string
  }> {
    const wallet = await db.wallet.findUnique({
      where: { userId },
    })

    if (!wallet) {
      throw new Error('Wallet not found')
    }

    const walletBalance = wallet.walletBalanceUsdc.toString()
    const escrowBalance = wallet.escrowBalanceUsdc.toString()
    const total = parseFloat(walletBalance) + parseFloat(escrowBalance)

    return {
      walletBalance,
      escrowBalance,
      totalBalance: total.toString(),
    }
  }

  /**
   * Update escrow balance
   * Called when funds are deposited to or withdrawn from escrow
   */
  async updateEscrowBalance(userId: string, amount: number, operation: 'add' | 'subtract'): Promise<void> {
    const wallet = await db.wallet.findUnique({
      where: { userId },
    })

    if (!wallet) {
      throw new Error('Wallet not found')
    }

    const currentBalance = parseFloat(wallet.escrowBalanceUsdc.toString())
    const newBalance = operation === 'add'
      ? currentBalance + amount
      : currentBalance - amount

    if (newBalance < 0) {
      throw new Error('Insufficient escrow balance')
    }

    await db.wallet.update({
      where: { userId },
      data: {
        escrowBalanceUsdc: newBalance,
      },
    })

    logger.info(
      { userId, amount, operation, newBalance },
      'Escrow balance updated'
    )
  }

  /**
   * Validate wallet exists and is ready for operations
   */
  async validateWallet(userId: string): Promise<boolean> {
    const wallet = await db.wallet.findUnique({
      where: { userId },
    })

    return !!(wallet && wallet.circleWalletId && wallet.arcAddress)
  }

  /**
   * Get deposit address for a user's wallet
   */
  async getDepositAddress(userId: string): Promise<string> {
    const wallet: any = await db.wallet.findUnique({
      where: { userId },
    })

    if (!wallet || !wallet.depositAddress) {
      throw new Error('Wallet or deposit address not found')
    }

    return wallet.depositAddress
  }

  /**
   * Convert database wallet to WalletInfo response
   */
  private toWalletInfo(wallet: any): WalletInfo {
    return {
      id: wallet.id,
      circleWalletId: wallet.circleWalletId,
      depositAddress: wallet.depositAddress || wallet.arcAddress,
      balance: wallet.walletBalanceUsdc.toString(),
      escrowBalance: wallet.escrowBalanceUsdc.toString(),
      lastSyncedAt: wallet.lastSyncedAt,
    }
  }
}

// Export singleton instance
export const walletService = new WalletService()

// Made with Bob