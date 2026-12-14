// Mean–variance portfolios and CAPM betas. A return matrix has one row per period and one
// column per asset (T × N), like the rows of the data loaders. Returns are decimals.
// Weights are fully invested in the risky assets: they sum to one.
import { inverse, matMul } from '../math/linalg';
import { ols } from '../stats/ols';
import { arithmeticMean, sampleVariance } from './returns';

export interface FrontierPoint {
  /** Target expected return μ_p = w'μ. */
  mean: number;
  /** σ_p = √(w'Σw). */
  volatility: number;
  weights: number[];
}

export interface SecurityMarketLine {
  intercept: number;
  slope: number;
}

function requireReturns(returns: readonly (readonly number[])[]): void {
  if (returns.length === 0 || returns[0].length === 0) throw new RangeError('Return matrix must be non-empty');
  if (returns.some((row) => row.length !== returns[0].length)) {
    throw new RangeError('Every period needs one return per asset');
  }
}

function column(returns: readonly (readonly number[])[], j: number): number[] {
  return returns.map((row) => row[j]);
}

function dot(x: readonly number[], y: readonly number[]): number {
  return x.reduce((sum, value, i) => sum + value * y[i], 0);
}

function timesVector(A: readonly (readonly number[])[], x: readonly number[]): number[] {
  return matMul(A, x.map((value) => [value])).map((row) => row[0]);
}

function requireMoments(mu: readonly number[], Sigma: readonly (readonly number[])[]): void {
  if (mu.length === 0 || Sigma.length !== mu.length) throw new RangeError('Σ must be N × N for N means');
  if (!mu.every(Number.isFinite)) throw new RangeError('Means must be finite');
}

/** Sample mean of each asset, μ̂_j = (1/T) Σ_t R_tj. */
export function sampleMeans(returns: readonly (readonly number[])[]): number[] {
  requireReturns(returns);
  return returns[0].map((_, j) => arithmeticMean(column(returns, j)));
}

/** Sample covariance matrix with the T - 1 denominator; its diagonal is each asset's sampleVariance. */
export function sampleCovariance(returns: readonly (readonly number[])[]): number[][] {
  requireReturns(returns);
  const columns = returns[0].map((_, j) => column(returns, j));
  const means = sampleMeans(returns);
  return columns.map((x, i) => columns.map((y, j) => (i === j
    ? sampleVariance(x)
    : x.reduce((sum, value, t) => sum + (value - means[i]) * (y[t] - means[j]), 0) / (returns.length - 1))));
}

export interface FrontierConstants {
  /** A = 1'Σ⁻¹1. */
  A: number;
  /** B = 1'Σ⁻¹μ. */
  B: number;
  /** C = μ'Σ⁻¹μ. */
  C: number;
  /** D = AC − B², never negative; zero only when every mean is equal. */
  D: number;
}

/** The four numbers of the minimum-variance frontier (Merton, 1972), with Σ⁻¹1 and Σ⁻¹μ. */
function frontierParts(mu: readonly number[], Sigma: readonly (readonly number[])[]) {
  requireMoments(mu, Sigma);
  const SigmaInv = inverse(Sigma);
  const invOnes = SigmaInv.map((row) => row.reduce((sum, value) => sum + value, 0));
  const invMu = timesVector(SigmaInv, mu);
  const A = invOnes.reduce((sum, value) => sum + value, 0);
  const B = dot(invOnes, mu);
  const C = dot(invMu, mu);
  return { invOnes, invMu, constants: { A, B, C, D: A * C - B * B } };
}

/** A = 1'Σ⁻¹1, B = 1'Σ⁻¹μ, C = μ'Σ⁻¹μ and D = AC − B², so the frontier is σ_p² = (A m² − 2B m + C)/D. */
export function frontierConstants(mu: readonly number[], Sigma: readonly (readonly number[])[]): FrontierConstants {
  return frontierParts(mu, Sigma).constants;
}

// The variance-minimising weights with w'1 = 1 and w'μ = m are w = [(C - Bm) Σ⁻¹1 + (Am - B) Σ⁻¹μ] / D.
function frontierWeights(mu: readonly number[], Sigma: readonly (readonly number[])[]) {
  const { invOnes, invMu, constants: { A, B, C, D } } = frontierParts(mu, Sigma);
  // D = 0 when every mean is equal: then only m = μ is reachable and the frontier is one point.
  if (!(D > 1e-12 * A * C)) throw new RangeError('Frontier needs assets with different means');
  return (target: number): number[] => {
    if (!Number.isFinite(target)) throw new RangeError('Target mean must be finite');
    return invOnes.map((value, i) => ((C - B * target) * value + (A * target - B) * invMu[i]) / D);
  };
}

/**
 * The two funds whose mixes make the whole frontier: the minimum-variance portfolio Σ⁻¹1/A, with mean B/A and
 * variance 1/A, and the mean fund Σ⁻¹μ/B, with mean C/B and variance C/B². Both sum to one. The mean fund
 * needs B ≠ 0.
 */
export function frontierFunds(mu: readonly number[], Sigma: readonly (readonly number[])[]): { minimum: FrontierPoint; meanFund: FrontierPoint } {
  const { invOnes, invMu, constants: { A, B, C } } = frontierParts(mu, Sigma);
  if (Math.abs(B) <= 1e-12 * A) throw new RangeError('The mean fund needs 1\'Σ⁻¹μ ≠ 0');
  return {
    minimum: { mean: B / A, volatility: Math.sqrt(1 / A), weights: invOnes.map((v) => v / A) },
    meanFund: { mean: C / B, volatility: Math.sqrt(C) / Math.abs(B), weights: invMu.map((v) => v / B) },
  };
}

