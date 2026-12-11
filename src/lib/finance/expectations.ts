/**
 * Expectations (Part XIV, Chapter 54): returns weighted by lived experience, the forecast-error-on-revision
 * regression of Coibion and Gorodnichenko on survey forecasts of interest rates, and a panel of seeded forecasters
 * who are rational or diagnostic.
 *
 * Readings, cited by the pdf pages of the working papers:
 * - Malmendier & Nagel (2011, Quarterly Journal of Economics), NBER working paper 14813, March 2009 (printed page =
 *   pdf page − 2): Shiller's annual real S&P returns from 1871, pdf p. 9; the experience-weighted average and its
 *   weights, eq. (1), pdf p. 13; the shapes of the weights and their Figure 2, pdf p. 14; λ = 1.466 (s.e. 0.303),
 *   pdf p. 20.
 * - Bordalo, Gennaioli, Ma & Shleifer (2020, American Economic Review), NBER working paper 24932, August 2018
 *   (printed page = pdf page − 1): the samples, Table 1, and the consensus as the mean of individual forecasts, errors
 *   and revisions, pdf pp. 9–10; the CG regression, eq. (1), and its reading, pdf p. 13; Newey–West errors with an
 *   automatic bandwidth, pdf p. 14; Table 3 and the pooled regression, eq. (2), clustered by forecaster and time,
 *   pdf pp. 15–16; the noisy-signal model, eqs. (5)–(7), pdf pp. 21–22; Proposition 1, eqs. (8)–(9), pdf p. 22; the
 *   consensus forecast and Proposition 2, eq. (10), pdf p. 23, eq. (11), pdf p. 24, proved in Appendix A, pdf
 *   pp. 49–50; Table 6, pdf p. 33; Table 8, pdf p. 38.
 * - Adam & Nagel (2023, Handbook of Economic Expectations), NBER working paper 29977 (printed page = pdf page − 2):
 *   return expectations and experienced returns, pdf pp. 17–18; diagnostic expectations among learning biases,
 *   pdf p. 34.
 */
import { getColumn, type Series } from '../data/series';
import type { SpfRates, SpfVariable } from '../data/spf';
import { cdf } from '../math/normal';
import { normalRng } from '../math/rng';
import { kalmanLocalLevel, steadyStateVariance } from '../stats/bayes';
import { ols } from '../stats/ols';

function requireFinite(values: readonly number[], name: string): void {
  if (!values.every(Number.isFinite)) throw new RangeError(`${name}: expected finite numbers`);
}

function requireCount(value: number, label: string, name: string, min = 0): void {
  if (!Number.isSafeInteger(value) || value < min) throw new RangeError(`${name}: ${label} must be an integer of at least ${min}`);
}

// ---------------------------------------------------------------------------------------------------------------
// Experienced returns.

/** Annual real returns indexed by calendar year: `returns[j]` is the decimal return earned during `years[j]`. */
export interface AnnualReturns {
  years: number[];
  returns: number[];
}

/**
 * Weights of eq. (1) of Malmendier & Nagel (2011, pdf p. 13) on the returns of lags k = 1, …, age − 1:
 * w(k, λ) = ((age − k)/age)^λ, divided by their sum. Entry k − 1 is lag k, the year k years before the current one.
 * λ = 0 weights every year since birth equally, λ = 1 makes the weights fall linearly with the lag, λ > 1 convex and
 * 0 < λ < 1 concave, and λ < 0 puts the most weight on the years near birth (pdf p. 14). The curriculum writes
 * w_t(k) ∝ (t − k)^λ. That is the paper's weight only if t is the age, since 1/age^λ cancels when the weights are
 * normalised; with t a calendar date, as dates are written elsewhere, (t − k)^λ is nearly flat. We use the paper's form.
 */
export function experienceWeights(age: number, lambda: number): number[] {
  requireCount(age, 'age', 'experienceWeights', 2);
  requireFinite([lambda], 'experienceWeights');
  const raw = Array.from({ length: age - 1 }, (_, j) => ((age - j - 1) / age) ** lambda);
  const total = raw.reduce((sum, w) => sum + w, 0);
  return raw.map((w) => w / total);
}

