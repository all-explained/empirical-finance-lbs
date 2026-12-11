/**
 * Portfolio choice when the investor does not know the mean and the predictability of returns (Part XIV,
 * Chapter 51): weights from the predictive distribution against plug-in weights, estimation risk across horizons,
 * and a Bayesian investor who learns about the dividend yield in real time, raced against the plug-in investor of
 * Chapter 13.
 *
 * Units: one period is one month. Returns are monthly log excess returns of the market, r_{t+1} =
 * log(1 + R_{t+1}) − log(1 + R^f_t), as in eq. (14); means are per month and variances per month squared. Weights
 * are the share of wealth in the market, the rest in one-month T-bills. CE yields are annualised (×12), in percent.
 *
 * Reading: Johannes, Korteweg & Polson (2014, Journal of Finance), working paper of 10 January 2012, cited by its
 * pdf pages (printed page = pdf page). The predictive regression r_{t+1} = α + βx_t + σε_{t+1}, eq. (1), pdf p. 5;
 * plug-in estimates understate the investor's uncertainty, pdf p. 6; the models, pdf p. 8, of which this library
 * builds three: CV (constant volatility, Bayesian, with predictability), CV-OLS (the same regression with OLS point
 * estimates) and CV-CM (constant mean and volatility, Bayesian, no predictability). The paper's stochastic-volatility
 * (SV, SV-CM, SV-DC) and drifting-coefficient (CV-DC) models need particle filters (pdf p. 10), and its rolling-OLS
 * model is a fourth plug-in variant: all are left out. JKP write α, β, ω, T and θ; we write a, b (Part III's
 * predictive regression, stacked in the vector b), w for the weight, k for the horizon (T is a sample size) and
 * (b, σ²) for the parameters (θ is the GMM parameter vector): docs/STYLE_GUIDE.md §3, Part XIV.
 */
import { getColumn, type Series } from '../data/series';
import { studentTQuantile } from '../math/distributions';
import { solve } from '../math/linalg';
import { cdf } from '../math/normal';
import { gaussHermite } from '../math/quadrature';
import { normalRng } from '../math/rng';
import { bisection } from '../math/rootFind';
import {
  coefficientMarginal, conjugateRegression, predictiveDistribution, sequentialConjugateRegression, trainingPrior,
  type NormalInverseGamma, type StudentT,
} from '../stats/bayes';
import {
  certaintyEquivalentGain, expandingForecasts, goyalWelchPredictors, meanVarianceWeight,
  type GoyalWelchPredictorName, type GoyalWelchPredictors,
} from './outOfSample';
import { arithmeticMean, sampleVariance } from './returns';

/** JKP cap the weight on the market at −2 and +3 (pdf p. 11). */
export const JKP_WEIGHT_CAPS: readonly [number, number] = [-2, 3];

/** JKP train their priors on the returns of 1927–1929 (pdf p. 13): the first and last training months. */
export const JKP_TRAINING = { start: '1927-01-01', end: '1929-12-01' } as const;

/**
 * Evaluation windows of the real-time investors, by the date of the month whose return they earn. `jkp` is JKP's
 * sample, 1930–2007 after the 1927–1929 training years (pdf p. 12); `full` runs to the last committed month.
 */
export const INVESTOR_SAMPLES: Record<'jkp' | 'full', { start: string; end?: string }> = {
  jkp: { start: '1930-01-01', end: '2007-12-01' },
  full: { start: '1930-01-01' },
};

/** Gauss–Hermite nodes of the expected-utility integral; see powerUtilityWeight for what the count implies. */
const QUADRATURE_NODES = 20;

function requireFinite(values: readonly number[], name: string): void {
  if (!values.every(Number.isFinite)) throw new RangeError(`${name}: expected finite numbers`);
}

function requireGamma(gamma: number, name: string): void {
  if (!(gamma > 0 && Number.isFinite(gamma))) throw new RangeError(`${name}: gamma must be positive and finite`);
}

function requireCount(value: number, minimum: number, label: string, name: string): void {
  if (!Number.isSafeInteger(value) || value < minimum) throw new RangeError(`${name}: ${label} must be an integer of at least ${minimum}`);
}

const dot = (a: readonly number[], b: readonly number[]): number => a.reduce((sum, value, i) => sum + value * b[i], 0);

