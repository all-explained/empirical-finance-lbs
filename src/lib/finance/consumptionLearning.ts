/**
 * Learning the mean and persistence of consumption growth (Chapter 52): a real-time Bayesian learner of an AR(1)
 * in quarterly growth, a two-state regime benchmark with known parameters, the regression of stock returns on belief
 * revisions, and Epstein–Zin prices under the beliefs of each quarter. One period is one quarter throughout: Δc_t is
 * the decimal log growth of real consumption per person over a quarter, and every rate is a decimal log rate per
 * quarter; annual figures are 4 times the quarterly ones. Symbols follow docs/STYLE_GUIDE.md §3 (Parts IX, X and XIV),
 * with the papers' symbols in brackets.
 *
 * Readings, cited by the pdf pages of the working papers:
 * - Johannes, Lochstoer & Mou (2016, Journal of Finance), "JLM" below, working paper of 9 February 2011 (printed
 *   page = pdf page − 1): the regime-switching model, eq. (1), pdf p. 8; the two-state model, pdf p. 9; quarterly
 *   consumption 1947:Q1–2009:Q1, pdf p. 10; conjugate priors and the three priors, pdf pp. 11–12 and 57, Table 5,
 *   pdf p. 58; what the agent learns, pdf pp. 4–5; revision regressions, pdf pp. 26–28 and Table 1, pdf p. 30;
 *   Epstein–Zin preferences and the SDF, eqs. (6)–(7), pdf p. 34; the levered claim, eq. (8), pdf p. 39; anticipated
 *   utility, pdf pp. 6 and 39–40; Table 3, pdf p. 42.
 * - Adam & Nagel (2023, Handbook of Economic Expectations), NBER working paper 29977 (printed page = pdf page − 2):
 *   learning about payouts and why investors who price their uncertainty about long-run growth demand a large
 *   premium, pdf pp. 29–30.
 *
 * Data. JLM learn from 1947:Q1 and train their historical prior on Shiller's annual data for 1889–1946 (pdf p. 11).
 * Here the quarterly sample is `quarterlySample` (`fred-cay-quarterly`, growth from 1952-Q2) and the training sample
 * is `annualConsumption` (`fred-consumption-annual`) for 1930–1946, the years the public NIPA series cover. The
 * quarterly `fred-consumption-quarterly` extract starts in 2007 (issue #112), so it is not used.
 */
import type { Consumption, ConsumptionSample } from './consumptionPuzzle';
import { epsteinZinTheta } from './longRunRisk';
import { exactLogReturn, linearisationConstants } from './presentValue';
import { sequentialConjugateRegression, trainingPrior, type NormalInverseGamma } from '../stats/bayes';
import { ols } from '../stats/ols';
import { studentTQuantile } from '../math/distributions';
import { inverse } from '../math/linalg';
import { pdf } from '../math/normal';
import { minimize } from '../math/optimize';
import { normalRng } from '../math/rng';
import { bisection } from '../math/rootFind';

function requireFinite(values: readonly number[], name: string): void {
  if (!values.every(Number.isFinite)) throw new RangeError(`${name}: expected finite numbers`);
}

const mean = (values: readonly number[]): number => values.reduce((sum, value) => sum + value, 0) / values.length;

// ---------------------------------------------------------------------------------------------------------------
// The AR(1) learner.

/** Quarterly AR(1) growth Δc_{t+1} = a + φ_c Δc_t + σ_ε ε_{t+1}, ε_{t+1} ~ N(0, 1); mean growth μ_c = a/(1 − φ_c). */
export interface Ar1Parameters {
  /** a, the intercept per quarter. */
  a: number;
  /** φ_c, the quarterly persistence of growth. */
  phi: number;
  /** σ_ε, the standard deviation of the quarterly shock. */
  sigma: number;
}

/**
 * A belief about the AR(1): a normal–inverse-gamma prior on b = (a, φ_c)' and σ_ε² (bayes.ts), or a point mass at
 * known parameters, JLM's fixed-parameter benchmark (pdf p. 12). One period is one quarter.
 */
export type Ar1Prior =
  | { kind: 'conjugate'; belief: NormalInverseGamma }
  | { kind: 'fixed'; params: Ar1Parameters };

/** A posterior mean and the central 90% interval around it. */
export interface PosteriorSummary {
  mean: number;
  lower: number;
  upper: number;
}

/** The belief after the growth of quarter t, entry t of ar1Learner. */
export interface Ar1Step {
  /** Δc_t, the growth just seen. */
  dc: number;
  /** Posterior means of a and φ_c, and σ_ε = √E[σ_ε²]: the parameters anticipated utility prices with. */
  a: number;
  phi: number;
  sigma: number;
  /** μ_c = a/(1 − φ_c): plug-in mean and delta-method 90% interval (see ar1Learner). */
  mean: PosteriorSummary;
  /** φ_c: posterior mean and the exact 90% interval of its Student t marginal. */
  persistence: PosteriorSummary;
  /** E_t[Δc_{t+1}] and E_t[Δc_{t+2}], with the parameters integrated out. */
  expectedNext: number;
  expectedNextButOne: number;
  /** E_t[Δc_{t+1}] − E_{t−1}[Δc_{t+1}]: JLM's E_{t+1}[Δc_{t+2}] − E_t[Δc_{t+2}] one quarter on. NaN at t = 0. */
  revision: number;
}

/** Rows [1, Δc_t] and targets Δc_{t+1} of the AR(1) regression. */
function ar1Design(dc: readonly number[]): { X: number[][]; y: number[] } {
  return { X: dc.slice(0, -1).map((value) => [1, value]), y: dc.slice(1) };
}

function fixedStep(params: Ar1Parameters, dc: number): Omit<Ar1Step, 'revision'> {
  const { a, phi, sigma } = params;
  const mu = a / (1 - phi);
  const next = a + phi * dc;
  return {
    dc, a, phi, sigma,
    mean: { mean: mu, lower: mu, upper: mu },
    persistence: { mean: phi, lower: phi, upper: phi },
    expectedNext: next,
    expectedNextButOne: a + phi * next,
  };
}