/**
 * Annual real total returns of the S&P index from `shiller-monthly`, as decimals. The return of year y runs from
 * January y to January y + 1: R_y = (P_{Jan, y+1} + D_y)/P_{Jan, y} × CPI_{Jan, y}/CPI_{Jan, y+1} − 1, where P is the
 * monthly average price, D_y = Σ_m D_m/12 is the dividend paid during y (the file's D_m is an annual rate) and the CPI
 * deflates by January-to-January inflation. That is the timing of Shiller's annual data, which price each year in
 * January and add the dividends of the year; Malmendier & Nagel (pdf p. 9) take their annual real S&P returns from
 * those data, and eq. (1) dates each return by the calendar year in which it is earned. A year is kept only when its
 * twelve months and the next January are in the file, so the series runs from 1881 to 2022, not from 1871: the
 * extract keeps only complete rows, and the CAPE needs ten years of earnings (docs/DATA.md).
 */
export function annualRealReturns(shiller: Series<'shiller-monthly'>): AnnualReturns {
  const price = getColumn(shiller, 'price');
  const dividend = getColumn(shiller, 'dividend');
  const cpi = getColumn(shiller, 'cpi');
  const months = new Map<string, number>(shiller.rows.map(([date], t) => [date.slice(0, 7), t]));
  const at = (year: number, month: number) => months.get(`${year}-${String(month).padStart(2, '0')}`);
  const years: number[] = [];
  const returns: number[] = [];
  const first = Number(shiller.rows[0]?.[0].slice(0, 4));
  const last = Number(shiller.rows.at(-1)?.[0].slice(0, 4));
  for (let year = first; year < last; year++) {
    const rows = Array.from({ length: 12 }, (_, m) => at(year, m + 1));
    const next = at(year + 1, 1);
    if (next === undefined || rows.some((t) => t === undefined)) continue;
    const [jan] = rows as number[];
    const paid = (rows as number[]).reduce((sum, t) => sum + (dividend[t] as number) / 12, 0);
    const nominal = ((price[next] as number) + paid) / (price[jan] as number);
    years.push(year);
    returns.push(nominal * (cpi[jan] as number) / (cpi[next] as number) - 1);
  }
  return { years, returns };
}

/**
 * Experienced return A(λ) of eq. (1) (Malmendier & Nagel 2011, pdf p. 13) in `year` for someone born in `birthYear`:
 * Σ_k w(k, λ) R_{year − k} over lags k = 1, …, age − 1 with age = year − birthYear, so the returns of the years from
 * birthYear + 1 to year − 1. The current year's return is not yet experienced. Throws if a year is missing.
 */
export function experiencedReturn(returns: AnnualReturns, birthYear: number, year: number, lambda: number): number {
  if (!Number.isSafeInteger(year) || !Number.isSafeInteger(birthYear)) throw new RangeError('experiencedReturn: years must be integers');
  const weights = experienceWeights(year - birthYear, lambda);
  const start = returns.years.indexOf(year - 1);
  if (start < 0 || start + 1 < weights.length || returns.years[start - weights.length + 1] !== birthYear + 1) {
    throw new RangeError(`experiencedReturn: returns must cover ${birthYear + 1} to ${year - 1} without gaps`);
  }
  return weights.reduce((sum, w, j) => sum + w * returns.returns[start - j], 0);
}

/** experiencedReturn in one `year` of each birth cohort in `birthYears`, in the same order. */
export function cohortExperience(returns: AnnualReturns, year: number, birthYears: readonly number[], lambda: number): number[] {
  return birthYears.map((birthYear) => experiencedReturn(returns, birthYear, year, lambda));
}

// ---------------------------------------------------------------------------------------------------------------
// Forecast errors and revisions in the Survey of Professional Forecasters.

const quarterIndex = (date: string): number => Number(date.slice(0, 4)) * 4 + Math.floor((Number(date.slice(5, 7)) - 1) / 3);

const quarterDate = (index: number): string => {
  const year = Math.floor(index / 4);
  return `${year}-${String(3 * (index - 4 * year) + 1).padStart(2, '0')}-01`;
};

const actualColumn = { TBILL: 'TB3MS', TBOND: 'GS10' } as const;

/**
 * Actual rates in percent, by the first day of each quarter: the mean of the quarter's three monthly averages of
 * `TB3MS` (for `TBILL`) or `GS10` (for `TBOND`), as docs/DATA.md prescribes. A quarter with a missing month is left
 * out, so 1987:Q1 to 1993:Q3 have no actual (`fred-treasury-monthly` has no rows from 1987-01 to 1993-09).
 */
