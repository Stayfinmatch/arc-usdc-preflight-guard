# `arc-usdc-preflight-guard` — Circle Arc Network (`eip155:5042002`) Native USDC & `x402` Guard

Pre-settlement compliance guard, dual-decimal (`18`-decimal native L1 gas / `6`-decimal `0x3600000000000000000000000000000000000000` ERC-20 precompile) balance reconciliation, and **Circle `x402` USDC** middleware for **Circle Arc Network (`eip155:5042002`)**.

Built by [SK Data Labs](https://skdatalabs.com) (`ERC-8004` Agent `#1234430`, [Karma GAP Profile](https://www.karmahq.org/project/sk-data-labs)).

## What Problem This Solves on Circle Arc

On Circle's **Arc Network**, USDC is the native L1 gas asset (`18` decimals via `eth_getBalance`) AND simultaneously exposed through the system ERC-20 precompile at `0x3600000000000000000000000000000000000000` (`6` decimals via `balanceOf` and `isBlacklisted`):

1. **L1 Native Transfer Reverts on Blocklisted Addresses**: Native value transfers on Arc enforce Circle's USDC blocklist at the protocol layer and revert if either counterparty is blacklisted.
2. **18-Decimal vs. 6-Decimal Treasury Drift**: Agent wallets comparing `eth_getBalance` against `ERC20.balanceOf` miscalculate sub-micro-USDC gas dust (`10^-18` to `10^-7` USDC) unless normalized deterministically via `reconcileArcDualDecimalUsdc`.
3. **Cross-Chain Circle USDC Blacklist & OFAC Parity**: Verifies Arc `0x3600...0000` alongside Base Mainnet Circle Native USDC (`0x833589fCD6eDb6E08f4c7C32D4f71b54bdA02913`) and 26,300+ US Treasury OFAC SDN entries before executing `x402` or CCTP V2 settlements.

## Live Production Verification & Unit Tests (`5/5` Node TAP Tests)

Query the live zero-key Circle Arc preflight endpoint and `x402` Base/Solana USDC discovery manifest:

```bash
curl -fsSL -w "\n" "https://api.skdatalabs.com/v1/arc/preflight?wallet=0xFDdE13D4E1503aB8b559681509F9Ab3Cf5F1cF6A"
curl -fsSL -w "\n" "https://api.skdatalabs.com/.well-known/x402.json"
```

Clone and run the zero-dependency Node.js 18+ unit test suite:

```bash
(rm -rf /tmp/arc-guard-verify && git clone -q https://github.com/Stayfinmatch/arc-usdc-preflight-guard.git /tmp/arc-guard-verify && cd /tmp/arc-guard-verify && npm test && rm -rf /tmp/arc-guard-verify)
```

## Programmatic Usage (ESM / TypeScript, Node.js `>=18`)

```js
import { checkArcUsdcPreflight, reconcileArcDualDecimalUsdc } from "./src/index.mjs";

const dustCheck = reconcileArcDualDecimalUsdc(25000000000042000n, 25000000n);
console.log(dustCheck.subMicroUsdcDustHiddenIn6DecView);

const check = await checkArcUsdcPreflight({
  wallet: "0xFDdE13D4E1503aB8b559681509F9Ab3Cf5F1cF6A",
});
console.log(check.verdict, check.arcDualDecimalUsdcState);
```

## Circle Technologies Integrated

- **Circle Arc Network (`eip155:5042002`)**: Native USDC system ERC-20 precompile (`0x3600000000000000000000000000000000000000`) & 18-decimal native gas state reconciliation.
- **Circle Native USDC (`FiatTokenV2_2`)**: Direct `isBlacklisted(address)` pre-wire verification across Base, Ethereum, Arbitrum, OP Mainnet, Polygon, Avalanche, Celo, Starknet, and Solana SPL (`https://skdatalabs.com/usdt-firewall`).
- **Circle `x402` USDC Micropayment Settlement**: Live across SKVerity compliance & B2B endpoints (`https://api.skdatalabs.com/.well-known/x402.json`).

## License

MIT (`LICENSE`)
