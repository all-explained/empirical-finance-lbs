/**
 * Entropy of the stochastic discount factor for Part XIII (Chapters 47–48): the entropy of a lognormal SDF next to
 * its Hansen–Jagannathan bound, entropy as a sum of cumulants, entropy with jumps in consumption growth, the entropy
 * bound estimated from mean log excess returns, and the Alvarez–Jermann lower bound on the size of the permanent part
 * of the SDF, estimated from equity and long zero-coupon bonds.
 *
 * Units: one period is one month. Returns are monthly gross returns 1 + R and their logs r = log(1 + R), as decimals;
 * entropies are per month. `ff3-monthly` and `ff25-size-bm-monthly` store percent net returns, which
 * `logGrossFromPercent` turns into log gross returns, the one place where that happens.
 *
 * Sources.
 * - Backus, Chernov and Zin (2014), "Sources of entropy in representative agent models", Journal of Finance 69(1),
 *   51–99. Pages are those of the working-paper pdf of 11 July 2011, whose printed page is the pdf page − 1.
 * - Alvarez and Jermann (2005), "Using asset prices to measure the persistence of the marginal utility of wealth",
 *   Econometrica 73(6), 1977–2016. Pages are those of the JSTOR pdf, whose journal page is the pdf page + 1975.
 *
 * Symbols follow docs/STYLE_GUIDE.md §3 (table "Part XIII"). Backus, Chernov and Zin write m for the SDF M, r for the
 * gross return 1 + R and r^1 for the gross risk-free return 1 + R^f; their ρ − 1 is −γ, their β is δ, and their
 * jump parameters h, θ, δ are π_J, μ_J, σ_J here. Alvarez and Jermann write M^P, M^T and R_{t+1,∞} for M^P, M^T and
 * 1 + R^(∞)_{t+1}. The risk-free return from t to t + 1 is known at t, so its log is r^f_t.
 */
import { getColumn, seriesColumns, type ColumnName, type Series } from '../data/series';
import { cdf } from '../math/normal';
import { serialCovariance } from '../stats/ols';
import { gswMonthlyCurve, monthNumber } from './bonds';
import { entropy } from './optionBound';
import { arithmeticMean, logReturn } from './returns';

function requireNonnegative(value: number, name: string): void {
  if (!(Number.isFinite(value) && value >= 0)) throw new RangeError(`${name} must be a finite nonnegative number`);
}

// ---------------------------------------------------------------------------------------------------------------
// Entropy of a model SDF
// ---------------------------------------------------------------------------------------------------------------

/**
 * Entropy L(M) = log E[M] − E[log M] of a lognormal SDF whose log m has standard deviation σ(m): σ(m)²/2
 * (Backus, Chernov and Zin, pdf p. 5). The mean of m drops out.
 */
export function lognormalEntropy(sigmaLogM: number): number {
  requireNonnegative(sigmaLogM, 'σ(log M)');
  return sigmaLogM ** 2 / 2;
}

/**
 * The Hansen–Jagannathan bound σ(M)/E[M] of the same lognormal SDF, √(e^{σ(m)²} − 1): the largest Sharpe ratio of
 * any excess return it prices. With κ(s) = log E[e^{s m}], σ(M)²/E[M]² = e^{κ(2) − 2κ(1)} − 1, and κ(2) − 2κ(1) is
 * σ(m)² when m is normal (Backus, Chernov and Zin, Appendix A.2, pdf p. 28). For small σ(m) it is close to σ(m),
 * while the entropy is σ(m)²/2.
 */
export function lognormalMaxSharpe(sigmaLogM: number): number {
  requireNonnegative(sigmaLogM, 'σ(log M)');
  return Math.sqrt(Math.expm1(sigmaLogM ** 2));
}

export interface LognormalSdfPoint {
  /** σ(log M), per month. */
  sigma: number;
  /** L(M) = σ²/2, per month. */
  entropy: number;
  /** Largest monthly Sharpe ratio, √(e^{σ²} − 1). */
  maxSharpe: number;
}

