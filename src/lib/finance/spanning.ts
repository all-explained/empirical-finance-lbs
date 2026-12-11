/**
 * Spanning regressions for Chapter 45: do macro variables forecast bond excess returns beyond the yield curve? The
 * regressions, Bauer and Hamilton's bootstrap under the spanning null, a seeded world whose macro persistence the
 * reader moves, and an affine model with a hidden factor.
 *
 * Sources. Bauer and Hamilton (2018), "Robust bond risk premia", Review of Financial Studies 31(2); pages are those of
 * the working-paper pdf (FRBSF Working Paper 2015-15, May 2017). Duffee (2011), "Information in (and not in) the term
 * structure", Review of Financial Studies 24(9); pages are those of the January 2011 pdf.
 *
 * The spanning hypothesis (Bauer and Hamilton, pdf p. 7): yields are a function of the information investors price
 * with; when the function can be inverted, that information is a function of yields, so the yield curve holds
 * everything that forecasts returns. In an affine model y_t = 𝒜 + ℬx_t, and x_t = (Q'ℬ)^{-1}Q'(y_t - 𝒜) for yield
 * weights Q with Q'ℬ invertible (Duffee, eqs. 12–13, pdf pp. 7–8). It can fail when yields depend on more than three factors, when measurement error hides a
 * factor whose effects on yields nearly cancel, or when expectations are learned (Bauer and Hamilton, pdf p. 8).
 *
 * The regression (Bauer and Hamilton, eq. 1, pdf p. 8), in the symbols of docs/STYLE_GUIDE.md §3:
 *   rx^(n)_{t+1} = a + b_PC' PC_t + b_mac' mac_t + ε_{t+1},  null b_mac = 0,
 * with PC_t the first three principal components of yield levels (their x_{1t}), mac_t the macro predictors (their
 * x_{2t}) and b_PC, b_mac their β_1, β_2. Persistent predictors and overlapping returns make the usual standard errors
 * too small, so the test rejects too often (pdf pp. 9–16), and they inflate the R² gain ΔR² = R²_{PC,mac} - R²_PC under
 * the null (eq. 13, pdf p. 16).
 *
 * Units: annual holding periods on monthly observations, decimal log rates, as Part XI. Standard errors are
 * Hansen–Hodrick with 12 lags by default, as in `bondRiskPremia.ts`; Bauer and Hamilton's Table 3 uses Newey–West
 * with 18 lags (pdf p. 40), which `errors: 'newey-west'` gives. Limit: lags count rows, so across a month the curve
 * skips they reach one month further back than their number says.
 */
import { getColumn, type Series } from '../data/series';
import { chiSquareSurvival } from '../math/distributions';
import { solve, symmetricEigen, symmetricPower } from '../math/linalg';
import { mulberry32, normalRng } from '../math/rng';
import { ols, type OLSOptions } from '../stats/ols';
import { pca, scores } from '../stats/pca';
import { quantile } from '../stats/stambaugh';
import { fitVAR1, type VAR1Fit } from '../stats/var';
import {
  expectedExcessReturn, invertState, simulateAffine, twoFactorModel, type AffineModel,
} from './affine';
import type { MonthRange, NamedRange } from './bondRiskPremia';
import { holdingReturns, type YieldCurve } from './bonds';

/** A one-year excess return: the 2-, 5- or 10-year bond, or rx^avg_{t+1}, the mean over the 2- to 10-year bonds. */
export type SpanningMaturity = 2 | 5 | 10 | 'avg';

/** The maturities of `SpanningInputs.rx`. */
const MATURITIES = [2, 5, 10] as const;
/** rx^avg_{t+1} averages the 2- to 10-year bonds, as Bauer and Hamilton's Table 2 (pdf p. 39). */
const AVERAGE_MATURITIES = [2, 3, 4, 5, 6, 7, 8, 9, 10];
/** The yields whose principal components are PC_t: y^(1), …, y^(10), every yield the returns use. */
const YIELD_MATURITIES = 10;
const COMPONENTS = 3;
const HORIZON = 12;