// ---------------------------------------------------------------------------------------------------------------
// Data.

/** The monthly market of eq. (14) and the Goyal–Welch predictors, one row per month with a return. */
export interface MonthlyMarket {
  /** Month of each row, YYYY-MM-01. */
  dates: string[];
  /** r_t = log(1 + CRSP_SPvw_t) − log(1 + Rfree_t): the log excess return earned during month t. */
  r: number[];
  /** r^f = log(1 + Rfree_t): the log T-bill return of month t, known when the month starts. */
  rf: number[];
  /** goyalWelchPredictors: each value at t is known at the end of month t and predicts r[t + 1]. */
  predictors: GoyalWelchPredictors['predictors'];
}

/**
 * The one conversion of `goyal-welch-monthly` into JKP's data (pdf p. 12): CRSP_SPvw is the CRSP value-weighted
 * S&P 500 return with dividends and Rfree the one-month T-bill return, both simple and monthly, so
 * r_t = log(1 + CRSP_SPvw_t) − log(1 + Rfree_t) is eq. (14), built by goyalWelchPredictors. JKP's dividend yield,
 * the log of the last twelve months of dividends over the current price, is its `dp` = log D12 − log Index.
 * JKP use the CRSP NYSE–AMEX–NASDAQ index and CRSP dividends instead of the S&P 500 and its D12.
 */
export function monthlyMarket(series: Series<'goyal-welch-monthly'>): MonthlyMarket {
  const { dates, r, predictors } = goyalWelchPredictors(series, 'monthly');
  const riskFree = getColumn(series, 'Rfree');
  const byDate = new Map(series.rows.map(([date], t) => [date, riskFree[t]]));
  // goyalWelchPredictors keeps only months where Rfree exists, so every lookup is a number.
  return { dates, r, rf: dates.map((date) => Math.log1p(byDate.get(date)!)), predictors };
}

// ---------------------------------------------------------------------------------------------------------------
// Beliefs and the predictive distribution over a horizon.

/**
 * What an investor believes about the log excess returns of the coming months, r ~ N(μ, σ²) given the parameters,
 * after the parameters are integrated out: μ | σ² ~ N(mean, σ² V) and σ² ~ IG(ν/2, ν s²/2), with V =
 * `meanVariance`, ν = `degrees` and s = `scale`. In a regression V = x'V_T x, the posterior variance factor of the
 * conditional mean x'b. A plug-in investor treats the point estimates as the truth: V = 0 and ν = Infinity, so
 * r ~ N(mean, s²).
 */
export interface ReturnBelief {
  mean: number;
  scale: number;
  degrees: number;
  meanVariance: number;
}

/**
 * The cumulative log excess return over k months under a belief. Given μ and σ², the sum of k i.i.d. months is
 * N(kμ, kσ²). The unknown mean is the same in every month, so integrating μ | σ² ~ N(m, σ²V) adds k²σ²V, not kσ²V:
 * the sum | σ² ~ N(km, σ² k(1 + kV)). Integrating σ² ~ IG(ν/2, νs²/2) gives t_ν(km, s² k(1 + kV)), whose variance is
 * k(1 + kV) s² ν/(ν − 2). Per month that is (1 + kV) s² ν/(ν − 2), rising linearly in k; the plug-in N(km, ks²) has
 * the flat s² per month. For a regression belief the formula holds the predictor fixed over the horizon.
 */
function horizonDistribution(belief: ReturnBelief, k: number): StudentT {
  return { location: k * belief.mean, scale: belief.scale * Math.sqrt(k * (1 + k * belief.meanVariance)), degrees: belief.degrees };
}

/** Variance of a t (a normal when the degrees are infinite); infinite for ν ≤ 2. */
function tVariance(d: StudentT): number {
  if (!Number.isFinite(d.degrees)) return d.scale * d.scale;
  return d.degrees > 2 ? d.scale * d.scale * d.degrees / (d.degrees - 2) : Infinity;
}

/** The belief behind the one-step predictive of a conjugate regression at the row x: x'b_T, s_T, ν_T and x'V_T x. */
function regressionBelief(posterior: NormalInverseGamma, row: readonly number[]): ReturnBelief {
  return {
    mean: dot(row, posterior.mean),
    scale: Math.sqrt(posterior.scale / posterior.shape),
    degrees: 2 * posterior.shape,
    meanVariance: dot(row, solve(posterior.precision, row)),
  };
}

