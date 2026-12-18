export interface ArcPreflightOptions {
  wallet: string;
  apiBaseUrl?: string;
}

export interface ArcPreflightResult {
  ok: boolean;
  network: string;
  chainId: number;
  rpcEndpoint: string;
  explorerUrl: string;
  wallet: string;
  verdict: "ALLOW" | "BLOCK";
  arcDualDecimalUsdcState: {
    nativeUsdcPrecompile: string;
    nativeGasView18DecimalsRaw: string;
    erc20View6DecimalsRaw: string;
    balanceUsdc: number;
    subMicroUsdcDustHiddenIn6DecView: boolean;
    arcPrecompileBlacklisted: boolean;
    l1NativeTransferRevertRisk: boolean;
  };
  circleCrossChainParity: {
    baseMainnetUsdcContract: string;
    baseMainnetBlacklisted: boolean;
    x402UsdcSettlementActive: boolean;
    cdpFacilitatorIntegrated: boolean;
  };
  ofacSanctions: { sanctioned: boolean; matchesCount: number };
  checkedAt: string;
}

export const ARC_TESTNET_CONFIG = {
  chainId: 5042002,
  caip2: "eip155:5042002",
  rpcUrl: "https://rpc.testnet.arc.io",
  explorerUrl: "https://explorer.testnet.arc.io",
  nativeUsdcPrecompile: "0x3600000000000000000000000000000000000000",
} as const;

export async function checkArcUsdcPreflight(opts: ArcPreflightOptions): Promise<ArcPreflightResult> {
  const base = (opts.apiBaseUrl || "https://api.skdatalabs.com").replace(/\/+$/, "");
  const resp = await fetch(`${base}/v1/arc/preflight?wallet=${encodeURIComponent(opts.wallet)}`, {
    headers: { Accept: "application/json" },
  });
  if (!resp.ok) {
    throw new Error(`Arc preflight HTTP ${resp.status}`);
  }
  return (await resp.json()) as ArcPreflightResult;
}
