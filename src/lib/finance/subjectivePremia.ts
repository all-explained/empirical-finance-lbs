/**
 * Subjective and objective risk premia (Part XVII, Chapter 62): beliefs about dividend growth formed with fading
 * memory, the subjective premium implied by the Livingston survey of S&P 500 forecasts, the premia that predictive
 * regressions find, and real-time forecasts that learn those regressions.
 *
 * Reading: Nagel & Xu (2023, Journal of Financial Economics), "Dynamics of Subjective Risk Premia", working paper of
 * April 2023 (printed page = pdf page − 1), cited by pdf page:
 * - the three stock-market surveys and the Livingston construction, pdf p. 8, and pdf p. 11 with footnote 3: price
 *   growth plus the dividend yield times an expected dividend growth of 1.064, the post-war mean; the subjective premium
 *   over the one-year Treasury yield, eq. (1), pdf p. 11; Table 1 (Livingston mean 4.09%, s.d. 5.86%, 1952Q2–2020Q4),
 *   pdf p. 9;
 * - the predictors, with EXPD a long-run exponential average of past real dividend growth, pdf pp. 14 and 17;
 *   standardised predictors and one-year compounded excess returns, pdf p. 18; Table 3 (realised returns), pdf p. 19;
 *   Table 4, Panel C (Livingston), pdf p. 21, and its reading, pdf pp. 20 and 22;
 * - the cyclicality ratios M₁, M₂ of eqs. (7)–(8), pdf p. 37; the out-of-sample forecasts, eqs. (9)–(14), pdf
 *   pp. 43–45; the ratios M₁*, M₂* of eq. (15) and the combination
 *   forecast, eq. (16), pdf pp. 46–47; the exponential weights λ = 0.982 a quarter, pdf p. 47; Figure 8, pdf p. 48.
 * The fading-memory model is Nagel & Xu (2022, Review of Financial Studies), which is not used here beyond what the
 * 2023 paper says about it: EXPD (pdf p. 14) and the quarterly weight 0.982 (pdf p. 47). The belief below is written
 * in our own words as an exponentially weighted mean.
 *
 * Units: returns, yields and premia are decimals a year; slopes are decimals a year per standard deviation of the
 * predictor, so 100 × slope is the "Coeff" of the paper's Tables 3 and 4. Dividend growth is log growth per period.
 *
 * Shortcuts of the public data, each named again where it is made:
 * - The paper's realised returns are on the CRSP value-weighted index; `goyal-welch-monthly` holds `CRSP_SPvw`, the
 *   S&P 500 from CRSP, which stands in for it. Its D/P is repurchase-adjusted; ours is the plain log D12/Index.
 * - Before 1977-02 (the first `GS1` month) the one-year yield is the three-month bill `tbl`, below the one-year yield by
 *   the short end of the term premium, so early premia are slightly too high.
 * - EXPD uses Shiller's S&P dividends per index unit, real, not per capita aggregate dividends: the repo has no
 *   population series.
 * - `INDPRO` starts in 1967-03, so N-IP starts in 1968-04, not in 1925.
 * - CAY is `fullSampleCay` of `cay.ts` on the public FRED inputs, not Lettau & Ludvigson's series.
 * - The repo lacks F1 (Ludvigson & Ng), VIX² and the individual-investor and CFO surveys; they are left out.
 */
import { getColumn, type Series } from '../data/series';
import { exponentialWeights } from '../stats/bayes';
import { ols } from '../stats/ols';
import { biasCorrectedSlope, predictiveSystem } from '../stats/stambaugh';
import { cayInputs, fullSampleCay } from './cay';
import { impliedHorizonSlope } from './predictive';
import { arithmeticMean, sampleVariance } from './returns';

function requireFinite(values: readonly number[], name: string): void {
  if (!values.every(Number.isFinite)) throw new RangeError(`${name}: expected finite numbers`);
}

/** Month arithmetic on ISO dates YYYY-MM-01. */
function monthIndex(date: string): number {
  return Number(date.slice(0, 4)) * 12 + Number(date.slice(5, 7)) - 1;
}

function monthDate(index: number): string {
  const year = Math.floor(index / 12);
  return `${year}-${String(index - 12 * year + 1).padStart(2, '0')}-01`;
}

const isQuarterEnd = (date: string): boolean => Number(date.slice(5, 7)) % 3 === 0;

// ---------------------------------------------------------------------------------------------------------------
// Fading-memory beliefs about dividend growth.

export interface FadingMemoryOptions {
  /** Periods per year of the growth series (4 for quarters), to state the memory in years. Default 1. */
  periodsPerYear?: number;
}

export interface FadingMemoryBelief {
  /** belief[t]: the belief at the end of period t about growth in t + 1, in the unit of the growth series. */
  belief: number[];
  /** Weights of the last belief on lags 0, 1, …, n − 1, renormalised to sum to one. */
  weights: number[];
  /** Effective memory 1/(1 − ν), in periods and in years. */
  effectiveMemory: number;
  effectiveMemoryYears: number;
  /** Lag at which a weight falls to half the newest one, log 0.5/log ν, in periods and in years. */
  halfLife: number;
  halfLifeYears: number;
}

