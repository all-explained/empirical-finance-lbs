import { fitAR1, predictiveRegression, simulatePredictive } from '../finance/predictive';
import { arithmeticMean } from '../finance/returns';
import { mulberry32, normalRng } from '../math/rng';

// Model: r[t+1] = a + b x[t] + u[t+1], x[t+1] = mu_x + phi x[t] + v[t+1].

/** Kendall's first-order bias of the OLS AR(1) slope: E[phiHat - phi] ≈ -(1 + 3 phi) / T. */
export function kendallBias(phi: number, T: number): number {
  return -(1 + 3 * phi) / T;
}

/** The two parts of kendallBias, which add up to it (Chapter 12's derivation of (12.7)):
 * mean = -(1 + phi) / T, from measuring x from its sample mean instead of its true mean, and
 * ratio = -2 phi / T, from dividing two random sums that move together. First order: terms of order 1/T² are left out.
 */
export function kendallBiasParts(phi: number, T: number): { mean: number; ratio: number } {
  return { mean: -(1 + phi) / T, ratio: -2 * phi / T };
}

/** Stambaugh's first-order bias E[bHat - b] = (sigmaUV / sigmaV2) E[phiHat - phi], with the Kendall term. */
export function stambaughBias(sigmaUV: number, sigmaV2: number, phi: number, T: number): number {
  return (sigmaUV / sigmaV2) * kendallBias(phi, T);
}

/** Plug-in correction bHat - (sigmaUV / sigmaV2) kendallBias(phiHat, T).
 * First order only, and it evaluates the Kendall term at the biased phiHat, not the true phi,
 * so it under-corrects when phi is near one.
 */
export function biasCorrectedSlope(
  bHat: number, phiHat: number, sigmaUV: number, sigmaV2: number, T: number,
): number {
  return bHat - stambaughBias(sigmaUV, sigmaV2, phiHat, T);
}

export interface PredictiveSystemFit {
  bHat: number;
  /** Classical (homoskedastic) t-statistic of bHat. */
  tStat: number;
  phiHat: number;
  sigmaUU: number;
  sigmaUV: number;
  sigmaV2: number;
  corr: number;
  /** Common sample size: pairs (x[t], r[t+1], x[t+1]). */
  T: number;
}

/** Residuals of both equations on the same T = length - 1 pairs, OLS with an intercept:
 * u[t] = r[t+1] - a - b x[t] and v[t] = x[t+1] - mu_x - phi x[t], for t = 0, ..., T - 1. r[0] is never used.
 */
export function systemResiduals(r: readonly number[], x: readonly number[]): { u: number[]; v: number[] } {
  const fit = predictiveRegression(r, x, 1, { errors: 'classical' });
  const ar = fitAR1(x);
  return {
    u: x.slice(0, -1).map((value, t) => r[t + 1] - fit.intercept - fit.slope * value),
    v: x.slice(0, -1).map((value, t) => x[t + 1] - ar.intercept - ar.phi * value),
  };
}

/** Fit both equations on the same T = length - 1 pairs. r[0] is never used.
 * Residual (co)variances divide by T - 2, as in fitAR1.
 */
export function predictiveSystem(r: readonly number[], x: readonly number[]): PredictiveSystemFit {
  const fit = predictiveRegression(r, x, 1, { errors: 'classical' });
  const ar = fitAR1(x);
  const T = fit.nobs;
  const { u, v } = systemResiduals(r, x);
  const cross = (a: number[], b: number[]) => a.reduce((sum, value, t) => sum + value * b[t], 0) / (T - 2);
  const sigmaUU = cross(u, u);
  const sigmaUV = cross(u, v);
  const sigmaV2 = cross(v, v);
  return {
    bHat: fit.slope, tStat: fit.tStat, phiHat: ar.phi,
    sigmaUU, sigmaUV, sigmaV2, corr: sigmaUV / Math.sqrt(sigmaUU * sigmaV2), T,
  };
}

/** Split one shock series on another: beta = sum(u v) / sum(v²), the least-squares slope through the origin,
 * and e = u - beta v, which has sum(e v) = 0. For OLS residuals, which add up to zero, beta is also the slope
 * with an intercept and the sample covariance over the sample variance.
 */
export function splitShock(u: readonly number[], v: readonly number[]): { beta: number; e: number[] } {
  if (u.length !== v.length || u.length === 0) throw new RangeError('splitShock needs two series of the same positive length');
  const svv = v.reduce((sum, value) => sum + value * value, 0);
  if (!(svv > 0)) throw new RangeError('splitShock needs a v that is not all zero');
  const beta = u.reduce((sum, value, t) => sum + value * v[t], 0) / svv;
  return { beta, e: u.map((value, t) => value - beta * v[t]) };
}

export interface SimulatedSlope {
  bHat: number;
  tStat: number;
  phiHat: number;
}

