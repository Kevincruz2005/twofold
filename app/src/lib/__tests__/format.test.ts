import { describe, expect, it } from "vitest";
import { ratio, ruleSentence, short, txHex, usd, usdc } from "../format";
import type { RulesView } from "../state";

const demo: RulesView = {
  ratioBps: 10_000,
  perGiftCap: 5_000_000n,
  periodCap: 20_000_000n,
  periodLength: 30 * 86_400,
  totalCap: 0n,
  endTime: 0,
  minGift: 1_000_000n,
  circleOnly: false,
  perDonorCap: 0n,
  chainIds: [11155111, 84532, 1301],
};

describe("format", () => {
  it("formats USD and USDC from 6 decimals", () => {
    expect(usd(25_000_000n)).toBe("$25");
    expect(usd(2_500_000n)).toBe("$2.5");
    expect(usd(10_000n)).toBe("$0.01");
    expect(usdc(20_000_000n)).toBe("20 USDC");
  });

  it("states a per-donor cap in the promise (v2)", () => {
    expect(ruleSentence({ ...demo, perDonorCap: 10_000_000n })).toBe(
      "Matches 1:1, up to $5 per gift, $20 a month and $10 per donor a month, from anyone, on Ethereum, Base and Unichain (testnets).",
    );
  });

  it("formats ratios", () => {
    expect(ratio(10_000)).toBe("1:1");
    expect(ratio(15_000)).toBe("1.5:1");
    expect(ratio(30_000)).toBe("3:1");
  });

  it("writes the demo rule sentence exactly as the spec's example", () => {
    expect(ruleSentence({ ...demo, perGiftCap: 25_000_000n, periodCap: 100_000_000n })).toBe(
      "Matches 1:1, up to $25 per gift and $100 a month, from anyone, on Ethereum, Base and Unichain (testnets).",
    );
  });

  it("covers campaigns, circles and single chains", () => {
    expect(
      ruleSentence({ ...demo, totalCap: 500_000_000n, endTime: 1_796_000_000, circleOnly: true, chainIds: [1301] }),
    ).toBe(
      "Matches 1:1, up to $5 per gift, $20 a month and $500 in total, until 2026-11-30, from your circle, on Unichain (testnets).",
    );
    expect(ruleSentence({ ...demo, periodCap: 0n, chainIds: [84532, 1301] })).toBe(
      "Matches 1:1, up to $5 per gift, from anyone, on Base and Unichain (testnets).",
    );
    expect(ruleSentence({ ...demo, periodLength: 7 * 86_400 })).toContain("$20 a week");
  });

  it("shortens hashes and turns uint256 tx hashes back into hex", () => {
    expect(short("0xC838bd8bC9A0b0aBADb286373BcCD98Db414d23F")).toBe("0xC838…d23F");
    expect(txHex(0xabcn)).toBe(`0x${"0".repeat(61)}abc`);
  });
});
