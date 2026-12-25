import { createHash } from "node:crypto";

/**
 * Circle Arc Network configurations (Testnet 5042002 & Mainnet 5042).
 * On Arc, native gas is USDC (18 decimals via eth_getBalance), while the system
 * ERC-20 interface at 0x3600000000000000000000000000000000000000 uses 6 decimals.
 * Arc's CCTP V2 domain ID is 26 (distinct from its EVM chain IDs).
 */
export const ARC_TESTNET_CONFIG = Object.freeze({
  chainId: 5042002,
  mainnetChainId: 5042,
  cctpDomain: 26,
  caip2: "eip155:5042002",
  rpcUrl: "https://rpc.testnet.arc.io",
  explorerUrl: "https://testnet.arcscan.app",
  nativeUsdcPrecompile: "0x3600000000000000000000000000000000000000",
  arcTestnetEurc: "0x89b50855aa3be2f677cd6303cec089b5f319d72a",
  baseMainnetUsdc: "0x833589fCD6eDb6E08f4c7C32D4f71b54bdA02913",
});

/**
 * Official Circle CCTP V2 contracts & Domain -> Chain / FiatTokenV2_2 USDC registry.
 */
export const CCTP_V2_CONFIG = Object.freeze({
  tokenMessengerV2: "0x28b5a0e9C621a5BadaA536219b3a228C8168cf5d",
  messageTransmitterV2: "0x81D40F21F12A8F0E3252Bccb954D722d4c464B64",
  domains: Object.freeze({
    0: Object.freeze({
      domain: 0,
      chain: "ethereum",
      chainId: 1,
      usdc: "0xA0b86991c6218b36c1d19D4a2e9Eb0cE3606eB48",
    }),
    1: Object.freeze({
      domain: 1,
      chain: "avalanche",
      chainId: 43114,
      usdc: "0xB97EF9Ef8734C71904D8002F8b6Bc66Dd9c48a6E",
    }),
    2: Object.freeze({
      domain: 2,
      chain: "optimism",
      chainId: 10,
      usdc: "0x0b2C639c533813f4Aa9D7837CAf62653d097Ff85",
    }),
    3: Object.freeze({
      domain: 3,
      chain: "arbitrum",
      chainId: 42161,
      usdc: "0xaf88d065e77c8cC2239327C5EDb3A432268e5831",
    }),
    6: Object.freeze({
      domain: 6,
      chain: "base",
      chainId: 8453,
      usdc: "0x833589fCD6eDb6E08f4c7C32D4f71b54bdA02913",
    }),
    7: Object.freeze({
      domain: 7,
      chain: "polygon",
      chainId: 137,
      usdc: "0x3c499c542cEF5E3811e1192ce70d8cC03d5c3359",
    }),
    26: Object.freeze({
      domain: 26,
      chain: "arc",
      chainId: 5042,
      testnetChainId: 5042002,
      usdc: "0x3600000000000000000000000000000000000000",
    }),
  }),
});

const CHAIN_ID_TO_CCTP_DOMAIN = new Map([
  [1, 0],
  [43114, 1],
  [10, 2],
  [42161, 3],
  [8453, 6],
  [137, 7],
  [5042, 26],
  [5042002, 26],
]);

const SCALE_18_TO_6 = 1_000_000_000_000n; // 10^12 wei per 6-decimal micro-USDC

export function isValidEvmAddress(addr) {
  return typeof addr === "string" && /^0x[0-9a-fA-F]{40}$/.test(addr.trim());
}

/**
 * Reconciles Circle Arc's 18-decimal native gas view (`eth_getBalance`) against
 * its 6-decimal system ERC-20 precompile view (`0x3600...0000` `balanceOf`).
 */
export function reconcileArcDualDecimalUsdc(nativeWei18Input, erc20Units6Input) {
  const wei18 = BigInt(nativeWei18Input || 0);
  const units6 = BigInt(erc20Units6Input || 0);
  const expectedUnits6 = wei18 / SCALE_18_TO_6;
  const subMicroDustWei = wei18 % SCALE_18_TO_6;
  return {
    nativeGasView18DecimalsRaw: wei18.toString(),
    erc20View6DecimalsRaw: units6.toString(),
    expected6DecFrom18Dec: expectedUnits6.toString(),
    subMicroDustWei: subMicroDustWei.toString(),
    subMicroUsdcDustHiddenIn6DecView: subMicroDustWei > 0n,
    viewsConsistent: expectedUnits6 === units6,
  };
}

