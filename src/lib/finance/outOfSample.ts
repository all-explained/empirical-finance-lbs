import { getColumn, type ColumnName, type Series } from '../data/series';
import { cdf } from '../math/normal';
import { normalRng } from '../math/rng';
import { ols } from '../stats/ols';
import { arithmeticMean, sampleVariance } from './returns';

export type GoyalWelchPredictorName =
  | 'dp' | 'dy' | 'ep' | 'de' | 'bm' | 'ntis' | 'tbl' | 'lty' | 'tms' | 'dfy' | 'infl' | 'svar';

export interface GoyalWelchPredictors {
  dates: string[];
  r: number[];
  predictors: Record<GoyalWelchPredictorName, (number | null)[]> & { cay?: (number | null)[] };
}

function requireFinite(values: readonly number[]): void {
  if (!values.every(Number.isFinite)) throw new RangeError('Expected finite numbers');
}

function requireSameLength(...arrays: readonly (readonly number[])[]): void {
  if (arrays.some((values) => values.length !== arrays[0].length)) {
    throw new RangeError('Inputs must have equal lengths');
  }
  arrays.forEach(requireFinite);
}

function logRatio(numerator: number | null | undefined, denominator: number | null | undefined): number | null {
  if (numerator == null || denominator == null) return null;
  if (numerator <= 0 || denominator <= 0) throw new RangeError('Log ratio needs positive inputs');
  return Math.log(numerator) - Math.log(denominator);
}

function difference(a: number | null, b: number | null): number | null {
  return a == null || b == null ? null : a - b;
}

/** Goyal & Welch (2008, RFS 21, pp. 1457–1460) predictors, one row per period with a return.
 * Rows are the periods where CRSP_SPvw and Rfree exist (1926–2025 at both frequencies).
 * r[t] = log(1 + CRSP_SPvw[t]) - log(1 + Rfree[t]) is the log excess return earned DURING
 * period t, as in goyalWelchAnnualPredictors. Every predictor value at t is known at the end
 * of period t, so predictors.x[t] forecasts r[t+1], never r[t]. Definitions (p. 1457–1459):
 * dp = log D12 - log Index; dy = log D12 - log Index of the previous source period;
 * ep = log E12 - log Index; de = log D12 - log E12; bm = b/m (the source already uses
 * book value of an earlier year end, p. 1458); ntis, tbl, lty and svar are source columns;
 * tms = lty - tbl; dfy = BAA - AAA. Monthly inflation is released in the following month,
 * so monthly infl[t] is the source value of period t - 1 (p. 1459). The paper states this lag
 * for monthly regressions only, so annual infl[t] is the source value of year t.
 * cay (annual only) is the source column; p. 1460 notes that the Lettau–Ludvigson cay uses
 * full-sample coefficients, so it has look-ahead bias. Source gaps stay null.
 */