export function quarterlyActuals(treasury: Series<'fred-treasury-monthly'>, variable: SpfVariable): Map<string, number> {
  const values = getColumn(treasury, actualColumn[variable]);
  const months = new Map<number, number[]>();
  treasury.rows.forEach(([date], t) => {
    const value = values[t];
    if (value === null) return;
    const quarter = quarterIndex(date);
    months.set(quarter, [...(months.get(quarter) ?? []), value]);
  });
  return new Map([...months].filter(([, list]) => list.length === 3)
    .map(([quarter, list]) => [quarterDate(quarter), list.reduce((sum, v) => sum + v, 0) / 3]));
}

/** Survey data for the CG regression: the SPF forecasts and the Treasury rates they forecast. */
export interface SurveyPanel {
  spf: SpfRates;
  treasury: Series<'fred-treasury-monthly'>;
}

/** Bordalo et al.'s window, survey quarters up to 2014:Q4 (Table 1, pdf p. 9), or every committed quarter. */
export type CgSample = 'bordalo' | 'full';

/** Last survey quarter of Bordalo et al.'s samples; both SPF rates start with the committed data. */
const bordaloEnd = '2014-10-01';

export interface CgRegressionResult {
  /** [a, b]: intercept and slope of the error on the revision. */
  coefficients: number[];
  standardErrors: number[];
  /** Two-sided, from the normal distribution. */
  pValues: number[];
  nobs: number;
  /** Newey–West lags of a consensus regression; null for the individual level. */
  lags: number | null;
  /** Numbers of forecasters and of survey quarters, the two cluster dimensions of an individual regression; null for the consensus. */
  clusterCounts: [number, number] | null;
  /** Survey quarter t of each observation, with its revision and its error, in the order of the regression. */
  quarters: string[];
  revisions: number[];
  errors: number[];
}

/**
 * The CG regression of forecast errors on forecast revisions at horizon h (Bordalo et al. 2020, eqs. 1–2, pdf
 * pp. 13–14): y_{t+h} − ŷ_{t+h|t} = a + b FR_{t,h} + e, with FR_{t,h} = ŷ_{t+h|t} − ŷ_{t+h|t−1}. Survey quarter t's
 * `h` forecast is ŷ_{t+h|t}, and the same forecaster's `h + 1` forecast in quarter t − 1 is ŷ_{t+h|t−1}, so h runs
 * from 0 to 3. Actuals are `quarterlyActuals`. Bordalo et al. use h = 3 (pdf p. 9). b > 0 is under-reaction and
 * b < 0 over-reaction (pdf p. 13).
 *
 * - `individual`: pooled over forecaster-quarters with a forecast, the same forecaster's forecast one quarter earlier
 *   and an actual, eq. (2); standard errors clustered by forecaster ID and by survey quarter (pdf p. 15).
 * - `consensus`: as Bordalo et al. (pdf p. 10), the consensus forecast and error of quarter t average every forecaster
 *   with a forecast in t, and the consensus revision averages every forecaster with forecasts in both t and t − 1.
 *   Newey–West errors with L = max(h, ⌊4(T/100)^{2/9}⌋) lags: the rule-of-thumb start of Newey and West's (1994)
 *   bandwidth selection, and at least h, because errors of forecasts h quarters ahead overlap. Bordalo et al. use
 *   the full automatic selection (pdf p. 14). Limit: the lags count rows, so across the 1987–1993 gap in the actuals
 *   they pair quarters that are years apart.
 *
 * p-values are two-sided normal; Bordalo et al. do not say which distribution theirs use.
 */
