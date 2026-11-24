import { encodeAbiParameters, encodeEventTopics, type Address, type Hex } from "viem";
import { describe, expect, it } from "vitest";
import { twofoldChallengeAbi, twofoldChallengeReactiveAbi } from "@/generated";
import { reduceChallenges } from "../challenges";
import type { ChainLog } from "../state";

const FACTORY: Address = "0x9DB5E92BAD762A5a4d33E10fAcdf0640c21AD51d";
const CRC: Address = "0x79cDba7b821Fcbdf35B7815E9bFe48507D757653";
const CH: Address = "0x5bf0E89F1F555366B8cCCC90e79BFBe3Ec8E5C5B";
const SPONSOR: Address = "0x00000000000000000000000000000000000000bb";
const CAUSE: Address = "0x0dCC5fdC998d1Ad30007D8fA6A8aF4ec24402985";
let n = 0;

function log(
  abi: typeof twofoldChallengeAbi | typeof twofoldChallengeReactiveAbi,
  name: string,
  args: Record<string, unknown>,
  address: Address,
  block: bigint,
): ChainLog {
  const ev = abi.find((x) => x.type === "event" && x.name === name);
  if (!ev || ev.type !== "event") throw new Error(name);
  const indexed = Object.fromEntries(ev.inputs.filter((i) => i.indexed).map((i) => [i.name, args[i.name!]]));
  const plain = ev.inputs.filter((i) => !i.indexed);
  n++;
  return {
    address,
    blockNumber: block,
    logIndex: n,
    transactionHash: `0x${n.toString(16).padStart(64, "0")}` as Hex,
    topics: encodeEventTopics({ abi, eventName: name, args: indexed } as never) as [Hex, ...Hex[]],
    data: encodeAbiParameters(plain as never, plain.map((i) => args[i.name!]) as never),
  };
}

const config = {
  payoutCause: CAUSE,
  goal: 3_000_000n,
  grant: 3_000_000n,
  deadline: 2_000_000_000n,
  minGift: 1_000_000n,
  watch: [{ chainId: 1301n, token: "0x31d0220469e10c4E71834a79b1f276d740d3768F" as Address, cause: CAUSE }],
  metadataURI: '{"name":"Harbor Seed Collective (testnet)"}',
};
const created = log(twofoldChallengeAbi, "ChallengeCreated", { challenge: CH, sponsor: SPONSOR, config }, FACTORY, 1n);
const progress = (i: number, raised: bigint) =>
  log(
    twofoldChallengeReactiveAbi,
    "ChallengeProgress",
    { challenge: CH, originKey: `0x${String(i).repeat(64)}`, amount: 1_000_000n, raised, giftCount: BigInt(i) },
    CRC,
    BigInt(10 + i),
  );

describe("challenges", () => {
  it("sums progress from Lasna and marks the unlock from Base", () => {
    const unlocked = log(
      twofoldChallengeAbi,
      "ChallengeUnlocked",
      { raised: 3_000_000n, giftCount: 3n, grant: 3_000_000n, lastGiftKey: `0x${"3".repeat(64)}` },
      CH,
      20n,
    );
    const c = reduceChallenges(
      [created],
      [unlocked],
      [progress(1, 1_000_000n), progress(2, 2_000_000n), progress(3, 3_000_000n)],
    ).get(CH)!;
    expect(c.name).toBe("Harbor Seed Collective (testnet)");
    expect(c.raised).toBe(3_000_000n);
    expect(c.giftCount).toBe(3);
    expect(c.gifts[0]?.count).toBe(3);
    expect(c.status).toBe("Unlocked");
    expect(c.unlockTx).toBe(unlocked.transactionHash);
  });

  it("records an owed grant and an expiry", () => {
    const owed = log(twofoldChallengeAbi, "ChallengeOwed", { raised: 3_000_000n, owedUntil: 1_900_000_000n }, CH, 20n);
    expect(reduceChallenges([created], [owed], []).get(CH)?.owedUntil).toBe(1_900_000_000);
    const expired = log(twofoldChallengeAbi, "ChallengeExpired", { refundedWei: 1n }, CH, 30n);
    expect(reduceChallenges([created], [expired], []).get(CH)?.status).toBe("Expired");
  });
});