export function goyalWelchPredictors(series: Series<'goyal-welch-annual'>, frequency: 'annual'): GoyalWelchPredictors;
export function goyalWelchPredictors(series: Series<'goyal-welch-monthly'>, frequency: 'monthly'): GoyalWelchPredictors;
export function goyalWelchPredictors(
  series: Series<'goyal-welch-annual'> | Series<'goyal-welch-monthly'>, frequency: 'annual' | 'monthly',
): GoyalWelchPredictors {
  if (series.frequency !== frequency) throw new RangeError(`Expected ${frequency} data, got ${series.frequency}`);
  // Both ids share these columns; the cast only widens the column-name type.
  const column = (name: ColumnName<'goyal-welch-monthly'>) =>
    getColumn(series as Series<'goyal-welch-monthly'>, name);
  const price = column('Index');
  const dividend = column('D12');
  const earnings = column('E12');
  const market = column('CRSP_SPvw');
  const riskFree = column('Rfree');
  const tbl = column('tbl');
  const lty = column('lty');
  const AAA = column('AAA');
  const BAA = column('BAA');
  const bm = column('b/m');
  const ntis = column('ntis');
  const infl = column('infl');
  const svar = column('svar');
  const cay = frequency === 'annual' ? getColumn(series as Series<'goyal-welch-annual'>, 'cay') : null;

  const result: GoyalWelchPredictors = {
    dates: [], r: [],
    predictors: {
      dp: [], dy: [], ep: [], de: [], bm: [], ntis: [], tbl: [], lty: [], tms: [], dfy: [], infl: [], svar: [],
      ...(cay ? { cay: [] } : {}),
    },
  };
  const { predictors } = result;
  series.rows.forEach(([date], t) => {
    const m = market[t];
    const rf = riskFree[t];
    if (m == null || rf == null) return;
    requireFinite([m, rf]);
    if (m <= -1 || rf <= -1) throw new RangeError(`Invalid log input at ${date}`);
    result.dates.push(date);
    result.r.push(Math.log1p(m) - Math.log1p(rf));
    predictors.dp.push(logRatio(dividend[t], price[t]));
    predictors.dy.push(t > 0 ? logRatio(dividend[t], price[t - 1]) : null);
    predictors.ep.push(logRatio(earnings[t], price[t]));
    predictors.de.push(logRatio(dividend[t], earnings[t]));
    predictors.bm.push(bm[t]);
    predictors.ntis.push(ntis[t]);
    predictors.tbl.push(tbl[t]);
    predictors.lty.push(lty[t]);
    predictors.tms.push(difference(lty[t], tbl[t]));
    predictors.dfy.push(difference(BAA[t], AAA[t]));
    predictors.infl.push(frequency === 'monthly' ? (t > 0 ? infl[t - 1] : null) : infl[t]);
    predictors.svar.push(svar[t]);
    if (cay) predictors.cay!.push(cay[t]);
  });
  return result;
}

export interface ExpandingOptions {
  /** Number of (x[s], r[s+1]) pairs in the first estimation window. */
  minWindow: number;
  /** +1 or -1: use the historical mean when the estimated slope has the other sign. */
  expectedSign?: 1 | -1;
  /** Replace a negative forecast by zero, after the sign restriction. */
  floorAtZero?: boolean;
}

/** The two rules of ExpandingOptions applied to one forecast: the mean when the slope has the wrong sign,
 * then zero for a negative forecast.
 */
export function restrictedForecast(
  forecast: number, mean: number, slope: number, expectedSign?: 1 | -1, floorAtZero = false,
): number {
  const signed = expectedSign !== undefined && slope * expectedSign < 0 ? mean : forecast;
  return floorAtZero ? Math.max(signed, 0) : signed;
}

export interface ExpandingForecasts {
  /** Position in r of each forecast return, so dates[index[i]] is the forecast period. */
  index: number[];
  actual: number[];
  forecast: number[];
  benchmark: number[];
  /** Unrestricted OLS slope of each window. */
  slope: number[];
}

/** Real-time forecasts from expanding windows; x[t] predicts r[t+1], equally spaced and finite.
 * At date t >= minWindow, OLS of r[s+1] on x[s] for s < t uses only data known at t; the
 * forecast of r[t+1] is a + b x[t]. The benchmark is the mean of the same r[1..t]. r[0] is unused.
 */
export function expandingForecasts(
  r: readonly number[], x: readonly number[], options: ExpandingOptions,
): ExpandingForecasts {
  const { minWindow, expectedSign, floorAtZero = false } = options;
  requireSameLength(r, x);
  // OLS with an intercept needs three pairs for positive residual degrees of freedom.
  if (!Number.isSafeInteger(minWindow) || minWindow < 3) throw new RangeError('minWindow must be an integer >= 3');
  if (expectedSign !== undefined && expectedSign !== 1 && expectedSign !== -1) {
    throw new RangeError('expectedSign must be 1 or -1');
  }
  const out: ExpandingForecasts = { index: [], actual: [], forecast: [], benchmark: [], slope: [] };
  for (let t = minWindow; t + 1 < r.length; t++) {
    const y = r.slice(1, t + 1);
    const fit = ols(y, [x.slice(0, t)]);
    const [a, b] = fit.coefficients;
    const mean = arithmeticMean(y);
    const forecast = restrictedForecast(a + b * x[t], mean, b, expectedSign, floorAtZero);
    out.index.push(t + 1);
    out.actual.push(r[t + 1]);
    out.forecast.push(forecast);
    out.benchmark.push(mean);
    out.slope.push(b);
  }
  return out;
}

