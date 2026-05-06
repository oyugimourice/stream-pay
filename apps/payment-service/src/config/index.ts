import { validateEnv } from './env.schema'
import { logger } from '../utils/logger'

/**
 * Centralized configuration for the payment service
 * All environment variables are validated and type-safe
 */

// Validate environment variables on module load
const env = validateEnv()

/**
 * Circle API Configuration
 */
export const circleConfig = {
  apiKey: env.CIRCLE_API_KEY,
  baseUrl: env.CIRCLE_BASE_URL,
  walletEntityId: env.CIRCLE_WALLET_ENTITY_ID,
  environment: env.CIRCLE_ENVIRONMENT,
  usdcAddress: env.USDC_ADDRESS,
} as const

/**
 * Redis Configuration
 */
export const redisConfig = {
  host: env.REDIS_HOST,
  port: env.REDIS_PORT,
  password: env.REDIS_PASSWORD,
  url: env.REDIS_URL || `redis://${env.REDIS_HOST}:${env.REDIS_PORT}`,
  keyPrefix: env.REDIS_KEY_PREFIX,
  channels: {
    paymentDue: env.PAYMENT_DUE_CHANNEL,
  },
} as const

/**
 * Database Configuration
 */
export const databaseConfig = {
  url: env.DATABASE_URL,
} as const

/**
 * Payment Service Configuration
 */
export const serviceConfig = {
  batchSize: env.PAYMENT_BATCH_SIZE,
  flushIntervalMs: env.PAYMENT_FLUSH_INTERVAL_MS,
  maxRetries: env.PAYMENT_MAX_RETRIES,
  retryDelayMs: env.PAYMENT_RETRY_DELAY_MS,
  batchIntervalMs: env.PAYMENT_BATCH_INTERVAL_MS,
  maxBatchSize: env.PAYMENT_MAX_BATCH_SIZE,
} as const

/**
 * Platform Configuration
 */
export const platformConfig = {
  feeBps: env.PLATFORM_FEE_BPS,
  feeUserId: env.PLATFORM_FEE_USER_ID,
} as const

/**
 * Logging Configuration
 */
export const loggingConfig = {
  level: env.LOG_LEVEL,
  isProduction: env.NODE_ENV === 'production',
  isDevelopment: env.NODE_ENV === 'development',
  isTest: env.NODE_ENV === 'test',
} as const

/**
 * Complete configuration object
 */
export const config = {
  circle: circleConfig,
  redis: redisConfig,
  database: databaseConfig,
  service: serviceConfig,
  platform: platformConfig,
  logging: loggingConfig,
} as const

/**
 * Mask sensitive values for logging
 */
function maskSensitive(value: string | undefined): string {
  if (!value) return '<not set>'
  if (value.length <= 8) return '***'
  return `${value.substring(0, 4)}...${value.substring(value.length - 4)}`
}

/**
 * Log configuration on startup (with sensitive values masked)
 */
export function logConfiguration(): void {
  logger.info({
    circle: {
      apiKey: maskSensitive(circleConfig.apiKey),
      baseUrl: circleConfig.baseUrl,
      walletEntityId: maskSensitive(circleConfig.walletEntityId),
      environment: circleConfig.environment,
      usdcAddress: circleConfig.usdcAddress || '<not set>',
    },
    redis: {
      host: redisConfig.host,
      port: redisConfig.port,
      password: maskSensitive(redisConfig.password),
      keyPrefix: redisConfig.keyPrefix,
      channels: redisConfig.channels,
    },
    database: {
      url: maskSensitive(databaseConfig.url),
    },
    service: serviceConfig,
    platform: {
      feeBps: platformConfig.feeBps,
      feeUserId: platformConfig.feeUserId || '<not set>',
    },
    logging: loggingConfig,
  }, 'Payment service configuration loaded')
}

// Export individual configs for convenience
export { circleConfig as circle }
export { redisConfig as redis }
export { databaseConfig as database }
export { serviceConfig as service }
export { platformConfig as platform }
export { loggingConfig as logging }

// Made with Bob
