import { describe, expect, it } from "vitest";
import { StrKey } from "@stellar/stellar-sdk";
import { loadPools, getPoolPrice } from "../src/lib/pools";

const pool = StrKey.encodeContract(new Uint8Array(32));

describe("pool loading", () => {
  it("reads metadata, reserves and clearance from the contracts", async () => {
    const reader = {
      call: async (id: string, method: string): Promise<unknown> => {
        if (method === "pools") return [pool];
        if (method === "config")
          return {
            token_a: "a",
            token_b: "b",
            hook: "hook",
            lp_token: "lp",
            fee_bps: 30,
          };
        if (method === "reserves") return [12n, 34n];
        if (method === "pool_cleared") return true;
        if (method === "symbol") return id.toUpperCase();
        if (method === "name") return `Asset ${id}`;
        if (method === "decimals") return 7;
        throw new Error("unexpected call");
      },
    };
    const pools = await loadPools(reader, "factory");
    expect(pools[0]).toMatchObject({
      reserveA: 12n,
      reserveB: 34n,
      cleared: true,
    });
    expect(pools[0]?.assets.map((asset) => asset.symbol)).toEqual(["A", "B"]);
  });
});

describe("getPoolPrice", () => {
  it("returns null for empty pool (zero reserves)", () => {
    expect(getPoolPrice(0n, 100n, 7, 7)).toBeNull();
    expect(getPoolPrice(100n, 0n, 7, 7)).toBeNull();
    expect(getPoolPrice(0n, 0n, 7, 7)).toBeNull();
  });

  it("calculates correct price with equal decimals", () => {
    // 100 A = 200 B => 1 A = 2 B, 1 B = 0.5 A
    const price = getPoolPrice(100_000_000n, 200_000_000n, 7, 7);
    expect(price).not.toBeNull();
    expect(price!.priceAB).toBe("2");
    expect(price!.priceBA).toBe("0.5");
  });

  it("calculates correct price with different decimals", () => {
    // A has 7 decimals, B has 9 decimals
    // reserveA = 100 * 10^7 = 1_000_000_000
    // reserveB = 200 * 10^9 = 200_000_000_000
    // priceAB = (reserveB * 10^7) / (reserveA * 10^9) = (200_000_000_000 * 10^7) / (1_000_000_000 * 10^9)
    // = 2000_000_000_000_000 / 1_000_000_000_000_000 = 2
    // priceBA = (reserveA * 10^9) / (reserveB * 10^7) = 0.5
    const price = getPoolPrice(1_000_000_000n, 200_000_000_000n, 7, 9);
    expect(price).not.toBeNull();
    expect(price!.priceAB).toBe("2");
    expect(price!.priceBA).toBe("0.5");
  });

  it("handles non-integer prices", () => {
    // 100 A = 150 B => 1 A = 1.5 B, 1 B = 0.666... A
    const price = getPoolPrice(100_000_000n, 150_000_000n, 7, 7);
    expect(price).not.toBeNull();
    expect(price!.priceAB).toBe("1.5");
    expect(price!.priceBA).toContain("0.666");
  });
});
