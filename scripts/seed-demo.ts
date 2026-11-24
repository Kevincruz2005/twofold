/**
 * Prepares the testnets for the demo (DEMO_SCRIPT.md pre-flight). Prints the plan unless --run is given.
 *
 *   pnpm tsx scripts/seed-demo.ts                      # dry run: show balances and what would happen
 *   pnpm tsx scripts/seed-demo.ts --run --fund         # recycle USDC from the demo cause wallets, top up gas, fuel the RC
 *   pnpm tsx scripts/seed-demo.ts --run --circle       # create the circle pledge (fictional Lighthouse Reading Club)
 *   pnpm tsx scripts/seed-demo.ts --run --close-old 0xPledge,0xPledge   # close old demo pledges and free their slots
 *
 * All causes are fictional and every wallet is a testnet wallet from .env. Keys are never printed.
 */
import { readFileSync, writeFileSync } from "node:fs";
import {
  createPublicClient,
  createWalletClient,
  encodeFunctionData,
  formatEther,
  formatUnits,
  getAddress,
  http,
  parseAbi,
  parseEther,
  parseEventLogs,
  parseUnits,
  type Address,
  type Chain,
  type Hex,
} from "viem";
import { privateKeyToAccount, type PrivateKeyAccount } from "viem/accounts";
import { lasna, origins, type OriginChain } from "./lib/chains.js";
import { loadTestnet, TESTNET_JSON } from "./lib/deployments.js";
import { loadEnv, privateKey } from "./lib/env.js";

const abi = parseAbi([
  "function transfer(address to, uint256 value) returns (bool)",
  "function approve(address spender, uint256 value) returns (bool)",
  "function balanceOf(address) view returns (uint256)",
  "function reserves(address) view returns (uint256)",
  "function depositTo(address) payable",
  "function request(address) payable",
  "struct WatchTarget { uint256 chainId; address token; address cause; }",
  "struct PledgeConfig { address payoutCause; uint16 ratioBps; uint256 perGiftCap; uint256 periodCap; uint32 periodLength; uint256 totalCap; uint64 endTime; uint256 minGift; bool circleOnly; uint256 perDonorCap; WatchTarget[] watch; string metadataURI; }",
  "function createPledge(PledgeConfig cfg) payable returns (address)",
  "event PledgeCreated(address indexed pledge, address indexed matcher, PledgeConfig config)",
  "function setCircle(address[] add, address[] remove)",
  "function close()",
  "function release(address pledge)",
  "function status() view returns (uint8)",
  "function matcher() view returns (address)",
]);

const SYSTEM: Address = "0x8888888888888888888888888888888888888888";
const LASNA_FAUCET_SEPOLIA: Address = "0x9b9BB25f1A81078C544C829c5EB7822d747Cf434";
const MIN_RC_RESERVES = parseEther("3");

const argv = process.argv.slice(2);
const run = argv.includes("--run");
const flag = (f: string) => argv.includes(f);
const value = (f: string) => {
  const i = argv.indexOf(f);
  return i >= 0 ? argv[i + 1] : undefined;
};

loadEnv();
const d = loadTestnet();
const o = origins();
const chains: OriginChain[] = [o.sepolia, o.baseSepolia, o.unichainSepolia];
const acct = (env: string): PrivateKeyAccount => privateKeyToAccount(privateKey(env));
const matcher = acct("MATCHER_PRIVATE_KEY");
const donor = acct("DONOR_PRIVATE_KEY");
const deployer = acct("DEPLOYER_PRIVATE_KEY");
const cause = acct("CAUSE_PRIVATE_KEY");
const cause2 = process.env["CAUSE2_PRIVATE_KEY"] ? acct("CAUSE2_PRIVATE_KEY") : undefined;
const factory = d.baseSepolia.TwofoldFactory.address;
const rc = d.lasna.TwofoldReactive.address;
if (!factory || !rc) throw new Error("deployments: factory or reactive missing");

const pub = (c: { chain: Chain; rpc: string }) => createPublicClient({ chain: c.chain, transport: http(c.rpc) });
const lasnaClient = createPublicClient({ chain: lasna, transport: http() });

async function send(
  label: string,
  c: OriginChain | "lasna",
  from: PrivateKeyAccount,
  tx: { to: Address; data?: Hex; value?: bigint },
) {
  if (!run) {
    console.log(`  plan: ${label}`);
    return undefined;
  }
  const chain = c === "lasna" ? lasna : c.chain;
  const transport = http(c === "lasna" ? undefined : c.rpc);
  const w = createWalletClient({ account: from, chain, transport });
  const p = createPublicClient({ chain, transport });
  // Lasna rejects a zero priority fee (viem's default there), so send it a legacy gas price.
  const fees = c === "lasna" ? { type: "legacy" as const, gasPrice: await p.getGasPrice() } : {};
  const hash = await w.sendTransaction({ to: tx.to, data: tx.data, value: tx.value ?? 0n, chain, ...fees });
  const r = await p.waitForTransactionReceipt({ hash });
  console.log(`  ${r.status === "success" ? "done" : "FAILED"}: ${label} · ${hash}`);
  if (r.status !== "success") throw new Error(`${label} reverted`);
  return r;
}

