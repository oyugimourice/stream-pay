// ─────────────────────────────────────────────────────────────
// DepositService
// Handles USDC deposit flow and balance updates
// ─────────────────────────────────────────────────────────────

import { db, TransactionType } from '@streampay/database'
import { CircleClient } from '../circle/circle-client'
import { walletService } from './wallet-service'
import { logger } from '../utils/logger'

export interface DepositInfo {
  depositAddress: string
  instructions: string
  qrCode?: string
}

export interface DepositConfirmation {
  transactionId: string
  amount: string
  status: 'confirmed' | 'pending'
  txHash?: string
}

export class DepositService {
  private circleClient: CircleClient

  constructor() {
    this.circleClient = new CircleClient()
  }

  /**
   * Get deposit instructions for a user
   * Returns the wallet address where they can send USDC
   */
  async getDepositInstructions(userId: string): Promise<DepositInfo> {
    try {
      // Get user's wallet
      const wallet = await walletService.getWalletByUserId(userId)
      
      if (!wallet || !wallet.depositAddress) {
        throw new Error('Wallet not found or not initialized')
      }

      logger.info({ userId, depositAddress: wallet.depositAddress }, 'Deposit instructions requested')

      return {
        depositAddress: wallet.depositAddress,
        instructions: `Send USDC to this address on the Arc blockchain. Funds will be available in your wallet after confirmation.`,
        // QR code generation can be added later
      }
    } catch (error) {
      logger.error({ userId, error }, 'Failed to get deposit instructions')
      throw new Error(`Failed to get deposit instructions: ${error instanceof Error ? error.message : 'Unknown error'}`)
    }
  }

  /**
   * Process a deposit confirmation
   * Called by webhook or polling service when a deposit is detected
   */
  async processDeposit(params: {
    userId: string
    amount: number
    txHash: string
    blockNumber?: number
  }): Promise<DepositConfirmation> {
    const { userId, amount, txHash, blockNumber } = params

    try {
      logger.info({ userId, amount, txHash }, 'Processing deposit')

      // Sync wallet balance from Circle
      await walletService.syncWalletBalance(userId)

      // Transfer funds to escrow
      await this.transferToEscrow(userId, amount)

      // Record transaction in ledger
      await db.transaction.create({
        data: {
          userId,
          type: TransactionType.DEPOSIT,
          amountUsdc: amount,
          arcTxHash: txHash,
          arcBlockNumber: blockNumber ? BigInt(blockNumber) : null,
          memo: `USDC deposit of ${amount} USDC`,
        },
      })

      logger.info(
        { userId, amount, txHash },
        'Deposit processed successfully'
      )

      return {
        transactionId: txHash,
        amount: amount.toString(),
        status: 'confirmed',
        txHash,
      }
    } catch (error) {
      logger.error({ userId, amount, txHash, error }, 'Failed to process deposit')
      throw new Error(`Failed to process deposit: ${error instanceof Error ? error.message : 'Unknown error'}`)
    }
  }

  /**
   * Transfer funds from wallet to escrow
   * This moves funds from the Circle wallet balance to the escrow balance
   */
  private async transferToEscrow(userId: string, amount: number): Promise<void> {
    try {
      // Get current wallet
      const wallet = await walletService.getWalletByUserId(userId)
      
      if (!wallet) {
        throw new Error('Wallet not found')
      }

      const walletBalance = parseFloat(wallet.balance)
      
      if (walletBalance < amount) {
        throw new Error('Insufficient wallet balance for escrow transfer')
      }

      // Update balances in database
      await db.wallet.update({
        where: { userId },
        data: {
          walletBalanceUsdc: walletBalance - amount,
          escrowBalanceUsdc: parseFloat(wallet.escrowBalance) + amount,
          totalDeposited: {
            increment: amount,
          },
        },
      })

      logger.info(
        { userId, amount },
        'Funds transferred to escrow'
      )
    } catch (error) {
      logger.error({ userId, amount, error }, 'Failed to transfer to escrow')
      throw error
    }
  }

  /**
   * Get deposit history for a user
   */
  async getDepositHistory(userId: string, limit: number = 10): Promise<any[]> {
    const deposits = await db.transaction.findMany({
      where: {
        userId,
        type: TransactionType.DEPOSIT,
      },
      orderBy: {
        createdAt: 'desc',
      },
      take: limit,
    })

    return deposits.map(deposit => ({
      id: deposit.id,
      amount: deposit.amountUsdc.toString(),
      txHash: deposit.arcTxHash,
      blockNumber: deposit.arcBlockNumber?.toString(),
      memo: deposit.memo,
      createdAt: deposit.createdAt,
    }))
  }

  /**
   * Monitor pending deposits
   * This would be called by a background job to check for new deposits
   */
  async monitorPendingDeposits(userId: string): Promise<void> {
    try {
      // Sync wallet balance to detect new deposits
      const wallet = await walletService.syncWalletBalance(userId)
      
      logger.info(
        { userId, balance: wallet.balance },
        'Wallet balance checked for deposits'
      )
    } catch (error) {
      logger.error({ userId, error }, 'Failed to monitor deposits')
    }
  }
}

// Export singleton instance
export const depositService = new DepositService()

// Made with Bob