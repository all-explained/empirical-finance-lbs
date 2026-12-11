/**
 * Measuring skill as dollar value added (Berk & van Binsbergen 2015, "Measuring skill in the mutual fund industry",
 * Journal of Financial Economics 118, 1–20), for Chapter 56. Pages are those of NBER working paper 18184 ("Measuring
 * managerial skill in the mutual fund industry", June 2012, revised August 2012) in
 * source/papers/BerkVanBinsbergen2015.pdf: printed page = pdf page − 2.
 *
 * Units. Returns are monthly decimal excess returns over the risk-free rate. Sizes are in $ millions, so value added
 * is in $ millions a month. The seeded panel comes from the Berk–Green economy of `fundFlows.ts`, run monthly.
 *
 * Notation follows docs/STYLE_GUIDE.md §3, Part XV. The paper's ε_it = R^n_it − R^B_it is ε^n_{i,t} here, because
 * ε_t is Berk & Green's shock to the active return; its β^j_i on Vanguard fund j is β_{i,j} on index fund j, whose
 * return R^j_t is R^idx_{j,t}; its orthogonal basis X^O (R^BO) is R^⊥_{j,t}, with coefficients ζ (Shanken's ζ here)
 * written β^⊥ and slopes θ (the GMM θ here) written as exposures of one index fund on another; S̄ and S̄_W are
 * S̄_ew and S̄_tw; the skill ratio's sort date τ is a month t (τ_t is a posterior standard deviation in Part XV), and
 * the m months dropped from each measurement window are T^drop (m is the log SDF).
 */
import { ols } from '../stats/ols';
import { meanStandardError } from '../stats/moments';
import { arithmeticMean } from './returns';
import { timeSeriesRegressions } from './timeSeriesTests';
import { simulateCohort, type BerkGreenParams } from './fundFlows';
import { normalRng } from '../math/rng';

function requireFiniteSeries(values: readonly number[], what: string, name: string): void {
  if (!values.every(Number.isFinite)) throw new RangeError(`${name}: ${what} must be finite numbers`);
}

function requireSameLength(a: readonly unknown[], b: readonly unknown[], name: string): void {
  if (a.length !== b.length) throw new RangeError(`${name}: series need the same number of months`);
}

// ---------------------------------------------------------------------------------------------------------------
// Value added, skill and alphas.

/**
 * Realised value added V_{i,t} = q_{i,t−1}(R^g_{i,t} − R^B_{i,t}) of one fund, month by month, eq. (5) (pdf p. 7):
 * the size at the end of the previous month times the gross excess return over the benchmark. Since
 * R^g_{i,t} = R^n_{i,t} + f_{i,t} (eq. 3), it is q_{i,t−1} f_{i,t} + q_{i,t−1} ε^n_{i,t}: the fees the manager takes
 * plus what investors gain or lose against the benchmark. Sizes in $ millions, returns monthly decimal excess returns,
 * so V_{i,t} is in $ millions a month. The paper deflates sizes to Y2000 dollars; this function takes them as given.
 */
export function valueAdded(
  sizePrev: readonly number[], grossExcess: readonly number[], benchmarkExcess: readonly number[],
): number[] {
  requireSameLength(sizePrev, grossExcess, 'valueAdded');
  requireSameLength(sizePrev, benchmarkExcess, 'valueAdded');
  if (!sizePrev.every((q) => q >= 0 && Number.isFinite(q))) throw new RangeError('valueAdded: sizes must be non-negative and finite');
  requireFiniteSeries(grossExcess, 'returns', 'valueAdded');
  requireFiniteSeries(benchmarkExcess, 'returns', 'valueAdded');
  return sizePrev.map((q, t) => q * (grossExcess[t] - benchmarkExcess[t]));
}

/** A fund's skill estimate and its standard error, $ millions a month. */
export interface SkillEstimate {
  /** Ŝ_i = (1/T_i) Σ_t V_{i,t}, eq. (7). */
  skill: number;
  /** σ(Ŝ_i) = √(Σ_t (V_{i,t} − Ŝ_i)²)/T_i, as in eq. (17). */
  standardError: number;
  /** T_i, the number of months. */
  months: number;
}

function skillMoments(values: readonly number[], name: string): SkillEstimate {
  if (values.length < 2) throw new RangeError(`${name}: needs at least two months`);
  requireFiniteSeries(values, 'value added', name);
  const T = values.length;
  const skill = arithmeticMean(values);
  const standardError = Math.sqrt(values.reduce((sum, v) => sum + (v - skill) ** 2, 0)) / T;
  return { skill, standardError, months: T };
}

