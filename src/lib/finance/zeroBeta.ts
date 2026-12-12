/**
 * The zero-beta rate for Chapter 66: the expected return of a portfolio with zero beta to every priced factor, first as
 * the free intercept of the Chapter 17 cross-sectional regression, then as Di Tella, Hébert, Kurlat & Wang's
 * conditional rate R⁰_t = ϑ'x_t, estimated by exactly identified GMM.
 *
 * Source: Di Tella, Hébert, Kurlat & Wang (2024, JPE; NBER WP 31596, August 2023), cited by the working paper's pdf
 * pages (printed page = pdf page − 2). The Euler equation, eq. (1), holds for any return, and the zero-beta rate sits
 * about 7.6% a year above the bill yield (pdf pp. 3–4). The SDF is linear in the factors with the zero-beta rate as
 * its intercept, eqs. (9)–(11) (pdf pp. 13–14), and the rate is linear in centred instruments, eq. (12) (pdf p. 14).
 * The infeasible three-step procedure ends in the OLS of eq. (13) (pdf p. 15). The residuals of eq. (14) and the
 * projection H(θ) = I − ββ⁺ give the moments (pdf p. 16); the minimum-variance unit-investment zero-beta portfolio,
 * eq. (15), selects one zero-beta moment per instrument, so the system is exactly identified, and the covariance is
 * Ledoit–Wolf shrunk (pdf p. 17). Given ϑ, the betas are plain OLS (pdf p. 18). Test assets, factors, instruments and
 * the sample, March 1973 to December 2020 (574 months), are on pdf pp. 18–22. Table 1 is on pdf p. 23; the 8.3% real rate (12.0%
 * nominal less 3.7% inflation), its 9.3% standard deviation and the 7.6% spread are on pdf p. 22; the Sharpe ratio of
 * about 0.8 and the reading of the coefficients are on pdf p. 24.
 *
 * Notation (docs/STYLE_GUIDE.md §3, Part XVII): the paper's γ is ϑ here (γ is risk aversion), its Z_t is x_t (a
 * predictor known at t), its α_i are the first-pass intercepts a_i, its R_{b,t} is R^f_t, its F_{j,t} are f_{j,t}, its
 * H(θ) is Π_β and its ι is 𝟏. Row t of a panel is the return month t, so the rate and the instruments that price it,
 * known when the month starts, are R⁰_{t−1}, R^f_{t−1} and x_{t−1}.
 *
 * Units: returns, rates and the bill yield are decimals per month; the term spread and the excess bond premium are
 * decimals a year and unemployment a fraction, as in the paper's footnote 18 (pdf p. 24), so the slopes compare with
 * Table 1 as printed and only its constant is 100 times ours. Outputs named `annualised` multiply monthly means and
 * standard deviations of rates by 12, the paper's convention (footnote 17, pdf p. 22), and Sharpe ratios by √12.
 */
import { getColumn, type ColumnName, type Series, type SeriesId } from '../data/series';
import { chiSquareSurvival } from '../math/distributions';
import { inverse, matMul, solve, transpose } from '../math/linalg';
import { mulberry32, normalRng } from '../math/rng';
import { gmm } from '../stats/gmm';
import { annualiseSharpe, sharpeRatio } from '../stats/moments';
import { ols } from '../stats/ols';
import { crossSectionalRegression, famaMacBeth, shankenCorrection } from './crossSection';
import { arithmeticMean, sampleVariance } from './returns';
import { betas, sampleCovariance, sampleMeans, securityMarketLine } from './portfolio';
import { timeSeriesRegressions } from './timeSeriesTests';

/** The paper's sample of return months, March 1973 to December 2020: 574 months (pdf pp. 21–22). */
export const DI_TELLA_SAMPLE = { start: '1973-03-01', end: '2020-12-01' } as const;

/** Table 1, column (1), of Di Tella et al. (pdf p. 23), as printed: slopes on the instruments and the constant in
 * percent a month. Their standard errors are in `se`. */
export const DI_TELLA_TABLE_1 = {
  bill: 2.747, unemployment: 0.0629, ebp: -0.993, term: 0.297, inflation: -2.196, constant: 1.002,
  se: { bill: 0.706, unemployment: 0.082, ebp: 0.256, term: 0.0966, inflation: 0.909, constant: 0.112 },
  wald: 35.74,
} as const;

export type ZeroBetaAssets = 'size-beta' | 'size-bm' | 'industry';
export type InstrumentName = 'bill' | 'unemployment' | 'ebp' | 'term' | 'inflation';

/** The instruments in the order of Table 1. */
export const INSTRUMENTS: readonly InstrumentName[] = ['bill', 'unemployment', 'ebp', 'term', 'inflation'];

