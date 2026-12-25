export interface ArcPreflightOptions {
  wallet: string;
  apiBaseUrl?: string;
  fetchImpl?: typeof fetch;
}

export interface ArcDirectRpcOptions {
  wallet: string;
  rpcUrl?: string;
  usdcPrecompile?: string;
  timeoutMs?: number;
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

export interface CctpV2BurnPreflightOptions {
  sourceDomain?: number;
  destinationDomain: number;
  mintRecipient: string;
  amount: bigint | string | number;
  maxFee?: bigint | string | number;
  minFinalityThreshold?: number;
  destinationRpcUrl?: string;
  destinationUsdcAddress?: string;
  failClosedOnRpcError?: boolean;
  timeoutMs?: number;
  fetchImpl?: typeof fetch;
}

export interface CctpV2BurnPreflightResult {
  verdict: "ALLOW" | "BLOCK";
  sourceDomain: number;
  destinationDomain: number;
  destinationChain: string;
  mintRecipientBytes32: string | null;
  recipientAddress: string | null;
  amount: string;
  maxFee: string;
  minFinalityThreshold: number;
  transferSpeed: "FAST_TRANSFER" | "STANDARD_FINALITY";
  destinationRpcChecked: boolean;
  destinationBlacklisted: boolean;
  reasons: string[];
  warnings: string[];
  evidenceHash: string;
  checkedAt: string;
}

export declare const ARC_TESTNET_CONFIG: Readonly<{
  chainId: 5042002;
  mainnetChainId: 5042;
  cctpDomain: 26;
  caip2: "eip155:5042002";
  rpcUrl: string;
  explorerUrl: string;
  nativeUsdcPrecompile: "0x3600000000000000000000000000000000000000";
  arcTestnetEurc: "0x89b50855aa3be2f677cd6303cec089b5f319d72a";
  baseMainnetUsdc: "0x833589fCD6eDb6E08f4c7C32D4f71b54bdA02913";
}>;

export declare const CCTP_V2_CONFIG: Readonly<{
  tokenMessengerV2: "0x28b5a0e9C621a5BadaA536219b3a228C8168cf5d";
  messageTransmitterV2: "0x81D40F21F12A8F0E3252Bccb954D722d4c464B64";
  domains: Readonly<Record<number, Readonly<{ domain: number; chain: string; chainId: number; usdc: string }>>>;
}>;

export declare function isValidEvmAddress(addr: string): boolean;

export declare function reconcileArcDualDecimalUsdc(
  nativeWei18Input: string | bigint | number,
  erc20Units6Input: string | bigint | number
): ArcDualDecimalReconciliation;

export declare function guardArcTransferUnits(opts: {
  interfaceType?: "erc20_6" | "native_18";
  rawAmount: bigint | string | number;
  maxUsdcHuman?: number;
}): {
  valid: boolean;
  reason?: string;
  suggestedRaw6?: string;
  suggestedWei18?: string;
  normalizedUsdc6?: string;
  normalizedWei18?: string;
};

export declare function checkArcRpcDirect(opts: ArcDirectRpcOptions): Promise<{
  ok: true;
  mode: "direct_arc_rpc";
  wallet: string;
  rpcUrl: string;
  usdcPrecompile: string;
  blacklisted: boolean;
  verdict: "ALLOW" | "BLOCK";
  reconciliation: ArcDualDecimalReconciliation;
  evidenceHash: string;
  checkedAt: string;
}>;

export declare function encodeCctpMintRecipient(evmAddress: string): string;
export declare function decodeCctpEvmMintRecipient(mintRecipientBytes32: string): {
  valid: boolean;
  evmAddress?: string;
  reason?: string;
};
export declare function preflightCctpV2Burn(params: CctpV2BurnPreflightOptions): Promise<CctpV2BurnPreflightResult>;
export declare function checkArcUsdcPreflight(opts: ArcPreflightOptions): Promise<Record<string, unknown>>;
