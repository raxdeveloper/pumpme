/**
 * Quadratic bonding curve — client-side mirror of the on-chain math.
 *
 *   price(supply)       = K * supply
 *   marketCap(supply)   = (K/2) * supply^2
 *   tokensOut(R, ds)    = sqrt(2*(R+ds)/K) - sqrt(2*R/K)
 *   solOut(S, ds)       = (K/2) * (S^2 - (S-ds)^2)
 *
 * K = 1e-9. NOT exponential — friend.tech's exponential curve killed it
 * at 123 holders / $4K per key. pump.fun's quadratic is what works.
 *
 * NOTE: SOL inputs/outputs are in SOL (not lamports). Tokens are in display
 * units (not raw u64 with 6 decimals). Convert at the call boundary.
 */

export const K = 1e-9;
export const GRADUATION_SOL = 69; // 69 SOL in reserves -> Raydium

export function getPrice(supply: number): number {
  return K * supply;
}

export function getMarketCap(supply: number): number {
  return (K / 2) * supply * supply;
}

/**
 * Tokens received for `solIn` SOL given current `solReserves`.
 * Uses the closed-form integral of the quadratic curve.
 */
export function getTokensOut(solReserves: number, solIn: number): number {
  if (solIn <= 0) return 0;
  const r = solReserves + solIn;
  return Math.sqrt((2 * r) / K) - Math.sqrt((2 * solReserves) / K);
}

/**
 * SOL received for selling `tokensIn` tokens given current `supply`.
 */
export function getSolOut(supply: number, tokensIn: number): number {
  if (tokensIn <= 0 || tokensIn > supply) return 0;
  const s2 = supply * supply;
  const sAfter = supply - tokensIn;
  return (K / 2) * (s2 - sAfter * sAfter);
}

/**
 * Graduation progress as a 0-100 percentage based on market cap vs 69 SOL.
 */
export function getGraduationProgress(supply: number): number {
  const mcap = getMarketCap(supply);
  return Math.min(100, (mcap / GRADUATION_SOL) * 100);
}

/**
 * Slippage estimate: % deviation between average fill price and starting price.
 * Returns a fraction (e.g. 0.025 for 2.5%).
 */
export function getSlippage(
  solReserves: number,
  solIn: number
): number {
  const tokens = getTokensOut(solReserves, solIn);
  if (tokens === 0) return 0;
  const avgPrice = solIn / tokens;
  const startingPrice = getPrice(getSupplyFromReserves(solReserves));
  if (startingPrice === 0) return 0;
  return Math.abs(avgPrice - startingPrice) / startingPrice;
}

/**
 * Inverse: derive supply from sol reserves (since reserves = integral of price).
 *   reserves = (K/2) * supply^2  =>  supply = sqrt(2 * reserves / K)
 */
export function getSupplyFromReserves(solReserves: number): number {
  return Math.sqrt((2 * solReserves) / K);
}

/**
 * Estimate price impact of a buy in basis points.
 */
export function getPriceImpactBps(
  solReserves: number,
  solIn: number
): number {
  const supplyBefore = getSupplyFromReserves(solReserves);
  const supplyAfter = getSupplyFromReserves(solReserves + solIn);
  if (supplyBefore === 0) return 0;
  const priceBefore = getPrice(supplyBefore);
  const priceAfter = getPrice(supplyAfter);
  if (priceBefore === 0) return 0;
  return Math.round(((priceAfter - priceBefore) / priceBefore) * 10_000);
}

/**
 * Format a SOL amount with sensible precision.
 */
export function formatSol(sol: number): string {
  if (sol === 0) return "0";
  if (sol < 0.0001) return sol.toExponential(2);
  if (sol < 1) return sol.toFixed(4);
  if (sol < 1000) return sol.toFixed(3);
  return sol.toLocaleString("en-US", { maximumFractionDigits: 1 });
}

export function formatPriceUSD(sol: number, solUsd = 150): string {
  const usd = sol * solUsd;
  if (usd < 0.01) return `$${usd.toFixed(6)}`;
  if (usd < 1) return `$${usd.toFixed(4)}`;
  return `$${usd.toFixed(2)}`;
}