export interface ZeroBetaData {
  ff5: Series<'ff5-monthly'>;
  sizeBeta: Series<'ff25-size-beta-monthly'>;
  sizeBm: Series<'ff25-size-bm-monthly'>;
  industry: Series<'ff30-industry-monthly'>;
  goyalWelch: Series<'goyal-welch-monthly'>;
  ebp: Series<'fed-ebp-monthly'>;
  unemployment: Series<'fred-unrate-monthly'>;
}

/** A monthly panel for the zero-beta estimators. Row t of every matrix is month t. */
export interface ZeroBetaPanel {
  /** Return months t, first of the month. */
  dates: string[];
  names: string[];
  /** T × N raw returns R_{i,t}. */
  returns: number[][];
  /** Raw market return R_{m,t}; its excess over R⁰_{t−1} is the first factor. */
  market: number[];
  /** T × (K − 1) factors other than the market, zero-investment returns. */
  factors: number[][];
  factorNames: string[];
  /** T × L instruments x_{t−1}, known when month t starts, not centred. */
  instruments: number[][];
  instrumentNames: string[];
  /** Bill return of month t, R^f_{t−1}: known when month t starts. */
  riskFree: number[];
  /** Realised inflation of month t, to turn nominal rates into real ones. */
  inflation: number[];
}

function mean(values: readonly number[]): number {
  return arithmeticMean(values);
}

function sd(values: readonly number[]): number {
  return Math.sqrt(sampleVariance(values));
}

function dot(x: readonly number[], y: readonly number[]): number {
  let total = 0;
  for (let i = 0; i < x.length; i++) total += x[i] * y[i];
  return total;
}

function column(rows: readonly (readonly number[])[], j: number): number[] {
  return rows.map((row) => row[j]);
}

/** The first day of the month k months before `date` (k may be negative). */
function shiftMonth(date: string, k: number): string {
  const [year, month] = date.split('-').map(Number);
  const index = year * 12 + (month - 1) - k;
  return `${Math.floor(index / 12)}-${String((index % 12) + 1).padStart(2, '0')}-01`;
}

/** A lookup of one column by date that throws on a missing month or value. */
function byDate<I extends SeriesId>(series: Series<I>, name: ColumnName<NoInfer<I>>): (date: string) => number {
  const values = getColumn(series, name);
  const index = new Map(series.rows.map(([date], i) => [date, i]));
  return (date) => {
    const i = index.get(date);
    const value = i === undefined ? null : values[i];
    if (value === null) throw new RangeError(`zeroBetaPanel: ${series.id} has no ${name} for ${date}`);
    return value;
  };
}

function percentColumns<I extends SeriesId>(series: Series<I>) {
  return series.columns.slice(1).map((c) => {
    const at = byDate(series, c.name as ColumnName<I>);
    return { name: c.name as string, at: (date: string) => at(date) / 100 };
  });
}

/**
 * The monthly panel of Di Tella et al. rebuilt from public series, return months start to end (inclusive).
 *
 * Shortcuts, each a substitution for the paper's data (pdf pp. 18–21):
 * - Test assets: French's 25 size–beta, 25 size–B/M and 30 industry portfolios (80) stand in for the paper's 81
 *   CRSP–Compustat sorts on beta, size and value, investment or profitability, plus 49 industries (130). Only 25 are
 *   beta-sorted, so the betas spread less and the zero-beta portfolio leans more on poorly estimated residuals, the
 *   risk the paper names for FF25 alone.
 * - Factors: the five Fama–French factors, and two bond factors rebuilt from Goyal–Welch returns: the long-term
 *   government bond return `ltr` minus the bill `Rfree` (the paper uses a 6–10 year Treasury portfolio) and the
 *   corporate bond return `corpr` minus `ltr` (the paper's default factor). Goyal–Welch's bond returns switch to
 *   Bloomberg indices in 2022, after the paper's sample.
 * - Instruments, dated the month before the return: the 3-month bill yield `tbl` / 12 (Table 1's "RF", a monthly yield),
 *   civilian unemployment `UNRATE` (U-3; the paper names U-6, which starts only in 1994), the excess bond premium, the
 *   term spread `lty` − `tbl` (Goyal–Welch's long government yield, not the 10-year yield), and the mean of the twelve
 *   monthly CPI changes `infl` up to month t − 1 (simple, not log, changes, and without the release lag).
 * - The bill rate and the market return are Fama–French's one-month bill `RF` and `Mkt-RF` + `RF`.
 */