function conjugateStep(belief: NormalInverseGamma, dc: number): Omit<Ar1Step, 'revision'> {
  if (!(belief.shape > 1 && belief.scale > 0)) throw new RangeError('ar1Learner: the belief needs shape > 1 and a positive scale');
  const [a, phi] = belief.mean;
  const V = inverse(belief.precision);
  // E[σ_ε²] = scale/(shape − 1); given σ_ε², b ~ N(b_t, σ_ε² V_t), so Cov(b) = E[σ_ε²] V_t.
  const variance = belief.scale / (belief.shape - 1);
  const [covAPhi, varPhi] = [variance * V[0][1], variance * V[1][1]];
  // The marginal of b is t_ν(b_t, s_t² V_t) with ν = 2·shape and s_t² = scale/shape.
  const s2 = belief.scale / belief.shape;
  const q = studentTQuantile(0.95, 2 * belief.shape);
  const halfPhi = q * Math.sqrt(s2 * V[1][1]);
  // Delta method for μ_c = a/(1 − φ_c), gradient g = (1/(1 − φ), a/(1 − φ)²).
  const mu = a / (1 - phi);
  const g = [1 / (1 - phi), a / (1 - phi) ** 2];
  const halfMu = q * Math.sqrt(s2 * (g[0] * g[0] * V[0][0] + 2 * g[0] * g[1] * V[0][1] + g[1] * g[1] * V[1][1]));
  return {
    dc, a, phi, sigma: Math.sqrt(variance),
    mean: { mean: mu, lower: mu - halfMu, upper: mu + halfMu },
    persistence: { mean: phi, lower: phi - halfPhi, upper: phi + halfPhi },
    expectedNext: a + phi * dc,
    // E[a + φa + φ²Δc_t] = E[a] + E[a]E[φ] + Cov(a, φ) + (E[φ]² + Var(φ)) Δc_t.
    expectedNextButOne: a + a * phi + covAPhi + (phi * phi + varPhi) * dc,
  };
}

/**
 * Real-time learning of quarterly AR(1) growth Δc_{t+1} = a + φ_c Δc_t + σ_ε ε_{t+1} from the growth series `dc`, one
 * quarter per entry. Entry t is the belief after Δc_0, …, Δc_t, from `sequentialConjugateRegression` on the rows
 * [1, Δc_{s−1}] and targets Δc_s, s ≤ t; entry 0 is the prior, since no pair has arrived. Δc_0 is conditioned on, not
 * modelled, as in any conditional likelihood of an AR(1).
 *
 * Forecasts integrate the parameters out: E_t[Δc_{t+1}] = E[a] + E[φ_c] Δc_t and
 * E_t[Δc_{t+2}] = E[a + φ_c a + φ_c² Δc_t] = E[a] + E[a]E[φ_c] + Cov(a, φ_c) + (E[φ_c]² + Var(φ_c)) Δc_t, with the
 * posterior covariance E[σ_ε²] V_t of b = (a, φ_c)'. The revision is the change in the forecast of one quarter's
 * growth when one more quarter arrives, JLM's regressor (pdf p. 26 and Table 1, pdf p. 30).
 *
 * Posterior summaries. φ_c has the exact Student t marginal t_ν(b_t, s_t² V_t). The mean growth μ_c = a/(1 − φ_c) is a
 * ratio: a t posterior puts density at φ_c = 1, so μ_c has no finite posterior mean. Its `mean` is the plug-in
 * E[a]/(1 − E[φ_c]) and its 90% interval the delta method, the same t quantile times the standard deviation of
 * g'b with g = ∇μ_c at the posterior means. This approximation is ours; a test checks it against posterior draws.
 *
 * With the fixed prior the parameters are known: the forecasts are the AR(1) ones, a + φ_c Δc_t and a + φ_c(a + φ_c Δc_t),
 * and every interval has zero width.
 */
export function ar1Learner(prior: Ar1Prior, dc: readonly number[]): Ar1Step[] {
  requireFinite(dc, 'ar1Learner');
  if (dc.length === 0) throw new RangeError('ar1Learner: dc must not be empty');
  let steps: Omit<Ar1Step, 'revision'>[];
  if (prior.kind === 'fixed') {
    requireFinite(Object.values(prior.params), 'ar1Learner');
    steps = dc.map((value) => fixedStep(prior.params, value));
  } else {
    const { X, y } = ar1Design(dc);
    const posteriors = X.length > 0 ? sequentialConjugateRegression(prior.belief, X, y) : [];
    steps = [prior.belief, ...posteriors].map((belief, t) => conjugateStep(belief, dc[t]));
  }
  return steps.map((step, t) => ({
    ...step, revision: t === 0 ? NaN : step.expectedNext - steps[t - 1].expectedNextButOne,
  }));
}

/**
 * JLM's historical prior (pdf p. 11 and fn. 17; appendix, pdf p. 57) for the quarterly AR(1), trained on annual
 * growth of 1930–1946 from `annualConsumption`. One period of the result is one quarter.
 *
 * Training: `trainingPrior` on the annual AR(1) Δc_{y+1} = a_A + φ_A Δc_y + σ_A ε, sixteen pairs from 1930 to 1946,
 * gives b_A ~ N(b̂_A, σ_A² V_A) and σ_A² ~ IG((16 − 2)/2, SSR/2). JLM train on Shiller's 1889–1946; the public NIPA
 * series start in 1929, so the first growth is 1930.
 *
 * Conversion to quarters (ours; the map must be linear to keep the prior conjugate):
 * - The mean growth is divided by 4, μ_q = μ_A/4, and the persistence is kept, φ_q = φ_A, so a_q = a_A/4. A quarterly
 *   AR(1) sampled once a year has persistence φ_q⁴, but time aggregation has no conjugate map, so the annual
 *   persistence stands in and the quarterly data revise it.
 * - A random walk spreads its annual variance evenly over four quarters, so σ_q² = σ_A²/4; JLM then cut the prior
 *   variance to a quarter for the measurement error of prewar data (Romer 1989), so σ_q² = σ_A²/16: the shape is kept
 *   and the scale divided by 16. JLM equivalently divide annual standard deviations by 4 (pdf p. 57).
 * - The coefficients keep their annual uncertainty: with D = diag(1/4, 1), b_q = D b_A has covariance σ_A² D V_A D,
 *   which is σ_q² (16 D V_A D), so the quarterly precision is D⁻¹ V_A⁻¹ D⁻¹/16.
 */
