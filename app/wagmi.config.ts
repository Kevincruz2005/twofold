import { defineConfig } from "@wagmi/cli";
import { foundry } from "@wagmi/cli/plugins";

/**
 * Generates typed ABIs from the Foundry artifacts: `pnpm --filter app generate` (needs `forge build` first).
 * The output is committed so CI and Vercel builds don't need Foundry.
 */
export default defineConfig({
  out: "src/generated.ts",
  plugins: [
    foundry({
      project: "../contracts",
      forge: { build: false },
      include: [
        "TwofoldFactory.sol/**",
        "TwofoldPledge.sol/**",
        "TwofoldReactive.sol/**",
        "TwofoldChallenge.sol/**",
        "TwofoldChallengeFactory.sol/**",
        "TwofoldChallengeReactive.sol/**",
      ],
    }),
  ],
});