/** The points (σ(log M), entropy, largest Sharpe ratio) of a lognormal SDF that Chapter 47's widget draws. */
export function lognormalSdfCurve(sigmaGrid: readonly number[]): LognormalSdfPoint[] {
  return sigmaGrid.map((sigma) => ({ sigma, entropy: lognormalEntropy(sigma), maxSharpe: lognormalMaxSharpe(sigma) }));
}

/**
 * Entropy as a sum of cumulants, eq. (3) of Backus, Chernov and Zin (pdf p. 6): with κ_j the j-th cumulant of
 * m = log M, L(M) = κ(1) − κ_1 = κ_2/2! + κ_3/3! + κ_4/4! + …, where κ(s) = log E[e^{s m}] = Σ_j κ_j s^j/j!.
 * `kappas[j − 1]` is κ_j; κ_1, the mean, never enters. When m is normal every cumulant beyond the variance is zero,
 * so only κ_2/2 remains: that is `lognormalEntropy`. The terms of order 3 and up are what skewness and fat tails,
 * such as jumps and disasters, add. Limit: the series is cut where `kappas` ends, so pass enough terms for it to
 * converge.
 */
export function entropyFromCumulants(kappas: readonly number[]): number {
  if (!kappas.every(Number.isFinite)) throw new RangeError('Cumulants must be finite');
  let factorial = 1;
  let sum = 0;
  for (let j = 2; j <= kappas.length; j++) {
    factorial *= j;
    sum += kappas[j - 1] / factorial;
  }
  return sum;
}

/** A power-utility SDF when monthly log consumption growth is normal plus a Poisson mixture of normal jumps. */
export interface JumpParams {
  /** Relative risk aversion γ; Backus, Chernov and Zin's ρ − 1 is −γ. */
  gamma: number;
  /** σ_N, standard deviation of the normal part of log consumption growth, per month (their v^{1/2}). */
  sigmaN: number;
  /** π_J, the mean number of jumps per month (their h). */
  jumpIntensity: number;
  /** μ_J, mean of one jump in log consumption growth (their θ). */
  jumpMean: number;
  /** σ_J, standard deviation of one jump (their δ). */
  jumpSd: number;
}

export interface JumpEntropy {
  /** γ²σ_N²/2, the entropy of the normal part. */
  normal: number;
  /** π_J (e^{−γμ_J + γ²σ_J²/2} − 1 + γμ_J), the entropy the jumps add. */
  jump: number;
  /** normal + jump, per month. */
  total: number;
}

/**
 * Entropy of the power-utility SDF m_{t+1} = log δ − γ Δc_{t+1} when Δc_{t+1} is a normal part N(μ, σ_N²) plus a
 * jump part: a Poisson number j of jumps with mean π_J, each N(μ_J, σ_J²) (Backus, Chernov and Zin, section 6.1,
 * pdf p. 22). The cumulant-generating function of the jump part is π_J (e^{sμ_J + s²σ_J²/2} − 1); at s = −γ, less
 * its mean term −γπ_Jμ_J, it is the jump entropy. Every jump cumulant enters, scaled by (−γ)^j.
 *
 * Their Table 4 (pdf p. 47) has 0.0023 in column 1 (γ = 5, σ_N = 0.0135, no jump), which this reproduces. Column 2
 * (σ_N = 0.0094, π_J = 0.01/12, μ_J = −0.3, σ_J = 0.15) prints 0.0051; the formula gives 0.0040 with those
 * parameters. 0.0051 is the jump term 0.0029 plus the normal term at the total variance of consumption growth,
 * 0.0135², instead of σ_N² (entropy.test.ts checks both).
 */
export function jumpEntropy({ gamma, sigmaN, jumpIntensity, jumpMean, jumpSd }: JumpParams): JumpEntropy {
  if (!Number.isFinite(gamma) || !Number.isFinite(jumpMean)) throw new RangeError('γ and μ_J must be finite');
  requireNonnegative(sigmaN, 'σ_N');
  requireNonnegative(jumpIntensity, 'π_J');
  requireNonnegative(jumpSd, 'σ_J');
  const normal = (gamma * sigmaN) ** 2 / 2;
  const s = -gamma;
  const jump = jumpIntensity * (Math.expm1(s * jumpMean + (s * jumpSd) ** 2 / 2) - s * jumpMean);
  return { normal, jump, total: normal + jump };
}