export function cgRegression(
  panel: SurveyPanel, variable: SpfVariable, h: number, level: 'consensus' | 'individual', sample: CgSample = 'full',
): CgRegressionResult {
  requireCount(h, 'h', 'cgRegression');
  if (h > 3) throw new RangeError('cgRegression: h must be at most 3, so that the forecast of quarter t − 1 exists');
  const actuals = quarterlyActuals(panel.treasury, variable);
  const { rows } = panel.spf.variables[variable];
  const previous = new Map(rows.map(([quarter, id, , ...forecasts]) => [`${quarter}/${id}`, forecasts[h + 1]]));
  const byQuarter = new Map<string, { forecasts: number[]; revisions: number[] }>();
  const individual = { quarters: [] as string[], ids: [] as number[], revisions: [] as number[], errors: [] as number[] };
  for (const [quarter, id, , ...forecasts] of rows) {
    const forecast = forecasts[h];
    const actual = actuals.get(quarterDate(quarterIndex(quarter) + h));
    if (forecast === null || actual === undefined || (sample === 'bordalo' && quarter > bordaloEnd)) continue;
    const cell = byQuarter.get(quarter) ?? { forecasts: [], revisions: [] };
    byQuarter.set(quarter, cell);
    cell.forecasts.push(forecast);
    const earlier = previous.get(`${quarterDate(quarterIndex(quarter) - 1)}/${id}`);
    if (earlier === null || earlier === undefined) continue;
    cell.revisions.push(forecast - earlier);
    individual.quarters.push(quarter);
    individual.ids.push(id);
    individual.revisions.push(forecast - earlier);
    individual.errors.push(actual - forecast);
  }
  const mean = (values: readonly number[]) => values.reduce((sum, v) => sum + v, 0) / values.length;
  const pValues = (tStats: number[]) => tStats.map((t) => 2 * (1 - cdf(Math.abs(t))));
  if (level === 'individual') {
    const fit = ols(individual.errors, [individual.revisions], { errors: 'cluster', clusters: [individual.ids, individual.quarters] });
    return {
      coefficients: fit.coefficients, standardErrors: fit.standardErrors, pValues: pValues(fit.tStats), nobs: fit.nobs,
      lags: null, clusterCounts: [new Set(individual.ids).size, new Set(individual.quarters).size],
      quarters: individual.quarters, revisions: individual.revisions, errors: individual.errors,
    };
  }
  const quarters = [...byQuarter.keys()].filter((quarter) => byQuarter.get(quarter)!.revisions.length > 0);
  const revisions = quarters.map((quarter) => mean(byQuarter.get(quarter)!.revisions));
  const errors = quarters.map((quarter) => actuals.get(quarterDate(quarterIndex(quarter) + h))! - mean(byQuarter.get(quarter)!.forecasts));
  const lags = Math.max(h, Math.floor(4 * (quarters.length / 100) ** (2 / 9)));
  const fit = ols(errors, [revisions], { errors: 'newey-west', lags });
  return {
    coefficients: fit.coefficients, standardErrors: fit.standardErrors, pValues: pValues(fit.tStats), nobs: fit.nobs,
    lags, clusterCounts: null, quarters, revisions, errors,
  };
}

// ---------------------------------------------------------------------------------------------------------------
// Rational and diagnostic forecasters.

/**
 * The noisy-signal model of Bordalo et al. (2020, eqs. 3–4, pdf p. 20, and Appendix A, pdf p. 48): a state
 * y_t = φ y_{t−1} + u_t, u_t ~ N(0, σ_u²), and forecaster i's private signal ỹ^i_t = y_t + ε^i_t, ε^i_t ~ N(0, σ_ε²),
 * independent across forecasters and quarters. The paper writes x_t, ρ and s^i_t. One period is a quarter.
 */
export interface DiagnosticParams {
  /** φ, the persistence of the state, in (−1, 1). */
  persistence: number;
  /** σ_u > 0, the standard deviation of a quarterly shock to the state. */
  shockSd: number;
  /** σ_ε > 0, the standard deviation of the noise in a forecaster's signal. */
  noiseSd: number;
  /** θ ≥ 0, the weight of representativeness (θ_DE in the style guide); θ = 0 is the rational forecaster. */
  theta: number;
}

function checkDiagnostic(params: DiagnosticParams, name: string): void {
  const { persistence, shockSd, noiseSd, theta } = params;
  requireFinite([persistence, shockSd, noiseSd, theta], name);
  if (!(Math.abs(persistence) < 1)) throw new RangeError(`${name}: persistence must lie in (−1, 1)`);
  if (!(shockSd > 0 && noiseSd > 0)) throw new RangeError(`${name}: shockSd and noiseSd must be positive`);
  if (!(theta >= 0)) throw new RangeError(`${name}: theta must be non-negative`);
}

const localLevel = ({ persistence, shockSd, noiseSd }: DiagnosticParams) => ({
  persistence, stateVariance: shockSd ** 2, observationVariance: noiseSd ** 2,
});

/** Forecasts ŷ_{t+h|t}, revisions FR_{t,h} = ŷ_{t+h|t} − ŷ_{t+h|t−1} and errors y_{t+h} − ŷ_{t+h|t}, one per quarter t. */
export interface ForecastPath {
  forecasts: number[];
  revisions: number[];
  errors: number[];
}

