/**
 * Bayesian pricing with many predictors (Chapter 53), after Martin & Nagel (2022, "Market efficiency in the age of
 * big data", Journal of Financial Economics 145, 154–177). Pages below are the journal's (journal page = pdf page
 * + 152 in source/papers/MartinNagel2021.pdf).
 *
 * The economy (pp. 157–158): N assets pay cash flows whose growth is Δy_t = Xg + e_t, e_t ~ N(0, I) (Assumptions 1
 * and 4), where X is the N × J matrix of characteristics, normalised so that tr X'X = NJ (eq. 1). Risk-neutral
 * investors (Assumption 2) hold the prior g ~ N(0, (θ_g/J) I) (Assumptions 3 and 4) and price one-period dividend
 * strips at their posterior mean, P_t = y_t + X g̃_t. The realised return r_{t+1} = Δy_{t+1} - X g̃_t is a price
 * change, not a rate. Notation follows docs/STYLE_GUIDE.md §3, Part XIV: θ_g is the paper's θ, ℓ_j and L its λ_j and Λ,
 * Ψ_t its Γ_t, λ its γ, and μ_ζ, σ²_ζ its μ, σ². Code names keep the paper's letters where the spec fixes them (`theta`).
 *
 * `priorScale` multiplies the investors' prior variance: 1 is the paper's objectively correct prior, and below 1 is
 * too much shrinkage (Section 6 studies that case). In the investors' formulas (their prior, Ψ_t and g̃_t) read θ_g as
 * priorScale · θ_g; the true g keeps θ_g. Every closed form below assumes priorScale = 1.
 *
 * Link to Chapter 30: the posterior mean is a ridge regression with penalty J/(θ_g t) (eq. 6), as the shrinkage
 * SDF b̂ = (Σ + ν₂I)⁻¹μ̄ of `ridgeSdf` is a posterior mean, and choosing the penalty by cross-validation
 * (`crossValidatedPenalty`, eqs. 22–26) is the cross-sectional analogue of `crossValidatedR2` in
 * src/lib/finance/shrinkage.ts. Neither is copied here: there the penalty shrinks SDF loadings across assets, here
 * it shrinks predictive slopes on characteristics.
 */
import type { Series } from '../data/series';
import { fSurvival } from '../math/distributions';
import { identity, matMul, solve, symmetricEigen, transpose, type Matrix } from '../math/linalg';
import { cdf, invCdf } from '../math/normal';
import { normalRng } from '../math/rng';
import { normalRegressionPosterior } from '../stats/bayes';
import { ff25Returns } from '../stats/pca';

type Rows = readonly (readonly number[])[];

const dot = (a: readonly number[], b: readonly number[]): number => {
  let sum = 0;
  for (let i = 0; i < a.length; i++) sum += a[i] * b[i];
  return sum;
};
const times = (A: Rows, v: readonly number[]): number[] => A.map((row) => dot(row, v));
// X'v for an N × J matrix X, without forming X'.
function crossTimes(X: Rows, v: readonly number[]): number[] {
  const out = new Array<number>(X[0].length).fill(0);
  X.forEach((row, i) => row.forEach((x, j) => (out[j] += x * v[i])));
  return out;
}
const plusDiagonal = (A: Rows, c: number): Matrix => A.map((row, i) => row.map((a, j) => a + (i === j ? c : 0)));
const add = (a: readonly number[], b: readonly number[]) => a.map((value, i) => value + b[i]);

function requireCount(value: number, label: string, min: number, name: string): void {
  if (!Number.isInteger(value) || value < min) throw new RangeError(`${name}: ${label} must be an integer of at least ${min}`);
}

function requirePositive(value: number, label: string, name: string): void {
  if (!(value > 0 && Number.isFinite(value))) throw new RangeError(`${name}: ${label} must be positive and finite`);
}

// Shrinkage of principal component j after s periods of learning: the diagonal of Ψ_s in eq. (7),
// ℓ_j / (ℓ_j + J/(N θ_g s)) (p. 159), and 0 before any data (s = 0).
function shrinkFactor(ell: number, ratio: number, scaledTheta: number, s: number): number {
  return s === 0 ? 0 : ell / (ell + ratio / (scaledTheta * s));
}

// ---------------------------------------------------------------------------------------------------------------
// The economy.

export interface EconomyOptions {
  /** Assets. */
  N: number;
  /** Characteristics, 1 ≤ J < N. */
  J: number;
  /** θ_g: J times the prior variance of each g_j, and the ratio of predictable to unpredictable variance (eq. 3). */
  theta: number;
  /** t: periods of cash-flow growth the investors have learned from before the return r_{t+1}. */
  periods: number;
  /** The investors' prior variance is priorScale · θ_g / J; 1 (the default) gives the true variance of g. */
  priorScale?: number;
}