/** R²_OS = 1 - Σ(r - r̂)² / Σ(r - r̄)²; NaN when the benchmark has zero squared error. */
export function oosR2(actual: readonly number[], forecast: readonly number[], benchmark: readonly number[]): number {
  requireSameLength(actual, forecast, benchmark);
  let model = 0;
  let mean = 0;
  actual.forEach((value, t) => {
    model += (value - forecast[t]) ** 2;
    mean += (value - benchmark[t]) ** 2;
  });
  return mean === 0 ? NaN : 1 - model / mean;
}

/** Running Σ[(r - r̄)² - (r - r̂)²]: a rising line means the predictor beats the historical mean. */
export function cumulativeSquaredErrorDifference(
  actual: readonly number[], forecast: readonly number[], benchmark: readonly number[],
): number[] {
  requireSameLength(actual, forecast, benchmark);
  let sum = 0;
  return actual.map((value, t) => (sum += (value - benchmark[t]) ** 2 - (value - forecast[t]) ** 2));
}

export interface WindowForecast {
  /** Pairs (x[s], r[s+1]) in the window, s = 0, …, t − 1: there are t of them. */
  pairs: number;
  /** x̄_t, the mean of x[0..t−1]. */
  xMean: number;
  /** r̄_t, the mean of r[1..t]: the benchmark forecast of r[t+1]. */
  rMean: number;
  /** S_xx,t = Σ(x_s − x̄_t)² and S_xy,t = Σ(x_s − x̄_t)(r_{s+1} − r̄_t) over the window. */
  sxx: number;
  sxy: number;
  /** OLS b̂_t = S_xy/S_xx and â_t = r̄_t − b̂_t x̄_t. */
  slope: number;
  intercept: number;
  /** â_t + b̂_t x[t], the forecast of r[t+1]. */
  forecast: number;
  /** forecast − r̄_t = b̂_t (x[t] − x̄_t). */
  gap: number;
  /** lev_t = (x[t] − x̄_t)² / S_xx,t: the variance of the gap under no predictability, in units of σ². */
  leverage: number;
}

/** The expanding-window regression behind one forecast of expandingForecasts, with its pieces: x[t] predicts r[t+1]. */
export function windowForecast(r: readonly number[], x: readonly number[], t: number): WindowForecast {
  requireSameLength(r, x);
  if (!Number.isSafeInteger(t) || t < 3 || t >= r.length) throw new RangeError('t must be an integer in [3, length − 1]');
  const y = r.slice(1, t + 1);
  const xs = x.slice(0, t);
  const xMean = arithmeticMean(xs);
  const rMean = arithmeticMean(y);
  let sxx = 0;
  let sxy = 0;
  xs.forEach((value, s) => {
    sxx += (value - xMean) ** 2;
    sxy += (value - xMean) * (y[s] - rMean);
  });
  const slope = sxy / sxx;
  const intercept = rMean - slope * xMean;
  const gap = slope * (x[t] - xMean);
  return {
    pairs: t, xMean, rMean, sxx, sxy, slope, intercept,
    forecast: intercept + slope * x[t], gap, leverage: (x[t] - xMean) ** 2 / sxx,
  };
}

export interface GainParts {
  /** ê0 = r − r̄, the mean's forecast error. */
  meanError: number[];
  /** ê1 = r − r̂, the model's forecast error. */
  modelError: number[];
  /** ê0² − ê1², the model's gain of each date: reward − penalty. */
  gain: number[];
  /** 2 ê0 (r̂ − r̄): the Clark–West term cw_t. */
  reward: number[];
  /** (r̂ − r̄)², never negative. */
  penalty: number[];
}