/**
 * Skill S_i = E[V_{i,t}] (eq. 6) estimated by the time-series mean Ŝ_i = Σ_t V_{i,t}/T_i (eq. 7, pdf p. 7), with the
 * standard error of eq. (17), σ(Ŝ_i) = √(Σ_t (V_{i,t} − Ŝ_i)²)/T_i (pdf p. 18). That uses the divisor T_i, not
 * T_i − 1, so it is `meanStandardError` times √((T_i − 1)/T_i). $ millions a month; at least two months.
 */
export function skillEstimate(valueAddedSeries: readonly number[]): SkillEstimate {
  return skillMoments(valueAddedSeries, 'skillEstimate');
}

/**
 * The skill ratio SKR_{i,t} = Ŝ_{i,t}/σ(Ŝ_{i,t}), eq. (17) (pdf p. 18): the t-statistic of value added over the
 * fund's whole history up to month t (the sorting period), with σ(Ŝ) as in `skillEstimate`. Pass the V_{i,t} so far.
 * Dimensionless. Throws if every month has the same value added.
 */
export function skillRatio(valueAddedSoFar: readonly number[]): number {
  const { skill, standardError } = skillMoments(valueAddedSoFar, 'skillRatio');
  if (standardError === 0) throw new RangeError('skillRatio: value added does not vary');
  return skill / standardError;
}

/** A cross-sectional average of skill, $ millions a month, and the share of funds whose Ŝ_i is negative. */
export interface AverageSkill {
  /** S̄_ew (eq. 8) or S̄_tw (eq. 9). */
  mean: number;
  standardError: number;
  tStat: number;
  /** Share of funds with Ŝ_i < 0 (Table 3's "percent with less than zero"); it does not depend on the weighting. */
  shareBelowZero: number;
  /** N, the number of funds. */
  funds: number;
}

/**
 * The average skill across N funds, from each fund's value added series (pdf pp. 7–8). 'equal' is the ex-ante mean
 * S̄_ew = (1/N) Σ_i Ŝ_i (eq. 8), with the standard error `meanStandardError` of the Ŝ_i. 'time' is the ex-post mean
 * S̄_tw = Σ_i T_i Ŝ_i / Σ_i T_i (eq. 9), which weights each fund by its months, so it is the pooled mean of every
 * V_{i,t}. The paper reports a standard error for S̄_tw without a formula; this uses the weighted form
 * √(N/(N − 1) Σ_i w_i² (Ŝ_i − S̄_tw)²) with w_i = T_i/Σ_j T_j, which is `meanStandardError` when the weights are equal.
 * Like the paper's t-statistics, it treats funds as independent. $ millions a month; every fund needs a month.
 */
export function averageSkill(funds: readonly (readonly number[])[], weighting: 'equal' | 'time'): AverageSkill {
  const N = funds.length;
  if (N < 2) throw new RangeError('averageSkill: needs at least two funds');
  if (funds.some((v) => v.length === 0)) throw new RangeError('averageSkill: every fund needs at least one month');
  funds.forEach((v) => requireFiniteSeries(v, 'value added', 'averageSkill'));
  const skills = funds.map((v) => arithmeticMean(v));
  const shareBelowZero = skills.filter((s) => s < 0).length / N;
  if (weighting === 'equal') {
    const mean = arithmeticMean(skills);
    const standardError = meanStandardError(skills);
    return { mean, standardError, tStat: mean / standardError, shareBelowZero, funds: N };
  }
  if (weighting !== 'time') throw new RangeError("averageSkill: weighting must be 'equal' or 'time'");
  const total = funds.reduce((sum, v) => sum + v.length, 0);
  const weights = funds.map((v) => v.length / total);
  const mean = skills.reduce((sum, s, i) => sum + weights[i] * s, 0);
  const spread = skills.reduce((sum, s, i) => sum + (weights[i] * (s - mean)) ** 2, 0);
  const standardError = Math.sqrt((N / (N - 1)) * spread);
  return { mean, standardError, tStat: mean / standardError, shareBelowZero, funds: N };
}

/** A fund's alpha against a benchmark: the mean, its standard error and t-statistic, monthly decimals. */
export interface FundAlpha {
  alpha: number;
  standardError: number;
  tStat: number;
}