export function historicalPrior(consumption: Consumption): Ar1Prior {
  const years = consumption.dates.map((date) => Number(date.slice(0, 4)));
  const dc = consumption.dc.filter((_, t) => years[t] >= 1930 && years[t] <= 1946);
  if (dc.length !== 17) throw new RangeError('historicalPrior: needs annual growth for each year of 1930–1946');
  const { X, y } = ar1Design(dc);
  const annual = trainingPrior(X, y);
  const scale = [4, 1];
  return {
    kind: 'conjugate',
    belief: {
      mean: [annual.mean[0] / 4, annual.mean[1]],
      precision: annual.precision.map((row, i) => row.map((value, j) => value * scale[i] * scale[j] / 16)),
      shape: annual.shape,
      scale: annual.scale / 16,
    },
  };
}

/** Quarters of full-sample information that lookAheadPrior carries: five years, wide next to the 230-odd quarters of data. */
const LOOK_AHEAD_QUARTERS = 20;

function fullSampleFit(dc: readonly number[]): { b: number[]; precision: number[][]; variance: number } {
  const { X, y } = ar1Design(dc);
  const prior = trainingPrior(X, y);
  return { b: prior.mean, precision: prior.precision, variance: prior.scale / prior.shape };
}

/**
 * JLM's look-ahead prior (pdf pp. 11–12) for the quarterly AR(1): centred on the full-sample OLS estimates of `dc`
 * and as wide as 20 quarters of data, so b ~ N(b̂, σ_ε² (X'X)⁻¹ · (T − 1)/20) and σ_ε² ~ IG(20/2, 20 s²/2), with
 * T − 1 the number of pairs and s² = SSR/(T − 3) the OLS residual variance. It uses the sample it learns from, which
 * JLM call an empirical Bayes approach (pdf p. 4). One period is one quarter.
 */
export function lookAheadPrior(dc: readonly number[]): Ar1Prior {
  const { b, precision, variance } = fullSampleFit(dc);
  const share = LOOK_AHEAD_QUARTERS / (dc.length - 1);
  return {
    kind: 'conjugate',
    belief: {
      mean: b,
      precision: precision.map((row) => row.map((value) => value * share)),
      shape: LOOK_AHEAD_QUARTERS / 2,
      scale: LOOK_AHEAD_QUARTERS * variance / 2,
    },
  };
}

/**
 * JLM's fixed-parameter prior (pdf p. 12): a point mass at the full-sample OLS estimates of the quarterly AR(1) on
 * `dc`, with σ_ε² = SSR/(T − 3). The agent then learns nothing about the parameters; with an AR(1) the state is
 * Δc_t itself, so there is no state to learn either.
 */
export function fixedParameters(dc: readonly number[]): Ar1Prior {
  const { b, variance } = fullSampleFit(dc);
  return { kind: 'fixed', params: { a: b[0], phi: b[1], sigma: Math.sqrt(variance) } };
}

// ---------------------------------------------------------------------------------------------------------------
// The two-state regime benchmark.

/**
 * JLM's eq. (1) with two states (pdf pp. 8–9): Δc_t = μ_{c,s_t} + σ_{c,s_t} ε_t with s_t ∈ {1, 2} a Markov chain,
 * P(s_t = j | s_{t−1} = i) = π_ij, one period a quarter. JLM write μ_{s_t}, σ_{s_t}. State 1 is the expansion,
 * μ_{c,1} > μ_{c,2} (pdf p. 57).
 */
export interface RegimeParameters {
  /** μ_{c,1}, μ_{c,2}: mean quarterly growth in each state. */
  mu: [number, number];
  /** σ_{c,1}, σ_{c,2}: standard deviation of quarterly growth in each state. */
  sigma: [number, number];
  /** π_11 and π_22, the chances of staying in state 1 and in state 2. */
  stay: [number, number];
}

/** The filter after the growth of quarter t. */
export interface RegimeStep {
  dc: number;
  /** P(s_t = 1 | Δc_1, …, Δc_t) and P(s_t = 2 | …). */
  probability: [number, number];
  expectedNext: number;
  expectedNextButOne: number;
  /** E_t[Δc_{t+1}] − E_{t−1}[Δc_{t+1}], NaN at t = 0. */
  revision: number;
}

function checkRegime(params: RegimeParameters, name: string): void {
  requireFinite([...params.mu, ...params.sigma, ...params.stay], name);
  if (!(params.sigma[0] > 0 && params.sigma[1] > 0)) throw new RangeError(`${name}: volatilities must be positive`);
  if (!params.stay.every((p) => p > 0 && p < 1)) throw new RangeError(`${name}: staying probabilities must lie in (0, 1)`);
}

/** P(s_{t+1} = 1) from P(s_t = 1) = p: p π_11 + (1 − p)(1 − π_22). */
function propagate(p: number, stay: readonly number[]): number {
  return p * stay[0] + (1 - p) * (1 - stay[1]);
}

/**
 * The Hamilton recursion behind regimeFilter and regimeMle: the log likelihood, with `onStep(t, p)` called with the
 * filtered P(s_t = 1 | Δc_1, …, Δc_t) of each quarter. Scalars only, as regimeMle calls it thousands of times.
 */
