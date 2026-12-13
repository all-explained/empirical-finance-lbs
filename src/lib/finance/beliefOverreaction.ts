/**
 * Belief overreaction and the stock market (Part XVII, Chapter 63): prices set by distorted long-term growth
 * forecasts, the regressions of forecast errors and returns on forecast revisions, and excess volatility.
 *
 * Reading: Bordalo, Gennaioli, La Porta & Shleifer (2024, Journal of Political Economy), NBER working paper 27283,
 * May 2020, revised August 2022 (printed page = pdf page − 1), cited by pdf pages:
 * - the market-level long-term growth forecast LTG_t, eq. (5) and Figure 1, pdf p. 7;
 * - the Campbell–Shiller return, eq. (1), the price under a constant required return and possibly non-rational
 *   beliefs, eqs. (2)–(3), and the empirical index, eq. (4), with α = 0.9774, r = 8.48% and k̃ = 0.0927, pdf p. 8;
 * - growth beyond ten years at 6.35%, and Shiller's rational price with g = 5.81%, footnotes 7–8, pdf p. 9;
 * - Table 1, the standard deviation of one-year log price changes, 1982–2020, pdf p. 10;
 * - Table 2, returns on LTG, and the Stambaugh-bias check of footnote 11, pdf p. 11;
 * - the model, eqs. (6)–(7), the AR(1) distortion with ρ < μ and the overreaction parameter θ > −1, pdf pp. 16–17;
 * - Proposition 1 and the error regression, eq. (8), Proposition 2 and the return, eq. (9), pdf p. 18;
 * - Prediction 1, pdf p. 19, and Table 5, the error and return regressions, pdf pp. 19–20.
 *
 * Symbols. The code keeps readable names; docs/STYLE_GUIDE.md §3 (Part XVII) maps them to the chapter's symbols. The
 * paper's α and k are §3's Campbell–Shiller ρ and κ; its persistence of fundamentals μ is φ_d here; its persistence
 * of the distortion ρ is φ_ε; its θ is Chapter 54's θ_DE; its dividend growth g_{t+1} is §3's Δd_{t+1}.
 *
 * Units: rates and growth are decimals a year; prices and dividends are natural logs; a period is a year.
 */
import { getColumn, type Series } from '../data/series';
import { solve } from '../math/linalg';
import { normalRng } from '../math/rng';
import { ols } from '../stats/ols';
import { approxLogReturn, linearisationConstants } from './presentValue';
import { arithmeticMean, sampleVariance } from './returns';

function requireFinite(values: readonly number[], name: string): void {
  if (!values.every(Number.isFinite)) throw new RangeError(`${name}: expected finite numbers`);
}

function requireCount(value: number, label: string, name: string, min: number): void {
  if (!Number.isSafeInteger(value) || value < min) throw new RangeError(`${name}: ${label} must be an integer of at least ${min}`);
}

const sd = (values: readonly number[]): number => Math.sqrt(sampleVariance(values));
const changes = (values: readonly number[]): number[] => values.slice(1).map((value, t) => value - values[t]);

// ---------------------------------------------------------------------------------------------------------------
// Prices under possibly non-rational beliefs.

/** The constants that set the price level in eq. (3): §3's mean log price–dividend ratio and the required return. */
export interface PricingParams {
  /** Mean log price–dividend ratio, which fixes ρ and κ through `linearisationConstants`. */
  meanPd: number;
  /** Constant required return r, a decimal log return a year. */
  requiredReturn: number;
}

/** Believed log dividend growth over the next years and after them, decimals a year. */
export interface GrowthBeliefs {
  /** growth[s] = Ẽ_t(Δd_{t+1+s}) for s = 0, …, H − 1. */
  growth: readonly number[];
  /** The constant growth believed for every year after the first H. */
  terminalGrowth: number;
}

