import { ethers, Contract, TransactionReceipt, Wallet, JsonRpcProvider } from 'ethers'
import { logger } from '../utils/logger'

// ─────────────────────────────────────────────────────────────
// BlockchainClient
//
// Handles all interactions with the Arc blockchain:
// - StreamEscrow contract calls
// - Transaction signing and submission
// - Gas estimation and nonce management
// - Balance queries
// ─────────────────────────────────────────────────────────────

// StreamEscrow ABI - only the methods we need
const ESCROW_ABI = [
  'function settlePayment(address consumer, address publisher, uint256 amount, bytes32 feedId, string calldata sessionId) external',
  'function getBalance(address consumer) external view returns (uint256)',
  'function deposit(uint256 amount) external',
  'function withdraw(uint256 amount) external',
  'function balances(address) external view returns (uint256)',
]

export interface SettlementParams {
  consumer: string
  publisher: string
  amount: bigint
  feedId: string
  sessionId: string
}

export interface BlockchainConfig {
  rpcUrl: string
  privateKey: string
  escrowContractAddress: string
  gasLimit?: bigint
}

export class BlockchainClient {
  private provider: JsonRpcProvider
  private wallet: Wallet
  private escrowContract: Contract
  private config: BlockchainConfig
  private nonceTracker: number | null = null

  constructor(config: BlockchainConfig) {
    this.config = config
    
    // Initialize provider
    this.provider = new JsonRpcProvider(config.rpcUrl)
    
    // Initialize wallet with signer
    this.wallet = new Wallet(config.privateKey, this.provider)
    
    // Initialize escrow contract
    this.escrowContract = new Contract(
      config.escrowContractAddress,
      ESCROW_ABI,
      this.wallet
    )

    logger.info({
      rpcUrl: config.rpcUrl,
      walletAddress: this.wallet.address,
      escrowAddress: config.escrowContractAddress,
    }, 'BlockchainClient initialized')
  }

  /**
   * Get the StreamEscrow contract instance
   */
  getEscrowContract(): Contract {
    return this.escrowContract
  }

  /**
   * Get the wallet address used for signing transactions
   */
  getWalletAddress(): string {
    return this.wallet.address
  }

  /**
   * Settle a payment on-chain via StreamEscrow.settlePayment()
   * Deducts from consumer escrow and transfers to publisher
   */
  async settlePayment(params: SettlementParams): Promise<TransactionReceipt> {
    const { consumer, publisher, amount, feedId, sessionId } = params

    logger.info({
      consumer,
      publisher,
      amount: amount.toString(),
      feedId,
      sessionId,
    }, 'Settling payment on-chain')

    try {
      // Convert feedId string to bytes32
      const feedIdBytes32 = ethers.encodeBytes32String(feedId.slice(0, 31))

      // Estimate gas
      const gasEstimate = await this.estimateSettlementGas(
        consumer,
        publisher,
        amount,
        feedIdBytes32,
        sessionId
      )

      // Add 20% buffer to gas estimate
      const gasLimit = this.config.gasLimit || (gasEstimate * 120n) / 100n

      // Get current nonce
      const nonce = await this.getNextNonce()

      // Submit transaction
      const tx = await this.escrowContract.settlePayment(
        consumer,
        publisher,
        amount,
        feedIdBytes32,
        sessionId,
        {
          gasLimit,
          nonce,
        }
      )

      logger.info({
        txHash: tx.hash,
        consumer,
        publisher,
        amount: amount.toString(),
      }, 'Settlement transaction submitted')

      // Wait for confirmation
      const receipt = await tx.wait()

      if (!receipt) {
        throw new Error('Transaction receipt is null')
      }

      logger.info({
        txHash: receipt.hash,
        blockNumber: receipt.blockNumber,
        gasUsed: receipt.gasUsed.toString(),
        status: receipt.status,
      }, 'Settlement transaction confirmed')

      // Increment nonce tracker
      if (this.nonceTracker !== null) {
        this.nonceTracker++
      }

      return receipt
    } catch (error: any) {
      // Reset nonce tracker on error
      this.nonceTracker = null

      logger.error({
        error: error.message,
        code: error.code,
        consumer,
        publisher,
        amount: amount.toString(),
      }, 'Settlement transaction failed')

      throw this.parseContractError(error)
    }
  }

