# `arc-usdc-preflight-guard`

Zero-dependency pre-settlement **Circle Arc (`5042` / `5042002`)** & **CCTP V2** safety guard for autonomous AI agents and programmable USDC treasuries.

Runs **standalone directly against Circle Arc & EVM JSON-RPC** (zero required SaaS backend) or optionally connects to SK Data Labs' multi-registry OFAC/KYB x402 gateway.

## Installation

```bash
npm install arc-usdc-preflight-guard
```

## What It Prevents Before Signing

1. **Arc Dual-Decimal ($10^{12}\times$) Precision Mismatches**: On Circle Arc, native gas is USDC accounted with **18 decimals** (`eth_getBalance` / `tx.value`), while the system ERC-20 interface (`0x3600000000000000000000000000000000000000`) uses **6 decimals**. `reconcileArcDualDecimalUsdc()` and `guardArcTransferUnits()` prevent agents from passing 18-decimal wei amounts into 6-decimal ERC-20 `transfer()` calls (a $10^{12}\times$ over-send) and surface hidden sub-micro-USDC gas dust.
2. **Direct Arc L1 `isBlacklisted` Reverts**: `checkArcRpcDirect()` queries `https://rpc.testnet.arc.io` in parallel for `eth_getBalance`, `0x3600...0000` `balanceOf` (`0x70a08231`), and `isBlacklisted` (`0xfe575a87`), returning a `SHA-256` compliance receipt ready for `PreflightAttestationRegistry.sol`.
3. **CCTP V2 (`TokenMessengerV2.depositForBurn`) Cross-Chain Traps**: `preflightCctpV2Burn()` checks the **destination chain's** `FiatTokenV2_2.isBlacklisted(mintRecipient)` via RPC *before* source-chain USDC is burned, catches EVM `chainId` (`5042002` / `5042`) mistakenly passed instead of Arc's CCTP Domain (`26`), verifies 12-byte zero-padding on `bytes32 mintRecipient`, and validates Fast Transfer `maxFee < amount`.

## Quick Start (100% Direct RPC — No API Key)

```js
import {
  checkArcRpcDirect,
  guardArcTransferUnits,
  preflightCctpV2Burn
} from "arc-usdc-preflight-guard";

// 1. Direct Arc RPC 18/6 dual-decimal reconciliation + blacklist check
const arcCheck = await checkArcRpcDirect({
  wallet: "0xFDdE13D4E1503aB8b559681509F9Ab3Cf5F1cF6A",
  rpcUrl: "https://rpc.testnet.arc.io"
});
console.log(arcCheck.verdict, arcCheck.reconciliation, arcCheck.evidenceHash);

// 2. Guard against passing 18-dec wei into Arc's 6-dec 0x3600...0000 precompile
const unitCheck = guardArcTransferUnits({
  interfaceType: "erc20_6",
  rawAmount: 25_000_000n, // 25 USDC (6 decimals)
  maxUsdcHuman: 10_000
});
if (!unitCheck.valid) throw new Error(unitCheck.reason);

// 3. Pre-burn CCTP V2 check (Base Domain 6 -> Circle Arc Domain 26)
const cctpCheck = await preflightCctpV2Burn({
  sourceDomain: 6,
  destinationDomain: 26, // Arc CCTP Domain is 26 (not chainId 5042 / 5042002)
  mintRecipient: "0xFDdE13D4E1503aB8b559681509F9Ab3Cf5F1cF6A",
  amount: 100_000_000n,
  maxFee: 50_000n,
  minFinalityThreshold: 1000,
  destinationRpcUrl: "https://rpc.testnet.arc.io"
});
if (cctpCheck.verdict !== "ALLOW") throw new Error(cctpCheck.reasons.join("; "));
```

## Running Tests (`10/10` Node.js TAP Suite)

```bash
npm test
```

## License

MIT