export interface SimulateSlopesOptions {
  /** Regression sample size; each sample simulates T + 1 periods. */
  T: number;
  phi: number;
  /** corr(u, v) of same-period shocks. */
  corr: number;
  samples: number;
  seed: number;
}

/** Seeded samples under b = 0 from simulatePredictive, at its default shock scales.
 * Sample i draws its shocks from a seed that depends only on seed and i, so moving phi,
 * corr or T reshapes the same samples instead of drawing new ones.
 */
export function simulateSlopes({ T, phi, corr, samples, seed }: SimulateSlopesOptions): SimulatedSlope[] {
  if (!Number.isSafeInteger(samples) || samples < 1) throw new RangeError('samples must be a positive integer');
  const seeds = mulberry32(seed);
  return Array.from({ length: samples }, () => {
    const { r, x } = simulatePredictive({ T: T + 1, b1: 0, phi, corr, seed: Math.floor(seeds() * 2 ** 32) });
    const fit = predictiveRegression(r, x, 1, { errors: 'classical' });
    return { bHat: fit.slope, tStat: fit.tStat, phiHat: fitAR1(x).phi };
  });
}

/** Linearly interpolated sample quantile (R type 7, NumPy's default); p in [0, 1]. */
export function quantile(values: readonly number[], p: number): number {
  if (values.length === 0) throw new RangeError('quantile needs at least one value');
  if (!(p >= 0 && p <= 1)) throw new RangeError('p must lie in [0, 1]');
  const sorted = [...values].sort((a, b) => a - b);
  const h = (sorted.length - 1) * p;
  const lo = Math.floor(h);
  return lo + 1 < sorted.length ? sorted[lo] + (h - lo) * (sorted[lo + 1] - sorted[lo]) : sorted[lo];
}

/** One-sided critical value for the alternative b > 0: the (1 - size) quantile of simulated t-statistics. */
export function upperCriticalValue(tStats: readonly number[], size: number): number {
  return quantile(tStats, 1 - size);
}

/** Share of t-statistics strictly above the critical value. */
export function rejectionRate(tStats: readonly number[], critical: number): number {
  return arithmeticMean(tStats.map((t) => Number(t > critical)));
}

/** One seeded path x[0], ..., x[T] of a zero-mean stationary AR(1), x[t+1] = phi x[t] + v[t+1], with unit shocks:
 * x[0] is drawn from the stationary distribution N(0, 1 / (1 - phi²)), so the path gives T pairs.
 */
export function simulateAR1Path(phi: number, T: number, seed: number): number[] {
  if (!Number.isSafeInteger(T) || T < 2) throw new RangeError('T must be an integer of at least 2');
  if (!(Math.abs(phi) < 1)) throw new RangeError('simulateAR1Path needs abs(phi) < 1');
  const normal = normalRng(seed);
  const x = [normal() / Math.sqrt(1 - phi * phi)];
  for (let t = 0; t < T; t++) x.push(phi * x[t] + normal());
  return x;
}

/** OLS persistence of a path on its T pairs, in two ways: with an intercept, which measures x from its sample mean
 * (the slope of fitAR1, the estimator of the chapter, from sums for speed), and through the origin, which uses the
 * true mean 0.
 */
export function ar1Estimates(x: readonly number[]): { estimatedMean: number; knownMean: number } {
  const T = x.length - 1;
  if (T < 2) throw new RangeError('ar1Estimates needs at least 3 values');
  let s0 = 0;
  let s1 = 0;
  let s00 = 0;
  let s01 = 0;
  for (let t = 0; t < T; t++) {
    s0 += x[t];
    s1 += x[t + 1];
    s00 += x[t] * x[t];
    s01 += x[t] * x[t + 1];
  }
  // S_xx = sum x² - T xbar², S_xy = sum x[t] x[t+1] - T xbar_- xbar_+ (Chapter 5's S_00 and S_01).
  const estimatedMean = (s01 - (s0 * s1) / T) / (s00 - (s0 * s0) / T);
  return { estimatedMean, knownMean: s01 / s00 };
}

export interface AR1BiasOptions {
  phi: number;
  T: number;
  samples: number;
  seed: number;
}

/** Average of phiHat - phi over seeded paths of simulateAR1Path, for both estimators of ar1Estimates. Sample i draws
 * from a seed that depends only on seed and i, so changing phi or T reshapes the same shocks.
 */
export function simulateAR1Bias({ phi, T, samples, seed }: AR1BiasOptions): { estimatedMean: number; knownMean: number } {
  if (!Number.isSafeInteger(samples) || samples < 1) throw new RangeError('samples must be a positive integer');
  const seeds = mulberry32(seed);
  let estimated = 0;
  let known = 0;
  for (let i = 0; i < samples; i++) {
    const fit = ar1Estimates(simulateAR1Path(phi, T, Math.floor(seeds() * 2 ** 32)));
    estimated += fit.estimatedMean - phi;
    known += fit.knownMean - phi;
  }
  return { estimatedMean: estimated / samples, knownMean: known / samples };
}