/** Each date's squared-error gain over the mean, split as ê0² − ê1² = 2ê0(r̂ − r̄) − (r̂ − r̄)². */
export function squaredErrorGainParts(
  actual: readonly number[], forecast: readonly number[], benchmark: readonly number[],
): GainParts {
  requireSameLength(actual, forecast, benchmark);
  const out: GainParts = { meanError: [], modelError: [], gain: [], reward: [], penalty: [] };
  actual.forEach((value, t) => {
    const e0 = value - benchmark[t];
    const e1 = value - forecast[t];
    const gap = forecast[t] - benchmark[t];
    out.meanError.push(e0);
    out.modelError.push(e1);
    out.gain.push(e0 * e0 - e1 * e1);
    out.reward.push(2 * e0 * gap);
    out.penalty.push(gap * gap);
  });
  return out;
}

/** R²_OS that no predictability implies with the predictor path held fixed: −Σ lev_t / Σ(1 + 1/t),
 * the ratio of the expected gain to the expected squared error of the mean. A ratio of expectations,
 * not the expectation of the ratio, so it is an approximation. pairs[i] is the window size t of date i.
 */
export function nullOosR2(leverage: readonly number[], pairs: readonly number[]): number {
  requireSameLength(leverage, pairs);
  if (pairs.some((t) => !(t > 0))) throw new RangeError('Window sizes must be positive');
  const penalty = leverage.reduce((sum, v) => sum + v, 0);
  const meanError = pairs.reduce((sum, t) => sum + 1 + 1 / t, 0);
  return -penalty / meanError;
}

export interface RaceSimulationOptions {
  /** The predictor path, held fixed in every history; x[t] predicts r[t+1]. */
  x: readonly number[];
  /** True intercept and slope: r[t+1] = intercept + slope x[t] + sigma z. */
  intercept: number;
  slope: number;
  sigma: number;
  minWindow: number;
  /** Score the forecasts of r[i] with i >= firstScored. */
  firstScored: number;
  histories: number;
  seed: number;
}

/** R²_OS and the Clark–West statistic of expanding-window races on simulated returns with a known slope.
 * The predictor is the same fixed path in every history (strictly exogenous: no Stambaugh bias), the
 * shocks are independent normals from normalRng(seed), drawn history by history and date by date.
 * Each window's OLS uses running sums, and agrees with expandingForecasts on the same returns.
 */
export function simulateOosRaces(options: RaceSimulationOptions): { r2: number[]; clarkWest: number[] } {
  const { x, intercept, slope, sigma, minWindow, firstScored, histories, seed } = options;
  requireFinite([...x, intercept, slope, sigma]);
  if (!(sigma > 0)) throw new RangeError('sigma must be positive');
  if (!Number.isSafeInteger(minWindow) || minWindow < 3) throw new RangeError('minWindow must be an integer >= 3');
  if (!Number.isSafeInteger(histories) || histories < 1) throw new RangeError('histories must be a positive integer');
  if (firstScored <= minWindow || firstScored >= x.length) throw new RangeError('firstScored must leave forecasts to score');
  const z = normalRng(seed);
  const n = x.length;
  const r = new Array<number>(n).fill(0);
  const out = { r2: [] as number[], clarkWest: [] as number[] };
  for (let h = 0; h < histories; h++) {
    for (let t = 1; t < n; t++) r[t] = intercept + slope * x[t - 1] + sigma * z();
    let sx = 0;
    let sy = 0;
    let sxx = 0;
    let sxy = 0;
    const actual: number[] = [];
    const forecast: number[] = [];
    const benchmark: number[] = [];
    for (let t = 0; t + 1 < n; t++) {
      if (t >= minWindow && t + 1 >= firstScored) {
        const xMean = sx / t;
        const rMean = sy / t;
        const b = (sxy - sx * sy / t) / (sxx - sx * sx / t);
        actual.push(r[t + 1]);
        forecast.push(rMean + b * (x[t] - xMean));
        benchmark.push(rMean);
      }
      // Add the pair (x[t], r[t+1]): it is known at t + 1, for the next forecast.
      sx += x[t];
      sy += r[t + 1];
      sxx += x[t] * x[t];
      sxy += x[t] * r[t + 1];
    }
    out.r2.push(oosR2(actual, forecast, benchmark));
    out.clarkWest.push(clarkWest(actual, forecast, benchmark).statistic);
  }
  return out;
}

