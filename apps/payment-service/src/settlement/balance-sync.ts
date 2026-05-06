import { db } from '@streampay/database'
import { BlockchainClient } from './blockchain-client'
import { logger } from '../utils/logger'
import { ethers } from 'ethers'

// ─────────────────────────────────────────────────────────────
// BalanceSyncService
//
// Reconciles on-chain balances with database:
// - Periodically syncs escrow balances from StreamEscrow contract
// - Detects and reports discrepancies
// - Updates cached balances in database
// - Alerts on significant mismatches
// ─────────────────────────────────────────────────────────────

export interface BalanceSyncConfig {
  blockchainClient: BlockchainClient
  syncIntervalMs: number
  discrepancyThresholdUsdc: number // Alert if difference exceeds this
}

export interface BalanceDiscrepancy {
  userId: string
  userAddress: string
  dbBalance: string
  chainBalance: string
  difference: string
  percentDiff: number
  timestamp: Date
}

export class BalanceSyncService {
  private blockchainClient: BlockchainClient
  private config: BalanceSyncConfig
  private timer: NodeJS.Timeout | null = null
  private syncing: boolean = false
  private lastSyncAt: Date | null = null
  private discrepancies: BalanceDiscrepancy[] = []

  constructor(config: BalanceSyncConfig) {
    this.config = config
    this.blockchainClient = config.blockchainClient

    logger.info({
      syncIntervalMs: config.syncIntervalMs,
      discrepancyThresholdUsdc: config.discrepancyThresholdUsdc,
    }, 'BalanceSyncService initialized')
  }

  /**
   * Start periodic balance synchronization
   */
  start(): void {
    if (this.timer) {
      logger.warn('Balance sync already started')
      return
    }

    // Run initial sync
    this.syncAllBalances().catch((error) => {
      logger.error({ error: error.message }, 'Initial balance sync failed')
    })

    // Schedule periodic syncs
    this.timer = setInterval(
      () => this.syncAllBalances(),
      this.config.syncIntervalMs
    )

    logger.info('Balance sync started')
  }

  /**
   * Stop periodic balance synchronization
   */
  stop(): void {
    if (this.timer) {
      clearInterval(this.timer)
      this.timer = null
      logger.info('Balance sync stopped')
    }
  }

  /**
   * Sync all user balances from on-chain
   */
  async syncAllBalances(): Promise<void> {
    if (this.syncing) {
      logger.debug('Balance sync already in progress, skipping')
      return
    }

    this.syncing = true
    const startTime = Date.now()

    try {
      logger.info('Starting balance sync for all users')

      // Get all wallets with Arc addresses
      const wallets = await db.wallet.findMany({
        where: {
          arcAddress: { not: '' },
        },
        select: {
          id: true,
          userId: true,
          arcAddress: true,
          escrowBalanceUsdc: true,
        },
      })

      logger.info({ count: wallets.length }, 'Syncing balances for wallets')

      let syncedCount = 0
      let errorCount = 0
      const newDiscrepancies: BalanceDiscrepancy[] = []

      for (const wallet of wallets) {
        try {
          const discrepancy = await this.syncUserBalance(
            wallet.userId,
            wallet.arcAddress,
            wallet.escrowBalanceUsdc.toString()
          )

          if (discrepancy) {
            newDiscrepancies.push(discrepancy)
          }

          syncedCount++
        } catch (error: any) {
          errorCount++
          logger.error({
            error: error.message,
            userId: wallet.userId,
            arcAddress: wallet.arcAddress,
          }, 'Failed to sync user balance')
        }
      }

      this.discrepancies = newDiscrepancies
      this.lastSyncAt = new Date()

      const duration = Date.now() - startTime

      logger.info({
        syncedCount,
        errorCount,
        discrepancyCount: newDiscrepancies.length,
        durationMs: duration,
      }, 'Balance sync completed')

      // Alert on significant discrepancies
      if (newDiscrepancies.length > 0) {
        this.alertDiscrepancies(newDiscrepancies)
      }
    } catch (error: any) {
      logger.error({
        error: error.message,
        stack: error.stack,
      }, 'Balance sync failed')
    } finally {
      this.syncing = false
    }
  }