export interface DiagnosticSimulation {
  /** The state y_t of each kept quarter t. */
  states: number[];
  /** One path per forecaster. */
  forecasters: ForecastPath[];
  /** The mean forecast and mean revision across forecasters, and the error of the mean forecast. */
  consensus: ForecastPath;
  /** Steady-state Kalman gain 𝒦 = V̄/(V̄ + σ_ε²). */
  gain: number;
}

/**
 * A seeded panel of forecasters (Bordalo et al. 2020, pdf pp. 20–23). Each runs the Kalman filter (`kalmanLocalLevel`)
 * on its own signals, started at the steady-state variance V̄ (`steadyStateVariance`, their Σ of eq. 9), so its gain
 * is the steady-state 𝒦 every quarter. Its diagnostic nowcast is eq. (8), ŷ^θ_{t|t} = ŷ_{t|t−1} + (1 + θ)𝒦(ỹ_t −
 * ŷ_{t|t−1}) = ŷ_{t|t} + θ(ŷ_{t|t} − ŷ_{t|t−1}), and its forecast h quarters ahead is φ^h ŷ^θ_{t|t} (pdf p. 20); the
 * forecast of y_{t+h} made one quarter earlier is φ^{h+1} ŷ^θ_{t−1|t−1}. θ = 0 is the rational forecaster.
 *
 * The state starts from its stationary distribution and every forecaster from the prior N(0, V̄). That start is not
 * the joint steady state, so a burn-in of n quarters, with ((1 − 𝒦)|φ|)^n ≤ 1e−9, runs first and is dropped. Burn-in
 * shocks come from a second stream (seed + 1), so one seed gives the same shocks in the `quarters` kept quarters for
 * every parameter value. Each kept quarter draws the state shock, then one noise per forecaster in order.
 */
export function diagnosticForecasters(
  seed: number, params: DiagnosticParams, quarters: number, forecasters: number, h = 3,
): DiagnosticSimulation {
  checkDiagnostic(params, 'diagnosticForecasters');
  requireFinite([seed], 'diagnosticForecasters');
  requireCount(quarters, 'quarters', 'diagnosticForecasters', 1);
  requireCount(forecasters, 'forecasters', 'diagnosticForecasters', 1);
  requireCount(h, 'h', 'diagnosticForecasters');
  const { persistence: phi, shockSd, noiseSd, theta } = params;
  const filter = localLevel(params);
  const V = steadyStateVariance(filter);
  const gain = V / (V + noiseSd ** 2);
  const decay = (1 - gain) * Math.abs(phi);
  const burnIn = decay === 0 ? 0 : Math.ceil(Math.log(1e-9) / Math.log(decay));
  // Quarters burnIn + 1 … burnIn + quarters are kept; one more before them for the revision, h after for the error.
  const total = burnIn + 1 + quarters + h;
  const kept = normalRng(seed);
  const early = normalRng(seed + 1);
  const states: number[] = [];
  const noise: number[][] = Array.from({ length: forecasters }, () => []);
  let y = shockSd / Math.sqrt(1 - phi * phi) * early();
  for (let t = 0; t < total; t++) {
    const z = t <= burnIn ? early : kept;
    if (t > 0) y = phi * y + shockSd * z();
    states.push(y);
    for (const list of noise) list.push(noiseSd * z());
  }
  const nowcasts = noise.map((list) => kalmanLocalLevel({ ...filter, initialMean: 0, initialVariance: V }, list.map((e, t) => states[t] + e))
    .map(({ priorMean, posteriorMean }) => posteriorMean + theta * (posteriorMean - priorMean)));
  const range = Array.from({ length: quarters }, (_, j) => burnIn + 1 + j);
  const paths = nowcasts.map((nowcast) => {
    const forecasts = range.map((t) => phi ** h * nowcast[t]);
    return {
      forecasts,
      revisions: range.map((t, j) => forecasts[j] - phi ** (h + 1) * nowcast[t - 1]),
      errors: range.map((t, j) => states[t + h] - forecasts[j]),
    };
  });
  const average = (pick: (path: ForecastPath) => number[]) => range.map((_, j) => paths.reduce((sum, path) => sum + pick(path)[j], 0) / forecasters);
  const consensusForecasts = average((path) => path.forecasts);
  return {
    states: range.map((t) => states[t]),
    forecasters: paths,
    consensus: {
      forecasts: consensusForecasts,
      revisions: average((path) => path.revisions),
      errors: range.map((t, j) => states[t + h] - consensusForecasts[j]),
    },
    gain,
  };
}