function hamilton(params: RegimeParameters, dc: readonly number[], onStep?: (t: number, p: number) => void): number {
  const { mu, sigma, stay } = params;
  let predicted = (1 - stay[1]) / (2 - stay[0] - stay[1]);
  let logLikelihood = 0;
  for (let t = 0; t < dc.length; t++) {
    const one = predicted * pdf((dc[t] - mu[0]) / sigma[0]) / sigma[0];
    const two = (1 - predicted) * pdf((dc[t] - mu[1]) / sigma[1]) / sigma[1];
    logLikelihood += Math.log(one + two);
    const filtered = one / (one + two);
    onStep?.(t, filtered);
    predicted = propagate(filtered, stay);
  }
  return logLikelihood;
}

/**
 * The Hamilton filter for the two-state model with known parameters, JLM's fixed-parameter benchmark that learns
 * only the state (pdf p. 12; their regressions use it as a control, pdf p. 28, fn. 21). One period is one quarter.
 * The chain starts from its stationary distribution, P(s_1 = 1) = (1 − π_22)/(2 − π_11 − π_22). Each quarter predicts
 * ξ_{t|t−1} = Π' ξ_{t−1|t−1}, weighs it by the normal densities of Δc_t, and normalises:
 * ξ_{t|t} ∝ ξ_{t|t−1} ⊙ f(Δc_t | s_t); the normaliser is the likelihood f(Δc_t | Δc_1, …, Δc_{t−1}).
 * E_t[Δc_{t+k}] = Σ_j P(s_{t+k} = j | Δc_1, …, Δc_t) μ_{c,j}.
 */
export function regimeFilter(params: RegimeParameters, dc: readonly number[]): { steps: RegimeStep[]; logLikelihood: number } {
  checkRegime(params, 'regimeFilter');
  requireFinite(dc, 'regimeFilter');
  const { mu, stay } = params;
  const expected = (p: number) => p * mu[0] + (1 - p) * mu[1];
  const steps: RegimeStep[] = [];
  const logLikelihood = hamilton(params, dc, (t, p) => {
    const next = propagate(p, stay);
    const step = {
      dc: dc[t], probability: [p, 1 - p] as [number, number],
      expectedNext: expected(next),
      expectedNextButOne: expected(propagate(next, stay)),
    };
    steps.push({ ...step, revision: t === 0 ? NaN : step.expectedNext - steps[t - 1].expectedNextButOne });
  });
  return { steps, logLikelihood };
}

const logistic = (x: number): number => 1 / (1 + Math.exp(-x));
const logit = (p: number): number => Math.log(p / (1 - p));

/**
 * Full-sample maximum likelihood of the two-state model on quarterly growth `dc`, the parameters of the
 * fixed-parameter benchmark. The likelihood is regimeFilter's. The search is Nelder–Mead (`minimize`,
 * src/lib/math/optimize.ts) over the unconstrained (μ_{c,1}, log(μ_{c,1} − μ_{c,2}), log σ_{c,1}, log σ_{c,2},
 * logit π_11, logit π_22), restarted from its own optimum until the log likelihood improves by less than 1e-9. Writing
 * μ_{c,2} = μ_{c,1} − e^d orders the states, state 1 the expansion: the restriction that removes label switching
 * (JLM, pdf p. 11, fn. 16, which orders means or volatilities; JLM's state 1 is the expansion, pdf p. 57). The start
 * puts the states half a standard deviation of growth above and below its mean, each with the sample volatility,
 * π_11 = 0.9 and π_22 = 0.7. A sample whose states differ in volatility only drives μ_{c,1} − μ_{c,2} to zero.
 */
export function regimeMle(dc: readonly number[]): { params: RegimeParameters; logLikelihood: number; converged: boolean } {
  requireFinite(dc, 'regimeMle');
  if (dc.length < 10) throw new RangeError('regimeMle: needs at least 10 quarters');
  const m = mean(dc);
  const sd = Math.sqrt(dc.reduce((sum, value) => sum + (value - m) ** 2, 0) / (dc.length - 1));
  const unpack = (x: readonly number[]): RegimeParameters => ({
    mu: [x[0], x[0] - Math.exp(x[1])],
    sigma: [Math.exp(x[2]), Math.exp(x[3])],
    stay: [logistic(x[4]), logistic(x[5])],
  });
  const objective = (x: number[]) => {
    const params = unpack(x);
    // logistic rounds to exactly 0 or 1 far out; the chain then has no stationary start.
    if (!params.stay.every((p) => p > 0 && p < 1)) return Infinity;
    return -hamilton(params, dc);
  };
  let x = [m + sd / 2, Math.log(sd), Math.log(sd), Math.log(sd), logit(0.9), logit(0.7)];
  let best = Infinity;
  let converged = false;
  for (let round = 0; round < 20; round++) {
    const fit = minimize(objective, x, { tol: 1e-12, maxIter: 5000, step: 0.1 });
    x = fit.x;
    const improved = best - fit.value;
    best = Math.min(best, fit.value);
    if (fit.converged && improved < 1e-9) {
      converged = true;
      break;
    }
  }
  return { params: unpack(x), logLikelihood: -best, converged };
}

// ---------------------------------------------------------------------------------------------------------------
// Samples and the revision regression.

/** JLM's window ends with the growth of 2009:Q1 (pdf p. 10); the full window is every committed quarter. */
export type LearningWindow = 'jlm' | 'full';

/**
 * `quarterlySample` cut to a window: 'jlm' keeps the quarters up to 2009-Q1, the end of JLM's sample (pdf p. 10);
 * 'full' keeps them all. Both start with the growth of 1952-Q2, where JLM's start in 1947:Q2. One period is one
 * quarter.
 */