/**
 * Belief about next period's growth with fading memory: an exponentially weighted mean of past growth,
 * Ẽ_t[Δd_{t+1}] = (1 − ν) Σ_{j ≥ 0} ν^j Δd_{t−j}. The weight on growth j periods back falls by ν each period, so ν = 0
 * remembers only the last observation and ν near 1 a long history. The weights are `exponentialWeights` of bayes.ts
 * with gain 1 − ν. The sum is truncated at the start of the data, where the remaining weight ν^{t+1} would fall on
 * growth before the sample; the weights that remain are divided by their sum, so they add to one at every date.
 */
export function fadingMemoryBelief(
  growth: readonly number[], nu: number, options: FadingMemoryOptions = {},
): FadingMemoryBelief {
  const { periodsPerYear = 1 } = options;
  requireFinite(growth, 'fadingMemoryBelief');
  if (!(nu >= 0 && nu < 1)) throw new RangeError('fadingMemoryBelief: ν must lie in [0, 1)');
  if (!(periodsPerYear > 0)) throw new RangeError('fadingMemoryBelief: periodsPerYear must be positive');
  const weights = exponentialWeights(1 - nu, growth.length);
  let total = 0;
  const belief = growth.map((_, t) => {
    total += weights[t];
    let sum = 0;
    for (let j = 0; j <= t; j++) sum += weights[j] * growth[t - j];
    return sum / total;
  });
  const effectiveMemory = 1 / (1 - nu);
  const halfLife = nu === 0 ? 0 : Math.log(0.5) / Math.log(nu);
  return {
    belief, weights: weights.map((w) => w / total), effectiveMemory, effectiveMemoryYears: effectiveMemory / periodsPerYear,
    halfLife, halfLifeYears: halfLife / periodsPerYear,
  };
}

export interface DividendGrowth {
  /** First month of each period: 1952-04-01 is 1952Q2, 1952-01-01 the year 1952. */
  dates: string[];
  /** Log growth of real dividends from the previous period to this one, per period. */
  growth: number[];
}

/**
 * Real dividend growth of the S&P composite from `shiller-monthly`, as log growth per period. The real dividend paid
 * in a period is Σ_m D_m/(12 CPI_m) over its months, since Shiller's D_m is an annual rate; growth is the log change
 * from the previous period. A period is kept when its months and those of the previous period are all in the file.
 * These are dividends per index unit, total rather than per capita: the repo has no population series, and Nagel & Xu
 * use per-capita aggregate dividends (pdf p. 14). Before 1926 Shiller interpolates annual dividends, so early quarterly
 * growth is smooth.
 */
export function realDividendGrowth(shiller: Series<'shiller-monthly'>, frequency: 'annual' | 'quarterly'): DividendGrowth {
  const dividend = getColumn(shiller, 'dividend');
  const cpi = getColumn(shiller, 'cpi');
  const length = frequency === 'annual' ? 12 : 3;
  const periods = new Map<number, number[]>();
  shiller.rows.forEach(([date], t) => {
    const d = dividend[t];
    const p = cpi[t];
    if (d == null || p == null) return;
    const period = Math.floor(monthIndex(date) / length);
    periods.set(period, [...(periods.get(period) ?? []), d / (12 * p)]);
  });
  const real = new Map([...periods].filter(([, months]) => months.length === length)
    .map(([period, months]) => [period, months.reduce((sum, value) => sum + value, 0)]));
  const out: DividendGrowth = { dates: [], growth: [] };
  for (const [period, level] of real) {
    const previous = real.get(period - 1);
    if (previous === undefined) continue;
    out.dates.push(monthDate(period * length));
    out.growth.push(Math.log(level / previous));
  }
  return out;
}

/** Nagel & Xu's quarterly weight on the past, 0.982 (pdf p. 47); its cube root is the monthly weight. */
export const quarterlyMemory = 0.982;

/**
 * EXPD, the fading-memory belief about real dividend growth (pdf p. 14), at the end of each quarter: fadingMemoryBelief
 * of the quarterly growth of realDividendGrowth with ν = 0.982, in log growth per quarter. Dates are the first month of
 * the quarter, as in realDividendGrowth. Shiller's dividends per index unit stand in for per-capita aggregate dividends.
 */
export function expd(shiller: Series<'shiller-monthly'>, nu = quarterlyMemory): { dates: string[]; expd: number[] } {
  const { dates, growth } = realDividendGrowth(shiller, 'quarterly');
  return { dates, expd: fadingMemoryBelief(growth, nu, { periodsPerYear: 4 }).belief };
}

// ---------------------------------------------------------------------------------------------------------------
// Yields, realised excess returns and the Livingston survey.

/** One-year yield by month (ISO date YYYY-MM-01), a decimal a year. */
export type OneYearYield = ReadonlyMap<string, number>;