/** The three parts of r_{t+1} in eq. (8); they sum to r_{t+1}. */
export interface ReturnParts {
  /** X(I - Ψ_t)g: under-reaction to the characteristics, because the posterior mean shrinks g. */
  underReaction: number[];
  /** -XΨ_t(X'X)⁻¹X'ē_t: past noise that lined up with X and tilted the investors' forecast. */
  noise: number[];
  /** e_{t+1}: the new, unpredictable shock. */
  shock: number[];
}

export interface MartinNagelEconomy {
  N: number;
  J: number;
  theta: number;
  periods: number;
  priorScale: number;
  /** N × J, standard normal draws rescaled so that tr X'X = NJ (eq. 1). */
  X: number[][];
  /** X'X. */
  gram: number[][];
  /** g, drawn from the prior N(0, (θ_g/J) I): the same draw investors learn about. */
  g: number[];
  /** growth[s - 1] = Δy_s = Xg + e_s for s = 1, …, t + 1. */
  growth: number[][];
  /** g̃_t = V_t t X'ȳ_t, the posterior mean after t periods (Proposition 1, eq. 2), from normalRegressionPosterior. */
  posteriorMean: number[];
  /** V_t = ((J/θ_g) I + t X'X)⁻¹, the posterior covariance of g (the paper's D_t). */
  posteriorCovariance: number[][];
  /** P_t = y_t + X g̃_t with y_t = Δy_1 + … + Δy_t: prices of the strips that pay y_{t+1}. */
  prices: number[];
  /** returns[s] = r_{s+1} = Δy_{s+1} - X g̃_s for s = 0, …, t, priced with the posterior after s periods (g̃_0 = 0). */
  returns: number[][];
  /** The parts of the last return, r_{t+1} (eq. 8). */
  parts: ReturnParts;
}

/**
 * A seeded economy under Assumptions 1–4 (pp. 157–158). One standard normal stream draws, in order, X row by row,
 * g, and e_1, …, e_{t+1}. Investors see Δy_1, …, Δy_s before pricing r_{s+1}. The last posterior, g̃_t, comes from
 * normalRegressionPosterior with ȳ_t as the data, noise variance 1/t and prior precision (J/θ_g) I, which is
 * eq. (2); the earlier ones from the ridge form of eq. (6), g̃_s = (X'X + J/(θ_g s) I)⁻¹X'ȳ_s.
 * The cost is two J × J products and one inverse: 4 s measured at N = 1000, J = 900.
 */
export function martinNagelEconomy(seed: number, { N, J, theta, periods, priorScale = 1 }: EconomyOptions): MartinNagelEconomy {
  const name = 'martinNagelEconomy';
  requireCount(J, 'J', 1, name);
  requireCount(N, 'N', J + 1, name);
  requireCount(periods, 'periods', 1, name);
  requirePositive(theta, 'theta', name);
  requirePositive(priorScale, 'priorScale', name);
  const z = normalRng(seed);
  const raw = Array.from({ length: N }, () => Array.from({ length: J }, () => z()));
  const scale = Math.sqrt((N * J) / raw.reduce((sum, row) => sum + dot(row, row), 0));
  const X = raw.map((row) => row.map((x) => x * scale));
  const g = Array.from({ length: J }, () => Math.sqrt(theta / J) * z());
  const Xg = times(X, g);
  const shocks = Array.from({ length: periods + 1 }, () => Array.from({ length: N }, () => z()));
  const growth = shocks.map((e) => add(Xg, e));
  const gram = matMul(transpose(X), X);
  const priorVariance = (priorScale * theta) / J;

  // levels[s] = y_s = Δy_1 + … + Δy_s, so ȳ_s = y_s / s.
  const levels = growth.reduce((sums, dy) => [...sums, add(sums[sums.length - 1], dy)], [new Array<number>(N).fill(0)]);
  const meanGrowth = (s: number) => levels[s].map((value) => value / s);
  const posterior = normalRegressionPosterior(
    X, meanGrowth(periods), new Array<number>(J).fill(0), identity(J).map((row) => row.map((value) => value / priorVariance)),
    1 / periods,
  );
  const means = Array.from({ length: periods }, (_, s) => {
    if (s === 0) return new Array<number>(J).fill(0);
    return solve(plusDiagonal(gram, 1 / (priorVariance * s)), crossTimes(X, meanGrowth(s)));
  });
  means.push(posterior.mean);
  const returns = growth.map((dy, s) => dy.map((value, i) => value - dot(X[i], means[s])));

  const prices = add(levels[periods], times(X, posterior.mean));
  // Ψ_t v = t V_t X'X v and Ψ_t(X'X)⁻¹X'v = t V_t X'v, because t V_t = (X'X + J/(θ_g t) I)⁻¹ (eq. 6).
  const tV = (v: readonly number[]) => times(posterior.covariance, v).map((value) => periods * value);
  const meanShock = shocks.slice(0, periods).reduce((sum, e) => add(sum, e)).map((value) => value / periods);
  const shrunk = tV(times(gram, g));
  const parts: ReturnParts = {
    underReaction: times(X, g.map((gj, j) => gj - shrunk[j])),
    noise: times(X, tV(crossTimes(X, meanShock))).map((value) => -value),
    shock: shocks[periods],
  };
  return {
    N, J, theta, periods, priorScale, X, gram, g, growth,
    posteriorMean: posterior.mean, posteriorCovariance: posterior.covariance, prices, returns, parts,
  };
}