// ---------------------------------------------------------------------------------------------------------------
// The entropy bound in the data
// ---------------------------------------------------------------------------------------------------------------

/** A monthly series. `dates[t]` is the month of the return, from the end of the month before to its own end. */
export interface MonthlySeries {
  dates: string[];
  values: number[];
}

/** The equity data of the entropy bound: the market and RF from `ff3-monthly`, and the 25 size–B/M portfolios. */
export interface EquityRows {
  ff3: Series<'ff3-monthly'>;
  ff25: Series<'ff25-size-bm-monthly'>;
}

/** 'Mkt' is the market, Mkt-RF + RF of `ff3-monthly`; the others are the columns of `ff25-size-bm-monthly`. */
export type EquityColumn = 'Mkt' | ColumnName<'ff25-size-bm-monthly'>;

/** log(1 + R) of a net return R stored in percent. */
function logGrossFromPercent(percent: number | null, date: string): number {
  if (percent == null || !Number.isFinite(percent)) throw new RangeError(`Missing return at ${date}`);
  return logReturn(percent / 100);
}

/** Monthly log risk-free rate r^f_t = log(1 + RF/100), the one-month Treasury bill return of `ff3-monthly`. */
export function logRiskFree(ff3: Series<'ff3-monthly'>): MonthlySeries {
  const rf = getColumn(ff3, 'RF');
  return { dates: ff3.rows.map(([date]) => date), values: ff3.rows.map(([date], t) => logGrossFromPercent(rf[t], date)) };
}

/**
 * Monthly log excess returns r_{t+1} − r^f_t = log(1 + R_{t+1}) − log(1 + R^f_t) of the market or of one size–B/M
 * portfolio, against `ff3-monthly`'s RF, on the months of `ff3-monthly`. Portfolio months are matched by date.
 */
export function logExcessReturns(rows: EquityRows, column: EquityColumn): MonthlySeries {
  const { dates, values: rf } = logRiskFree(rows.ff3);
  let net: readonly (number | null)[];
  if (column === 'Mkt') {
    const premium = getColumn(rows.ff3, 'Mkt-RF');
    const riskFree = getColumn(rows.ff3, 'RF');
    net = premium.map((p, t) => (p == null || riskFree[t] == null ? null : p + (riskFree[t] as number)));
  } else {
    const portfolio = getColumn(rows.ff25, column);
    const byDate = new Map(rows.ff25.rows.map(([date], t) => [date, portfolio[t]]));
    net = dates.map((date) => byDate.get(date) ?? null);
  }
  return { dates, values: dates.map((date, t) => logGrossFromPercent(net[t], date) - rf[t]) };
}

/** A sample mean and its standard error. */
export interface Estimate {
  value: number;
  se: number;
}

/** The two samples of the entropy bound: every month of the data, and the months of `gsw-zero-coupon`. */
export type SamplePreset = 'all' | 'gsw';

/** First month of each preset, as an ISO date (null: the first month of the data); both run to the last month. */
export const samplePresets: Record<SamplePreset, { label: string; start: string | null }> = {
  all: { label: 'All months', start: null },
  gsw: { label: 'Months of the GSW curve', start: '1985-11-01' },
};

/** Newey and West's (1994) rule of thumb for the lag count, ⌊4 (T/100)^{2/9}⌋: 6 lags for 1,202 months, 5 for 490. */
function ruleOfThumbLags(months: number): number {
  return Math.floor(4 * (months / 100) ** (2 / 9));
}

/**
 * Covariance matrix of the sample means of the columns, Newey–West with `lags` lags (Bartlett weights): the
 * scores (x_t − x̄)/T passed to `serialCovariance` sum to the long-run covariance over T.
 */
