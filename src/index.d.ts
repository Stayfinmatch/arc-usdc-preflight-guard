export interface ArcPreflightOptions {
  wallet: string;
  apiBaseUrl?: string;
  fetchImpl?: typeof fetch;
}

export interface ArcDualDecimalReconciliation {
  nativeGasView18DecimalsRaw: string;
  erc20View6DecimalsRaw: string;
  expected6DecFrom18Dec: string;
  subMicroDustWei: string;
  subMicroUsdcDustHiddenIn6DecView: boolean;
  viewsConsistent: boolean;
}

export declare const ARC_TESTNET_CONFIG: Readonly<{
  chainId: 5042002;
  caip2: "eip155:5042002";
  rpcUrl: string;
  explorerUrl: string;
  nativeUsdcPrecompile: "0x3600000000000000000000000000000000000000";
  baseMainnetUsdc: "0x833589fCD6eDb6E08f4c7C32D4f71b54bdA02913";
}>;

export declare function reconcileArcDualDecimalUsdc(
  nativeWei18Input: string | bigint | number,
  erc20Units6Input: string | bigint | number
): ArcDualDecimalReconciliation;

export declare function checkArcUsdcPreflight(opts: ArcPreflightOptions): Promise<Record<string, unknown>>;
