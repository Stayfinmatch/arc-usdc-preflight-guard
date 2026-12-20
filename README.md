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

## Unified Pricing & Turnkey Dataset Packs (Single Source of Truth)

| Plan / Pack | Price | Included Monthly Quota & Deliverables | Instant Checkout (Card or Web3) |
| :--- | :---: | :--- | :--- |
| **Free Preview** | **$0** | **3 live masked B2B previews/mo** (no key needed) + **25 sandbox calls/mo** (`skv_live_...`) | [Get Free Sandbox Key](https://api.skdatalabs.com/clay) |
| **Starter API** | **$29/mo** | **500 full unmasked calls/mo** across all KYB, IBAN, 9-chain USDT Freeze & B2B endpoints + 25 D1 watched vendors | [Unlock Starter ($29)](https://whop.com/sk-data-labs/supplier-iban-invoice-firewall) |
| **Turnkey B2B CSV Pack** | **$49/mo**<br>*(or $79 1-time)* | **Full Unmasked CSV Exports** (*US FMCSA Freight Brokers* & *SEC Form D Funded Startups*) + **2,500 B2B batches/mo** + Clay Webhook | [Unlock CSV Vault ($49)](https://whop.com/checkout/plan_Ke9MbJdfGpeUo) · [1-Time Kit ($79)](https://whop.com/checkout/plan_xnkYt9ZgHUTUA) |
| **Growth All-in-One** | **$99/mo** | **2,500 full KYB + B2B API calls/mo** + **BOTH Weekly FMCSA & SEC Form D CSV Drops** + 200 D1 watched vendors | [Upgrade Growth ($99)](https://api.skdatalabs.com/packs#checkout) |
| **Scale / x402 Agents** | **$299/mo**<br>*(or $0.01–$0.22)* | **10,000 API calls/mo** + 2,000 D1 monitors, or headless pay-per-call **x402 USDC** on Base & Solana | [Scale & Web3 2-Sec Unlock](https://api.skdatalabs.com/packs#checkout) |

> **2-Second Non-Custodial Web3 Activation (Zero Signup):** Send `$29`, `$49`, `$99`, or `$299` USDC/USDT on **Base / Ethereum / BNB / Arbitrum** (`0xFDdE13D4E1503aB8b559681509F9Ab3Cf5F1cF6A`) or **TRON TRC-20** (`TZ2ueDzhLTuYEBceS9QpSYTXJicFMBWh4P`) and paste your `txHash` at **[api.skdatalabs.com/packs](https://api.skdatalabs.com/packs)** (or `POST /v1/billing/verify-tx`).

<!-- SKDL_V72_SUPER_FUNNEL_CTA_START -->
## Pay with x402 v2 (`$0.05` Flat) or `$5` Agent Micro-Pack (`150` Calls)

- **Autonomous Agent Manifest:** [`https://api.skdatalabs.com/.well-known/agent-funnel.json`](https://api.skdatalabs.com/.well-known/agent-funnel.json)
- **Single-Call x402 v2 (`$0.05` flat, zero API key):** Base EIP-3009 USDC & Solana SPL USDC across all KYB & B2B routes (`?sample=1` for free preview).
- **`$5` Agent Micro-Pack (`150` unmasked calls · `$0.033/call`) & `$49` B2B CSV Packs:** Send `$5` or `$49` USDC/USDT on Base/ETH/BNB/Arbitrum (`0xFDdE13D4E1503aB8b559681509F9Ab3Cf5F1cF6A`), Solana (`4GhPjVaGdArELrHXrVRFNAHSJUiNc4ATM7bhb2gA1Z1p`), or TRON (`TZ2ueDzhLTuYEBceS9QpSYTXJicFMBWh4P`) -> `POST https://api.skdatalabs.com/v1/billing/verify-tx` with `planId: "micro_150"` (or card checkout at [`api.skdatalabs.com/packs`](https://api.skdatalabs.com/packs)).
- **Focused MCP Endpoints:** KYB Firewall `https://api.skdatalabs.com/mcp/kyb` · B2B Datasets `https://api.skdatalabs.com/mcp/b2b` · SKArbitra Zero-Custody Quant Router (`$0` API fee, `0 bps` Polymarket surcharge) `https://polymarket-intel-x402.injured187.workers.dev/mcp`.
<!-- SKDL_V72_SUPER_FUNNEL_CTA_END -->
