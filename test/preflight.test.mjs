import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import {
  ARC_TESTNET_CONFIG,
  CCTP_V2_CONFIG,
  reconcileArcDualDecimalUsdc,
  guardArcTransferUnits,
  checkArcRpcDirect,
  encodeCctpMintRecipient,
  preflightCctpV2Burn,
  checkArcUsdcPreflight,
} from "../src/index.mjs";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const rootDir = path.resolve(__dirname, "..");

test("1. Circle Arc Network (5042002 / 5042, CCTP Domain 26) & 0x3600...0000 constants are exact", () => {
  assert.equal(ARC_TESTNET_CONFIG.chainId, 5042002);
  assert.equal(ARC_TESTNET_CONFIG.mainnetChainId, 5042);
  assert.equal(ARC_TESTNET_CONFIG.cctpDomain, 26);
  assert.equal(ARC_TESTNET_CONFIG.nativeUsdcPrecompile, "0x3600000000000000000000000000000000000000");
  assert.equal(CCTP_V2_CONFIG.tokenMessengerV2, "0x28b5a0e9C621a5BadaA536219b3a228C8168cf5d");
});

test("2. reconcileArcDualDecimalUsdc detects sub-micro-USDC gas dust between 18-dec and 6-dec views", () => {
  const exact = reconcileArcDualDecimalUsdc(25_000_000n * 1_000_000_000_000n, 25_000_000n);
  assert.equal(exact.viewsConsistent, true);
  assert.equal(exact.subMicroUsdcDustHiddenIn6DecView, false);

  const dusty = reconcileArcDualDecimalUsdc(25_000_000n * 1_000_000_000_000n + 42000n, 25_000_000n);
  assert.equal(dusty.viewsConsistent, true);
  assert.equal(dusty.subMicroUsdcDustHiddenIn6DecView, true);
  assert.equal(dusty.subMicroDustWei, "42000");
});

test("3. guardArcTransferUnits blocks 18-decimal wei passed into 6-decimal 0x3600...0000 ERC-20 transfer (10^12x over-send)", () => {
  // 20 USDC mistakenly formatted with 18 decimals (20 * 10^18) passed to 6-dec precompile
  const bad18In6 = guardArcTransferUnits({
    interfaceType: "erc20_6",
    rawAmount: 20_000_000_000_000_000_000n,
    maxUsdcHuman: 10_000,
  });
  assert.equal(bad18In6.valid, false);
  assert.ok(bad18In6.reason.startsWith("ARC_18_DEC_PASSED_TO_6_DEC_PRECOMPILE"));
  assert.equal(bad18In6.suggestedRaw6, "20000000");

  // 20 USDC formatted with 6 decimals (20_000_000) passed to 18-dec native tx.value
  const bad6In18 = guardArcTransferUnits({
    interfaceType: "native_18",
    rawAmount: 20_000_000n,
  });
  assert.equal(bad6In18.valid, false);
  assert.ok(bad6In18.reason.startsWith("ARC_6_DEC_PASSED_TO_18_DEC_NATIVE"));

  const good6 = guardArcTransferUnits({
    interfaceType: "erc20_6",
    rawAmount: 20_000_000n,
    maxUsdcHuman: 10_000,
  });
  assert.equal(good6.valid, true);
});

test("4. checkArcRpcDirect queries eth_getBalance + 0x3600...0000 balanceOf & isBlacklisted standalone with SHA-256 receipt", async () => {
  const mockRpc = async (_url, init) => {
    const body = JSON.parse(init.body);
    if (body.method === "eth_getBalance") {
      return { ok: true, async json() { return { result: "0x" + (20_000_000n * 1_000_000_000_000n).toString(16) }; } };
    }
    const calldata = body.params[0].data;
    if (calldata.startsWith("0x70a08231")) {
      return { ok: true, async json() { return { result: "0x" + (20_000_000n).toString(16).padStart(64, "0") }; } };
    }
    // isBlacklisted -> true
    return { ok: true, async json() { return { result: "0x" + "1".padStart(64, "0") }; } };
  };

  const res = await checkArcRpcDirect({
    wallet: "0xFDdE13D4E1503aB8b559681509F9Ab3Cf5F1cF6A",
    fetchImpl: mockRpc,
  });
  assert.equal(res.verdict, "BLOCK");
  assert.equal(res.blacklisted, true);
  assert.equal(res.reconciliation.viewsConsistent, true);
  assert.equal(res.evidenceHash.length, 66);
});

