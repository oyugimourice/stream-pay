# StreamPay

**Pay-per-tick live data streaming on Arc + Circle Nanopayments**

StreamPay is a real-time data marketplace where consumers pay **$0.0001 USDC per data tick** — no subscriptions, no minimums, no lock-in. Every tick delivered triggers an on-chain Nanopayment that settles on Arc in milliseconds. The moment your balance runs out, your stream pauses. Top up and it resumes instantly.

Built for the Arc Hackathon 2025 · Track: Real-Time Micro-Commerce Flow

---

## Why This Exists

Traditional data APIs force you into two broken models: flat monthly subscriptions that charge you regardless of usage, or high per-call fees that make high-frequency streaming unaffordable. Neither works for developers who need real-time data at AI-agent scale.

StreamPay fixes this with a simple insight: **pay exactly for what you consume, settled atomically per event.**

This is only possible on Arc. On Ethereum mainnet, a $0.0001 payment costs $1.50 in gas — a 15,000x overhead that makes the economics absurd. On Arc with Circle Nanopayments, gas is ~$0.000001, making each tick payment 99%+ margin.

| Chain | Payment | Gas Cost | Viable? |
| ------- | --------- | ---------- | --------- |
| Ethereum | $0.0001 | ~$1.50 | No — 15,000x overhead |
| Polygon | $0.0001 | ~$0.01 | No — 100x overhead |
| Arc + Nanopayments | $0.0001 | ~$0.000001 | **Yes — 0.01x overhead** |

---

## What's in the Box

```sh
streampay/
├── apps/
│   ├── web/                    # React/Next.js dashboard
│   │   └── src/
│   │       ├── components/
│   │       │   ├── dashboard/  # Live feed + USDC balance ticker
│   │       │   ├── marketplace/# Feed browser + subscription flow
│   │       │   ├── publisher/  # Publisher tools + feed management
│   │       │   └── shared/     # Buttons, cards, layout
│   │       ├── hooks/          # useStream, useBalance, useFeed
│   │       ├── lib/            # WebSocket client, ethers helpers
│   │       └── pages/          # Next.js routes
│   │
│   ├── gateway/                # WebSocket broker + tick metering
│   │   └── src/
│   │       ├── handlers/       # WS handlers (publisher + consumer)
│   │       ├── middleware/     # JWT auth, rate limiting
│   │       ├── services/
│   │       │   ├── tick-meter.ts      # Core billing engine
│   │       │   └── session-manager.ts # Active session registry
│   │       └── utils/          # Logger, validators
│   │
│   └── payment-service/        # Circle Nanopayments batching
│       └── src/
│           ├── circle/         # Circle API client
│           ├── queue/          # 100ms payment batch queue
│           └── settlement/     # On-chain settlement helpers
│
├── packages/
│   ├── database/               # Prisma + Neon PostgreSQL
│   │   └── prisma/
│   │       └── schema.prisma   # All models + enums
│   ├── contracts/              # Solidity smart contracts (Arc EVM)
│   │   └── src/contracts/
│   │       ├── StreamEscrow.sol    # Holds + settles USDC deposits
│   │       └── FeedRegistry.sol   # On-chain feed marketplace
│   └── shared/                 # TypeScript types shared across apps
│
├── infra/
│   ├── docker/                 # Dockerfiles per service
│   └── scripts/                # Deploy helpers
│
├── docs/
│   └── DEPLOYMENT.md           # Full setup + deployment guide
│
├── docker-compose.yml          # Local dev orchestration
├── .env.example                # Environment variable template
└── turbo.json                  # Monorepo task pipeline
```

---

## Architecture

