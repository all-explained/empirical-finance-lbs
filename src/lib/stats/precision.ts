import { arithmeticMean } from '../finance/returns';
import { pdf } from '../math/normal';
import { normalRng } from '../math/rng';

// Chapter 2: how precise are a mean, a volatility and a Sharpe ratio? Returns are per period.

function requireCount(T: number): void {
  if (!Number.isInteger(T) || T < 2) throw new RangeError('Need at least two observations');
}

/** Running sum with a leading zero: [0, x₁, x₁ + x₂, …], T + 1 values. Its last value over T is the mean. */
export function runningSum(values: readonly number[]): number[] {
  const out = [0];
  for (const v of values) out.push(out[out.length - 1] + v);
  return out;
}

/**
 * A seeded random walk with n steps, each drift + sd × a standard normal draw: n + 1 values from 0.
 * Every `every`-th value of a fine walk is the coarse walk over the same span, with the same end.
 */
export function randomWalk(seed: number, n: number, drift: number, sd: number): number[] {
  const z = normalRng(seed);
  return runningSum(Array.from({ length: n }, () => drift + sd * z()));
}

/**
 * se(σ̂)/σ ≈ √((2 + excess kurtosis)/(4T)): the delta method on Var(σ̂²) = (2 + excess kurtosis)σ⁴/T,
 * for independent draws. With excess kurtosis 0 (a normal) it is 1/√(2T).
 */
export function relativeVolatilityError(T: number, excessKurt = 0): number {
  requireCount(T);
  if (!(excessKurt >= -2)) throw new RangeError('Excess kurtosis is at least −2');
  return Math.sqrt((2 + excessKurt) / (4 * T));
}

/**
 * Standard error of an estimated per-period Sharpe ratio from T independent periods, by the delta method:
 * √((1 + SR²(2 + excess kurtosis)/4 − SR × skewness)/T). Skewness 0 and excess kurtosis 0 give the normal
 * case √((1 + SR²/2)/T). Multiply by √12 for the annual Sharpe ratio of monthly data.
 */
export function sharpeStandardError(sr: number, T: number, skew = 0, excessKurt = 0): number {
  requireCount(T);
  return Math.sqrt((1 + (sr * sr * (2 + excessKurt)) / 4 - sr * skew) / T);
}

/** Years of data that bring the standard error of an annual mean down to `target`: (σ_ann/target)². */
export function yearsForStandardError(annualVol: number, target: number): number {
  if (!(annualVol > 0) || !(target > 0)) throw new RangeError('Expected positive numbers');
  return (annualVol / target) ** 2;
}

/**
 * Kurtosis (not excess) of a mean-zero normal whose variance is v1 with probability p and v2 otherwise:
 * 3(p v1² + (1 − p) v2²)/(p v1 + (1 − p) v2)². At least 3, with equality only when v1 = v2.
 */
export function mixtureKurtosis(p: number, v1: number, v2: number): number {
  if (!(p >= 0 && p <= 1)) throw new RangeError('p is a probability');
  if (!(v1 > 0) || !(v2 > 0)) throw new RangeError('Variances must be positive');
  return (3 * (p * v1 * v1 + (1 - p) * v2 * v2)) / (p * v1 + (1 - p) * v2) ** 2;
}

/** zᵏ φ(z): how much a standard normal puts into its k-th moment near z. Integrates to 0 (k = 3) and 3 (k = 4). */
export function normalMomentDensity(z: number, k: number): number {
  return z ** k * pdf(z);
}

/**
 * Each bin's share of the k-th standardised moment (1/T) Σ zₜᵏ, with zₜ = (xₜ − x̄)/√m₂ and m₂ the divisor-T
 * variance, as in skewness() and excessKurtosis(). So the contributions add up to the sample skewness (k = 3)
 * or to the sample kurtosis, excess kurtosis + 3 (k = 4). Bins are [edges[i], edges[i+1]) in z; a z outside the
 * edges goes into the end bin, so nothing is lost.
 */
export function momentContributions(values: readonly number[], k: number, edges: readonly number[]):
  { z: number[]; contributions: number[]; total: number } {
  requireCount(values.length);
  if (edges.length < 2) throw new RangeError('Need at least one bin');
  const mean = arithmeticMean(values);
  const m2 = values.reduce((s, v) => s + (v - mean) ** 2, 0) / values.length;
  if (m2 === 0) throw new RangeError('Values must not all be equal');
  const z = values.map((v) => (v - mean) / Math.sqrt(m2));
  const contributions: number[] = Array(edges.length - 1).fill(0);
  for (const zi of z) {
    let i = edges.findIndex((e, j) => j > 0 && zi < e) - 1;
    if (i < 0) i = zi < edges[0] ? 0 : edges.length - 2;
    contributions[i] += zi ** k / values.length;
  }
  return { z, contributions, total: contributions.reduce((a, b) => a + b, 0) };
}

/**
 * The k-th standardised moment (1/T) Σ zₜᵏ split three ways: the observations below −cut, those within ±cut and
 * those above cut, with how many fall in each tail. The three parts add up to the whole moment.
 */
export function momentTails(z: readonly number[], k: number, cut: number):
  { left: number; middle: number; right: number; nLeft: number; nRight: number } {
  const part = (keep: (v: number) => boolean) => z.filter(keep).reduce((s, v) => s + v ** k, 0) / z.length;
  return {
    left: part((v) => v < -cut),
    middle: part((v) => Math.abs(v) <= cut),
    right: part((v) => v > cut),
    nLeft: z.filter((v) => v < -cut).length,
    nRight: z.filter((v) => v > cut).length,
  };
}