/** Months since year 0 of an ISO date, so 2000-12-29 and 2000-12-01 are the same month. */
function month(date: string): number {
  return Number(date.slice(0, 4)) * 12 + Number(date.slice(5, 7)) - 1;
}

function checkRange(range: MonthRange): void {
  if (!/^\d{4}-\d{2}$/.test(range.first) || !/^\d{4}-\d{2}$/.test(range.last) || range.first > range.last) {
    throw new RangeError('A range is two months YYYY-MM, the first not after the last');
  }
}

function column(rows: readonly (readonly number[])[], j: number): number[] {
  return rows.map((row) => row[j]);
}

function mean(values: readonly number[]): number {
  return values.reduce((sum, v) => sum + v, 0) / values.length;
}

export interface MacroPredictors {
  /** First day of month t. */
  dates: string[];
  /** gro_t: the three-month average of the Chicago Fed National Activity Index, in its units (0 = trend growth). */
  gro: number[];
  /** infl_t: twelve-month CPI inflation, log CPI_t - log CPI_{t-12}, decimal. */
  infl: number[];
}

/**
 * The two macro predictors of Bauer and Hamilton's Section 3 (pdf p. 20), who follow Joslin, Priebsch and Singleton
 * (2014): growth gro_t, the three-month moving average of CFNAI (the data task kept CFNAI, so the fallback of
 * twelve-month industrial production growth, as Duffee uses smoothed, pdf p. 40, is not needed), and inflation
 * infl_t. Their inflation is the Blue Chip survey forecast of CPI inflation over the next year, which is not public;
 * ours is realised twelve-month CPI inflation. A month is left out unless the file has it, the two months before it
 * and the month a year before it; so the first month is 1968-03, and the file's missing 2025-10 also drops 2025-11
 * and 2025-12.
 */
export function macroPredictors(series: Series<'fred-macro-monthly'>): MacroPredictors {
  const cpi = getColumn(series, 'CPIAUCSL');
  const cfnai = getColumn(series, 'CFNAI');
  const row = new Map(series.rows.map(([date], t) => [month(date), t]));
  const value = (values: readonly (number | null)[], m: number) => {
    const t = row.get(m);
    return t === undefined ? NaN : values[t] ?? NaN;
  };
  const out: MacroPredictors = { dates: [], gro: [], infl: [] };
  for (const [date] of series.rows) {
    const m = month(date);
    const gro = (value(cfnai, m) + value(cfnai, m - 1) + value(cfnai, m - 2)) / 3;
    const infl = Math.log(value(cpi, m)) - Math.log(value(cpi, m - HORIZON));
    if (Number.isFinite(gro) && Number.isFinite(infl)) {
      out.dates.push(date);
      out.gro.push(gro);
      out.infl.push(infl);
    }
  }
  return out;
}

/**
 * The named ranges of t. The full sample starts with the GSW file in 1985-11 and ends in 2025-09, the last t whose
 * return ends on the committed curve; Bauer and Hamilton's sample is 1985-01 to 2007-12 for t, with returns to
 * 2008-12 (pdf p. 20, footnote 30), so the second range is the months we share with it. Stating the last month keeps
 * the ranges, and the pinned tests, fixed when the data are extended.
 */
export const spanningRanges: readonly NamedRange[] = [
  { name: 'Full sample', first: '1985-11', last: '2025-09' },
  { name: 'Shared with Bauer–Hamilton', first: '1985-11', last: '2007-12' },
];

/** PC_t and mac_t in every curve month of the range, also those whose return is missing: the sample of the VARs. */
export interface SpanningPredictors {
  dates: string[];
  pc: number[][];
  mac: number[][];
}

export interface SpanningInputs {
  /** The curve's date in each month t of the regressions. */
  dates: string[];
  /** T × 3: PC_t, level, slope and curvature. */
  pc: number[][];
  /** T × 2: mac_t = [gro_t, infl_t]. */
  mac: number[][];
  /** T × 3: rx^(n)_{t+1} for n = 2, 5 and 10. */
  rx: number[][];
  /** rx^avg_{t+1}, the mean of rx^(n)_{t+1} over n = 2, …, 10. */
  rxAvg: number[];
  /** The predictors the bootstrap fits its VARs to. */
  predictors: SpanningPredictors;
  /** q_1, q_2, q_3: the loadings of the components on y^(1), …, y^(10). */
  loadings: number[][];
  /** The mean of each yield over the window; y^(m)_t ≈ mean_m + Σ_k q_{k,m} PC_{k,t}. */
  yieldMean: number[];
  /** Standard deviation of the fitting errors y^(m)_t - mean_m - Σ_k q_{k,m} PC_{k,t}, pooled over maturities and months. */
  fittingError: number;
}

