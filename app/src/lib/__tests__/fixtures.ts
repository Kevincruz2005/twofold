import { encodeAbiParameters, encodeEventTopics, type Address, type Hex } from "viem";
import { twofoldPledgeAbi, twofoldReactiveAbi } from "@/generated";
import type { ChainLog } from "../state";

export const FACTORY: Address = "0xBEcF869e46B068F0c87BbA427E0f6094Bcf140a8";
export const PLEDGE: Address = "0xC838bd8bC9A0b0aBADb286373BcCD98Db414d23F";
export const MATCHER: Address = "0x00000000000000000000000000000000000000aa";
export const CAUSE: Address = "0xF2F02b510cB20E0F8B75A055669499C8D7e68A91";
export const DONOR: Address = "0x00000000000000000000000000000000000000d0";
export const USDC_UNI: Address = "0x31d0220469e10c4E71834a79b1f276d740d3768F";
export const RC: Address = "0xDccB846029eA0f7550f899275550a7637067FBbb";

export const CONFIG = {
  payoutCause: CAUSE,
  ratioBps: 10_000,
  perGiftCap: 5_000_000n,
  periodCap: 20_000_000n,
  periodLength: 2_592_000,
  totalCap: 0n,
  endTime: 0n,
  minGift: 1_000_000n,
  circleOnly: false,
  perDonorCap: 0n,
  watch: [
    { chainId: 11155111n, token: "0x1c7D4B196Cb0C7B01d743Fbc6116a902379C7238" as Address, cause: CAUSE },
    { chainId: 84532n, token: "0x036CbD53842c5426634e7929541eC2318f3dCF7e" as Address, cause: CAUSE },
    { chainId: 1301n, token: USDC_UNI, cause: CAUSE },
  ],
  metadataURI: '{"name":"Open Lantern Fund (testnet)","fictional":true}',
} as const;

let n = 0;
function meta(block: bigint, address: Address) {
  n += 1;
  return {
    address,
    blockNumber: block,
    logIndex: n,
    transactionHash: `0x${n.toString(16).padStart(64, "0")}` as Hex,
  };
}

function inputsOf(abi: readonly { type: string; name?: string; inputs?: readonly unknown[] }[], name: string) {
  const ev = abi.find((x) => x.type === "event" && x.name === name);
  if (!ev || !ev.inputs) throw new Error(name);
  return ev.inputs as readonly { name: string; type: string; indexed?: boolean; components?: readonly unknown[] }[];
}

/** Encodes one event exactly as the contract would emit it. */
function log(
  abi: typeof twofoldPledgeAbi | typeof twofoldReactiveAbi,
  name: string,
  args: Record<string, unknown>,
  block: bigint,
  address: Address,
): ChainLog {
  const inputs = inputsOf(abi, name);
  const indexed = Object.fromEntries(inputs.filter((i) => i.indexed).map((i) => [i.name, args[i.name]]));
  const plain = inputs.filter((i) => !i.indexed);
  // viem's encoders are typed per event; these fixtures are generic, so they go through `never`.
  const topics = encodeEventTopics({ abi, eventName: name, args: indexed } as never) as [Hex, ...Hex[]];
  const data = encodeAbiParameters(plain as never, plain.map((i) => args[i.name]) as never);
  return { ...meta(block, address), topics, data };
}

export const created = (block = 100n) =>
  log(twofoldPledgeAbi, "PledgeCreated", { pledge: PLEDGE, matcher: MATCHER, config: CONFIG }, block, FACTORY);

export const matched = (key: Hex, gift: bigint, m: bigint, totals: [bigint, bigint, bigint], block: bigint) =>
  log(
    twofoldPledgeAbi,
    "Matched",
    {
      key,
      originChainId: 1301n,
      donor: DONOR,
      token: USDC_UNI,
      originTxHash: 0xabcn,
      originLogIndex: 0n,
      giftAmount: gift,
      matchAmount: m,
      periodStart: totals[0],
      periodSpent: totals[1],
      totalSpent: totals[2],
    },
    block,
    PLEDGE,
  );

export const skipped = (key: Hex, reason: number, block: bigint) =>
  log(
    twofoldPledgeAbi,
    "MatchSkipped",
    {
      key,
      originChainId: 1301n,
      donor: DONOR,
      originTxHash: 0xabdn,
      originLogIndex: 0n,
      giftAmount: 2_000_000n,
      reason,
    },
    block,
    PLEDGE,
  );

export const owed = (key: Hex, owedUntil: bigint, block: bigint) =>
  log(
    twofoldPledgeAbi,
    "MatchOwed",
    {
      key,
      originChainId: 1301n,
      donor: DONOR,
      token: USDC_UNI,
      cause: CAUSE,
      originTxHash: 0xabcn,
      originLogIndex: 0n,
      giftAmount: 2_000_000n,
      owedUntil,
    },
    block,
    PLEDGE,
  );

export const simple = (name: string, args: Record<string, unknown>, block: bigint) =>
  log(twofoldPledgeAbi, name, args, block, PLEDGE);

export const forwardedLog = (key: Hex, block: bigint) =>
  log(
    twofoldReactiveAbi,
    "GiftForwarded",
    {
      pledge: PLEDGE,
      originKey: key,
      originChainId: 1301n,
      originTxHash: 0xabcn,
      originLogIndex: 0n,
      reserved: 2_000_000n,
    },
    block,
    RC,
  );

export const KEY_A: Hex = `0x${"a".repeat(64)}`;
export const KEY_B: Hex = `0x${"b".repeat(64)}`;
export const KEY_C: Hex = `0x${"c".repeat(64)}`;
