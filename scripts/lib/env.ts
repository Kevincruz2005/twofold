import { existsSync, readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import type { Hex } from "viem";

/** Repo-root `.env` (gitignored). */
export const ENV_FILE = fileURLToPath(new URL("../../.env", import.meta.url));

/** Parses KEY=VALUE lines from `.env` into process.env without overriding values already set. Never logs values. */
export function loadEnv(path: string = ENV_FILE): void {
  if (!existsSync(path)) return;
  for (const line of readFileSync(path, "utf8").split("\n")) {
    const m = /^\s*([A-Z0-9_]+)\s*=\s*(.*)\s*$/.exec(line);
    if (!m || m[1] === undefined || m[2] === undefined) continue;
    if (process.env[m[1]] === undefined) process.env[m[1]] = m[2];
  }
}

/** A private key from the environment, normalised to `0x…`. */
export function privateKey(name: string): Hex {
  const raw = process.env[name];
  if (!raw) throw new Error(`${name} is not set in .env`);
  const k = raw.startsWith("0x") ? raw : `0x${raw}`;
  if (!/^0x[0-9a-fA-F]{64}$/.test(k)) throw new Error(`${name} is not a 32-byte hex private key`);
  return k as Hex;
}

/** An RPC URL from the environment if it looks like one, else the fallback. */
export function rpcUrl(name: string, fallback: string): string {
  const v = process.env[name];
  return v && /^https?:\/\//.test(v) ? v : fallback;
}