export interface SpanningInputOptions {
  /** The months t. Default: the full sample. */
  range?: MonthRange;
}

/**
 * The regression data for each month t in the range whose month twelve months later is on the curve: PC_t, mac_t, the
 * one-year excess returns of the 2-, 5- and 10-year bonds from `holdingReturns`, and rx^avg_{t+1}. The components
 * come from `pca` on y^(1), …, y^(10) over the window, every curve month from the first t to twelve months after
 * the last: the yields the returns use, which the bootstrap rebuilds from the components.
 */
export function spanningInputs(curve: YieldCurve, macro: MacroPredictors, options: SpanningInputOptions = {}): SpanningInputs {
  const range = options.range ?? spanningRanges[0];
  checkRange(range);
  if (curve.maturities.length < YIELD_MATURITIES) throw new RangeError('spanningInputs: the curve needs maturities 1 to 10');
  const [first, last] = [month(`${range.first}-01`), month(`${range.last}-01`)];
  const window = curve.dates.flatMap((date, t) => (month(date) >= first && month(date) <= last + HORIZON ? [t] : []));
  const yields = window.map((t) => curve.y[t].slice(0, YIELD_MATURITIES));
  const fit = pca(yields);
  const loadings = fit.loadings.slice(0, COMPONENTS);
  const pcOf = new Map(scores(yields, fit, COMPONENTS).map((s, i) => [curve.dates[window[i]], s]));
  const errors = yields.flatMap((row, i) => {
    const s = pcOf.get(curve.dates[window[i]]) as number[];
    return row.map((y, m) => y - fit.mean[m] - s.reduce((sum, sk, k) => sum + loadings[k][m] * sk, 0));
  });
  const macroRow = new Map(macro.dates.map((date, i) => [month(date), i]));
  const macOf = (date: string) => {
    const i = macroRow.get(month(date));
    if (i === undefined) throw new RangeError(`spanningInputs: no macro predictors in the month of ${date}`);
    return [macro.gro[i], macro.infl[i]];
  };
  const months = window.map((t) => curve.dates[t]).filter((date) => month(date) <= last);
  const inRange = ({ date }: { date: string }) => date.slice(0, 7) >= range.first && date.slice(0, 7) <= range.last;
  const returns = AVERAGE_MATURITIES.map((n) => holdingReturns(curve, n).filter(inRange));
  const dates = returns[0].map(({ date }) => date);
  const rxOf = (n: number, t: number) => returns[n - 2][t].rx;
  return {
    dates,
    pc: dates.map((date) => pcOf.get(date) as number[]),
    mac: dates.map(macOf),
    rx: dates.map((_, t) => MATURITIES.map((n) => rxOf(n, t))),
    rxAvg: dates.map((_, t) => mean(AVERAGE_MATURITIES.map((n) => rxOf(n, t)))),
    predictors: { dates: months, pc: months.map((date) => pcOf.get(date) as number[]), mac: months.map(macOf) },
    loadings,
    yieldMean: fit.mean,
    fittingError: Math.sqrt(errors.reduce((sum, e) => sum + e * e, 0) / (errors.length - 1)),
  };
}

function excessReturns(inputs: SpanningInputs, n: SpanningMaturity): number[] {
  if (n === 'avg') return inputs.rxAvg;
  const j = MATURITIES.indexOf(n);
  if (j < 0) throw new RangeError('The maturity is 2, 5, 10 or avg');
  return column(inputs.rx, j);
}

export interface SpanningOptions {
  /** Hansen–Hodrick (default) or Newey–West. */
  errors?: 'hansen-hodrick' | 'newey-west';
  /** Defaults to 12 for Hansen–Hodrick and 18 for Newey–West. */
  lags?: number;
}

