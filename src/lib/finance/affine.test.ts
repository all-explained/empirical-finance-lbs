import { describe, expect, test } from 'vitest';
import gsw from '../../data/series/gsw-zero-coupon.json';
import { betweenDates, type Series } from '../data/series';
import { inverse, matMul } from '../math/linalg';
import { normalRng } from '../math/rng';
import { pca } from '../stats/pca';
import { forecastVAR1 } from '../stats/var';
import {
  affineLoadings, affineYields, expectedExcessReturn, invertState, modelFromShockPrices, oneFactorDefaults,
  oneFactorModel, riskNeutralYields, simulateAffine, termPremium, twoFactorDefaults, twoFactorModel,
  type AffineModel,
} from './affine';
import { gswCurve } from './bonds';

const dot = (a: readonly number[], b: readonly number[]) => a.reduce((sum, value, i) => sum + value * b[i], 0);
const matVec = (M: readonly (readonly number[])[], v: readonly number[]) => M.map((row) => dot(row, v));

/** A two-factor model with every parameter switched on, in monthly units. */
const model2: AffineModel = {
  mu: [0.0004, -0.0001],
  Phi: [[0.98, 0.01], [-0.02, 0.9]],
  Sigma: [[0.0025 ** 2, -0.3 * 0.0025 * 0.003], [-0.3 * 0.0025 * 0.003, 0.003 ** 2]],
  shortRateIntercept: 0.0002,
  shortRateLoadings: [1 / 12, 1 / 15],
  Lambda0: [-0.0009, 0.0002],
  Lambda1: [[0.01, -0.004], [0.003, 0.02]],
  pricingErrorVariance: 1e-7,
};
const x2 = [0.045, -0.006];
/** Unconditional mean (I − Φ)^{-1}μ_x of model2's state, for forecastVAR1. */
const mean2 = matVec(inverse([[1 - 0.98, -0.01], [0.02, 1 - 0.9]]), model2.mu);
const shortRate = (model: AffineModel, x: readonly number[]) => model.shortRateIntercept + dot(model.shortRateLoadings, x);