export function zeroBetaPanel(
  data: ZeroBetaData,
  { start = DI_TELLA_SAMPLE.start, end = DI_TELLA_SAMPLE.end, assets = ['size-beta', 'size-bm', 'industry'] }:
    { start?: string; end?: string; assets?: readonly ZeroBetaAssets[] } = {},
): ZeroBetaPanel {
  if (assets.length === 0) throw new RangeError('zeroBetaPanel: choose at least one set of test assets');
  const dates = data.ff5.rows.map(([date]) => date).filter((date) => date >= start && date <= end);
  if (dates.length === 0) throw new RangeError('zeroBetaPanel: no months between start and end');
  const sets = { 'size-beta': data.sizeBeta, 'size-bm': data.sizeBm, industry: data.industry } as const;
  const assetColumns = assets.flatMap((set) => percentColumns(sets[set]));
  const ff5 = Object.fromEntries(percentColumns(data.ff5).map((c) => [c.name, c.at]));
  const gw = (name: ColumnName<'goyal-welch-monthly'>) => byDate(data.goyalWelch, name);
  const [tbl, lty, infl, ltr, corpr, rfree] = (['tbl', 'lty', 'infl', 'ltr', 'corpr', 'Rfree'] as const).map(gw);
  const ebp = byDate(data.ebp, 'ebp');
  const unrate = byDate(data.unemployment, 'UNRATE');
  const instrumentAt: Record<InstrumentName, (date: string) => number> = {
    bill: (d) => tbl(d) / 12,
    unemployment: (d) => unrate(d) / 100,
    ebp: (d) => ebp(d) / 100,
    term: (d) => lty(d) - tbl(d),
    inflation: (d) => mean(Array.from({ length: 12 }, (_, k) => infl(shiftMonth(d, k)))),
  };
  const factorNames = ['SMB', 'HML', 'RMW', 'CMA', 'TERM', 'DEF'];
  return {
    dates,
    names: assetColumns.map((c) => c.name),
    returns: dates.map((d) => assetColumns.map((c) => c.at(d))),
    market: dates.map((d) => ff5['Mkt-RF'](d) + ff5.RF(d)),
    factors: dates.map((d) => [ff5.SMB(d), ff5.HML(d), ff5.RMW(d), ff5.CMA(d), ltr(d) - rfree(d), corpr(d) - ltr(d)]),
    factorNames,
    instruments: dates.map((d) => INSTRUMENTS.map((name) => instrumentAt[name](shiftMonth(d, 1)))),
    instrumentNames: [...INSTRUMENTS],
    riskFree: dates.map((d) => ff5.RF(d)),
    inflation: dates.map((d) => infl(d)),
  };
}

export interface ShrunkCovariance {
  /** Σ* = δ_LW m I + (1 − δ_LW) S. */
  covariance: number[][];
  /** Shrinkage intensity δ_LW in [0, 1]. */
  intensity: number;
  /** m = tr(S)/N, the scale of the identity target. */
  scale: number;
}

/**
 * Linear shrinkage of the sample covariance S (divisor T) toward the scaled identity m I, m = tr(S)/N, with the
 * intensity of Ledoit & Wolf (2004, J. Multivariate Anal. 88, Theorem 1 and Lemmas 3.2–3.3): with ‖A‖² = tr(AA')/N,
 * d² = ‖S − mI‖², b̄² = T⁻² Σ_t ‖x_t x_t' − S‖² for demeaned x_t, b² = min(b̄², d²) and δ_LW = b²/d².
 * Pass `intensity` to fix δ_LW instead (0 gives S).
 *
 * Shortcut: Di Tella et al. use Ledoit & Wolf's (2017) nonlinear shrinkage, which moves each eigenvalue by its own
 * amount (pdf p. 17). One linear intensity pulls every eigenvalue toward m by the same share, so it shrinks the
 * smallest eigenvalues, the ones a minimum-variance portfolio exploits, less than the nonlinear estimator would.
 */
