import { db, FeedCategory, UserRole } from '../index'
import { createHash } from 'crypto'

// ─────────────────────────────────────────────────────────────
// Seed: Creates demo publisher, consumer, feeds, and a wallet
// Run: npm run db:seed  (from packages/database)
// ─────────────────────────────────────────────────────────────

async function main() {
  console.log('🌱 Seeding StreamPay database...')
  const demoPublisherApiKey = 'sp_demo_publish_key_change_me'
  const demoPublisherApiKeyHash = createHash('sha256').update(demoPublisherApiKey).digest('hex')

  // Demo publisher
  const publisher = await db.user.upsert({
    where: { email: 'publisher@demo.streampay.io' },
    update: {},
    create: {
      email: 'publisher@demo.streampay.io',
      username: 'demo_publisher',
      displayName: 'StreamPay Demo Publisher',
      role: UserRole.PUBLISHER,
      wallet: {
        create: {
          arcAddress: '0xDEMO_PUBLISHER_ADDRESS_CHANGE_ME',
          escrowBalanceUsdc: 0,
          walletBalanceUsdc: 10,
        }
      }
    }
  })

  // Demo consumer
  const consumer = await db.user.upsert({
    where: { email: 'consumer@demo.streampay.io' },
    update: {},
    create: {
      email: 'consumer@demo.streampay.io',
      username: 'demo_consumer',
      displayName: 'StreamPay Demo Consumer',
      role: UserRole.CONSUMER,
      wallet: {
        create: {
          arcAddress: '0xDEMO_CONSUMER_ADDRESS_CHANGE_ME',
          escrowBalanceUsdc: 0.50,   // $0.50 preloaded for demo
          walletBalanceUsdc: 5,
        }
      }
    }
  })

  // Demo feeds
  const feeds = [
    {
      name: 'BTC/USD Live Price',
      slug: 'btc-usd-live',
      description: 'Real-time Bitcoin price from aggregated exchange data. Updated every second.',
      category: FeedCategory.CRYPTO_PRICES,
      pricePerTickUsdc: 0.0001,
      tickIntervalMs: 1000,
      iconEmoji: '₿',
      tickSchema: {
        type: 'object',
        properties: {
          price: { type: 'number', description: 'BTC/USD price' },
          volume24h: { type: 'number' },
          change24hPct: { type: 'number' },
          timestamp: { type: 'string', format: 'date-time' }
        }
      }
    },
    {
      name: 'Nairobi Weather',
      slug: 'nairobi-weather',
      description: 'Live weather conditions for Nairobi, Kenya. Temperature, humidity, and conditions.',
      category: FeedCategory.WEATHER,
      pricePerTickUsdc: 0.00005,
      tickIntervalMs: 5000,
      iconEmoji: '🌤',
      tickSchema: {
        type: 'object',
        properties: {
          tempC: { type: 'number' },
          humidity: { type: 'number' },
          conditions: { type: 'string' },
          windKph: { type: 'number' }
        }
      }
    },
    {
      name: 'ETH Gas Tracker',
      slug: 'eth-gas-tracker',
      description: 'Current Ethereum gas prices across slow, standard, and fast tiers.',
      category: FeedCategory.CRYPTO_PRICES,
      pricePerTickUsdc: 0.0001,
      tickIntervalMs: 2000,
      iconEmoji: '⛽',
      tickSchema: {
        type: 'object',
        properties: {
          slow: { type: 'number', description: 'Gwei' },
          standard: { type: 'number' },
          fast: { type: 'number' }
        }
      }
    },
    {
      name: 'EPL Live Scores',
      slug: 'epl-live-scores',
      description: 'English Premier League match updates in real time during matchdays.',
      category: FeedCategory.SPORTS,
      pricePerTickUsdc: 0.0002,
      tickIntervalMs: 10000,
      iconEmoji: '⚽',
      tickSchema: {
        type: 'object',
        properties: {
          matchId: { type: 'string' },
          homeTeam: { type: 'string' },
          awayTeam: { type: 'string' },
          homeScore: { type: 'number' },
          awayScore: { type: 'number' },
          minute: { type: 'number' }
        }
      }
    }
  ]

  for (const feedData of feeds) {
    await db.feed.upsert({
      where: { slug: feedData.slug },
      update: {},
      create: {
        ...feedData,
        publisherId: publisher.id,
        status: 'ACTIVE',
        isVerified: true,
        pricePerTickUsdc: feedData.pricePerTickUsdc,
      }
    })
  }

  await db.apiKey.upsert({
    where: { keyHash: demoPublisherApiKeyHash },
    update: {
      userId: publisher.id,
      isActive: true,
      expiresAt: null,
    },
    create: {
      userId: publisher.id,
      keyHash: demoPublisherApiKeyHash,
      prefix: demoPublisherApiKey.slice(0, 12),
      label: 'Demo publisher key',
      isActive: true,
    },
  })

  console.log(`✅ Created publisher: ${publisher.email}`)
  console.log(`✅ Created consumer: ${consumer.email}`)
  console.log(`✅ Created ${feeds.length} demo feeds`)
  console.log(`✅ Created demo publisher API key: ${demoPublisherApiKey}`)
  console.log('\n🎉 Seed complete!')
}

main()
  .catch(console.error)
  .finally(() => db.$disconnect())
