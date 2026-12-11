/**
 * Bayesian learning (Part XIV): normal–normal updating of a mean return, the conjugate normal–inverse-gamma
 * regression with its Student t predictive distribution, and the Kalman filter for a hidden mean that drifts.
 * Returns are monthly decimal returns (0.01 is 1% a month) unless a caller says otherwise; means are per month and
 * variances per month squared.
 *
 * Readings, cited by the pdf pages of the working papers:
 * - Johannes, Korteweg & Polson (2014, Journal of Finance), working paper of 10 January 2012 (printed page = pdf
 *   page): the predictive distribution, eqs. (12)–(13), pdf p. 11; priors trained on 1927–1929, pdf p. 13.
 * - Adam & Nagel (2023, Handbook of Economic Expectations), NBER working paper 29977 (printed page = pdf page − 2):
 *   learning the mean of i.i.d. growth, eq. (27), and a random-walk mean, pdf p. 30.
 * - Bordalo, Gennaioli, Ma & Shleifer (2020, American Economic Review), NBER working paper 24932 (printed page =
 *   pdf page − 1): the AR(1) state and its noisy signal, eqs. (3)–(4), pdf p. 20; the Kalman filter, eq. (5),
 *   pdf p. 21; the steady-state variance, eq. (9), pdf p. 22.
 */
import { inverse, matMul, solve, transpose, type Matrix } from '../math/linalg';
import { invCdf } from '../math/normal';
import { normalRng } from '../math/rng';
import { ols } from './ols';

function requireFinite(values: readonly number[], name: string): void {
  if (!values.every(Number.isFinite)) throw new RangeError(`${name}: expected finite numbers`);
}

function requirePositive(value: number, label: string, name: string): void {
  if (!(value > 0 && Number.isFinite(value))) throw new RangeError(`${name}: ${label} must be positive and finite`);
}

const dot = (a: readonly number[], b: readonly number[]): number => a.reduce((sum, value, i) => sum + value * b[i], 0);

// ---------------------------------------------------------------------------------------------------------------
// Normal–normal updating of a mean return.

/** A normal belief about a mean return μ: its mean and variance, per month. */
export interface NormalBelief {
  mean: number;
  variance: number;
}

/** T returns summarised by their sample mean r̄ and count T, with known standard deviation σ, monthly. */
export interface NormalSample {
  mean: number;
  count: number;
  sigma: number;
}

/**
 * Posterior of a mean return μ from the prior μ ~ N(μ₀, τ₀²) and T i.i.d. returns r_t ~ N(μ, σ²) with known σ:
 * μ ~ N(μ̂_T, τ_T²) with precision 1/τ_T² = 1/τ₀² + T/σ² and μ̂_T = τ_T² (μ₀/τ₀² + T r̄/σ²). Precisions add, and the
 * posterior mean weights the prior mean and the sample mean by their precisions. Adam & Nagel (2023, eq. 27, pdf
 * p. 30) put this learner in an asset pricing model; the algebra is the textbook product of two normal densities.
 * Monthly units: `prior.variance` is τ₀², `data.sigma` is σ.
 */
export function normalNormalUpdate(prior: NormalBelief, data: NormalSample): NormalBelief {
  requireFinite([prior.mean, data.mean], 'normalNormalUpdate');
  requirePositive(prior.variance, 'prior variance', 'normalNormalUpdate');
  requirePositive(data.sigma, 'sigma', 'normalNormalUpdate');
  if (!Number.isSafeInteger(data.count) || data.count < 0) throw new RangeError('normalNormalUpdate: count must be a non-negative integer');
  const priorPrecision = 1 / prior.variance;
  const dataPrecision = data.count / (data.sigma * data.sigma);
  const variance = 1 / (priorPrecision + dataPrecision);
  // With no data the sample mean is undefined; its weight is zero.
  const dataTerm = data.count === 0 ? 0 : dataPrecision * data.mean;
  return { mean: variance * (priorPrecision * prior.mean + dataTerm), variance };
}

/** The belief after t returns, with its 95% interval and the weight on the prior mean. */
export interface NormalPathStep extends NormalBelief {
  /** μ̂_t ∓ 1.96 τ_t: the central 95% posterior interval. */
  lower: number;
  upper: number;
  /** Weight of μ₀ in μ̂_t, (1/τ₀²)/(1/τ₀² + t/σ²); the sample mean gets one minus it. */
  priorWeight: number;
}