/**
 * Log price–dividend ratio p̃_t − d_t of eq. (3) (pdf p. 8), with the required return constant at r:
 * p̃_t − d_t = (κ − r)/(1 − ρ) + Σ_{s<H} ρ^s Ẽ_t(Δd_{t+1+s}) + ρ^H g_∞/(1 − ρ), where ρ and κ come from
 * `linearisationConstants(meanPd)` (the paper's α and k) and g_∞ is `terminalGrowth`. The infinite sum of eq. (3) is cut
 * at H years with a constant growth after them, as eq. (4) does with H = 10 and g = 6.35% (pdf pp. 8–9); the cut is exact
 * only if beliefs about later years are truly constant. Returns a log ratio, not a level.
 */
export function campbellShillerPrice(beliefs: GrowthBeliefs, params: PricingParams): number {
  requireFinite([...beliefs.growth, beliefs.terminalGrowth, params.meanPd, params.requiredReturn], 'campbellShillerPrice');
  const { rho, kappa } = linearisationConstants(params.meanPd);
  let sum = 0;
  let discount = 1;
  for (const growth of beliefs.growth) {
    sum += discount * growth;
    discount *= rho;
  }
  return (kappa - params.requiredReturn) / (1 - rho) + sum + discount * beliefs.terminalGrowth / (1 - rho);
}

/**
 * Mean log dividend growth at which the Gordon price of eq. (3) equals meanPd: (κ − r + g)/(1 − ρ) = pd̄ gives
 * g = r − κ + (1 − ρ) pd̄. Prices then stay at the point around which the identity is linearised.
 */
function steadyGrowth(params: PricingParams): number {
  const { rho, kappa } = linearisationConstants(params.meanPd);
  return params.requiredReturn - kappa + (1 - rho) * params.meanPd;
}

// ---------------------------------------------------------------------------------------------------------------
// The model of section 3: fundamentals, distorted beliefs, prices and returns.

export interface OverreactionParams extends PricingParams {
  /** φ_d, the paper's μ: persistence of dividend growth in eq. (6), in [0, 1). */
  phiD: number;
  /** φ_ε, the paper's ρ: persistence of the distortion ε_t, in [0, 1) and below φ_d. */
  phiEpsilon: number;
  /** θ_DE, the paper's θ: the distortion's shock is θ_DE times the rational revision; above −1. */
  theta: number;
  /** Standard deviation of tangible news τ_{t+1}, a decimal of growth a year. */
  sigmaTau: number;
  /** Standard deviation of intangible news η_t, learned at t about Δd_{t+1}, a decimal of growth a year. */
  sigmaEta: number;
  /** H, the years of believed growth that eq. (3) prices one by one; growth after them is the mean. */
  horizon: number;
  /** Years of growth that LTG_t averages; Table 5 compares LTG_t with mean growth over five years. */
  ltgHorizon: number;
}

/**
 * Defaults. ρ = 0.9774 is the paper's α (pdf p. 8), so meanPd = log(α/(1 − α)) = 3.7670…, and r = 8.48% its required
 * return; the mean growth that keeps prices at meanPd is then 6.19% a year, between the paper's 6.35% and 5.81%
 * (pdf p. 9). φ_d = 0.9 makes fundamentals persistent; φ_ε = 0.7 < φ_d meets ρ < μ (pdf p. 16), which makes LTG
 * revisions mean-revert; θ_DE = 0.9 > −1 (pdf p. 16) is overreaction: on impact beliefs move 1.9 times as far as the
 * rational revision. The paper calibrates none of these; they are chosen to show its mechanism. News of 1% (τ) and
 * 0.5% (η) a year puts the volatility of one-year changes of the distorted log price near 18%, close to the 14.8% of
 * Table 1 (pdf p. 10); with persistent fundamentals, dividend growth itself is smooth, about 2.5% a year. H = 100
 * years makes the cut of eq. (3) negligible: (ρφ_d)^100 ≈ 3e−6.
 */