export interface ShrinkageMatrix {
  /** Ψ_s = Q(I + (J/(N θ_g s)) L⁻¹)⁻¹Q' (eq. 7), with (1/N)X'X = QLQ' and L = diag(ℓ_j) (eq. 4). */
  matrix: number[][];
  /** ℓ_1 ≥ … ≥ ℓ_J, the eigenvalues of (1/N)X'X; they average 1 (eq. 5). */
  eigenvalues: number[];
  /** The diagonal of the shrinkage, ℓ_j/(ℓ_j + J/(N θ_g s)): weak shrinkage on large components (p. 159). */
  factors: number[];
}

/**
 * The shrinkage matrix of eq. (7) after s periods (default t), built from the eigendecomposition of eq. (4), so that
 * g̃_s = Ψ_s(X'X)⁻¹X'ȳ_s (eq. 6). It uses symmetricEigen, cyclic Jacobi, so it is meant for J up to about 100.
 */
export function shrinkageMatrix(economy: MartinNagelEconomy, periods = economy.periods): ShrinkageMatrix {
  requireCount(periods, 'periods', 1, 'shrinkageMatrix');
  const { N, J, theta, priorScale, gram } = economy;
  const { values, vectors } = symmetricEigen(gram.map((row) => row.map((value) => value / N)));
  const factors = values.map((ell) => shrinkFactor(ell, J / N, priorScale * theta, periods));
  const matrix = gram.map((_, i) => gram.map((__, j) => factors.reduce((sum, f, k) => sum + f * vectors[k][i] * vectors[k][j], 0)));
  return { matrix, eigenvalues: values, factors };
}

// ---------------------------------------------------------------------------------------------------------------
// The econometrician's tests.

export interface InSampleTest {
  /** h_{t+1} = (X'X)⁻¹X'r_{t+1}, the OLS slopes of eq. (9), with no intercept. */
  slopes: number[];
  /** R²_IS = h'X'Xh / r'r: the share of the cross-sectional mean square of r_{t+1} the fit explains. */
  r2: number;
  /** 1 - (1 - R²_IS) N/(N - J). */
  adjustedR2: number;
  /** F = (h'X'Xh/J) / (residual sum of squares/(N - J)), F(J, N - J) when returns are unpredictable. */
  fStatistic: number;
  /** P(F > fStatistic) by fSurvival. */
  pValue: number;
  /** T_re = (h'X'Xh - J)/√(2J), the scaled Wald statistic of eq. (12), N(0, 1) under the econometrician's null. */
  scaledWald: number;
  /** r_IS = h'X'Xh / N, the return of the in-sample portfolio with weights Xh/N (p. 160). */
  portfolioReturn: number;
}

// h = (X'X)⁻¹X'r and the fitted sum of squares r'X h.
function fit(economy: MartinNagelEconomy, r: readonly number[]): { slopes: number[]; Xr: number[] } {
  const Xr = crossTimes(economy.X, r);
  return { slopes: solve(economy.gram, Xr), Xr };
}

/** The econometrician's regression of r_{t+1} on X, eqs. (9)–(12), and the in-sample portfolio return. */
export function inSampleTest(economy: MartinNagelEconomy): InSampleTest {
  const { N, J, returns } = economy;
  const r = returns[economy.periods];
  const { slopes, Xr } = fit(economy, r);
  const explained = dot(Xr, slopes);
  const total = dot(r, r);
  const r2 = explained / total;
  const fStatistic = (explained / J) / ((total - explained) / (N - J));
  return {
    slopes, r2, adjustedR2: 1 - ((1 - r2) * N) / (N - J), fStatistic, pValue: fSurvival(fStatistic, J, N - J),
    scaledWald: (explained - J) / Math.sqrt(2 * J), portfolioReturn: explained / N,
  };
}

