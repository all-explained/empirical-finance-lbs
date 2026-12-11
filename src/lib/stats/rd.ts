/**
 * Regression discontinuity (Part XV, Chapter 57): local-polynomial limits on each side of a cut-off, the sharp and
 * the fuzzy jump with heteroskedasticity-robust standard errors, the estimate across a grid of bandwidths, and the
 * binned means and counts of an RD plot.
 *
 * Notation (docs/STYLE_GUIDE.md §3, Part XV): the running variable x is a stock's end-of-May size rank
 * rank_it, the cut-off is cut, the outcome y is a return, the treatment d is index membership member_it, the
 * bandwidth is bw and the polynomial order is p (upright in prose). The effect is τ_RD.
 *
 * Reading: Chang, Hong & Liskovich (2015, Review of Financial Studies), NBER working paper 19290 (August 2013,
 * revised October 2013), cited by its pdf pages (printed page = pdf page − 2). Their first stage regresses
 * membership D_it on a polynomial in r_it − c on each side of the cut-off and the side indicator τ_it, and their
 * second stage the outcome on the same polynomial and membership, linear or quadratic on each side, within a
 * bandwidth of 100 ranks (pdf pp. 18–19). This library fits each side separately, which gives the same jumps as
 * their pooled regressions with every term interacted with the side.
 *
 * Limits of these shortcuts:
 * - No bandwidth is optimal here. Chang, Hong & Liskovich pick 100 ranks with the rule of thumb of Lee & Lemieux
 *   (2010), which is not among our readings; bandwidthPath reports the estimate across a grid instead.
 * - Standard errors are White HC0 and treat observations as independent: they ignore clustering by year (or by
 *   firm) and use no small-sample factor.
 * - The fuzzy second stage interacts the slopes with the side indicator, not with membership as in their second
 *   stage (pdf p. 18). The jump at the cut-off is then exactly the reduced-form jump over the first-stage jump.
 */
import { ols } from './ols';

export type RDKernel = 'uniform' | 'triangular';
export type RDOrder = 1 | 2;

export interface RDSide {
  /** Fitted value of the side's polynomial at the cut-off. */
  limit: number;
  /** White (HC0) standard error of the limit. */
  standardError: number;
  /** Intercept (the limit), then the slopes on (x − cutoff) and, for order 2, (x − cutoff)². */
  coefficients: number[];
  /** Observations with a positive kernel weight on this side. */
  nobs: number;
}

export interface LocalPolynomialFit {
  /** x ≤ cutoff. */
  left: RDSide;
  /** x > cutoff. */
  right: RDSide;
}

export interface RDEstimate {
  /** The jump at the cut-off: right limit minus left limit (sharp), or that ratio of jumps (fuzzy). */
  estimate: number;
  standardError: number;
  tStat: number;
  /** Observations used, both sides together. */
  nobs: number;
}

export interface FuzzyRDEstimate extends RDEstimate {
  /** Jump in the outcome at the cut-off (the reduced form). */
  reducedForm: number;
  /** Jump in the treatment at the cut-off (the first stage). */
  firstStage: number;
}

export interface BandwidthPoint extends RDEstimate {
  bandwidth: number;
}

export interface Bin {
  /** Midpoint of the bin (origin + (k − ½)·binWidth for bin k). */
  center: number;
  count: number;
}

export interface MeanBin extends Bin {
  mean: number;
}

function requireSample(x: readonly number[], y: readonly number[], name: string): void {
  if (x.length !== y.length) throw new RangeError(`${name}: x and y need the same length`);
  if (!x.every(Number.isFinite) || !y.every(Number.isFinite)) throw new RangeError(`${name}: expected finite numbers`);
}

function requireDesign(cutoff: number, bandwidth: number, order: number, kernel: string, name: string): void {
  if (!Number.isFinite(cutoff)) throw new RangeError(`${name}: cutoff must be finite`);
  if (!(bandwidth > 0) || !Number.isFinite(bandwidth)) throw new RangeError(`${name}: bandwidth must be positive`);
  if (order !== 1 && order !== 2) throw new RangeError(`${name}: order must be 1 or 2`);
  if (kernel !== 'uniform' && kernel !== 'triangular') throw new RangeError(`${name}: kernel must be uniform or triangular`);
}