function meanCovariance(columns: readonly (readonly number[])[], lags: number): number[][] {
  const T = columns[0].length;
  if (!Number.isInteger(lags) || lags < 0 || lags >= T) throw new RangeError('Lags must be an integer from 0 to T − 1');
  const means = columns.map(arithmeticMean);
  const scores = columns[0].map((_, t) => columns.map((column, j) => (column[t] - means[j]) / T));
  return serialCovariance(scores, lags, true);
}

function meanEstimate(values: readonly number[], lags: number): Estimate {
  return { value: arithmeticMean(values), se: Math.sqrt(meanCovariance([values], lags)[0][0]) };
}

export interface EntropyBoundOptions {
  preset: SamplePreset;
  /** Newey–West lags; default ⌊4 (T/100)^{2/9}⌋ (Newey and West, 1994). */
  lags?: number;
}

export interface EntropyBoundEstimate {
  preset: SamplePreset;
  /** First and last month and the number of months. */
  start: string;
  end: string;
  months: number;
  lags: number;
  /** Mean monthly log excess return of the market, a lower bound on the SDF's mean conditional entropy. */
  market: Estimate;
  /** The same for each of the 25 size–B/M portfolios, in column order. */
  portfolios: (Estimate & { name: ColumnName<'ff25-size-bm-monthly'> })[];
  /** The largest mean across the market and the 25 portfolios. */
  largest: Estimate & { name: EquityColumn };
}

/**
 * The entropy bound in the data, eq. (4) of Backus, Chernov and Zin (pdf p. 6): E[L_t(M_{t+1})] ≥ E[r_{t+1} − r^f_t]
 * for every return, so each mean monthly log excess return is a lower bound on the SDF's mean conditional entropy,
 * and the largest one is the tightest. Their benchmark is 1% a month (pdf p. 4). Each mean comes with a Newey–West
 * standard error.
 * Limit: the largest of 26 sample means is biased up, since the maximum picks the portfolio whose sampling error
 * happens to be most positive; its standard error is that of the chosen portfolio alone and ignores the search.
 */
export function entropyBoundEstimate(series: EquityRows, options: EntropyBoundOptions): EntropyBoundEstimate {
  const { start } = samplePresets[options.preset];
  const keep = series.ff3.rows.map(([date]) => start === null || date >= start);
  const pick = (s: MonthlySeries) => s.values.filter((_, t) => keep[t]);
  const market = logExcessReturns(series, 'Mkt');
  const dates = market.dates.filter((_, t) => keep[t]);
  if (dates.length < 2) throw new RangeError('The preset leaves fewer than two months');
  const lags = options.lags ?? ruleOfThumbLags(dates.length);
  const portfolios = seriesColumns['ff25-size-bm-monthly'].map((name) => (
    { name, ...meanEstimate(pick(logExcessReturns(series, name)), lags) }));
  const marketEstimate = meanEstimate(pick(market), lags);
  const largest = [{ name: 'Mkt' as EquityColumn, ...marketEstimate }, ...portfolios]
    .reduce((best, candidate) => (candidate.value > best.value ? candidate : best));
  return {
    preset: options.preset, start: dates[0], end: dates[dates.length - 1], months: dates.length, lags,
    market: marketEstimate, portfolios, largest,
  };
}

// ---------------------------------------------------------------------------------------------------------------
// The permanent part of the SDF
// ---------------------------------------------------------------------------------------------------------------

export interface LongBondReturns {
  maturityMonths: number;
  /** Month of each return: the bond is bought at the end of the month before and sold at the end of this one. */
  dates: string[];
  /** Monthly log holding return r^(n)_{t+1} = p^(n−1)_{t+1} − p^(n)_t. */
  r: number[];
  /** Log yield y^(n)_t per month (the GSW yield per year over 12), at purchase. */
  y: number[];
  /** Month pairs (t, t + 1) of the sample left out because t or t + 1 is a missing GSW month. */
  skipped: number;
}