/**
 * Catches the 10^12x precision mismatch when an agent passes an 18-decimal wei integer
 * into Arc's 6-decimal ERC-20 precompile (`0x3600...0000`) or vice versa.
 *
 * @param {{ interfaceType: "erc20_6" | "native_18", rawAmount: bigint | string | number, maxUsdcHuman?: number }} opts
 */
export function guardArcTransferUnits(opts = {}) {
  const iface = opts.interfaceType || "erc20_6";
  const raw = BigInt(opts.rawAmount ?? 0);
  if (raw < 0n) {
    return { valid: false, reason: "NEGATIVE_AMOUNT: Transfer amount cannot be negative" };
  }
  const maxHuman = BigInt(Math.floor(Number(opts.maxUsdcHuman ?? 1_000_000)));

  if (iface === "erc20_6") {
    const maxRaw6 = maxHuman * 1_000_000n;
    if (raw > maxRaw6 && raw % SCALE_18_TO_6 === 0n) {
      return {
        valid: false,
        reason: `ARC_18_DEC_PASSED_TO_6_DEC_PRECOMPILE: Raw amount ${raw} looks 18-decimal scaled (10^12x over-send risk on 0x3600...0000)`,
        suggestedRaw6: (raw / SCALE_18_TO_6).toString(),
      };
    }
    if (raw > maxRaw6) {
      return {
        valid: false,
        reason: `MAX_USDC_EXCEEDED: ${raw} (6-dec) exceeds maxUsdcHuman cap (${maxHuman} USDC)`,
      };
    }
    return { valid: true, normalizedUsdc6: raw.toString(), normalizedWei18: (raw * SCALE_18_TO_6).toString() };
  }

  if (iface === "native_18") {
    if (raw > 0n && raw < SCALE_18_TO_6) {
      return {
        valid: false,
        reason: `ARC_6_DEC_PASSED_TO_18_DEC_NATIVE: Raw amount ${raw} is < 10^12 wei (< 0.000001 USDC); likely 6-decimal units passed to 18-decimal native value`,
        suggestedWei18: (raw * SCALE_18_TO_6).toString(),
      };
    }
    const maxWei18 = maxHuman * 1_000_000_000_000_000_000n;
    if (raw > maxWei18) {
      return {
        valid: false,
        reason: `MAX_USDC_EXCEEDED: ${raw} wei exceeds maxUsdcHuman cap (${maxHuman} USDC)`,
      };
    }
    return { valid: true, normalizedUsdc6: (raw / SCALE_18_TO_6).toString(), normalizedWei18: raw.toString() };
  }

  return { valid: false, reason: `UNKNOWN_INTERFACE_TYPE: ${iface}` };
}

async function rpcCall(rpcUrl, method, params, fetchFn, timeoutMs = 4000) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const resp = await fetchFn(rpcUrl, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ jsonrpc: "2.0", id: 1, method, params }),
      signal: controller.signal,
    });
    if (!resp.ok) {
      throw new Error(`RPC HTTP ${resp.status}`);
    }
    const body = await resp.json();
    if (body?.error) {
      throw new Error(body.error.message || "JSON-RPC error");
    }
    return body?.result;
  } finally {
    clearTimeout(timer);
  }
}

function computeEvidenceHash(payload) {
  return "0x" + createHash("sha256").update(JSON.stringify(payload)).digest("hex");
}

/**
 * Standalone, zero-backend Circle Arc JSON-RPC preflight check.
 * Queries `eth_getBalance` (18-dec) + `0x3600...0000` `balanceOf` (6-dec) + `isBlacklisted` (`0xfe575a87`)
 * directly against `https://rpc.testnet.arc.io` (or custom Arc RPC) with zero external SaaS dependency.
 */
