// Zero-dependency Node.js 18+ ESM client & 18/6 dual-decimal Native USDC reconciler for Circle Arc Network
export const ARC_TESTNET_CONFIG = Object.freeze({
  chainId: 5042002,
  caip2: "eip155:5042002",
  rpcUrl: "https://rpc.testnet.arc.io",
  explorerUrl: "https://explorer.testnet.arc.io",
  nativeUsdcPrecompile: "0x3600000000000000000000000000000000000000",
  baseMainnetUsdc: "0x833589fCD6eDb6E08f4c7C32D4f71b54bdA02913",
});

export function reconcileArcDualDecimalUsdc(nativeWei18Input, erc20Units6Input) {
  const wei18 = BigInt(nativeWei18Input || 0);
  const units6 = BigInt(erc20Units6Input || 0);
  const scale = 1000000000000n; // 10^12 wei per 6-decimal micro-USDC
  const expectedUnits6 = wei18 / scale;
  const subMicroDustWei = wei18 % scale;
  return {
    nativeGasView18DecimalsRaw: wei18.toString(),
    erc20View6DecimalsRaw: units6.toString(),
    expected6DecFrom18Dec: expectedUnits6.toString(),
    subMicroDustWei: subMicroDustWei.toString(),
    subMicroUsdcDustHiddenIn6DecView: subMicroDustWei > 0n,
    viewsConsistent: expectedUnits6 === units6,
  };
}

export async function checkArcUsdcPreflight(opts = {}) {
  const wallet = String(opts.wallet || "").trim();
  if (!/^0x[0-9a-fA-F]{40}$/.test(wallet)) {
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
