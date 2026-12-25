import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { ARC_TESTNET_CONFIG, reconcileArcDualDecimalUsdc, checkArcUsdcPreflight } from "../src/index.mjs";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const rootDir = path.resolve(__dirname, "..");

test("Circle Arc Network (5042002) system Native USDC precompile constants are exact", () => {
  assert.equal(ARC_TESTNET_CONFIG.chainId, 5042002);
  assert.equal(ARC_TESTNET_CONFIG.nativeUsdcPrecompile, "0x3600000000000000000000000000000000000000");
  assert.equal(ARC_TESTNET_CONFIG.baseMainnetUsdc, "0x833589fCD6eDb6E08f4c7C32D4f71b54bdA02913");
});

test("reconcileArcDualDecimalUsdc detects sub-micro-USDC gas dust between 18-dec and 6-dec views", () => {
  const exact = reconcileArcDualDecimalUsdc(25_000_000n * 1_000_000_000_000n, 25_000_000n);
  assert.equal(exact.viewsConsistent, true);
  assert.equal(exact.subMicroUsdcDustHiddenIn6DecView, false);

  const dusty = reconcileArcDualDecimalUsdc(25_000_000n * 1_000_000_000_000n + 42000n, 25_000_000n);
  assert.equal(dusty.viewsConsistent, true);
  assert.equal(dusty.subMicroUsdcDustHiddenIn6DecView, true);
  assert.equal(dusty.subMicroDustWei, "42000");
});

test("checkArcUsdcPreflight queries /v1/arc/preflight and validates wallet input", async () => {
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

test("Solidity PreflightAttestationRegistry contract and MIT LICENSE are present", () => {
  const sol = fs.readFileSync(path.join(rootDir, "contracts/PreflightAttestationRegistry.sol"), "utf8");
  const lic = fs.readFileSync(path.join(rootDir, "LICENSE"), "utf8");
  assert.equal(sol.includes("contract PreflightAttestationRegistry"), true);
  assert.equal(lic.includes("MIT License"), true);
});

test("repository source contains zero private-key variables or retired domains", () => {
  const readme = fs.readFileSync(path.join(rootDir, "README.md"), "utf8");
  const src = fs.readFileSync(path.join(rootDir, "src/index.mjs"), "utf8");
  for (const bad of ["PRIVATE_" + "KEY", "workers." + "dev", "verify-" + "tx", "redeem-" + "tx"]) {
    assert.equal(readme.includes(bad), false, `Forbidden string in README: ${bad}`);
    assert.equal(src.includes(bad), false, `Forbidden string in src: ${bad}`);
  }
});
