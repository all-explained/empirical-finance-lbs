import { describe, expect, it } from 'vitest';
import { betweenDates, getColumn, loadSeries } from '../data/series';
import { fitAR1 } from '../finance/predictive';
import { arithmeticMean, sampleVariance } from '../finance/returns';
import { studentTPdf } from '../math/distributions';
import { inverse, matMul, solve, symmetricPower, transpose } from '../math/linalg';
import { normalRng } from '../math/rng';
import {
  coefficientMarginal, conjugateRegression, exponentialWeights, kalmanLocalLevel, normalNormalPath, normalNormalUpdate,
  normalRegressionPosterior, predictiveDistribution, sequentialConjugateRegression, simulateDriftingMean, steadyStateGain,
  steadyStateVariance, trainingPrior, varianceMarginal, type NormalInverseGamma,
} from './bayes';
import { ols } from './ols';
import { sampleAutocorrelation } from './var';

const ff3 = betweenDates(await loadSeries('ff3-monthly'), '1926-07-01', '2026-08-01');

// Seeded regression data: T rows of [1, x_t] with y_t = 0.004 + 0.3 x_t + 0.04 e_t, monthly decimal units.
function seededRegression(seed: number, T: number) {
  const z = normalRng(seed);
  const X = Array.from({ length: T }, () => [1, 0.02 * z()]);
  const y = X.map(([, x]) => 0.004 + 0.3 * x + 0.04 * z());
  return { X, y };
}

// n seeded i.i.d. normal monthly returns with the given mean and standard deviation.
function seededReturns(seed: number, n: number, mean: number, sd: number): number[] {
  const z = normalRng(seed);
  return Array.from({ length: n }, () => mean + sd * z());
}

const proper: NormalInverseGamma = { mean: [0, 0], precision: [[400, 0], [0, 25]], shape: 2, scale: 0.002 };

describe('normalNormalUpdate', () => {
  it('matches a hand computation: precisions 1/0.01² = 10000 and 100/0.05² = 40000 add to 50000', () => {
    // μ₀ = 0.5%, τ₀ = 1%; r̄ = 1% over T = 100 months with σ = 5%. Posterior variance 1/50000 = 2e-5 and
    // mean 2e-5 (10000·0.005 + 40000·0.01) = 0.009.
    const posterior = normalNormalUpdate({ mean: 0.005, variance: 1e-4 }, { mean: 0.01, count: 100, sigma: 0.05 });
    expect(posterior.variance).toBeCloseTo(2e-5, 18);
    expect(posterior.mean).toBeCloseTo(0.009, 15);
  });

  it('returns the prior with no data and tends to the sample mean as τ₀ grows', () => {
    expect(normalNormalUpdate({ mean: 0.003, variance: 4e-4 }, { mean: 0, count: 0, sigma: 0.05 })).toEqual({ mean: 0.003, variance: 4e-4 });
    const diffuse = normalNormalUpdate({ mean: 0.003, variance: 1e12 }, { mean: 0.011, count: 240, sigma: 0.045 });
    expect(diffuse.mean).toBeCloseTo(0.011, 14);
    expect(diffuse.variance / (0.045 ** 2 / 240)).toBeCloseTo(1, 12);
    expect(() => normalNormalUpdate({ mean: 0, variance: 0 }, { mean: 0, count: 1, sigma: 0.05 })).toThrow(RangeError);
  });
});

