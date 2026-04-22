import { HardhatUserConfig } from 'hardhat/config'
import '@nomicfoundation/hardhat-ethers'
import dotenv from 'dotenv'
import path from 'path'

// Load root workspace env first, then local contracts env (if present) as override.
dotenv.config({ path: path.resolve(__dirname, '../../.env') })
dotenv.config()

const config: HardhatUserConfig = {
  solidity: {
    version: '0.8.24',
    settings: {
      optimizer: { enabled: true, runs: 200 },
    },
  },
  networks: {
    // Local Hardhat for testing
    hardhat: {
      chainId: 31337,
    },
    // Arc Testnet
    arcTestnet: {
      url: process.env.ARC_RPC_URL || '',
      chainId: parseInt(process.env.ARC_CHAIN_ID || '0'),
      accounts: process.env.DEPLOYER_PRIVATE_KEY
        ? [process.env.DEPLOYER_PRIVATE_KEY]
        : [],
    },
  },
  paths: {
    sources: './src/contracts',
    tests: './src/test',
    artifacts: './artifacts',
  },
}

export default config
