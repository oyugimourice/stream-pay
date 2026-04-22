import { ethers } from 'hardhat'
import * as fs from 'fs'
import * as path from 'path'

// ─────────────────────────────────────────────────────────────
// Deploy StreamEscrow + FeedRegistry to Arc testnet
//
// Run:
//   npx hardhat run src/scripts/deploy.ts --network arcTestnet
//
// After deploying, copy the printed addresses into your .env file.
// ─────────────────────────────────────────────────────────────

async function main() {
  const [deployer] = await ethers.getSigners()

  console.log('─────────────────────────────────────────')
  console.log('StreamPay Contract Deployment')
  console.log('─────────────────────────────────────────')
  console.log(`Deployer:  ${deployer.address}`)

  const balance = await ethers.provider.getBalance(deployer.address)
  console.log(`Balance:   ${ethers.formatEther(balance)} USDC`)
  console.log(`Network:   ${(await ethers.provider.getNetwork()).name}`)
  console.log('─────────────────────────────────────────\n')

  // ── 1. Deploy FeedRegistry ─────────────────────────────────
  console.log('1/2 Deploying FeedRegistry...')
  const FeedRegistry = await ethers.getContractFactory('FeedRegistry')
  const feedRegistry = await FeedRegistry.deploy()
  await feedRegistry.waitForDeployment()
  const feedRegistryAddress = await feedRegistry.getAddress()
  console.log(`    ✅ FeedRegistry: ${feedRegistryAddress}`)

  // ── 2. Deploy StreamEscrow ─────────────────────────────────
  console.log('2/2 Deploying StreamEscrow...')

  const USDC_ADDRESS = process.env.USDC_ADDRESS
  if (!USDC_ADDRESS) throw new Error('USDC_ADDRESS not set in environment')

  const PAYMENT_SERVICE = ethers.getAddress(process.env.PAYMENT_SERVICE_ADDRESS || deployer.address)
  const PLATFORM_FEE_BPS = parseInt(process.env.PLATFORM_FEE_BPS || '500')
  const FEE_RECIPIENT = ethers.getAddress(process.env.FEE_RECIPIENT_ADDRESS || deployer.address)
  const USDC_ADDRESS_CHECKSUMMED = ethers.getAddress(USDC_ADDRESS)

  const StreamEscrow = await ethers.getContractFactory('StreamEscrow')
  const streamEscrow = await StreamEscrow.deploy(
    USDC_ADDRESS_CHECKSUMMED,
    PAYMENT_SERVICE,
    PLATFORM_FEE_BPS,
    FEE_RECIPIENT
  )
  await streamEscrow.waitForDeployment()
  const streamEscrowAddress = await streamEscrow.getAddress()
  console.log(`    ✅ StreamEscrow: ${streamEscrowAddress}`)

  // ── Output ─────────────────────────────────────────────────
  const deploymentInfo = {
    network: process.env.ARC_CHAIN_ID,
    deployedAt: new Date().toISOString(),
    deployer: deployer.address,
    contracts: {
      FeedRegistry: feedRegistryAddress,
      StreamEscrow: streamEscrowAddress,
    },
  }

  const outputPath = path.join(__dirname, '../../deployment.json')
  fs.writeFileSync(outputPath, JSON.stringify(deploymentInfo, null, 2))

  console.log('\n─────────────────────────────────────────')
  console.log('Deployment complete! Add these to your .env:')
  console.log('─────────────────────────────────────────')
  console.log(`STREAM_ESCROW_ADDRESS="${streamEscrowAddress}"`)
  console.log(`FEED_REGISTRY_ADDRESS="${feedRegistryAddress}"`)
  console.log(`NEXT_PUBLIC_STREAM_ESCROW_ADDRESS="${streamEscrowAddress}"`)
  console.log(`NEXT_PUBLIC_FEED_REGISTRY_ADDRESS="${feedRegistryAddress}"`)
  console.log('─────────────────────────────────────────')
}

main()
  .then(() => process.exit(0))
  .catch((err) => {
    console.error(err)
    process.exit(1)
  })