describe('normalNormalPath', () => {
  const returns = seededReturns(7, 120, 0.006, 0.045);
  const prior = { mean: 0.004, variance: 0.003 ** 2 };
  const path = normalNormalPath(prior, returns, 0.045);

  it('ends at the batch formula on the whole sample, to 1e-12', () => {
    const T = returns.length;
    const precision = 1 / prior.variance + T / 0.045 ** 2;
    const mean = (prior.mean / prior.variance + T * arithmeticMean(returns) / 0.045 ** 2) / precision;
    const last = path[T - 1];
    expect(last.mean).toBeCloseTo(mean, 12);
    expect(last.variance).toBeCloseTo(1 / precision, 12);
    expect(last).toMatchObject(normalNormalUpdate(prior, { mean: arithmeticMean(returns), count: T, sigma: 0.045 }));
  });

  it('gives the 95% interval μ̂_t ∓ 1.959963984540054 τ_t and the prior weight (1/τ₀²)/(1/τ₀² + t/σ²)', () => {
    path.forEach((step, i) => {
      expect(step.upper - step.mean).toBeCloseTo(1.959963984540054 * Math.sqrt(step.variance), 14);
      expect(step.mean - step.lower).toBeCloseTo(1.959963984540054 * Math.sqrt(step.variance), 14);
      expect(step.priorWeight).toBeCloseTo((1 / prior.variance) / (1 / prior.variance + (i + 1) / 0.045 ** 2), 14);
    });
  });

  it('pins the posterior of the monthly market excess return of ff3-monthly, 1926-07 to 2026-08', () => {
    // Prior μ ~ N(0.5%, 0.5%²) a month (6% a year, standard deviation 6% a year); σ fixed at the sample standard
    // deviation of Mkt-RF, 5.3016% a month. 1,202 months with mean 0.6956% a month.
    const r = getColumn(ff3, 'Mkt-RF').map((value) => (value as number) / 100);
    expect(r.length).toBe(1202);
    const sigma = Math.sqrt(sampleVariance(r));
    expect(sigma).toBeCloseTo(0.05301571113496958, 12);
    const last = normalNormalPath({ mean: 0.005, variance: 0.005 ** 2 }, r, sigma).at(-1)!;
    expect(last.mean).toBeCloseTo(0.006788916897393486, 12);
    expect(last.lower).toBeCloseTo(0.003922861975484763, 12);
    expect(last.upper).toBeCloseTo(0.009654971819302208, 12);
    expect(last.priorWeight).toBeCloseTo(0.08553282696819803, 12);
  });
});

describe('conjugateRegression', () => {
  it('matches a hand computation with one coefficient', () => {
    // b₀ = 0, V₀⁻¹ = 1, shape 1, scale 1; y = (1, 2, 3) on a constant. V_T⁻¹ = 4, b_T = 6/4 = 1.5,
    // scale = 1 + (SSE 2.75 + shrinkage 1.5²)/2 = 3.5 (also 1 + (y'y − b_T'V_T⁻¹b_T)/2 = 1 + (14 − 9)/2), shape 2.5.
    const posterior = conjugateRegression({ mean: [0], precision: [[1]], shape: 1, scale: 1 }, [[1], [1], [1]], [1, 2, 3]);
    expect(posterior.mean[0]).toBeCloseTo(1.5, 15);
    expect(posterior.precision).toEqual([[4]]);
    expect(posterior.shape).toBe(2.5);
    expect(posterior.scale).toBeCloseTo(3.5, 15);
  });

  it('tends to OLS as the prior precision goes to zero', () => {
    const { X, y } = seededRegression(3, 200);
    const fit = ols(y, [X.map((row) => row[1])]);
    const flat = conjugateRegression({ mean: [0.1, -2], precision: [[1e-10, 0], [0, 1e-10]], shape: 0, scale: 0 }, X, y);
    flat.mean.forEach((b, i) => expect(b).toBeCloseTo(fit.coefficients[i], 8));
  });

  it('rejects a prior of the wrong size', () => {
    expect(() => conjugateRegression({ ...proper, mean: [0] }, [[1, 0]], [1])).toThrow(RangeError);
  });
});

describe('sequentialConjugateRegression', () => {
  it('equals conjugateRegression after every row, and on the full sample to 1e-10', () => {
    const { X, y } = seededRegression(11, 150);
    const path = sequentialConjugateRegression(proper, X, y);
    expect(path).toHaveLength(150);
    for (const t of [1, 2, 40, 150]) {
      const batch = conjugateRegression(proper, X.slice(0, t), y.slice(0, t));
      const step = path[t - 1];
      step.mean.forEach((b, i) => expect(b).toBeCloseTo(batch.mean[i], 10));
      step.precision.flat().forEach((v, i) => expect(v).toBeCloseTo(batch.precision.flat()[i], 10));
      expect(step.shape).toBe(batch.shape);
      expect(step.scale).toBeCloseTo(batch.scale, 10);
    }
  });
});

describe('coefficientMarginal and varianceMarginal', () => {
  const posterior: NormalInverseGamma = { mean: [1.5], precision: [[4]], shape: 2.5, scale: 3.5 };

  it('match the hand example: t_5(1.5, 0.35) for b and IG(2.5, 3.5) for σ²', () => {
    // s² = 3.5/2.5 = 1.4 and V = 1/4, so the scale of b is 0.35; E[σ²] = 3.5/1.5, Var(σ²) = E[σ²]²/(2.5 − 2).
    const b = coefficientMarginal(posterior);
    expect(b.degrees).toBe(5);
    expect(b.location).toEqual([1.5]);
    expect(b.scale[0][0]).toBeCloseTo(0.35, 15);
    const s2 = varianceMarginal(posterior);
    expect(s2.mean).toBeCloseTo(3.5 / 1.5, 15);
    expect(s2.variance).toBeCloseTo((3.5 / 1.5) ** 2 / 0.5, 13);
    // Law of total variance: Var(b) = E[σ²] V, and the t's variance is scale ν/(ν − 2).
    expect(b.scale[0][0] * 5 / 3).toBeCloseTo(s2.mean / 4, 14);
    expect(varianceMarginal({ ...posterior, shape: 1 }).mean).toBeNaN();
  });
});

