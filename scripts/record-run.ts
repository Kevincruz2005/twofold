/**
 * Finds the twin of a gift that was already sent and appends the run to deployments/testnet.json runs[].
 *
 *   pnpm tsx scripts/record-run.ts --gift unichainSepolia:0x… [--label match-uni-2] [--task T-19] [--timeout 120]
 *
 * The Lasna tx comes from GiftForwarded (eth_getLogs on the reactive contract; ADR-016), the Base tx from Matched /
 * MatchSkipped with the same origin key. Latency is measured from the gift's block to the twin's block.
 */
import { readFileSync, writeFileSync } from "node:fs";
import { createPublicClient, http, type Hex } from "viem";
import { isOriginName, origins } from "./lib/chains.js";
import { loadTestnet, TESTNET_JSON } from "./lib/deployments.js";
import { loadEnv } from "./lib/env.js";
import { findTwin } from "./lib/twin.js";
import { originKey, usdc } from "./lib/twofold.js";

function arg(name: string): string | undefined {
  const i = process.argv.indexOf(`--${name}`);
  return i > 0 ? process.argv[i + 1] : undefined;
}

loadEnv();
const giftArg = arg("gift") ?? "";
const [chainName, txRaw] = giftArg.split(":");
if (!chainName || !isOriginName(chainName) || !txRaw || !/^0x[0-9a-fA-F]{64}$/.test(txRaw)) {
  console.error("usage: record-run.ts --gift <sepolia|baseSepolia|unichainSepolia>:<txHash> [--label …] [--task …]");
  process.exit(2);
}
const tx = txRaw as Hex;
const o = origins()[chainName];
const d = loadTestnet();
const pub = createPublicClient({ chain: o.chain, transport: http(o.logsRpc) });
const receipt = await pub.getTransactionReceipt({ hash: tx });
const log = receipt.logs.find((l) => l.address.toLowerCase() === o.usdc.toLowerCase());
if (!log) throw new Error("no USDC Transfer in that transaction");
const block = await pub.getBlock({ blockNumber: receipt.blockNumber });
const key = originKey(o.chain.id, tx, log.logIndex);
const twin = await findTwin(d, key, Number(block.timestamp), Number(arg("timeout") ?? "120"));

const run = {
  label: arg("label") ?? `${chainName}-${tx.slice(2, 10)}`,
  task: arg("task") ?? "T-19",
  gift: {
    chain: chainName,
    chainId: o.chain.id,
    tx,
    block: Number(receipt.blockNumber),
    logIndex: log.logIndex,
    amountUsdc: usdc(BigInt(log.data)),
    timestamp: Number(block.timestamp),
  },
  key,
  ...twin,
};

const raw = JSON.parse(readFileSync(TESTNET_JSON, "utf8")) as {
  runs: { gift?: { tx?: string } }[];
  updatedAt?: string;
};
if (raw.runs.some((r) => r.gift?.tx?.toLowerCase() === tx.toLowerCase())) {
  console.error(`already recorded: ${tx}`);
} else {
  raw.runs.push(run);
  raw.updatedAt = new Date().toISOString();
  writeFileSync(TESTNET_JSON, `${JSON.stringify(raw, null, 2)}\n`);
  console.error(`recorded ${run.label} in deployments/testnet.json`);
}
console.log(JSON.stringify(run));
