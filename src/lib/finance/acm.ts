/**
 * The three-step regression estimator of Adrian, Crump and Moench (2013) for a Gaussian affine term structure model,
 * on the GSW curve rebuilt from its Svensson parameters: the inputs (yields, a principal-component state, the short
 * rate and excess returns), the three steps, a one-regressor view of each step, and the fitted yields, risk-neutral
 * yields and term premia that the estimates imply through the recursions of affine.ts.
 *
 * Source: Adrian, Crump and Moench (2013), "Pricing the term structure with linear regressions", Journal of
 * Financial Economics 110(1), 110–138. Pages below are those of the working-paper pdf (New York Fed Staff Report
 * 340, revised April 2013), whose printed page is the pdf page − 2.
 *
 * Units: one period is one month. The short rate, excess returns, A_n and B_n are decimal log rates per month;
 * yields are decimal per year (annualised by 12), in and out.
 *
 * The return-generating process, in the symbols of docs/STYLE_GUIDE.md §3 (eq. 12, pdf p. 8):
 *   rx^(n)_{t+1} = β^(n)'(Λ_0 + Λ_1 x_t) − ½(β^(n)'Σ_v β^(n) + σ²_pe) + β^(n)'v_{t+1} + pe^(n)_{t+1},
 * where v_{t+1} is the shock of the state's VAR x_{t+1} = μ_x + Φ x_t + v_{t+1}. Stacked over N maturities and the
 * T months (eq. 13, pdf p. 8):
 *   rx = β'(Λ_0 1_T' + Λ_1 X_−) − ½(B^⋆ vec(Σ_v) + σ²_pe 1_N) 1_T' + β'V + E,
 * with the paper's stacked matrices: β the K × N matrix [β^(n_1) … β^(n_N)], X_− the K × T lagged states, V the
 * K × T shocks and E the N × T pricing errors; row i of the N × K² matrix B^⋆ is vec(β^(n_i)β^(n_i)')', so
 * (B^⋆ vec Σ_v)_i = β^(n_i)'Σ_v β^(n_i).
 * §3 labels a return by the maturity n at purchase; the paper labels it by the maturity n − 1 at t + 1. So β^(n) here
 * is the paper's β^(n−1), and the model gives β^(n) = B_{n−1} (eq. 28, pdf p. 12). The paper's a, c and e_{t+1} are
 * a^(n), ξ^(n) and pe^(n)_{t+1} here, its σ² is σ²_pe, its λ_0, λ_1 are Λ_0, Λ_1 and its ι_N, ι_T are 1_N, 1_T.
 *
 * Gaps: the committed GSW files skip eleven months, eight of them inside 1987–2011, so the paper's sample has 292 of
 * its 300 months here. A month t enters steps 1 and 2 only when month t + 1 is on the curve, so the VAR and the
 * return regressions run over matched pairs of months. `ols` fits them directly; `fitVAR1` needs an unbroken
 * series, and on one the two agree (acm.test.ts). The principal components and the short-rate regression use every
 * month.
 */
import { betweenDates, type Series } from '../data/series';
import { inverse, solve, type Matrix } from '../math/linalg';
import { ols } from '../stats/ols';
import { pca, scores } from '../stats/pca';
import { affineLoadings, affineYields, riskNeutralYields, termPremium, type AffineModel } from './affine';
import { gswMonthlyCurve, monthNumber } from './bonds';

/**
 * Purchase maturities n in months of the excess returns (pdf p. 16). The text lists "6, 18, 24, …, 60, 84 and 120"
 * and N = 12; the list has 12 entries only with 12 months in it.
 */
export const acmReturnMonths: readonly number[] = [6, 12, 18, 24, 30, 36, 42, 48, 54, 60, 84, 120];

/** Maturities in months of the yields whose principal components are the state: 3 to 120 (pdf p. 16). */
export const acmYieldMonths: readonly number[] = Array.from({ length: 118 }, (_, i) => i + 3);

