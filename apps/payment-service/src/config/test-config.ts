/**
 * Simple test script to verify configuration loading
 * Run with: ts-node src/config/test-config.ts
 */

import 'dotenv/config'
import { config, logConfiguration } from './index'

console.log('Testing configuration loading...\n')

try {
  // Log the configuration (with sensitive values masked)
  logConfiguration()
  
  console.log('\n✅ Configuration loaded successfully!')
  console.log('\nConfiguration structure:')
  console.log('- Circle API configured:', !!config.circle.apiKey)
  console.log('- Redis configured:', config.redis.host, ':', config.redis.port)
  console.log('- Database configured:', !!config.database.url)
  console.log('- Service batch size:', config.service.batchSize)
  console.log('- Service flush interval:', config.service.flushIntervalMs, 'ms')
  console.log('- Platform fee:', config.platform.feeBps, 'bps')
  console.log('- Log level:', config.logging.level)
  console.log('- Environment:', config.logging.isProduction ? 'production' : 'development')
  
  process.exit(0)
} catch (error) {
  console.error('\n❌ Configuration loading failed!')
  console.error(error)
  process.exit(1)
}

// Made with Bob
