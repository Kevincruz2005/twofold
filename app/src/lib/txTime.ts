import { createPublicClient, http, type Hex } from "viem";
import { DEST_CHAIN, lasna, originById, RPC } from "./chains";

/** Block time (unix seconds) of a transaction on any chain Twofold touches, or undefined when the RPC has pruned it. */
export async function txTime(chainId: number, hash: Hex): Promise<number | undefined> {
  const chain = chainId === lasna.id ? lasna : chainId === DEST_CHAIN.id ? DEST_CHAIN : originById(chainId)?.chain;
  if (!chain) return undefined;
  const client = createPublicClient({ chain, transport: http(RPC[chainId]) });
  const r = await client.getTransactionReceipt({ hash });
  return Number((await client.getBlock({ blockNumber: r.blockNumber })).timestamp);
}