function olsOptions({ errors = 'hansen-hodrick', lags }: SpanningOptions): OLSOptions {
  return { errors, lags: lags ?? (errors === 'hansen-hodrick' ? 12 : 18) };
}

/** Wald statistic b'V^{-1}b for the last k slopes b and their covariance V; NaN when V is not positive definite. */
function waldStatistic(coefficients: readonly number[], covariance: readonly (readonly number[])[], k: number): number {
  const first = coefficients.length - k;
  const b = coefficients.slice(first);
  const V = covariance.slice(first).map((row) => row.slice(first));
  const { values } = symmetricEigen(V);
  if (!(values[values.length - 1] > 0)) return NaN;
  const Vb = solve(V, b);
  return b.reduce((sum, bi, i) => sum + bi * Vb[i], 0);
}

function dot(a: readonly number[], b: readonly number[]): number {
  let sum = 0;
  for (let t = 0; t < a.length; t++) sum += a[t] * b[t];
  return sum;
}

/**
 * ΔR² from adding the columns `added` to a regression of y on a constant and the columns `base`, by the
 * Frisch–Waugh–Lovell theorem: with u and U the residuals of y and of each added column on [1, base],
 * ΔR² = u'U (U'U)^{-1} U'u / Σ_t (y_t - ȳ)². It equals the difference of the two `ols` R² (the tests check this)
 * through two small normal-equation solves, which lets the samplers skip a second `ols` call per sample.
 */
function r2Gain(y: readonly number[], base: readonly (readonly number[])[], added: readonly (readonly number[])[]): number {
  const X = [y.map(() => 1), ...base];
  const gram = X.map((a) => X.map((b) => dot(a, b)));
  const residual = (v: readonly number[]) => {
    const c = solve(gram, X.map((a) => dot(a, v)));
    return v.map((vt, t) => X.reduce((s, x, j) => s - c[j] * x[t], vt));
  };
  const e = residual(y);
  const Z = added.map(residual);
  const Ze = Z.map((a) => dot(a, e));
  const c = solve(Z.map((a) => Z.map((b) => dot(a, b))), Ze);
  const yBar = mean(y);
  return dot(c, Ze) / y.reduce((s, v) => s + (v - yBar) ** 2, 0);
}

interface Statistics {
  r2Gain: number;
  wald: number;
}

/** ΔR² and the Wald statistic of one sample. */
function statistics(y: readonly number[], pc: readonly (readonly number[])[], mac: readonly (readonly number[])[], options: OLSOptions): Statistics {
  const pcColumns = [0, 1, 2].map((k) => column(pc, k));
  const macColumns = mac[0].map((_, k) => column(mac, k));
  const withMacro = ols(y, [...pcColumns, ...macColumns], options);
  return { r2Gain: r2Gain(y, pcColumns, macColumns), wald: waldStatistic(withMacro.coefficients, withMacro.covariance, macColumns.length) };
}

export interface SpanningFit {
  /** [a, b_PC (3)] or [a, b_PC (3), b_mac (2)]. */
  coefficients: number[];
  standardErrors: number[];
  r2: number;
  adjR2: number;
}

export interface SpanningRegression {
  n: SpanningMaturity;
  nobs: number;
  /** rx on a constant and PC_t. */
  components: SpanningFit;
  /** rx on a constant, PC_t and mac_t. */
  withMacro: SpanningFit;
  /** b_mac' V^{-1} b_mac with V the robust covariance of b_mac; NaN when V is not positive definite. */
  wald: number;
  /** P(χ²_2 > wald): the asymptotic p-value. */
  waldPValue: number;
  /** ΔR² = R²_{PC,mac} - R²_PC. */
  r2Gain: number;
  /** ΔR²_adj, the gain in adjusted R², the statistic of Bauer and Hamilton's Table 2 (pdf p. 39). */
  adjR2Gain: number;
}

/**
 * Bauer and Hamilton's eq. (1) (pdf p. 8) for the excess return of maturity n, with and without mac_t: the slopes,
 * their standard errors, both R² and adjusted R², the gain, and the Wald test of b_mac = 0 against χ²_2.
 */