/** Clark & West (2007): t-statistic of the mean of f = (r - r̄)² - [(r - r̂)² - (r̄ - r̂)²],
 * with the n - 1 sample variance, and its one-sided normal p-value (H1: the model forecasts better).
 * When every f is zero (the forecast always equals the benchmark), statistic 0 and p-value 0.5.
 */
export function clarkWest(
  actual: readonly number[], forecast: readonly number[], benchmark: readonly number[],
): { statistic: number; pValue: number } {
  requireSameLength(actual, forecast, benchmark);
  const f = actual.map((value, t) =>
    (value - benchmark[t]) ** 2 - ((value - forecast[t]) ** 2 - (benchmark[t] - forecast[t]) ** 2));
  const mean = arithmeticMean(f);
  const variance = sampleVariance(f);
  const statistic = mean === 0 && variance === 0 ? 0 : mean / Math.sqrt(variance / f.length);
  return { statistic, pValue: 1 - cdf(statistic) };
}

function requireBounds(bounds: readonly [number, number]): void {
  requireFinite(bounds);
  if (bounds[0] > bounds[1]) throw new RangeError('Lower bound must not exceed upper bound');
}

/** Mean–variance weight r̂ / (γ σ̂²) on the risky asset, clipped to bounds.
 * γ = 3 and bounds [0, 1.5] (no short sales, at most 50% leverage) are teaching choices.
 */
export function meanVarianceWeight(
  forecast: number, variance: number, gamma = 3, bounds: readonly [number, number] = [0, 1.5],
): number {
  requireFinite([forecast, variance, gamma]);
  requireBounds(bounds);
  if (variance <= 0 || gamma <= 0) throw new RangeError('Variance and gamma must be positive');
  return Math.min(Math.max(forecast / (gamma * variance), bounds[0]), bounds[1]);
}

export interface CertaintyEquivalentOptions {
  /** Teaching default 3. */
  gamma?: number;
  /** Teaching default [0, 1.5]. */
  bounds?: readonly [number, number];
  periodsPerYear: number;
}

/** Annualised gain periodsPerYear × (ū_model - ū_mean), with ū = mean - (γ/2) var (n - 1) of the
 * portfolio excess returns w_t × actual_t. Each w_t uses the forecast and variance[t] known before
 * period t. actual should be the excess return the investor earns: a simple excess return makes
 * w × actual exact, a log excess return makes it an approximation.
 */
export function certaintyEquivalentGain(
  actual: readonly number[], forecast: readonly number[], benchmark: readonly number[],
  variance: readonly number[], options: CertaintyEquivalentOptions,
): number {
  const { gamma = 3, bounds = [0, 1.5], periodsPerYear } = options;
  requireSameLength(actual, forecast, benchmark, variance);
  if (!(periodsPerYear > 0)) throw new RangeError('periodsPerYear must be positive');
  const utility = (signal: readonly number[]) => meanVarianceUtility(actual, signal, variance, gamma, bounds).utility;
  return periodsPerYear * (utility(forecast) - utility(benchmark));
}

export interface MeanVarianceUtility {
  /** w_t = r̂_t / (γ σ̂²_t), clipped to the bounds. */
  weights: number[];
  /** Mean and sample variance (n − 1) of the portfolio excess returns w_t × actual_t. */
  mean: number;
  variance: number;
  /** ū = mean − (γ/2) variance, per period. */
  utility: number;
}

/** The realised mean–variance utility of the investor who holds meanVarianceWeight(signal[t], variance[t]). */
export function meanVarianceUtility(
  actual: readonly number[], signal: readonly number[], variance: readonly number[],
  gamma = 3, bounds: readonly [number, number] = [0, 1.5],
): MeanVarianceUtility {
  requireSameLength(actual, signal, variance);
  const weights = signal.map((value, t) => meanVarianceWeight(value, variance[t], gamma, bounds));
  const portfolio = actual.map((value, t) => weights[t] * value);
  const mean = arithmeticMean(portfolio);
  const v = sampleVariance(portfolio);
  return { weights, mean, variance: v, utility: mean - gamma / 2 * v };
}