/**
 * The monthly log holding return of the n-month zero-coupon bond, r^(n)_{t+1} = p^(n−1)_{t+1} − p^(n)_t with
 * p^(n)_t = −(n/12) y^(n)_t, and its yield per month at purchase, from the GSW curve rebuilt by `gswMonthlyCurve`.
 * `gsw-svensson-parameters` lacks twelve months in eleven gaps (1993-04 and 1993-05 are adjacent; issue #139); a
 * pair of months is used only when both are on the curve, so each missing month costs the pair before and after it.
 */
export function longBondReturns(params: Series<'gsw-svensson-parameters'>, maturityMonths: number): LongBondReturns {
  if (!Number.isSafeInteger(maturityMonths) || maturityMonths < 2) throw new RangeError('Maturity must be at least 2 months');
  const n = maturityMonths;
  const curve = gswMonthlyCurve(params, [n - 1, n]);
  const months = curve.dates.map(monthNumber);
  const out: LongBondReturns = { maturityMonths: n, dates: [], r: [], y: [], skipped: 0 };
  for (let t = 0; t + 1 < curve.dates.length; t++) {
    if (months[t + 1] !== months[t] + 1) continue;
    out.dates.push(curve.dates[t + 1]);
    out.r.push(((n - 1) / 12) * -curve.y[t + 1][0] + (n / 12) * curve.y[t][1]);
    out.y.push(curve.y[t][1] / 12);
  }
  out.skipped = months[months.length - 1] - months[0] - out.dates.length;
  return out;
}

/** How the long bond's term premium E[r^(∞)_{t+1} − r^f_t] is measured, as in Table I of Alvarez and Jermann. */
export type TermPremiumMeasure = 'holding' | 'yield';

export interface PermanentBoundOptions {
  /** 'holding': mean log holding return (their Panel B); 'yield': mean yield at purchase (Panels C and D). */
  termPremium?: TermPremiumMeasure;
  /** Bond maturities in months; default 300 and 348, the 25 and 29 years of Table I. */
  maturitiesMonths?: readonly number[];
  /** Newey–West lags; default 36, as Alvarez and Jermann (pdf p. 17). */
  lags?: number;
}

export interface PermanentBound {
  maturityMonths: number;
  /** First and last month of the common sample and its length. */
  start: string;
  end: string;
  months: number;
  /** Month pairs lost to missing GSW months (see `longBondReturns`). */
  skipped: number;
  /** E[r_{t+1} − r^f_t] of the risky asset, Table I column (1). */
  equityPremium: Estimate;
  /** E[r^(n)_{t+1} − r^f_t] or E[y^(n)_t − r^f_t] of the long bond, column (2). */
  termPremium: Estimate;
  /** L(1/(1 + R^f_t)), the entropy of the riskless bond's price, column (3). */
  riskFreeEntropy: Estimate;
  /** Lower bound on L(M^P)/L(M), eq. (7), column (4). */
  ratio: Estimate;
  /** Equity premium minus term premium, column (5). */
  numerator: Estimate;
  /** Normal probability that the numerator is negative, Φ(−numerator/se), column (6). */
  probNegative: number;
}