  /**
   * Sync balance for a specific user
   */
  async syncUserBalance(
    userId: string,
    arcAddress: string,
    dbBalanceUsdc: string
  ): Promise<BalanceDiscrepancy | null> {
    try {
      // Get on-chain balance
      const chainBalanceWei = await this.blockchainClient.getBalance(arcAddress)
      const chainBalanceUsdc = ethers.formatUnits(chainBalanceWei, 6)

      // Compare with database balance
      const dbBalance = parseFloat(dbBalanceUsdc)
      const chainBalance = parseFloat(chainBalanceUsdc)
      const difference = Math.abs(chainBalance - dbBalance)
      const percentDiff = dbBalance > 0 ? (difference / dbBalance) * 100 : 0

      // Check if discrepancy exceeds threshold
      if (difference > this.config.discrepancyThresholdUsdc) {
        logger.warn({
          userId,
          arcAddress,
          dbBalance: dbBalanceUsdc,
          chainBalance: chainBalanceUsdc,
          difference: difference.toFixed(6),
          percentDiff: percentDiff.toFixed(2),
        }, 'Balance discrepancy detected')

        // Update database with on-chain balance
        await db.wallet.update({
          where: { userId },
          data: {
            escrowBalanceUsdc: chainBalanceUsdc,
          },
        })

        return {
          userId,
          userAddress: arcAddress,
          dbBalance: dbBalanceUsdc,
          chainBalance: chainBalanceUsdc,
          difference: difference.toFixed(6),
          percentDiff,
          timestamp: new Date(),
        }
      }

      // No discrepancy - balance is in sync

      return null
    } catch (error: any) {
      logger.error({
        error: error.message,
        userId,
        arcAddress,
      }, 'Failed to sync user balance')
      throw error
    }
  }

  /**
   * Force sync for a specific user
   */
  async syncUser(userId: string): Promise<BalanceDiscrepancy | null> {
    const wallet = await db.wallet.findUnique({
      where: { userId },
      select: {
        arcAddress: true,
        escrowBalanceUsdc: true,
      },
    })

    if (!wallet || !wallet.arcAddress) {
      throw new Error(`Wallet not found for user ${userId}`)
    }

    return this.syncUserBalance(
      userId,
      wallet.arcAddress,
      wallet.escrowBalanceUsdc.toString()
    )
  }

  /**
   * Alert on balance discrepancies
   */
  private alertDiscrepancies(discrepancies: BalanceDiscrepancy[]): void {
    // Log summary
    const totalDifference = discrepancies.reduce(
      (sum, d) => sum + parseFloat(d.difference),
      0
    )

    logger.warn({
      count: discrepancies.length,
      totalDifferenceUsdc: totalDifference.toFixed(6),
      discrepancies: discrepancies.slice(0, 5), // Log first 5
    }, 'Balance discrepancies detected')

    // TODO: Send alerts via email/Slack/PagerDuty
    // For now, just log at ERROR level for critical discrepancies
    const criticalDiscrepancies = discrepancies.filter(
      (d) => parseFloat(d.difference) > this.config.discrepancyThresholdUsdc * 10
    )

    if (criticalDiscrepancies.length > 0) {
      logger.error({
        count: criticalDiscrepancies.length,
        discrepancies: criticalDiscrepancies,
      }, 'CRITICAL: Large balance discrepancies detected')
    }
  }

  /**
   * Get recent discrepancies
   */
  getDiscrepancies(): BalanceDiscrepancy[] {
    return this.discrepancies
  }

  /**
   * Get sync status
   */
  getStatus(): {
    syncing: boolean
    lastSyncAt: Date | null
    discrepancyCount: number
  } {
    return {
      syncing: this.syncing,
      lastSyncAt: this.lastSyncAt,
      discrepancyCount: this.discrepancies.length,
    }
  }

  /**
   * Reconcile a specific discrepancy (manual resolution)
   */
  async reconcileDiscrepancy(userId: string, correctBalanceUsdc: string): Promise<void> {
    await db.wallet.update({
      where: { userId },
      data: {
        escrowBalanceUsdc: correctBalanceUsdc,
      },
    })

    // Remove from discrepancies list
    this.discrepancies = this.discrepancies.filter((d) => d.userId !== userId)

    logger.info({
      userId,
      correctBalanceUsdc,
    }, 'Balance discrepancy manually reconciled')
  }

  /**
   * Health check for balance sync service
   */
  async healthCheck(): Promise<{
    healthy: boolean
    lastSyncAt: Date | null
    discrepancyCount: number
    criticalDiscrepancies: number
  }> {
    const criticalDiscrepancies = this.discrepancies.filter(
      (d) => parseFloat(d.difference) > this.config.discrepancyThresholdUsdc * 10
    ).length

    // Consider unhealthy if:
    // - Last sync was more than 2x the interval ago
    // - There are critical discrepancies
    const maxSyncAge = this.config.syncIntervalMs * 2
    const syncAge = this.lastSyncAt ? Date.now() - this.lastSyncAt.getTime() : Infinity
    const healthy = syncAge < maxSyncAge && criticalDiscrepancies === 0

    return {
      healthy,
      lastSyncAt: this.lastSyncAt,
      discrepancyCount: this.discrepancies.length,
      criticalDiscrepancies,
    }
  }
}

// Made with Bob