function alphaAgainst(returns: readonly number[], benchmark: readonly number[], name: string): FundAlpha {
  requireSameLength(returns, benchmark, name);
  if (returns.length < 2) throw new RangeError(`${name}: needs at least two months`);
  requireFiniteSeries(returns, 'returns', name);
  requireFiniteSeries(benchmark, 'returns', name);
  const excess = returns.map((r, t) => r - benchmark[t]);
  const alpha = arithmeticMean(excess);
  const standardError = meanStandardError(excess);
  return { alpha, standardError, tStat: alpha / standardError };
}

/**
 * Gross alpha α^g_i = (1/T_i) Σ_t (R^g_{i,t} − R^B_{i,t}) = (1/T_i) Σ_t (f_{i,t} + ε^n_{i,t}), eq. (4) (pdf p. 7),
 * against a given benchmark, with `meanStandardError`. Monthly decimal excess returns; the alpha is per month.
 */
export function grossAlpha(grossExcess: readonly number[], benchmarkExcess: readonly number[]): FundAlpha {
  return alphaAgainst(grossExcess, benchmarkExcess, 'grossAlpha');
}

/**
 * Net alpha α^n_i = (1/T_i) Σ_t (R^n_{i,t} − R^B_{i,t}) = (1/T_i) Σ_t ε^n_{i,t}, eqs. (1)–(2) (pdf p. 6), against a
 * given benchmark, with `meanStandardError`: what investors earn over their next best alternative, not the manager's
 * skill. Monthly decimal excess returns; the alpha is per month.
 */
export function netAlpha(netExcess: readonly number[], benchmarkExcess: readonly number[]): FundAlpha {
  return alphaAgainst(netExcess, benchmarkExcess, 'netAlpha');
}

// ---------------------------------------------------------------------------------------------------------------
// Benchmarks.

/** A fund's tradable benchmark each month and its projection coefficients on the index funds. */
export interface IndexBenchmark {
  /** R^B_{i,t}, monthly decimal excess returns. */
  benchmark: number[];
  /**
   * One row a month: β_{i,j} on each index fund j that month, 0 for an index fund that is not open yet or not used.
   * The coefficients change when an index fund opens.
   */
  loadings: number[][];
}

/** A fund's factor-model benchmark each month and its constant exposures β_i on the factors. */
export interface FactorBenchmark {
  benchmark: number[];
  loadings: number[];
}

/** An index fund needs this many months inside the sample to enter the basis; shorter ones are left out. */
const MIN_INDEX_MONTHS = 12;

/** The orthogonal, augmented basis of a set of index funds over one sample (Appendix A). */
interface IndexBasis {
  /** Index funds in the basis, earliest first (ties by input order): their positions in the input. */
  order: number[];
  /** First month of each basis fund. */
  starts: number[];
  /** R^⊥_{j,t} before each fund opens: the mean of the basis fund after it opens (the paper's augmented basis). */
  augmented: number[][];
  /** R^⊥_{j,t} with zeros before each fund opens (the paper's X̂^O). */
  zeroFilled: number[][];
  /** R^⊥_j = Σ_k transform[j][k] R^idx_{order[k]}: a lower-triangular matrix with a unit diagonal. */
  transform: number[][];
  /** Number of input index funds. */
  indexFunds: number;
}

/**
 * Appendix A (pdf pp. 33–35), for any number of index funds. Index funds enter in the order they start. Each one,
 * over the months it exists, is regressed by `ols` on a constant and the basis funds before it, which all exist
 * then; the intercept plus the residual is its basis fund, R^⊥_{j,t} = R^idx_{j,t} − Σ_k β_{j,k} R^⊥_{k,t} (the
 * appendix's R^BO_2t = R^B_2t − θ R^B_1t). Before an index fund starts, its basis fund is the mean of R^⊥_{j,t} after
 * (augmented) or zero (for the benchmark). Demeaned, the augmented columns are orthogonal to each other over the whole
 * sample, which is what makes Proposition 1 hold.
 *
 * Limit: an index fund with fewer than MIN_INDEX_MONTHS months in the sample, or too few months to regress it on the
 * basis before it, is left out (its loading is 0). The paper does not face this, because its funds have long lives.
 */
