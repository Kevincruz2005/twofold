import { defineChain, type Chain } from "viem";
import { baseSepolia, sepolia, unichainSepolia } from "viem/chains";

/** Reactive Lasna testnet (chain 5318007). Used for explorer links and reading the reactive contract's events. */
export const lasna = defineChain({
  id: 5318007,
  name: "Reactive Lasna",
  nativeCurrency: { name: "lREACT", symbol: "lREACT", decimals: 18 },
  rpcUrls: { default: { http: ["https://lasna-rpc.rnk.dev/"] } },
  blockExplorers: { default: { name: "Reactscan", url: "https://lasna.reactscan.net" } },
  testnet: true,
});

/** Destination chain: factory, pledges and payouts. */
export const DEST_CHAIN = baseSepolia;

/** Origin chains where gifts are watched, with their display names (testnets). */
export const ORIGINS: readonly { chain: Chain; label: string; short: string; explorer: string }[] = [
  { chain: sepolia, label: "Ethereum Sepolia", short: "Ethereum", explorer: "https://sepolia.etherscan.io" },
  { chain: baseSepolia, label: "Base Sepolia", short: "Base", explorer: "https://sepolia.basescan.org" },
  {
    chain: unichainSepolia,
    label: "Unichain Sepolia",
    short: "Unichain",
    explorer: "https://unichain-sepolia.blockscout.com",
  },
];

export function originById(chainId: number) {
  return ORIGINS.find((o) => o.chain.id === chainId);
}

/** Public endpoints used for eth_getLogs, with their max block range per call (measured 2026-11-22). */
export const LOGS = {
  base: { url: "https://base-sepolia-rpc.publicnode.com", range: 50_000n },
  lasna: { url: "https://lasna-rpc.rnk.dev/", range: 5_000n },
} as const;

/** RPC per chain for reads and the wallet; NEXT_PUBLIC_* overrides are optional. */
export const RPC: Record<number, string> = {
  // not publicnode: its pruned nodes answer old receipts with null at random, which breaks gift lookups
  [sepolia.id]: process.env.NEXT_PUBLIC_SEPOLIA_RPC_URL || "https://sepolia.gateway.tenderly.co",
  [baseSepolia.id]: process.env.NEXT_PUBLIC_BASE_SEPOLIA_RPC_URL || "https://base-sepolia-rpc.publicnode.com",
  [unichainSepolia.id]: process.env.NEXT_PUBLIC_UNICHAIN_SEPOLIA_RPC_URL || "https://sepolia.unichain.org",
  [lasna.id]: "https://lasna-rpc.rnk.dev/",
};