/**
 * normalNormalUpdate one return at a time: entry t − 1 is the posterior after the first t monthly returns, from the
 * running sample mean. The prior itself is `prior`, before the first return.
 */
export function normalNormalPath(prior: NormalBelief, returns: readonly number[], sigma: number): NormalPathStep[] {
  requireFinite(returns, 'normalNormalPath');
  const z = invCdf(0.975);
  let sum = 0;
  return returns.map((r, i) => {
    sum += r;
    const count = i + 1;
    const posterior = normalNormalUpdate(prior, { mean: sum / count, count, sigma });
    const half = z * Math.sqrt(posterior.variance);
    return { ...posterior, lower: posterior.mean - half, upper: posterior.mean + half, priorWeight: posterior.variance / prior.variance };
  });
}

// ---------------------------------------------------------------------------------------------------------------
// The conjugate normal–inverse-gamma regression y = X b + e, e ~ N(0, σ² I).
//
// Prior: b | σ² ~ N(b₀, σ² V₀) and σ² ~ IG(ν₀/2, ν₀ s₀²/2), with density ∝ (σ²)^{−ν₀/2−1} exp(−ν₀ s₀²/(2σ²)).
// The likelihood is ∝ σ^{−T} exp(−(y − Xb)'(y − Xb)/(2σ²)). Completing the square in b,
//   (y − Xb)'(y − Xb) + (b − b₀)'V₀⁻¹(b − b₀) = (b − b_T)'V_T⁻¹(b − b_T) + (y − X b_T)'(y − X b_T) + (b_T − b₀)'V₀⁻¹(b_T − b₀)
// with V_T⁻¹ = V₀⁻¹ + X'X and b_T = V_T (V₀⁻¹ b₀ + X'y). So the posterior has the same form with
//   ν_T = ν₀ + T and ν_T s_T² = ν₀ s₀² + (y − X b_T)'(y − X b_T) + (b_T − b₀)'V₀⁻¹(b_T − b₀).
// Integrating σ² out of N(b_T, σ² V_T) × IG(ν_T/2, ν_T s_T²/2) leaves the multivariate t_{ν_T}(b_T, s_T² V_T); and a
// new y = x'b + e has the predictive t_{ν_T}(x'b_T, s_T² (1 + x'V_T x)).

/**
 * A normal–inverse-gamma belief about the coefficients b and the noise variance σ² of a regression, monthly units:
 * b | σ² ~ N(mean, σ² precision⁻¹) and σ² ~ IG(shape, scale), so shape = ν/2 and scale = ν s²/2.
 */
export interface NormalInverseGamma {
  /** Coefficient mean b, one entry per column of X. */
  mean: number[];
  /** V⁻¹: the coefficients' covariance given σ² is σ² V. */
  precision: Matrix;
  /** Inverse-gamma shape ν/2 of σ². */
  shape: number;
  /** Inverse-gamma scale ν s²/2 of σ². */
  scale: number;
}

/** A Student t distribution: location, scale (not the standard deviation) and degrees of freedom ν. */
export interface StudentT {
  location: number;
  scale: number;
  degrees: number;
}

/** A multivariate Student t: location vector, scale matrix and degrees of freedom; its covariance is scale ν/(ν − 2). */
export interface MultivariateT {
  location: number[];
  scale: Matrix;
  degrees: number;
}

function checkPrior(prior: NormalInverseGamma, K: number, name: string): void {
  if (prior.mean.length !== K || prior.precision.length !== K || prior.precision.some((row) => row.length !== K)) {
    throw new RangeError(`${name}: the prior must have one coefficient per column of X`);
  }
  requireFinite([...prior.mean, ...prior.precision.flat()], name);
  if (!(prior.shape >= 0 && prior.scale >= 0 && Number.isFinite(prior.shape) && Number.isFinite(prior.scale))) {
    throw new RangeError(`${name}: shape and scale must be non-negative and finite`);
  }
}