function indexBasis(indexFunds: readonly (readonly (number | null)[])[], months: number, name: string): IndexBasis {
  const starts = indexFunds.map((series, j) => {
    if (series.length !== months) throw new RangeError(`${name}: index fund ${j} needs one entry a month`);
    const start = series.findIndex((r) => r !== null);
    const begun = start < 0 ? [] : series.slice(start);
    if (!begun.every((r) => r !== null && Number.isFinite(r))) {
      throw new RangeError(`${name}: index fund ${j} may be missing only before it starts, and must be finite after`);
    }
    return start < 0 ? months : start;
  });
  const byStart = indexFunds.map((_, j) => j).sort((a, b) => starts[a] - starts[b] || a - b);
  const order: number[] = [];
  const basisStarts: number[] = [];
  const basis: number[][] = [];
  const transform: number[][] = [];
  for (const j of byStart) {
    const start = starts[j];
    const n = order.length;
    if (months - start < Math.max(MIN_INDEX_MONTHS, n + 2)) continue;
    const own = indexFunds[j].slice(start) as number[];
    const row = new Array<number>(n + 1).fill(0);
    row[n] = 1;
    let column: number[];
    if (n === 0) {
      column = own;
    } else {
      const fit = ols(own, basis.map((b) => b.slice(start)));
      const slopes = fit.coefficients.slice(1);
      column = own.map((r, s) => r - slopes.reduce((sum, beta, k) => sum + beta * basis[k][start + s], 0));
      for (let c = 0; c < n; c++) {
        for (let k = c; k < n; k++) row[c] -= slopes[k] * transform[k][c];
      }
    }
    const full = new Array<number>(months).fill(0);
    column.forEach((value, s) => { full[start + s] = value; });
    order.push(j);
    basisStarts.push(start);
    basis.push(full);
    transform.push(row);
  }
  const augmented = basis.map((full, k) => {
    const mean = arithmeticMean(full.slice(basisStarts[k]));
    return full.map((value, t) => (t < basisStarts[k] ? mean : value));
  });
  return { order, starts: basisStarts, augmented, zeroFilled: basis, transform, indexFunds: indexFunds.length };
}

/**
 * Proposition 1 (pdf p. 35): one OLS of R^g on a constant and the augmented basis gives coefficients β^⊥ (the paper's
 * ζ), and the benchmark is R^B_{i,t} = Σ_j β^⊥_j R^⊥_{j,t} with the zero-filled basis (eq. 20).
 */
function projectOnBasis(fundGross: readonly number[], basis: IndexBasis): { benchmark: number[]; coefficients: number[] } {
  const coefficients = basis.order.length === 0 ? [] : ols(fundGross, basis.augmented).coefficients.slice(1);
  const benchmark = fundGross.map((_, t) => coefficients.reduce((sum, z, k) => sum + z * basis.zeroFilled[k][t], 0));
  return { benchmark, coefficients };
}

/**
 * The tradable benchmark of eq. (16) (pdf p. 11), R^B_{i,t} = Σ_{j open at t} β_{i,j} R^idx_{j,t}: the projection of
 * the fund's gross excess return on the index funds investors could buy that month, when index funds start on
 * different dates (Table 1, pdf p. 12). `indexFunds` holds one series per index fund, aligned with `fundGross`, with
 * null in the months before it starts. Following Appendix A (pdf pp. 33–35), the index funds are turned into an
 * orthogonal basis in the order they start, missing months of the basis are filled with its mean (the augmented
 * basis), and one OLS regression of R^g_{i,t} on a constant and the augmented basis gives the coefficients; the
 * benchmark uses the basis with zeros where an index fund did not exist (Proposition 1, eq. 20).
 *
 * In sample, the coefficient on the first index fund is the full-sample slope of R^g on it (eq. 18), and the one on
 * the second basis fund is exactly the slope on the second index fund in the regression over the months both exist
 * (eq. 19's γ_2). The coefficient on the first index fund after the second opens is β − θγ_2, which equals eq. (19)'s
 * γ_1 in population (the proof's "linear projections are unique") but differs from the subsample OLS slope by
 * sampling error. Monthly decimal excess returns. Months before any index fund opens have a zero benchmark.
 */
export function benchmarkReturns(
  fundGross: readonly number[], indexFunds: readonly (readonly (number | null)[])[],
): IndexBenchmark {
  requireFiniteSeries(fundGross, 'returns', 'benchmarkReturns');
  const basis = indexBasis(indexFunds, fundGross.length, 'benchmarkReturns');
  const { benchmark, coefficients } = projectOnBasis(fundGross, basis);
  // Index funds open at t are a prefix of the order, so β_{i,order[c]} = Σ_{k ≥ c, open} β^⊥_k transform[k][c].
  const loadings = fundGross.map((_, t) => {
    const row = new Array<number>(basis.indexFunds).fill(0);
    const open = basis.starts.filter((s) => s <= t).length;
    for (let c = 0; c < open; c++) {
      for (let k = c; k < open; k++) row[basis.order[c]] += coefficients[k] * basis.transform[k][c];
    }
    return row;
  });
  return { benchmark, loadings };
}