export async function checkArcRpcDirect(opts = {}) {
  const wallet = String(opts.wallet || "").trim();
  if (!isValidEvmAddress(wallet)) {
    throw new Error(`Invalid EVM wallet address: ${wallet}`);
  }
  const rpcUrl = opts.rpcUrl || ARC_TESTNET_CONFIG.rpcUrl;
  const precompile = opts.usdcPrecompile || ARC_TESTNET_CONFIG.nativeUsdcPrecompile;
  const fetchFn = opts.fetchImpl || globalThis.fetch;
  const timeoutMs = opts.timeoutMs ?? 4000;

  const padded = wallet.toLowerCase().slice(2).padStart(64, "0");

  const [nativeHex, erc20Hex, blacklistHex] = await Promise.all([
    rpcCall(rpcUrl, "eth_getBalance", [wallet, "latest"], fetchFn, timeoutMs),
    rpcCall(
      rpcUrl,
      "eth_call",
      [{ to: precompile, data: `0x70a08231${padded}` }, "latest"],
      fetchFn,
      timeoutMs
    ),
    rpcCall(
      rpcUrl,
      "eth_call",
      [{ to: precompile, data: `0xfe575a87${padded}` }, "latest"],
      fetchFn,
      timeoutMs
    ),
  ]);

  const nativeWei18 = BigInt(nativeHex || "0x0");
  const erc20Units6 = BigInt(erc20Hex || "0x0");
  const blacklisted = BigInt(blacklistHex || "0x0") === 1n;
  const reconciliation = reconcileArcDualDecimalUsdc(nativeWei18, erc20Units6);
  const verdict = blacklisted ? "BLOCK" : "ALLOW";

  const core = {
    wallet,
    rpcUrl,
    usdcPrecompile: precompile,
    blacklisted,
    verdict,
    reconciliation,
  };

  return {
    ok: true,
    mode: "direct_arc_rpc",
    ...core,
    evidenceHash: computeEvidenceHash(core),
    checkedAt: new Date().toISOString(),
  };
}

/**
 * Left-pads a 20-byte EVM address into a 32-byte CCTP V2 `mintRecipient` (`bytes32`).
 */
export function encodeCctpMintRecipient(evmAddress) {
  if (!isValidEvmAddress(evmAddress)) {
    throw new Error(`Invalid EVM address for CCTP mintRecipient: ${evmAddress}`);
  }
  return "0x" + evmAddress.trim().toLowerCase().slice(2).padStart(64, "0");
}

/**
 * Decodes and validates a 32-byte CCTP V2 `mintRecipient` targeting an EVM / Arc domain.
 */
export function decodeCctpEvmMintRecipient(mintRecipientBytes32) {
  const s = String(mintRecipientBytes32 || "").trim().toLowerCase();
  if (!/^0x[0-9a-f]{64}$/.test(s)) {
    return { valid: false, reason: "mintRecipient must be a 32-byte 0x hex string (66 chars)" };
  }
  const upper12Bytes = s.slice(2, 26);
  if (upper12Bytes !== "0".repeat(24)) {
    return {
      valid: false,
      reason: "EVM/Arc CCTP mintRecipient must have 12 leading zero bytes before the 20-byte address",
    };
  }
  const evmAddress = "0x" + s.slice(26);
  if (evmAddress === "0x" + "0".repeat(40)) {
    return { valid: false, reason: "CCTP mintRecipient cannot be the zero address" };
  }
  return { valid: true, evmAddress };
}

/**
 * Pre-burn safety check for Circle CCTP V2 `TokenMessengerV2.depositForBurn(...)`.
 * Prevents burning source-chain USDC when:
 * - `destinationDomain` mistakenly uses an EVM Chain ID (e.g. 5042 / 5042002 / 8453) instead of CCTP Domain (26 / 6)
 * - `sourceDomain === destinationDomain`
 * - `mintRecipient` has corrupted 32-byte padding or zero address
 * - `maxFee >= amount`
 * - `mintRecipient` is blacklisted on the DESTINATION chain's `FiatTokenV2_2` (`isBlacklisted`, `0xfe575a87`),
 *   which would cause `mintAndWithdraw` to revert after source USDC is already burned.
 */