function checkDesign(X: readonly (readonly number[])[], y: readonly number[], name: string): number {
  if (X.length !== y.length || X.length === 0) throw new RangeError(`${name}: X needs one row per entry of y`);
  const K = X[0].length;
  if (K === 0 || X.some((row) => row.length !== K)) throw new RangeError(`${name}: rows of X must have equal, positive length`);
  requireFinite([...y, ...X.flat()], name);
  return K;
}

/**
 * Posterior of a linear regression y = X b + e, e ~ N(0, σ² I), from a normal–inverse-gamma prior, in one batch.
 * X is the T × K design matrix with one row per month (put a column of ones in it for an intercept); y is in monthly
 * decimal units. A zero prior precision with shape and scale zero is the flat limit, whose mean is OLS. The update
 * algebra is derived in the comment above `NormalInverseGamma`.
 */
export function conjugateRegression(
  prior: NormalInverseGamma, X: readonly (readonly number[])[], y: readonly number[],
): NormalInverseGamma {
  const K = checkDesign(X, y, 'conjugateRegression');
  checkPrior(prior, K, 'conjugateRegression');
  const Xt = transpose(X);
  const precision = matMul(Xt, X).map((row, i) => row.map((value, j) => value + prior.precision[i][j]));
  const priorTerm = prior.precision.map((row) => dot(row, prior.mean));
  const mean = solve(precision, Xt.map((column, i) => dot(column, y) + priorTerm[i]));
  const sse = y.reduce((sum, value, t) => sum + (value - dot(X[t], mean)) ** 2, 0);
  const gap = mean.map((value, i) => value - prior.mean[i]);
  const shrink = dot(gap, prior.precision.map((row) => dot(row, gap)));
  return { mean, precision, shape: prior.shape + y.length / 2, scale: prior.scale + (sse + shrink) / 2 };
}

/**
 * conjugateRegression one row at a time: entry t − 1 is the posterior after the first t months. Each step is the
 * recursion V_t⁻¹ = V_{t−1}⁻¹ + x_t x_t', b_t = V_t (V_{t−1}⁻¹ b_{t−1} + x_t y_t), ν_t = ν_{t−1} + 1 and
 * ν_t s_t² = ν_{t−1} s_{t−1}² + e_t²/(1 + x_t'V_{t−1}x_t), where e_t = y_t − x_t'b_{t−1} is the one-step forecast error.
 * The prior precision must be positive definite: a flat prior cannot start a recursion before K rows have arrived,
 * so train a proper prior first with `trainingPrior`.
 */
export function sequentialConjugateRegression(
  prior: NormalInverseGamma, X: readonly (readonly number[])[], y: readonly number[],
): NormalInverseGamma[] {
  const K = checkDesign(X, y, 'sequentialConjugateRegression');
  checkPrior(prior, K, 'sequentialConjugateRegression');
  let belief = prior;
  return X.map((x, t) => {
    const error = y[t] - dot(x, belief.mean);
    const leverage = dot(x, solve(belief.precision, x));
    const precision = belief.precision.map((row, i) => row.map((value, j) => value + x[i] * x[j]));
    const mean = solve(precision, belief.precision.map((row, i) => dot(row, belief.mean) + x[i] * y[t]));
    belief = { mean, precision, shape: belief.shape + 0.5, scale: belief.scale + error * error / (2 * (1 + leverage)) };
    return belief;
  });
}

function checkProper(posterior: NormalInverseGamma, name: string): void {
  if (!(posterior.shape > 0 && posterior.scale > 0)) throw new RangeError(`${name}: shape and scale must be positive`);
}

/**
 * Marginal posterior of the coefficients, σ² integrated out: the multivariate t_ν(b, s² V) with ν = 2·shape and
 * s² = scale/shape (derivation above `NormalInverseGamma`). Coefficient j alone is t_ν(b_j, s² V_jj).
 */
export function coefficientMarginal(posterior: NormalInverseGamma): MultivariateT {
  checkProper(posterior, 'coefficientMarginal');
  const s2 = posterior.scale / posterior.shape;
  return { location: [...posterior.mean], scale: inverse(posterior.precision).map((row) => row.map((v) => s2 * v)), degrees: 2 * posterior.shape };
}