export function shrinkCovariance(
  returns: readonly (readonly number[])[], { intensity }: { intensity?: number } = {},
): ShrunkCovariance {
  const T = returns.length;
  if (T < 2) throw new RangeError('shrinkCovariance: needs at least two periods');
  if (intensity !== undefined && !(intensity >= 0 && intensity <= 1)) {
    throw new RangeError('shrinkCovariance: intensity must lie in [0, 1]');
  }
  const S = sampleCovariance(returns).map((row) => row.map((value) => (value * (T - 1)) / T));
  const N = S.length;
  const scale = S.reduce((sum, row, i) => sum + row[i], 0) / N;
  let delta = intensity;
  if (delta === undefined) {
    let d2 = 0;
    for (let i = 0; i < N; i++) for (let j = 0; j < N; j++) d2 += (S[i][j] - (i === j ? scale : 0)) ** 2;
    d2 /= N;
    const means = sampleMeans(returns);
    let b2 = 0;
    for (const row of returns) {
      const x = row.map((value, i) => value - means[i]);
      for (let i = 0; i < N; i++) for (let j = 0; j < N; j++) b2 += (x[i] * x[j] - S[i][j]) ** 2;
    }
    b2 /= N * T * T;
    delta = d2 === 0 ? 1 : Math.min(b2, d2) / d2;
  }
  const r = delta;
  return {
    covariance: S.map((row, i) => row.map((value, j) => (1 - r) * value + (i === j ? r * scale : 0))),
    intensity: r,
    scale,
  };
}

/** w = Σ⁻¹A (A'Σ⁻¹A)⁻¹ e₁ with A = [𝟏 β], from a precomputed Σ⁻¹; checks that 𝟏 is not in the span of β. */
function weightsFromInverse(beta: readonly (readonly number[])[], SigmaInv: readonly (readonly number[])[]): number[] {
  const N = beta.length;
  const K = beta[0]?.length ?? 0;
  if (N !== SigmaInv.length) throw new RangeError('zeroBetaWeights: Σ must be N × N for N beta rows');
  if (K >= N) throw new RangeError('zeroBetaWeights: needs more assets than factors');
  if (K > 0) {
    // Least-squares fit of 𝟏 on the columns of β: a residual near zero means every zero-beta portfolio costs nothing.
    const Bt = transpose(beta);
    const coef = solve(matMul(Bt, beta), Bt.map((row) => row.reduce((sum, value) => sum + value, 0)));
    const residual = beta.reduce((sum, row) => sum + (1 - dot(row, coef)) ** 2, 0);
    if (residual <= 1e-10 * N) throw new RangeError('zeroBetaWeights: the vector of ones lies in the span of β');
  }
  const A = beta.map((row) => [1, ...row]);
  const SigmaInvA = matMul(SigmaInv, A);
  const multipliers = solve(matMul(transpose(A), SigmaInvA), [1, ...Array<number>(K).fill(0)]);
  return SigmaInvA.map((row) => dot(row, multipliers));
}

/**
 * Eq. (15) of Di Tella et al. (pdf p. 17): the weights with the least variance w'Σw among portfolios with w'𝟏 = 1 and
 * w'β = 0, w = Σ⁻¹A (A'Σ⁻¹A)⁻¹ e₁ with A = [𝟏 β] and e₁ = (1, 0, …, 0)'. beta is N × K. Throws when 𝟏 lies in the
 * span of β (no unit-investment portfolio has zero beta) or Σ is singular.
 */
export function zeroBetaWeights(beta: readonly (readonly number[])[], Sigma: readonly (readonly number[])[]): number[] {
  return weightsFromInverse(beta, inverse(Sigma));
}

export interface CrossSectionalZeroBeta {
  /** R̂⁰, per month. */
  zeroBeta: number;
  /** R̂⁰ − R̄^f over the same months. */
  spread: number;
  /** Mean bill rate R̄^f. */
  riskFree: number;
  /** Fama–MacBeth standard error of the intercept, which is also that of the spread. */
  fmbSE: number;
  /** Shanken-corrected standard error of the intercept. */
  shankenSE: number;
  /** Factor risk premia λ̂ and their Fama–MacBeth and Shanken standard errors. */
  lambda: number[];
  lambdaFmbSE: number[];
  lambdaShankenSE: number[];
  /** N × K first-pass betas. */
  beta: number[][];
  /** Cross-sectional R² of the second pass. */
  r2: number;
}

/**
 * The unconditional zero-beta rate as the free intercept of the OLS second pass, E[R_i] = R⁰ + β_i'λ (Chapter 17,
 * Black's zero-beta CAPM). First pass: timeSeriesRegressions of the returns on the factors. With `kind: 'raw'` the
 * second pass runs on raw returns and its intercept is R⁰; with `kind: 'excess'` it runs on excess returns, its
 * intercept is Chapter 17's λ₀ = R⁰ − R̄^f, and R⁰ = λ₀ + R̄^f. Standard errors: Fama–MacBeth, and Shanken's correction.
 */