describe('affineLoadings', () => {
  test('one factor: the closed form of a Gaussian AR(1) short rate, to 1e-12', () => {
    // Scalar model: x_{t+1} = μ_x + φx_t + v_{t+1}, Var v = s², short rate y^(1)_t = −A_1 − B_1x_t, prices
    // Λ_0 + Λ_1x_t. With a = φ − Λ_1, B_n = B_1 + aB_1 + … + a^{n−1}B_1 = B_1(1 − a^n)/(1 − a). Summing the A
    // recursion, A_n = nA_1 + (μ_x − Λ_0) Σ_{m<n} B_m + ½s² Σ_{m<n} B_m², with
    //   Σ_{m<n} B_m = B_1/(1 − a) · (n − (1 − a^n)/(1 − a)),
    //   Σ_{m<n} B_m² = B_1²/(1 − a)² · (n − 2(1 − a^n)/(1 − a) + (1 − a^{2n})/(1 − a²)).
    const [mu, phi, s, A1, B1, L0, L1] = [0.0003, 0.99, 0.0025, -0.0001, -1 / 12, -0.001, 0.012];
    const model: AffineModel = {
      mu: [mu], Phi: [[phi]], Sigma: [[s * s]], shortRateIntercept: -A1, shortRateLoadings: [-B1],
      Lambda0: [L0], Lambda1: [[L1]],
    };
    const closed = (a: number, l0: number, n: number) => {
      const sumB = (B1 / (1 - a)) * (n - (1 - a ** n) / (1 - a));
      const sumB2 = (B1 ** 2 / (1 - a) ** 2) * (n - (2 * (1 - a ** n)) / (1 - a) + (1 - a ** (2 * n)) / (1 - a * a));
      return { A: n * A1 + (mu - l0) * sumB + 0.5 * s * s * sumB2, B: (B1 * (1 - a ** n)) / (1 - a) };
    };
    const { A, B, ARF, BRF } = affineLoadings(model, 360);
    expect(A[0]).toBe(0);
    expect(B[0]).toEqual([0]);
    expect(A[1]).toBe(A1);
    expect(B[1]).toEqual([B1]);
    for (const n of [1, 2, 12, 60, 120, 360]) {
      expect(A[n]).toBeCloseTo(closed(phi - L1, L0, n).A, 12);
      expect(B[n][0]).toBeCloseTo(closed(phi - L1, L0, n).B, 12);
      expect(ARF[n]).toBeCloseTo(closed(phi, 0, n).A, 12);
      expect(BRF[n][0]).toBeCloseTo(closed(phi, 0, n).B, 12);
    }
    // The yields and the term premium follow from the same closed form.
    const x = [0.05];
    const yClosed = (a: number, l0: number, n: number) => (-12 * (closed(a, l0, n).A + closed(a, l0, n).B * x[0])) / n;
    const maturities = [12, 120];
    affineYields(model, x, maturities).forEach((y, i) => expect(y).toBeCloseTo(yClosed(phi - L1, L0, maturities[i]), 12));
    riskNeutralYields(model, x, maturities).forEach((y, i) => expect(y).toBeCloseTo(yClosed(phi, 0, maturities[i]), 12));
    termPremium(model, x, maturities).forEach((tp, i) => {
      expect(tp).toBeCloseTo(yClosed(phi - L1, L0, maturities[i]) - yClosed(phi, 0, maturities[i]), 12);
    });
  });

  test('½σ²_pe enters A_n from n = 2 on, and is the same in A_n and A^RF_n', () => {
    const without = affineLoadings({ ...model2, pricingErrorVariance: 0 }, 24);
    const withError = affineLoadings(model2, 24);
    expect(withError.A[1]).toBe(-model2.shortRateIntercept);
    // Each step from n = 2 on adds ½σ²_pe, so A_n gains ½(n − 1)σ²_pe.
    expect(withError.A[24] - without.A[24]).toBeCloseTo(0.5 * 23 * 1e-7, 15);
    expect(withError.ARF[24] - without.ARF[24]).toBeCloseTo(0.5 * 23 * 1e-7, 15);
    expect(termPremium(model2, x2, [24])[0]).toBeCloseTo(termPremium({ ...model2, pricingErrorVariance: 0 }, x2, [24])[0], 15);
  });

  test('the paper form and the curriculum form give the same loadings and SDF, to 1e-12', () => {
    // Curriculum: x_{t+1} = μ_x + Φx_t + Σ_v^{1/2}ε_{t+1} (S below), prices λ_0 + λ_1x_t per unit of ε, and
    // B_{n+1}' = B_n'(Φ − Sλ_1) + B_1', A_{n+1} = A_n + B_n'(μ_x − Sλ_0) + ½B_n'SS'B_n + A_1, from A_0 = B_0 = 0.
    const S = [[0.0025, 0], [-0.0009, 0.0028]];
    const lambda0 = [-0.36, 0.1];
    const lambda1 = [[4, 1], [-2, 3]];
    const spec = {
      mu: model2.mu, Phi: model2.Phi, shockLoading: S, shortRateIntercept: model2.shortRateIntercept,
      shortRateLoadings: model2.shortRateLoadings, shockPrice0: lambda0, shockPrice1: lambda1,
    };
    const SL0 = matVec(S, lambda0);
    const SL1 = matMul(S, lambda1);
    const SS = matMul(S, [[S[0][0], S[1][0]], [S[0][1], S[1][1]]]);
    let [A, B] = [0, [0, 0]];
    const paper = affineLoadings(modelFromShockPrices(spec), 120);
    for (let n = 0; n <= 120; n++) {
      expect(paper.A[n]).toBeCloseTo(A, 12);
      paper.B[n].forEach((b, j) => expect(b).toBeCloseTo(B[j], 12));
      const nextA = A + dot(B, model2.mu.map((m, i) => m - SL0[i])) + 0.5 * dot(B, matVec(SS, B)) - spec.shortRateIntercept;
      const nextB = [0, 1].map((j) => B[0] * (model2.Phi[0][j] - SL1[0][j]) + B[1] * (model2.Phi[1][j] - SL1[1][j]) - spec.shortRateLoadings[j]);
      [A, B] = [nextA, nextB];
    }
    // The SDF's shock term: (Λ_0 + Λ_1x_t)'Σ_v^{-1}Σ_v^{1/2}ε equals λ_t'ε, and the quadratic terms agree.
    const model = modelFromShockPrices(spec);
    const eps = [0.7, -1.3];
    const Lt = model.Lambda0.map((l, i) => l + dot(model.Lambda1[i], x2));
    const lt = lambda0.map((l, i) => l + dot(lambda1[i], x2));
    const SigmaInv = inverse(model.Sigma);
    expect(dot(matVec(SigmaInv, Lt), matVec(S, eps))).toBeCloseTo(dot(lt, eps), 10);
    expect(dot(Lt, matVec(SigmaInv, Lt))).toBeCloseTo(dot(lt, lt), 10);
  });
});