/**
 * The factor-model benchmark (pdf p. 11), R^B_{i,t} = β_i' f_t, with β_i from the time-series regression of the
 * fund's gross excess return on a constant and the factors (`timeSeriesRegressions`, which runs `ols`). `factors` is
 * T × K, one row a month (for example MKT, SMB, HML and UMD for Fama–French–Carhart). Monthly decimal excess returns.
 * The paper treats this as a risk adjustment, not a benchmark investors could buy, since factor portfolios were not
 * tradable funds (Table 2, pdf p. 13).
 */
export function factorBenchmark(fundGross: readonly number[], factors: readonly (readonly number[])[]): FactorBenchmark {
  requireSameLength(fundGross, factors, 'factorBenchmark');
  const fit = timeSeriesRegressions(fundGross.map((r) => [r]), factors);
  const loadings = fit.beta[0];
  return { benchmark: factors.map((row) => row.reduce((sum, f, k) => sum + loadings[k] * f, 0)), loadings };
}

// ---------------------------------------------------------------------------------------------------------------
// The seeded fund panel.

/** One fund of a seeded panel. Every series has one entry per month the fund is open, from its first month. */
export interface PanelFund {
  /** α_i: the manager's true skill on the first dollar, per month (Berk & Green). */
  alpha: number;
  /** Panel month (from 0) of the fund's first return. */
  open: number;
  /** The panel month in which the fund closes, or null if it is open at the end. */
  closingMonth: number | null;
  /** β_{i,j}: the fund's true exposure to each index fund (0 on those that start after the fund opens). */
  exposure: number[];
  /** q_{i,t−1}: assets at the start of each month, $ millions. */
  sizePrev: number[];
  /** R^g_{i,t}, R^n_{i,t}: gross (before fees) and net excess returns over the risk-free rate, monthly decimals. */
  gross: number[];
  net: number[];
  /** f_{i,t}: the fee, monthly decimal. */
  fee: number[];
  /** The true benchmark Σ_j β_{i,j} R^idx_{j,t}, monthly decimal excess returns. */
  benchmark: number[];
  /** The true V_{i,t} = q_{i,t−1}(R^g_{i,t} − R^B_{i,t}), $ millions a month. */
  valueAdded: number[];
}

/** A seeded monthly panel of funds and index funds. */
export interface FundPanel {
  months: number;
  /** First month of each index fund. */
  indexStarts: number[];
  /** R^idx_{j,t}: one series per index fund over every panel month, null before it starts. */
  indexReturns: (number | null)[][];
  funds: PanelFund[];
}

export interface FundPanelOptions {
  /** Number of funds; they open in equal numbers in each year. Default 2000. */
  funds?: number;
  /** Panel length in years. Default 35, about the 411 months of the paper's panel (pdf p. 17). */
  years?: number;
  /** Years (from the panel's start) in which the index funds open. Default Table 1's dates from 1976 (pdf p. 12) that fall inside the panel. */
  indexStartYears?: number[];
}

/**
 * Table 1 (pdf p. 12) in years after 1976: the S&P 500 fund (1976), Extended Market (1987), Small-Cap and the two
 * international funds (1990), Value and Balanced (1992), Emerging Markets (1994); the three 1998 funds are left out.
 */
const INDEX_START_YEARS = [0, 11, 14, 16, 18];

/**
 * Made-up round numbers for the seeded index funds, monthly: the first (a market fund) has mean 0.6% and volatility
 * 4.5%; each later one has mean 0.5%, volatility 5% and correlation 0.8 with the first. They are not estimates.
 */
const INDEX_RETURNS = { marketMean: 0.006, marketSd: 0.045, otherMean: 0.005, otherSd: 0.05, correlation: 0.8 };

/** Exposures: β on the first index fund is 1 + 0.2 z, on each later one already open 0.3 z, with z ~ N(0, 1). */
const EXPOSURE = { marketMean: 1, marketSd: 0.2, otherSd: 0.3 };