export function crossSectionalZeroBeta(
  excessOrRaw: readonly (readonly number[])[],
  factors: readonly (readonly number[])[],
  { kind, riskFree }: { kind: 'raw' | 'excess'; riskFree: readonly number[] },
): CrossSectionalZeroBeta {
  const T = excessOrRaw.length;
  if (riskFree.length !== T) throw new RangeError('crossSectionalZeroBeta: one bill rate per month');
  const fit = timeSeriesRegressions(excessOrRaw, factors);
  const K = fit.beta[0].length;
  const cs = crossSectionalRegression(fit.beta, sampleMeans(excessOrRaw), { intercept: true, weighting: 'ols' });
  const fmb = famaMacBeth(excessOrRaw, fit.beta, { intercept: true });
  // shankenCorrection covers slopes only. Treating the constant as a factor with unit variance and zero premium keeps
  // Σ_f invertible and c = λ'Σ_f⁻¹λ unchanged; that placeholder adds exactly 1/T to the intercept's variance, removed below.
  const factorCovariance = [
    [1, ...Array<number>(K).fill(0)],
    ...fit.factorCovariance.map((row) => [0, ...row]),
  ];
  const shanken = shankenCorrection(
    fit.beta.map((row) => [1, ...row]), fit.residualCovariance, factorCovariance, [0, ...cs.lambda], T, { weighting: 'ols' },
  );
  const lambda0 = cs.lambda0 as number;
  const rf = mean(riskFree);
  const zeroBeta = kind === 'raw' ? lambda0 : lambda0 + rf;
  return {
    zeroBeta,
    spread: zeroBeta - rf,
    riskFree: rf,
    fmbSE: (fmb.intercept as { se: number }).se,
    shankenSE: Math.sqrt(shanken.corrected[0][0] - 1 / T),
    lambda: cs.lambda,
    lambdaFmbSE: fmb.se,
    lambdaShankenSE: shanken.correctedSE.slice(1),
    beta: fit.beta,
    r2: cs.r2,
  };
}

export interface RateSummary {
  mean: number;
  sd: number;
}

export interface ConditionalZeroBeta {
  /** 'constant' first, then the panel's instrument names. */
  names: string[];
  /** ϑ̂ on [1, centred x_{t−1}]: the constant is the mean zero-beta rate, per month. */
  coefficients: number[];
  /** GMM standard errors of ϑ̂ (full system, heteroskedasticity-robust). */
  se: number[];
  /** White standard errors of the OLS of eq. (13) with the zero-beta portfolio held fixed (Table 1, column 2). */
  olsSE: number[];
  /** Wald test that every slope is zero, χ² with L degrees of freedom. */
  wald: { statistic: number; df: number; pValue: number };
  /** The minimum-variance unit-investment zero-beta portfolio w⁰. */
  weights: number[];
  /** N × K betas and the N first-pass intercepts a_i at the fixed point. */
  beta: number[][];
  intercepts: number[];
  /** Shrinkage intensity of the covariance behind w⁰. */
  shrinkage: number;
  /** The fitted path R̂⁰_{t−1} = ϑ̂'x_{t−1}, one per return month. */
  zeroBeta: number[];
  /** The zero-beta portfolio's return w⁰'R_t. */
  portfolio: number[];
  /** Monthly summaries of R̂⁰, of the real rate R̂⁰ − π̂ (π̂ the fitted inflation from the same instruments), and of
   * the spread R̂⁰ − R^f. */
  nominal: RateSummary;
  real: RateSummary;
  spread: RateSummary;
  /** Mean realised inflation over the sample. */
  inflation: number;
  /** Monthly Sharpe ratio of w⁰'R_t − R^f_{t−1}. */
  sharpe: number;
  /** Means and standard deviations × 12 and the Sharpe ratio × √12. */
  annualised: { nominal: RateSummary; real: RateSummary; spread: RateSummary; inflation: number; sharpe: number };
  /** Every sample moment ḡ_T(θ̂) of the full system: N(K + 1) time-series moments, then L + 1 zero-beta moments. */
  moments: number[];
  iterations: number;
  converged: boolean;
}

