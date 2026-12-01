import { baseSepolia, sepolia, unichainSepolia } from "viem/chains";
import { defineChain, type Address, type Chain } from "viem";
import { rpcUrl } from "./env.js";

/** Reactive Lasna testnet (TECH_SPEC §2). */
export const lasna = defineChain({
  id: 5318007,
  name: "Reactive Lasna",
  nativeCurrency: { name: "lREACT", symbol: "lREACT", decimals: 18 },
  rpcUrls: { default: { http: ["https://lasna-rpc.rnk.dev/"] } },
  blockExplorers: { default: { name: "Reactscan", url: "https://lasna.reactscan.net" } },
});

export type OriginName = "sepolia" | "baseSepolia" | "unichainSepolia";

export interface OriginChain {
  readonly name: OriginName;
  readonly label: string;
  readonly chain: Chain;
  readonly usdc: Address;
  /** RPC for sending transactions (may be a keyed provider). */
  readonly rpc: string;
  /** RPC for eth_getLogs: public endpoints allow wider block ranges than free keyed tiers. */
  readonly logsRpc: string;
  /** Max block range per eth_getLogs call on `logsRpc`. */
  readonly logsRange: bigint;
  readonly explorer: string;
}

/** The three origin chains. USDC addresses are the verified Circle ones (TECH_SPEC §2). */
export function origins(): Record<OriginName, OriginChain> {
  return {
    sepolia: {
      name: "sepolia",
      label: "Ethereum Sepolia",
      chain: sepolia,
      usdc: "0x1c7D4B196Cb0C7B01d743Fbc6116a902379C7238",
      rpc: rpcUrl("SEPOLIA_RPC_URL", "https://ethereum-sepolia-rpc.publicnode.com"),
      // publicnode started pruning old Sepolia logs ("pruned history unavailable", 2026-12-01)
      logsRpc: "https://sepolia.gateway.tenderly.co",
      logsRange: 1000n,
      explorer: "https://sepolia.etherscan.io",
    },
    baseSepolia: {
      name: "baseSepolia",
      label: "Base Sepolia",
      chain: baseSepolia,
      usdc: "0x036CbD53842c5426634e7929541eC2318f3dCF7e",
      rpc: rpcUrl("BASE_SEPOLIA_RPC_URL", "https://sepolia.base.org"),
      // publicnode serves 50k blocks per eth_getLogs; sepolia.base.org only 200 (measured 2026-11-22)
      logsRpc: "https://base-sepolia-rpc.publicnode.com",
      logsRange: 50_000n,
      explorer: "https://sepolia.basescan.org",
    },
    unichainSepolia: {
      name: "unichainSepolia",
      label: "Unichain Sepolia",
      chain: unichainSepolia,
      usdc: "0x31d0220469e10c4E71834a79b1f276d740d3768F",
      rpc: rpcUrl("UNICHAIN_SEPOLIA_RPC_URL", "https://sepolia.unichain.org"),
      logsRpc: "https://sepolia.unichain.org",
      logsRange: 1000n,
      explorer: "https://unichain-sepolia.blockscout.com",
    },
  };
}

export function isOriginName(v: string): v is OriginName {
  return v === "sepolia" || v === "baseSepolia" || v === "unichainSepolia";
}
