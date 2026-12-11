/**
 * The convenience yield of Treasuries for Chapter 46: the corporate–Treasury spread cs_t, its regression on the log
 * debt-to-GDP ratio dg_t, the exponential demand curve, and a demand-and-supply picture for the widget.
 *
 * Source: Krishnamurthy and Vissing-Jorgensen (2012, JPE), cited by the pages of the working paper of 12 February
 * 2008. The spread rises when debt is scarce (Figure 1, pdf p. 2). It is default plus a risk premium plus a
 * convenience yield that depends on the debt supplied (eqs. 1–4, pdf pp. 7–9), and that yield is a log demand
 * function α + B log(Debt/GDP) with B < 0 (eq. 5, pdf pp. 10–11), here cs_t = a + b_cs log dg_t + c'Y_t + ε_t.
 *
 * Units: decimal yields per year (0.01 is 100 basis points) and dg_t as a ratio (0.37, not 37). The paper's tables
 * are in percent, so their slopes are 100 times ours. Data are annual and spreads are persistent, so standard
 * errors are Newey–West with 1 lag by default, the paper's "first order autocorrelation" (pdf p. 14).
 */
import type { Series } from '../data/series';
import { getColumn } from '../data/series';
import { minimize } from '../math/optimize';
import { ols, type OLSResult } from '../stats/ols';
import { treasuryCurve } from './bonds';
import { sampleCovariance } from './portfolio';

/** Inclusive calendar years; a missing bound is open. */
export interface YearRange {
  first?: number;
  last?: number;
}

/**
 * The paper's years, 1925–2005 (Table I, pdf p. 45), and ours, every year. `fred-debt-gdp-annual` starts in 1939, so
 * the paper's preset keeps 1939–2005 here.
 */
export const convenienceRanges = {
  paper: { first: 1925, last: 2005 },
  ours: {},
} as const satisfies Record<string, YearRange>;

export interface SampleOptions {
  /** A named preset or explicit years. Default: `'ours'`. */
  range?: keyof typeof convenienceRanges | YearRange;
  /** Adds the check against the 20-year Treasury yield. */
  treasury?: Series<'fred-treasury-monthly'>;
}

/** The Aaa spread over the 20-year Treasury, for the sample years whose December has `GS20`. */
export interface SpreadCheck {
  years: number[];
  /** The Goyal–Welch spread cs_t in these years. */
  spread: number[];
  /** AAA minus the annual average of the monthly GS20 yields present that year. */
  averageSpread20: number[];
  /** AAA minus the December GS20 yield, the month of the Goyal–Welch annual rows. */
  decemberSpread20: number[];
  /** Correlations of cs_t with each. */
  averageCorrelation: number;
  decemberCorrelation: number;
}

export interface ConvenienceSample {
  years: number[];
  /** cs_t = AAA − lty: the Aaa corporate yield minus the long Treasury yield. */
  spread: number[];
  /** BAA − AAA, the paper's default control (pdf p. 12). */
  defaultSpread: number[];
  /** lty − tbl, the slope of the yield curve. The paper uses the 10-year yield minus the 3-month bill (pdf p. 13). */
  slope: number[];
  /** dg_t, debt held by the public over GDP. */
  debtToGdp: number[];
  logDebtToGdp: number[];
  /** Null unless `treasury` is given. */
  check: SpreadCheck | null;
}

const yearOf = (date: string) => Number(date.slice(0, 4));
const mean = (values: readonly number[]) => values.reduce((sum, v) => sum + v, 0) / values.length;

function yearRange(range: SampleOptions['range'] = 'ours'): YearRange {
  return typeof range === 'string' ? convenienceRanges[range] : range;
}

function correlation(x: readonly number[], y: readonly number[]): number {
  const [[vx, cxy], [, vy]] = sampleCovariance(x.map((v, t) => [v, y[t]]));
  return cxy / Math.sqrt(vx * vy);
}

/**
 * The annual sample for each year that has the four Goyal–Welch yields and a debt ratio.
 *
 * Yields come from `goyal-welch-annual`, whose annual rows hold the December values (decimal). `docs/DATA.md` calls
 * `lty` the "long-term government bond yield" and notes that the source builds its long-bond series (`ltr`, `corpr`)
 * from Bloomberg indices from 2022, so treat 2022 on as a new source. Against `fred-treasury-monthly`, `lty` is close
 * to the December 20-year yield until 2017 and equals the December 10-year yield from 2019, which widens cs_t in
 * those years by the 10–20-year term spread. The paper instead takes October values of
 * Moody's Aaa and of the average Treasury yield over 10 years, with the 20-year yield for 2000–2005 (pdf p. 11).
 *
 * dg_t is `FYPUGDA188S` over 100: debt held by the public at face value at the end of the fiscal year over
 * calendar-year GDP. The paper uses Bohn's series of the same debt at the end of the third quarter over GDP of the
 * four quarters before it, and GNP before 1959 (pdf p. 11).
 *
 * The check pairs AAA with the 20-year yield of `fred-treasury-monthly` (1977 on, with 1987–1993 missing), both
 * averaged over the months present and in December. AAA is a December value, so the annual average adds the
 * year's rate moves to the spread and correlates far less with cs_t than the December yield does.
 */