export function learningSample(sample: ConsumptionSample, window: LearningWindow): ConsumptionSample {
  if (window === 'full') return sample;
  const keep = sample.dates.filter((date) => date <= '2009-01-01').length;
  return {
    dates: sample.dates.slice(0, keep), dc: sample.dc.slice(0, keep), r: sample.r.slice(0, keep),
    rf: sample.rf.slice(0, keep), re: sample.re.slice(0, keep),
  };
}

/** Which growth goes with the return of quarter q: JLM's beginning-of-period timing or the end-of-period one. */
export type ConsumptionTiming = 'beginning' | 'end';

export interface RevisionRegressionOptions {
  /** Include Δc_{t+1} and Δc_t, JLM's specification 2 (Table 1). Defaults to true. */
  controls?: boolean;
  /** Revisions of a fixed-parameter benchmark, aligned with the sample: JLM's specification 3. */
  benchmark?: readonly { revision: number }[];
  /** Regression rows dropped at the start; JLM drop 40 quarters (Table 1, pdf p. 30). */
  burnIn?: number;
  /** Newey–West lags; JLM use 3 (Table 1). */
  lags?: number;
  /** Defaults to 'beginning', as JLM (pdf p. 26, fn. 20). */
  timing?: ConsumptionTiming;
}

export interface RevisionRegression {
  /** Slope on the revision E_{t+1}[Δc_{t+2}] − E_t[Δc_{t+2}], its Newey–West standard error and t-statistic. */
  slope: number;
  standardError: number;
  tStat: number;
  /** Intercept, then the revision, Δc_{t+1}, Δc_t and the benchmark's revision, as present. */
  coefficients: number[];
  standardErrors: number[];
  adjR2: number;
  nobs: number;
  /** Dates of the first and last returns in the regression. */
  first: string;
  last: string;
}

/**
 * JLM's regression of the quarter's excess return on the revision in expected growth (pdf pp. 26–28, Table 1,
 * pdf p. 30): r^e_{t+1} = c + b_rev (E_{t+1}[Δc_{t+2}] − E_t[Δc_{t+2}]) + controls + error, with Newey–West standard
 * errors (3 lags) after a 40-quarter burn-in. The controls are realised growth Δc_{t+1} and Δc_t, and optionally the
 * revision of a fixed-parameter benchmark. `learner` and `benchmark` are aligned with `sample` (entry t learned
 * Δc_t). The dependent variable is the log excess return `sample.re`, quarterly, as are the revisions.
 *
 * Timing. JLM date consumption of a quarter at its start (pdf p. 26, fn. 20), so the return of quarter q goes with the
 * revision after the growth of quarter q + 1, with Δc_{q+1} and Δc_q as controls. 'end' pairs it with the revision
 * after the growth of quarter q, as `quarterlySample` pairs returns and growth. The window comes from learningSample.
 */
export function revisionRegression(
  learner: readonly { revision: number }[], sample: ConsumptionSample, options: RevisionRegressionOptions = {},
): RevisionRegression {
  const { controls = true, benchmark, burnIn = 40, lags = 3, timing = 'beginning' } = options;
  const T = sample.dates.length;
  if (learner.length !== T || (benchmark && benchmark.length !== T)) {
    throw new RangeError('revisionRegression: learner and benchmark need one entry per quarter of the sample');
  }
  // Row i is the return of quarter i; j is the quarter whose growth the revision has just learned.
  const shift = timing === 'beginning' ? 1 : 0;
  const rows = Array.from({ length: T - 1 }, (_, k) => k + 1 - shift).slice(burnIn);
  const columns = [
    rows.map((i) => learner[i + shift].revision),
    ...(controls ? [rows.map((i) => sample.dc[i + shift]), rows.map((i) => sample.dc[i + shift - 1])] : []),
    ...(benchmark ? [rows.map((i) => benchmark[i + shift].revision)] : []),
  ];
  const fit = ols(rows.map((i) => sample.re[i]), columns, { errors: 'newey-west', lags });
  return {
    slope: fit.coefficients[1], standardError: fit.standardErrors[1], tStat: fit.tStats[1],
    coefficients: fit.coefficients, standardErrors: fit.standardErrors, adjR2: fit.adjR2, nobs: fit.nobs,
    first: sample.dates[rows[0]], last: sample.dates[rows[rows.length - 1]],
  };
}

// ---------------------------------------------------------------------------------------------------------------
// Epstein–Zin prices under anticipated utility.

/** Epstein–Zin preferences per quarter: δ, γ and ψ of §3. */
export interface EpsteinZinPreferences {
  delta: number;
  gamma: number;
  psi: number;
}

/**
 * JLM's pricing parameters (Table 3, pdf p. 42; pdf p. 39): γ = 10, ψ = 1.5 and the quarterly δ = 0.998³ ≈ 0.994 of
 * Bansal & Yaron (2004), and leverage β_{d,c} = 4.5, which JLM write λ.
 */
export const jlmPricing = { preferences: { delta: 0.998 ** 3, gamma: 10, psi: 1.5 }, leverage: 4.5 };

/** One quarter's log-linear solution at fixed AR(1) beliefs; see anticipatedUtilityPrices. */
interface Ar1Solution {
  mu: number;
  /** pc_t = A_0 + A_1 x_t and pd_t = A_{0,m} + A_{1,m} x_t. */
  A0: number;
  A1: number;
  A0m: number;
  A1m: number;
  /** −E_t m_{t+1} − ½ Var_t m_{t+1} = rf0 + x_t/ψ. */
  rf0: number;
  /** The ex-ante log premium E_t[r_{m,t+1}] − r^f_t, the same in every state. */
  premium: number;
}

/** The fixed point mean = coefficient(ρ, κ) with ρ, κ the Campbell–Shiller constants at that mean (cf. solveLongRunRisk). */
function solveMean(coefficient: (rho: number, kappa: number) => number): { mean: number; rho: number; kappa: number } {
  const gap = (value: number) => {
    const { rho, kappa } = linearisationConstants(value);
    return coefficient(rho, kappa) - value;
  };
  if (!(gap(20) < 0)) throw new RangeError('The claim has no finite price at these beliefs');
  const value = bisection(gap, -20, 20, { tol: 0, maxIter: 200 });
  return { mean: value, ...linearisationConstants(value) };
}

