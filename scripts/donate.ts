/**
 * Sends a USDC gift to the cause on one origin chain and (optionally) waits for its twin on Base Sepolia.
 *
 *   pnpm tsx scripts/donate.ts --chain unichainSepolia --amount 2 [--from DONOR_PRIVATE_KEY] [--to 0x…] [--wait]
 *   pnpm tsx scripts/donate.ts --chain unichainSepolia --tx 0x… [--wait]     # track a gift that was already sent
 *
 * Prints one JSON line with the gift, the Lasna GiftForwarded tx and the Base Sepolia Matched / MatchSkipped tx.
 */
import { createPublicClient, createWalletClient, http, parseUnits, type Address, type Hex } from "viem";
import { privateKeyToAccount } from "viem/accounts";
import { z } from "zod";
import { isOriginName, origins } from "./lib/chains.js";
import { loadTestnet, address } from "./lib/deployments.js";
import { loadEnv, privateKey } from "./lib/env.js";
import { erc20Abi, originKey, usdc } from "./lib/twofold.js";
import { findTwin } from "./lib/twin.js";

const args = z
  .object({
    chain: z.string().refine(isOriginName, "chain must be sepolia | baseSepolia | unichainSepolia"),
    amount: z
      .string()
      .regex(/^\d+(\.\d{1,6})?$/, "amount in USDC, up to 6 decimals")
      .optional(),
    tx: z
      .string()
      .regex(/^0x[0-9a-fA-F]{64}$/, "tx must be a 32-byte hash")
      .optional(),
    from: z.string().default("DONOR_PRIVATE_KEY"),
    to: address.optional(),
    wait: z.boolean().default(false),
    timeout: z.coerce.number().int().positive().default(180),
  })
  .parse(parseArgs(process.argv.slice(2)));

function parseArgs(argv: string[]): Record<string, string | boolean> {
  const out: Record<string, string | boolean> = {};
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (!a?.startsWith("--")) continue;
    const key = a.slice(2);
    const next = argv[i + 1];
    if (next === undefined || next.startsWith("--")) out[key] = true;
    else {
      out[key] = next;
      i++;
    }
  }
  return out;
}

loadEnv();
const d = loadTestnet();
const o = origins()[args.chain as keyof ReturnType<typeof origins>];
const causes = z.array(z.object({ address })).parse(d["causes"]);
const to: Address =
  args.to ?? (causes[0]?.address as Address | undefined) ?? fail("no cause in deployments; pass --to");
const pub = createPublicClient({ chain: o.chain, transport: http(o.rpc) });
const hash: Hex = args.tx ? (args.tx as Hex) : await send();
const receipt = await pub.waitForTransactionReceipt({ hash });
if (receipt.status !== "success") fail(`gift reverted: ${hash}`);
const log = receipt.logs.find((l) => l.address.toLowerCase() === o.usdc.toLowerCase());
if (!log) fail("no USDC Transfer log in the gift receipt");
const value = BigInt(log.data);
const block = await getBlockWithRetry(receipt.blockNumber);
const gift = {
  chain: o.name,
  chainId: o.chain.id,
  tx: hash,
  block: Number(receipt.blockNumber),
  logIndex: log.logIndex,
  amountUsdc: usdc(value),
  timestamp: Number(block.timestamp),
  explorer: `${o.explorer}/tx/${hash}`,
};
const key = originKey(o.chain.id, hash, log.logIndex);
console.error(`gift ${gift.amountUsdc} USDC on ${o.label}: ${gift.explorer}`);

if (!args.wait) {
  console.log(JSON.stringify({ gift, key }));
} else {
  const twin = await findTwin(d, key, gift.timestamp, args.timeout);
  console.log(JSON.stringify({ gift, key, ...twin }));
}

/** Sends the gift and prints its hash at once, so it is never lost if a later step fails. */
async function send(): Promise<Hex> {
  if (!args.amount) fail("pass --amount, or --tx to track an existing gift");
  const account = privateKeyToAccount(privateKey(args.from));
  const wallet = createWalletClient({ account, chain: o.chain, transport: http(o.rpc) });
  const h = await wallet.writeContract({
    address: o.usdc,
    abi: erc20Abi,
    functionName: "transfer",
    args: [to, parseUnits(args.amount, 6)],
  });
  console.error(`sent ${args.amount} USDC on ${o.label}: ${o.explorer}/tx/${h}`);
  return h;
}

/** Load-balanced RPCs may not serve a block right after its receipt: retry briefly, then use the public RPC. */
async function getBlockWithRetry(blockNumber: bigint): Promise<{ timestamp: bigint }> {
  for (let i = 0; i < 5; i++) {
    try {
      return await pub.getBlock({ blockNumber });
    } catch {
      await new Promise((r) => setTimeout(r, 1500));
    }
  }
  return createPublicClient({ chain: o.chain, transport: http(o.logsRpc) }).getBlock({ blockNumber });
}

function fail(msg: string): never {
  console.error(msg);
  process.exit(1);
}