export const DEFAULT_OVERREACTION_PARAMS: Readonly<OverreactionParams> = {
  meanPd: Math.log(0.9774 / 0.0226),
  requiredReturn: 0.0848,
  phiD: 0.9,
  phiEpsilon: 0.7,
  theta: 0.9,
  sigmaTau: 0.01,
  sigmaEta: 0.005,
  horizon: 100,
  ltgHorizon: 5,
};

export const DEFAULT_OVERREACTION_SEED = 63;

/** Years of the default path: long enough for both Table 5 regressions to show their signs on the default seed. */
export const DEFAULT_OVERREACTION_YEARS = 200;

function checkParams(params: OverreactionParams, name: string): void {
  const { phiD, phiEpsilon, theta, sigmaTau, sigmaEta, horizon, ltgHorizon, meanPd, requiredReturn } = params;
  requireFinite([phiD, phiEpsilon, theta, sigmaTau, sigmaEta, meanPd, requiredReturn], name);
  if (!(phiD >= 0 && phiD < 1)) throw new RangeError(`${name}: φ_d must lie in [0, 1)`);
  if (!(phiEpsilon >= 0 && phiEpsilon < phiD)) throw new RangeError(`${name}: φ_ε must lie in [0, φ_d), the paper's ρ < μ`);
  if (!(theta > -1)) throw new RangeError(`${name}: θ_DE must exceed −1, so good news is never read as bad`);
  if (!(sigmaTau >= 0 && sigmaEta >= 0)) throw new RangeError(`${name}: shock standard deviations must be non-negative`);
  requireCount(horizon, 'horizon', name, 1);
  requireCount(ltgHorizon, 'ltgHorizon', name, 1);
  if (ltgHorizon > horizon) throw new RangeError(`${name}: ltgHorizon must not exceed horizon`);
}

/** One seeded path of the model. Arrays have one entry per year t = 0, …, T − 1 unless noted. */
export interface OverreactionPath {
  params: OverreactionParams;
  /** Campbell–Shiller constants of `meanPd`. */
  rho: number;
  kappa: number;
  /** Mean log dividend growth μ_d, a decimal a year (see `campbellShillerPrice`). */
  meanGrowth: number;
  /** Δd_t = μ_d + g_t, log dividend growth from t − 1 to t, a decimal. */
  dividendGrowth: number[];
  /** d_t, with d_0 = 0: log dividends in units of the first year's dividend. */
  logDividend: number[];
  /** 𝔼_t(Δd_{t+1}) = μ_d + φ_d g_t + η_t, the rational forecast of next year's growth. */
  rationalForecast: number[];
  /** ε_t, the distortion of the forecast of next year's growth, a decimal. */
  distortion: number[];
  /** LTG_t: mean believed growth over the next `ltgHorizon` years, distorted and rational, decimals a year. */
  ltg: number[];
  ltgRational: number[];
  /** p̃_t of eq. (3) under the distorted beliefs, and the price under rational beliefs, in logs. */
  logPrice: number[];
  logPriceRational: number[];
  /** returns[t] = r_{t+1}, the log return from t to t + 1 by eq. (1); T − 1 entries. */
  returns: number[];
  returnsRational: number[];
}

/**
 * A seeded annual path of the model (pdf pp. 16–17). Dividend growth is Δd_{t+1} = μ_d + g_{t+1} with
 * g_{t+1} = φ_d g_t + v_{t+1}, v_{t+1} = τ_{t+1} + η_t (eq. 6): tangible news τ_{t+1} arrives at t + 1, intangible news
 * η_t is learned at t. The rational forecast is 𝔼_t(g_{t+s}) = φ_d^{s−1}(φ_d g_t + η_t), and beliefs are eq. (7),
 * Ẽ_t(g_{t+s}) = 𝔼_t(g_{t+s}) + φ_d^{s−1}ε_t, s ≥ 1, with ε_t = φ_ε ε_{t−1} + u_t and u_t = θ_DE(φ_d τ_t + η_t), θ_DE
 * times the rational revision of next year's forecast. Each year prices the next H years of believed growth with
 * `campbellShillerPrice` and the mean growth after them, and realised returns follow eq. (1) (`approxLogReturn`).
 *
 * Shortcuts and their limits: steps are annual, so news within a year is lumped; the cut at H years drops the
 * distortion beyond H (negligible at the default H); the required return is constant, so every price movement comes
 * from beliefs; dividends stand in for the earnings that I/B/E/S's LTG forecasts (pdf p. 7), and LTG_t is the mean
 * log growth, where the paper reads LTG as compound growth (footnote 6, pdf p. 9).
 *
 * The state starts at zero and runs a burn-in of n years, max(φ_d, φ_ε)^n ≤ 1e−9, which is dropped. Burn-in shocks come
 * from a second stream (seed + 1), so one seed gives the same kept shocks for every parameter value. Each kept year
 * draws τ_t, then η_t. Throws unless φ_ε < φ_d and θ_DE > −1.
 */