/** Named date ranges: the paper's sample, 1987-01 to 2011-12 (pdf p. 17), and every month of the committed files. */
export const acmSamples = {
  paper: { start: '1987-01-01', end: '2011-12-31' },
  all: null,
} as const satisfies Record<string, { start: string; end: string } | null>;

export type AcmSample = keyof typeof acmSamples;

export interface AcmInputOptions {
  /** Date range; default 'paper'. */
  sample?: AcmSample;
  /** K, the number of principal components in the state; default 5, the paper's choice (pdf p. 19). */
  factors?: number;
}

export interface AcmInputs {
  /** Dates t of the sample, in order. Calendar months may be missing. */
  dates: string[];
  /** Maturities in months of `yields`. */
  yieldMonths: number[];
  /** T × M log yields, decimal per year. */
  yields: number[][];
  /** T × K state x_t. */
  x: number[][];
  /** y^(1)_t, the one-month yield, decimal per month: the risk-free rate. */
  shortRate: number[];
  /** Purchase maturities n in months of the excess returns. */
  returnMonths: number[];
  /**
   * rx[t][i] = rx^(n_i)_{t+1}, decimal per month, from row t to row t + 1. Null when row t + 1 is not the next
   * calendar month, or t is the last row.
   */
  rx: (number[] | null)[];
  /**
   * True when x_t is principal components of demeaned yields. Then the paper sets μ_x = 0 (pdf p. 20), so step 1
   * fits the VAR without an intercept; otherwise with one.
   */
  demeaned: boolean;
}

/**
 * The inputs of the paper's GSW specification (pdf pp. 16–17 and 19) on one of the named samples. From
 * `gswMonthlyCurve` at 1 to 120 months:
 * - the yields at 3 to 120 months, and as the state x_t their first K principal components (`pca`, `scores`) about
 *   the sample mean, scaled to unit variance;
 * - the one-month yield as the short rate, y^(1)_t / 12 a month;
 * - the excess returns rx^(n)_{t+1} = p^(n−1)_{t+1} − p^(n)_t − y^(1)_t at the 12 maturities of `acmReturnMonths`,
 *   with p^(n)_t = −(n/12) y^(n)_t and p^(n−1)_{t+1} read from the next month's curve.
 * The paper does not state the scale of its components. Its Fig. 4 (pdf p. 61), where the 10-year bond's exposure
 * to the first is about −0.17, and its reading of Table 3 (pdf p. 21: a coefficient of 0.03 moves the 10-year bond's
 * annualised expected excess return by about 6% per standard deviation of the fifth component) both fit components
 * with unit variance and returns in decimals, so x_t has that scale. Each component's sign is that of `pca`: its
 * largest loading is positive.
 */
export function acmInputs(params: Series<'gsw-svensson-parameters'>, options: AcmInputOptions = {}): AcmInputs {
  const { sample = 'paper', factors = 5 } = options;
  if (!(sample in acmSamples)) throw new RangeError(`acmInputs: unknown sample ${sample}`);
  if (!Number.isSafeInteger(factors) || factors < 1 || factors > acmYieldMonths.length) {
    throw new RangeError(`acmInputs: factors must be an integer from 1 to ${acmYieldMonths.length}`);
  }
  const range = acmSamples[sample];
  const curve = gswMonthlyCurve(range ? betweenDates(params, range.start, range.end) : params,
    Array.from({ length: 120 }, (_, i) => i + 1));
  const T = curve.dates.length;
  const yields = curve.y.map((row) => acmYieldMonths.map((n) => row[n - 1]));
  const fit = pca(yields);
  const x = scores(yields, fit, factors).map((s) => s.map((value, k) => value / Math.sqrt(fit.values[k])));
  const shortRate = curve.y.map((row) => row[0] / 12);
  const rx = curve.dates.map((date, t) => {
    if (t + 1 >= T || monthNumber(curve.dates[t + 1]) !== monthNumber(date) + 1) return null;
    const [now, next] = [curve.y[t], curve.y[t + 1]];
    return acmReturnMonths.map((n) => (n * now[n - 1] - (n - 1) * next[n - 2]) / 12 - shortRate[t]);
  });
  return {
    dates: curve.dates, yieldMonths: acmYieldMonths.slice(), yields, x, shortRate,
    returnMonths: acmReturnMonths.slice(), rx, demeaned: true,
  };
}

