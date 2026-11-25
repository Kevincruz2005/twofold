import { describe, expect, it } from "vitest";
import { deploymentKey, parseCheckpoint, serializeCheckpoint, type Checkpoint } from "../checkpoint";
import { deployments } from "../deployments";
import { reduce } from "../state";
import { created, forwardedLog, KEY_A, matched, PLEDGE } from "./fixtures";

const cp = (): Checkpoint => ({
  heads: { base: 123_456_789n, lasna: 9_300_000n },
  created: [created(100n)],
  pledges: [matched(KEY_A, 10_000_000n, 10_000_000n, [10_000_000n, 10_000_000n, 10_000_000n], 105n)],
  forwarded: [forwardedLog(KEY_A, 104n)],
  challengeCreated: [],
  challengeEvents: [],
  challengeProgress: [],
});

describe("log checkpoint", () => {
  it("round-trips through JSON with identical logs and identical reduced state", () => {
    const c = cp();
    const back = parseCheckpoint(JSON.parse(JSON.stringify(serializeCheckpoint(c))));
    expect(back).toEqual(c);
    expect(reduce(back!.created, back!.pledges, back!.forwarded)).toEqual(reduce(c.created, c.pledges, c.forwarded));
    expect(back!.pledges[0]!.address).toBe(PLEDGE);
  });

  it("stores bigints as strings and only the fields the reducers read", () => {
    const f = serializeCheckpoint(cp());
    expect(f.heads).toEqual({ base: "123456789", lasna: "9300000" });
    expect(Object.keys(f.streams.created[0]!).sort()).toEqual(
      ["address", "blockNumber", "data", "logIndex", "topics", "transactionHash"].sort(),
    );
  });

  it("ignores a checkpoint from another deployment", () => {
    const file = JSON.parse(JSON.stringify(serializeCheckpoint(cp())));
    expect(parseCheckpoint(file)).toBeDefined();
    const other = { ...deployments, factoryBlock: deployments.factoryBlock + 1n };
    expect(deploymentKey(other)).not.toBe(deploymentKey());
    expect(parseCheckpoint(file, deploymentKey(other))).toBeUndefined();
    expect(parseCheckpoint({ ...file, key: "0xold" })).toBeUndefined();
  });

  it("ignores another version, missing streams and malformed logs", () => {
    const file = JSON.parse(JSON.stringify(serializeCheckpoint(cp())));
    expect(parseCheckpoint({ ...file, version: 99 })).toBeUndefined();
    expect(parseCheckpoint({ ...file, streams: { ...file.streams, pledges: undefined } })).toBeUndefined();
    expect(
      parseCheckpoint({ ...file, streams: { ...file.streams, created: [{ ...file.streams.created[0], data: 5 }] } }),
    ).toBeUndefined();
    expect(parseCheckpoint({ ...file, heads: { base: "x", lasna: "1" } })).toBeUndefined();
    for (const junk of [null, undefined, 3, "x", [], {}]) expect(parseCheckpoint(junk)).toBeUndefined();
  });

  it("refuses to checkpoint a pending log", () => {
    const c = cp();
    c.created = [{ ...c.created[0]!, blockNumber: null }];
    expect(() => serializeCheckpoint(c)).toThrow();
  });
});