export interface OutOfSampleTest {
  /** h_t, the OLS slopes from the previous period's returns r_t. */
  slopes: number[];
  /** r_OOS,t+1 = r_{t+1}'X h_t / N (eq. 19, forward: s = t - 1 < t). */
  portfolioReturn: number;
  /** R²_OOS = r_{t+1}'X h_t / r_{t+1}'r_{t+1}: the out-of-sample share, in the same form as R²_IS. */
  r2: number;
}

/**
 * The out-of-sample portfolio of eq. (19): weights from the slopes of the previous period, applied to r_{t+1}. Its
 * expected return is zero (Proposition 6, p. 163), so R²_OOS averages zero, unlike the forecast R² of Chapter 13,
 * 1 - ‖r - Xh_t‖²/‖r‖², which the noise in h_t pushes far below zero when J is large.
 */
export function outOfSampleTest(economy: MartinNagelEconomy): OutOfSampleTest {
  const r = economy.returns[economy.periods];
  const { slopes } = fit(economy, economy.returns[economy.periods - 1]);
  const captured = dot(crossTimes(economy.X, r), slopes);
  return { slopes, portfolioReturn: captured / economy.N, r2: captured / dot(r, r) };
}

export interface AsymptoticR2 {
  psi: number;
  theta: number;
  t: number;
  /** μ_ζ, the limiting mean of ζ_{j,t} = 1 + 1/(t + ψ/(θ_g ℓ_j)) (eqs. 14 and 17). */
  zetaMean: number;
  /** σ²_ζ, their limiting variance (eq. 18). */
  zetaVariance: number;
  /** E r_IS = Jμ_ζ/N = ψμ_ζ (Proposition 3). */
  inSampleReturn: number;
  /** ψμ_ζ / (1 + ψ(μ_ζ - 1)) = E[h'X'Xh] / E[r'r], since E r'r = N + J(μ_ζ - 1) by Proposition 2. */
  inSampleR2: number;
  /** ψ(μ_ζ - 1) / (1 + ψ(μ_ζ - 1)), the limit of 1 - (1 - R²_IS)N/(N - J). */
  adjustedR2: number;
  /** E r_OOS = 0, so R²_OOS tends to 0 (Proposition 6). */
  outOfSampleReturn: number;
  outOfSampleR2: number;
  /** (μ_ζ - 1)²ψ / (4(μ_ζ² + σ²_ζ)): -(1/N) log P(T_re < c) tends to it (eq. 16). */
  rejectionRate: number;
  /** P(T_re > Φ⁻¹(1 - size)) = 1 - Φ((Φ⁻¹(1 - size) - (μ_ζ - 1)√(J/2)) / √(μ_ζ² + σ²_ζ)) at J = ψN (eq. 15). */
  rejectionProbability: number;
}

/**
 * Closed forms of Propositions 3–6 (pp. 160–163) for X with i.i.d. entries, whose (1/N)X'X has the
 * Marchenko–Pastur eigenvalues (Proposition 5). R² limits are ratios of the limits of E h'X'Xh and E r'r; the
 * paper states the moments, not the ratio. The rejection probability uses the normal approximation (15) at J = ψN,
 * of which the rate (16) is the exponent. Valid for 0 < ψ < 1 and the correct prior.
 */
export function asymptoticR2(psi: number, theta: number, t: number, { N = 1000, size = 0.05 }: { N?: number; size?: number } = {}): AsymptoticR2 {
  const name = 'asymptoticR2';
  if (!(psi > 0 && psi < 1)) throw new RangeError(`${name}: psi must lie in (0, 1)`);
  requirePositive(theta, 'theta', name);
  requirePositive(t, 't', name);
  requirePositive(N, 'N', name);
  if (!(size > 0 && size < 1)) throw new RangeError(`${name}: size must lie in (0, 1)`);
  const a = psi + theta * t * (psi + 1);
  const root = Math.sqrt(a * a - 4 * theta ** 2 * t ** 2 * psi);
  const zetaMean = 1 + (a - root) / (2 * theta * t ** 2 * psi);
  const zetaVariance = (theta ** 2 * t ** 2 * psi - (theta * t + psi) ** 2) / (2 * theta ** 2 * t ** 4 * psi ** 2)
    + (theta * t * psi * (theta ** 2 * t ** 2 * (psi - 2) - theta * t * psi + psi ** 2) + (theta * t + psi) ** 3)
    / (2 * theta ** 2 * t ** 4 * psi ** 2 * root);
  const excess = psi * (zetaMean - 1);
  const secondMoment = zetaMean ** 2 + zetaVariance;
  const drift = (zetaMean - 1) * Math.sqrt((psi * N) / 2);
  return {
    psi, theta, t, zetaMean, zetaVariance,
    inSampleReturn: psi * zetaMean,
    inSampleR2: (psi * zetaMean) / (1 + excess),
    adjustedR2: excess / (1 + excess),
    outOfSampleReturn: 0,
    outOfSampleR2: 0,
    rejectionRate: ((zetaMean - 1) ** 2 * psi) / (4 * secondMoment),
    rejectionProbability: 1 - cdf((invCdf(1 - size) - drift) / Math.sqrt(secondMoment)),
  };
}