export function simulateOverreaction(seed: number, params: OverreactionParams, years: number): OverreactionPath {
  const name = 'simulateOverreaction';
  checkParams(params, name);
  requireFinite([seed], name);
  requireCount(years, 'years', name, 2);
  const { phiD, phiEpsilon, theta, sigmaTau, sigmaEta, horizon, ltgHorizon } = params;
  const { rho, kappa } = linearisationConstants(params.meanPd);
  const meanGrowth = steadyGrowth(params);
  let g = 0;
  let eta = 0;
  let epsilon = 0;
  const step = (z: () => number) => {
    const tau = sigmaTau * z();
    g = phiD * g + tau + eta; // g_t = φ_d g_{t−1} + τ_t + η_{t−1}
    eta = sigmaEta * z();
    epsilon = phiEpsilon * epsilon + theta * (phiD * tau + eta);
  };
  const persistence = Math.max(phiD, phiEpsilon);
  const burnIn = persistence > 0 ? Math.ceil(Math.log(1e-9) / Math.log(persistence)) : 0;
  const burnShocks = normalRng(seed + 1);
  for (let j = 0; j < burnIn; j++) step(burnShocks);

  const shocks = normalRng(seed);
  const decay = Array.from({ length: horizon }, (_, s) => phiD ** s);
  const beliefsAt = (forecast: number) => decay.map((weight) => meanGrowth + weight * forecast);
  const average = (growth: readonly number[]) => arithmeticMean(growth.slice(0, ltgHorizon));
  const path: OverreactionPath = {
    params: { ...params }, rho, kappa, meanGrowth,
    dividendGrowth: [], logDividend: [], rationalForecast: [], distortion: [], ltg: [], ltgRational: [],
    logPrice: [], logPriceRational: [], returns: [], returnsRational: [],
  };
  for (let t = 0; t < years; t++) {
    step(shocks);
    const growth = meanGrowth + g;
    const d = t === 0 ? 0 : path.logDividend[t - 1] + growth;
    const rational = beliefsAt(phiD * g + eta);
    const distorted = beliefsAt(phiD * g + eta + epsilon);
    path.dividendGrowth.push(growth);
    path.logDividend.push(d);
    path.rationalForecast.push(rational[0]);
    path.distortion.push(epsilon);
    path.ltg.push(average(distorted));
    path.ltgRational.push(average(rational));
    path.logPrice.push(d + campbellShillerPrice({ growth: distorted, terminalGrowth: meanGrowth }, params));
    path.logPriceRational.push(d + campbellShillerPrice({ growth: rational, terminalGrowth: meanGrowth }, params));
  }
  for (let t = 0; t + 1 < years; t++) {
    const next = path.dividendGrowth[t + 1];
    const pd = (prices: number[], j: number) => prices[j] - path.logDividend[j];
    path.returns.push(approxLogReturn(pd(path.logPrice, t), pd(path.logPrice, t + 1), next, rho, kappa));
    path.returnsRational.push(approxLogReturn(pd(path.logPriceRational, t), pd(path.logPriceRational, t + 1), next, rho, kappa));
  }
  return path;
}

