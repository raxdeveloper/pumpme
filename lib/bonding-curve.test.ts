import { describe, it, expect } from "vitest";
import {
  K,
  GRADUATION_SOL,
  getPrice,
  getMarketCap,
  getTokensOut,
  getSolOut,
  getGraduationProgress,
  getSupplyFromReserves,
  getPriceImpactBps,
} from "./bonding-curve";

describe("bonding-curve", () => {
  it("price scales linearly with supply", () => {
    expect(getPrice(0)).toBe(0);
    expect(getPrice(1_000_000)).toBeCloseTo(1e-3, 9);
    expect(getPrice(10_000_000)).toBeCloseTo(1e-2, 9);
  });

  it("marketCap is quadratic in supply", () => {
    // mcap(s) = (K/2)*s^2
    const s = 1_000_000;
    expect(getMarketCap(s)).toBeCloseTo((K / 2) * s * s, 12);
  });

  it("tokensOut returns 0 for non-positive input", () => {
    expect(getTokensOut(100, 0)).toBe(0);
    expect(getTokensOut(100, -1)).toBe(0);
  });

  it("first buy from empty curve produces a positive amount", () => {
    const out = getTokensOut(0, 1);
    expect(out).toBeGreaterThan(0);
  });

  it("buy then sell should be roughly conservative (modulo discrete math)", () => {
    const solIn = 0.5;
    const tokens = getTokensOut(0, solIn);
    const supply = getSupplyFromReserves(solIn);
    expect(supply).toBeCloseTo(tokens, 5);

    const solBack = getSolOut(supply, tokens);
    expect(solBack).toBeCloseTo(solIn, 9);
  });

  it("graduation progress hits 100% at 69 SOL mcap", () => {
    const s = Math.sqrt((2 * GRADUATION_SOL) / K);
    expect(getGraduationProgress(s)).toBeCloseTo(100, 5);
  });

  it("price impact is monotonic in trade size", () => {
    const small = getPriceImpactBps(10, 0.1);
    const big = getPriceImpactBps(10, 1);
    expect(big).toBeGreaterThan(small);
  });

  it("solOut never exceeds reserves", () => {
    const reserves = 5;
    const supply = getSupplyFromReserves(reserves);
    // sell entire supply
    expect(getSolOut(supply, supply)).toBeCloseTo(reserves, 9);
  });

  it("getSupplyFromReserves inverts marketCap", () => {
    const s = 5_000_000;
    const mcap = getMarketCap(s);
    expect(getSupplyFromReserves(mcap)).toBeCloseTo(s, 5);
  });
});
