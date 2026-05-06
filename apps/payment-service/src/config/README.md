# Payment Service Configuration

This module provides centralized, type-safe configuration management for the payment service using Zod for environment variable validation.

## Features

- ✅ Type-safe configuration with TypeScript
- ✅ Environment variable validation using Zod
- ✅ Descriptive error messages for missing/invalid variables
- ✅ Default values for optional settings
- ✅ Sensitive value masking for logging
- ✅ Centralized configuration access

## Usage

### Import Configuration

```typescript
import { config } from './config'

// Access specific configuration sections
const apiKey = config.circle.apiKey
const redisUrl = config.redis.url
const batchSize = config.service.batchSize
```

### Individual Imports

```typescript
import { circle, redis, service, platform } from './config'

// Use specific sections
const client = new CircleClient(circle.apiKey, circle.baseUrl)
```

### Log Configuration on Startup

```typescript
import { logConfiguration } from './config'

// Log configuration with sensitive values masked
logConfiguration()
```

## Configuration Sections

### Circle API (`config.circle`)
- `apiKey`: Circle API key (required)
- `baseUrl`: Circle API base URL (default: sandbox)
- `walletEntityId`: Circle wallet entity ID (required)
- `environment`: 'sandbox' or 'production' (default: sandbox)
- `usdcAddress`: USDC token address (optional)

### Redis (`config.redis`)
- `host`: Redis host (default: localhost)
- `port`: Redis port (default: 6379)
- `password`: Redis password (optional)
- `url`: Full Redis URL (auto-generated if not provided)
- `keyPrefix`: Key prefix for Redis keys (default: streampay:)
- `channels.paymentDue`: Payment due event channel

### Database (`config.database`)
- `url`: PostgreSQL connection URL (required)

### Service (`config.service`)
- `batchSize`: Payment batch size (default: 100)
- `flushIntervalMs`: Batch flush interval (default: 5000ms)
- `maxRetries`: Maximum retry attempts (default: 3)
- `retryDelayMs`: Retry delay (default: 1000ms)
- `batchIntervalMs`: Queue batch interval (default: 100ms)
- `maxBatchSize`: Maximum queue batch size (default: 50)

### Platform (`config.platform`)
- `feeBps`: Platform fee in basis points (default: 500 = 5%)
- `feeUserId`: User ID for platform fees (optional)

### Logging (`config.logging`)
- `level`: Log level (default: info)
- `isProduction`: Boolean flag for production environment
- `isDevelopment`: Boolean flag for development environment
- `isTest`: Boolean flag for test environment

## Environment Variables

See `.env.example` for a complete list of environment variables and their default values.

### Required Variables

```bash
CIRCLE_API_KEY=your_api_key
CIRCLE_WALLET_ENTITY_ID=your_entity_id
DATABASE_URL=postgresql://...
```

### Optional Variables (with defaults)

All other variables have sensible defaults and are optional.

## Validation

The configuration module validates all environment variables on startup using Zod schemas. If validation fails, the application will exit with a descriptive error message indicating which variables are missing or invalid.

Example error:

```
Environment validation failed:
  - CIRCLE_API_KEY: CIRCLE_API_KEY is required
  - DATABASE_URL: DATABASE_URL is required
```

## Testing

To test configuration loading:

```bash
# Create a .env file with required variables
cp .env.example .env

# Edit .env with your values
# Then run the test script
npx ts-node src/config/test-config.ts
```

## Security

- Sensitive values (API keys, passwords, database URLs) are automatically masked when logged
- Configuration is validated once on startup and cached
- No environment variables are exposed in logs