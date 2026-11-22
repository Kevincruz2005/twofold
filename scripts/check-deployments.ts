/**
 * Validates deployments/testnet.json against the schema the scripts rely on.
 * Usage: pnpm tsx scripts/check-deployments.ts
 */
import { loadTestnet } from "./lib/deployments.js";

const d = loadTestnet();
console.log(
  `deployments/testnet.json ok: USDC base ${d.baseSepolia.usdc}, sepolia ${d.sepolia.usdc}, unichain ${d.unichainSepolia.usdc}`,
);