async function usdcOf(c: OriginChain, a: Address) {
  return pub(c).readContract({ address: c.usdc, abi, functionName: "balanceOf", args: [a] });
}

const call = (functionName: "transfer" | "approve", args: [Address, bigint]) =>
  encodeFunctionData({ abi, functionName, args });

// ---- status ---------------------------------------------------------------------------------------------------
console.log(run ? "Running." : "Dry run (add --run to send transactions).");
const reserves = await lasnaClient.readContract({ address: SYSTEM, abi, functionName: "reserves", args: [rc] });
console.log(`RC reserves ${formatEther(reserves)} lREACT (target ≥ ${formatEther(MIN_RC_RESERVES)})`);
for (const c of chains) {
  const row = await Promise.all(
    [matcher, donor, cause, ...(cause2 ? [cause2] : [])].map(async (a) => formatUnits(await usdcOf(c, a.address), 6)),
  );
  console.log(
    `${c.label.padEnd(17)} USDC  matcher ${row[0]}  donor ${row[1]}  cause ${row[2]}${cause2 ? `  cause2 ${row[3]}` : ""}`,
  );
}

// ---- --fund ------------------------------------------------------------------------------------------------------
if (flag("--fund")) {
  console.log("\nFunding:");
  // 1. fuel the reactive contract: donor buys lREACT for the deployer, the deployer deposits it to the RC
  if (reserves < MIN_RC_RESERVES) {
    const need = MIN_RC_RESERVES - reserves + parseEther("1");
    const eth = need / 100n + 1n; // 1 ETH -> 100 lREACT
    const have = await lasnaClient.getBalance({ address: deployer.address });
    if (have < need + parseEther("0.05"))
      await send(
        `donor buys ${formatEther(need)} lREACT for the deployer (Lasna faucet, ${formatEther(eth)} Sepolia ETH)`,
        o.sepolia,
        donor,
        {
          to: LASNA_FAUCET_SEPOLIA,
          data: encodeFunctionData({ abi, functionName: "request", args: [deployer.address] }),
          value: eth,
        },
      );
    else console.log(`  deployer already holds ${formatEther(have)} lREACT`);
    if (run) {
      process.stdout.write("  waiting for lREACT on Lasna");
      for (let i = 0; i < 90 && (await lasnaClient.getBalance({ address: deployer.address })) < need; i++) {
        await new Promise((r) => setTimeout(r, 3000));
        process.stdout.write(".");
      }
      console.log("");
    }
    await send(`deployer deposits ${formatEther(need)} lREACT to the RC`, "lasna", deployer, {
      to: SYSTEM,
      data: encodeFunctionData({ abi, functionName: "depositTo", args: [rc] }),
      value: need,
    });
  }
  // 2. gas for the cause wallets so they can return USDC, then recycle it
  for (const w of [cause, ...(cause2 ? [cause2] : [])]) {
    for (const c of chains) {
      const bal = await usdcOf(c, w.address);
      if (bal === 0n) continue;
      const gas = await pub(c).getBalance({ address: w.address });
      const gasSource = c.name === "unichainSepolia" ? matcher : donor;
      if (gas < parseEther("0.0003")) {
        await send(`gas for the cause wallet ${w.address.slice(0, 8)} on ${c.label}`, c, gasSource, {
          to: w.address,
          value: parseEther("0.0005"),
        });
        // load-balanced RPCs can lag a block behind the receipt: wait until the new balance is visible
        for (let i = 0; run && i < 20 && (await pub(c).getBalance({ address: w.address })) === 0n; i++) {
          await new Promise((r) => setTimeout(r, 1500));
        }
      }
      const to = c.name === "baseSepolia" ? matcher.address : donor.address;
      await send(
        `cause ${w.address.slice(0, 8)} returns ${formatUnits(bal, 6)} USDC on ${c.label} to the ${c.name === "baseSepolia" ? "matcher" : "donor"}`,
        c,
        w,
        {
          to: c.usdc,
          data: call("transfer", [to, bal]),
        },
      );
    }
  }
  // 3. the matcher needs Base ETH for pledges and gas tanks
  const mEth = await pub(o.baseSepolia).getBalance({ address: matcher.address });
  if (mEth < parseEther("0.015"))
    await send("donor sends the matcher 0.02 Base Sepolia ETH", o.baseSepolia, donor, {
      to: matcher.address,
      value: parseEther("0.02"),
    });
}