export function spanningRegression(inputs: SpanningInputs, n: SpanningMaturity, options: SpanningOptions = {}): SpanningRegression {
  const y = excessReturns(inputs, n);
  const opts = olsOptions(options);
  const pcColumns = [0, 1, 2].map((k) => column(inputs.pc, k));
  const macColumns = [0, 1].map((k) => column(inputs.mac, k));
  const fits = [ols(y, pcColumns, opts), ols(y, [...pcColumns, ...macColumns], opts)];
  const [components, withMacro] = fits.map(({ coefficients, standardErrors, r2, adjR2 }) => ({ coefficients, standardErrors, r2, adjR2 }));
  const wald = waldStatistic(fits[1].coefficients, fits[1].covariance, 2);
  return {
    n, nobs: y.length, components, withMacro, wald, waldPValue: chiSquareSurvival(wald, 2),
    r2Gain: withMacro.r2 - components.r2, adjR2Gain: withMacro.adjR2 - components.adjR2,
  };
}

/**
 * The default number of bootstrap samples. Bauer and Hamilton draw 5000 (pdf p. 17); 1000 keeps the Monte Carlo
 * error of a bootstrap p-value near 0.05 below 0.007. One call takes about 1.9 s on the full sample and 0.9 s on
 * the shared one (Apple-silicon MacBook, one core).
 */
export const DEFAULT_BOOTSTRAP_SAMPLES = 1000;

export interface BootstrapOptions extends SpanningOptions {
  /** Number of bootstrap samples. Default `DEFAULT_BOOTSTRAP_SAMPLES`. */
  samples?: number;
}

export interface SpanningBootstrap {
  samples: number;
  /** ΔR² and the Wald statistic in the data. */
  r2Gain: number;
  wald: number;
  /** ΔR̃²_i and the Wald statistic of each bootstrap sample i; a Wald statistic is NaN when its V is not positive definite. */
  r2Gains: number[];
  walds: number[];
  /** Share of samples at or above the data's ΔR² and Wald statistic: the bootstrap p-values. */
  r2GainPValue: number;
  waldPValue: number;
  /** 95th percentiles of the bootstrap distributions: the bootstrap 5% critical values. */
  r2GainCritical: number;
  waldCritical: number;
  /** Share of samples in which the asymptotic Wald test rejects at 5%: its true size under the null. */
  asymptoticSize: number;
}

/** The residuals s_t - c - A s_{t-1} of a VAR(1) fitted to the rows of `series`, for t = 1, …, T - 1. */
function varResiduals(series: readonly (readonly number[])[], fit: VAR1Fit): number[][] {
  return series.slice(1).map((row, t) => row.map((v, i) => v - fit.intercept[i] - fit.A[i].reduce((s, a, j) => s + a * series[t][j], 0)));
}

function step(fit: VAR1Fit, previous: readonly number[], shock: readonly number[]): number[] {
  return fit.intercept.map((c, i) => c + fit.A[i].reduce((s, a, j) => s + a * previous[j], 0) + shock[i]);
}

/**
 * Bauer and Hamilton's bootstrap under the spanning null (pdf pp. 16–18). Fit a VAR(1) to PC_t and one to mac_t by
 * OLS over the window. Each sample starts both at their first observed values and iterates the VARs over every
 * calendar month of the window, drawing the residual pair of one observed month jointly. A tilde marks a draw, where
 * Bauer and Hamilton write a star (docs/STYLE_GUIDE.md §3). The yields are
 * ỹ^(m)_t = mean_m + Σ_k q_{k,m} PC̃_{k,t} + ṽ_{m,t}, with ṽ i.i.d. normal at the pooled standard deviation of the
 * fitting errors, and the excess returns follow from them (their footnote 26, pdf p. 18):
 * rx̃^(n)_{t+1} = n ỹ^(n)_t - ỹ^(1)_t - (n - 1) ỹ^(n-1)_{t+12}. By construction only PC̃_t forecasts them. Each
 * sample regresses them on PC̃_t and mac̃_t in the calendar months of the data, so it is as long as ours.
 *
 * Bauer and Hamilton's 5% size of the asymptotic test is the share of samples whose asymptotic p-value is below 5%.
 * This is their simple bootstrap; their bias-corrected variant (Kilian, 1998, pdf p. 18) is not built. Limit: the
 * VARs are fitted on the curve's rows, so the 12 months GSW skips make a few steps two months long.
 * Draws: residual months from mulberry32(seed), measurement errors from normalRng(seed + 1).
 */
