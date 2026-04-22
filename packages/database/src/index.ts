import { PrismaClient } from '@prisma/client'
import { Pool } from '@neondatabase/serverless'
import { PrismaNeon } from '@prisma/adapter-neon'

// ─────────────────────────────────────────────────────────────
// Neon Serverless Prisma Client
//
// Uses Neon's HTTP driver for serverless environments (Vercel, etc.)
// Falls back to standard TCP connection for long-running services.
//
// Usage:
//   import { db } from '@streampay/database'
//   const feeds = await db.feed.findMany()
// ─────────────────────────────────────────────────────────────

function createPrismaClient() {
  const connectionString = process.env.DATABASE_URL!

  if (!connectionString) {
    throw new Error('DATABASE_URL environment variable is not set')
  }

  // Use Neon serverless driver (HTTP) for serverless/edge environments
  // Use standard TCP for long-running Node.js services
  const isServerless = process.env.NEON_SERVERLESS === 'true'

  if (isServerless) {
    const pool = new Pool({ connectionString })
    const adapter = new PrismaNeon(pool)
    return new PrismaClient({
      adapter,
      log: process.env.NODE_ENV === 'development'
        ? ['query', 'error', 'warn']
        : ['error'],
    })
  }

  return new PrismaClient({
    datasources: {
      db: { url: connectionString }
    },
    log: process.env.NODE_ENV === 'development'
      ? ['query', 'error', 'warn']
      : ['error'],
  })
}

// Singleton pattern — prevents multiple Prisma instances in development hot-reload
const globalForPrisma = globalThis as unknown as { prisma?: PrismaClient }

export const db = globalForPrisma.prisma ?? createPrismaClient()

if (process.env.NODE_ENV !== 'production') {
  globalForPrisma.prisma = db
}

export * from '@prisma/client'
export default db