function kernelWeight(distance: number, bandwidth: number, kernel: RDKernel): number {
  const u = Math.abs(distance) / bandwidth;
  if (kernel === 'uniform') return u <= 1 ? 1 : 0;
  return Math.max(0, 1 - u);
}

// Weighted least squares as OLS on rows scaled by √k: the White covariance of the scaled regression is the WLS
// sandwich (X'KX)⁻¹(Σ k_i² e_i² x_i x_i')(X'KX)⁻¹.
function fitSide(
  x: readonly number[], y: readonly number[], cutoff: number, bandwidth: number, order: RDOrder, kernel: RDKernel,
  right: boolean,
): RDSide {
  const rows = x.flatMap((value, i) => {
    if ((value > cutoff) !== right) return [];
    const weight = kernelWeight(value - cutoff, bandwidth, kernel);
    return weight > 0 ? [{ root: Math.sqrt(weight), distance: value - cutoff, y: y[i] }] : [];
  });
  if (rows.length <= order + 1) {
    throw new RangeError(`localPolynomial: the ${right ? 'right' : 'left'} side needs more than ${order + 1} observations`);
  }
  const columns = Array.from({ length: order + 1 }, (_, power) => rows.map((row) => row.root * row.distance ** power));
  const fit = ols(rows.map((row) => row.root * row.y), columns, { intercept: false, errors: 'white' });
  return { limit: fit.coefficients[0], standardError: fit.standardErrors[0], coefficients: fit.coefficients, nobs: rows.length };
}

/**
 * The limits of E[y | x] from each side of the cut-off: a weighted least-squares fit of y on 1, (x − cutoff) and,
 * for order 2, (x − cutoff)², separately for x ≤ cutoff and x > cutoff, evaluated at x = cutoff. The uniform kernel
 * keeps |x − cutoff| ≤ bandwidth with equal weights; the triangular kernel weights by 1 − |x − cutoff|/bandwidth.
 * These are the side regressions of Chang, Hong & Liskovich's first and second stages (pdf pp. 18–19). With ranks,
 * cutoff 1000 puts rank 1000 on the left (the top index) and 1001 on the right.
 */
export function localPolynomial(
  x: readonly number[], y: readonly number[], cutoff: number, bandwidth: number, order: RDOrder = 1,
  kernel: RDKernel = 'uniform',
): LocalPolynomialFit {
  requireSample(x, y, 'localPolynomial');
  requireDesign(cutoff, bandwidth, order, kernel, 'localPolynomial');
  return {
    left: fitSide(x, y, cutoff, bandwidth, order, kernel, false),
    right: fitSide(x, y, cutoff, bandwidth, order, kernel, true),
  };
}

/**
 * Sharp RD: the jump τ_RD = lim_{x↓cutoff} E[y | x] − lim_{x↑cutoff} E[y | x], estimated as the right limit minus
 * the left limit of localPolynomial. The two sides are separate samples, so se² = se²_left + se²_right, each White
 * HC0; this equals the White standard error of the side indicator in one pooled regression with every term
 * interacted with the side.
 */
export function sharpRD(
  x: readonly number[], y: readonly number[], cutoff: number, bandwidth: number, order: RDOrder = 1,
  kernel: RDKernel = 'uniform',
): RDEstimate {
  const { left, right } = localPolynomial(x, y, cutoff, bandwidth, order, kernel);
  const estimate = right.limit - left.limit;
  const standardError = Math.hypot(left.standardError, right.standardError);
  return { estimate, standardError, tStat: estimate / standardError, nobs: left.nobs + right.nobs };
}

/**
 * Fuzzy RD: τ_RD = Δy/Δd, the jump in the outcome y over the jump in the treatment d (both from sharpRD). This is
 * numerically the two-stage least squares estimate of y on d with the side indicator 1{x > cutoff} as the instrument
 * and the side-specific polynomials (and kernel weights) as controls.
 *
 * Standard error: with the 2SLS residual u = e_y − τ_RD·e_d (e_y, e_d the residuals of the two sharp fits),
 * se(τ_RD) = se(Δ(y − τ_RD·d)) / |Δd|, where se(Δ(y − τ_RD·d)) is sharpRD's White standard error for the outcome
 * y − τ_RD·d. It equals the White (HC0) standard error of just-identified 2SLS, so it carries the first stage's
 * sampling error too. It is unreliable when the first-stage jump is near zero (a weak instrument).
 */