export interface AcmEstimate {
  /** Rows t whose next row is the next month: the pairs (t, t + 1) of steps 1 and 2, T_p of them. */
  pairs: number[];
  /** Step 1: μ̂_x, the intercept of the state's VAR, a K-vector; 0 when the state is demeaned. */
  varIntercept: number[];
  /** Step 1: Φ̂, K × K. */
  Phi: Matrix;
  /** Step 1: the VAR residuals v̂_{t+1}, one K-vector per pair. */
  innovations: number[][];
  /** Step 1: Σ̂_v = V̂V̂'/T_p (pdf p. 9). */
  Sigma: Matrix;
  /** Step 2: â^(n), one per return maturity. */
  a: number[];
  /** Step 2: β̂^(n), one K-vector per return maturity. */
  beta: number[][];
  /** Standard errors of β̂^(n) from eq. 20 (pdf p. 10), same layout. */
  betaSE: number[][];
  /** Step 2: ξ̂^(n), the slopes on x_t, one K-vector per return maturity. */
  xi: number[][];
  /** Step 2: σ̂²_pe = trace(ÊÊ')/(N T_p) (pdf p. 9). */
  pricingErrorVariance: number;
  /** Step 3: Λ̂_0, eq. 16. */
  Lambda0: number[];
  /** Step 3: Λ̂_1, eq. 17. */
  Lambda1: Matrix;
  /** δ̂_0 from the short rate on a constant and x_t, decimal per month (pdf p. 17). */
  shortRateIntercept: number;
  /** δ̂_1, a K-vector. */
  shortRateLoadings: number[];
  /** The affine model these estimates define, with μ_x = μ̂_x. */
  model: AffineModel;
}

function checkInputs(inputs: AcmInputs): { T: number; K: number; N: number } {
  const T = inputs.dates.length;
  const K = inputs.x[0]?.length ?? 0;
  const N = inputs.returnMonths.length;
  if (K === 0 || N === 0 || inputs.x.length !== T || inputs.x.some((row) => row.length !== K)
    || inputs.shortRate.length !== T || inputs.rx.length !== T || inputs.rx.some((row) => row !== null && row.length !== N)
    || inputs.yields.length !== T || inputs.yields.some((row) => row.length !== inputs.yieldMonths.length)) {
    throw new RangeError('AcmInputs: x, shortRate, rx and yields need one row per date; x K wide, rx N wide');
  }
  if (!inputs.returnMonths.every((n) => Number.isSafeInteger(n) && n >= 2)) {
    throw new RangeError('AcmInputs: return maturities must be integers of at least 2 months');
  }
  return { T, K, N };
}

function dot(a: readonly number[], b: readonly number[]): number {
  return a.reduce((sum, value, i) => sum + value * b[i], 0);
}

/** β'Σβ. */
function quadratic(b: readonly number[], S: Matrix): number {
  return dot(b, S.map((row) => dot(row, b)));
}