/**
 * The one-year Treasury yield of eq. (1) (pdf p. 11): `GS1` of `fred-treasury-monthly` from 1977-02, its first month.
 * Before that the three-month bill `tbl` of `goyal-welch-monthly` stands in for it, a shortcut: the bill yield is lower
 * by the short end of the term premium, so premia before 1977 are slightly too high. Both are monthly averages.
 */
export function oneYearYield(
  treasury: Series<'fred-treasury-monthly'>, goyal: Series<'goyal-welch-monthly'>,
): OneYearYield {
  const yields = new Map<string, number>();
  const bill = getColumn(goyal, 'tbl');
  goyal.rows.forEach(([date], t) => {
    if (bill[t] != null) yields.set(date, bill[t] as number);
  });
  const gs1 = getColumn(treasury, 'GS1');
  treasury.rows.forEach(([date], t) => {
    if (gs1[t] != null) yields.set(date, (gs1[t] as number) / 100);
  });
  return yields;
}

export interface OneYearExcessReturns {
  /** Months with a market return, YYYY-MM-01; a value dated t is known at the end of month t. */
  dates: string[];
  /** Π_{j=1}^{12}(1 + R_{t+j}) − 1 − y_t: the compounded return of the next twelve months over the one-year yield
   * of month t, a decimal a year; null when the twelve months or the yield are missing. */
  future: (number | null)[];
  /** The same over the twelve months ending at t, over the yield of month t − 12. */
  past: (number | null)[];
  /** One-month log excess return log(1 + R_t) − log(1 + R^f_t) earned during month t, for the bias adjustment. */
  monthly: number[];
}

/**
 * One-year excess returns of the stock market (pdf p. 18), with `CRSP_SPvw`, the S&P 500 from CRSP, standing in for
 * the CRSP value-weighted index of the paper, and the yields of oneYearYield. Months need `CRSP_SPvw` and `Rfree`.
 */
export function oneYearExcessReturns(goyal: Series<'goyal-welch-monthly'>, yields: OneYearYield): OneYearExcessReturns {
  const market = getColumn(goyal, 'CRSP_SPvw');
  const riskFree = getColumn(goyal, 'Rfree');
  const dates: string[] = [];
  const gross: number[] = [];
  const monthly: number[] = [];
  goyal.rows.forEach(([date], t) => {
    const m = market[t];
    const rf = riskFree[t];
    if (m == null || rf == null) return;
    if (dates.length > 0 && monthIndex(date) !== monthIndex(dates.at(-1)!) + 1) {
      throw new RangeError(`oneYearExcessReturns: market returns have a gap before ${date}`);
    }
    dates.push(date);
    gross.push(1 + m);
    monthly.push(Math.log1p(m) - Math.log1p(rf));
  });
  const compound = (from: number) => gross.slice(from, from + 12).reduce((product, value) => product * value, 1);
  const excess = (from: number, yieldDate: string) => {
    const y = yields.get(yieldDate);
    return from < 0 || from + 12 > gross.length || y === undefined ? null : compound(from) - 1 - y;
  };
  return {
    dates,
    future: dates.map((date, t) => excess(t + 1, date)),
    past: dates.map((date, t) => excess(t - 11, monthDate(monthIndex(date) - 12))),
    monthly,
  };
}

/** Expected gross dividend growth Ẽ_t(D_{t+1}/D_t) = 1.064, the mean S&P growth of 1946–2020 (pdf p. 11, fn. 3). */
export const expectedDividendGrowth = 1.064;

export interface LivingstonExpectations {
  /** Survey dates, the first day of June or December. */
  dates: string[];
  /** Expected price growth over the next year, Ẽ_t(P_{t+1}/P_t) − 1, a decimal a year. */
  priceGrowth: number[];
  /** Dividend yield D_t/P_t of the month before the survey, a decimal a year. */
  dividendYield: number[];
  /** Ẽ_t R_{t+1} = Ẽ_t(P_{t+1}/P_t) + (D_t/P_t) × 1.064 − 1, a decimal a year. */
  expectedReturn: number[];
  /** One-year yield R^f_t of the month before the survey, a decimal a year. */
  riskFree: number[];
  /** Subjective premium Ẽ_t R^e_{t+1} = Ẽ_t R_{t+1} − R^f_t of eq. (1), a decimal a year. */
  premium: number[];
}

/**
 * Subjective expected return and premium of the Livingston survey (pdf pp. 8 and 11). Price growth is the ratio of
 * the twelve-month to the zero-month mean forecast from June 1992, and the squared ratio of the twelve-month to the
 * six-month forecast before, when there is no nowcast. Footnote 3 adds the dividend yield times 1.064:
 * Ẽ_t R_{t+1} = Ẽ_t(P_{t+1}/P_t) + (D_t/P_t) Ẽ_t(D_{t+1}/D_t) − 1. The paper computes D/P from the CRSP S&P 500;
 * here D_t/P_t is Shiller's dividend over price, and it and the yield are taken in the month before the survey, the
 * last month forecasters have seen. Surveys without the needed forecasts, price or yield are left out.
 */