/** Marginal posterior of the noise variance σ²: IG(shape, scale), with its mean and variance (NaN where infinite). */
export function varianceMarginal(posterior: NormalInverseGamma): { shape: number; scale: number; mean: number; variance: number } {
  checkProper(posterior, 'varianceMarginal');
  const { shape, scale } = posterior;
  const mean = shape > 1 ? scale / (shape - 1) : NaN;
  const variance = shape > 2 ? mean * mean / (shape - 2) : NaN;
  return { shape, scale, mean, variance };
}

/**
 * One-step predictive distribution of y for a new row x: t_ν(x'b, s² (1 + x'V x)) with ν = 2·shape and s² = scale/shape.
 * It averages the normal N(x'b, σ²) over the posterior of b and σ², as in eq. (12) of Johannes, Korteweg & Polson
 * (2014, pdf p. 11), so it has fatter tails and a larger variance than the plug-in normal at the posterior mean
 * (pdf p. 11): the x'Vx term is the uncertainty about b, and the t tails the uncertainty about σ².
 */
export function predictiveDistribution(posterior: NormalInverseGamma, row: readonly number[]): StudentT {
  checkProper(posterior, 'predictiveDistribution');
  if (row.length !== posterior.mean.length) throw new RangeError('predictiveDistribution: row needs one entry per coefficient');
  requireFinite(row, 'predictiveDistribution');
  const s2 = posterior.scale / posterior.shape;
  const leverage = dot(row, solve(posterior.precision, row));
  return { location: dot(row, posterior.mean), scale: Math.sqrt(s2 * (1 + leverage)), degrees: 2 * posterior.shape };
}

/**
 * A proper prior trained on a sample (X, y), as Johannes, Korteweg & Polson (2014, pdf p. 13) train theirs on
 * 1927–1929: start from the flat prior p(b, σ²) ∝ 1/σ² and update on the training sample, which gives exactly
 * b | σ² ~ N(b̂, σ² (X'X)⁻¹) and σ² ~ IG((T − K)/2, SSR/2), with b̂ and SSR from OLS. `widen` ≥ 1 divides the
 * coefficient precision, so the prior standard deviations of b grow by √widen; the prior on σ² keeps the training
 * sample's (T − K)/2 and SSR/2. Requires T > K.
 */
export function trainingPrior(X: readonly (readonly number[])[], y: readonly number[], widen = 1): NormalInverseGamma {
  const K = checkDesign(X, y, 'trainingPrior');
  if (!(widen >= 1 && Number.isFinite(widen))) throw new RangeError('trainingPrior: widen must be at least 1');
  const fit = ols(y, transpose(X), { intercept: false });
  const ssr = fit.residuals.reduce((sum, e) => sum + e * e, 0);
  const precision = matMul(transpose(X), X).map((row) => row.map((value) => value / widen));
  return { mean: fit.coefficients, precision, shape: (y.length - K) / 2, scale: ssr / 2 };
}

/**
 * Posterior of the coefficients with a known noise variance σ² (`noiseVariance`, monthly): from b ~ N(b₀, P₀⁻¹),
 * the posterior is N(b_T, Σ_T) with precision Σ_T⁻¹ = P₀ + X'X/σ² and mean b_T = Σ_T (P₀ b₀ + X'y/σ²).
 * With b₀ = 0 and P₀ = κI for a scalar κ, b_T = (X'X + κσ² I)⁻¹ X'y: the ridge estimator with penalty κσ². A
 * tighter prior is a larger penalty.
 */
export function normalRegressionPosterior(
  X: readonly (readonly number[])[], y: readonly number[], priorMean: readonly number[], priorPrecision: readonly (readonly number[])[],
  noiseVariance: number,
): { mean: number[]; covariance: Matrix } {
  const K = checkDesign(X, y, 'normalRegressionPosterior');
  if (priorMean.length !== K || priorPrecision.length !== K || priorPrecision.some((row) => row.length !== K)) {
    throw new RangeError('normalRegressionPosterior: the prior must have one coefficient per column of X');
  }
  requireFinite([...priorMean, ...priorPrecision.flat()], 'normalRegressionPosterior');
  requirePositive(noiseVariance, 'noiseVariance', 'normalRegressionPosterior');
  const Xt = transpose(X);
  const precision = matMul(Xt, X).map((row, i) => row.map((value, j) => value / noiseVariance + priorPrecision[i][j]));
  const mean = solve(precision, Xt.map((column, i) => dot(column, y) / noiseVariance + dot(priorPrecision[i], priorMean)));
  return { mean, covariance: inverse(precision) };
}