/**
 * The three steps (pdf p. 9) and the short-rate regression (pdf p. 17).
 * 1. The VAR x_{t+1} = μ_x + Φ x_t + v_{t+1} by OLS, equation by equation, over the pairs of months; its residuals
 *    v̂_{t+1} and Σ̂_v = V̂V̂'/T_p. For a demeaned state μ_x = 0 is imposed here, in the estimate, and not only in the
 *    model: an intercept would absorb the drift of the sample (yields fell from 1987 to 2011), step 3 would price
 *    that drift into Λ̂_0, and the recursions with μ_x = 0 would then miss the mean of the 10-year yield by about
 *    1 percentage point. Without the intercept the drift stays in v̂_{t+1}, and the return regressions' constant
 *    removes it.
 * 2. Each excess return on a constant, v̂_{t+1} and x_t (eqs. 14–15): rx^(n)_{t+1} = a^(n) + β^(n)'v̂_{t+1} +
 *    ξ^(n)'x_t + pe^(n)_{t+1}, giving â, β̂, ξ̂ and σ̂²_pe = trace(ÊÊ')/(N T_p).
 * 3. Since a^(n) = β^(n)'Λ_0 − ½(β^(n)'Σ_v β^(n) + σ²_pe) and ξ^(n)' = β^(n)'Λ_1, the cross-sectional regressions
 *    Λ̂_0 = (β̂β̂')^{-1}β̂(â + ½(B̂^⋆ vec Σ̂_v + σ̂²_pe 1_N))  and  Λ̂_1 = (β̂β̂')^{-1}β̂ξ̂'  (eqs. 16–17, pdf pp. 9–10),
 *    with ξ̂ the K × N matrix of the slopes. They equal eq. 18 (pdf p. 10), which acm.test.ts computes directly.
 * δ̂_0, δ̂_1 come from the short rate on a constant and x_t over every month. The standard errors of β̂ follow eq. 20
 * (pdf p. 10), V_β = σ²_pe(I_N ⊗ Σ_v^{-1}): se(β̂^(n)_k) = √(σ̂²_pe (Σ̂_v^{-1})_kk / T_p). The standard errors of Λ̂
 * (the paper's V_Λ, in its Appendix) are not computed.
 */
export function acmEstimate(inputs: AcmInputs): AcmEstimate {
  const { K, N } = checkInputs(inputs);
  const pairs = inputs.rx.flatMap((row, t) => (row === null ? [] : [t]));
  const Tp = pairs.length;
  const lagged = Array.from({ length: K }, (_, k) => pairs.map((t) => inputs.x[t][k]));

  const intercept = !inputs.demeaned;
  const varFits = Array.from({ length: K }, (_, k) => ols(pairs.map((t) => inputs.x[t + 1][k]), lagged, { intercept }));
  const varIntercept = varFits.map((fit) => (intercept ? fit.coefficients[0] : 0));
  const Phi = varFits.map((fit) => fit.coefficients.slice(intercept ? 1 : 0));
  const innovations = pairs.map((_, p) => varFits.map((fit) => fit.residuals[p]));
  const Sigma = varFits.map((fi) => varFits.map((fj) => dot(fi.residuals, fj.residuals) / Tp));

  const shocks = Array.from({ length: K }, (_, k) => innovations.map((v) => v[k]));
  const returnFits = inputs.returnMonths.map((_, i) => ols(pairs.map((t) => (inputs.rx[t] as number[])[i]), [...shocks, ...lagged]));
  const a = returnFits.map((fit) => fit.coefficients[0]);
  const beta = returnFits.map((fit) => fit.coefficients.slice(1, K + 1));
  const xi = returnFits.map((fit) => fit.coefficients.slice(K + 1));
  const pricingErrorVariance = returnFits.reduce((sum, fit) => sum + dot(fit.residuals, fit.residuals), 0) / (N * Tp);

  const betaBeta = Array.from({ length: K }, (_, j) => Array.from({ length: K }, (__, k) => beta.reduce((s, b) => s + b[j] * b[k], 0)));
  const adjusted = a.map((ai, i) => ai + 0.5 * (quadratic(beta[i], Sigma) + pricingErrorVariance));
  const project = (y: readonly number[]) => solve(betaBeta, Array.from({ length: K }, (_, k) => beta.reduce((s, b, i) => s + b[k] * y[i], 0)));
  const Lambda0 = project(adjusted);
  const Lambda1Columns = Array.from({ length: K }, (_, j) => project(xi.map((s) => s[j])));
  const Lambda1 = Array.from({ length: K }, (_, k) => Lambda1Columns.map((column) => column[k]));

  const SigmaInverse = inverse(Sigma);
  const betaSE = beta.map(() => SigmaInverse.map((row, k) => Math.sqrt((pricingErrorVariance * row[k]) / Tp)));

  const shortFit = ols(inputs.shortRate, Array.from({ length: K }, (_, k) => inputs.x.map((row) => row[k])));
  const shortRateIntercept = shortFit.coefficients[0];
  const shortRateLoadings = shortFit.coefficients.slice(1);
  const model: AffineModel = {
    mu: varIntercept.slice(), Phi, Sigma, shortRateIntercept, shortRateLoadings, Lambda0, Lambda1, pricingErrorVariance,
  };
  return {
    pairs, varIntercept, Phi, innovations, Sigma, a, beta, betaSE, xi, pricingErrorVariance, Lambda0, Lambda1,
    shortRateIntercept, shortRateLoadings, model,
  };
}