  /**
   * Get user's escrow balance from StreamEscrow contract
   */
  async getBalance(userAddress: string): Promise<bigint> {
    try {
      const balance = await this.escrowContract.balances(userAddress)
      return BigInt(balance.toString())
    } catch (error: any) {
      logger.error({
        error: error.message,
        userAddress,
      }, 'Failed to get balance')
      throw error
    }
  }

  /**
   * Estimate gas for settlement transaction
   */
  async estimateSettlementGas(
    consumer: string,
    publisher: string,
    amount: bigint,
    feedIdBytes32: string,
    sessionId: string
  ): Promise<bigint> {
    try {
      const gasEstimate = await this.escrowContract.settlePayment.estimateGas(
        consumer,
        publisher,
        amount,
        feedIdBytes32,
        sessionId
      )
      return BigInt(gasEstimate.toString())
    } catch (error: any) {
      logger.warn({
        error: error.message,
        consumer,
        publisher,
        amount: amount.toString(),
      }, 'Gas estimation failed, using default')
      
      // Return default gas limit if estimation fails
      return this.config.gasLimit || 500000n
    }
  }

  /**
   * Get the next nonce for transactions
   * Uses local tracker if available, otherwise fetches from network
   */
  private async getNextNonce(): Promise<number> {
    if (this.nonceTracker !== null) {
      return this.nonceTracker
    }

    const nonce = await this.provider.getTransactionCount(
      this.wallet.address,
      'pending'
    )
    
    this.nonceTracker = nonce
    return nonce
  }

  /**
   * Reset nonce tracker (call after errors or periodically)
   */
  resetNonceTracker(): void {
    this.nonceTracker = null
    logger.debug('Nonce tracker reset')
  }

  /**
   * Parse contract errors into user-friendly messages
   */
  private parseContractError(error: any): Error {
    const message = error.message || error.toString()

    // Check for common error patterns
    if (message.includes('InsufficientBalance')) {
      return new Error('Insufficient balance in escrow')
    }
    
    if (message.includes('UnauthorizedCaller')) {
      return new Error('Unauthorized: Only payment service can settle payments')
    }
    
    if (message.includes('ZeroAmount')) {
      return new Error('Cannot settle zero amount')
    }
    
    if (message.includes('TransferFailed')) {
      return new Error('USDC transfer failed')
    }

    if (message.includes('nonce too low')) {
      this.resetNonceTracker()
      return new Error('Nonce too low - transaction may have been replaced')
    }

    if (message.includes('nonce too high')) {
      this.resetNonceTracker()
      return new Error('Nonce too high - please retry')
    }

    if (message.includes('insufficient funds')) {
      return new Error('Insufficient funds for gas')
    }

    if (message.includes('gas required exceeds allowance')) {
      return new Error('Gas limit too low')
    }

    // Return original error if no pattern matches
    return error
  }

  /**
   * Check if the blockchain client is healthy
   */
  async healthCheck(): Promise<boolean> {
    try {
      // Try to get block number
      const blockNumber = await this.provider.getBlockNumber()
      
      // Try to get wallet balance
      const balance = await this.provider.getBalance(this.wallet.address)
      
      logger.debug({
        blockNumber,
        walletBalance: balance.toString(),
      }, 'Blockchain health check passed')
      
      return true
    } catch (error: any) {
      logger.error({
        error: error.message,
      }, 'Blockchain health check failed')
      return false
    }
  }

  /**
   * Get current gas price
   */
  async getGasPrice(): Promise<bigint> {
    const feeData = await this.provider.getFeeData()
    return feeData.gasPrice || 0n
  }

  /**
   * Get wallet's native token balance (for gas)
   */
  async getWalletBalance(): Promise<bigint> {
    const balance = await this.provider.getBalance(this.wallet.address)
    return BigInt(balance.toString())
  }
}

// Made with Bob