const plugInBelief = (belief: ReturnBelief): ReturnBelief => ({ ...belief, degrees: Infinity, meanVariance: 0 });

/** The i.i.d. model's posterior, the Bayesian and plug-in beliefs, and next month's predictive t with its moments. */
export interface IidPredictive {
  /** Posterior of the one-coefficient regression r_t = μ + σε_t. */
  posterior: NormalInverseGamma;
  belief: ReturnBelief;
  /** The plug-in belief N(μ̂_T, s_T²) at the posterior point estimates. */
  plugIn: ReturnBelief;
  /** t_ν(μ̂_T, s_T²(1 + V_T)): predictiveDistribution at the row [1]. */
  predictive: StudentT;
  mean: number;
  /** s_T²(1 + V_T) ν_T/(ν_T − 2); infinite when ν_T ≤ 2. */
  variance: number;
}

/**
 * The predictive distribution of next month's log excess return when monthly returns are i.i.d. N(μ, σ²) with μ and
 * σ² unknown: the conjugate regression of the returns on a constant (`prior` has one coefficient), and its Student t
 * predictive t_ν(μ̂_T, s_T²(1 + V_T)), eq. (12) of JKP (pdf p. 11). Its variance exceeds the plug-in s_T² by the
 * factor (1 + V_T) ν_T/(ν_T − 2): V_T for the unknown mean, ν_T/(ν_T − 2) for the unknown variance. With a flat
 * prior V_T = 1/T.
 */
export function iidPredictive(prior: NormalInverseGamma, returns: readonly number[]): IidPredictive {
  if (prior.mean.length !== 1) throw new RangeError('iidPredictive: the prior must have one coefficient, the mean');
  const posterior = conjugateRegression(prior, returns.map(() => [1]), returns);
  const predictive = predictiveDistribution(posterior, [1]);
  const belief = regressionBelief(posterior, [1]);
  return { posterior, belief, plugIn: plugInBelief(belief), predictive, mean: predictive.location, variance: tVariance(predictive) };
}

/** The k-month cumulative log excess return under the posterior and under the plug-in belief. */
export interface HorizonPredictive {
  /** t_ν(kμ̂_T, s_T² k(1 + kV_T)). */
  distribution: StudentT;
  mean: number;
  variance: number;
  /** variance/k = (1 + kV_T) s_T² ν_T/(ν_T − 2): rises with k. */
  perMonthVariance: number;
  /** N(kμ̂_T, ks_T²): its variance per month, s_T², does not depend on k. */
  plugIn: { mean: number; variance: number; perMonthVariance: number };
}

/**
 * Mean and variance of the k-month cumulative log excess return r_{t→t+k} in the i.i.d. model of iidPredictive.
 * Given (μ, σ²) the k months are independent, so Var = kσ²; but μ is unknown and common to every month, so the
 * posterior adds Var(kμ) = k²σ²V_T. Integrating σ² out, r_{t→t+k} ~ t_ν(kμ̂_T, s_T² k(1 + kV_T)) with variance
 * k(1 + kV_T) s_T² ν_T/(ν_T − 2). Per month it is (1 + kV_T) s_T² ν_T/(ν_T − 2), which rises with k; the plug-in
 * counterpart N(kμ̂_T, ks_T²) has s_T² per month at every horizon. JKP (pdf p. 17) find the same rise for their
 * models, after Pástor & Stambaugh.
 */
export function horizonPredictive(prior: NormalInverseGamma, returns: readonly number[], k: number): HorizonPredictive {
  requireCount(k, 1, 'k', 'horizonPredictive');
  const { belief, plugIn } = iidPredictive(prior, returns);
  const distribution = horizonDistribution(belief, k);
  const variance = tVariance(distribution);
  const plugInVariance = k * plugIn.scale * plugIn.scale;
  return {
    distribution, mean: distribution.location, variance, perMonthVariance: variance / k,
    plugIn: { mean: distribution.location, variance: plugInVariance, perMonthVariance: plugInVariance / k },
  };
}

// ---------------------------------------------------------------------------------------------------------------
// Weights.