// ---------------------------------------------------------------------------------------------------------------
// Forecast-error and return regressions (Table 5).

export interface RevisionRegression {
  /** a, the intercept, in the units of the dependent variable. */
  intercept: number;
  /** Slopes on [ΔLTG_t, LTG_{t−1}] in natural units: decimals of the dependent variable per decimal of LTG. */
  slopes: [number, number];
  /** Newey–West standard errors and t-statistics of the two slopes. */
  standardErrors: [number, number];
  tStats: [number, number];
  /** The slopes in Table 5's units: the dependent variable and LTG standardised, ΔLTG in standard deviations of LTG. */
  standardized: [number, number];
  r2: number;
  adjR2: number;
  nobs: number;
  /** Newey–West lags, in years. */
  lags: number;
}

/**
 * OLS of y_t on ΔLTG_t = LTG_t − LTG_{t−1} and LTG_{t−1}, with an intercept, for t = 1, …, T − 1 − h, and Newey–West
 * errors with `lags` lags (default h, since the dependent variables of h-year windows overlap). Table 5 standardises
 * every variable but ΔLTG, which it takes as the change of standardised LTG (pdf pp. 19–21); `standardized` rescales
 * the slopes to those units with the sample standard deviations of y and LTG_{t−1}. t-statistics and R² do not change.
 */
function revisionRegression(path: OverreactionPath, horizon: number, y: (t: number) => number, lags: number, name: string): RevisionRegression {
  requireCount(horizon, 'horizon', name, 1);
  const T = path.ltg.length;
  const dates = Array.from({ length: T - 1 - horizon }, (_, j) => j + 1);
  if (dates.length < 4) throw new RangeError(`${name}: the path is too short for horizon ${horizon}`);
  requireCount(lags, 'lags', name, 0);
  const ys = dates.map(y);
  const revision = dates.map((t) => path.ltg[t] - path.ltg[t - 1]);
  const lagged = dates.map((t) => path.ltg[t - 1]);
  const fit = ols(ys, [revision, lagged], { errors: 'newey-west', lags });
  const scale = sd(lagged) / sd(ys);
  const [intercept, b1, b2] = fit.coefficients;
  return {
    intercept,
    slopes: [b1, b2],
    standardErrors: [fit.standardErrors[1], fit.standardErrors[2]],
    tStats: [fit.tStats[1], fit.tStats[2]],
    standardized: [b1 * scale, b2 * scale],
    r2: fit.r2,
    adjR2: fit.adjR2,
    nobs: fit.nobs,
    lags,
  };
}

/**
 * Error regression of Table 5, column (1) (pdf pp. 19–20), the form of eq. (8) the paper estimates: the forecast error
 * (1/h)Σ_{s=1}^h Δd_{t+s} − LTG_t, mean realised growth over h years minus the forecast, on ΔLTG_t and LTG_{t−1}.
 * Eq. (8) revises the forecast of the same date, Ẽ_t(g_{t+s}) − Ẽ_{t−1}(g_{t+s}); Table 5, and this function, use the
 * one-year change of LTG instead. Overreaction, θ_DE > 0, makes both slopes negative (Proposition 1, pdf p. 18).
 */
export function errorRegression(path: OverreactionPath, horizon = 5, lags = horizon): RevisionRegression {
  return revisionRegression(path, horizon, (t) => {
    let sum = 0;
    for (let s = 1; s <= horizon; s++) sum += path.dividendGrowth[t + s];
    return sum / horizon - path.ltg[t];
  }, lags, 'errorRegression');
}

/**
 * Return regression of Table 5, column (2) (pdf pp. 19–20): the discounted h-year log return Σ_{j=1}^h ρ^{j−1} r_{t+j}
 * on ΔLTG_t and LTG_{t−1}, with ρ the path's Campbell–Shiller constant (the paper's α). Overreaction makes both slopes
 * negative (Prediction 1, pdf p. 19). The required return is constant in the model, so returns are total log returns,
 * not excess returns.
 */