// ---------------------------------------------------------------------------------------------------------------
// R² curves for the widget.

/** Seeded draws of g and e that r2Curve averages over, for each J. */
export const r2CurveDraws = 40;

export interface R2Curve {
  J: number[];
  /** J/N. */
  psi: number[];
  /** R²_IS pooled over the draws: Σ h_{t+1}'X'Xh_{t+1} / Σ r_{t+1}'r_{t+1}. */
  inSample: number[];
  /** 1 - (1 - R²_IS)N/(N - J). */
  adjustedInSample: number[];
  /** R²_OOS pooled over the draws: Σ r_{t+1}'X h_t / Σ r_{t+1}'r_{t+1}. */
  outOfSample: number[];
}

// Eigenvalues ℓ_j of (1/N)X_J'X_J, normalised so that they average 1, for the first J columns of a seeded N-row X.
// Kept per (seed, N, J), so a new prior, θ_g or t reuses them. The memo grows by J numbers per new key.
const spectra = new Map<string, number[]>();

function spectrum(seed: number, N: number, J: number): number[] {
  const key = `${seed}|${N}|${J}`;
  const cached = spectra.get(key);
  if (cached) return cached;
  const z = normalRng(seed);
  // Column by column, so the first J columns are the same whatever the largest J asked for.
  const columns = Array.from({ length: J }, () => Array.from({ length: N }, () => z()));
  const gram = columns.map((a) => columns.map((b) => dot(a, b)));
  const trace = gram.reduce((sum, row, j) => sum + row[j], 0);
  const values = symmetricEigen(gram).values.map((value) => (value * J) / trace);
  spectra.set(key, values);
  return values;
}

/**
 * In-sample and out-of-sample R² against J over r2CurveDraws seeded draws of g and e (Figure 3a, p. 166, with R²_OOS
 * added). X is drawn once from the seed and kept as J grows, as in the paper (p. 161). The draws are pooled, as
 * portfolioPanel pools months: a mean of per-draw ratios would bias R²_OOS below zero at small N, because draws
 * with a large g raise both r_{t+1}'X h_t and r_{t+1}'r_{t+1}.
 *
 * The shortcut: e ~ N(0, I) and the prior N(0, (θ_g/J) I) look the same in every orthonormal basis, so with
 * X = U diag(√(N ℓ_j)) Q' every statistic here depends on X only through its eigenvalues ℓ_j (eq. 4). Ψ_t is diagonal
 * in that basis, with entries [Ψ_t]_jj = ℓ_j/(ℓ_j + J/(N θ_g t)) (eq. 7), so coordinate j of U'r_{t+1} is
 * √(N ℓ_j)(1 - [Ψ_t]_jj)(Q'g)_j - [Ψ_t]_jj(U'ē_t)_j + (U'e_{t+1})_j, and the N - J coordinates outside the span of X
 * are pure noise. So one eigendecomposition per J
 * serves every prior, θ_g and t, with no matrix inverse, and each draw costs O(N). The limit: the shortcut needs
 * Σ_e = I and a prior proportional to I (Assumption 4); with a factor structure in e it breaks. The cyclic Jacobi
 * eigendecomposition costs about 0.1 s at J = 100 and 1 s at J = 200 the first time a (seed, N, J) is seen, so a
 * widget should keep N near 100.
 */