// ---------------------------------------------------------------------------------------------------------------
// The Kalman filter for a hidden mean.

/**
 * A hidden mean μ_t that follows μ_t = μ̄ + φ (μ_{t−1} − μ̄) + u_t, u_t ~ N(0, σ_u²), seen through returns
 * r_t = μ_t + ε_t, ε_t ~ N(0, σ²), all monthly. φ = 1 is a random walk, and then μ̄ plays no role. This is the model
 * of Bordalo et al. (2020, eqs. 3–4, pdf p. 20) with their state x_t, persistence ρ and noise variance σ_ε².
 */
export interface LocalLevelParams {
  /** φ in [−1, 1]. */
  persistence: number;
  /** μ̄, the long-run mean of a stationary state. Defaults to 0. */
  mean?: number;
  /** σ_u², the variance of the monthly change in the state; 0 freezes it. */
  stateVariance: number;
  /** σ², the variance of a return around the state; positive. */
  observationVariance: number;
  /** Belief about μ_1 before the first return. Defaults to the stationary N(μ̄, σ_u²/(1 − φ²)); required when |φ| = 1. */
  initialMean?: number;
  initialVariance?: number;
}

/** One month of the filter: the prior N(μ̂_{t|t−1}, V_{t|t−1}), the gain 𝒦_t and the posterior N(μ̂_{t|t}, V_{t|t}). */
export interface KalmanStep {
  priorMean: number;
  priorVariance: number;
  gain: number;
  posteriorMean: number;
  posteriorVariance: number;
}

function checkLocalLevel(params: LocalLevelParams, name: string): Required<LocalLevelParams> {
  const { persistence, mean = 0, stateVariance, observationVariance } = params;
  requireFinite([persistence, mean, stateVariance], name);
  if (Math.abs(persistence) > 1) throw new RangeError(`${name}: persistence must lie in [−1, 1]`);
  if (stateVariance < 0) throw new RangeError(`${name}: stateVariance must be non-negative`);
  requirePositive(observationVariance, 'observationVariance', name);
  const stationary = Math.abs(persistence) < 1;
  const initialMean = params.initialMean ?? (stationary ? mean : NaN);
  const initialVariance = params.initialVariance ?? (stationary ? stateVariance / (1 - persistence * persistence) : NaN);
  if (!Number.isFinite(initialMean) || !(initialVariance >= 0 && Number.isFinite(initialVariance))) {
    throw new RangeError(`${name}: a random-walk state needs a finite initialMean and a non-negative initialVariance`);
  }
  return { persistence, mean, stateVariance, observationVariance, initialMean, initialVariance };
}

/**
 * The Kalman filter for the hidden mean of `LocalLevelParams`, one month per observation: Bayes' rule with normal
 * densities, eq. (5) of Bordalo et al. (2020, pdf p. 21). Each month predicts μ̂_{t|t−1} = μ̄ + φ(μ̂_{t−1|t−1} − μ̄)
 * and V_{t|t−1} = φ² V_{t−1|t−1} + σ_u² (the first month takes the initial belief), then updates with the gain
 * 𝒦_t = V_{t|t−1}/(V_{t|t−1} + σ²): μ̂_{t|t} = μ̂_{t|t−1} + 𝒦_t (r_t − μ̂_{t|t−1}) and V_{t|t} = (1 − 𝒦_t) V_{t|t−1}.
 * With σ_u² = 0 and φ = 1 it is normalNormalPath.
 */
export function kalmanLocalLevel(params: LocalLevelParams, observations: readonly number[]): KalmanStep[] {
  const p = checkLocalLevel(params, 'kalmanLocalLevel');
  requireFinite(observations, 'kalmanLocalLevel');
  let priorMean = p.initialMean;
  let priorVariance = p.initialVariance;
  return observations.map((r) => {
    const gain = priorVariance / (priorVariance + p.observationVariance);
    const step = {
      priorMean, priorVariance, gain,
      posteriorMean: priorMean + gain * (r - priorMean),
      posteriorVariance: (1 - gain) * priorVariance,
    };
    priorMean = p.mean + p.persistence * (step.posteriorMean - p.mean);
    priorVariance = p.persistence ** 2 * step.posteriorVariance + p.stateVariance;
    return step;
  });
}