export function returnRegression(path: OverreactionPath, horizon = 5, lags = horizon): RevisionRegression {
  return revisionRegression(path, horizon, (t) => {
    let sum = 0;
    for (let j = 1; j <= horizon; j++) sum += path.rho ** (j - 1) * path.returns[t + j - 1];
    return sum;
  }, lags, 'returnRegression');
}

/** Population coefficients that Propositions 1 and 2 imply for the default regressions. */
export interface ImpliedCoefficients {
  /** Population slopes of `errorRegression` on [ΔLTG_t, LTG_{t−1}], natural units. */
  errorSlopes: [number, number];
  /** Population slopes of `returnRegression` on [ΔLTG_t, LTG_{t−1}], natural units. */
  returnSlopes: [number, number];
  /** Loading of r_{t+1} − r on ε_t in eq. (9): −(1 − ρφ_ε)/(1 − ρφ_d). */
  distortionLoading: number;
  /** Loadings of the news ω_{t+1} of eq. (9) on τ_{t+1} and η_{t+1}. */
  newsLoadings: [number, number];
}

/**
 * The population regressions behind Propositions 1 and 2 (pdf p. 18), computed exactly from the stationary moments of
 * the state X_t = (g_t, η_t, ε_t)′, which follows X_{t+1} = A X_t + B w_{t+1} with w = (τ, η)′:
 * Var(X) solves the Lyapunov equation Σ = AΣA′ + BQB′, and Cov(X_t, X_{t−1}) = AΣ.
 *
 * By eq. (9), r_{t+1} = r − ((1 − ρφ_ε)/(1 − ρφ_d))ε_t + ω_{t+1}, with
 * ω_{t+1} = ((1 + ρθφ_d)/(1 − ρφ_d))τ_{t+1} + ρ((1 + θ)/(1 − ρφ_d))η_{t+1}. The paper prints 1 + αθ for the first
 * numerator; with u_t = θ(μτ_t + η_t), as it defines u_t on pdf p. 16, the derivation gives 1 + αθμ, which we use.
 * Given the time-t state, the h-year forecast error has mean (A_h − A_L)(φ_d g_t + η_t) − A_L ε_t and the discounted
 * h-year return has mean −((1 − ρφ_ε)/(1 − ρφ_d)) Σ_{j<h}(ρφ_ε)^j ε_t, where A_n = (1 − φ_d^n)/(n(1 − φ_d)) and L is
 * `ltgHorizon`. Projecting these on ΔLTG_t and LTG_{t−1} gives the slopes. They ignore the cut of eq. (3) at H years.
 */