/**
 * Di Tella et al.'s exactly identified estimate of eqs. (12)–(15) (pdf pp. 14–18). Given ϑ, R⁰_{t−1} = ϑ'x_{t−1}
 * gives the excess returns R_t − 𝟏R⁰_{t−1} and the market factor R_{m,t} − R⁰_{t−1}; the time-series OLS of eq. (14)
 * gives (a, β); eq. (15) gives w⁰ from β and the shrunk covariance of the excess returns; and the OLS of w⁰'R_t on
 * [1, x_{t−1}], eq. (13), gives the next ϑ. The loop runs to a fixed point, where every moment of the full system holds:
 * E[ε_t ⊗ F_t] = 0 with F_t = (1, f_t')', and E[(w⁰'R_t − ϑ'x_{t−1}) x_{t−1}] = 0, which is the paper's
 * E[Π_β(R_t − 𝟏ϑ'x_{t−1}) ⊗ x_{t−1}] = 0 weighted by w⁰, because Π_βw⁰ = w⁰ for a zero-beta w⁰.
 * Instruments are centred over the sample, so the constant is the mean zero-beta rate.
 *
 * Standard errors: the ϑ block of the full system's exactly identified covariance (1/T) D⁻¹ŜD⁻¹', robust to
 * heteroskedasticity and to the estimation error of the betas, as in Table 1. Write θ = (b, ϑ) with b = (a, β) and
 * partition D. Then ϑ̂ − ϑ ≈ −C⁻¹ψ̄ with C = D_ϑϑ − D_ϑb D_bb⁻¹ D_bϑ and ψ_t = g_{ϑ,t} − D_ϑb D_bb⁻¹ g_{b,t}.
 * D_bb = −I_N ⊗ E[F_tF_t'] in closed form, and D_ϑb = E[x_{t−1}R_t'] ∂w⁰/∂β' by central differences. gmm.ts runs on
 * m_t(ϑ) = ψ_t with b = b̂(ϑ), the OLS at ϑ: the added term has sample mean zero at every ϑ, so ϑ̂ is unchanged, the
 * Jacobian of m̄ is C, and one-step GMM with the identity weighting returns (1/T) C⁻¹ Cov(ψ_t) C⁻¹'. Running gmm.ts on
 * all N(K + 1) + L + 1 parameters gives the same matrix but takes minutes for 80 assets and 7 factors.
 *
 * `shrink: false` uses the sample covariance (divisor T) instead of shrinkCovariance.
 */