export function convenienceSample(
  goyalWelch: Series<'goyal-welch-annual'>,
  debt: Series<'fred-debt-gdp-annual'>,
  options: SampleOptions = {},
): ConvenienceSample {
  const { first = -Infinity, last = Infinity } = yearRange(options.range);
  const ratio = getColumn(debt, 'FYPUGDA188S');
  const debtByYear = new Map(debt.rows.map(([date], t) => [yearOf(date), ratio[t]]));
  const [aaa, baa, lty, tbl] = (['AAA', 'BAA', 'lty', 'tbl'] as const).map((name) => getColumn(goyalWelch, name));
  const sample: ConvenienceSample = {
    years: [], spread: [], defaultSpread: [], slope: [], debtToGdp: [], logDebtToGdp: [], check: null,
  };
  goyalWelch.rows.forEach(([date], t) => {
    const year = yearOf(date);
    const d = debtByYear.get(year);
    const values = [aaa[t], baa[t], lty[t], tbl[t], d];
    if (year < first || year > last || values.some((v) => v == null || !Number.isFinite(v))) return;
    sample.years.push(year);
    sample.spread.push(aaa[t]! - lty[t]!);
    sample.defaultSpread.push(baa[t]! - aaa[t]!);
    sample.slope.push(lty[t]! - tbl[t]!);
    sample.debtToGdp.push(d! / 100);
    sample.logDebtToGdp.push(Math.log(d! / 100));
  });
  if (sample.years.length === 0) throw new RangeError('No year has both the yields and the debt ratio');
  if (options.treasury) sample.check = spreadCheck(sample, aaa, goyalWelch, options.treasury);
  return sample;
}

function spreadCheck(
  sample: ConvenienceSample,
  aaa: readonly (number | null)[],
  goyalWelch: Series<'goyal-welch-annual'>,
  treasury: Series<'fred-treasury-monthly'>,
): SpreadCheck {
  const curve = treasuryCurve(treasury);
  const column = curve.maturities.indexOf(20);
  const months = new Map<number, number[]>();
  const december = new Map<number, number>();
  curve.dates.forEach((date, t) => {
    const year = yearOf(date);
    months.set(year, [...(months.get(year) ?? []), curve.par[t][column]]);
    if (date.slice(5, 7) === '12') december.set(year, curve.par[t][column]);
  });
  const aaaByYear = new Map(goyalWelch.rows.map(([date], t) => [yearOf(date), aaa[t]!]));
  const check: SpreadCheck = {
    years: [], spread: [], averageSpread20: [], decemberSpread20: [], averageCorrelation: NaN, decemberCorrelation: NaN,
  };
  sample.years.forEach((year, i) => {
    const yields = months.get(year);
    const last = december.get(year);
    if (!yields || last === undefined) return;
    const a = aaaByYear.get(year)!;
    check.years.push(year);
    check.spread.push(sample.spread[i]);
    check.averageSpread20.push(a - mean(yields));
    check.decemberSpread20.push(a - last);
  });
  if (check.years.length > 2) {
    check.averageCorrelation = correlation(check.spread, check.averageSpread20);
    check.decemberCorrelation = correlation(check.spread, check.decemberSpread20);
  }
  return check;
}

export type ConvenienceControl = 'defaultSpread' | 'slope';

export interface RegressionOptions {
  /** Newey–West lags. Default 1, as the paper (pdf p. 14). */
  lags?: number;
}

export interface Coefficient {
  estimate: number;
  standardError: number;
  tStat: number;
}

export interface ConvenienceRegression {
  controls: ConvenienceControl[];
  intercept: Coefficient;
  /** b_cs, the semi-elasticity: the change in cs_t for a unit change in log dg_t. */
  semiElasticity: Coefficient;
  /** One entry per control, in the order of `controls`. */
  controlSlopes: Coefficient[];
  r2: number;
  nobs: number;
  lags: number;
  /** Fitted cs on a grid of dg over the sample, with each control at its sample mean. */
  line: { debtToGdp: number; spread: number }[];
  /** One point per year for a scatter of cs_t on dg_t. */
  points: { year: number; debtToGdp: number; spread: number }[];
}