export function livingstonExpectedReturn(
  livingston: Series<'livingston-sp500-semiannual'>, shiller: Series<'shiller-monthly'>, yields: OneYearYield,
): LivingstonExpectations {
  const nowcast = getColumn(livingston, 'nowcast');
  const six = getColumn(livingston, 'forecast_6m');
  const twelve = getColumn(livingston, 'forecast_12m');
  const price = getColumn(shiller, 'price');
  const dividend = getColumn(shiller, 'dividend');
  const shillerMonth = new Map(shiller.rows.map(([date], t) => [date, t]));
  const out: LivingstonExpectations = {
    dates: [], priceGrowth: [], dividendYield: [], expectedReturn: [], riskFree: [], premium: [],
  };
  livingston.rows.forEach(([date], t) => {
    const f12 = twelve[t];
    const base = date >= '1992-06-01' ? nowcast[t] : six[t];
    const before = monthDate(monthIndex(date) - 1);
    const s = shillerMonth.get(before);
    const y = yields.get(before);
    if (f12 == null || base == null || s === undefined || y === undefined) return;
    const p = price[s];
    const d = dividend[s];
    if (p == null || d == null) return;
    const growth = date >= '1992-06-01' ? f12 / base : (f12 / base) ** 2;
    const dividendYield = d / p;
    const expectedReturn = growth + dividendYield * expectedDividendGrowth - 1;
    out.dates.push(date);
    out.priceGrowth.push(growth - 1);
    out.dividendYield.push(dividendYield);
    out.expectedReturn.push(expectedReturn);
    out.riskFree.push(y);
    out.premium.push(expectedReturn - y);
  });
  return out;
}

// ---------------------------------------------------------------------------------------------------------------
// Predictors and the premia of predictive regressions.

/** The stock-market predictors of Tables 3 and 4 that public data can build (pdf pp. 14 and 17). */
export const predictorNames = ['CAY', 'D/P', 'EXPD', 'NTIS', 'N-IP', 'TERM', 'DEFAULT'] as const;
export type PredictorName = (typeof predictorNames)[number];
/** Predictors observed once a quarter; the others are monthly. */
export const quarterlyPredictors: readonly PredictorName[] = ['CAY', 'EXPD'];

export interface PanelSources {
  goyal: Series<'goyal-welch-monthly'>;
  macro: Series<'fred-macro-monthly'>;
  cay: Series<'fred-cay-quarterly'>;
  shiller: Series<'shiller-monthly'>;
}

export interface SampleOptions {
  /** First and last predictor month of the realised-return regression, YYYY-MM-01. Default 1926-12 to 2019-12, so
   * the returns run to 2020-12, Table 3's sample (pdf p. 19). */
  start?: string;
  end?: string;
}

export interface PredictorPanel {
  /** The months of the returns, YYYY-MM-01; a value dated t is known at the end of month t. */
  dates: string[];
  /** Standardised predictors, null where missing. A quarterly predictor holds its latest quarter's value in the two
   * months after the quarter's end month. */
  predictors: Record<PredictorName, (number | null)[]>;
  /** Past one-year excess return R^e_past, standardised the same way. */
  past: (number | null)[];
  /** Mean and standard deviation that standardised each column, in its raw unit. */
  scale: Record<PredictorName | 'past', { mean: number; sd: number }>;
  start: string;
  end: string;
}

/** A quarterly series dated by its first month, keyed by its last month, when it is known. */
function quarterEnds(dates: readonly string[], values: readonly number[]): Map<string, number> {
  return new Map(dates.map((date, i) => [monthDate(monthIndex(date) + 2), values[i]]));
}

/**
 * Monthly predictors (pdf pp. 14 and 17), standardised to unit standard deviation over the realised-return regression's
 * sample, the months from `start` to `end` with a future one-year return (quarter-end months for CAY and EXPD), as the
 * paper does (pdf p. 18). Raw definitions at month t:
 * - D/P: log D12 − log Index of `goyal-welch-monthly`. Not repurchase-adjusted, unlike the paper's.
 * - NTIS: `ntis`. TERM: `lty − tbl`, the paper's long yield over the three-month bill. DEFAULT: `BAA − AAA`.
 * - N-IP: minus the twelve-month log change of `INDPRO`, lagged one month: −(log IP_{t−1} − log IP_{t−13}).
 *   `INDPRO` starts in 1967-03, so N-IP starts in 1968-04.
 * - CAY: `fullSampleCay` of `cay.ts`, quarterly, with full-sample weights (look-ahead, as the paper notes, pdf p. 45).
 * - EXPD: `expd` of the Shiller dividends, quarterly.
 * - past: R^e_past, the past one-year excess return of `returns`.
 */
