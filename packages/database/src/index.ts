import { PrismaClient } from '@prisma/client'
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

  const adapter = new PrismaNeon({ connectionString })

  return new PrismaClient({
    adapter,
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
