import { getColumn, seriesColumns, type Series } from '../data/series';
import { sampleCovariance, sampleMeans } from '../finance/portfolio';
import { symmetricEigen, type Matrix } from '../math/linalg';

/**
 * Principal components of a panel X with T rows (dates) and N columns (series).
 * Covariances use the n - 1 sample divisor, so loadings and eigenvalues match
 * numpy.linalg.eigh(np.cov(X, rowvar=False)) up to the sign of each loading vector.
 */
export interface PCA {
  /** Sample mean of each column. */
  mean: number[];
  /** N × N sample covariance matrix. */
  covariance: Matrix;
  /** Eigenvalues ℓ_1 ≥ … ≥ ℓ_N: the variance of each component. */
  values: number[];
  /** loadings[k] is the unit vector q_k; its largest-magnitude entry is positive. */
  loadings: number[][];
  /** Share of total variance, ℓ_k / Σ_j ℓ_j. */
  share: number[];
  /** Share explained by the first k + 1 components together. */
  cumulativeShare: number[];
}

/** Eigen-decomposition Σ = QLQ' (L = diag ℓ) of the sample covariance, with variance shares. */
export function pca(X: readonly (readonly number[])[]): PCA {
  const covariance = sampleCovariance(X);
  const { values, vectors } = symmetricEigen(covariance);
  const total = values.reduce((sum, v) => sum + v, 0);
  if (!(total > 0)) throw new RangeError('PCA needs series that are not all constant');
  const share = values.map((v) => v / total);
  let running = 0;
  const cumulativeShare = share.map((s) => (running += s));
  return { mean: sampleMeans(X), covariance, values, loadings: vectors, share, cumulativeShare };
}

/** Variance of the combination w'x: w'Σw. For a unit w it is the variance along direction w. */
export function directionVariance(covariance: readonly (readonly number[])[], w: readonly number[]): number {
  if (w.length !== covariance.length) throw new RangeError('Direction and covariance sizes differ');
  return w.reduce((sum, wi, i) => sum + wi * covariance[i].reduce((s, c, j) => s + c * w[j], 0), 0);
}

/**
 * Rotate two orthonormal directions by an angle ω (radians) inside the plane they span:
 * w_1 = cos ω q_1 + sin ω q_2 and w_2 = -sin ω q_1 + cos ω q_2. The plane, and so the
 * fit of the pair, is the same for every ω.
 */
export function rotatePair(q1: readonly number[], q2: readonly number[], omega: number): [number[], number[]] {
  if (q1.length !== q2.length) throw new RangeError('Directions must have the same length');
  const [c, s] = [Math.cos(omega), Math.sin(omega)];
  return [q1.map((v, i) => c * v + s * q2[i]), q1.map((v, i) => -s * v + c * q2[i])];
}

/** The point on the line through `mean` along the unit vector w that is closest to z: mean + w w'(z - mean). */
export function projectOnDirection(z: readonly number[], mean: readonly number[], w: readonly number[]): number[] {
  const s = w.reduce((sum, wi, i) => sum + wi * (z[i] - mean[i]), 0);
  return mean.map((m, i) => m + s * w[i]);
}

/** Covariance of the two combinations a'x and b'x: a'Σb. With a = b it is the variance w'Σw of directionVariance. */
export function directionCovariance(covariance: readonly (readonly number[])[], a: readonly number[], b: readonly number[]): number {
  if (a.length !== covariance.length || b.length !== covariance.length) throw new RangeError('Direction and covariance sizes differ');
  return a.reduce((sum, ai, i) => sum + ai * covariance[i].reduce((s, c, j) => s + c * b[j], 0), 0);
}

/** Σw: where the covariance matrix sends the direction w. For an eigenvector q_k it is ℓ_k q_k, the same direction. */
export function applyCovariance(covariance: readonly (readonly number[])[], w: readonly number[]): number[] {
  if (w.length !== covariance.length) throw new RangeError('Direction and covariance sizes differ');
  return covariance.map((row) => row.reduce((s, c, j) => s + c * w[j], 0));
}

/** The unit direction at angle θ (radians) in the plane of two series, (cos θ, sin θ). */
export function unitDirection(theta: number): [number, number] {
  return [Math.cos(theta), Math.sin(theta)];
}

/** c_k = q_k'w for every loading vector q_k: the mix of eigenvectors that makes w, so w'Σw = Σ_k ℓ_k c_k². */
export function eigenWeights(loadings: readonly (readonly number[])[], w: readonly number[]): number[] {
  return loadings.map((q) => {
    if (q.length !== w.length) throw new RangeError('Direction and loading sizes differ');
    return q.reduce((s, qi, i) => s + qi * w[i], 0);
  });
}

export interface TwoSeriesPCA {
  /** m = (a + c)/2, the middle of the wave. */
  middle: number;
  /** d = (a − c)/2. */
  half: number;
  /** A = √(d² + b²), the height of the wave. */
  amplitude: number;
  /** ℓ_1 = m + A and ℓ_2 = m − A. */
  values: [number, number];
  /** θ_1 in [0, π): the angle of q_1 = (cos θ_1, sin θ_1). Zero when the cloud is round (A = 0). */
  angle: number;
}