export function predictorPanel(
  sources: PanelSources, returns: OneYearExcessReturns, options: SampleOptions = {},
): PredictorPanel {
  const { start = '1926-12-01', end = '2019-12-01' } = options;
  const { goyal, macro, cay, shiller } = sources;
  const goyalMonth = new Map(goyal.rows.map(([date], t) => [date, t]));
  const column = (name: 'Index' | 'D12' | 'ntis' | 'lty' | 'tbl' | 'BAA' | 'AAA') => {
    const values = getColumn(goyal, name);
    return (date: string) => {
      const t = goyalMonth.get(date);
      return t === undefined ? null : values[t];
    };
  };
  const [index, d12, ntis, lty, tbl, baa, aaa] =
    (['Index', 'D12', 'ntis', 'lty', 'tbl', 'BAA', 'AAA'] as const).map(column);
  const minus = (a: number | null, b: number | null) => (a == null || b == null ? null : a - b);
  const ip = getColumn(macro, 'INDPRO');
  const logIp = new Map(macro.rows.map(([date], t) => [date, ip[t] == null ? null : Math.log(ip[t] as number)]));
  const lagged = (date: string, lag: number) => logIp.get(monthDate(monthIndex(date) - lag)) ?? null;
  const fullCay = fullSampleCay(cayInputs(cay));
  const cayByEnd = quarterEnds(fullCay.dates, fullCay.cay);
  const expdSeries = expd(shiller);
  const expdByEnd = quarterEnds(expdSeries.dates, expdSeries.expd);
  // The latest quarter-end month at or before t is t, t − 1 or t − 2.
  const latest = (byEnd: Map<string, number>, date: string) => {
    const m = monthIndex(date);
    return byEnd.get(monthDate(m - (((m % 12) + 1) % 3))) ?? null;
  };
  const raw: Record<PredictorName, (number | null)[]> & { past: (number | null)[] } = {
    CAY: [], 'D/P': [], EXPD: [], NTIS: [], 'N-IP': [], TERM: [], DEFAULT: [], past: [...returns.past],
  };
  for (const date of returns.dates) {
    const i = index(date);
    const d = d12(date);
    raw['D/P'].push(i == null || d == null ? null : Math.log(d) - Math.log(i));
    raw.NTIS.push(ntis(date));
    raw.TERM.push(minus(lty(date), tbl(date)));
    raw.DEFAULT.push(minus(baa(date), aaa(date)));
    const now = lagged(date, 1);
    const yearAgo = lagged(date, 13);
    raw['N-IP'].push(now == null || yearAgo == null ? null : -(now - yearAgo));
    raw.CAY.push(latest(cayByEnd, date));
    raw.EXPD.push(latest(expdByEnd, date));
  }
  const standardise = (name: PredictorName | 'past') => {
    const quarterly = (quarterlyPredictors as readonly string[]).includes(name);
    const sample = raw[name].filter((value, t): value is number => {
      const date = returns.dates[t];
      return value != null && returns.future[t] != null && date >= start && date <= end
        && (!quarterly || isQuarterEnd(date));
    });
    const mean = arithmeticMean(sample);
    const sd = Math.sqrt(sampleVariance(sample));
    return { scale: { mean, sd }, values: raw[name].map((value) => (value == null ? null : (value - mean) / sd)) };
  };
  const predictors = {} as Record<PredictorName, (number | null)[]>;
  const scale = {} as PredictorPanel['scale'];
  for (const name of predictorNames) {
    const { scale: s, values } = standardise(name);
    predictors[name] = values;
    scale[name] = s;
  }
  const past = standardise('past');
  scale.past = past.scale;
  return { dates: [...returns.dates], predictors, past: past.values, scale, start, end };
}

export interface SlopeFit {
  /** Slope on the standardised predictor, a decimal a year per standard deviation. */
  slope: number;
  /** Newey–West t-statistic of the slope. */
  tStat: number;
  adjR2: number;
  nobs: number;
}

export interface ControlledFit extends SlopeFit {
  /** Slope on the standardised past one-year excess return, and its t-statistic. */
  pastSlope: number;
  pastTStat: number;
}

export interface PredictorSlopes {
  /** The predictor alone, as in the odd columns of Tables 3 and 4. */
  single: SlopeFit;
  /** The predictor with the past one-year excess return, as in the even columns. */
  controlled: ControlledFit;
}

export interface ObjectiveSlopes extends PredictorSlopes {
  /** single.slope less a first-order Stambaugh bias, a decimal a year per standard deviation. */
  biasAdjusted: number;
}

function fitSlopes(y: number[], x: number[], past: number[], lags: number): PredictorSlopes {
  const single = ols(y, [x], { errors: 'newey-west', lags });
  const both = ols(y, [x, past], { errors: 'newey-west', lags });
  return {
    single: { slope: single.coefficients[1], tStat: single.tStats[1], adjR2: single.adjR2, nobs: single.nobs },
    controlled: {
      slope: both.coefficients[1], tStat: both.tStats[1], adjR2: both.adjR2, nobs: both.nobs,
      pastSlope: both.coefficients[2], pastTStat: both.tStats[2],
    },
  };
}

function requireSameDates(panel: PredictorPanel, returns: OneYearExcessReturns): void {
  if (panel.dates.length !== returns.dates.length || panel.dates.some((date, t) => date !== returns.dates[t])) {
    throw new RangeError('The panel and the returns must have the same months');
  }
}

