import {
  createPublicClient,
  decodeEventLog,
  encodeAbiParameters,
  erc20Abi,
  http,
  keccak256,
  type Address,
  type Hex,
} from "viem";
import type { ChallengeState } from "./challenges";
import { originById, RPC } from "./chains";
import { deployments } from "./deployments";
import type { PledgeState, Twin } from "./state";

/** A USDC transfer found in a gift transaction, with its origin key. */
export interface GiftLog {
  logIndex: number;
  from: Address;
  to: Address;
  value: bigint;
  key: Hex;
}

/** keccak256(abi.encode(chainId, txHash, logIndex)): the key every pledge and challenge event uses. */
export function originKeyOf(chainId: number, tx: Hex, logIndex: number): Hex {
  return keccak256(
    encodeAbiParameters(
      [{ type: "uint256" }, { type: "uint256" }, { type: "uint256" }],
      [BigInt(chainId), BigInt(tx), BigInt(logIndex)],
    ),
  );
}

/** The official-USDC transfers in a transaction on an origin chain. */
export async function fetchGiftLogs(chainId: number, tx: Hex): Promise<GiftLog[]> {
  const o = originById(chainId);
  const usdc = deployments.usdc[chainId];
  if (!o || !usdc) throw new Error("not a watched origin chain");
  const client = createPublicClient({ chain: o.chain, transport: http(RPC[chainId]) });
  const r = await client.getTransactionReceipt({ hash: tx });
  return r.logs.flatMap((l) => {
    if (l.address.toLowerCase() !== usdc.toLowerCase()) return [];
    try {
      const ev = decodeEventLog({ abi: erc20Abi, data: l.data, topics: l.topics });
      if (ev.eventName !== "Transfer") return [];
      return [
        {
          logIndex: l.logIndex,
          from: ev.args.from,
          to: ev.args.to,
          value: ev.args.value,
          key: originKeyOf(chainId, tx, l.logIndex),
        },
      ];
    } catch {
      return [];
    }
  });
}

/** Everything Twofold did with one gift: each pledge's twin and each challenge that counted it. Pure. */
export function outcomesFor(key: Hex, pledges: readonly PledgeState[], challenges: readonly ChallengeState[]) {
  const twins: { pledge: PledgeState; twin: Twin }[] = [];
  for (const p of pledges) for (const t of p.twins) if (t.key === key) twins.push({ pledge: p, twin: t });
  const counted = challenges.flatMap((c) =>
    c.gifts.filter((g) => g.key === key).map((g) => ({ challenge: c, gift: g })),
  );
  return { twins, counted };
}

/** Every twin of a donor, across pledges, newest first. Pure. */
export function twinsOfDonor(donor: Address, pledges: readonly PledgeState[]) {
  return pledges
    .flatMap((p) =>
      p.twins.filter((t) => t.donor.toLowerCase() === donor.toLowerCase()).map((t) => ({ pledge: p, twin: t })),
    )
    .sort((a, b) => (a.twin.block < b.twin.block ? 1 : -1));
}