/** Which one-regressor view `acmStepRegressions` draws; `component` k counts from 0 (the first component). */
export type AcmStepChoice =
  | { step: 1; component: number }
  | { step: 2; maturity: number; component: number }
  | { step: 3; component: number };

export interface AcmStepRegression {
  x: number[];
  y: number[];
  /** Date t + 1 of each point (steps 1 and 2), or its maturity n in months (step 3). */
  labels: string[];
  /** Intercept of the fitted line; 0 when the regression has none: step 3, as eqs. 16–17, and step 1 of a demeaned state. */
  intercept: number;
  /** Slope of the fitted line. */
  slope: number;
  /** The same coefficient in the full estimate: Φ̂_kk, β̂^(n)_k or Λ̂_1,kk. */
  full: number;
}

/**
 * One regression of each step with a single regressor, for a scatter with its fitted line:
 * - step 1: x_{k,t+1} on x_{k,t}, with a constant unless the state is demeaned, as in step 1 itself; the full VAR's
 *   own-lag coefficient Φ̂_kk also holds the other components fixed, so with K = 1 the slopes are equal;
 * - step 2: rx^(n)_{t+1} on a constant and v̂_{k,t+1}; the full β̂^(n)_k holds the other shocks and x_t fixed. When
 *   step 1 has an intercept, the shocks are residuals on a constant and x_t, so with K = 1 the two slopes are equal
 *   (Frisch–Waugh);
 * - step 3: across the return maturities, ξ̂^(n)_k on β̂^(n)_k through the origin; the full Λ̂_1,kk also uses the
 *   other components' exposures. With K = 1 the slopes are equal.
 */
export function acmStepRegressions(inputs: AcmInputs, estimate: AcmEstimate, choice: AcmStepChoice): AcmStepRegression {
  const { K } = checkInputs(inputs);
  const k = choice.component;
  if (!Number.isSafeInteger(k) || k < 0 || k >= K) throw new RangeError(`acmStepRegressions: component must be from 0 to ${K - 1}`);
  const nextDates = estimate.pairs.map((t) => inputs.dates[t + 1]);
  const line = (x: number[], y: number[], labels: string[], full: number, intercept: boolean): AcmStepRegression => {
    const fit = ols(y, [x], { intercept });
    return { x, y, labels, intercept: intercept ? fit.coefficients[0] : 0, slope: fit.coefficients.at(-1) as number, full };
  };
  if (choice.step === 1) {
    return line(estimate.pairs.map((t) => inputs.x[t][k]), estimate.pairs.map((t) => inputs.x[t + 1][k]), nextDates,
      estimate.Phi[k][k], !inputs.demeaned);
  }
  if (choice.step === 2) {
    const i = inputs.returnMonths.indexOf(choice.maturity);
    if (i < 0) throw new RangeError(`acmStepRegressions: no excess return at ${choice.maturity} months`);
    return line(estimate.innovations.map((v) => v[k]), estimate.pairs.map((t) => (inputs.rx[t] as number[])[i]), nextDates,
      estimate.beta[i][k], true);
  }
  return line(estimate.beta.map((b) => b[k]), estimate.xi.map((s) => s[k]), inputs.returnMonths.map(String),
    estimate.Lambda1[k][k], false);
}

