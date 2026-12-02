// ME Network testnet (EVM). Values from the official ME JS SDK (src/config/define.ts) and checked live:
//   eth_chainId = 0x190 (400), Cosmos chain id mechain_400-1. MEC has 18 decimals on the EVM layer
//   (8 decimals / umec on the Hub).
// The deployer key is read from the ME_DEPLOYER_KEY environment variable; never commit it.
// Load chain/.env (ME_DEPLOYER_KEY=...) without extra dependencies.
const fs = require('fs');
const envFile = require('path').join(__dirname, '.env');
if (fs.existsSync(envFile)) {
  for (const line of fs.readFileSync(envFile, 'utf8').split('\n')) {
    const m = line.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*?)\s*$/);
    if (m && !process.env[m[1]]) process.env[m[1]] = m[2];
  }
}

require('@nomicfoundation/hardhat-ethers');
require('@nomicfoundation/hardhat-chai-matchers');

const ME_TESTNET_RPC = process.env.ME_EVM_RPC || 'http://118.175.0.249:8545';
const key = (process.env.ME_DEPLOYER_KEY || '').trim();

module.exports = {
  solidity: {
    version: '0.8.24',
    // The official SDK demo ships Paris bytecode; stay on Paris (no PUSH0) to be safe on ME's EVM.
    settings: { evmVersion: 'paris', optimizer: { enabled: true, runs: 200 } },
  },
  networks: {
    metestnet: {
      url: ME_TESTNET_RPC,
      chainId: 400,
      accounts: key ? [key] : [],
      timeout: 120000,
    },
  },
};