/**
 * The myopic mean–variance weight w = E[R^e]/(γ Var(R^e)) under the distribution whose moments are given, clipped to
 * `bounds` (meanVarianceWeight). Pass the moments of the simple excess return to approximate power utility; the
 * moments of iidPredictive give the weight under the predictive distribution.
 */
export function myopicWeight(
  predictive: { mean: number; variance: number }, gamma: number, bounds: readonly [number, number] = JKP_WEIGHT_CAPS,
): number {
  return meanVarianceWeight(predictive.mean, predictive.variance, gamma, bounds);
}

/** Probability weights and simple excess returns e^x − 1 at the quadrature nodes x of a t or normal distribution. */
function quadratureNodes(d: StudentT): { weights: number[]; excess: number[] } {
  const { nodes, weights } = gaussHermite(QUADRATURE_NODES);
  const z = nodes.map((x) => Math.SQRT2 * x);
  // E[f(X)] = E[f(F⁻¹(Φ(Z)))] for Z ~ N(0, 1): the probability integral transform turns the t into a normal, so
  // Gauss–Hermite applies. The upper half uses the symmetry of t to keep the digits of its far tail.
  const standard = Number.isFinite(d.degrees)
    ? z.map((zi) => (zi <= 0 ? studentTQuantile(cdf(zi), d.degrees) : -studentTQuantile(cdf(-zi), d.degrees)))
    : z;
  // A node beyond a log return of 700 only arises for ν of a few; capping it keeps e^x finite.
  const excess = standard.map((q) => Math.expm1(Math.min(d.location + d.scale * q, 700)));
  return { weights: weights.map((w) => w / Math.sqrt(Math.PI)), excess };
}

/**
 * The weight w that maximises expected power utility of terminal wealth, eqs. (8)–(11) of JKP (pdf pp. 10–11):
 * U(W) = W^{1−γ}/(1 − γ), and log W at γ = 1. The investor buys at t and holds for `horizon` = k months, so
 * W_{t+k} = e^{k r^f}(1 + w(e^{r_{t→t+k}} − 1)) per dollar, with r_{t→t+k} drawn from horizonDistribution: the
 * predictive t of the belief, or a normal for a plug-in belief. The factor e^{k r^f} scales U and leaves the
 * argmax alone, so the risk-free rate drops out. JKP rebalance once a year at long horizons (pdf p. 11); this
 * buy-and-hold investor does not.
 *
 * E[U] is concave in w, so w solves E[(1 + wg)^{−γ} g] = 0, g = e^r − 1, by bisection inside `bounds`
 * (JKP's −2 and +3 by default). The expectation is a 20-node Gauss–Hermite rule after the probability integral
 * transform. Limit: under the exact normal or t, any w outside [0, 1] makes wealth negative with positive
 * probability and E[U] = −∞; on the finite rule, as on JKP's simulated draws, wealth only has to be positive at
 * the nodes, whose tails reach about 7.6 standard deviations for a normal. A t with few degrees of freedom has far
 * nodes and so a tighter range.
 */
export function powerUtilityWeight(
  belief: ReturnBelief, gamma: number, horizon = 1, bounds: readonly [number, number] = JKP_WEIGHT_CAPS,
): number {
  requireFinite([belief.mean, belief.scale, belief.meanVariance, ...bounds], 'powerUtilityWeight');
  requireGamma(gamma, 'powerUtilityWeight');
  requireCount(horizon, 1, 'horizon', 'powerUtilityWeight');
  if (!(belief.scale > 0) || !(belief.degrees > 0) || belief.meanVariance < 0) {
    throw new RangeError('powerUtilityWeight: scale and degrees must be positive and meanVariance non-negative');
  }
  if (bounds[0] > bounds[1]) throw new RangeError('powerUtilityWeight: lower bound must not exceed upper bound');
  const { weights, excess } = quadratureNodes(horizonDistribution(belief, horizon));
  // Wealth 1 + wg must stay positive at every node: w > −1/g for g > 0 and w < −1/g for g < 0.
  const solventLow = Math.max(-Infinity, ...excess.filter((g) => g > 0).map((g) => -1 / g));
  const solventHigh = Math.min(Infinity, ...excess.filter((g) => g < 0).map((g) => -1 / g));
  const slope = (w: number): number => {
    if (w <= solventLow) return Infinity;
    if (w >= solventHigh) return -Infinity;
    return weights.reduce((sum, p, i) => sum + p * excess[i] * (1 + w * excess[i]) ** -gamma, 0);
  };
  const [low, high] = bounds;
  // w = 0 is always solvent, so this only fails for bounds that exclude zero and every solvent weight.
  if (low >= solventHigh || high <= solventLow) throw new RangeError('powerUtilityWeight: no weight within bounds keeps wealth positive');
  if (low > solventLow && slope(low) <= 0) return low;
  if (high < solventHigh && slope(high) >= 0) return high;
  return bisection(slope, Math.max(low, solventLow), Math.min(high, solventHigh));
}

