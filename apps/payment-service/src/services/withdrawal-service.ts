// ─────────────────────────────────────────────────────────────
// WithdrawalService
// Handles USDC withdrawal requests and transfers
// ─────────────────────────────────────────────────────────────

import { db, TransactionType } from '@streampay/database'
import { CircleClient } from '../circle/circle-client'
import { walletService } from './wallet-service'
import { logger } from '../utils/logger'

export interface WithdrawalRequest {
  amount: number
  destinationAddress: string
}

export interface WithdrawalResult {
  transactionId: string
  status: 'pending' | 'processing' | 'completed' | 'failed'
  amount: string
  fee: string
  destinationAddress: string
  estimatedCompletionTime?: Date
}

export class WithdrawalService {
  private circleClient: CircleClient
  private readonly WITHDRAWAL_FEE_PERCENTAGE = 0.01 // 1% withdrawal fee
  private readonly MIN_WITHDRAWAL_AMOUNT = 1 // Minimum 1 USDC
  private readonly MAX_WITHDRAWAL_AMOUNT = 10000 // Maximum 10,000 USDC per transaction
  private readonly DAILY_WITHDRAWAL_LIMIT = 50000 // 50,000 USDC per day

  constructor() {
    this.circleClient = new CircleClient()
  }

  /**
   * Request a withdrawal
   * Validates amount, checks balance, and initiates Circle transfer
   */
  async requestWithdrawal(userId: string, request: WithdrawalRequest): Promise<WithdrawalResult> {
    const { amount, destinationAddress } = request

    try {
      logger.info({ userId, amount, destinationAddress }, 'Withdrawal requested')

      // Validate withdrawal request
      await this.validateWithdrawal(userId, amount, destinationAddress)

      // Calculate fee
      const fee = this.calculateFee(amount)
      const totalAmount = amount + fee

      // Get user's wallet
      const wallet = await walletService.getWalletByUserId(userId)
      
      if (!wallet || !wallet.circleWalletId) {
        throw new Error('Wallet not found')
      }

      // Check escrow balance
      const escrowBalance = parseFloat(wallet.escrowBalance)
      if (escrowBalance < totalAmount) {
        throw new Error(`Insufficient escrow balance. Available: ${escrowBalance} USDC, Required: ${totalAmount} USDC (including ${fee} USDC fee)`)
      }

      // Transfer from escrow to wallet balance
      await this.transferFromEscrow(userId, totalAmount)

      // Create Circle transfer
      const idempotencyKey = `withdrawal-${userId}-${Date.now()}`
      const transfer = await this.circleClient.createTransfer({
        sourceWalletId: wallet.circleWalletId,
        destinationAddress,
        amount: amount.toFixed(6),
        idempotencyKey,
      })

      // Record transaction in ledger
      await db.transaction.create({
        data: {
          userId,
          type: TransactionType.WITHDRAWAL,
          amountUsdc: -totalAmount, // Negative for withdrawal
          arcTxHash: transfer.txHash,
          memo: `Withdrawal of ${amount} USDC to ${destinationAddress} (fee: ${fee} USDC)`,
        },
      })

      // Update wallet stats
      await db.wallet.update({
        where: { userId },
        data: {
          totalSpent: {
            increment: totalAmount,
          },
        },
      })

      logger.info(
        { userId, amount, fee, transactionId: transfer.id },
        'Withdrawal initiated successfully'
      )

      return {
        transactionId: transfer.id,
        status: transfer.state === 'COMPLETE' ? 'completed' : 'processing',
        amount: amount.toString(),
        fee: fee.toString(),
        destinationAddress,
        estimatedCompletionTime: new Date(Date.now() + 5 * 60 * 1000), // ~5 minutes
      }
    } catch (error) {
      logger.error({ userId, amount, destinationAddress, error }, 'Withdrawal failed')
      throw new Error(`Withdrawal failed: ${error instanceof Error ? error.message : 'Unknown error'}`)
    }
  }