```sh
┌─────────────────────────────────────────────────────────────┐
│  CLIENTS                                                      │
│  Publisher (WebSocket feed) ──► Gateway ◄── Consumer (WS)   │
│                                    │                          │
│  React Dashboard ──────────────────┘                         │
└─────────────────────────────┬───────────────────────────────┘
                              │
┌─────────────────────────────▼───────────────────────────────┐
│  GATEWAY  (Node.js + ws)                                      │
│  ┌──────────────────────┐  ┌──────────────────────────────┐  │
│  │  WebSocket broker    │  │  Tick metering engine        │  │
│  │  Session manager     │  │  Balance cache (Redis)       │  │
│  └──────────────────────┘  └──────────────────────────────┘  │
│  Payment queue → 100ms batch window → Payment Service        │
└─────────────────────────────┬───────────────────────────────┘
                              │
┌─────────────────────────────▼───────────────────────────────┐
│  PAYMENT SERVICE  (Node.js)                                   │
│  Circle Nanopayments API → Arc on-chain settlement           │
│  Records to Neon DB (payments, transactions, sessions)       │
└─────────┬───────────────────────────────────────────────────┘
          │
┌─────────▼──────────────────────────────────────────────────┐
│  ARC EVM — SMART CONTRACTS                                   │
│  StreamEscrow.sol     FeedRegistry.sol     USDC (native)    │
└─────────┬──────────────────────────────────────────────────┘
          │
┌─────────▼──────────────────────────────────────────────────┐
│  CIRCLE INFRASTRUCTURE                                       │
│  Nanopayments    Circle Wallets    Circle Gateway            │
└────────────────────────────────────────────────────────────┘
```

**Payment lifecycle per tick (< 500ms end-to-end):**

1. Publisher emits tick via WebSocket to Gateway
2. Gateway checks consumer balance in Redis (< 1ms)
3. If balance > 0: tick forwarded to consumer immediately
4. Payment enqueued in 100ms batch window
5. Payment Service submits batch to Circle Nanopayments API
6. Nanopayment settles on Arc chain
7. Transaction recorded in Neon PostgreSQL
8. Consumer balance updated in Redis

---

## Database Models

| Model | Purpose |
| ----- | ------- |
| `User` | Publisher or consumer account |
| `Wallet` | Circle Wallet linked to each user on Arc |
| `Feed` | A data feed with price, schema, and publisher |
| `StreamSession` | One consumer → one feed connection |
| `Payment` | A batched Nanopayment submission to Circle |
| `Transaction` | Full ledger of all USDC movements |
| `TickLog` | Recent tick payloads (ring buffer, last 1000/feed) |
| `ApiKey` | Publisher authentication keys |
| `PlatformStat` | Aggregated hourly/daily metrics |

---

## Tech Stack

| Layer | Technology |
| ------- | ----------- |
| Monorepo | Turborepo + npm workspaces |
| Web app | Next.js 14, React, TailwindCSS |
| Gateway | Node.js, ws (WebSocket), Express |
| Payment service | Node.js, Circle Node SDK |
| Database | Neon PostgreSQL (serverless) |
| ORM | Prisma 5 with Neon adapter |
| Cache / Queue | Redis (ioredis) |
| Smart contracts | Solidity 0.8.24, Hardhat |
| Blockchain | Arc EVM (testnet) |
| Payments | Circle Nanopayments, Circle Wallets |
| Stablecoin | USDC (native on Arc) |
| Containerisation | Docker + Docker Compose |

---

## Quick Start

```bash
# 1. Clone
git clone https://github.com/your-org/streampay.git
cd streampay && npm install

# 2. Environment
cp .env.example .env
# → Fill in Neon DB URL, Circle API key, Arc RPC URL

# 3. Database
npm run db:generate
npm run db:migrate
npm run db:seed

# 4. Deploy contracts
cd packages/contracts
npx hardhat run src/scripts/deploy.ts --network arcTestnet
# → Copy printed addresses back into .env

# 5. Start everything
docker compose up
```

