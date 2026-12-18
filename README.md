# arc-usdc-preflight-guard

Pre-settlement compliance guard, dual-decimal (`18`-dec native gas / `6`-dec ERC-20 precompile) balance reconciliation, and **Circle CDP `x402` USDC** middleware for **Circle Arc Network (`eip155:5042002` / `eip155:5042`)**.

Built by [SK Data Labs](https://skdatalabs.com) (`ERC-8004` Agent `#1234430`).

## What Problem This Solves on Circle Arc

On Circle's **Arc Network**, USDC is the native L1 gas asset (`18` decimals via `eth_getBalance`) AND simultaneously exposed through the system ERC-20 precompile at `0x3600000000000000000000000000000000000000` (`6` decimals via `balanceOf` and `isBlacklisted`):

1. **L1 Native Transfer Reverts on Blocklisted Addresses**: Unlike standard EVM chains where native gas transfers ignore ERC-20 blocklists, native value transfers on Arc enforce Circle's USDC blocklist at the protocol layer and revert if either counterparty is blacklisted.
2. **18-Decimal vs. 6-Decimal Treasury Drift**: Agent wallets comparing `eth_getBalance` against `ERC20.balanceOf` miscalculate sub-micro-USDC gas dust (`10^-18` to `10^-7` USDC) unless normalized deterministically.
3. **Cross-Chain Circle USDC Blacklist & OFAC Parity**: Verifies Arc `0x3600...0000` alongside Base Mainnet Circle Native USDC (`0x833589fCD6eDb6E08f4c7C32D4f71b54bdA02913`) and 26,300+ US Treasury OFAC SDN entries before executing `x402` or CCTP settlements.

## Live Production Endpoint

```bash
curl -s "https://api.skdatalabs.com/v1/arc/preflight?wallet=0xFDdE13D4E1503aB8b559681509F9Ab3Cf5F1cF6A" | jq .
```

## Quickstart (TypeScript / Node.js 18+)

```ts
import { checkArcUsdcPreflight } from "./src/index";

const check = await checkArcUsdcPreflight({
  wallet: "0xFDdE13D4E1503aB8b559681509F9Ab3Cf5F1cF6A",
});

console.log(check.verdict, check.arcDualDecimalUsdcState);
```

## Circle Products Integrated

- **Circle Arc Network (`eip155:5042002`)**: Native USDC system ERC-20 precompile (`0x3600000000000000000000000000000000000000`) & 18-decimal native gas state reconciliation.
- **Circle Native USDC (`FiatTokenV2_2`)**: Direct `isBlacklisted(address)` pre-wire verification across Base, Ethereum, Arbitrum, OP Mainnet, Polygon, Avalanche, Celo, and Solana SPL.
- **Coinbase / Circle `x402` USDC Micropayment Settlement**: Live across 26 production API endpoints (`https://api.skdatalabs.com/.well-known/x402.json`).

## License

MIT