describe('risk-neutral yields and the term premium', () => {
  test('with Λ_0 = Λ_1 = 0 and Σ_v → 0, every yield is the average expected short rate and tp = 0', () => {
    const model: AffineModel = {
      ...model2, Sigma: [[0, 0], [0, 0]], Lambda0: [0, 0], Lambda1: [[0, 0], [0, 0]], pricingErrorVariance: 0,
    };
    const maturities = [1, 12, 60, 120];
    const y = affineYields(model, x2, maturities);
    const expected = maturities.map((n) => {
      let [x, sum] = [x2, 0];
      for (let j = 0; j < n; j++) {
        sum += shortRate(model, x);
        x = model.mu.map((m, i) => m + dot(model.Phi[i], x));
      }
      return (12 * sum) / n;
    });
    y.forEach((yn, i) => expect(yn).toBeCloseTo(expected[i], 12));
    termPremium(model, x2, maturities).forEach((tp) => expect(tp).toBeCloseTo(0, 15));
  });

  test('the risk-neutral yield is the average of forecastVAR1 short-rate forecasts, less the Jensen term, to 1e-12', () => {
    const { BRF } = affineLoadings(model2, 120);
    for (const n of [1, 2, 12, 60, 120]) {
      let average = 0;
      for (let j = 0; j < n; j++) average += shortRate(model2, forecastVAR1({ A: model2.Phi, mean: mean2 }, x2, j)) / n;
      let jensen = 0;
      for (let j = 1; j < n; j++) jensen += (0.5 * (dot(BRF[j], matVec(model2.Sigma, BRF[j])) + 1e-7)) / n;
      expect(riskNeutralYields(model2, x2, [n])[0]).toBeCloseTo(12 * (average - jensen), 12);
    }
  });
});

describe('expectedExcessReturn', () => {
  test('equals E_t p^(n−1)_{t+1} − p^(n)_t − y^(1)_t from the loadings, to 1e-12', () => {
    const { A, B } = affineLoadings(model2, 120);
    const xNext = model2.mu.map((m, i) => m + dot(model2.Phi[i], x2));
    for (const n of [2, 3, 37, 120]) {
      const reference = A[n - 1] + dot(B[n - 1], xNext) - (A[n] + dot(B[n], x2)) - shortRate(model2, x2);
      expect(expectedExcessReturn(model2, x2, n)).toBeCloseTo(reference, 12);
    }
    expect(() => expectedExcessReturn(model2, x2, 1)).toThrow(RangeError);
  });
});

