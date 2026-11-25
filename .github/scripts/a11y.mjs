// Serves the production build and fails if any page scores below 100 on Lighthouse's accessibility audit (axe rules).
// Pages that depend on live chain data are left out so CI never flakes on a public RPC.
//   pnpm --filter app build && node .github/scripts/a11y.mjs
import { spawn, spawnSync } from "node:child_process";

const PORT = 3100;
const PAGES = [
  "/",
  "/explore",
  "/tour",
  "/proof",
  "/new",
  "/new/challenge",
  "/g",
  "/dashboard",
  "/docs",
  "/docs/how-it-works",
  "/docs/sponsors",
  "/docs/limits",
];

const server = spawn("pnpm", ["--filter", "app", "start", "-p", String(PORT)], { stdio: "ignore" });
const stop = () => server.kill("SIGTERM");
process.on("exit", stop);

for (let i = 0; ; i++) {
  try {
    if ((await fetch(`http://localhost:${PORT}/`)).ok) break;
  } catch {
    // not up yet
  }
  if (i > 60) {
    console.error("the server did not start");
    process.exit(1);
  }
  await new Promise((r) => setTimeout(r, 1000));
}

let failed = 0;
for (const page of PAGES) {
  const r = spawnSync(
    "npx",
    [
      "-y",
      "lighthouse@12.6.1",
      `http://localhost:${PORT}${page}`,
      "--only-categories=accessibility",
      "--output=json",
      "--output-path=stdout",
      "--quiet",
      "--chrome-flags=--headless=new --no-sandbox",
    ],
    { encoding: "utf8", maxBuffer: 64 * 1024 * 1024 },
  );
  let lhr;
  try {
    lhr = JSON.parse(r.stdout);
  } catch {
    console.error(`${page}: lighthouse did not return a report\n${r.stderr}`);
    failed++;
    continue;
  }
  const score = Math.round((lhr.categories.accessibility.score ?? 0) * 100);
  const bad = Object.entries(lhr.audits)
    .filter(([, a]) => a.score === 0 && a.scoreDisplayMode === "binary")
    .map(([id]) => id);
  console.log(`${score === 100 ? "ok  " : "FAIL"} ${page} ${score}${bad.length ? ` ${bad.join(", ")}` : ""}`);
  if (score < 100) failed++;
}
process.exit(failed ? 1 : 0);