export interface ObjectiveOptions {
  /** Newey–West lags in months; quarterly predictors use a third of it. Default 12, the overlap of the returns. */
  lags?: number;
}

/**
 * Objective premia of Table 3 (pdf p. 19): the one-year excess return from t to t + 12 on each standardised predictor
 * at t, alone and with the past one-year excess return, over the panel's sample: every month for the monthly
 * predictors and the quarter-end months for CAY and EXPD. The paper uses a stationary block bootstrap for p-values
 * and bias; here the errors are Newey–West with `lags` lags, and the bias adjustment is first order: Stambaugh's bias of
 * the one-period slope from `predictiveSystem` and `biasCorrectedSlope` (one-month or one-quarter log excess returns
 * on the predictor), scaled to the one-year horizon by `impliedHorizonSlope`, b(1 + φ + … + φ^{h−1}). That scaling
 * treats a compounded simple return as the sum of log returns and ignores the bias of φ̂ inside the factor.
 */
export function objectivePremia(
  panel: PredictorPanel, returns: OneYearExcessReturns, options: ObjectiveOptions = {},
): Record<PredictorName, ObjectiveSlopes> {
  const { lags = 12 } = options;
  requireSameDates(panel, returns);
  const out = {} as Record<PredictorName, ObjectiveSlopes>;
  for (const name of predictorNames) {
    const quarterly = quarterlyPredictors.includes(name);
    const x = panel.predictors[name];
    const rows = panel.dates.flatMap((date, t) => (date >= panel.start && date <= panel.end && x[t] != null
      && returns.future[t] != null && panel.past[t] != null && (!quarterly || isQuarterEnd(date)) ? [t] : []));
    const step = quarterly ? 3 : 1;
    if (rows.some((t, i) => i > 0 && t - rows[i - 1] !== step)) {
      throw new RangeError(`objectivePremia: ${name} has a gap in the sample`);
    }
    const xs = rows.map((t) => x[t] as number);
    const fits = fitSlopes(rows.map((t) => returns.future[t] as number), xs, rows.map((t) => panel.past[t] as number),
      Math.round(lags / step));
    // One-period log excess return earned after each predictor date: the next month, or the next quarter's three.
    const nextPeriod = rows.map((t) => returns.monthly.slice(t + 1, t + 1 + step).reduce((sum, r) => sum + r, 0));
    const system = predictiveSystem([0, ...nextPeriod.slice(0, -1)], xs);
    const oneStep = biasCorrectedSlope(system.bHat, system.phiHat, system.sigmaUV, system.sigmaV2, system.T);
    const bias = impliedHorizonSlope(system.bHat - oneStep, system.phiHat, 12 / step);
    out[name] = { ...fits, biasAdjusted: fits.single.slope - bias };
  }
  return out;
}

export interface SubjectiveOptions {
  /** First and last survey, YYYY-MM-01. Default 1952-06 to 2020-12, Table 1's sample (pdf p. 9). */
  start?: string;
  end?: string;
  /** Newey–West lags in surveys. Default 2, a year. */
  lags?: number;
}

/**
 * Slopes of Table 4, Panel C (pdf p. 21): the Livingston premium on each standardised predictor, alone and with the
 * past one-year excess return, all taken in the month before the survey. The paper uses EWC p-values; here the
 * errors are Newey–West. N-IP starts in 1968-04, so its regressions start with the survey of 1968-06.
 */
export function subjectiveSlopes(
  panel: PredictorPanel, survey: LivingstonExpectations, options: SubjectiveOptions = {},
): Record<PredictorName, PredictorSlopes> {
  const { start = '1952-06-01', end = '2020-12-01', lags = 2 } = options;
  const month = new Map(panel.dates.map((date, t) => [date, t]));
  const out = {} as Record<PredictorName, PredictorSlopes>;
  for (const name of predictorNames) {
    const x = panel.predictors[name];
    const rows = survey.dates.flatMap((date, s) => {
      const t = month.get(monthDate(monthIndex(date) - 1));
      return date >= start && date <= end && t !== undefined && x[t] != null && panel.past[t] != null ? [[s, t]] : [];
    });
    out[name] = fitSlopes(rows.map(([s]) => survey.premium[s]), rows.map(([, t]) => x[t] as number),
      rows.map(([, t]) => panel.past[t] as number), lags);
  }
  return out;
}

// ---------------------------------------------------------------------------------------------------------------
// Real-time forecasts and the cyclicality ratios.

export interface RealTimeOptions {
  /** 'equal' weighs the past equally; 'exponential' by ν^age, with age in quarters since the return was realised. */
  weighting: 'equal' | 'exponential';
  /** Quarterly memory ν, the paper's λ. Default 0.982 (pdf p. 47). */
  nu?: number;
  /** Burn-in before the first out-of-sample error that sets the shrinkage, in quarters. Default 40, ten years. */
  burnIn?: number;
  /** First and last forecast quarter (its end month) of the slopes. Default 1952-06 to 2020-12, the survey sample. */
  start?: string;
  end?: string;
}