describe('predictiveDistribution', () => {
  it('matches the hand example: t_5(1.5, √(1.4 · 1.25))', () => {
    const predictive = predictiveDistribution({ mean: [1.5], precision: [[4]], shape: 2.5, scale: 3.5 }, [1]);
    expect(predictive).toEqual({ location: 1.5, scale: Math.sqrt(1.4 * 1.25), degrees: 5 });
  });

  it('matches a seeded Monte Carlo of draws from the posterior within three standard errors', () => {
    // ν = 2·shape = 8 is an integer, so σ² = ν s²/χ²_ν with χ²_ν a sum of 8 squared normals; then b ~ N(b, σ² V)
    // and the predictive density is the average of the normal density N(x'b, σ²) over the draws.
    const posterior: NormalInverseGamma = { mean: [0.005, 0.4], precision: [[300, 2], [2, 50]], shape: 4, scale: 0.008 };
    const row = [1, 0.03];
    const predictive = predictiveDistribution(posterior, row);
    const root = symmetricPower(inverse(posterior.precision), 0.5);
    const z = normalRng(2024);
    const draws = 40000;
    const points = [-0.08, -0.03, 0.017, 0.05, 0.12];
    const sums = points.map(() => [0, 0]);
    for (let d = 0; d < draws; d++) {
      let chi2 = 0;
      for (let k = 0; k < 8; k++) chi2 += z() ** 2;
      const sigma2 = 2 * posterior.scale / chi2;
      const e = [z(), z()];
      const b = posterior.mean.map((m, i) => m + Math.sqrt(sigma2) * (root[i][0] * e[0] + root[i][1] * e[1]));
      const mean = row[0] * b[0] + row[1] * b[1];
      points.forEach((y, j) => {
        const density = Math.exp(-0.5 * (y - mean) ** 2 / sigma2) / Math.sqrt(2 * Math.PI * sigma2);
        sums[j][0] += density;
        sums[j][1] += density * density;
      });
    }
    points.forEach((y, j) => {
      const mean = sums[j][0] / draws;
      const se = Math.sqrt((sums[j][1] / draws - mean * mean) / draws);
      expect(Math.abs(studentTPdf(y, predictive.degrees, predictive.location, predictive.scale) - mean)).toBeLessThan(3 * se);
    });
    // Larger variance than the plug-in normal N(x'b, s²): ν/(ν − 2) (1 + x'Vx) > 1.
    const s2 = posterior.scale / posterior.shape;
    expect(predictive.scale ** 2 * 8 / 6).toBeGreaterThan(s2);
  });
});

describe('trainingPrior', () => {
  it('matches OLS on a hand example: b̂ = (1.1, 1.1), SSR = 2.7, X\'X = [[4, 6], [6, 14]]', () => {
    // x = 0, 1, 2, 3 and y = 1, 3, 2, 5: slope 5.5/5 = 1.1, intercept 2.75 − 1.65 = 1.1, residuals −0.1, 0.8, −1.3, 0.6.
    const X = [[1, 0], [1, 1], [1, 2], [1, 3]];
    const y = [1, 3, 2, 5];
    const prior = trainingPrior(X, y);
    prior.mean.forEach((b) => expect(b).toBeCloseTo(1.1, 13));
    expect(prior.precision).toEqual([[4, 6], [6, 14]]);
    expect(prior.shape).toBe(1);
    expect(prior.scale).toBeCloseTo(1.35, 14);
    const wide = trainingPrior(X, y, 2);
    expect(wide.precision).toEqual([[2, 3], [3, 7]]);
    expect([wide.shape, wide.scale]).toEqual([prior.shape, prior.scale]);
    expect(() => trainingPrior(X, y, 0.5)).toThrow(RangeError);
  });
});