/** Optimal weights on a grid: entry [i][j] is sample length sampleLengths[i] and horizon horizons[j]. */
export interface EstimationRiskGrid {
  horizons: number[];
  sampleLengths: number[];
  /** powerUtilityWeight of the posterior belief: estimation risk counted. */
  bayesian: number[][];
  /** powerUtilityWeight of the plug-in belief: estimation risk ignored. */
  plugIn: number[][];
}

/**
 * The optimal buy-and-hold weight with and without estimation risk, for an investor at the end of `returns` who uses
 * only the last T months, on a grid of horizons k and sample lengths T (Chapter 51's ParameterUncertainty widget).
 * The Bayesian weight falls with k, because the variance per month (1 + kV_T) s_T² ν_T/(ν_T − 2) rises, and the gap
 * to the plug-in weight closes as T grows and V_T shrinks (Barberis 2000; JKP, pdf p. 6). Caps of JKP_WEIGHT_CAPS.
 */
export function estimationRiskWeights(
  prior: NormalInverseGamma, returns: readonly number[], gamma: number,
  horizons: readonly number[], sampleLengths: readonly number[],
): EstimationRiskGrid {
  const grid: EstimationRiskGrid = { horizons: [...horizons], sampleLengths: [...sampleLengths], bayesian: [], plugIn: [] };
  for (const T of sampleLengths) {
    requireCount(T, 2, 'each sample length', 'estimationRiskWeights');
    if (T > returns.length) throw new RangeError('estimationRiskWeights: a sample length exceeds the returns');
    const { belief, plugIn } = iidPredictive(prior, returns.slice(returns.length - T));
    grid.bayesian.push(horizons.map((k) => powerUtilityWeight(belief, gamma, k)));
    grid.plugIn.push(horizons.map((k) => powerUtilityWeight(plugIn, gamma, k)));
  }
  return grid;
}

// ---------------------------------------------------------------------------------------------------------------
// The Bayesian investor in real time.

/**
 * The prior of the CV and CV-CM models before the first forecast. `training` is JKP's (pdf p. 13): the flat prior
 * p(b, σ²) ∝ 1/σ² updated on the training window (trainingPrior), so b | σ² ~ N(OLS, σ²(X'X)⁻¹); `widen` ≥ 1 divides
 * its coefficient precision. `vague` is b | σ² ~ N(0, σ²/precision · I) with σ² improper, updated on the training
 * window; a tiny precision reproduces OLS.
 */
export type RegressionPrior = { kind: 'training'; widen?: number } | { kind: 'vague'; precision: number };

/** Posterior mean and central 99% interval of the slope b on the predictor. */
export interface SlopeBelief {
  mean: number;
  lower: number;
  upper: number;
}

/**
 * One forecast per month after the training window. The first five fields have the shape of `Run` in
 * src/components/plots/oosSample.ts, so `race` and cumulativeSquaredErrorDifference score the Bayesian investor
 * against the historical mean like any predictor of Chapter 13.
 */
export interface BayesianRun {
  /** Month of each forecast return. */
  dates: string[];
  /** r_{t+1}, the log excess return realised in that month. */
  actual: number[];
  /** CV: the predictive mean x_t'b_t of the Bayesian regression. */
  forecast: number[];
  /** CV-CM: the predictive mean of the Bayesian investor without predictability. */
  benchmark: number[];
  /** Sample variance of the returns from the training start to t, as `Run` defines it. */
  variance: number[];
  /** CV-OLS: the expanding OLS forecast of expandingForecasts on all data since the training start. */
  ols: number[];
  /** CV: the one-step predictive t_ν(x_t'b_t, s_t²(1 + x_t'V_t x_t)) of predictiveDistribution. */
  predictive: StudentT[];
  /** The beliefs the three investors bring to each month. */
  beliefs: { bayesian: ReturnBelief[]; ols: ReturnBelief[]; constantMean: ReturnBelief[] };
  /** r^f of the forecast month, known when it starts. */
  riskFree: number[];
  /** The posterior of the slope after the return of the forecast month, as JKP plot it (pdf p. 13). */
  slope: SlopeBelief[];
  /** First and last return months of the training window. */
  training: { start: string; end: string };
}