export interface AcmYieldError {
  /** Maturity in months. */
  maturity: number;
  /** Mean of the observed minus the fitted yield over the months, in basis points per year. */
  meanBp: number;
  /** Its standard deviation (n − 1 divisor), in basis points per year. */
  sdBp: number;
}

export interface AcmExposure {
  /** Purchase maturity n in months. */
  n: number;
  /** β̂^(n) from step 2. */
  beta: number[];
  /** Its standard errors from eq. 20. */
  se: number[];
  /** B_{n−1} from the recursions, which the model says equals β^(n). */
  B: number[];
}

export interface AcmFit {
  dates: string[];
  /** Maturities in months. */
  maturities: number[];
  /** T × M model yields −(A_n + B_n'x_t)/n, annualised. */
  fitted: number[][];
  /** T × M risk-neutral yields, annualised. */
  riskNeutral: number[][];
  /** T × M term premia tp^(n)_t, fitted minus risk-neutral, annualised. */
  termPremium: number[][];
  /** Yield pricing errors by maturity, as Table 2, Panel A (pdf pp. 20 and 55). */
  yieldErrors: AcmYieldError[];
  /** β̂^(n) against B_{n−1} for each return maturity, as Fig. 4 (pdf pp. 24 and 61). */
  exposures: AcmExposure[];
}

/**
 * What the estimated model implies, through `affineYields`, `riskNeutralYields`, `termPremium` and
 * `affineLoadings` (eqs. 25–27, pdf p. 11; the risk-neutral yield and term premium, pdf p. 12): on every month of the
 * inputs and at the chosen maturities (months, each among `inputs.yieldMonths`), the fitted and risk-neutral yields
 * and the term premium; by maturity, the mean and standard deviation of the observed minus the fitted yield; and for
 * each return maturity the regression exposure β̂^(n) next to the recursion's B_{n−1}. The recursions are imposed
 * only here, after the estimate, so the gap between β̂^(n) and B_{n−1} is a check of the model (pdf p. 24).
 */
export function acmFit(inputs: AcmInputs, estimate: AcmEstimate, maturities: readonly number[]): AcmFit {
  checkInputs(inputs);
  const columns = maturities.map((n) => inputs.yieldMonths.indexOf(n));
  if (maturities.length === 0 || columns.some((j) => j < 0)) {
    throw new RangeError('acmFit: each maturity must be one of inputs.yieldMonths');
  }
  const { model } = estimate;
  const fitted = inputs.x.map((x) => affineYields(model, x, maturities));
  const riskNeutral = inputs.x.map((x) => riskNeutralYields(model, x, maturities));
  const premium = inputs.x.map((x) => termPremium(model, x, maturities));
  const T = inputs.dates.length;
  const yieldErrors = maturities.map((maturity, m) => {
    const errors = inputs.yields.map((row, t) => 1e4 * (row[columns[m]] - fitted[t][m]));
    const meanBp = errors.reduce((s, e) => s + e, 0) / T;
    const sdBp = Math.sqrt(errors.reduce((s, e) => s + (e - meanBp) ** 2, 0) / (T - 1));
    return { maturity, meanBp, sdBp };
  });
  const { B } = affineLoadings(model, Math.max(...inputs.returnMonths) - 1);
  const exposures = inputs.returnMonths.map((n, i) => ({
    n, beta: estimate.beta[i].slice(), se: estimate.betaSE[i].slice(), B: B[n - 1].slice(),
  }));
  return { dates: inputs.dates.slice(), maturities: maturities.slice(), fitted, riskNeutral, termPremium: premium, yieldErrors, exposures };
}