describe('simulateAffine', () => {
  const options = { maturities: [12, 60, 120] };

  test('is reproducible from its seed and starts at the unconditional mean', () => {
    const a = simulateAffine(7, model2, 240, options);
    expect(simulateAffine(7, model2, 240, options)).toEqual(a);
    expect(simulateAffine(8, model2, 240, options).x[1]).not.toEqual(a.x[1]);
    a.x[0].forEach((value, i) => expect(value).toBeCloseTo(mean2[i], 15));
    expect(a.x).toHaveLength(240);
    expect(a.yields[100]).toEqual(affineYields(model2, a.x[100], options.maturities));
    expect(a.riskNeutralYields[100]).toEqual(riskNeutralYields(model2, a.x[100], options.maturities));
    a.termPremia[100].forEach((tp, i) => expect(tp).toBeCloseTo(termPremium(model2, a.x[100], options.maturities)[i], 15));
  });

  test('with Σ_v = 0 the path is the forecastVAR1 path from the start', () => {
    const start = [0.06, 0.01];
    const path = simulateAffine(1, { ...model2, Sigma: [[0, 0], [0, 0]] }, 50, { ...options, start }).x;
    path.forEach((x, t) => {
      forecastVAR1({ A: model2.Phi, mean: mean2 }, start, t).forEach((value, i) => expect(x[i]).toBeCloseTo(value, 14));
    });
  });

  test('measurement error is i.i.d. from normalRng(seed + 1) and leaves the state alone', () => {
    const clean = simulateAffine(3, model2, 20, options);
    const noisy = simulateAffine(3, model2, 20, { ...options, measurementError: 0.0005 });
    expect(noisy.x).toEqual(clean.x);
    expect(noisy.termPremia).toEqual(clean.termPremia);
    const draw = normalRng(4);
    noisy.yields.forEach((row, t) => row.forEach((y, i) => expect(y - clean.yields[t][i]).toBeCloseTo(0.0005 * draw(), 14)));
  });
});

describe('invertState', () => {
  test('recovers the state of a simulated date from principal-component weights, to 1e-10', () => {
    const maturities = [3, 12, 24, 60, 120];
    const sim = simulateAffine(11, model2, 300, { maturities });
    const weights = pca(sim.yields).loadings.slice(0, 2);
    const inversion = invertState(model2, sim.yields[217], maturities, weights);
    expect(inversion).not.toBeNull();
    inversion!.x.forEach((value, i) => expect(value).toBeCloseTo(sim.x[217][i], 10));
  });

  test('reports the 2-norm condition number of Q\'ℬ, and null when it is singular', () => {
    // One factor, one maturity, Q = [1]: Q'ℬ is a scalar, condition number 1.
    const one = oneFactorModel();
    const y = affineYields(one, [0.04], [120]);
    const scalar = invertState(one, y, [120], [[1]]);
    expect(scalar!.x[0]).toBeCloseTo(0.04, 12);
    expect(scalar!.conditionNumber).toBeCloseTo(1, 12);
    // Two maturities with unit weights: Q'ℬ is the 2 × 2 matrix M of yield loadings, and the condition number is
    // √(s₁/s₂) with s₁, s₂ = (t ± √(t² − 4d²))/2 the eigenvalues of M'M, t = ‖M‖²_F and d = det M.
    const maturities = [12, 120];
    const { B } = affineLoadings(model2, 120);
    const M = maturities.map((n) => B[n].map((b) => (-12 * b) / n));
    const t = M.flat().reduce((sum, m) => sum + m * m, 0);
    const d = M[0][0] * M[1][1] - M[0][1] * M[1][0];
    const root = Math.sqrt(t * t - 4 * d * d);
    const inversion = invertState(model2, affineYields(model2, x2, maturities), maturities, [[1, 0], [0, 1]]);
    expect(inversion!.conditionNumber).toBeCloseTo(Math.sqrt((t + root) / (t - root)), 6);
    inversion!.x.forEach((value, i) => expect(value).toBeCloseTo(x2[i], 12));
    expect(invertState(model2, affineYields(model2, x2, maturities), maturities, [[1, 1], [1, 1]])).toBeNull();
  });
});