describe('normalRegressionPosterior', () => {
  it('with prior N(0, (κI)⁻¹) equals the ridge solve (X\'X + κσ²I)⁻¹X\'y to 1e-10', () => {
    const { X, y } = seededRegression(5, 80);
    const [kappa, noise] = [900, 0.04 ** 2];
    const posterior = normalRegressionPosterior(X, y, [0, 0], [[kappa, 0], [0, kappa]], noise);
    const XtX = matMul(transpose(X), X);
    const ridge = solve(XtX.map((row, i) => row.map((v, j) => v + (i === j ? kappa * noise : 0))), transpose(X).map((c) => c.reduce((s, v, t) => s + v * y[t], 0)));
    posterior.mean.forEach((b, i) => expect(b).toBeCloseTo(ridge[i], 10));
  });

  it('matches a hand computation with one coefficient', () => {
    // Prior N(1, 1/2); y = (2, 4) on a constant with σ² = 1: precision 2 + 2 = 4, mean (2·1 + 6)/4 = 2.
    const posterior = normalRegressionPosterior([[1], [1]], [2, 4], [1], [[2]], 1);
    expect(posterior.mean[0]).toBeCloseTo(2, 15);
    expect(posterior.covariance[0][0]).toBeCloseTo(0.25, 15);
  });
});

describe('kalmanLocalLevel', () => {
  it('with no state noise reproduces normalNormalPath to 1e-12', () => {
    const returns = seededReturns(9, 200, 0.007, 0.05);
    const prior = { mean: 0.004, variance: 0.004 ** 2 };
    const path = normalNormalPath(prior, returns, 0.05);
    const filter = kalmanLocalLevel({ persistence: 1, stateVariance: 0, observationVariance: 0.05 ** 2, initialMean: prior.mean, initialVariance: prior.variance }, returns);
    filter.forEach((step, t) => {
      expect(step.posteriorMean).toBeCloseTo(path[t].mean, 12);
      expect(step.posteriorVariance).toBeCloseTo(path[t].variance, 12);
    });
  });

  it('has a variance that converges to steadyStateVariance, for a random walk and an AR(1)', () => {
    for (const params of [
      { persistence: 1, stateVariance: 0.001 ** 2, observationVariance: 0.05 ** 2, initialMean: 0, initialVariance: 0.01 ** 2 },
      { persistence: 0.9, mean: 0.005, stateVariance: 0.002 ** 2, observationVariance: 0.04 ** 2 },
    ]) {
      const filter = kalmanLocalLevel(params, Array(2000).fill(0.01));
      const V = steadyStateVariance(params);
      expect(filter.at(-1)!.priorVariance / V).toBeCloseTo(1, 12);
      expect(filter.at(-1)!.gain).toBeCloseTo(steadyStateGain(params), 12);
    }
  });

  it('has errors that are serially uncorrelated on a seeded AR(1) state, within 3/√n', () => {
    const params = { persistence: 0.95, mean: 0.005, stateVariance: 0.002 ** 2, observationVariance: 0.03 ** 2 };
    const { returns } = simulateDriftingMean(17, params, 3000);
    const filter = kalmanLocalLevel(params, returns);
    const errors = returns.map((r, t) => r - filter[t].priorMean);
    const rho = sampleAutocorrelation(errors, 5);
    for (let lag = 1; lag <= 5; lag++) expect(Math.abs(rho[lag])).toBeLessThan(3 / Math.sqrt(errors.length));
    // The naive forecast, the return itself, has strongly correlated changes: lag-1 autocorrelation near −1/2.
    const naive = returns.slice(1).map((r, t) => r - returns[t]);
    expect(sampleAutocorrelation(naive, 1)[1]).toBeLessThan(-0.4);
  });

  it('needs an initial belief for a random walk', () => {
    expect(() => kalmanLocalLevel({ persistence: 1, stateVariance: 1, observationVariance: 1 }, [0])).toThrow(RangeError);
  });
});