export function conditionalZeroBeta(
  panel: ZeroBetaPanel,
  { shrink = true, tol = 1e-12, maxIter = 500 }: { shrink?: boolean; tol?: number; maxIter?: number } = {},
): ConditionalZeroBeta {
  const { returns, market, factors, instruments, riskFree } = panel;
  const T = returns.length;
  const N = returns[0]?.length ?? 0;
  const L = instruments[0]?.length ?? 0;
  if ([market, factors, instruments, riskFree, panel.inflation].some((rows) => rows.length !== T)) {
    throw new RangeError('conditionalZeroBeta: every panel field needs one row per month');
  }
  const K = (factors[0]?.length ?? 0) + 1;
  const xMeans = Array.from({ length: L }, (_, l) => mean(column(instruments, l)));
  const centred = instruments.map((row) => row.map((value, l) => value - xMeans[l]));
  const X = centred.map((row) => [1, ...row]);
  const xColumns = L > 0 ? transpose(centred) : [];

  // Everything that follows from ϑ: R⁰, the factors F_t = (1, f_t')', the OLS of eq. (14), Σ, w⁰ and w⁰'R_t.
  const given = (coef: readonly number[]) => {
    const r0 = X.map((x) => dot(coef, x));
    const excess = returns.map((row, t) => row.map((value) => value - r0[t]));
    const F = market.map((m, t) => [1, m - r0[t], ...factors[t]]);
    const fit = timeSeriesRegressions(excess, F.map((row) => row.slice(1)));
    const Sigma = shrink ? shrinkCovariance(excess) : shrinkCovariance(excess, { intensity: 0 });
    const SigmaInv = inverse(Sigma.covariance);
    const w = weightsFromInverse(fit.beta, SigmaInv);
    return { r0, F, fit, Sigma, SigmaInv, w, portfolio: returns.map((row) => dot(w, row)) };
  };

  let coef = [mean(riskFree), ...Array<number>(L).fill(0)];
  let iterations = 0;
  let converged = false;
  while (iterations < maxIter && !converged) {
    const next = ols(given(coef).portfolio, xColumns).coefficients;
    iterations++;
    converged = next.every((value, l) => Math.abs(value - coef[l]) <= tol * (1 + Math.abs(value)));
    coef = next;
  }
  const s = given(coef);
  const { fit, w, portfolio } = s;

  // D_ϑb D_bb⁻¹ = −(A_1, …, A_N) with A_i = G_i Q⁻¹, Q = E[F_tF_t'] and G_i = ∂ḡ_ϑ/∂(a_i, β_i)', whose a_i column
  // is zero.
  const Qinv = inverse(transpose(s.F).map((a) => transpose(s.F).map((b) => dot(a, b) / T)));
  const xr = X[0].map((_, l) => returns[0].map((__, i) => returns.reduce((sum, row, t) => sum + X[t][l] * row[i], 0) / T));
  const A = fit.beta.map((row, i) => {
    const G = X[0].map(() => [0]);
    for (let k = 0; k < K; k++) {
      const h = 1e-6 * Math.max(1, Math.abs(row[k]));
      const shifted = (sign: number) => weightsFromInverse(
        fit.beta.map((b, j) => (j === i ? b.map((value, m) => (m === k ? value + sign * h : value)) : b)), s.SigmaInv,
      );
      const up = shifted(1);
      const down = shifted(-1);
      const dw = up.map((value, j) => (value - down[j]) / (2 * h));
      xr.forEach((xrRow, l) => G[l].push(dot(xrRow, dw)));
    }
    return matMul(G, Qinv);
  });
  // ψ_t = g_{ϑ,t} + Σ_i ε_{i,t} A_i F_t, evaluated with (a, β, w⁰) refitted at each ϑ the Jacobian visits.
  const momentFn = (c: number[]): number[][] => {
    const at = given(c);
    return X.map((x, t) => {
      const u = at.portfolio[t] - at.r0[t];
      const Ft = at.F[t];
      const eps = at.fit.residuals[t];
      return x.map((value, l) => u * value + A.reduce((sum, Ai, i) => sum + eps[i] * dot(Ai[l], Ft), 0));
    });
  };
  const result = gmm(momentFn, coef, { method: 'one-step', linear: true });
  const se = result.standardErrors;

  const slopes = coef.slice(1);
  const statistic = L > 0 ? dot(slopes, solve(result.covariance.slice(1).map((row) => row.slice(1)), slopes)) : 0;
  const olsFit = ols(portfolio, xColumns, { errors: 'white' });
  const expectedInflation = ols(panel.inflation, xColumns).fitted;
  const summary = (path: number[]): RateSummary => ({ mean: mean(path), sd: L > 0 ? sd(path) : 0 });
  const nominal = summary(s.r0);
  const real = summary(s.r0.map((value, t) => value - expectedInflation[t]));
  const spread = summary(s.r0.map((value, t) => value - riskFree[t]));
  const sharpe = sharpeRatio(portfolio.map((value, t) => value - riskFree[t]));
  const inflation = mean(panel.inflation);
  const annual = (x: RateSummary): RateSummary => ({ mean: 12 * x.mean, sd: 12 * x.sd });
  const assetMoments = returns[0].flatMap((_, i) => s.F[0].map((__, j) => (
    mean(s.F.map((F, t) => fit.residuals[t][i] * F[j]))
  )));
  const zeroBetaMoments = X[0].map((_, l) => mean(X.map((x, t) => (portfolio[t] - s.r0[t]) * x[l])));
  return {
    names: ['constant', ...panel.instrumentNames],
    coefficients: coef,
    se,
    olsSE: olsFit.standardErrors,
    wald: { statistic, df: L, pValue: L > 0 ? chiSquareSurvival(statistic, L) : 1 },
    weights: w,
    beta: fit.beta,
    intercepts: fit.alpha,
    shrinkage: s.Sigma.intensity,
    zeroBeta: s.r0,
    portfolio,
    nominal,
    real,
    spread,
    inflation,
    sharpe,
    annualised: {
      nominal: annual(nominal), real: annual(real), spread: annual(spread), inflation: 12 * inflation,
      sharpe: annualiseSharpe(sharpe),
    },
    moments: [...assetMoments, ...zeroBetaMoments],
    iterations,
    converged,
  };
}

export interface ZeroBetaEconomy {
  panel: ZeroBetaPanel;
  /** The planted ϑ on [1, x_{t−1} − E x], the planted path R⁰_{t−1} and the betas (market first). */
  truth: { coefficients: number[]; zeroBeta: number[]; beta: number[][] };
}

/**
 * A seeded economy with a planted zero-beta rate above the bill rate. The instruments are AR(1)s with persistence
 * `persistence` around zero; the first is the bill rate's deviation from `billMean`, so R^f_{t−1} = billMean + x_{1,t−1}
 * prices month t, and the panel reports it as the bill rate itself. R⁰_{t−1} = ϑ₀ + Σ_l ϑ_l x_{l,t−1}.
 * Factors: the market excess over the zero-beta rate f_{1,t} = R_{m,t} − R⁰_{t−1} and K − 1 zero-investment factors,
 * each with mean `premia[k]` and standard deviation `factorSd[k]`. Asset i has market beta spread evenly over
 * `marketBeta`, other betas N(0, 0.5²), no pricing error and independent N(0, residualSd²) residuals:
 * R_{i,t} = R⁰_{t−1} + β_i'f_t + ε_{i,t}. Inflation is 0.3% a month plus N(0, 0.2%²) noise.
 */