export function r2Curve(
  seed: number, { N, theta, periods }: { N: number; theta: number; periods: number }, jGrid: readonly number[], priorScale: number,
): R2Curve {
  const name = 'r2Curve';
  requireCount(N, 'N', 2, name);
  requireCount(periods, 'periods', 1, name);
  requirePositive(theta, 'theta', name);
  requirePositive(priorScale, 'priorScale', name);
  if (jGrid.length === 0 || !jGrid.every((J) => Number.isInteger(J) && J >= 1 && J < N)) {
    throw new RangeError(`${name}: jGrid must hold integers from 1 to N - 1`);
  }
  const t = periods;
  const curve: R2Curve = { J: [...jGrid], psi: jGrid.map((J) => J / N), inSample: [], adjustedInSample: [], outOfSample: [] };
  for (const J of jGrid) {
    const ell = spectrum(seed, N, J);
    const [now, before] = [t, t - 1].map((s) => ell.map((value) => shrinkFactor(value, J / N, priorScale * theta, s)));
    let [explained, captured, total] = [0, 0, 0];
    for (let d = 0; d < r2CurveDraws; d++) {
      // The same normals feed every J and every prior, so the curves are smooth in both.
      const z = normalRng((seed ^ Math.imul(d + 1, 0x9e3779b1)) >>> 0);
      for (let j = 0; j < J; j++) {
        const signal = Math.sqrt(N * ell[j]) * Math.sqrt(theta / J) * z();
        const earlier = t > 1 ? z() / Math.sqrt(t - 1) : 0; // ē_{t-1}
        const [eNow, eNext] = [z(), z()];
        const mean = ((t - 1) * earlier + eNow) / t; // ē_t
        const rNow = (1 - before[j]) * signal - before[j] * earlier + eNow; // r_t
        const rNext = (1 - now[j]) * signal - now[j] * mean + eNext; // r_{t+1}
        explained += rNext * rNext;
        captured += rNext * rNow;
      }
      for (let k = J; k < N; k++) total += z() ** 2;
    }
    total += explained;
    curve.inSample.push(explained / total);
    curve.adjustedInSample.push(1 - ((1 - explained / total) * N) / (N - J));
    curve.outOfSample.push(captured / total);
  }
  return curve;
}

// ---------------------------------------------------------------------------------------------------------------
// Risk premia from out-of-sample returns, and cross-validated shrinkage.

function premiumOf(economy: MartinNagelEconomy, lambda: readonly number[], name: string): number[] {
  if (lambda.length !== economy.J || !lambda.every(Number.isFinite)) throw new RangeError(`${name}: lambda must hold J finite numbers`);
  return times(economy.X, lambda);
}

export interface RiskPremiumEstimate {
  /** λ'X'Xλ/N, the cross-sectional mean square of the premia Xλ: the quantity eq. (21) recovers. */
  premium: number;
  /** r_OOS,t+1 on returns with premia (eq. 20): (r_{t+1} + Xλ)'X h_t / N, whose expectation is the premium (eq. 21). */
  estimate: number;
  /** r_IS on the same returns, h_{t+1}'X'Xh_{t+1}/N: it adds the learning-induced fit, about ψμ_ζ. */
  inSample: number;
}

/**
 * The risk-premium component recovered from out-of-sample returns (eqs. 20–21, p. 164): add Xλ to the economy's
 * returns, λ being the J-vector of premia per unit of each characteristic (the paper's γ), then take the forward
 * out-of-sample portfolio return. One draw is noisy; eq. (21) holds on average over draws.
 */
export function oosRiskPremiumEstimate(economy: MartinNagelEconomy, lambda: readonly number[]): RiskPremiumEstimate {
  const premia = premiumOf(economy, lambda, 'oosRiskPremiumEstimate');
  const [before, after] = [economy.periods - 1, economy.periods].map((s) => add(economy.returns[s], premia));
  const previous = fit(economy, before);
  const current = fit(economy, after);
  return {
    premium: dot(premia, premia) / economy.N,
    estimate: dot(current.Xr, previous.slopes) / economy.N,
    inSample: dot(current.Xr, current.slopes) / economy.N,
  };
}

export interface CrossValidatedPenalty {
  /** ξ*, the penalty of eq. (22); Infinity when the best factor 1/(1 + ξ) is not positive. */
  penalty: number;
  /** 1/(1 + ξ*), the factor that shrinks the OLS slopes, b_t = h_t/(1 + ξ) (eq. 23). */
  shrinkage: number;
  /** Mean of r_CV = (1/(1 + ξ*)) h_s'X'Xh_s/N over the periods (eq. 25). */
  cvReturn: number;
  /** Mean of r_OOS = r_u'X h_s/N over ordered pairs of distinct periods (eq. 19). */
  oosReturn: number;
}

/**
 * The penalty ξ of eq. (22) chosen by leave-one-period-out cross-validation (eq. 24), on the economy's t + 1
 * returns plus optional premia Xλ (eq. 20). Each period u is left out in turn and predicted by the shrunk slopes of
 * each other period s, as in eq. (24), so the criterion is Σ_{u≠s}‖r_u - X h_s/(1 + ξ)‖², minimised by
 * 1/(1 + ξ*) = Σ_{u≠s} r_u'X h_s / (t Σ_s h_s'X'Xh_s). Its first-order condition is eq. (26): in the sample
 * cvReturn equals oosReturn exactly, and both estimate λ'X'Xλ/N (eq. 21, p. 165).
 */