/**
 * The lower bound of Alvarez and Jermann on the share of the permanent part of the SDF in its entropy, their eq. (7)
 * (pdf p. 14), one result per maturity:
 *   L(M^P)/L(M) ≥ (E[r_{t+1} − r^f_t] − E[r^(∞)_{t+1} − r^f_t]) / (E[r_{t+1} − r^f_t] + L(1/(1 + R^f_t))),
 * with a long zero-coupon bond in place of the bond of infinite maturity, and every expectation a sample mean over
 * the months that all three series share. M is the one-month SDF M_{t+1} of §3 (their M_{t+1}/M_t), and M^P, M^T
 * are the one-month growths of its two parts.
 *
 * Derivation, in our words. Proposition 1 (pdf pp. 8–9) writes M = M^P M^T, with M^P a martingale, so
 * E_t[M^P_{t+1}] = 1 for its one-period growth, and M^T_{t+1} = 1/(1 + R^(∞)_{t+1}). So m = m^P − r^(∞),
 * E[M] = E[1/(1 + R^f_t)] and L(M^P) = −E[m^P], which give
 *   L(M) = log E[M] − E[m] = L(M^P) + L(1/(1 + R^f_t)) + E[r^(∞)_{t+1} − r^f_t].
 * Pricing any return, E_t[M^P_{t+1}(1 + R_{t+1})/(1 + R^(∞)_{t+1})] = 1, and Jensen's inequality give
 * L(M^P) ≥ E[r_{t+1} − r^(∞)_{t+1}] (their (4), averaged). With x = L(M^P) and c = L(1/(1 + R^f_t)) +
 * E[r^(∞)_{t+1} − r^f_t], L(M^P)/L(M) = x/(x + c). When c > 0 it rises with x, so x ≥ E[r − r^(∞)] gives the bound
 * above, which is then below 1; when c ≤ 0 the ratio is at least 1. Hence L(M^P)/L(M) ≥ min{1, bound}, their (5).
 * The scan of Proposition 2 cuts off the right margin, so this condition is derived here, not quoted.
 *
 * Standard errors: the delta method on the four sample means (equity excess return, term premium, e^{−r^f} and r^f),
 * whose covariance is Newey–West with `lags` lags; Alvarez and Jermann use 36 (pdf p. 17).
 * Limits: the ratio of sample means is biased in small samples (they discuss this, pdf p. 17); a 25- or 29-year bond
 * stands in for the bond of infinite maturity; the GSW curve extrapolates beyond the longest bonds it is fitted to.
 */
export function permanentBound(
  equity: MonthlySeries,
  longBond: Series<'gsw-svensson-parameters'>,
  shortRate: MonthlySeries,
  options: PermanentBoundOptions = {},
): PermanentBound[] {
  const { termPremium = 'holding', maturitiesMonths = [300, 348], lags = 36 } = options;
  const equityByDate = new Map(equity.dates.map((date, t) => [monthNumber(date), equity.values[t]]));
  const rfByDate = new Map(shortRate.dates.map((date, t) => [monthNumber(date), shortRate.values[t]]));
  return maturitiesMonths.map((maturity) => {
    const bond = longBondReturns(longBond, maturity);
    const rows = bond.dates.flatMap((date, t) => {
      const month = monthNumber(date);
      const [rx, rf] = [equityByDate.get(month), rfByDate.get(month)];
      if (rx === undefined || rf === undefined) return [];
      const tp = (termPremium === 'holding' ? bond.r[t] : bond.y[t]) - rf;
      return [{ date, z: [rx, tp, Math.exp(-rf), rf] }];
    });
    if (rows.length < 2) throw new RangeError('The equity, bond and short-rate series share fewer than two months');
    const columns = [0, 1, 2, 3].map((j) => rows.map((row) => row.z[j]));
    const means = columns.map(arithmeticMean);
    const V = meanCovariance(columns, lags);
    const se = (gradient: readonly number[]) => Math.sqrt(
      gradient.reduce((sum, gi, i) => sum + gradient.reduce((inner, gj, j) => inner + gi * V[i][j] * gj, 0), 0));
    const [a, b, priceMean] = means;
    // L(1/(1 + R^f)) = log E[e^{−r^f}] + E[r^f], through `entropy` with equal weights.
    const c = entropy(columns[2], columns[2].map(() => 1 / rows.length));
    const numerator = a - b;
    const denominator = a + c;
    const ratio = numerator / denominator;
    const numeratorSe = se([1, -1, 0, 0]);
    return {
      maturityMonths: maturity,
      start: rows[0].date,
      end: rows[rows.length - 1].date,
      months: rows.length,
      skipped: bond.skipped,
      equityPremium: { value: a, se: se([1, 0, 0, 0]) },
      termPremium: { value: b, se: se([0, 1, 0, 0]) },
      riskFreeEntropy: { value: c, se: se([0, 0, 1 / priceMean, 1]) },
      ratio: {
        value: ratio,
        se: se([(1 - ratio) / denominator, -1 / denominator, -ratio / (denominator * priceMean), -ratio / denominator]),
      },
      numerator: { value: numerator, se: numeratorSe },
      probNegative: cdf(-numerator / numeratorSe),
    };
  });
}