function initialPosterior(prior: RegressionPrior, X: number[][], y: number[]): NormalInverseGamma {
  if (prior.kind === 'training') return trainingPrior(X, y, prior.widen ?? 1);
  if (!(prior.precision > 0 && Number.isFinite(prior.precision))) {
    throw new RangeError('bayesianPredictiveRegression: a vague prior needs a positive precision');
  }
  const K = X[0].length;
  const precision = Array.from({ length: K }, (_, i) => Array.from({ length: K }, (_, j) => (i === j ? prior.precision : 0)));
  return conjugateRegression({ mean: Array(K).fill(0), precision, shape: 0, scale: 0 }, X, y);
}

/**
 * JKP's CV model in real time (pdf pp. 5, 8 and 13). The regression r_{t+1} = a + b x_t + σε_{t+1}, eq. (1), with
 * x = `predictor` (`dp`, the log dividend yield, by default), starts from `prior` on the training window (JKP's
 * 1927–1929 by default: 36 returns) and is updated one month at a time by sequentialConjugateRegression, so each
 * forecast uses only data known when it is made. Each month gives the CV predictive t of next month's return; the
 * CV-OLS forecast, expandingForecasts on all data since the training start, with the OLS residual variance; and the
 * CV-CM belief, the same conjugate updating of a regression on a constant. With the default training prior the
 * posterior mean is the OLS estimate on all data since 1927, so the CV and CV-OLS investors differ only by
 * estimation risk: the x'V_t x term and the t tails.
 */
export function bayesianPredictiveRegression(
  prior: RegressionPrior, rows: MonthlyMarket, predictor: GoyalWelchPredictorName = 'dp',
  options: { training?: { start: string; end: string } } = {},
): BayesianRun {
  const training = options.training ?? JKP_TRAINING;
  const first = rows.dates.findIndex((date) => date >= training.start);
  const nTrain = rows.dates.filter((date) => date >= training.start && date <= training.end).length;
  if (first < 1 || nTrain < 3 || first + nTrain >= rows.r.length) {
    throw new RangeError('bayesianPredictiveRegression: the training window needs a month before it, three returns and a month after it');
  }
  // Pair s is (x[s], r[s + 1]); position 0 is the month before the training window, whose predictor forecasts its first return.
  const r = rows.r.slice(first - 1);
  const rawX = rows.predictors[predictor].slice(first - 1);
  if (rawX.some((value) => value == null)) throw new RangeError(`bayesianPredictiveRegression: ${predictor} has a gap in the sample`);
  const x = rawX as number[];
  const rf = rows.rf.slice(first - 1);
  const dates = rows.dates.slice(first - 1);
  const pairs = x.length - 1;
  const X = x.slice(0, pairs).map((value) => [1, value]);
  const ones = X.map(() => [1]);
  const y = r.slice(1);

  const cv = initialPosterior(prior, X.slice(0, nTrain), y.slice(0, nTrain));
  const cm = initialPosterior(prior, ones.slice(0, nTrain), y.slice(0, nTrain));
  const cvPath = sequentialConjugateRegression(cv, X.slice(nTrain), y.slice(nTrain));
  const cmPath = sequentialConjugateRegression(cm, ones.slice(nTrain), y.slice(nTrain));
  // The OLS residual variance s_t² = SSR/(t − 2) is the flat prior's posterior scale, so the training prior's path holds it.
  const flatPath = prior.kind === 'training' && (prior.widen ?? 1) === 1
    ? { start: cv, path: cvPath }
    : (() => {
      const start = trainingPrior(X.slice(0, nTrain), y.slice(0, nTrain));
      return { start, path: sequentialConjugateRegression(start, X.slice(nTrain), y.slice(nTrain)) };
    })();
  const ols = expandingForecasts(r, x, { minWindow: nTrain });

  const before = <T,>(start: T, path: T[], i: number): T => (i === 0 ? start : path[i - 1]);
  const run: BayesianRun = {
    dates: [], actual: [], forecast: [], benchmark: [], variance: [], ols: ols.forecast, predictive: [],
    beliefs: { bayesian: [], ols: [], constantMean: [] }, riskFree: [], slope: [], training: { ...training },
  };
  for (let i = 0; i < cvPath.length; i++) {
    const t = nTrain + i;
    const row = X[t];
    const cvBelief = regressionBelief(before(cv, cvPath, i), row);
    const cmBelief = regressionBelief(before(cm, cmPath, i), [1]);
    const flat = before(flatPath.start, flatPath.path, i);
    const marginal = coefficientMarginal(cvPath[i]);
    const slopeScale = Math.sqrt(marginal.scale[1][1]);
    run.dates.push(dates[t + 1]);
    run.actual.push(r[t + 1]);
    run.forecast.push(cvBelief.mean);
    run.benchmark.push(cmBelief.mean);
    run.variance.push(sampleVariance(r.slice(1, t + 1)));
    run.predictive.push(predictiveDistribution(before(cv, cvPath, i), row));
    run.beliefs.bayesian.push(cvBelief);
    run.beliefs.constantMean.push(cmBelief);
    run.beliefs.ols.push({ mean: ols.forecast[i], scale: Math.sqrt(flat.scale / flat.shape), degrees: Infinity, meanVariance: 0 });
    run.riskFree.push(rf[t + 1]);
    run.slope.push({
      mean: marginal.location[1],
      lower: studentTQuantile(0.005, marginal.degrees, marginal.location[1], slopeScale),
      upper: studentTQuantile(0.995, marginal.degrees, marginal.location[1], slopeScale),
    });
  }
  return run;
}