export function crossValidatedPenalty(economy: MartinNagelEconomy, lambda: readonly number[] = new Array<number>(economy.J).fill(0)): CrossValidatedPenalty {
  const premia = premiumOf(economy, lambda, 'crossValidatedPenalty');
  const fits = economy.returns.map((r) => fit(economy, add(r, premia)));
  const periods = fits.length;
  let [cross, own] = [0, 0];
  fits.forEach((u, i) => fits.forEach((s, j) => {
    if (i !== j) cross += dot(u.Xr, s.slopes);
  }));
  fits.forEach((s) => (own += dot(s.Xr, s.slopes)));
  const shrinkage = Math.max(0, cross / ((periods - 1) * own));
  return {
    penalty: shrinkage > 0 ? 1 / shrinkage - 1 : Infinity,
    shrinkage,
    cvReturn: (shrinkage * own) / (periods * economy.N),
    oosReturn: cross / (periods * (periods - 1) * economy.N),
  };
}

// ---------------------------------------------------------------------------------------------------------------
// The portfolio panel on ff25-size-bm-monthly.

export interface PanelOptions {
  /** Add the squared returns at the same lags as predictors (the paper uses both, p. 171). Default false. */
  squared?: boolean;
  /** Longest lag count any call compares; every J predicts the same months, from lag maxJ + 1 on. Default 120. */
  maxJ?: number;
  /** Months in each rolling OLS window for the out-of-sample return (the paper's 20 years, p. 172). Default 240. */
  window?: number;
  /** Ridge penalties to search, as multiples of the mean diagonal of the training X'X. Default 10^-3 to 10^2. */
  penalties?: readonly number[];
}

export interface PortfolioPanel {
  J: number;
  /** J, or 2J with squared returns. */
  predictors: number;
  /** First and last month predicted, and the number of portfolio-months. */
  start: string;
  end: string;
  observations: number;
  /** Pooled OLS R²_IS = Σ r'Xh / Σ r'r on all months (r demeaned across portfolios each month). */
  inSampleR2: number;
  /** The ridge penalty with the highest leave-one-year-out R², in units of the training sample's X'X. */
  penalty: number;
  /** That R²: the mean over left-out years of 1 - SSE/Σr² in the year (footnote 10, p. 171). */
  crossValidatedR2: number;
  /** Σ r'Xb / Σ r'r for the full-sample ridge slopes b at that penalty: the r_CV of eq. (25), as a share. */
  ridgeR2: number;
  /** R²_OOS = Σ r_{t+1}'X h_t / Σ r_{t+1}'r_{t+1}, h_t from the rolling OLS window ending at t (eq. 19). */
  outOfSampleR2: number;
  /** First month of the out-of-sample return. */
  outOfSampleStart: string;
}

/** Default ridge penalties: 10^-3 to 10^2 times the mean diagonal of the training X'X, in steps of 10^0.25. */
export const panelPenalties = Array.from({ length: 21 }, (_, i) => 10 ** (-3 + 0.25 * i));

// Each month's cross-section demeaned and scaled to unit mean square: the normalisation of eq. (1), across 25 assets.
function standardise(row: readonly number[]): number[] {
  const mean = row.reduce((sum, value) => sum + value, 0) / row.length;
  const centred = row.map((value) => value - mean);
  const scale = Math.sqrt(dot(centred, centred) / row.length);
  return centred.map((value) => value / scale);
}

function zeros(n: number): number[][] {
  return Array.from({ length: n }, () => new Array<number>(n).fill(0));
}

// G += sign · x x', c += sign · x y.
function accumulate(G: number[][], c: number[], x: readonly number[], y: number, sign = 1): void {
  for (let a = 0; a < x.length; a++) {
    c[a] += sign * x[a] * y;
    const row = G[a];
    for (let b = 0; b < x.length; b++) row[b] += sign * x[a] * x[b];
  }
}

const meanDiagonal = (G: Rows) => G.reduce((sum, row, i) => sum + row[i], 0) / G.length;

/**
 * A small version of the paper's empirical test (pp. 171–172) on the 25 size–value portfolios instead of CRSP
 * stocks. For portfolio i in month m the predictors are its simple returns (and, by option, squared returns) in
 * months m - 2, …, m - J - 1, each lag demeaned and scaled to unit standard deviation across the 25 portfolios that
 * month; the dependent variable is the return demeaned across portfolios. Each month has 25 rows, so the panel
 * already weights months equally, as the paper's weights do. It reports the pooled OLS R²_IS, a pooled ridge
 * regression with the penalty chosen by leave-one-year-out cross-validation, and R²_OOS from rolling OLS.
 *
 * Limit: with N = 25, J/N is above 1 already at J = 30, far from the paper's thousands of stocks, and the predictors
 * are lagged portfolio returns, not firm characteristics; R²_IS and R²_OOS here are an illustration of the wedge, not a
 * test of the model.
 */