export interface RealTimeForecasts {
  /** Quarter-end months, YYYY-MM-01. */
  dates: string[];
  /** Shrunk forecasts Ê_{k,t} R^e_{t+1} of eq. (12) by predictor, a decimal a year; null before they exist. */
  shrink: Record<PredictorName, (number | null)[]>;
  /** Combination forecast of eq. (16), the mean of the available unshrunk forecasts, a decimal a year. */
  combination: (number | null)[];
  /** Slopes b^OOS_k of each forecast on its own standardised predictor, and of the combination on each predictor,
   * over the quarters from `start` to `end`, decimals a year per standard deviation. */
  slopes: { shrink: Record<PredictorName, number>; combination: Record<PredictorName, number> };
}

/** Weighted least squares of y on x with an intercept, through `ols` on rows scaled by √w. */
function weightedLine(y: readonly number[], x: readonly number[], w: readonly number[]): [number, number] {
  const root = w.map(Math.sqrt);
  const fit = ols(y.map((value, i) => value * root[i]), [root, x.map((value, i) => value * root[i])], { intercept: false });
  return [fit.coefficients[0], fit.coefficients[1]];
}

/**
 * Real-time forecasts of the one-year excess return (pdf pp. 43–47), once a quarter. At the end of quarter t an
 * investor fits eq. (10), the one-year return from s on the predictor at s, on the pairs whose return is realised by t
 * (s ≤ t − 4 quarters), with weight 1 or ν^{t − s − 4}, and forecasts a + b x_t; the historical mean of eq. (11) uses
 * the same returns and weights. Eq. (12) shrinks the forecast to that mean with the share s_t ∈ [0, 1] that minimises the
 * weighted squared errors of eqs. (13)–(14) of the forecasts made from the burn-in on and realised by t (clipped to
 * [0, 1]: the paper calls the forecast a weighted average). The combination of eq. (16) averages the unshrunk forecasts
 * of the predictors past their burn-in, as Table D.1 does (pdf p. 64). `expandingForecasts` of outOfSample.ts does not
 * fit here: it pairs x_s with the next one-period return and has no weights. The paper's sample starts in 1925;
 * N-IP starts in 1968 here, so its shrunk forecasts start in 1979.
 */
export function realTimeForecasts(
  panel: PredictorPanel, returns: OneYearExcessReturns, options: RealTimeOptions,
): RealTimeForecasts {
  const { weighting, nu = quarterlyMemory, burnIn = 40, start = '1952-06-01', end = '2020-12-01' } = options;
  requireSameDates(panel, returns);
  if (weighting === 'exponential' && !(nu > 0 && nu < 1)) {
    throw new RangeError('realTimeForecasts: ν must lie in (0, 1)');
  }
  if (!Number.isSafeInteger(burnIn) || burnIn < 1) {
    throw new RangeError('realTimeForecasts: burnIn must be a positive integer');
  }
  const h = 4;
  const rows = panel.dates.flatMap((date, t) => (isQuarterEnd(date) && date >= panel.start ? [t] : []));
  const dates = rows.map((t) => panel.dates[t]);
  const R = rows.map((t) => returns.future[t]);
  // ω by age in quarters: exponentialWeights gives (1 − ν)ν^age; the scale cancels in eqs. (10), (11) and (13).
  const weights = weighting === 'equal' ? rows.map(() => 1) : exponentialWeights(1 - nu, rows.length);
  const shrink = {} as RealTimeForecasts['shrink'];
  const unshrunk = {} as Record<PredictorName, (number | null)[]>;
  for (const name of predictorNames) {
    const x = rows.map((t) => panel.predictors[name][t]);
    const pairs = x.flatMap((value, s) => (value != null && R[s] != null ? [s] : []));
    if (pairs.length === 0) throw new RangeError(`realTimeForecasts: ${name} has no return to learn from`);
    const first = pairs[0];
    const forecast: (number | null)[] = x.map(() => null);
    const mean: (number | null)[] = x.map(() => null);
    const shrunk: (number | null)[] = x.map(() => null);
    x.forEach((value, t) => {
      const known = pairs.filter((s) => s + h <= t);
      if (value == null || known.length < 3) return;
      const w = known.map((s) => weights[t - s - h]);
      const [a, b] = weightedLine(known.map((s) => R[s] as number), known.map((s) => x[s] as number), w);
      forecast[t] = a + b * value;
      mean[t] = known.reduce((sum, s, i) => sum + w[i] * (R[s] as number), 0) / w.reduce((sum, v) => sum + v, 0);
      // Errors (13)–(14) of forecasts made at j from the burn-in on and realised by t, weighted by their age.
      let ed = 0;
      let dd = 0;
      for (let j = first + burnIn; j + h <= t; j++) {
        if (forecast[j] == null || R[j] == null) continue;
        const weight = weights[t - j - h];
        const d = (forecast[j] as number) - (mean[j] as number);
        ed += weight * ((R[j] as number) - (mean[j] as number)) * d;
        dd += weight * d * d;
      }
      if (t < first + burnIn + h) return;
      const s = dd === 0 ? 0 : Math.min(Math.max(ed / dd, 0), 1);
      shrunk[t] = s * forecast[t] + (1 - s) * mean[t];
    });
    shrink[name] = shrunk;
    unshrunk[name] = forecast.map((value, t) => (t >= first + burnIn ? value : null));
  }
  const combination = dates.map((_, t) => {
    const available = predictorNames.map((name) => unshrunk[name][t]).filter((value): value is number => value != null);
    return available.length === 0 ? null : arithmeticMean(available);
  });
  const slopeOn = (forecast: readonly (number | null)[], name: PredictorName) => {
    const x = rows.map((t) => panel.predictors[name][t]);
    const keep = dates.flatMap((date, t) =>
      (date >= start && date <= end && forecast[t] != null && x[t] != null ? [t] : []));
    return ols(keep.map((t) => forecast[t] as number), [keep.map((t) => x[t] as number)]).coefficients[1];
  };
  const slopes = { shrink: {}, combination: {} } as RealTimeForecasts['slopes'];
  for (const name of predictorNames) {
    slopes.shrink[name] = slopeOn(shrink[name], name);
    slopes.combination[name] = slopeOn(combination, name);
  }
  return { dates, shrink, combination, slopes };
}