/** One investor's monthly weights, portfolio returns and performance over an evaluation window. */
export interface InvestorPerformance {
  weights: number[];
  /** Simple excess return of the portfolio, w_t(e^{r^f}(e^{r_{t+1}} − 1)), as eq. (9) gives it. */
  returns: number[];
  /**
   * CE yield, % a year: 12 × (mean R^f + mean(wR^e) − (γ/2) Var(wR^e)), the realised mean–variance utility ū of
   * Chapter 13 (certaintyEquivalentGain) plus the T-bill rate.
   */
  ceYield: number;
  /**
   * CE yield under power utility, % a year: 12 × (mean(G^{1−γ})^{1/(1−γ)} − 1), with G the gross portfolio return
   * (exp of mean log G at γ = 1). This is JKP's definition, the riskless return with the same realised utility
   * (Table 1, pdf p. 23); −∞ if wealth ever falls to zero.
   */
  powerCeYield: number;
  /** Monthly Sharpe ratio of the portfolio's simple excess returns, as JKP report it (pdf p. 23). */
  sharpe: number;
}

export interface RealTimeInvestors {
  dates: string[];
  /** CV: Bayesian with predictability. */
  bayesian: InvestorPerformance;
  /** CV-OLS: plug-in OLS. */
  ols: InvestorPerformance;
  /** CV-CM: Bayesian without predictability. */
  constantMean: InvestorPerformance;
}

/**
 * Each month, the three investors of a BayesianRun choose the one-month weight of powerUtilityWeight under their
 * beliefs, with JKP's caps, hold it for the month and earn e^{r^f}(1 + w(e^r − 1)) per dollar, eq. (9)
 * (pdf pp. 10–11). Over the evaluation window, `sample` (INVESTOR_SAMPLES.jkp by default) or explicit dates, it
 * reports their CE yields and Sharpe ratios (pdf pp. 11–12).
 */
