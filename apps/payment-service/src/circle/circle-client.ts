// ─────────────────────────────────────────────────────────────
// CircleClient
// Wraps the Circle Wallets + Nanopayments API
// Docs: https://developers.circle.com
// ─────────────────────────────────────────────────────────────

export interface NanopaymentRequest {
  fromWalletId: string
  toAddress: string
  amountUsdc: number       // e.g. 0.000095 (after 5% fee)
  idempotencyKey: string
}

export interface NanopaymentResult {
  id: string          // Circle payment ID
  txHash: string      // Arc transaction hash
  status: string
}

export class CircleClient {
  private baseUrl: string
  private apiKey: string

  constructor() {
    this.baseUrl = process.env.CIRCLE_ENVIRONMENT === 'production'
      ? 'https://api.circle.com/v1'
      : 'https://api-sandbox.circle.com/v1'
    this.apiKey = process.env.CIRCLE_API_KEY!

    if (!this.apiKey) {
      throw new Error('CIRCLE_API_KEY is not set')
    }
  }

  private async request<T>(
    method: string,
    path: string,
    body?: unknown
  ): Promise<T> {
    const res = await fetch(`${this.baseUrl}${path}`, {
      method,
      headers: {
        'Authorization': `Bearer ${this.apiKey}`,
        'Content-Type': 'application/json',
      },
      body: body ? JSON.stringify(body) : undefined,
    })

    if (!res.ok) {
      const err = await res.text()
      throw new Error(`Circle API error ${res.status}: ${err}`)
    }

    return res.json() as Promise<T>
  }

  // Create a new Circle Wallet for a user on Arc
  async createWallet(userId: string): Promise<{ id: string; address: string }> {
    const response = await this.request<any>('POST', '/w3s/developer/wallets', {
      idempotencyKey: `wallet-${userId}`,
      blockchains: ['ARC-TESTNET'],  // Update to ARC when mainnet is available
      count: 1,
    })
    const wallet = response.data?.wallets?.[0]
    return {
      id: wallet.id,
      address: wallet.address,
    }
  }

  // Submit a Nanopayment (high-frequency sub-cent transfer)
  async submitNanopayment(req: NanopaymentRequest): Promise<NanopaymentResult> {
    const amountStr = req.amountUsdc.toFixed(6)  // USDC has 6 decimal places

    const response = await this.request<any>('POST', '/w3s/developer/transactions/transfer', {
      idempotencyKey: req.idempotencyKey,
      sourceWalletId: req.fromWalletId,
      destinationAddress: req.toAddress,
      amounts: [amountStr],
      tokenAddress: process.env.USDC_ADDRESS,
      blockchain: 'ARC-TESTNET',
      feeLevel: 'LOW',   // Nanopayments use LOW fee tier on Arc
    })

    return {
      id: response.data?.id,
      txHash: response.data?.txHash || '',
      status: response.data?.state,
    }
  }

  // Get wallet balance from Circle
  async getWalletBalance(walletId: string): Promise<number> {
    const response = await this.request<any>('GET', `/w3s/developer/wallets/${walletId}/balances`)
    const usdcBalance = response.data?.tokenBalances?.find(
      (b: any) => b.token?.symbol === 'USDC'
    )
    return parseFloat(usdcBalance?.amount || '0')
  }
}