export function simulateZeroBetaEconomy(
  seed: number,
  {
    T, N, coefficients, billMean = 0.003, persistence = 0.95, instrumentSd = 0.0005, premia = [0.004, 0.002],
    factorSd = [0.045, 0.03], marketBeta = [0.3, 1.7], residualSd = 0.02,
  }: {
    T: number; N: number; coefficients: readonly number[]; billMean?: number; persistence?: number;
    instrumentSd?: number; premia?: readonly number[]; factorSd?: readonly number[]; marketBeta?: readonly [number, number];
    residualSd?: number;
  },
): ZeroBetaEconomy {
  const L = coefficients.length - 1;
  const K = premia.length;
  if (!Number.isInteger(T) || !Number.isInteger(N) || T < 2 || N < K + 2) {
    throw new RangeError('simulateZeroBetaEconomy: needs integer T ≥ 2 and N ≥ K + 2');
  }
  if (factorSd.length !== K || K < 1) throw new RangeError('simulateZeroBetaEconomy: one factor sd per premium');
  if (!(Math.abs(persistence) < 1 && instrumentSd > 0 && residualSd > 0)) {
    throw new RangeError('simulateZeroBetaEconomy: needs |persistence| < 1 and positive standard deviations');
  }
  const seeds = mulberry32(seed);
  const draw = () => normalRng(Math.floor(seeds() * 2 ** 32));
  const zx = draw();
  const zf = draw();
  const ze = draw();
  const zb = draw();
  const zi = draw();
  const beta = Array.from({ length: N }, (_, i) => [
    marketBeta[0] + ((marketBeta[1] - marketBeta[0]) * i) / (N - 1),
    ...Array.from({ length: K - 1 }, () => 0.5 * zb()),
  ]);
  const stationarySd = instrumentSd / Math.sqrt(1 - persistence ** 2);
  let x = Array.from({ length: L }, () => stationarySd * zx());
  const panel: ZeroBetaPanel = {
    dates: [], names: beta.map((_, i) => `asset ${i + 1}`), returns: [], market: [], factors: [],
    factorNames: Array.from({ length: K - 1 }, (_, k) => `factor ${k + 2}`), instruments: [],
    instrumentNames: Array.from({ length: L }, (_, l) => (l === 0 ? 'bill' : `instrument ${l + 1}`)),
    riskFree: [], inflation: [],
  };
  const zeroBeta: number[] = [];
  for (let t = 0; t < T; t++) {
    const r0 = coefficients[0] + dot(coefficients.slice(1), x);
    const f = premia.map((premium, k) => premium + factorSd[k] * zf());
    panel.dates.push(shiftMonth('2000-01-01', -t));
    panel.returns.push(beta.map((b) => r0 + dot(b, f) + residualSd * ze()));
    panel.market.push(r0 + f[0]);
    panel.factors.push(f.slice(1));
    panel.instruments.push(x.map((value, l) => (l === 0 ? billMean + value : value)));
    panel.riskFree.push(billMean + (L > 0 ? x[0] : 0));
    panel.inflation.push(0.003 + 0.002 * zi());
    zeroBeta.push(r0);
    x = x.map((value) => persistence * value + instrumentSd * zx());
  }
  return { panel, truth: { coefficients: [...coefficients], zeroBeta, beta } };
}

export interface SmlWithIntercept {
  /** CAPM beta of each test asset: the slope of R_i − R^f on R_m − R^f. */
  beta: number[];
  /** Mean raw return of each test asset, per month. */
  meanReturn: number[];
  /** The fitted line meanReturn = intercept + slope β: the intercept is the zero-beta rate R̂⁰. */
  intercept: number;
  slope: number;
  /** Mean bill rate R̄^f, the intercept the CAPM imposes. */
  riskFree: number;
}

/**
 * The inputs of Chapter 66's `SMLPlot` preset: mean raw returns of the test assets against their CAPM betas, the OLS
 * line with a free intercept (securityMarketLine), and the mean bill rate it is compared with. All per month.
 */
export function smlWithIntercept(
  returns: readonly (readonly number[])[], market: readonly number[], riskFree: readonly number[],
): SmlWithIntercept {
  if (market.length !== returns.length || riskFree.length !== returns.length) {
    throw new RangeError('smlWithIntercept: returns, market and riskFree need the same months');
  }
  const excess = returns.map((row, t) => row.map((value) => value - riskFree[t]));
  const beta = betas(excess, market.map((m, t) => m - riskFree[t]));
  const meanReturn = sampleMeans(returns);
  const { intercept, slope } = securityMarketLine(beta, meanReturn);
  return { beta, meanReturn, intercept, slope, riskFree: mean(riskFree) };
}