export function realTimeInvestors(
  run: BayesianRun, gamma: number,
  options: { sample?: keyof typeof INVESTOR_SAMPLES | { start: string; end?: string }; bounds?: readonly [number, number] } = {},
): RealTimeInvestors {
  requireGamma(gamma, 'realTimeInvestors');
  const { sample = 'jkp', bounds = JKP_WEIGHT_CAPS } = options;
  const window = typeof sample === 'string' ? INVESTOR_SAMPLES[sample] : sample;
  const keep = run.dates.map((date, i) => (date >= window.start && (window.end === undefined || date <= window.end) ? i : -1)).filter((i) => i >= 0);
  if (keep.length < 2) throw new RangeError('realTimeInvestors: the evaluation window needs at least two months');
  const riskFree = keep.map((i) => Math.expm1(run.riskFree[i]));
  const excess = keep.map((i) => Math.exp(run.riskFree[i]) * Math.expm1(run.actual[i]));
  const perform = (beliefs: ReturnBelief[]): InvestorPerformance => {
    const weights = keep.map((i) => powerUtilityWeight(beliefs[i], gamma, 1, bounds));
    const returns = weights.map((w, j) => w * excess[j]);
    // certaintyEquivalentGain scores the weight forecast/(γ · variance) against the benchmark's; with variance 1/γ
    // that weight is the forecast itself, so passing the weights as forecasts against a zero benchmark gives the
    // annualised ū of these weights, the zero weight scoring ū = 0.
    const meanVariance = certaintyEquivalentGain(
      excess, weights, excess.map(() => 0), excess.map(() => 1 / gamma), { gamma, bounds, periodsPerYear: 12 },
    );
    const gross = returns.map((value, j) => 1 + riskFree[j] + value);
    const power = gross.some((g) => g <= 0) ? -Infinity
      : gamma === 1 ? Math.exp(arithmeticMean(gross.map(Math.log))) - 1
        : arithmeticMean(gross.map((g) => g ** (1 - gamma))) ** (1 / (1 - gamma)) - 1;
    return {
      weights, returns,
      ceYield: 100 * (12 * arithmeticMean(riskFree) + meanVariance),
      powerCeYield: 100 * 12 * power,
      sharpe: arithmeticMean(returns) / Math.sqrt(sampleVariance(returns)),
    };
  };
  return {
    dates: keep.map((i) => run.dates[i]),
    bayesian: perform(run.beliefs.bayesian),
    ols: perform(run.beliefs.ols),
    constantMean: perform(run.beliefs.constantMean),
  };
}

// ---------------------------------------------------------------------------------------------------------------
// A seeded world with a known mean.

/** The i.i.d. world of seededSampleLength: monthly log excess returns N(mean, sd²) and the investor's preferences. */
export interface SeededWorld {
  mean: number;
  sd: number;
  gamma: number;
  /** Months held; 1 by default. */
  horizon?: number;
  /** One-coefficient prior of iidPredictive; flat (zero precision, shape and scale) by default. */
  prior?: NormalInverseGamma;
}

/** Weights after each sample length T = 12, …, the requested T, and the weight of an investor who knows the truth. */
export interface SampleLengthPath {
  returns: number[];
  sampleLengths: number[];
  bayesian: number[];
  plugIn: number[];
  /** powerUtilityWeight of N(mean, sd²): the weight both investors approach as T grows. */
  trueWeight: number;
}

/**
 * T seeded monthly log excess returns, mean + sd·z with z from normalRng(seed), and the Bayesian and plug-in
 * weights of an investor who has seen the first T' of them, for T' = 12, …, T. The plug-in weight scatters around
 * the true weight with the sampling error of μ̂; the Bayesian weight sits below it in size while V_T = 1/T is large,
 * and both converge to the true weight. Caps of JKP_WEIGHT_CAPS.
 */
export function seededSampleLength(seed: number, params: SeededWorld, T: number): SampleLengthPath {
  const { mean, sd, gamma, horizon = 1, prior = { mean: [0], precision: [[0]], shape: 0, scale: 0 } } = params;
  requireFinite([seed, mean, sd], 'seededSampleLength');
  if (!(sd > 0)) throw new RangeError('seededSampleLength: sd must be positive');
  requireCount(T, 12, 'T', 'seededSampleLength');
  const z = normalRng(seed);
  const returns = Array.from({ length: T }, () => mean + sd * z());
  const path: SampleLengthPath = {
    returns, sampleLengths: [], bayesian: [], plugIn: [],
    trueWeight: powerUtilityWeight({ mean, scale: sd, degrees: Infinity, meanVariance: 0 }, gamma, horizon),
  };
  for (let n = 12; n <= T; n++) {
    const { belief, plugIn } = iidPredictive(prior, returns.slice(0, n));
    path.sampleLengths.push(n);
    path.bayesian.push(powerUtilityWeight(belief, gamma, horizon));
    path.plugIn.push(powerUtilityWeight(plugIn, gamma, horizon));
  }
  return path;
}