/** Odd constant that gives the index funds and exposures their own random stream from the same seed. */
const INDEX_STREAM = 0x9e3779b9;

/**
 * A seeded monthly panel from the Berk–Green economy of `fundFlows.ts` (pdf pp. 6–8 for the measures it feeds).
 * `params` must be monthly, `bgParams({ periodsPerYear: 12 })`. The funds are `simulateCohort(seed, params, funds,
 * months)`: fund k opens at the start of year ⌊k · years/funds⌋ and lives the first periods of its path, so it learns,
 * grows and closes as in Berk & Green, and a path cut at the panel's end is the same path as a shorter simulation.
 * Each fund also holds a passive exposure β_{i,j} on the seeded index funds open when it opens (the index funds start
 * in different years, as in Table 1), so R^B_{i,t} = Σ_j β_{i,j} R^idx_{j,t} and
 * R^g_{i,t} = R^B_{i,t} + R^g_t(Berk–Green), R^n_{i,t} = R^B_{i,t} + R^n_t(Berk–Green); the fund's true value added is
 * V_{i,t} = q_{i,t−1}(R^g_{i,t} − R^B_{i,t}), whose expectation given investors' information is q_{i,t−1} f, since
 * net alpha is zero. Sizes in $ millions, returns monthly decimal excess returns over the risk-free rate.
 *
 * Limits: the fee is constant, as in Berk & Green; exposures do not change over a fund's life and never load on an
 * index fund that opens later, so the true benchmark is always tradable.
 */
export function simulateFundPanel(seed: number, params: BerkGreenParams, options: FundPanelOptions = {}): FundPanel {
  if (params.periodsPerYear !== 12) throw new RangeError('simulateFundPanel: params must be monthly (periodsPerYear: 12)');
  const { funds = 2000, years = 35 } = options;
  const indexStartYears = options.indexStartYears ?? INDEX_START_YEARS.filter((y) => y < years);
  if (!(Number.isSafeInteger(funds) && funds >= 1)) throw new RangeError('simulateFundPanel: funds must be a positive integer');
  if (!(Number.isSafeInteger(years) && years >= 1)) throw new RangeError('simulateFundPanel: years must be a positive integer');
  if (!indexStartYears.every((y) => Number.isSafeInteger(y) && y >= 0 && y < years)) {
    throw new RangeError('simulateFundPanel: index funds must start in a year of the panel');
  }
  const months = 12 * years;
  const z = normalRng((seed ^ INDEX_STREAM) >>> 0);
  const { marketMean, marketSd, otherMean, otherSd, correlation } = INDEX_RETURNS;
  const indexStarts = indexStartYears.map((y) => 12 * y);
  const draws = Array.from({ length: months }, () => indexStarts.map(() => z()));
  const indexReturns = indexStarts.map((start, j) => draws.map((row, t) => {
    if (t < start) return null;
    if (j === 0) return marketMean + marketSd * row[0];
    return otherMean + otherSd * (correlation * row[0] + Math.sqrt(1 - correlation ** 2) * row[j]);
  }));
  const paths = simulateCohort(seed, params, funds, months);
  const panelFunds = paths.map((path, k) => {
    const open = 12 * Math.floor((k * years) / funds);
    const exposure = indexStarts.map((start, j) => {
      const draw = z();
      if (start > open) return 0;
      return j === 0 ? EXPOSURE.marketMean + EXPOSURE.marketSd * draw : EXPOSURE.otherSd * draw;
    });
    const periods = path.periods.slice(0, months - open);
    const benchmark = periods.map((_, s) => exposure.reduce((sum, b, j) => (b === 0 ? sum : sum + b * (indexReturns[j][open + s] as number)), 0));
    const closes = path.closingPeriod !== null && path.closingPeriod <= months - open;
    return {
      alpha: path.alpha,
      open,
      closingMonth: closes ? open + periods.length - 1 : null,
      exposure,
      sizePrev: periods.map((p) => p.size),
      gross: periods.map((p, s) => benchmark[s] + p.grossReturn),
      net: periods.map((p, s) => benchmark[s] + p.netReturn),
      fee: periods.map(() => params.fee),
      benchmark,
      valueAdded: periods.map((p) => p.size * p.grossReturn),
    };
  });
  return { months, indexStarts, indexReturns, funds: panelFunds };
}