/**
 * Cyclicality ratios of eqs. (7)–(8) and (15) (pdf pp. 37 and 46), over the predictors present in both arguments:
 * signed = Σ_k sgn(b_k) b̃_k / Σ_k |b_k| and absolute = Σ_k |b̃_k| / Σ_k |b_k|, where b_k are the realised-return
 * slopes (bias-adjusted in the paper) and b̃_k the slopes of a survey (eqs. 7–8, the paper's M₁ and M₂) or of
 * real-time forecasts (eq. 15, M₁* and M₂*). The paper writes β for the slopes and M for the ratios; the style guide
 * writes b and Cyc, since β is an exposure and M the SDF. `signed` is 1 when the survey moves with the predictors as
 * much as the objective premium, 0 when it does not move and −1 when it moves the opposite way.
 */
export function cyclicalityRatios(
  numerator: Partial<Record<PredictorName, number>>, denominator: Partial<Record<PredictorName, number>>,
): { signed: number; absolute: number } {
  const names = predictorNames.filter((name) => numerator[name] !== undefined && denominator[name] !== undefined);
  if (names.length === 0) throw new RangeError('cyclicalityRatios: no predictor has both slopes');
  let signed = 0;
  let absolute = 0;
  let base = 0;
  for (const name of names) {
    const b = denominator[name] as number;
    const tilde = numerator[name] as number;
    requireFinite([b, tilde], 'cyclicalityRatios');
    signed += Math.sign(b) * tilde;
    absolute += Math.abs(tilde);
    base += Math.abs(b);
  }
  return { signed: signed / base, absolute: absolute / base };
}

/** Nagel & Xu's reported values, decimals a year (their tables print percent), for setting ours beside theirs. */
export const nagelXu2023 = {
  /** Table 1, Panel A, Livingston, 1952Q2–2020Q4 (pdf p. 9). */
  livingston: { mean: 0.0409, sd: 0.0586 },
  /** Table 3, single-predictor OLS slopes and bias-adjusted slopes on realised returns, 1926-12 to 2020-12 (pdf p. 19). */
  realised: {
    CAY: { slope: 0.0478, biasAdjusted: 0.0324 },
    'D/P': { slope: 0.0640, biasAdjusted: 0.0601 },
    EXPD: { slope: -0.0648, biasAdjusted: -0.0644 },
    NTIS: { slope: -0.0523, biasAdjusted: -0.0487 },
    'N-IP': { slope: 0.0174, biasAdjusted: 0.0155 },
    TERM: { slope: 0.0413, biasAdjusted: 0.0440 },
    DEFAULT: { slope: 0.0332, biasAdjusted: 0.0284 },
  },
  /** Table 4, Panel C, slopes on the Livingston premium (pdf p. 21): each predictor alone, and the past one-year
   * excess return beside each predictor. */
  livingstonSlopes: {
    CAY: -0.0170, 'D/P': 0.0101, EXPD: -0.0037, NTIS: -0.0105, 'N-IP': 0.0562, TERM: 0.0106, DEFAULT: 0.0418,
  },
  livingstonPastSlopes: {
    CAY: -0.0270, 'D/P': -0.0278, EXPD: -0.0294, NTIS: -0.0283, 'N-IP': -0.0228, TERM: -0.0287, DEFAULT: -0.0179,
  },
  /** Signed cyclicality ratio for the stock market, the paper's surveys combined: M₁ of the baseline and M₁* of the
   * shrunk forecasts with equal and exponential weights, Figure 8 (pdf pp. 46–47). */
  signedCyclicality: { baseline: 0.16, shrinkEqual: 0.46, shrinkExponential: 0.25 },
} as const;