/** Fully invested weights with the least variance w'Σw among portfolios with mean w'μ = target. */
export function minVarianceWeights(mu: readonly number[], Sigma: readonly (readonly number[])[], target: number): number[] {
  return frontierWeights(mu, Sigma)(target);
}

/** The minimum-variance frontier at each target mean in points. */
export function frontier(
  mu: readonly number[], Sigma: readonly (readonly number[])[], points: readonly number[],
): FrontierPoint[] {
  const weightsAt = frontierWeights(mu, Sigma);
  return points.map((mean) => {
    const weights = weightsAt(mean);
    return { mean, volatility: Math.sqrt(dot(weights, timesVector(Sigma, weights))), weights };
  });
}

/**
 * Tangency weights Σ⁻¹μᵉ / 1'Σ⁻¹μᵉ: the risky portfolio with the highest Sharpe ratio.
 * If 1'Σ⁻¹μᵉ < 0 the same formula gives the lowest Sharpe ratio (a short tangency portfolio).
 */
export function tangencyWeights(muExcess: readonly number[], Sigma: readonly (readonly number[])[]): number[] {
  requireMoments(muExcess, Sigma);
  const raw = timesVector(inverse(Sigma), muExcess);
  const total = raw.reduce((sum, value) => sum + value, 0);
  if (Math.abs(total) <= 1e-12 * raw.reduce((sum, value) => sum + Math.abs(value), 0)) {
    throw new RangeError('Tangency portfolio does not exist: 1\'Σ⁻¹μᵉ is zero');
  }
  return raw.map((value) => value / total);
}

/** Squared Sharpe ratio of the tangency portfolio, μᵉ'Σ⁻¹μᵉ. */
export function maxSharpeSquared(muExcess: readonly number[], Sigma: readonly (readonly number[])[]): number {
  requireMoments(muExcess, Sigma);
  return dot(muExcess, timesVector(inverse(Sigma), muExcess));
}

/**
 * Dollars in each risky asset per dollar of wealth for a mean–variance investor with risk aversion γ, who maximises
 * w'μᵉ − (γ/2) w'Σw: w = Σ⁻¹μᵉ / γ. The rest, 1 − w'1, is in the safe asset.
 */
export function meanVarianceWeights(muExcess: readonly number[], Sigma: readonly (readonly number[])[], gamma: number): number[] {
  requireMoments(muExcess, Sigma);
  if (!(gamma > 0)) throw new RangeError('Risk aversion must be positive');
  return timesVector(inverse(Sigma), muExcess).map((value) => value / gamma);
}

/** The N × N terms w_i w_j Σ_ij of w'Σw: they add up to the portfolio variance. */
export function varianceTerms(weights: readonly number[], Sigma: readonly (readonly number[])[]): number[][] {
  if (Sigma.length !== weights.length || Sigma.some((row) => row.length !== weights.length)) {
    throw new RangeError('Σ must be N × N for N weights');
  }
  return Sigma.map((row, i) => row.map((c, j) => weights[i] * weights[j] * c));
}

export interface MarketSplit {
  /** OLS slope of the asset's excess return on the market's. */
  beta: number;
  /** OLS intercept ȳ − β̂ x̄ (the CAPM alpha), per period. */
  alpha: number;
  /** Sample means of the asset's and the market's excess returns. */
  meanAsset: number;
  meanMarket: number;
  /** Sample variance of the asset (T − 1), and its two parts: β̂² Var(market) + Var(residual). */
  total: number;
  systematic: number;
  idiosyncratic: number;
}

/**
 * One asset's time-series regression on the market, and the split of its sample variance into the part that moves
 * with the market and the residual part. The split is exact in sample because OLS residuals are uncorrelated with
 * the regressor.
 */
export function marketSplit(asset: readonly number[], market: readonly number[]): MarketSplit {
  if (asset.length !== market.length || asset.length < 3) throw new RangeError('Asset and market need the same periods, at least 3');
  const fit = ols(asset, [market]);
  const [alpha, beta] = fit.coefficients;
  const meanMarket = arithmeticMean(market);
  const residuals = asset.map((y, t) => y - alpha - beta * market[t]);
  const systematic = beta * beta * sampleVariance(market);
  const idiosyncratic = residuals.reduce((sum, e) => sum + e * e, 0) / (asset.length - 1);
  return { beta, alpha, meanAsset: arithmeticMean(asset), meanMarket, total: sampleVariance(asset), systematic, idiosyncratic };
}

/** Time-series beta of each asset: slope of R^e_j on R^e_m with an intercept, by OLS. */
export function betas(assetExcess: readonly (readonly number[])[], marketExcess: readonly number[]): number[] {
  requireReturns(assetExcess);
  if (assetExcess.length !== marketExcess.length) throw new RangeError('Assets and market need the same periods');
  return assetExcess[0].map((_, j) => ols(column(assetExcess, j), [marketExcess]).coefficients[1]);
}

/** Cross-sectional OLS fit of mean excess returns on betas: E[R^e_j] = intercept + slope β_j. */
export function securityMarketLine(betaValues: readonly number[], meanExcess: readonly number[]): SecurityMarketLine {
  const [intercept, slope] = ols(meanExcess, [betaValues]).coefficients;
  return { intercept, slope };
}