export async function preflightCctpV2Burn(params = {}) {
  const reasons = [];
  const warnings = [];
  const sourceDomain = Number(params.sourceDomain);
  const destinationDomain = Number(params.destinationDomain);
  const amount = BigInt(params.amount ?? 0);
  const maxFee = BigInt(params.maxFee ?? 0);
  const minFinalityThreshold = Number(params.minFinalityThreshold ?? 2000);

  if (CHAIN_ID_TO_CCTP_DOMAIN.has(destinationDomain) && !CCTP_V2_CONFIG.domains[destinationDomain]) {
    const suggested = CHAIN_ID_TO_CCTP_DOMAIN.get(destinationDomain);
    reasons.push(
      `CHAIN_ID_USED_AS_CCTP_DOMAIN: destinationDomain=${destinationDomain} is an EVM Chain ID; use CCTP V2 Domain ${suggested} instead`
    );
  } else if (!CCTP_V2_CONFIG.domains[destinationDomain]) {
    reasons.push(`UNSUPPORTED_CCTP_DESTINATION_DOMAIN: Unknown CCTP V2 domain ${destinationDomain}`);
  }

  if (Number.isInteger(sourceDomain) && sourceDomain === destinationDomain) {
    reasons.push(`SAME_DOMAIN_CCTP_BURN: sourceDomain and destinationDomain cannot both be ${destinationDomain}`);
  }

  if (amount <= 0n) {
    reasons.push("INVALID_BURN_AMOUNT: depositForBurn amount must be > 0");
  }
  if (maxFee < 0n || (amount > 0n && maxFee >= amount)) {
    reasons.push(`EXCESSIVE_MAX_FEE: maxFee (${maxFee}) must be >= 0 and strictly less than amount (${amount})`);
  }

  const mintRecipientHex = isValidEvmAddress(params.mintRecipient)
    ? encodeCctpMintRecipient(params.mintRecipient)
    : String(params.mintRecipient || "");

  const decodedRecipient = decodeCctpEvmMintRecipient(mintRecipientHex);
  if (!decodedRecipient.valid) {
    reasons.push(`INVALID_MINT_RECIPIENT: ${decodedRecipient.reason}`);
  }

  const transferSpeed = minFinalityThreshold <= 1000 ? "FAST_TRANSFER" : "STANDARD_FINALITY";
  if (transferSpeed === "FAST_TRANSFER" && maxFee === 0n) {
    warnings.push("FAST_TRANSFER_ZERO_MAX_FEE: minFinalityThreshold <= 1000 usually requires a non-zero maxFee");
  }

  const destMeta = CCTP_V2_CONFIG.domains[destinationDomain] || null;
  let destinationBlacklisted = false;
  let destinationRpcChecked = false;

  if (decodedRecipient.valid && destMeta && params.destinationRpcUrl) {
    const fetchFn = params.fetchImpl || globalThis.fetch;
    const destUsdc = params.destinationUsdcAddress || destMeta.usdc;
    const padded = decodedRecipient.evmAddress.slice(2).padStart(64, "0");
    try {
      const hex = await rpcCall(
        params.destinationRpcUrl,
        "eth_call",
        [{ to: destUsdc, data: `0xfe575a87${padded}` }, "latest"],
        fetchFn,
        params.timeoutMs ?? 4000
      );
      destinationRpcChecked = true;
      destinationBlacklisted = BigInt(hex || "0x0") === 1n;
      if (destinationBlacklisted) {
        reasons.push(
          `DESTINATION_USDC_BLACKLISTED: Recipient ${decodedRecipient.evmAddress} is blacklisted on ${destMeta.chain} USDC (${destUsdc}); burning on source chain would trap funds`
        );
      }
    } catch (err) {
      if (params.failClosedOnRpcError) {
        reasons.push(`DESTINATION_RPC_ERROR: ${err.message}`);
      } else {
        warnings.push(`DESTINATION_RPC_UNVERIFIED: ${err.message}`);
      }
    }
  }

  const verdict = reasons.length > 0 ? "BLOCK" : "ALLOW";
  const summary = {
    verdict,
    sourceDomain,
    destinationDomain,
    destinationChain: destMeta?.chain || "unknown",
    mintRecipientBytes32: decodedRecipient.valid ? mintRecipientHex : null,
    recipientAddress: decodedRecipient.valid ? decodedRecipient.evmAddress : null,
    amount: amount.toString(),
    maxFee: maxFee.toString(),
    minFinalityThreshold,
    transferSpeed,
    destinationRpcChecked,
    destinationBlacklisted,
    reasons,
    warnings,
  };

  return {
    ...summary,
    evidenceHash: computeEvidenceHash(summary),
    checkedAt: new Date().toISOString(),
  };
}

/**
 * Hosted SK Data Labs multi-registry + OFAC SDN + Arc RPC preflight client.
 */
export async function checkArcUsdcPreflight(opts = {}) {
  const wallet = String(opts.wallet || "").trim();
  if (!isValidEvmAddress(wallet)) {
    throw new Error(`Invalid EVM wallet address: ${wallet}`);
  }
  const fetchFn = opts.fetchImpl || globalThis.fetch;
  const base = String(opts.apiBaseUrl || "https://api.skdatalabs.com").replace(/\/+$/, "");
  const resp = await fetchFn(`${base}/v1/arc/preflight?wallet=${encodeURIComponent(wallet)}`, {
    headers: { Accept: "application/json" },
  });
  if (!resp.ok) {
    throw new Error(`Arc preflight HTTP ${resp.status}`);
  }
  return await resp.json();
}
