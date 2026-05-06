import { z } from 'zod'

/**
 * Environment variable validation schema using Zod
 * Ensures all required configuration is present and valid at startup
 */
export const envSchema = z.object({
  // Circle API Configuration
  CIRCLE_API_KEY: z.string().min(1, 'CIRCLE_API_KEY is required'),
  CIRCLE_BASE_URL: z.string().url().default('https://api-sandbox.circle.com/v1'),
  CIRCLE_WALLET_ENTITY_ID: z.string().min(1, 'CIRCLE_WALLET_ENTITY_ID is required'),
  CIRCLE_WALLET_SET_ID: z.string().optional(), // For wallet creation
  CIRCLE_ENVIRONMENT: z.enum(['sandbox', 'production']).default('sandbox'),
  CIRCLE_WEBHOOK_SECRET: z.string().optional(), // For verifying webhook signatures
  
  // USDC Token Configuration
  USDC_ADDRESS: z.string().optional(),
  
  // Redis Configuration
  REDIS_HOST: z.string().default('localhost'),
  REDIS_PORT: z.coerce.number().int().positive().default(6379),
  REDIS_PASSWORD: z.string().optional(),
  REDIS_URL: z.string().optional(),
  REDIS_KEY_PREFIX: z.string().default('streampay:'),
  
  // Database Configuration
  DATABASE_URL: z.string().min(1, 'DATABASE_URL is required'),
  
  // Payment Service Configuration
  PAYMENT_BATCH_SIZE: z.coerce.number().int().positive().default(100),
  PAYMENT_FLUSH_INTERVAL_MS: z.coerce.number().int().positive().default(5000),
  PAYMENT_MAX_RETRIES: z.coerce.number().int().positive().default(3),
  PAYMENT_RETRY_DELAY_MS: z.coerce.number().int().positive().default(1000),
  PAYMENT_BATCH_INTERVAL_MS: z.coerce.number().int().positive().default(100),
  PAYMENT_MAX_BATCH_SIZE: z.coerce.number().int().positive().default(50),
  
  // Channel Configuration
  PAYMENT_DUE_CHANNEL: z.string().default('streampay:payment_due'),
  
  // Platform Configuration
  PLATFORM_FEE_BPS: z.coerce.number().int().min(0).max(10000).default(500),
  PLATFORM_FEE_USER_ID: z.string().optional(),
  
  // Blockchain Configuration (Arc Network)
  ARC_RPC_URL: z.string().url('ARC_RPC_URL must be a valid URL'),
  ESCROW_CONTRACT_ADDRESS: z.string().regex(/^0x[a-fA-F0-9]{40}$/, 'ESCROW_CONTRACT_ADDRESS must be a valid Ethereum address'),
  SETTLEMENT_PRIVATE_KEY: z.string().regex(/^0x[a-fA-F0-9]{64}$/, 'SETTLEMENT_PRIVATE_KEY must be a valid private key'),
  SETTLEMENT_BATCH_SIZE: z.coerce.number().int().positive().default(50),
  SETTLEMENT_INTERVAL_MS: z.coerce.number().int().positive().default(30000),
  SETTLEMENT_MAX_RETRIES: z.coerce.number().int().positive().default(3),
  SETTLEMENT_RETRY_DELAY_MS: z.coerce.number().int().positive().default(1000),
  SETTLEMENT_GAS_LIMIT: z.coerce.number().int().positive().optional(),
  
  // Balance Sync Configuration
  BALANCE_SYNC_INTERVAL_MS: z.coerce.number().int().positive().default(300000), // 5 minutes
  BALANCE_DISCREPANCY_THRESHOLD_USDC: z.coerce.number().positive().default(0.01), // $0.01
  
  // Logging Configuration
  LOG_LEVEL: z.enum(['trace', 'debug', 'info', 'warn', 'error', 'fatal']).default('info'),
  NODE_ENV: z.enum(['development', 'production', 'test']).default('development'),
})

export type Env = z.infer<typeof envSchema>

/**
 * Validates and parses environment variables
 * Throws an error if validation fails with detailed error messages
 */
export function validateEnv(): Env {
  const result = envSchema.safeParse(process.env)
  
  if (!result.success) {
    const errors = result.error.errors
      .map((err) => `  - ${err.path.join('.')}: ${err.message}`)
      .join('\n')
    
    throw new Error(`Environment validation failed:\n${errors}`)
  }
  
  return result.data
}

// Made with Bob
