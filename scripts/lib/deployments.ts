import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { getAddress, isAddress, isHex } from "viem";
import { z } from "zod";

/** A checksummed 20-byte address. */
export const address = z
  .string()
  .refine((v) => isAddress(v, { strict: false }), "not an address")
  .transform((v) => getAddress(v));

/** A 32-byte transaction hash. */
export const txHash = z
  .string()
  .refine((v) => isHex(v) && v.length === 66, "not a tx hash")
  .transform((v) => v as `0x${string}`);

const deployed = z.object({
  address: address.nullable(),
  deployTx: txHash.nullable(),
  block: z.number().int().nullable(),
});

/** The parts of `deployments/testnet.json` that scripts rely on. Unknown keys are kept. */
export const testnetSchema = z
  .object({
    network: z.literal("testnet"),
    lasna: z.object({ chainId: z.literal(5318007), TwofoldReactive: deployed.passthrough() }).passthrough(),
    baseSepolia: z
      .object({ chainId: z.literal(84532), callbackProxy: address, usdc: address, TwofoldFactory: deployed })
      .passthrough(),
    sepolia: z.object({ chainId: z.literal(11155111), usdc: address }).passthrough(),
    unichainSepolia: z.object({ chainId: z.literal(1301), usdc: address }).passthrough(),
    runs: z.array(z.unknown()),
  })
  .passthrough();

export type TestnetDeployments = z.infer<typeof testnetSchema>;

/** Path of the committed testnet deployments record. */
export const TESTNET_JSON = fileURLToPath(new URL("../../deployments/testnet.json", import.meta.url));

/** Reads and validates `deployments/testnet.json`. Throws with the failing path if the file is malformed. */
export function loadTestnet(path: string = TESTNET_JSON): TestnetDeployments {
  return testnetSchema.parse(JSON.parse(readFileSync(path, "utf8")));
}