export function impliedCoefficients(params: OverreactionParams, horizon = 5): ImpliedCoefficients {
  checkParams(params, 'impliedCoefficients');
  requireCount(horizon, 'horizon', 'impliedCoefficients', 1);
  const { phiD, phiEpsilon, theta, sigmaTau, sigmaEta, ltgHorizon } = params;
  const { rho } = linearisationConstants(params.meanPd);
  const A = [[phiD, 1, 0], [0, 0, 0], [0, 0, phiEpsilon]];
  const B = [[1, 0], [0, 1], [theta * phiD, theta]];
  const Q = [sigmaTau ** 2, sigmaEta ** 2];
  const noise = A.map((_, i) => A.map((__, j) => B[i][0] * B[j][0] * Q[0] + B[i][1] * B[j][1] * Q[1]));
  // vec(Σ) = (I − A ⊗ A)^{-1} vec(BQB′), with entry 3i + j holding Σ[i][j].
  const kron = Array.from({ length: 9 }, (_, row) => Array.from({ length: 9 }, (__, col) => {
    const [i, j, k, l] = [Math.floor(row / 3), row % 3, Math.floor(col / 3), col % 3];
    return Number(row === col) - A[i][k] * A[j][l];
  }));
  const vec = solve(kron, noise.flat());
  const sigma0 = [0, 1, 2].map((i) => [0, 1, 2].map((j) => vec[3 * i + j]));
  const sigma1 = A.map((row) => [0, 1, 2].map((j) => row.reduce((sum, a, k) => sum + a * sigma0[k][j], 0)));
  // Covariance of a′X_t + b′X_{t−1} with c′X_t + e′X_{t−1}, using Cov(X_t, X_{t−1}) = sigma1.
  const quad = (M: number[][], u: number[], w: number[]) => u.reduce((sum, ui, i) => sum + ui * w.reduce((s, wj, j) => s + M[i][j] * wj, 0), 0);
  type Combo = [number[], number[]];
  const cov = ([a, b]: Combo, [c, e]: Combo) => quad(sigma0, a, c) + quad(sigma1, a, e) + quad(sigma1, c, b) + quad(sigma0, b, e);
  const average = (n: number) => (phiD === 0 ? 1 / n : (1 - phiD ** n) / (n * (1 - phiD)));
  const AL = average(ltgHorizon);
  const zero = [0, 0, 0];
  const ltg = [phiD * AL, AL, AL];
  const revision: Combo = [ltg, ltg.map((x) => -x)];
  const lagged: Combo = [zero, ltg];
  const project = (target: Combo): [number, number] => {
    const V = [[cov(revision, revision), cov(revision, lagged)], [cov(lagged, revision), cov(lagged, lagged)]];
    return solve(V, [cov(revision, target), cov(lagged, target)]) as [number, number];
  };
  const Ah = average(horizon);
  const loading = -(1 - rho * phiEpsilon) / (1 - rho * phiD);
  let discounted = 0;
  for (let j = 0; j < horizon; j++) discounted += (rho * phiEpsilon) ** j;
  return {
    errorSlopes: project([[(Ah - AL) * phiD, Ah - AL, -AL], zero]),
    returnSlopes: project([[0, 0, loading * discounted], zero]),
    distortionLoading: loading,
    newsLoadings: [(1 + rho * theta * phiD) / (1 - rho * phiD), (rho * (1 + theta)) / (1 - rho * phiD)],
  };
}

// ---------------------------------------------------------------------------------------------------------------
// Excess volatility (Table 1).

/** Standard deviations of one-year log price changes, decimals a year. */
export interface ExcessVolatility {
  /** Under the distorted beliefs, the model's market price. */
  distorted: number;
  /** Under rational beliefs. */
  rational: number;
  /** Under beliefs that growth is always μ_d: p_t = d_t + meanPd, so this is the volatility of Δd. */
  constantGrowth: number;
  /** distorted/rational. */
  ratio: number;
}

/**
 * Standard deviation of the one-year change of each log price on a simulated path, as Table 1 sets the market price
 * beside the expectations index and the rational benchmark (pdf p. 10). The model's rational price is ex ante rational,
 * not Shiller's ex-post rational price; `shillerRationalPrice` computes that one on data.
 */
export function excessVolatility(path: OverreactionPath): ExcessVolatility {
  const distorted = sd(changes(path.logPrice));
  const rational = sd(changes(path.logPriceRational));
  return { distorted, rational, constantGrowth: sd(changes(path.logDividend)), ratio: distorted / rational };
}

export interface ShillerOptions {
  /** Constant discount rate r, a decimal a year; footnote 8 uses 8.48%. */
  discountRate?: number;
  /** Growth g of the terminal Gordon price; footnote 8 uses 5.81%. */
  terminalGrowth?: number;
  /** First and last years kept; by default the first complete year in the file and 2020, the paper's T. */
  start?: number;
  end?: number;
  /** Mean log price–dividend ratio for ρ and κ; by default the sample mean. */
  meanPd?: number;
}

export interface ShillerRationalPrice {
  years: number[];
  /** log P_t, the December price of year t, and log D_t, dividends paid during t. */
  logPrice: number[];
  logDividend: number[];
  /** p*_t, Shiller's ex-post rational log price. */
  logRational: number[];
  /** Standard deviations of one-year changes of log P_t and of p*_t, decimals a year. */
  sdPrice: number;
  sdRational: number;
  meanPd: number;
  rho: number;
  kappa: number;
}