/**
 * Log-linear Epstein–Zin solution when the agent takes Δc_{t+1} = μ_c + x_t + σ_ε ε_{t+1} and
 * x_{t+1} = φ_c x_t + φ_c σ_ε ε_{t+1} as known: the AR(1), with x_t = φ_c(Δc_t − μ_c) = E_t[Δc_{t+1}] − μ_c, Chapter 38's
 * x_t. Unlike Chapter 38's model, one shock moves both growth and expected growth.
 *
 * Consumption claim. With pc_t = A_0 + A_1 x_t and r_{c,t+1} = κ_c + ρ_c pc_{t+1} + Δc_{t+1} − pc_t,
 *   m_{t+1} + r_{c,t+1} = θ_EZ [log δ + (1 − 1/ψ) Δc_{t+1} + κ_c + ρ_c pc_{t+1} − pc_t].
 * E_t[exp(m + r_c)] = 1 for every x_t: the x_t terms cancel when A_1 = (1 − 1/ψ)/(1 − ρ_c φ_c); the loading on
 * σ_ε ε_{t+1} is then (1 − 1/ψ) + ρ_c A_1 φ_c = A_1, and the constant gives
 *   A_0 = [log δ + κ_c + (1 − 1/ψ) μ_c + ½ θ_EZ A_1² σ_ε²]/(1 − ρ_c),
 * with ρ_c, κ_c at the mean A_0 (x_t has mean zero).
 * SDF. r_{c,t+1} = r_{c,0} + x_t/ψ + (A_1 + 1/ψ) σ_ε ε_{t+1}, so m_{t+1} = m_0 − x_t/ψ − λ_ε σ_ε ε_{t+1} with the price
 * of risk λ_ε = 1/ψ + (1 − θ_EZ) A_1 (γ when φ_c = 0) and m_0 = θ_EZ log δ − (θ_EZ/ψ) μ_c + (θ_EZ − 1) r_{c,0}; the
 * riskless rate is r^f_t = −m_0 − ½ λ_ε² σ_ε² + x_t/ψ.
 * Levered claim (ours, see anticipatedUtilityPrices): Δd_{t+1} = μ_c + β_{d,c}(Δc_{t+1} − μ_c) = μ_c + β_{d,c}(x_t + σ_ε ε_{t+1}).
 * pd_t = A_{0,m} + A_{1,m} x_t with E_t[exp(m + r_m)] = 1 gives A_{1,m} = (β_{d,c} − 1/ψ)/(1 − ρ_m φ_c), the return's
 * loading β_{m,ε} = ρ_m A_{1,m} φ_c + β_{d,c} on σ_ε ε_{t+1}, and
 *   A_{0,m} = [m_0 + κ_m + μ_c + ½ (β_{m,ε} − λ_ε)² σ_ε²]/(1 − ρ_m),
 * with ρ_m, κ_m at A_{0,m}. The log premium is E_t[r_{m,t+1}] − r^f_t = β_{m,ε} λ_ε σ_ε² − ½ β_{m,ε}² σ_ε².
 */
function solveAr1(params: Ar1Parameters, preferences: EpsteinZinPreferences, leverage: number): Ar1Solution {
  const { a, phi, sigma } = params;
  const { delta, gamma, psi } = preferences;
  requireFinite([a, phi, sigma, delta, gamma, psi, leverage], 'anticipatedUtilityPrices');
  if (!(Math.abs(phi) < 1)) throw new RangeError('anticipatedUtilityPrices: persistence must lie in (−1, 1)');
  if (!(sigma >= 0 && delta > 0)) throw new RangeError('anticipatedUtilityPrices: σ must be non-negative and δ positive');
  const theta = epsteinZinTheta(gamma, psi);
  const k = 1 - 1 / psi;
  const mu = a / (1 - phi);
  const s2 = sigma * sigma;
  const loading = (rho: number) => k / (1 - rho * phi);
  const c = solveMean((rho, kappa) => (Math.log(delta) + kappa + k * mu + 0.5 * theta * loading(rho) ** 2 * s2) / (1 - rho));
  const A1 = loading(c.rho);
  const price = 1 / psi + (1 - theta) * A1;
  const rc0 = c.kappa + (c.rho - 1) * c.mean + mu;
  const m0 = theta * Math.log(delta) - (theta / psi) * mu + (theta - 1) * rc0;
  const marketLoading = (rho: number) => (leverage - 1 / psi) / (1 - rho * phi);
  const beta = (rho: number) => rho * marketLoading(rho) * phi + leverage;
  const m = solveMean((rho, kappa) => (m0 + kappa + mu + 0.5 * (beta(rho) - price) ** 2 * s2) / (1 - rho));
  const betaM = beta(m.rho);
  return {
    mu, A0: c.mean, A1, A0m: m.mean, A1m: marketLoading(m.rho),
    rf0: -m0 - 0.5 * price * price * s2,
    premium: betaM * price * s2 - 0.5 * betaM * betaM * s2,
  };
}

/** The belief anticipated utility prices with at quarter t: posterior means of the AR(1), and Δc_t. */
export type PricingBelief = Pick<Ar1Step, 'dc' | 'a' | 'phi' | 'sigma'>;

export interface AnticipatedUtilityPrices {
  /** Log wealth–consumption ratio pc_t and log price–dividend ratio pd_t of the levered claim, quarterly ratios. */
  pc: number[];
  pd: number[];
  /** r^f_t for quarter t + 1, known at t. */
  riskFree: number[];
  /** Ex-ante log premium E_t[r_{m,t+1}] − r^f_t under the beliefs of quarter t. */
  exAnte: number[];
  /** Realised r_{m,t+1} − r^f_t, one entry fewer: the return from quarter t to t + 1, revaluation included. */
  excess: number[];
  /** Sample means, annualised (times 4): ex post over `excess`, ex ante and r^f over the same quarters. */
  means: { realised: number; exAnte: number; riskFree: number };
}