describe('steadyStateVariance and steadyStateGain', () => {
  it('solve eq. (9) of Bordalo et al. and the Riccati fixed point', () => {
    // φ = 0.9, σ_u² = 1, σ² = 4: V̄ = (0.24 + √(0.24² + 16))/2.
    const params = { persistence: 0.9, stateVariance: 1, observationVariance: 4 };
    const V = steadyStateVariance(params);
    expect(V).toBeCloseTo((0.24 + Math.sqrt(0.24 ** 2 + 16)) / 2, 14);
    expect(0.81 * V * 4 / (V + 4) + 1).toBeCloseTo(V, 14);
    expect(steadyStateGain(params)).toBeCloseTo(V / (V + 4), 15);
    // Tiny state noise keeps its digits: V̄ ≈ σ_u²/(1 − φ²) when σ_u² ≪ σ².
    expect(steadyStateVariance({ persistence: 0.5, stateVariance: 1e-20, observationVariance: 1 }) / (1e-20 / 0.75)).toBeCloseTo(1, 12);
  });

  it('give the closed-form random-walk gain (√(q² + 4q) − q)/2 with q = σ_u²/σ²', () => {
    for (const q of [1e-6, 0.01, 1, 25]) {
      expect(steadyStateGain({ persistence: 1, stateVariance: q * 0.0025, observationVariance: 0.0025 })).toBeCloseTo((Math.sqrt(q * q + 4 * q) - q) / 2, 13);
    }
    // q = 1: the golden-ratio gain (√5 − 1)/2.
    expect(steadyStateGain({ persistence: 1, stateVariance: 1, observationVariance: 1 })).toBeCloseTo((Math.sqrt(5) - 1) / 2, 15);
  });
});

describe('exponentialWeights', () => {
  it('sum to one in the random-walk case: 1 − (1 − 𝒦)^n, and one as n grows', () => {
    const w = exponentialWeights(0.1, 50);
    expect(w[0]).toBe(0.1);
    expect(w[3]).toBeCloseTo(0.1 * 0.9 ** 3, 16);
    expect(w.reduce((s, v) => s + v, 0) + 0.9 ** 50).toBeCloseTo(1, 15);
    expect(exponentialWeights(0.1, 1000).reduce((s, v) => s + v, 0)).toBeCloseTo(1, 15);
    // With φ = 0.9 they sum to 𝒦/(1 − (1 − 𝒦)φ) = 0.1/0.19 in the limit.
    expect(exponentialWeights(0.1, 2000, 0.9).reduce((s, v) => s + v, 0)).toBeCloseTo(0.1 / 0.19, 14);
  });

  it('reproduce the steady-state filter, to 1e-12', () => {
    const returns = seededReturns(4, 60, 0.006, 0.05);
    const n = returns.length;
    for (const [persistence, initialMean] of [[1, 0.003], [0.9, 0]]) {
      const params = { persistence, stateVariance: 0.001 ** 2, observationVariance: 0.05 ** 2, initialMean };
      const V = steadyStateVariance(params);
      const filter = kalmanLocalLevel({ ...params, initialVariance: V }, returns);
      const K = steadyStateGain(params);
      const w = exponentialWeights(K, n, persistence);
      // μ̂_{n|n} = Σ_j w_j r_{n−j} + (1 − 𝒦)((1 − 𝒦)φ)^{n−1} μ̂_{1|0}, with μ̄ = 0.
      const weighted = w.reduce((s, v, j) => s + v * returns[n - 1 - j], 0) + (1 - K) * ((1 - K) * persistence) ** (n - 1) * initialMean;
      expect(filter.at(-1)!.posteriorMean).toBeCloseTo(weighted, 12);
    }
  });
});

describe('simulateDriftingMean', () => {
  const params = { persistence: 0.97, mean: 0.005, stateVariance: 0.001 ** 2, observationVariance: 0.04 ** 2 };

  it('is seeded, draws the AR(1) state and adds noise of variance σ², within three standard errors', () => {
    const { means, returns } = simulateDriftingMean(3, params, 5000);
    expect(simulateDriftingMean(3, params, 5000).returns).toEqual(returns);
    // fitAR1 slope has standard error √((1 − φ²)/n) ≈ 0.0034.
    expect(Math.abs(fitAR1(means).phi - 0.97)).toBeLessThan(3 * Math.sqrt((1 - 0.97 ** 2) / 5000));
    // The noise variance has standard error σ² √(2/n).
    const noise = returns.map((r, t) => r - means[t]);
    expect(Math.abs(sampleVariance(noise) - 0.04 ** 2)).toBeLessThan(3 * 0.04 ** 2 * Math.sqrt(2 / 5000));
  });

  it('keeps one set of shocks across parameters and freezes the mean without state noise', () => {
    const a = simulateDriftingMean(8, params, 100);
    const b = simulateDriftingMean(8, { ...params, observationVariance: 0.02 ** 2 }, 100);
    expect(b.means).toEqual(a.means);
    b.returns.forEach((r, t) => expect(r - b.means[t]).toBeCloseTo((a.returns[t] - a.means[t]) / 2, 15));
    const frozen = simulateDriftingMean(8, { persistence: 1, stateVariance: 0, observationVariance: 0.0016, initialMean: 0.006, initialVariance: 0 }, 50);
    expect(new Set(frozen.means)).toEqual(new Set([0.006]));
  });
});