/** The index basis over panel months [from, to), built once for every fund with that sample. */
function basisCache(indexReturns: readonly (readonly (number | null)[])[], name: string): (from: number, to: number) => IndexBasis {
  const bases = new Map<string, IndexBasis>();
  return (from, to) => {
    const key = `${from}:${to}`;
    let basis = bases.get(key);
    if (!basis) {
      basis = indexBasis(indexReturns.map((series) => series.slice(from, to)), to - from, name);
      bases.set(key, basis);
    }
    return basis;
  };
}

/** A panel fund's value added and net abnormal return against the benchmark estimated over its whole life. */
export interface EstimatedFund {
  /** Position of the fund in `panel.funds`. */
  fund: number;
  /** V̂_{i,t} = q_{i,t−1}(R^g_{i,t} − R̂^B_{i,t}), $ millions a month. */
  valueAdded: number[];
  /** ε^n_{i,t} = R^n_{i,t} − R̂^B_{i,t}, monthly decimals. */
  netAbnormal: number[];
}

/**
 * Table 3's measure on a panel (pdf pp. 17–18): for each fund, the benchmark of `benchmarkReturns` estimated over
 * its whole life, and the value added and net abnormal return against it, ready for `averageSkill`.
 *
 * Limit: a fund with fewer than MIN_INDEX_MONTHS (12) months is left out, because its regression on the index funds
 * needs months. In a Berk–Green panel those are funds that closed after bad returns, so the averages are a little
 * higher than over every fund.
 */
export function panelValueAdded(panel: FundPanel): EstimatedFund[] {
  const basisFor = basisCache(panel.indexReturns, 'panelValueAdded');
  return panel.funds.flatMap((fund, i) => {
    const months = fund.gross.length;
    if (months < MIN_INDEX_MONTHS) return [];
    const { benchmark } = projectOnBasis(fund.gross, basisFor(fund.open, fund.open + months));
    return [{
      fund: i,
      valueAdded: valueAdded(fund.sizePrev, fund.gross, benchmark),
      netAbnormal: fund.net.map((r, t) => r - benchmark[t]),
    }];
  });
}

// ---------------------------------------------------------------------------------------------------------------
// Persistence.

export interface PersistenceOptions {
  /** h: the measurement horizon in months (the paper uses 36 to 120). */
  horizon: number;
  /** What to sort on and measure: value added (the skill ratio) or net alpha. Default 'valueAdded'. */
  sortOn?: 'valueAdded' | 'netAlpha';
  /** Months of history a fund needs to be sorted. Default 24, as the paper (pdf p. 19). */
  minHistory?: number;
  /** T^drop, the paper's m: months dropped at the start of each fund's measurement window. Default 18 (pdf p. 19). */
  dropMonths?: number;
  /** Number of portfolios. Default 10. */
  groups?: number;
}

/** One decile's out-of-sample record: the mean over months of its monthly average, and that mean's standard error. */
export interface DecileRecord {
  mean: number;
  standardError: number;
  months: number;
}

export interface PersistenceSort {
  horizon: number;
  sortOn: 'valueAdded' | 'netAlpha';
  /**
   * Sort months t, latest first: funds are sorted on data before t and measured on months t, …, t + h − 1. A date with
   * fewer funds than groups is skipped.
   */
  sortDates: number[];
  /** Bottom decile first. Value added in $ millions a month; net alpha in monthly decimals. */
  deciles: DecileRecord[];
  /** Share of months in which the top decile's average beats the bottom decile's (Table 4, pdf p. 21). */
  topBeatsBottom: number;
  /** Mean and standard error of the monthly top-minus-bottom difference, over months both deciles have funds. */
  spread: DecileRecord;
}

/**
 * The persistence test of pdf pp. 18–19 (Figure 2 and Table 4, pdf pp. 20–21). Sort dates run back from the panel's
 * end in steps of h, so the last month is always used (footnote 13). At each sort date t, every open fund with at
 * least `minHistory` months is ranked on its skill ratio (eq. 17) over its whole history before t, with value added
 * from `benchmarkReturns` estimated on that history alone, and split into deciles. Over the next h months the
 * benchmark of each fund is estimated again on those months only, so estimation errors in the sorting period cannot
 * carry over; funds with fewer than T^drop months in the window are dropped, and so are the first T^drop months of the
 * rest (the selection that comes from needing T^drop months). Each decile's value added is averaged over its funds
 * month by month, equally weighted; the record is the mean of those monthly averages over every window, with
 * `meanStandardError`. With `sortOn: 'netAlpha'` the same sort ranks funds on the t-statistic (same formula) of the
 * net abnormal return ε^n_{i,t} = R^n_{i,t} − R^B_{i,t} and measures its out-of-sample mean, as on pdf p. 21, though
 * equally weighted. The benchmark is projected from gross returns; with a constant fee the loadings are those of net
 * returns too.
 *
 * Limits: a fund that closes inside a window counts in the months it was open, and a fund that opens inside one is
 * not in that window's deciles. The standard errors treat months as independent, as the paper's do. Returns in
 * monthly decimal excess returns, sizes in $ millions.
 */