export function spanningBootstrap(seed: number, inputs: SpanningInputs, n: SpanningMaturity, options: BootstrapOptions = {}): SpanningBootstrap {
  const { samples = DEFAULT_BOOTSTRAP_SAMPLES } = options;
  if (!Number.isSafeInteger(samples) || samples < 1) throw new RangeError('spanningBootstrap: samples must be a positive integer');
  const opts = olsOptions(options);
  const data = statistics(excessReturns(inputs, n), inputs.pc, inputs.mac, opts);
  const { predictors, loadings, yieldMean, fittingError } = inputs;
  const pcFit = fitVAR1([0, 1, 2].map((k) => column(predictors.pc, k)));
  const macFit = fitVAR1([0, 1].map((k) => column(predictors.mac, k)));
  const [e1, e2] = [varResiduals(predictors.pc, pcFit), varResiduals(predictors.mac, macFit)];
  const start = month(predictors.dates[0]);
  const months = month(predictors.dates[predictors.dates.length - 1]) - start + 1 + HORIZON;
  const offsets = inputs.dates.map((date) => month(date) - start);
  const draw = mulberry32(seed);
  const noise = normalRng(seed + 1);
  const r2Gains: number[] = [];
  const walds: number[] = [];
  for (let b = 0; b < samples; b++) {
    const pc = [predictors.pc[0]];
    const mac = [predictors.mac[0]];
    for (let tau = 1; tau < months; tau++) {
      const j = Math.floor(draw() * e1.length);
      pc.push(step(pcFit, pc[tau - 1], e1[j]));
      mac.push(step(macFit, mac[tau - 1], e2[j]));
    }
    const y = pc.map((s) => yieldMean.map((m, i) => s.reduce((sum, sk, k) => sum + loadings[k][i] * sk, m) + fittingError * noise()));
    const rx = (tau: number, m: number) => m * y[tau][m - 1] - y[tau][0] - (m - 1) * y[tau + HORIZON][m - 2];
    const target = offsets.map((tau) => (n === 'avg' ? mean(AVERAGE_MATURITIES.map((m) => rx(tau, m))) : rx(tau, n)));
    const s = statistics(target, offsets.map((tau) => pc[tau]), offsets.map((tau) => mac[tau]), opts);
    r2Gains.push(s.r2Gain);
    walds.push(s.wald);
  }
  const share = (values: readonly number[], hit: (v: number) => boolean) => values.filter(hit).length / values.length;
  const finite = walds.filter(Number.isFinite);
  return {
    samples,
    r2Gain: data.r2Gain,
    wald: data.wald,
    r2Gains,
    walds,
    r2GainPValue: share(r2Gains, (v) => v >= data.r2Gain),
    waldPValue: share(walds, (v) => v >= data.wald),
    r2GainCritical: quantile(r2Gains, 0.95),
    waldCritical: finite.length > 0 ? quantile(finite, 0.95) : NaN,
    asymptoticSize: share(walds, (v) => chiSquareSurvival(v, 2) < 0.05),
  };
}

export interface SimulatedSpanningParams {
  /** φ_mac: monthly persistence of the macro variable mac_t, in [0, 1). */
  persistence: number;
}

export interface SimulatedSpanningOptions {
  /** The data whose yield components set the world's dynamics and whose sample length each sample has. */
  inputs: SpanningInputs;
  /** The bond whose return is simulated. Default 10. */
  n?: SpanningMaturity;
  /** Number of samples. Default 200. */
  samples?: number;
}

export interface SimulatedSpanning {
  /** ΔR̃²_i, one per sample i. */
  r2Gains: number[];
  /** Their 95th percentile: the gain a 5% test would need under the null. */
  critical: number;
  /** Months per sample, as in the data. */
  nobs: number;
}