function coefficients(fit: OLSResult): Coefficient[] {
  return fit.coefficients.map((estimate, j) => ({
    estimate, standardError: fit.standardErrors[j], tStat: fit.tStats[j],
  }));
}

/** 41 evenly spaced debt ratios from the sample's smallest to its largest. */
function debtGrid(sample: ConvenienceSample): number[] {
  const low = Math.min(...sample.debtToGdp);
  const high = Math.max(...sample.debtToGdp);
  return Array.from({ length: 41 }, (_, i) => low + ((high - low) * i) / 40);
}

/**
 * OLS of cs_t on a constant, log dg_t and the chosen controls, as the columns of Table I, Panel A (pdf p. 45):
 * no control (1), the Baa–Aaa spread (2), and both it and the slope (3). Newey–West standard errors.
 */
export function convenienceRegression(
  sample: ConvenienceSample,
  controls: readonly ConvenienceControl[] = [],
  { lags = 1 }: RegressionOptions = {},
): ConvenienceRegression {
  const columns = controls.map((name) => sample[name]);
  const fit = ols(sample.spread, [sample.logDebtToGdp, ...columns], { errors: 'newey-west', lags });
  const [intercept, semiElasticity, ...controlSlopes] = coefficients(fit);
  const atMeans = intercept.estimate
    + controlSlopes.reduce((sum, c, j) => sum + c.estimate * mean(columns[j]), 0);
  return {
    controls: [...controls],
    intercept,
    semiElasticity,
    controlSlopes,
    r2: fit.r2,
    nobs: fit.nobs,
    lags,
    line: debtGrid(sample).map((d) => ({ debtToGdp: d, spread: atMeans + semiElasticity.estimate * Math.log(d) })),
    points: sample.years.map((year, t) => ({ year, debtToGdp: sample.debtToGdp[t], spread: sample.spread[t] })),
  };
}

/**
 * The exponential demand curve cs = cs_∞ + cy(dg), with convenience yield cy(dg) = cy_0 e^{b_cy dg} and b_cy < 0
 * (Table VII, pdf p. 51, where b0 = cs_∞, b1 = cy_0 and b2 = b_cy).
 */
export interface ExponentialParams {
  /** cs_∞, the spread as debt grows without bound: default, risk premium and tax, no convenience. */
  limit: number;
  /** cy_0, the convenience yield at zero debt. */
  scale: number;
  /** b_cy, the slope of log cy on dg. */
  decay: number;
}

export interface ExponentialDemand {
  params: ExponentialParams;
  limit: Coefficient;
  scale: Coefficient;
  decay: Coefficient;
  controls: ConvenienceControl[];
  controlSlopes: Coefficient[];
  r2: number;
  nobs: number;
  lags: number;
  converged: boolean;
  /** True when b_cy ends on a bound of `decayBounds`: the data show no exponential decline; cs_∞, cy_0 mean little. */
  atBound: boolean;
  /** Fitted cs on a grid of dg over the sample, with the demeaned controls at zero. */
  line: { debtToGdp: number; spread: number }[];
}

/**
 * The search range of b_cy. Near 0, e^{b_cy dg} is almost the constant and the fit breaks down; below −20, cy falls
 * under 1% of cy_0 by dg = 0.25. The paper's estimates, −3.19 and −3.61, lie well inside.
 */
export const decayBounds = [-20, -0.1] as const;

/** cy(dg) = cy_0 e^{b_cy dg}: the spread minus its limit. With cy_0 > 0 it is positive and tends to 0 as dg grows. */
export function convenienceYield(params: ExponentialParams, debtToGdp: number): number {
  return params.scale * Math.exp(params.decay * debtToGdp);
}

/**
 * Nonlinear least squares of cs_t = cs_∞ + cy_0 e^{b_cy dg_t} + c'(Y_t − Ȳ) + ε_t (Table VII, pdf p. 51; Section 5,
 * pdf pp. 27–28). The controls are demeaned, as in the paper, so cs_∞ is the limit at average controls.
 *
 * Given b_cy the model is linear, so OLS gives the other coefficients and `minimize` searches over b_cy alone, from
 * the paper's −3.19, within `decayBounds`. Standard errors are Newey–West on the gradient of the fit,
 * [1, e^{b_cy dg}, cy_0 dg e^{b_cy dg}, Y − Ȳ]: an OLS of the residuals on it has zero slopes at the optimum and
 * gives the sandwich covariance. The paper's 72 basis points is cy(0.37) with its column (2) estimates (pdf p. 30).
 */