// ---- --circle ------------------------------------------------------------------------------------------------------
if (flag("--circle")) {
  console.log("\nCircle pledge (Lighthouse Reading Club (testnet)):");
  let key = process.env["CAUSE3_PRIVATE_KEY"];
  if (!key && run) {
    // a fresh wallet for the fictional cause, kept in .env only
    const { generatePrivateKey } = await import("viem/accounts");
    key = generatePrivateKey();
    const envPath = new URL("../.env", import.meta.url);
    writeFileSync(
      envPath,
      `${readFileSync(envPath, "utf8").trimEnd()}\n# third demo cause "Lighthouse Reading Club (testnet)" (fictional; testnet only)\nCAUSE3_PRIVATE_KEY=${key}\n`,
      { mode: 0o600 },
    );
  }
  const causeAddr: Address = key
    ? privateKeyToAccount((key.startsWith("0x") ? key : `0x${key}`) as Hex).address
    : "0x0000000000000000000000000000000000000000";
  const cfg = {
    payoutCause: causeAddr,
    ratioBps: 10_000,
    perGiftCap: parseUnits("5", 6),
    periodCap: parseUnits("20", 6),
    periodLength: 30 * 86_400,
    totalCap: 0n,
    endTime: 0n,
    minGift: parseUnits("1", 6),
    circleOnly: true,
    perDonorCap: 0n,
    watch: chains.map((c) => ({ chainId: BigInt(c.chain.id), token: c.usdc, cause: causeAddr })),
    metadataURI: '{"name":"Lighthouse Reading Club (testnet)"}',
  };
  const r = await send(
    `matcher creates the circle pledge for ${causeAddr} (gas tank 0.005 ETH)`,
    o.baseSepolia,
    matcher,
    {
      to: factory,
      data: encodeFunctionData({ abi, functionName: "createPledge", args: [cfg] }),
      value: parseEther("0.005"),
    },
  );
  const ev = r ? parseEventLogs({ abi, logs: r.logs, eventName: "PledgeCreated" })[0] : undefined;
  const pledge = ev?.args.pledge;
  if (pledge) {
    await send("matcher approves 20 USDC to it", o.baseSepolia, matcher, {
      to: o.baseSepolia.usdc,
      data: call("approve", [pledge, parseUnits("20", 6)]),
    });
    await send(`matcher puts the donor ${donor.address.slice(0, 8)} in the circle`, o.baseSepolia, matcher, {
      to: pledge,
      data: encodeFunctionData({ abi, functionName: "setCircle", args: [[donor.address], []] }),
    });
    const raw = JSON.parse(readFileSync(TESTNET_JSON, "utf8")) as {
      causes: unknown[];
      pledges: unknown[];
      updatedAt?: string;
    };
    raw.causes.push({
      name: "Lighthouse Reading Club (testnet)",
      fictional: true,
      address: causeAddr,
      chains: chains.map((c) => c.chain.id),
    });
    raw.pledges.push({
      label: "demo-circle",
      address: pledge,
      chain: "baseSepolia",
      createTx: r?.transactionHash,
      gasTankWei: "5000000000000000",
      approvedUsdc: "20",
      rules: {
        ratioBps: 10_000,
        perGiftCap: "5",
        periodCap: "20",
        periodDays: 30,
        totalCap: "0",
        minGift: "1",
        circleOnly: true,
        perDonorCap: 0n,
      },
    });
    raw.updatedAt = new Date().toISOString();
    writeFileSync(TESTNET_JSON, `${JSON.stringify(raw, null, 2)}\n`);
    console.log(`  recorded demo-circle ${pledge} in deployments/testnet.json`);
  }
}

// ---- --close-old ------------------------------------------------------------------------------------------------------
const old = value("--close-old");
if (old) {
  console.log("\nClosing old demo pledges:");
  const signers = [matcher, ...(process.env["DONOR2_PRIVATE_KEY"] ? [acct("DONOR2_PRIVATE_KEY")] : [])];
  for (const p of old.split(",").map((x) => getAddress(x.trim()))) {
    const [status, owner] = await Promise.all([
      pub(o.baseSepolia).readContract({ address: p, abi, functionName: "status" }),
      pub(o.baseSepolia).readContract({ address: p, abi, functionName: "matcher" }),
    ]);
    const signer = signers.find((s) => getAddress(s.address) === getAddress(owner));
    if (!signer) {
      console.log(`  skip ${p}: its matcher ${owner} is not a wallet in .env`);
      continue;
    }
    if (status !== 3)
      await send(`its matcher closes ${p} (gas tank refunded)`, o.baseSepolia, signer, {
        to: p,
        data: encodeFunctionData({ abi, functionName: "close" }),
      });
    await send(`free ${p}'s cause slots`, o.baseSepolia, signer, {
      to: factory,
      data: encodeFunctionData({ abi, functionName: "release", args: [p] }),
    });
  }
}