/**
 * Anticipated-utility prices (JLM, pdf pp. 6 and 39–40; Kreps 1998): at each quarter t the agent prices with the
 * posterior means of that quarter as if they were known forever, so parameter uncertainty is not priced. Under
 * those beliefs the economy is the quarterly AR(1) Δc_{t+1} = a + φ_c Δc_t + σ_ε ε_{t+1}, and `solveAr1` (above) gives the
 * log-linear Epstein–Zin solution (JLM eqs. (6)–(7), pdf p. 34) for the log wealth–consumption ratio pc_t (JLM's
 * PC_t is e^{pc_t}) and the log price–dividend ratio pd_t of a levered claim, each linear in x_t = E_t[Δc_{t+1}] − μ_c.
 *
 * The levered claim. JLM's eq. (8), pdf p. 39, is Δd_t = λ Δc_t + ε_{d,t} with λ = 4.5, which makes mean dividend
 * growth 4.5 μ_c. With i.i.d. growth its price–dividend ratio is finite only if
 * log δ + (4.5 − 1/ψ) μ_c + ½((4.5 − γ)² − (γ − 1/ψ)(γ − 1)) σ_ε² < 0, but at their δ = 0.994, ψ = 1.5, γ = 10 and
 * μ_c = 0.5%, σ_ε = 0.45% a quarter it is −0.0060 + 0.0192 − 0.0005 > 0. So, as Bansal & Yaron and Chapter 38 do
 * (μ_d = μ_c), the claim here levers deviations
 * from the mean: the agent of quarter t expects Δd_{t+1} = μ̂_{c,t} + β_{d,c}(Δc_{t+1} − μ̂_{c,t}), and the realised
 * dividend growth is that formula at the realised Δc_{t+1}. A belief that μ_c is too low thus shows up as levered
 * dividend surprises. JLM's idiosyncratic dividend noise is left out: it is not priced and moves ex-post and ex-ante
 * log premia alike.
 *
 * Returns. The realised log return from t to t + 1 is exact, r_{m,t+1} = log(1 + e^{pd_{t+1}}) + Δd_{t+1} − pd_t
 * (`exactLogReturn`), with pd_{t+1} under the beliefs of t + 1: a change of beliefs revalues the claim. The realised
 * excess return subtracts r^f_t of quarter t. Means are over all quarters given; pass `beliefs.slice(40)` for JLM's
 * 40-quarter burn-in (Table 3, pdf p. 42), and `jlmPricing` for their γ, δ, ψ and leverage.
 */
export function anticipatedUtilityPrices(
  beliefs: readonly PricingBelief[], preferences: EpsteinZinPreferences, leverage: number,
): AnticipatedUtilityPrices {
  if (beliefs.length < 2) throw new RangeError('anticipatedUtilityPrices: needs at least two quarters');
  // A quarter whose beliefs equal the last quarter's reuses its solution: under the fixed prior every quarter does.
  const solutions: Ar1Solution[] = [];
  beliefs.forEach((belief, t) => {
    const last = beliefs[t - 1];
    const same = last && last.a === belief.a && last.phi === belief.phi && last.sigma === belief.sigma;
    solutions.push(same ? solutions[t - 1] : solveAr1(belief, preferences, leverage));
  });
  const x = beliefs.map((belief, t) => belief.a + belief.phi * belief.dc - solutions[t].mu);
  const pc = solutions.map((s, t) => s.A0 + s.A1 * x[t]);
  const pd = solutions.map((s, t) => s.A0m + s.A1m * x[t]);
  const riskFree = solutions.map((s, t) => s.rf0 + x[t] / preferences.psi);
  const exAnte = solutions.map((s) => s.premium);
  const excess = beliefs.slice(1).map((next, t) => {
    const mu = solutions[t].mu;
    const dividendGrowth = mu + leverage * (next.dc - mu);
    return exactLogReturn(pd[t], pd[t + 1], dividendGrowth) - riskFree[t];
  });
  return {
    pc, pd, riskFree, exAnte, excess,
    means: {
      realised: 4 * mean(excess), exAnte: 4 * mean(exAnte.slice(0, -1)), riskFree: 4 * mean(riskFree.slice(0, -1)),
    },
  };
}

// ---------------------------------------------------------------------------------------------------------------
// Priced learning about a constant mean.

export interface LearningPremiumParams extends EpsteinZinPreferences {
  /** μ̂_{c,t}, the posterior mean of the constant mean growth μ_c, per quarter. */
  mean: number;
  /** σ_c, the known standard deviation of quarterly growth around μ_c. */
  sigma: number;
  /** τ_t², the posterior variance of μ_c. */
  posteriorVariance: number;
}

export interface LearningPremium {
  /** 𝒦_t = τ_t²/(τ_t² + σ_c²): the weight of the next quarter's growth in the next posterior mean. */
  gain: number;
  /** pc_t at the current posterior mean, and ρ_c at it. */
  pc: number;
  rho: number;
  /** λ_ε and β_{c,ε}: the loadings of −m_{t+1} and of r_{c,t+1} on the forecast error Δc_{t+1} − μ̂_{c,t}. */
  priceOfRisk: number;
  loading: number;
  /** E_t[r_{c,t+1} − r^f_t] + ½ Var_t(r_{c,t+1}) = β_{c,ε} λ_ε (σ_c² + τ_t²), per quarter. */
  premium: number;
  /** The i.i.d. premium γσ_c² that a known mean gives, the limit as τ_t² → 0. */
  iidPremium: number;
}