export function portfolioPanel(ff25: Series<'ff25-size-bm-monthly'>, J: number, options: PanelOptions = {}): PortfolioPanel {
  const name = 'portfolioPanel';
  const { squared = false, maxJ = 120, window = 240, penalties = panelPenalties } = options;
  requireCount(J, 'J', 1, name);
  requireCount(maxJ, 'maxJ', J, name);
  requireCount(window, 'window', 1, name);
  if (penalties.length === 0 || !penalties.every((p) => p > 0 && Number.isFinite(p))) {
    throw new RangeError(`${name}: penalties must be positive and finite`);
  }
  const { dates, X: returns } = ff25Returns(ff25);
  const months = returns.length;
  const first = maxJ + 1;
  if (months - first < window + 12) throw new RangeError(`${name}: too few months for maxJ = ${maxJ} and window = ${window}`);
  const simple = returns.map(standardise);
  const squares = returns.map((row) => standardise(row.map((value) => value * value)));
  const demeaned = returns.map((row) => {
    const mean = row.reduce((sum, value) => sum + value, 0) / row.length;
    return row.map((value) => value - mean);
  });
  const K = squared ? 2 * J : J;
  const predictorsOf = (m: number, i: number) => {
    const x: number[] = [];
    for (let lag = 2; lag <= J + 1; lag++) x.push(simple[m - lag][i]);
    if (squared) for (let lag = 2; lag <= J + 1; lag++) x.push(squares[m - lag][i]);
    return x;
  };
  const rows = Array.from({ length: months - first }, (_, k) => demeaned[first + k].map((_, i) => predictorsOf(first + k, i)));
  const ys = rows.map((_, k) => demeaned[first + k]);

  // Pooled moments by calendar year.
  const yearOf = (k: number) => dates[first + k].slice(0, 4);
  const years = new Map<string, { G: number[][]; c: number[]; yy: number }>();
  rows.forEach((monthRows, k) => {
    const year = yearOf(k);
    if (!years.has(year)) years.set(year, { G: zeros(K), c: new Array<number>(K).fill(0), yy: 0 });
    const moments = years.get(year)!;
    monthRows.forEach((x, i) => accumulate(moments.G, moments.c, x, ys[k][i]));
    moments.yy += dot(ys[k], ys[k]);
  });
  const G = zeros(K);
  const c = new Array<number>(K).fill(0);
  let yy = 0;
  for (const moments of years.values()) {
    moments.G.forEach((row, a) => row.forEach((value, b) => (G[a][b] += value)));
    moments.c.forEach((value, a) => (c[a] += value));
    yy += moments.yy;
  }
  const ols = solve(G, c);

  // Leave-one-year-out cross-validation of the ridge penalty.
  let best = { penalty: NaN, r2: -Infinity };
  for (const multiple of penalties) {
    let sum = 0;
    for (const year of years.values()) {
      const train = G.map((row, a) => row.map((value, b) => value - year.G[a][b]));
      const b = solve(plusDiagonal(train, multiple * meanDiagonal(train)), c.map((value, a) => value - year.c[a]));
      sum += 1 - (year.yy - 2 * dot(year.c, b) + dot(b, times(year.G, b))) / year.yy;
    }
    const r2 = sum / years.size;
    if (r2 > best.r2) best = { penalty: multiple, r2 };
  }
  const ridge = solve(plusDiagonal(G, best.penalty * meanDiagonal(G)), c);

  // Rolling OLS: slopes from the `window` months ending at month k - 1 forecast month k.
  const rolling = zeros(K);
  const rollingC = new Array<number>(K).fill(0);
  const addMonth = (k: number, sign: number) => rows[k].forEach((x, i) => accumulate(rolling, rollingC, x, ys[k][i], sign));
  for (let k = 0; k < window; k++) addMonth(k, 1);
  let [captured, total] = [0, 0];
  for (let k = window; k < rows.length; k++) {
    const h = solve(rolling, rollingC);
    rows[k].forEach((x, i) => (captured += ys[k][i] * dot(x, h)));
    total += dot(ys[k], ys[k]);
    addMonth(k, 1);
    addMonth(k - window, -1);
  }

  return {
    J, predictors: K, start: dates[first], end: dates[months - 1], observations: rows.length * returns[0].length,
    inSampleR2: dot(c, ols) / yy, penalty: best.penalty, crossValidatedR2: best.r2, ridgeR2: dot(c, ridge) / yy,
    outOfSampleR2: captured / total, outOfSampleStart: dates[first + window],
  };
}