/**
 * A seeded world under the null for the widget. PC_t follows the VAR(1) that `fitVAR1` fits to the data's
 * components, with normal shocks of its residual covariance, from its mean. The monthly excess return of the n-year
 * bond is its duration times the fall of its yield, -n q_n'e_τ, with q_n the loadings of y^(n) on the components and
 * e_τ the components' shock; the annual return is the sum of the next twelve, so returns overlap and are unpredictable,
 * yet move with today's components. The macro variable mac_{t+1} = φ_mac mac_t + ε_{t+1} is independent of both and
 * starts from its stationary distribution. Each sample is as long as the data and records ΔR² of rx on PC_t and mac_t.
 *
 * Sample i draws from a seed that depends only on seed and i, and mac's shocks do not depend on φ_mac, so moving the
 * slider reshapes the same samples. Limit: duration n ignores that the bond ages a month each month, and the returns
 * carry no part forecast by PC_t; neither moves ΔR² much. With the default 200 samples one call takes about 40 ms on
 * the full sample and 20 ms on the shared one (Apple-silicon MacBook), fast enough to redraw on a slider move.
 */
export function simulatedSpanning(seed: number, params: SimulatedSpanningParams, options: SimulatedSpanningOptions): SimulatedSpanning {
  const { persistence } = params;
  if (!(persistence >= 0 && persistence < 1)) throw new RangeError('simulatedSpanning: persistence must be in [0, 1)');
  const { inputs, n = 10, samples = 200 } = options;
  if (!Number.isSafeInteger(samples) || samples < 1) throw new RangeError('simulatedSpanning: samples must be a positive integer');
  const maturities = n === 'avg' ? AVERAGE_MATURITIES : [n];
  if (n !== 'avg' && !(MATURITIES as readonly number[]).includes(n)) throw new RangeError('The maturity is 2, 5, 10 or avg');
  const direction = inputs.loadings.map((q) => -mean(maturities.map((m) => m * q[m - 1])));
  const fit = fitVAR1([0, 1, 2].map((k) => column(inputs.predictors.pc, k)));
  const root = symmetricPower(fit.residualCovariance, 0.5);
  const T = inputs.dates.length;
  const seeds = mulberry32(seed);
  const r2Gains = Array.from({ length: samples }, () => {
    const normal = normalRng(Math.floor(seeds() * 2 ** 32));
    let pc = fit.mean.slice();
    let mac = normal() / Math.sqrt(1 - persistence ** 2);
    const pcs: number[][] = [];
    const macs: number[] = [];
    const u: number[] = [];
    for (let tau = 0; tau < T + HORIZON; tau++) {
      pcs.push(pc);
      macs.push(mac);
      const eps = [normal(), normal(), normal()];
      const e = root.map((row) => row.reduce((s, r, k) => s + r * eps[k], 0));
      pc = step(fit, pc, e);
      mac = persistence * mac + normal();
      u.push(direction.reduce((s, d, k) => s + d * e[k], 0));
    }
    // u[τ] is the return over month τ + 1, so the annual return from t is u[t] + … + u[t + 11].
    const rx: number[] = [];
    let sum = u.slice(0, HORIZON).reduce((s, v) => s + v, 0);
    for (let t = 0; t < T; t++) {
      rx.push(sum);
      sum += u[t + HORIZON] - u[t];
    }
    const pcColumns = [0, 1, 2].map((k) => pcs.slice(0, T).map((row) => row[k]));
    return r2Gain(rx, pcColumns, [macs.slice(0, T)]);
  });
  return { r2Gains, critical: quantile(r2Gains, 0.95), nobs: T };
}

export interface HiddenFactorOptions {
  /** Months simulated. Default 480. */
  months?: number;
  /** Standard deviation of the i.i.d. error on each yield, decimal per year. Default 0.0005 (5 basis points). */
  measurementError?: number;
  /**
   * Share of the hidden factor's effect on expected short rates that reaches yields, in (0, 1]. At 0 it would be
   * exactly hidden and the state could not be inverted. Default 0.02.
   */
  visibility?: number;
  /** Maturity in months of the bond whose expected excess return is split. Default 120. */
  n?: number;
}