  /**
   * Validate withdrawal request
   */
  private async validateWithdrawal(
    userId: string,
    amount: number,
    destinationAddress: string
  ): Promise<void> {
    // Validate amount
    if (amount < this.MIN_WITHDRAWAL_AMOUNT) {
      throw new Error(`Minimum withdrawal amount is ${this.MIN_WITHDRAWAL_AMOUNT} USDC`)
    }

    if (amount > this.MAX_WITHDRAWAL_AMOUNT) {
      throw new Error(`Maximum withdrawal amount is ${this.MAX_WITHDRAWAL_AMOUNT} USDC per transaction`)
    }

    // Validate destination address (basic Arc address validation)
    if (!this.isValidArcAddress(destinationAddress)) {
      throw new Error('Invalid destination address format')
    }

    // Check daily withdrawal limit
    const dailyTotal = await this.getDailyWithdrawalTotal(userId)
    if (dailyTotal + amount > this.DAILY_WITHDRAWAL_LIMIT) {
      throw new Error(`Daily withdrawal limit of ${this.DAILY_WITHDRAWAL_LIMIT} USDC exceeded`)
    }
  }

  /**
   * Calculate withdrawal fee
   */
  private calculateFee(amount: number): number {
    return parseFloat((amount * this.WITHDRAWAL_FEE_PERCENTAGE).toFixed(6))
  }

  /**
   * Validate Arc blockchain address format
   */
  private isValidArcAddress(address: string): boolean {
    // Arc uses Ethereum-compatible addresses (0x followed by 40 hex characters)
    return /^0x[a-fA-F0-9]{40}$/.test(address)
  }

  /**
   * Get total withdrawals for today
   */
  private async getDailyWithdrawalTotal(userId: string): Promise<number> {
    const today = new Date()
    today.setHours(0, 0, 0, 0)

    const withdrawals = await db.transaction.findMany({
      where: {
        userId,
        type: TransactionType.WITHDRAWAL,
        createdAt: {
          gte: today,
        },
      },
    })

    return withdrawals.reduce((total, tx) => {
      return total + Math.abs(parseFloat(tx.amountUsdc.toString()))
    }, 0)
  }

  /**
   * Transfer funds from escrow back to wallet balance
   */
  private async transferFromEscrow(userId: string, amount: number): Promise<void> {
    try {
      const wallet = await walletService.getWalletByUserId(userId)
      
      if (!wallet) {
        throw new Error('Wallet not found')
      }

      const escrowBalance = parseFloat(wallet.escrowBalance)
      const walletBalance = parseFloat(wallet.balance)

      if (escrowBalance < amount) {
        throw new Error('Insufficient escrow balance')
      }

      // Update balances
      await db.wallet.update({
        where: { userId },
        data: {
          escrowBalanceUsdc: escrowBalance - amount,
          walletBalanceUsdc: walletBalance + amount,
        },
      })

      logger.info(
        { userId, amount },
        'Funds transferred from escrow to wallet'
      )
    } catch (error) {
      logger.error({ userId, amount, error }, 'Failed to transfer from escrow')
      throw error
    }
  }

  /**
   * Get withdrawal history for a user
   */
  async getWithdrawalHistory(userId: string, limit: number = 10): Promise<any[]> {
    const withdrawals = await db.transaction.findMany({
      where: {
        userId,
        type: TransactionType.WITHDRAWAL,
      },
      orderBy: {
        createdAt: 'desc',
      },
      take: limit,
    })

    return withdrawals.map(withdrawal => ({
      id: withdrawal.id,
      amount: Math.abs(parseFloat(withdrawal.amountUsdc.toString())).toString(),
      txHash: withdrawal.arcTxHash,
      blockNumber: withdrawal.arcBlockNumber?.toString(),
      memo: withdrawal.memo,
      createdAt: withdrawal.createdAt,
    }))
  }

  /**
   * Get withdrawal status
   */
  async getWithdrawalStatus(transactionId: string): Promise<{
    status: string
    txHash?: string
  }> {
    try {
      const transaction = await this.circleClient.getTransaction(transactionId)
      
      return {
        status: transaction.state,
        txHash: transaction.txHash,
      }
    } catch (error) {
      logger.error({ transactionId, error }, 'Failed to get withdrawal status')
      throw new Error('Failed to get withdrawal status')
    }
  }

  /**
   * Cancel a pending withdrawal (if possible)
   */
  async cancelWithdrawal(userId: string, transactionId: string): Promise<void> {
    // Note: Circle API may not support cancellation once submitted
    // This is a placeholder for future implementation
    logger.warn({ userId, transactionId }, 'Withdrawal cancellation requested but not implemented')
    throw new Error('Withdrawal cancellation is not supported once submitted to Circle')
  }
}

// Export singleton instance
export const withdrawalService = new WithdrawalService()

// Made with Bob