export function persistenceSort(panel: FundPanel, options: PersistenceOptions): PersistenceSort {
  const { horizon, sortOn = 'valueAdded', minHistory = 24, dropMonths = 18, groups = 10 } = options;
  const { months, indexReturns, funds } = panel;
  if (!(Number.isSafeInteger(horizon) && horizon >= 1 && horizon < months)) {
    throw new RangeError('persistenceSort: horizon must be a positive whole number of months, shorter than the panel');
  }
  if (!(Number.isSafeInteger(minHistory) && minHistory >= 2)) throw new RangeError('persistenceSort: minHistory must be at least 2');
  if (!(Number.isSafeInteger(dropMonths) && dropMonths > indexReturns.length + 1)) {
    throw new RangeError('persistenceSort: dropMonths must exceed the number of index funds plus one, so each regression fits');
  }
  if (!(Number.isSafeInteger(groups) && groups >= 2)) throw new RangeError('persistenceSort: groups must be at least 2');
  if (sortOn !== 'valueAdded' && sortOn !== 'netAlpha') throw new RangeError("persistenceSort: sortOn must be 'valueAdded' or 'netAlpha'");
  const basisFor = basisCache(indexReturns, 'persistenceSort');
  // The measure of fund i over panel months [from, to): V_{i,t} or ε^n_{i,t} against a benchmark estimated there.
  const measure = (fund: PanelFund, from: number, to: number): number[] => {
    const [a, b] = [from - fund.open, to - fund.open];
    const { benchmark } = projectOnBasis(fund.gross.slice(a, b), basisFor(from, to));
    return sortOn === 'valueAdded'
      ? valueAdded(fund.sizePrev.slice(a, b), fund.gross.slice(a, b), benchmark)
      : fund.net.slice(a, b).map((r, s) => r - benchmark[s]);
  };
  const series: number[][] = Array.from({ length: groups }, () => []);
  const spreads: number[] = [];
  let wins = 0;
  const sortDates: number[] = [];
  for (let start = months - horizon; start >= minHistory; start -= horizon) {
    const end = start + horizon;
    const ranked = funds
      .filter((fund) => start - fund.open >= minHistory && fund.open + fund.sizePrev.length > start)
      .map((fund) => ({ fund, signal: skillRatio(measure(fund, fund.open, start)) }))
      .sort((x, y) => x.signal - y.signal);
    if (ranked.length < groups) continue;
    sortDates.push(start);
    const sums = Array.from({ length: groups }, () => new Array<number>(horizon).fill(0));
    const counts = Array.from({ length: groups }, () => new Array<number>(horizon).fill(0));
    ranked.forEach(({ fund }, r) => {
      const group = Math.floor((r * groups) / ranked.length);
      const last = Math.min(end, fund.open + fund.sizePrev.length);
      if (last - start <= dropMonths) return;
      measure(fund, start, last).slice(dropMonths).forEach((x, s) => {
        sums[group][dropMonths + s] += x;
        counts[group][dropMonths + s] += 1;
      });
    });
    for (let s = 0; s < horizon; s++) {
      for (let g = 0; g < groups; g++) if (counts[g][s] > 0) series[g].push(sums[g][s] / counts[g][s]);
      const [bottom, top] = [counts[0][s], counts[groups - 1][s]];
      if (bottom > 0 && top > 0) {
        const difference = sums[groups - 1][s] / top - sums[0][s] / bottom;
        spreads.push(difference);
        if (difference > 0) wins += 1;
      }
    }
  }
  const record = (values: readonly number[]): DecileRecord => (values.length < 2
    ? { mean: NaN, standardError: NaN, months: values.length }
    : { mean: arithmeticMean(values), standardError: meanStandardError(values), months: values.length });
  return {
    horizon,
    sortOn,
    sortDates,
    deciles: series.map(record),
    topBeatsBottom: spreads.length === 0 ? NaN : wins / spreads.length,
    spread: record(spreads),
  };
}