/**
 * A second derivation, ours: an Epstein–Zin agent who learns a constant mean μ_c of i.i.d. quarterly growth
 * Δc_{t+1} = μ_c + σ_c ε_{t+1} and prices that uncertainty (no anticipated utility). One period is one quarter.
 * With the posterior μ_c ~ N(μ̂_{c,t}, τ_t²) and known σ_c (Chapter 50's normal–normal update), the forecast error
 * Δc_{t+1} − μ̂_{c,t} is N(0, σ_c² + τ_t²) under the agent's beliefs, and μ̂_{c,t+1} = μ̂_{c,t} + 𝒦_t(Δc_{t+1} − μ̂_{c,t})
 * with 𝒦_t = τ_t²/(τ_t² + σ_c²). Expected growth μ̂_{c,t} is then a random walk whose shock is the forecast error
 * scaled by 𝒦_t: a long-run risk state with persistence 1 whose shock shrinks as data accumulate. τ_{t+1}² is known
 * at t.
 *
 * Log-linear solution. pc_t = A_{0,t} + A_1 μ̂_{c,t} with A_1 = (1 − 1/ψ)/(1 − ρ_c), since μ̂_{c,t} has no drift. The
 * return's loading on the forecast error is β_{c,ε} = 1 + ρ_c A_1 𝒦_t, the SDF's is
 * λ_ε = γ + (γ − 1/ψ) ρ_c 𝒦_t/(1 − ρ_c), and
 *   E_t[r_{c,t+1} − r^f_t] + ½ Var_t(r_{c,t+1}) = β_{c,ε} λ_ε (σ_c² + τ_t²).
 * For ψ > 1 and γ > 1 both loadings exceed their i.i.d. values 1 and γ, so priced learning raises the premium; as
 * τ_t² → 0, 𝒦_t → 0 and the premium tends to γσ_c², the i.i.d. premium. Only today's gain enters the shocks, so the
 * premium is exact for the log-linear model; ρ_c is the stated approximation: it comes from the pc_t that solves the
 * constant term with today's 𝒦_t and τ_t² held fixed,
 *   pc_t = [log δ + κ_c + (1 − 1/ψ) μ̂_{c,t} + ½ θ_EZ (1 − 1/ψ)² (1 + ρ_c 𝒦_t/(1 − ρ_c))² (σ_c² + τ_t²)]/(1 − ρ_c).
 * Adam & Nagel (2023, pdf p. 30) make the qualitative point: an Epstein–Zin investor who prices uncertainty about
 * long-run growth demands a large premium.
 */
export function pricedLearningPremium(params: LearningPremiumParams): LearningPremium {
  const { delta, gamma, psi, mean: muHat, sigma, posteriorVariance } = params;
  requireFinite([delta, gamma, psi, muHat, sigma, posteriorVariance], 'pricedLearningPremium');
  if (!(sigma > 0 && posteriorVariance >= 0 && delta > 0)) {
    throw new RangeError('pricedLearningPremium: σ must be positive, τ² non-negative and δ positive');
  }
  const theta = epsteinZinTheta(gamma, psi);
  const k = 1 - 1 / psi;
  const s2 = sigma * sigma + posteriorVariance;
  const gain = posteriorVariance / s2;
  const loadingAt = (rho: number) => 1 + k * rho * gain / (1 - rho);
  const c = solveMean((rho, kappa) => (Math.log(delta) + kappa + k * muHat + 0.5 * theta * k * k * loadingAt(rho) ** 2 * s2) / (1 - rho));
  const loading = loadingAt(c.rho);
  const priceOfRisk = gamma + (gamma - 1 / psi) * c.rho * gain / (1 - c.rho);
  return {
    gain, pc: c.mean, rho: c.rho, priceOfRisk, loading,
    premium: loading * priceOfRisk * s2,
    iidPremium: gamma * sigma * sigma,
  };
}

// ---------------------------------------------------------------------------------------------------------------
// A seeded learning economy.

export interface LearningEconomyParams {
  /** The true quarterly AR(1), fixed for the whole path. */
  truth: Ar1Parameters;
  /** The agent's prior. */
  prior: Ar1Prior;
  preferences: EpsteinZinPreferences;
  leverage: number;
}

export interface LearningEconomyPath {
  /** Δc_0, …, Δc_{T−1}, quarterly; Δc_0 is the true mean growth. */
  dc: number[];
  /** The agent's beliefs, from ar1Learner. */
  beliefs: Ar1Step[];
  /** Prices and returns under those beliefs, from anticipatedUtilityPrices. */
  prices: AnticipatedUtilityPrices;
}

/**
 * A seeded quarterly economy for Chapter 52's widget: growth follows the true AR(1) `truth` from Δc_0 = μ_c, one
 * normal draw of normalRng(seed) per quarter after the first, so one seed gives the same shocks for every parameter
 * value; the agent learns from the stated `prior` with ar1Learner and prices with anticipatedUtilityPrices.
 */
export function simulateLearningEconomy(seed: number, params: LearningEconomyParams, quarters: number): LearningEconomyPath {
  if (!Number.isSafeInteger(quarters) || quarters < 2) throw new RangeError('simulateLearningEconomy: quarters must be an integer of at least 2');
  const { a, phi, sigma } = params.truth;
  requireFinite([seed, a, phi, sigma], 'simulateLearningEconomy');
  const z = normalRng(seed);
  const dc = [a / (1 - phi)];
  for (let t = 1; t < quarters; t++) dc.push(a + phi * dc[t - 1] + sigma * z());
  const beliefs = ar1Learner(params.prior, dc);
  return { dc, beliefs, prices: anticipatedUtilityPrices(beliefs, params.preferences, params.leverage) };
}

/**
 * The gap between the realised and the ex-ante premium of a path, annualised (times 4): the part of the realised
 * premium that came from belief revisions the agent did not expect (JLM, Table 3, pdf p. 42, and pdf pp. 39–40).
 */
export function realisedMinusExAnte(path: Pick<LearningEconomyPath, 'prices'>): number {
  return path.prices.means.realised - path.prices.means.exAnte;
}