/**
 * Shiller's ex-post rational price (footnote 8, pdf p. 9) on annual `shiller-monthly` data. The terminal price is the
 * Gordon price p*_T = log(D_T/(r − g)), and earlier years run backwards through eq. (1) with every return equal to r:
 * p*_t − d_t = κ − r + Δd_{t+1} + ρ(p*_{t+1} − d_{t+1}), the backward form of the footnote's sum. ρ and κ come from
 * `linearisationConstants(meanPd)`. A year is kept if its twelve months are in the file: P_t is the December price and
 * D_t = Σ_m D_m/12, the dividends paid during the year (the file's D_m is an annual rate, as `annualRealReturns` reads
 * it). Throws if the kept years have a gap.
 *
 * Shortcuts and their limits: the terminal price is a guess that pins the whole path near T, so p*_t is smoothest far
 * from T; the discount rate is constant and nominal, as the paper's; annual steps; S&P dividends, not the earnings
 * the paper's index forecasts. The committed file starts in 1881, so the default sample is 1881–2020, not 1871–2020.
 */
export function shillerRationalPrice(shiller: Series<'shiller-monthly'>, options: ShillerOptions = {}): ShillerRationalPrice {
  const name = 'shillerRationalPrice';
  const { discountRate = 0.0848, terminalGrowth = 0.0581, end = 2020 } = options;
  requireFinite([discountRate, terminalGrowth], name);
  if (!(discountRate > terminalGrowth)) throw new RangeError(`${name}: the discount rate must exceed the terminal growth`);
  const price = getColumn(shiller, 'price');
  const dividend = getColumn(shiller, 'dividend');
  const byYear = new Map<number, { price: (number | null)[]; dividend: (number | null)[] }>();
  shiller.rows.forEach(([date], t) => {
    const year = Number(date.slice(0, 4));
    const entry = byYear.get(year) ?? { price: [], dividend: [] };
    entry.price[Number(date.slice(5, 7)) - 1] = price[t];
    entry.dividend[Number(date.slice(5, 7)) - 1] = dividend[t];
    byYear.set(year, entry);
  });
  const start = options.start ?? Math.min(...byYear.keys());
  const years: number[] = [];
  const logPrice: number[] = [];
  const logDividend: number[] = [];
  for (const [year, entry] of [...byYear].sort(([a], [b]) => a - b)) {
    if (year < start || year > end) continue;
    const complete = (values: (number | null)[]) => values.length === 12 && Array.from(values).every((v) => v != null && v > 0);
    if (!complete(entry.price) || !complete(entry.dividend)) continue;
    if (years.length > 0 && year !== years[years.length - 1] + 1) throw new RangeError(`${name}: year ${year - 1} is incomplete`);
    years.push(year);
    logPrice.push(Math.log(entry.price[11] as number));
    logDividend.push(Math.log((entry.dividend as number[]).reduce((sum, v) => sum + v, 0) / 12));
  }
  if (years.length < 3) throw new RangeError(`${name}: fewer than three complete years`);
  const meanPd = options.meanPd ?? arithmeticMean(logPrice.map((p, t) => p - logDividend[t]));
  const { rho, kappa } = linearisationConstants(meanPd);
  const T = years.length - 1;
  const pd = new Array<number>(T + 1);
  pd[T] = -Math.log(discountRate - terminalGrowth);
  for (let t = T - 1; t >= 0; t--) pd[t] = kappa - discountRate + logDividend[t + 1] - logDividend[t] + rho * pd[t + 1];
  const logRational = pd.map((value, t) => logDividend[t] + value);
  return {
    years, logPrice, logDividend, logRational,
    sdPrice: sd(changes(logPrice)),
    sdRational: sd(changes(logRational)),
    meanPd, rho, kappa,
  };
}
