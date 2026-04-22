# StreamPay — Deployment & Environment Setup Guide

## Prerequisites

| Tool | Version | Purpose |
|------|---------|---------|
| Node.js | ≥ 20.0.0 | Runtime for all services |
| npm | ≥ 10.0.0 | Package management |
| Docker + Docker Compose | Latest | Local service orchestration |
| Git | Any | Version control |

---

## Part 1 — Account Setup (Do This First)

### 1.1 Neon PostgreSQL

1. Go to [neon.tech](https://neon.tech) and create a free account
2. Click **New Project** → name it `streampay`
3. Select region closest to your deployment (e.g. `us-east-1`)
4. Once created, go to **Dashboard → Connection Details**
5. Copy both connection strings:
   - **Direct connection** → `DATABASE_URL`
   - **Pooled connection** → `DATABASE_URL_POOLED`
6. Your connection string format:

   ```sh
   postgresql://streampay_owner:PASSWORD@ep-XXXX.us-east-1.aws.neon.tech/streampay?sslmode=require
   ```

> **Neon tip:** The free tier gives you 512MB storage and 3GB data transfer/month — more than enough for the hackathon demo.

---

### 1.2 Circle Developer Account

1. Go to [console.circle.com](https://console.circle.com) and sign up
2. Use the **same email** you registered for the hackathon
3. Navigate to **API Keys** → Create a new key for `sandbox` environment
4. Copy the API key → this is your `CIRCLE_API_KEY`
5. Navigate to **Developer Wallets** → **Entity Secret**
6. Generate a new 32-byte entity secret → this is `CIRCLE_ENTITY_SECRET`
7. Keep both values safe — the entity secret cannot be retrieved after creation

> **Circle tip:** The sandbox environment uses test USDC that has no real value. All transactions in the demo use sandbox credentials.

---

### 1.3 Arc Testnet Setup

1. Check the [Arc documentation](https://docs.arc-testnet.example.com) for the current testnet RPC URL and chain ID
2. Add Arc testnet to MetaMask:
   - **Network Name:** Arc Testnet
   - **RPC URL:** (from Arc docs)
   - **Chain ID:** (from Arc docs)
   - **Currency Symbol:** USDC
3. Visit the **Arc Testnet Faucet** and request test USDC for your deployer wallet
4. Fund your deployer wallet with at least `10 USDC` for contract deployment gas

---

## Part 2 — Local Environment Setup

### 2.1 Clone and Install

```bash
git clone https://github.com/your-org/streampay.git
cd streampay
npm install
```

### 2.2 Configure Environment Variables

```bash
# Copy the example env file
cp .env.example .env

# Open .env and fill in all values
nano .env   # or: code .env
```

Fill in these values in order:

```bash
# Step 1: From Neon dashboard
DATABASE_URL="postgresql://..."
DATABASE_URL_POOLED="postgresql://...-pooler..."

# Step 2: From Circle console
CIRCLE_API_KEY="SAND_API_KEY:..."
CIRCLE_ENTITY_SECRET="..."

# Step 3: From Arc docs
ARC_RPC_URL="https://rpc.arc-testnet..."
ARC_CHAIN_ID="12345"

# Step 4: Generate a strong random secret (at least 32 chars)
GATEWAY_JWT_SECRET="$(openssl rand -hex 32)"

# Step 5: Your deployer wallet private key (from MetaMask → Account Details → Export)
DEPLOYER_PRIVATE_KEY="0x..."
```

> **Security:** Never commit `.env` to git. It's already in `.gitignore`.

---

### 2.3 Database Setup (Neon + Prisma)

```bash
# Generate the Prisma client from schema
npm run db:generate

# Run migrations — this creates all tables in your Neon database
npm run db:migrate

# Seed the database with demo data (4 feeds, 2 users)
npm run db:seed
```

Verify in Neon dashboard: go to **Tables** and confirm you see:
`users`, `wallets`, `feeds`, `stream_sessions`, `payments`, `transactions`, `tick_logs`, `api_keys`, `platform_stats`

---

## Part 3 — Smart Contract Deployment

### 3.1 Install Contract Dependencies

```bash
cd packages/contracts
npm install
```

### 3.2 Compile Contracts

```bash
npx hardhat compile
```

Expected output:

```
Compiled 2 Solidity files successfully (evm target: paris)
```

### 3.3 Deploy to Arc Testnet

```bash
# Make sure your deployer wallet has testnet USDC for gas
npx hardhat run src/scripts/deploy.ts --network arcTestnet
```

Expected output:

```sh
─────────────────────────────────────────
StreamPay Contract Deployment
─────────────────────────────────────────
Deployer:  0xYourAddress
Balance:   10.0 USDC
Network:   arcTestnet
─────────────────────────────────────────

1/2 Deploying FeedRegistry...
    ✅ FeedRegistry: 0xABC...
2/2 Deploying StreamEscrow...
    ✅ StreamEscrow: 0xDEF...

─────────────────────────────────────────
Deployment complete! Add these to your .env:
─────────────────────────────────────────
STREAM_ESCROW_ADDRESS="0xABC..."
FEED_REGISTRY_ADDRESS="0xDEF..."
```

### 3.4 Update Environment Variables

Copy the printed addresses back into your `.env` file:

```bash
STREAM_ESCROW_ADDRESS="0x..."   # From deployment output
FEED_REGISTRY_ADDRESS="0x..."   # From deployment output
NEXT_PUBLIC_STREAM_ESCROW_ADDRESS="0x..."
NEXT_PUBLIC_FEED_REGISTRY_ADDRESS="0x..."
```

Verify on Arc Explorer: paste your contract addresses and confirm they're deployed.

---

## Part 4 — Running Services Locally

### Option A: Docker Compose (Recommended)

Start all services with one command:

```bash
docker compose up
```

Services will be available at:

| Service | URL |
| --------- | ----- |
| Web dashboard | <http://localhost:3000> |
| Gateway HTTP | <http://localhost:4000> |
| Gateway WS (publisher) | ws://localhost:4000/publish/:feedId |
| Gateway WS (consumer) | ws://localhost:4000/stream/:feedId |
| Payment service | <http://localhost:4001> |
| Redis | localhost:6379 |

To run in background:

```bash
docker compose up -d
docker compose logs -f   # Watch all logs
docker compose logs -f gateway   # Watch only gateway
```

To stop:

```bash
docker compose down
docker compose down -v   # Also removes Redis data volume
```

---

### Option B: Manual (Each Service in Separate Terminal)

**Terminal 1 — Redis:**

```bash
docker run -p 6379:6379 redis:7.2-alpine
```

**Terminal 2 — Gateway:**

```bash
cd apps/gateway
npm run dev
# Running on ws://localhost:4000
```

**Terminal 3 — Payment Service:**

```bash
cd apps/payment-service
npm run dev
# Batch interval: 100ms
```

**Terminal 4 — Web:**

```bash
cd apps/web
npm run dev
# Running on http://localhost:3000
```

---

## Part 5 — Verifying the Setup

### 5.1 Health Checks

```bash
# Gateway health
curl http://localhost:4000/health
# Expected: {"status":"ok","redis":"connected","db":"connected"}

# Payment service health
curl http://localhost:4001/health
# Expected: {"status":"ok","circleApi":"connected"}

# List feeds
curl http://localhost:4000/feeds
# Expected: JSON array of 4 demo feeds
```

### 5.2 Test WebSocket (Publisher)

```bash
# Install wscat if needed: npm install -g wscat

# Connect as a publisher (uses demo API key from seed)
wscat -c "ws://localhost:4000/publish/btc-usd-live" \
  -H "Authorization: Bearer YOUR_PUBLISHER_API_KEY"

# Send a test tick
{"type":"TICK","payload":{"price":67432.12,"volume24h":28000000000}}
```

### 5.3 Test WebSocket (Consumer)

```bash
# In a second terminal, connect as a consumer
wscat -c "ws://localhost:4000/stream/btc-usd-live?sessionId=YOUR_SESSION_ID"
```

You should see tick messages appearing in the consumer terminal within 1 second of publishing.

### 5.4 Open Prisma Studio (Database GUI)

```bash
npm run db:studio
# Opens at http://localhost:5555
```

---

## Part 6 — Production Deployment

### 6.1 Recommended Stack

| Component | Service | Why |
| ----------- | --------- | ----- |
| Database | Neon PostgreSQL | Serverless, autoscales, built for cloud |
| Gateway + Payment | Railway or Render | Simple Docker deploys, WebSocket support |
| Web App | Vercel | Native Next.js support, edge CDN |
| Redis | Upstash | Serverless Redis, no idle charges |

### 6.2 Vercel (Web App)

```bash
# Install Vercel CLI
npm install -g vercel

# Deploy
cd apps/web
vercel --prod

# Set environment variables in Vercel dashboard
# Settings → Environment Variables → Add all NEXT_PUBLIC_* vars
```

### 6.3 Railway (Gateway + Payment Service)

1. Connect your GitHub repo to Railway
2. Create two services: `gateway` and `payment-service`
3. Set the root directory for each service:
   - Gateway: `apps/gateway`
   - Payment: `apps/payment-service`
4. Add environment variables in Railway dashboard
5. Railway auto-detects the Dockerfile and deploys

### 6.4 Production Environment Variables

Additional vars needed for production:

```bash
NODE_ENV=production
DATABASE_URL="postgresql://...?sslmode=require"  # Neon pooled URL
REDIS_URL="rediss://..."                          # Upstash TLS URL
GATEWAY_CORS_ORIGIN="https://yourdomain.com"
CIRCLE_ENVIRONMENT="production"                   # Switch from sandbox
```

---

## Troubleshooting

### Database connection refused

```bash
# Test the Neon connection directly
psql "$DATABASE_URL" -c "SELECT NOW();"
```

If this fails, check that `sslmode=require` is in the connection string.

### Prisma migration fails

```bash
# Reset and re-run from scratch
npm run db:reset
npm run db:migrate
npm run db:seed
```

### Redis connection error

```bash
# Test Redis is running
redis-cli ping   # Should return PONG

# If using Docker:
docker ps | grep redis
```

### Contract deployment fails

- Ensure deployer wallet has enough testnet USDC for gas
- Double-check `ARC_RPC_URL` and `ARC_CHAIN_ID` match the Arc testnet docs
- Run `npx hardhat compile` before deploying to catch Solidity errors

### Circle API 401 errors

- Confirm `CIRCLE_API_KEY` starts with `SAND_API_KEY:` for sandbox
- Verify the key has not expired in the Circle console
- Check that `CIRCLE_ENVIRONMENT=sandbox` matches your key type