Visit [**http://localhost:3000**](http://localhost:3000) — you should see 4 live demo feeds ready to subscribe to.

Full setup guide → [`docs/DEPLOYMENT.md`](docs/DEPLOYMENT.md)

---

## Demo Walkthrough

The demo is designed to run in under 3 minutes and hit all hackathon judging criteria.

**Screen 1 — Marketplace**
Browse 4 live feeds: BTC/USD, Nairobi Weather, ETH Gas, EPL Scores. Each shows price per tick, current subscribers, and a live preview of the last 3 ticks.

**Screen 2 — Subscribe**
Connect a consumer wallet, deposit $0.10 USDC into escrow. Subscribe to BTC/USD at $0.0001/tick. Watch the balance ticker drain in real time as ticks arrive every second.

**Screen 3 — Transaction log**
Live feed of every Nanopayment: Circle payment ID, Arc transaction hash, timestamp, amount. After 60 seconds → 60+ on-chain transactions completed.

**Screen 4 — Balance depletion**
Let the balance hit zero. Stream pauses. One-click top-up. Stream resumes in under 1 second.

**Screen 5 — Economics panel**
Side-by-side comparison: what this 60-second demo would cost in Ethereum gas ($90+) versus Arc ($0.00006). The margin proof in one slide.

---

## Economic Proof

For a 1-hour stream of BTC/USD ($0.0001/tick, 1 tick/sec):

| Metric | Value |
| -------- | ------- |
| Ticks delivered | 3,600 |
| Consumer cost | $0.36 USDC |
| Publisher revenue | $0.342 USDC (95%) |
| Platform fee | $0.018 USDC (5%) |
| Total gas cost (Arc) | ~$0.0036 USDC |
| Gas as % of revenue | ~1% |
| Equivalent Ethereum gas | ~$5,400 |

**On Ethereum this model generates a $5,399.64 loss per hour. On Arc it generates a $0.3384 profit per hour.**

---

## Smart Contracts

### StreamEscrow.sol

Holds consumer USDC deposits and handles atomic settlement.

```solidity
deposit(uint256 amount)                          // Consumer → escrow
withdraw(uint256 amount)                         // Escrow → consumer
settlePayment(consumer, publisher, amount, ...)  // Payment service only
getBalance(address consumer)                     // View function
```

### FeedRegistry.sol

Permissionless on-chain registry of all data feeds.

```solidity
registerFeed(slug, pricePerTick, interval, wallet)  // Anyone can publish
updatePrice(feedId, newPrice)                        // Publisher only
deactivateFeed(feedId)                               // Publisher only
getPublisherFeeds(address)                           // View function
```

---

## Available Scripts

```bash
# Development
npm run dev              # Start all services (Turborepo)
npm run build            # Build all packages

# Database
npm run db:generate      # Regenerate Prisma client
npm run db:migrate       # Run pending migrations on Neon
npm run db:seed          # Seed demo data
npm run db:studio        # Open Prisma Studio at localhost:5555

# Contracts
cd packages/contracts
npx hardhat compile      # Compile Solidity
npx hardhat test         # Run contract tests
npx hardhat run src/scripts/deploy.ts --network arcTestnet

# Docker
docker compose up        # Start all services
docker compose down      # Stop all services
docker compose logs -f   # Tail all logs
```

---

## Environment Variables

See [`.env.example`](.env.example) for the full list with descriptions. The minimum required variables to get started:

```bash
DATABASE_URL          # Neon PostgreSQL connection string
CIRCLE_API_KEY        # Circle sandbox API key
CIRCLE_ENTITY_SECRET  # Circle 32-byte entity secret
ARC_RPC_URL           # Arc testnet RPC endpoint
ARC_CHAIN_ID          # Arc testnet chain ID
DEPLOYER_PRIVATE_KEY  # Private key for contract deployment
GATEWAY_JWT_SECRET    # Random 32+ char string
```

---

## Hackathon Track

**Primary:** Real-Time Micro-Commerce Flow
**Secondary:** Per-API Monetization Engine + Agent-to-Agent Payments (AI agents can subscribe autonomously via their own Circle Wallets)

**Judging criteria compliance:**

- ✅ Per-action pricing ≤ $0.01 — each tick is $0.0001 (100x under limit)
- ✅ 50+ on-chain transactions — 60 in 60 seconds at demo pace
- ✅ Margin explanation — gas is 0.01x of payment value on Arc; $0.0001 payments would cost $1.50 on Ethereum

---

## Contributing

This is a hackathon project. Issues and PRs welcome after the submission deadline.

## License

MIT