export interface HiddenFactorDemo {
  model: AffineModel;
  /** Maturities in months: 12, 24, …, 120. */
  maturities: number[];
  /** x_t: level, slope and the hidden factor. */
  x: number[][];
  /** The state `invertState` recovers each month from the (noisy) yields, with the first three PC loadings as weights. */
  recovered: number[][];
  /** Root mean square of recovered minus true, per factor. */
  stateError: number[];
  /** Condition number of Q'ℬ. */
  conditionNumber: number;
  /** 1 - R² of E_t[rx^(n)_{t+1}] on the first three components of the observed yields. */
  missedShare: number;
}

/**
 * The defaults of `twoFactorModel` plus a third factor x_{3,t}, an AR(1) with persistence 0.95 and shock volatility
 * 0.002, that does not enter the short rate. Under the real-world dynamics x_{3,t} raises the expected level,
 * Φ_{1,3} = 0.02, and the price of risk of the level shock moves with it, Λ_1 entry (1, 3) = 0.02 (1 - visibility).
 * This is Duffee's hidden factor (eqs. 14–16, pdf pp. 8–9): with visibility 0 the risk-neutral dynamics Φ - Λ_1
 * leave x_{3,t} out, so B_n puts no weight on it, and the change in expected short rates is offset exactly by the change
 * in risk premia; yields then do not reveal x_{3,t}, but expected returns move with it (pdf pp. 9–13).
 */
function hiddenFactorModel(visibility: number): AffineModel {
  const base = twoFactorModel();
  const pad = (row: readonly number[], v: number) => [...row, v];
  return {
    ...base,
    mu: pad(base.mu, 0),
    Phi: [pad(base.Phi[0], 0.02), pad(base.Phi[1], 0), [0, 0, 0.95]],
    Sigma: [pad(base.Sigma[0], 0), pad(base.Sigma[1], 0), [0, 0, 0.002 ** 2]],
    shortRateLoadings: pad(base.shortRateLoadings, 0),
    Lambda0: pad(base.Lambda0, 0),
    Lambda1: [pad(base.Lambda1[0], 0.02 * (1 - visibility)), pad(base.Lambda1[1], 0), [0, 0, 0]],
  };
}

/**
 * Simulate the hidden-factor model with `simulateAffine`, recover the state each month with `invertState` from the
 * yields at 1 to 10 years, and ask how much of the expected excess return of the n-month bond the first three
 * principal components of the observed yields capture. Without measurement error the three components span the
 * yields, so the state and the expected return are recovered; with a few basis points of error the hidden factor's
 * small loading drowns, its recovered value is mostly noise, and the components miss its part of expected returns.
 */
export function hiddenFactorDemo(seed: number, options: HiddenFactorOptions = {}): HiddenFactorDemo {
  const { months = 480, measurementError = 0.0005, visibility = 0.02, n = 120 } = options;
  if (!(visibility > 0 && visibility <= 1)) throw new RangeError('hiddenFactorDemo: visibility must be in (0, 1]');
  const model = hiddenFactorModel(visibility);
  const maturities = Array.from({ length: 10 }, (_, i) => 12 * (i + 1));
  const sim = simulateAffine(seed, model, months, { maturities, measurementError });
  const fit = pca(sim.yields);
  const weights = fit.loadings.slice(0, COMPONENTS);
  const inversions = sim.yields.map((y) => invertState(model, y, maturities, weights));
  if (inversions.some((inv) => inv === null)) throw new RangeError('hiddenFactorDemo: the yield weights cannot invert the state');
  const recovered = inversions.map((inv) => (inv as NonNullable<typeof inv>).x);
  const stateError = [0, 1, 2].map((k) => Math.sqrt(mean(recovered.map((x, t) => (x[k] - sim.x[t][k]) ** 2))));
  const expected = sim.x.map((x) => expectedExcessReturn(model, x, n));
  const components = scores(sim.yields, fit, COMPONENTS);
  const r2 = ols(expected, [0, 1, 2].map((k) => column(components, k))).r2;
  return {
    model, maturities, x: sim.x, recovered, stateError,
    conditionNumber: (inversions[0] as NonNullable<(typeof inversions)[0]>).conditionNumber, missedShare: 1 - r2,
  };
}