/**
 * Population CG coefficients of the diagnostic Kalman filter, Proposition 2 of Bordalo et al. (2020, pdf pp. 23–24),
 * with 𝒦 the steady-state gain. With a continuum of forecasters (the default) the consensus coefficient is eq. (10) in
 * the closed form of its proof (Appendix A, pdf pp. 49–50):
 * b = ((1 − 𝒦)/𝒦 − θ) · [1 + θ − θφ²(1 − 𝒦)] / [(1 + θ)² + θ²φ² − 2θ(1 + θ)φ²(1 − 𝒦)],
 * and b > 0 exactly when θ < σ_ε²/V̄. The individual coefficient is eq. (11), b^p = −θ(1 + θ)/((1 + θ)² + θ²φ²), < 0
 * whenever θ > 0. Forecast and error both scale by φ^h, so h does not enter; it is checked and kept for symmetry with
 * `diagnosticForecasters`.
 *
 * With a finite number I of `forecasters`, as in a simulation, the mean noise v_t = Σ_i ε^i_t/I, of variance σ_ε²/I,
 * does not average away. The rational consensus revision is then FR_t = (1 − 𝒦)φ FR_{t−1} + 𝒦u_t + 𝒦(v_t − φv_{t−1})
 * and the consensus nowcast error y_t − ŷ_{t|t} = FR_t(1 − 𝒦)/𝒦 − v_t: the algebra of Corollary 1 (Appendix A, eqs.
 * A.1–A.2, pdf p. 50) with its public-signal gain K₂ equal to 𝒦 and σ_v² = σ_ε²/I. The noise lowers b toward b^p.
 */
export function cgCoefficients(params: DiagnosticParams, h: number, forecasters = Infinity): { consensus: number; individual: number } {
  checkDiagnostic(params, 'cgCoefficients');
  requireCount(h, 'h', 'cgCoefficients');
  if (!(forecasters === Infinity || (Number.isSafeInteger(forecasters) && forecasters >= 1))) {
    throw new RangeError('cgCoefficients: forecasters must be a positive integer or Infinity');
  }
  const { persistence: phi, shockSd, noiseSd, theta } = params;
  const V = steadyStateVariance(localLevel(params));
  const K = V / (V + noiseSd ** 2);
  const noise = noiseSd ** 2 / forecasters;
  // Var(FR_t) and Cov(FR_t, FR_{t−1}) of the rational consensus revision; the diagnostic revision is (1 + θ)FR_t − φθFR_{t−1}.
  const a = (1 - K) * phi;
  const variance = K ** 2 * (shockSd ** 2 + noise * (1 + phi ** 2 - 2 * phi ** 2 * (1 - K))) / (1 - a ** 2);
  const lagged = a * variance - K ** 2 * phi * noise;
  const numerator = ((1 - K) / K - theta) * ((1 + theta) * variance - phi * theta * lagged) - (1 + theta) * K * noise;
  const denominator = ((1 + theta) ** 2 + (phi * theta) ** 2) * variance - 2 * (1 + theta) * phi * theta * lagged;
  return { consensus: numerator / denominator, individual: -theta * (1 + theta) / ((1 + theta) ** 2 + theta ** 2 * phi ** 2) };
}

/**
 * Model parameters for the two SPF rates. θ and σ_ε/σ_u are Bordalo et al.'s SMM estimates (Table 8, pdf p. 38): 3-month
 * rate θ = 0.18, σ_ε/σ_u = 1.11; 10-year rate θ = 0.59, σ_ε/σ_u = 2.91. φ and σ_u (percent per quarter) are our AR(1)
 * fits, by OLS with an intercept, of `quarterlyActuals` on their lag over the survey quarters of Table 1 (1981:Q3–2014:Q4
 * and 1992:Q1–2014:Q4), using only pairs of adjacent quarters, because the actuals skip 1987:Q1–1993:Q3. Table 6
 * (pdf p. 33) prefers an AR(2) for the SPF 3-month rate by BIC, and Table 8 estimates it with that AR(2) model, so its θ
 * here is applied to an AR(1) that the paper did not use; the 10-year rate is AR(1) in Table 6.
 */
export const diagnosticPresets: Record<SpfVariable, DiagnosticParams> = {
  TBILL: { persistence: 0.9361, shockSd: 0.6032, noiseSd: 1.11 * 0.6032, theta: 0.18 },
  TBOND: { persistence: 0.9777, shockSd: 0.3862, noiseSd: 2.91 * 0.3862, theta: 0.59 },
};