test("5. preflightCctpV2Burn catches EVM chainId (5042002 / 5042) mistakenly passed as CCTP destinationDomain instead of 26", async () => {
  const bad = await preflightCctpV2Burn({
    sourceDomain: 6, // Base
    destinationDomain: 5042002, // Wrong! EVM Chain ID instead of CCTP Domain 26
    mintRecipient: "0xFDdE13D4E1503aB8b559681509F9Ab3Cf5F1cF6A",
    amount: 50_000_000n,
    maxFee: 10_000n,
  });
  assert.equal(bad.verdict, "BLOCK");
  assert.ok(bad.reasons.some((r) => r.includes("use CCTP V2 Domain 26 instead")));
});

test("6. preflightCctpV2Burn blocks burn when destination-chain FiatTokenV2_2.isBlacklisted(mintRecipient) is true", async () => {
  const mockDestRpc = async (_url, init) => {
    const body = JSON.parse(init.body);
    assert.equal(body.params[0].to, "0x3600000000000000000000000000000000000000");
    assert.ok(body.params[0].data.startsWith("0xfe575a87"));
    return {
      ok: true,
      async json() {
        return { result: "0x" + "1".padStart(64, "0") };
      },
    };
  };

  const blocked = await preflightCctpV2Burn({
    sourceDomain: 6, // Base
    destinationDomain: 26, // Circle Arc
    mintRecipient: encodeCctpMintRecipient("0x833589fCD6eDb6E08f4c7C32D4f71b54bdA02913"),
    amount: 100_000_000n,
    maxFee: 50_000n,
    minFinalityThreshold: 1000,
    destinationRpcUrl: "https://rpc.testnet.arc.io",
    fetchImpl: mockDestRpc,
  });
  assert.equal(blocked.verdict, "BLOCK");
  assert.equal(blocked.destinationBlacklisted, true);
  assert.equal(blocked.transferSpeed, "FAST_TRANSFER");
  assert.ok(blocked.reasons.some((r) => r.startsWith("DESTINATION_USDC_BLACKLISTED")));
});

test("7. preflightCctpV2Burn blocks malformed non-zero-padded bytes32 mintRecipient, same-domain loop, and maxFee >= amount", async () => {
  const bad = await preflightCctpV2Burn({
    sourceDomain: 6,
    destinationDomain: 6,
    mintRecipient: "0x111100000000000000000000fdde13d4e1503ab8b559681509f9ab3cf5f1cf6a",
    amount: 10_000n,
    maxFee: 10_000n,
  });
  assert.equal(bad.verdict, "BLOCK");
  assert.ok(bad.reasons.some((r) => r.startsWith("SAME_DOMAIN_CCTP_BURN")));
  assert.ok(bad.reasons.some((r) => r.startsWith("EXCESSIVE_MAX_FEE")));
  assert.ok(bad.reasons.some((r) => r.startsWith("INVALID_MINT_RECIPIENT")));
});

test("8. checkArcUsdcPreflight queries hosted /v1/arc/preflight and validates wallet input", async () => {
  await assert.rejects(() => checkArcUsdcPreflight({ wallet: "bad" }), /Invalid EVM wallet/);
  const mockFetch = async (url) => {
    assert.equal(url.includes("/v1/arc/preflight?wallet=0xFDdE13D4E1503aB8b559681509F9Ab3Cf5F1cF6A"), true);
    return {
      ok: true,
      status: 200,
      async json() {
        return { ok: true, chainId: 5042002, verdict: "ALLOW" };
      },
    };
  };
  const res = await checkArcUsdcPreflight({
    wallet: "0xFDdE13D4E1503aB8b559681509F9Ab3Cf5F1cF6A",
    fetchImpl: mockFetch,
  });
  assert.equal(res.verdict, "ALLOW");
});

test("9. Solidity PreflightAttestationRegistry contract and MIT LICENSE are present", () => {
  const sol = fs.readFileSync(path.join(rootDir, "contracts/PreflightAttestationRegistry.sol"), "utf8");
  const lic = fs.readFileSync(path.join(rootDir, "LICENSE"), "utf8");
  assert.equal(sol.includes("contract PreflightAttestationRegistry"), true);
  assert.equal(lic.includes("MIT License"), true);
});

test("10. Repository source contains zero private-key variables or retired domains", () => {
  const readme = fs.readFileSync(path.join(rootDir, "README.md"), "utf8");
  const src = fs.readFileSync(path.join(rootDir, "src/index.mjs"), "utf8");
  for (const bad of ["PRIVATE_" + "KEY", "workers." + "dev", "verify-" + "tx", "redeem-" + "tx"]) {
    assert.equal(readme.includes(bad), false, `Forbidden string in README: ${bad}`);
    assert.equal(src.includes(bad), false, `Forbidden string in src: ${bad}`);
  }
});