/**
 * Steady-state prior variance V̄ = lim V_{t|t−1}: the fixed point of the Riccati recursion
 * V = φ² Vσ²/(V + σ²) + σ_u², the positive root of V² + [(1 − φ²)σ² − σ_u²] V − σ²σ_u² = 0. This is eq. (9) of
 * Bordalo et al. (2020, pdf p. 22), their Σ. The posterior variance settles at (1 − 𝒦)V̄ = 𝒦σ².
 */
export function steadyStateVariance(params: LocalLevelParams): number {
  const { persistence, stateVariance, observationVariance } = checkLocalLevel({ ...params, initialMean: 0, initialVariance: 0 }, 'steadyStateVariance');
  const b = (1 - persistence * persistence) * observationVariance - stateVariance;
  const root = Math.sqrt(b * b + 4 * observationVariance * stateVariance);
  // (−b + root)/2 loses its digits when b > 0 and σ_u² is small; the conjugate form 2σ²σ_u²/(b + root) keeps them.
  return b > 0 ? 2 * observationVariance * stateVariance / (b + root) : (root - b) / 2;
}

/**
 * Steady-state gain 𝒦 = V̄/(V̄ + σ²). In the random-walk case, with q = σ_u²/σ², it is (√(q² + 4q) − q)/2, the
 * closed form of the local-level model.
 */
export function steadyStateGain(params: LocalLevelParams): number {
  const V = steadyStateVariance(params);
  return V / (V + params.observationVariance);
}

/**
 * Weights 𝒦((1 − 𝒦)φ)^j, j = 0, …, n − 1, that the steady-state filter puts on the returns of this month and the
 * n − 1 before it: μ̂_{t|t} = Σ_j 𝒦((1 − 𝒦)φ)^j r_{t−j} + the rest on μ̄ and older returns. In the random-walk case
 * (φ = 1) they are fixed exponential weights, as Adam & Nagel (2023, pdf p. 30) say, and they sum to
 * 1 − (1 − 𝒦)^n: the remaining (1 − 𝒦)^n falls on the estimate n months back, so the weights sum to one as n grows.
 * With |φ| < 1 they sum to at most 𝒦/(1 − (1 − 𝒦)φ) and the rest falls on μ̄.
 */
export function exponentialWeights(gain: number, n: number, persistence = 1): number[] {
  if (!(gain >= 0 && gain <= 1)) throw new RangeError('exponentialWeights: gain must lie in [0, 1]');
  if (!(Math.abs(persistence) <= 1)) throw new RangeError('exponentialWeights: persistence must lie in [−1, 1]');
  if (!Number.isSafeInteger(n) || n < 0) throw new RangeError('exponentialWeights: n must be a non-negative integer');
  const decay = (1 - gain) * persistence;
  return Array.from({ length: n }, (_, j) => gain * decay ** j);
}

/**
 * A seeded path of n months of the hidden mean μ_t of `LocalLevelParams` and the returns r_t = μ_t + ε_t around it,
 * in monthly decimal units. μ_1 is drawn from the initial belief, the filter's prior. Each month uses two normal
 * draws in a fixed order, so one seed gives the same shocks for every parameter value and a slider morphs one path.
 */
export function simulateDriftingMean(seed: number, params: LocalLevelParams, n: number): { means: number[]; returns: number[] } {
  const p = checkLocalLevel(params, 'simulateDriftingMean');
  requireFinite([seed], 'simulateDriftingMean');
  if (!Number.isSafeInteger(n) || n < 0) throw new RangeError('simulateDriftingMean: n must be a non-negative integer');
  const z = normalRng(seed);
  const [stateSd, noiseSd] = [Math.sqrt(p.stateVariance), Math.sqrt(p.observationVariance)];
  const means: number[] = [];
  const returns: number[] = [];
  let mu = 0;
  for (let t = 0; t < n; t++) {
    const shock = z();
    mu = t === 0 ? p.initialMean + Math.sqrt(p.initialVariance) * shock : p.mean + p.persistence * (mu - p.mean) + stateSd * shock;
    means.push(mu);
    returns.push(mu + noiseSd * z());
  }
  return { means, returns };
}

