/**
 * Prebuild: reads every log stream the app needs, from the deployment blocks to a fixed head, and writes
 * public/log-checkpoint.json so a visitor's browser only scans what happened since the build.
 * It must never fail the build: on any problem it removes the file and exits 0 (the app then scans from the
 * deployment blocks, as before).
 */
import { mkdir, rm, writeFile } from "node:fs/promises";
import { resolve } from "node:path";
import { createPublicClient, http } from "viem";
import { baseSepolia } from "viem/chains";
import { lasna, LOGS } from "../src/lib/chains";
import { serializeCheckpoint, type Checkpoint } from "../src/lib/checkpoint";
import { loadChallengeLogs } from "../src/lib/challenges";
import { loadSnapshot } from "../src/lib/events";

const OUT = resolve("public/log-checkpoint.json");
/** Blocks left out of the file so a reorg near the tip cannot leave a log the chain dropped (Base ~200 ms, Lasna ~1 s). */
const MARGIN = { base: 100n, lasna: 10n };
const TIMEOUT_MS = 180_000;

async function build(): Promise<Checkpoint> {
  const baseClient = createPublicClient({ chain: baseSepolia, transport: http(LOGS.base.url) });
  const lasnaClient = createPublicClient({ chain: lasna, transport: http(LOGS.lasna.url) });
  const [b, l] = await Promise.all([baseClient.getBlockNumber(), lasnaClient.getBlockNumber()]);
  const heads = { base: b - MARGIN.base, lasna: l - MARGIN.lasna };
  const opts = { heads, checkpoint: null };
  const snap = await loadSnapshot(opts);
  const ch = await loadChallengeLogs(opts);
  return {
    heads,
    created: snap.created,
    pledges: snap.pledgeLogs,
    forwarded: snap.forwarded,
    challengeCreated: ch.created,
    challengeEvents: ch.own,
    challengeProgress: ch.progress,
  };
}

async function main() {
  const started = Date.now();
  await rm(OUT, { force: true });
  const timer = setTimeout(() => {
    console.warn("log checkpoint: timed out, skipping (the app scans from the deployment blocks)");
    process.exit(0);
  }, TIMEOUT_MS);
  try {
    const cp = await build();
    const json = JSON.stringify(serializeCheckpoint(cp));
    await mkdir(resolve("public"), { recursive: true });
    await writeFile(OUT, json);
    const n = [cp.created, cp.pledges, cp.forwarded, cp.challengeCreated, cp.challengeEvents, cp.challengeProgress];
    console.log(
      `log checkpoint: ${n.reduce((s, a) => s + a.length, 0)} logs up to Base ${cp.heads.base} / Lasna ${cp.heads.lasna}, ` +
        `${(json.length / 1024).toFixed(0)} kB, ${((Date.now() - started) / 1000).toFixed(1)} s`,
    );
  } catch (e) {
    await rm(OUT, { force: true }).catch(() => undefined);
    console.warn(`log checkpoint: skipped (${e instanceof Error ? e.message.split("\n")[0] : String(e)})`);
  } finally {
    clearTimeout(timer);
  }
}

main().then(
  () => process.exit(0),
  () => process.exit(0),
);