describe('oneFactorModel and twoFactorModel', () => {
  test('map readable parameters to the paper form', () => {
    const p = { mean: 0.04, persistence: 0.95, volatility: 0.002, priceOfRisk: -0.3, priceOfRiskSlope: 2 };
    expect(oneFactorModel(p)).toEqual({
      mu: [(1 - 0.95) * 0.04], Phi: [[0.95]], Sigma: [[0.002 ** 2]], shortRateIntercept: 0, shortRateLoadings: [1 / 12],
      Lambda0: [0.002 * -0.3], Lambda1: [[0.002 * 2]],
    });
    const q = { ...p, slopePersistence: 0.8, slopeVolatility: 0.003, correlation: -0.5 };
    const two = twoFactorModel(q);
    const cov = -0.5 * 0.002 * 0.003;
    [[0.002 ** 2, cov], [cov, 0.003 ** 2]].forEach((row, i) => row.forEach((value, j) => expect(two.Sigma[i][j]).toBeCloseTo(value, 18)));
    expect(two.mu).toEqual([(1 - 0.95) * 0.04, 0]);
    expect(two.Phi).toEqual([[0.95, 0], [0, 0.8]]);
    // Λ_0 = Σ_v^{1/2}(λ_0, 0)': the slope shock carries the price of risk through its correlation with the level shock.
    expect(two.Lambda0[0]).toBeCloseTo(0.002 * -0.3, 15);
    expect(two.Lambda0[1]).toBeCloseTo(-0.5 * 0.003 * -0.3, 15);
    expect(two.Lambda1[1]).toEqual([-0.5 * 0.003 * 2, -0.5 * 0.003 * 2]);
    // The short rate is the annualised state over 12: a 4% state is a 4% one-month yield.
    expect(affineYields(oneFactorModel(p), [0.04], [1])[0]).toBeCloseTo(0.04, 15);
    expect(affineYields(two, [0.03, 0.01], [1])[0]).toBeCloseTo(0.04, 15);
    expect(() => oneFactorModel({ persistence: 1 })).toThrow(RangeError);
    expect(() => twoFactorModel({ correlation: 1 })).toThrow(RangeError);
  });

  test('the defaults\' average curve is within 10 basis points of the mean GSW curve at 1, 5 and 10 years', () => {
    // Mean GSW curve over 1985-11 to 2026-09 (479 months): 3.500%, 4.201% and 4.799% at 1, 5 and 10 years.
    // Gaps (model − GSW, basis points): one factor −8.6, +6.2, −1.2; two factors −7.5, +2.7, −5.0.
    const curve = gswCurve(betweenDates(gsw as unknown as Series<'gsw-zero-coupon'>, '1985-11-01', '2026-09-30'));
    const years = [1, 5, 10];
    const gswMean = years.map((n) => curve.y.reduce((sum, row) => sum + row[n - 1], 0) / curve.y.length);
    expect(gswMean.map((y) => Number((100 * y).toFixed(3)))).toEqual([3.5, 4.201, 4.799]);
    const expectedGaps = { one: [-8.6, 6.2, -1.2], two: [-7.5, 2.7, -5.0] };
    for (const [name, model] of [['one', oneFactorModel()], ['two', twoFactorModel()]] as const) {
      // The average curve is the curve at the mean state, since yields are affine in the state.
      const xbar = model.mu.map((m, i) => m / (1 - model.Phi[i][i]));
      const gaps = affineYields(model, xbar, years.map((n) => 12 * n)).map((y, i) => 1e4 * (y - gswMean[i]));
      gaps.forEach((gap, i) => {
        expect(Math.abs(gap)).toBeLessThan(10);
        expect(gap).toBeCloseTo(expectedGaps[name][i], 1);
      });
    }
    expect(oneFactorModel()).toEqual(oneFactorModel(oneFactorDefaults));
    expect(twoFactorModel()).toEqual(twoFactorModel(twoFactorDefaults));
  });
});