/**
 * Principal components of a 2 × 2 covariance matrix [[a, b], [b, c]] in closed form. The variance along
 * (cos θ, sin θ) is m + d cos 2θ + b sin 2θ = m + A cos 2(θ − θ_1): a wave in θ that repeats every 180°, with its top
 * ℓ_1 = m + A at θ_1, where cos 2θ_1 = d/A and sin 2θ_1 = b/A, and its bottom ℓ_2 = m − A at θ_1 + 90°.
 */
export function twoSeriesPCA(covariance: readonly (readonly number[])[]): TwoSeriesPCA {
  if (covariance.length !== 2 || covariance.some((row) => row.length !== 2)) throw new RangeError('Need a 2 × 2 covariance matrix');
  const [[a, b], [, c]] = covariance;
  const middle = (a + c) / 2;
  const half = (a - c) / 2;
  const amplitude = Math.hypot(half, b);
  let angle = amplitude > 0 ? Math.atan2(b, half) / 2 : 0;
  if (angle < 0) angle += Math.PI;
  return { middle, half, amplitude, values: [middle + amplitude, middle - amplitude], angle };
}

function checkK(fit: PCA, K: number): void {
  if (!Number.isInteger(K) || K < 0 || K > fit.values.length) throw new RangeError('K must be an integer from 0 to N');
}

/** T × K scores: s_{k,t} = q_k'(x_t - x̄), the value of component k at date t. */
export function scores(X: readonly (readonly number[])[], fit: PCA, K: number): number[][] {
  checkK(fit, K);
  return X.map((row) => fit.loadings.slice(0, K).map((q) => q.reduce((s, qi, i) => s + qi * (row[i] - fit.mean[i]), 0)));
}

/** Rebuild each observation from its first K components: x̂_t = x̄ + Σ_{k≤K} q_k s_{k,t}. */
export function reconstruct(X: readonly (readonly number[])[], fit: PCA, K: number): number[][] {
  return scores(X, fit, K).map((s) => fit.mean.map((m, i) => s.reduce((sum, sk, k) => sum + fit.loadings[k][i] * sk, m)));
}

/** Σ_t ‖x_t - x̂_t‖² with K components. It equals (T - 1) Σ_{k>K} ℓ_k. */
export function reconstructionError(X: readonly (readonly number[])[], fit: PCA, K: number): number {
  const fitted = reconstruct(X, fit, K);
  return X.reduce((sum, row, t) => sum + row.reduce((s, v, i) => s + (v - fitted[t][i]) ** 2, 0), 0);
}

export interface Panel {
  dates: string[];
  names: string[];
  /** T × N, decimal units. */
  X: number[][];
}

function panel<I extends 'ff25-size-bm-monthly' | 'gsw-zero-coupon'>(series: Series<I>): Panel {
  const names = [...seriesColumns[series.id]] as string[];
  const columns = names.map((name) => getColumn(series, name as never));
  const X = series.rows.map(([date], t) => columns.map((column) => {
    const v = column[t];
    if (v == null || !Number.isFinite(v)) throw new RangeError(`Missing ${series.id} value at ${date}`);
    return v / 100;
  }));
  return { dates: series.rows.map(([date]) => date), names, X };
}

/** The 25 size–value portfolios' monthly returns, percent converted to decimals. */
export function ff25Returns(series: Series<'ff25-size-bm-monthly'>): Panel {
  return panel(series);
}

/** The 1- to 30-year GSW zero-coupon yields (continuously compounded), percent converted to decimals. */
export function gswYields(series: Series<'gsw-zero-coupon'>): Panel {
  return panel(series);
}

/**
 * The GSW zero-coupon yield levels at the chosen integer maturities (years, 1–30, in the order given), in decimals:
 * the columns of `gswYields` for those maturities, as the panel whose principal components are level, slope and
 * curvature.
 */
export function gswYieldLevels(series: Series<'gsw-zero-coupon'>, maturities: readonly number[]): Panel {
  const all = gswYields(series);
  if (maturities.length === 0 || !maturities.every((n) => Number.isInteger(n) && n >= 1 && n <= all.names.length)) {
    throw new RangeError(`Maturities must be integers from 1 to ${all.names.length}`);
  }
  return {
    dates: all.dates,
    names: maturities.map((n) => all.names[n - 1]),
    X: all.X.map((row) => maturities.map((n) => row[n - 1])),
  };
}

/** Monthly changes of the 1- to 30-year GSW zero-coupon yields, in decimals (0.0001 = 1 basis point). */
export function gswYieldChanges(series: Series<'gsw-zero-coupon'>): Panel {
  const levels = gswYields(series);
  return {
    dates: levels.dates.slice(1),
    names: levels.names,
    X: levels.X.slice(1).map((row, t) => row.map((v, i) => v - levels.X[t][i])),
  };
}