export function fuzzyRD(
  x: readonly number[], y: readonly number[], d: readonly number[], cutoff: number, bandwidth: number,
  order: RDOrder = 1, kernel: RDKernel = 'uniform',
): FuzzyRDEstimate {
  requireSample(x, d, 'fuzzyRD');
  const reduced = sharpRD(x, y, cutoff, bandwidth, order, kernel);
  const first = sharpRD(x, d, cutoff, bandwidth, order, kernel);
  // A treatment that does not move at the cut-off leaves a first-stage jump of rounding error, not exactly zero.
  if (Math.abs(first.estimate) < 1e-12) throw new RangeError('fuzzyRD: the treatment does not jump at the cut-off');
  const estimate = reduced.estimate / first.estimate;
  const combined = sharpRD(x, y.map((value, i) => value - estimate * d[i]), cutoff, bandwidth, order, kernel);
  const standardError = combined.standardError / Math.abs(first.estimate);
  return {
    estimate, standardError, tStat: estimate / standardError, nobs: reduced.nobs,
    reducedForm: reduced.estimate, firstStage: first.estimate,
  };
}

/**
 * The RD estimate and its standard error at each bandwidth in the grid: fuzzy when a treatment d is given, sharp
 * when d is null. No bandwidth in the grid is singled out as optimal.
 */
export function bandwidthPath(
  x: readonly number[], y: readonly number[], d: readonly number[] | null, cutoff: number,
  bandwidths: readonly number[], order: RDOrder = 1, kernel: RDKernel = 'uniform',
): BandwidthPoint[] {
  return bandwidths.map((bandwidth) => {
    const { estimate, standardError, tStat, nobs } = d === null
      ? sharpRD(x, y, cutoff, bandwidth, order, kernel)
      : fuzzyRD(x, y, d, cutoff, bandwidth, order, kernel);
    return { bandwidth, estimate, standardError, tStat, nobs };
  });
}

function binIndex(value: number, binWidth: number, origin: number): number {
  return Math.ceil((value - origin) / binWidth);
}

function requireBins(binWidth: number, origin: number, name: string): void {
  if (!(binWidth > 0) || !Number.isFinite(binWidth)) throw new RangeError(`${name}: binWidth must be positive`);
  if (!Number.isFinite(origin)) throw new RangeError(`${name}: origin must be finite`);
}

/**
 * Number of observations in each bin, for a density check at the cut-off: a jump in the counts would mean units
 * sort themselves across it. Bin k covers (origin + (k − 1)·binWidth, origin + k·binWidth], so with origin = cutoff
 * no bin straddles the cut-off and x = cutoff falls in the last left bin. Empty bins are left out; bins come in
 * increasing order of x.
 */
export function binnedCounts(x: readonly number[], binWidth: number, origin = 0): Bin[] {
  return binnedMeans(x, x, binWidth, origin).map(({ center, count }) => ({ center, count }));
}

/** Mean of y in each bin of x, the dots of an RD plot. Bins as in binnedCounts. */
export function binnedMeans(x: readonly number[], y: readonly number[], binWidth: number, origin = 0): MeanBin[] {
  requireSample(x, y, 'binnedMeans');
  requireBins(binWidth, origin, 'binnedMeans');
  const bins = new Map<number, { sum: number; count: number }>();
  x.forEach((value, i) => {
    const k = binIndex(value, binWidth, origin);
    const bin = bins.get(k) ?? { sum: 0, count: 0 };
    bin.sum += y[i];
    bin.count += 1;
    bins.set(k, bin);
  });
  return [...bins.entries()].sort(([a], [b]) => a - b).map(([k, { sum, count }]) => ({
    center: origin + (k - 0.5) * binWidth, count, mean: sum / count,
  }));
}