export function exponentialDemand(
  sample: ConvenienceSample,
  controls: readonly ConvenienceControl[] = [],
  { lags = 1 }: RegressionOptions = {},
): ExponentialDemand {
  const demeaned = controls.map((name) => {
    const m = mean(sample[name]);
    return sample[name].map((v) => v - m);
  });
  const linearFit = (decay: number) => ols(
    sample.spread, [sample.debtToGdp.map((d) => Math.exp(decay * d)), ...demeaned],
  );
  const search = minimize(([decay]) => {
    if (decay < decayBounds[0] || decay > decayBounds[1]) return Infinity;
    const residuals = linearFit(decay).residuals;
    return residuals.reduce((sum, e) => sum + e * e, 0);
  }, [-3.19], { tol: 1e-12 });
  const decay = search.x[0];
  const atBound = decayBounds.some((bound) => Math.abs(decay - bound) < 1e-6);
  const fit = linearFit(decay);
  const [limit, scale, ...slopes] = fit.coefficients;
  const gradient = [
    sample.debtToGdp.map(() => 1),
    sample.debtToGdp.map((d) => Math.exp(decay * d)),
    sample.debtToGdp.map((d) => scale * d * Math.exp(decay * d)),
    ...demeaned,
  ];
  const sandwich = ols(fit.residuals, gradient, { intercept: false, errors: 'newey-west', lags });
  const se = sandwich.standardErrors;
  const coefficient = (estimate: number, j: number): Coefficient => ({
    estimate, standardError: se[j], tStat: estimate / se[j],
  });
  const params = { limit, scale, decay };
  return {
    params,
    limit: coefficient(limit, 0),
    scale: coefficient(scale, 1),
    decay: coefficient(decay, 2),
    controls: [...controls],
    controlSlopes: slopes.map((estimate, j) => coefficient(estimate, 3 + j)),
    r2: fit.r2,
    nobs: fit.nobs,
    lags,
    converged: search.converged,
    atBound,
    line: debtGrid(sample).map((d) => ({ debtToGdp: d, spread: limit + convenienceYield(params, d) })),
  };
}

/**
 * A demand curve for Treasuries, read as the spread investors accept at each debt ratio. The shifter ξ (default 1)
 * scales how much safe debt investors want: demand at dg with shifter ξ equals demand at dg/ξ with shifter 1, so a
 * flight to safety (ξ > 1) raises the spread at a given supply. The paper writes the shock as X_t (pdf p. 7).
 * - Log: cs = a + b_cs log(dg/ξ) (eq. 5, pdf p. 10).
 * - Exponential: cs = cs_∞ + cy_0 e^{b_cy dg/ξ} (Table VII, pdf p. 51).
 */
export type DemandParams =
  | { form: 'log'; intercept: number; semiElasticity: number; shifter?: number }
  | ({ form: 'exponential'; shifter?: number } & ExponentialParams);

function demandSpread(params: DemandParams, debtToGdp: number): number {
  const { shifter = 1 } = params;
  if (!(shifter > 0) || !(debtToGdp > 0)) throw new RangeError('The debt ratio and the shifter must be positive');
  const d = debtToGdp / shifter;
  return params.form === 'log'
    ? params.intercept + params.semiElasticity * Math.log(d)
    : params.limit + convenienceYield(params, d);
}

/** The demand curve on `points` debt ratios evenly spaced over [low, high], for the widget. */
export function demandCurve(
  params: DemandParams,
  { low = 0.05, high = 1.2, points = 116 }: { low?: number; high?: number; points?: number } = {},
): { debtToGdp: number; spread: number }[] {
  return Array.from({ length: points }, (_, i) => {
    const d = low + ((high - low) * i) / (points - 1);
    return { debtToGdp: d, spread: demandSpread(params, d) };
  });
}

export interface Equilibrium {
  debtToGdp: number;
  /** Where demand meets the vertical supply at `debtToGdp`. */
  spread: number;
  /** The spread minus its limit; null in the log form, which has no limit. */
  convenienceYield: number | null;
  /**
   * The change in the spread when dg rises by 0.01, one point of GDP. Negative: Treasury yields rise towards corporate
   * yields. The paper finds 1.7 to 3.6 basis points at dg = 0.37 (pdf p. 3).
   */
  perPoint: number;
}

/** The equilibrium with the supply of Treasuries fixed at `debtToGdp`, as eq. (4) (pdf p. 9). */
export function equilibriumSpread(params: DemandParams, debtToGdp: number): Equilibrium {
  const spread = demandSpread(params, debtToGdp);
  return {
    debtToGdp,
    spread,
    convenienceYield: params.form === 'log' ? null : spread - params.limit,
    perPoint: demandSpread(params, debtToGdp + 0.01) - spread,
  };
}
