import { describe, expect, it } from 'vitest';
import { betweenDates, loadSeries } from '../data/series';
import { inverse, matMul, solve, transpose } from '../math/linalg';
import { ols } from '../stats/ols';
import { ff25Returns } from '../stats/pca';
import {
  asymptoticR2, crossValidatedPenalty, inSampleTest, martinNagelEconomy, oosRiskPremiumEstimate, outOfSampleTest,
  portfolioPanel, r2Curve, r2CurveDraws, shrinkageMatrix,
} from './bigDataLearning';

const ff25 = betweenDates(await loadSeries('ff25-size-bm-monthly'), '1926-07-01', '2026-08-01');

const dot = (a: readonly number[], b: readonly number[]) => a.reduce((sum, value, i) => sum + value * b[i], 0);
const mean = (values: readonly number[]) => values.reduce((sum, value) => sum + value, 0) / values.length;
const standardError = (values: readonly number[]) => {
  const m = mean(values);
  return Math.sqrt(values.reduce((sum, value) => sum + (value - m) ** 2, 0) / (values.length - 1) / values.length);
};
const range = (n: number) => Array.from({ length: n }, (_, i) => i);
const maxAbsDiff = (A: readonly (readonly number[])[], B: readonly (readonly number[])[]) =>
  Math.max(...A.flatMap((row, i) => row.map((value, j) => Math.abs(value - B[i][j]))));

// μ_ζ and σ²_ζ by midpoint quadrature over the Marchenko–Pastur density of (1/N)X'X with ratio ψ,
// √((b - ℓ)(ℓ - a))/(2πψℓ) on [a, b] = [(1 - √ψ)², (1 + √ψ)²], after ℓ = (a + b)/2 - (b - a)/2 cos φ.
function marchenkoPasturMoments(psi: number, theta: number, t: number) {
  const [a, b] = [(1 - Math.sqrt(psi)) ** 2, (1 + Math.sqrt(psi)) ** 2];
  const nodes = 200000;
  let [mass, first, second] = [0, 0, 0];
  for (let k = 0; k < nodes; k++) {
    const phi = (Math.PI * (k + 0.5)) / nodes;
    const ell = (a + b) / 2 - ((b - a) / 2) * Math.cos(phi);
    const weight = (Math.sqrt((b - ell) * (ell - a)) / (2 * Math.PI * psi * ell)) * ((b - a) / 2) * Math.sin(phi) * (Math.PI / nodes);
    const zeta = 1 + 1 / (t + psi / (theta * ell));
    [mass, first, second] = [mass + weight, first + weight * zeta, second + weight * zeta * zeta];
  }
  return { mass, mean: first, variance: second - first * first };
}

describe('martinNagelEconomy', () => {
  const economy = martinNagelEconomy(11, { N: 40, J: 12, theta: 1.5, periods: 3, priorScale: 0.8 });
  const { N, J, X, gram, g, growth, posteriorMean, returns, parts } = economy;
  const meanGrowth = (s: number) => range(N).map((i) => mean(growth.slice(0, s).map((dy) => dy[i])));

  it('normalises X so that tr X\'X = NJ (eq. 1) and builds Δy_s = Xg + e_s', () => {
    expect(gram.reduce((sum, row, j) => sum + row[j], 0)).toBeCloseTo(N * J, 9);
    expect(maxAbsDiff(gram, matMul(transpose(X), X))).toBe(0);
    expect(growth).toHaveLength(4);
    // r_{t+1} = Δy_{t+1} - Xg̃_t, so Δy_{t+1} - Xg = r_{t+1} - X(g - g̃_t) is the shock e_{t+1}.
    const shock = growth[3].map((value, i) => value - dot(X[i], g));
    expect(maxAbsDiff([shock], [parts.shock])).toBeLessThan(1e-12);
  });

  it('gives the posterior mean of eq. (2) as the ridge solve with penalty J/(θt), eq. (6), with priorScale 0.8, to 1e-10', () => {
    const penalty = J / (0.8 * 1.5 * 3);
    const ridge = solve(gram.map((row, i) => row.map((value, j) => value + (i === j ? penalty : 0))), transpose(X).map((column) => dot(column, meanGrowth(3))));
    expect(maxAbsDiff([posteriorMean], [ridge])).toBeLessThan(1e-10);
    // V_t = ((J/θ)I + tX'X)⁻¹, with θ read as priorScale · θ = 0.8 × 1.5 throughout.
    const precision = gram.map((row, i) => row.map((value, j) => 3 * value + (i === j ? J / (0.8 * 1.5) : 0)));
    expect(maxAbsDiff(economy.posteriorCovariance, inverse(precision))).toBeLessThan(1e-10);
  });

  it('prices each return with the posterior of its own date, and splits r_{t+1} into the three parts of eq. (8)', () => {
    // r_1 is priced with the prior mean 0; r_3 with g̃_2 = (X'X + J/(2θ) I)⁻¹X'ȳ_2.
    expect(maxAbsDiff([returns[0]], [growth[0]])).toBe(0);
    const earlier = solve(gram.map((row, i) => row.map((value, j) => value + (i === j ? J / (0.8 * 1.5 * 2) : 0))), transpose(X).map((column) => dot(column, meanGrowth(2))));
    expect(maxAbsDiff([returns[2]], [growth[2].map((value, i) => value - dot(X[i], earlier))])).toBeLessThan(1e-10);
    const sum = parts.underReaction.map((value, i) => value + parts.noise[i] + parts.shock[i]);
    expect(maxAbsDiff([sum], [returns[3]])).toBeLessThan(1e-10);
    // P_t = y_t + Xg̃_t, with y_3 = Δy_1 + Δy_2 + Δy_3.
    const prices = range(N).map((i) => growth[0][i] + growth[1][i] + growth[2][i] + dot(X[i], posteriorMean));
    expect(maxAbsDiff([economy.prices], [prices])).toBeLessThan(1e-12);
  });

  it('has expected realised returns of zero across draws of g, within three standard errors (Proposition 2)', () => {
    // For each of 400 seeded economies (N = 30, J = 10, t = 2): the mean of r_{t+1} across assets, of r_{t+1}'x_1/N,
    // and of each part of eq. (8). All have expectation zero.
    const draws = range(400).map((d) => martinNagelEconomy(1000 + d, { N: 30, J: 10, theta: 1, periods: 2 }));
    const statistics = [
      draws.map((e) => mean(e.returns[2])),
      draws.map((e) => dot(e.returns[2], e.X.map((row) => row[0])) / e.N),
      draws.map((e) => mean(e.parts.underReaction)),
      draws.map((e) => mean(e.parts.noise)),
    ];
    for (const values of statistics) expect(Math.abs(mean(values))).toBeLessThan(3 * standardError(values));
  });

  it('rejects J ≥ N and non-positive parameters', () => {
    expect(() => martinNagelEconomy(1, { N: 10, J: 10, theta: 1, periods: 1 })).toThrow(RangeError);
    expect(() => martinNagelEconomy(1, { N: 10, J: 3, theta: 0, periods: 1 })).toThrow(RangeError);
    expect(() => martinNagelEconomy(1, { N: 10, J: 3, theta: 1, periods: 0 })).toThrow(RangeError);
  });
});

describe('shrinkageMatrix', () => {
  const economy = martinNagelEconomy(5, { N: 60, J: 15, theta: 1, periods: 2 });
  const { N, J, X, gram, growth } = economy;

  it('builds Ψ_t from the eigendecomposition of eq. (4); eq. (7) equals (X\'X + (J/θt) I)⁻¹X\'X to 1e-10', () => {
    const { matrix, eigenvalues, factors } = shrinkageMatrix(economy);
    expect(mean(eigenvalues)).toBeCloseTo(1, 12); // eq. (5)
    const direct = matMul(inverse(gram.map((row, i) => row.map((value, j) => value + (i === j ? J / 2 : 0)))), gram);
    expect(maxAbsDiff(matrix, direct)).toBeLessThan(1e-10);
    factors.forEach((f, j) => expect(f).toBeCloseTo(eigenvalues[j] / (eigenvalues[j] + J / (N * 2)), 14));
  });

  it('shrinks the OLS fit along the principal components: g̃_t = Ψ_t(X\'X)⁻¹X\'ȳ_t (eq. 6), to 1e-10', () => {
    const meanGrowth = range(N).map((i) => (growth[0][i] + growth[1][i]) / 2);
    const olsSlopes = solve(gram, transpose(X).map((column) => dot(column, meanGrowth)));
    const shrunk = shrinkageMatrix(economy).matrix.map((row) => dot(row, olsSlopes));
    expect(maxAbsDiff([shrunk], [economy.posteriorMean])).toBeLessThan(1e-10);
    // After one period the shrinkage is stronger: every factor is smaller.
    const [one, two] = [shrinkageMatrix(economy, 1).factors, shrinkageMatrix(economy, 2).factors];
    one.forEach((f, j) => expect(f).toBeLessThan(two[j]));
  });
});

describe('asymptoticR2', () => {
  it('matches the Marchenko–Pastur moments of ζ_{j,t} (eqs. 17–18) to 1e-9', () => {
    for (const [psi, theta, t] of [[0.3, 1, 1], [0.7, 2, 3], [0.1, 1, 4]]) {
      const reference = marchenkoPasturMoments(psi, theta, t);
      const result = asymptoticR2(psi, theta, t);
      expect(reference.mass).toBeCloseTo(1, 10);
      expect(result.zetaMean).toBeCloseTo(reference.mean, 9);
      expect(result.zetaVariance).toBeCloseTo(reference.variance, 9);
    }
  });

  it('gives the adjusted R² of Figure 3a: 0.27 at J = 900, T = 1 and 0.125 at T = 4, read off the figure ± 0.01', () => {
    expect(asymptoticR2(0.9, 1, 1).adjustedR2).toBeCloseTo(0.2703, 4);
    expect(Math.abs(asymptoticR2(0.9, 1, 1).adjustedR2 - 0.27)).toBeLessThan(0.01);
    expect(Math.abs(asymptoticR2(0.9, 1, 4).adjustedR2 - 0.125)).toBeLessThan(0.01);
    expect(Math.abs(asymptoticR2(0.1, 1, 1).adjustedR2 - 0.08)).toBeLessThan(0.01);
    // In-sample R² = ψμ/(1 + ψ(μ - 1)), with μ = 1.411556 at ψ = 0.9, θ = 1, t = 1 by hand from eq. (17).
    const a = asymptoticR2(0.9, 1, 1);
    expect(a.zetaMean).toBeCloseTo(1 + (2.8 - Math.sqrt(2.8 ** 2 - 3.6)) / 1.8, 12);
    expect(a.inSampleR2).toBeCloseTo((0.9 * a.zetaMean) / (1 + 0.9 * (a.zetaMean - 1)), 12);
    expect(a.inSampleReturn).toBeCloseTo(0.9 * a.zetaMean, 12);
    expect([a.outOfSampleR2, a.outOfSampleReturn]).toEqual([0, 0]);
  });

  it('gives the rejection rate of eq. (16): above 0.015 for ψ > 0.4 at θ = t = 1 (p. 162)', () => {
    expect(asymptoticR2(0.4, 1, 1).rejectionRate).toBeGreaterThan(0.015);
    expect(asymptoticR2(0.35, 1, 1).rejectionRate).toBeLessThan(0.015);
    for (const psi of [0.5, 0.7, 0.9]) expect(asymptoticR2(psi, 1, 1).rejectionRate).toBeGreaterThan(0.015);
    // The rate is the Gaussian exponent of eq. (15): x²/(2N), with x = (μ_ζ - 1)√(J/2)/√(μ_ζ² + σ²_ζ) at J = ψN.
    const { zetaMean, zetaVariance, rejectionRate } = asymptoticR2(0.5, 1, 1);
    const x = ((zetaMean - 1) * Math.sqrt(500 / 2)) / Math.sqrt(zetaMean ** 2 + zetaVariance);
    expect(rejectionRate).toBeCloseTo((x * x) / (2 * 1000), 14);
  });

  it('rejects ψ outside (0, 1)', () => {
    expect(() => asymptoticR2(1, 1, 1)).toThrow(RangeError);
    expect(() => asymptoticR2(0, 1, 1)).toThrow(RangeError);
  });
});

describe('inSampleTest and outOfSampleTest', () => {
  it('equal OLS without an intercept on a small economy (eq. 9)', () => {
    const economy = martinNagelEconomy(3, { N: 50, J: 8, theta: 1, periods: 1 });
    const r = economy.returns[1];
    const reference = ols(r, transpose(economy.X), { intercept: false });
    const test = inSampleTest(economy);
    expect(maxAbsDiff([test.slopes], [reference.coefficients])).toBeLessThan(1e-10);
    expect(test.r2).toBeCloseTo(reference.r2, 12);
    expect(test.adjustedR2).toBeCloseTo(1 - ((1 - reference.r2) * 50) / 42, 12);
    expect(test.portfolioReturn).toBeCloseTo(dot(reference.fitted, reference.fitted) / 50, 12);
    const rss = dot(reference.residuals, reference.residuals);
    expect(test.fStatistic).toBeCloseTo(((dot(r, r) - rss) / 8) / (rss / 42), 10);
    expect(test.scaledWald).toBeCloseTo((dot(reference.fitted, reference.fitted) - 8) / 4, 10);
    const previous = ols(economy.returns[0], transpose(economy.X), { intercept: false });
    const oos = outOfSampleTest(economy);
    expect(maxAbsDiff([oos.slopes], [previous.coefficients])).toBeLessThan(1e-10);
    expect(oos.portfolioReturn).toBeCloseTo(dot(r, previous.fitted) / 50, 12);
    expect(oos.r2).toBeCloseTo(dot(r, previous.fitted) / dot(r, r), 12);
  });

  // N = 1000, θ = 1, t = 1, as in Figure 3 (p. 166). The standard deviation of one draw, measured once on 30, 6 and 4
  // draws at J/N = 0.1, 0.5, 0.9: R² 0.021, 0.020, 0.0043; adjusted R² 0.023, 0.040, 0.043; r_IS 0.030, 0.074, 0.051;
  // R²_OOS 0.036, 0.034, 0.035. Each band is three standard errors of the mean of the draws used here (20, 4 and 2,
  // about 20 s in all).
  it.each([
    { psi: 0.1, draws: 20, sd: [0.021, 0.023, 0.030, 0.036] },
    { psi: 0.5, draws: 4, sd: [0.020, 0.040, 0.074, 0.034] },
    { psi: 0.9, draws: 2, sd: [0.0043, 0.043, 0.051, 0.035] },
  ])('at N = 1000 and J/N = $psi match asymptoticR2', ({ psi, draws, sd }) => {
    const N = 1000;
    const limit = asymptoticR2(psi, 1, 1);
    const results = range(draws).map((d) => {
      const economy = martinNagelEconomy(500 + d, { N, J: psi * N, theta: 1, periods: 1 });
      return { inSample: inSampleTest(economy), outOfSample: outOfSampleTest(economy) };
    });
    const band = sd.map((value) => (3 * value) / Math.sqrt(draws));
    expect(Math.abs(mean(results.map((r) => r.inSample.r2)) - limit.inSampleR2)).toBeLessThan(band[0]);
    expect(Math.abs(mean(results.map((r) => r.inSample.adjustedR2)) - limit.adjustedR2)).toBeLessThan(band[1]);
    expect(Math.abs(mean(results.map((r) => r.inSample.portfolioReturn)) - limit.inSampleReturn)).toBeLessThan(band[2]);
    expect(Math.abs(mean(results.map((r) => r.outOfSample.r2)) - limit.outOfSampleR2)).toBeLessThan(band[3]);
    // Proposition 4: from J/N = 0.5 on, the test of eq. (13), T_re > 1.645, rejects in every draw. The F-test also
    // rejects at J/N = 0.5; at 0.9 it estimates the variance from only N - J = 100 residuals (footnote 5), which
    // costs it power: one draw has p = 0.065.
    if (psi >= 0.5) results.forEach((r) => expect(r.inSample.scaledWald).toBeGreaterThan(5));
    if (psi === 0.5) results.forEach((r) => expect(r.inSample.pValue).toBeLessThan(1e-6));
  }, 120000);

  it('rejects at the rate of Propositions 3–4 at N = 1000, J = 100, t = 4, within 0.15 (60 draws)', () => {
    // Prediction 1 - Φ((1.645 - (μ_ζ - 1)√(J/2))/√(μ_ζ² + σ²_ζ)) = 0.524; Figure 3b reads about 0.5 at J = 100, T = 4.
    // 60 draws give a standard error of about 0.065, so the band is about 2.3 standard errors.
    const predicted = asymptoticR2(0.1, 1, 4).rejectionProbability;
    expect(predicted).toBeCloseTo(0.524, 3);
    const rejections = range(60).map((d) => Number(inSampleTest(martinNagelEconomy(100 + d, { N: 1000, J: 100, theta: 1, periods: 4 })).pValue < 0.05));
    expect(Math.abs(mean(rejections) - predicted)).toBeLessThan(0.15);
  }, 60000);
});

describe('r2Curve', () => {
  it('matches asymptoticR2 at N = 1000, J = 100, for t = 1, 2, 4, within 0.006', () => {
    for (const t of [1, 2, 4]) {
      const curve = r2Curve(3, { N: 1000, theta: 1, periods: t }, [100], 1);
      const limit = asymptoticR2(0.1, 1, t);
      expect(Math.abs(curve.inSample[0] - limit.inSampleR2)).toBeLessThan(0.006);
      expect(Math.abs(curve.adjustedInSample[0] - limit.adjustedR2)).toBeLessThan(0.006);
      expect(Math.abs(curve.outOfSample[0])).toBeLessThan(0.006);
    }
  });

  it('has out-of-sample R² that averages zero over seeds with the correct prior, within three standard errors', () => {
    // 20 seeds × r2CurveDraws draws at N = 100, J = 50.
    const values = range(20).map((seed) => r2Curve(seed, { N: 100, theta: 1, periods: 2 }, [50], 1).outOfSample[0]);
    expect(Math.abs(mean(values))).toBeLessThan(3 * standardError(values));
  });

  it('agrees with the literal economy (pooled over 300 draws) within 0.03, with too tight a prior', () => {
    // N = 40, J = 20, θ = 1, t = 2 and prior scale 0.3: investors shrink too much, so R²_OOS > 0 (Section 6).
    const options = { N: 40, J: 20, theta: 1, periods: 2, priorScale: 0.3 };
    let [explained, captured, total] = [0, 0, 0];
    for (let d = 0; d < 300; d++) {
      const economy = martinNagelEconomy(2000 + d, options);
      const r = economy.returns[2];
      explained += inSampleTest(economy).r2 * dot(r, r);
      captured += outOfSampleTest(economy).r2 * dot(r, r);
      total += dot(r, r);
    }
    const curves = range(8).map((seed) => r2Curve(seed, { N: 40, theta: 1, periods: 2 }, [20], 0.3));
    expect(Math.abs(mean(curves.map((c) => c.inSample[0])) - explained / total)).toBeLessThan(0.03);
    expect(Math.abs(mean(curves.map((c) => c.outOfSample[0])) - captured / total)).toBeLessThan(0.03);
    expect(captured / total).toBeGreaterThan(0.05);
  });

  it('returns one point per J, pooled over r2CurveDraws draws, and rejects J ≥ N', () => {
    const curve = r2Curve(1, { N: 30, theta: 1, periods: 1 }, [5, 10, 20], 1);
    expect(r2CurveDraws).toBe(40);
    expect(curve.psi).toEqual([5 / 30, 10 / 30, 20 / 30]);
    expect(curve.inSample).toHaveLength(3);
    curve.inSample.forEach((r2, i) => expect(curve.adjustedInSample[i]).toBeCloseTo(1 - ((1 - r2) * 30) / (30 - curve.J[i]), 12));
    expect(() => r2Curve(1, { N: 30, theta: 1, periods: 1 }, [30], 1)).toThrow(RangeError);
  });
});

describe('oosRiskPremiumEstimate and crossValidatedPenalty', () => {
  // 300 seeded economies, N = 100, J = 40, t = 2, with premia λ_j = 0.5/√J, so λ'X'Xλ/N is about 0.25.
  const J = 40;
  const lambda = new Array<number>(J).fill(0.5 / Math.sqrt(J));
  const economies = range(300).map((d) => martinNagelEconomy(3000 + d, { N: 100, J, theta: 1, periods: 2 }));

  it('recovers λ\'X\'Xλ/N from out-of-sample returns on average (eq. 21), within three standard errors', () => {
    const estimates = economies.map((e) => oosRiskPremiumEstimate(e, lambda));
    estimates.forEach((r, d) => expect(r.premium).toBeCloseTo(dot(lambda, economies[d].gram.map((row) => dot(row, lambda))) / 100, 12));
    const errors = estimates.map((r) => r.estimate - r.premium);
    expect(Math.abs(mean(errors))).toBeLessThan(3 * standardError(errors));
    // In sample, the learning-induced fit adds E r_IS = ψμ_ζ = 0.555 at ψ = 0.4, t = 2, within three standard errors.
    const excess = estimates.map((r) => r.inSample - r.premium);
    expect(Math.abs(mean(excess) - asymptoticR2(0.4, 1, 2).inSampleReturn)).toBeLessThan(3 * standardError(excess));
  });

  it('chooses ξ so that r_CV equals r_OOS (eq. 26) to 1e-12, and both recover the premium on average', () => {
    const results = economies.map((e) => ({ cv: crossValidatedPenalty(e, lambda), premium: oosRiskPremiumEstimate(e, lambda).premium }));
    results.forEach(({ cv }) => {
      if (cv.shrinkage > 0) expect(cv.cvReturn).toBeCloseTo(cv.oosReturn, 12);
      if (cv.shrinkage > 0) expect(cv.penalty).toBeCloseTo(1 / cv.shrinkage - 1, 12);
    });
    const errors = results.map(({ cv, premium }) => cv.cvReturn - premium);
    expect(Math.abs(mean(errors))).toBeLessThan(3 * standardError(errors));
    // The in-sample fit overstates the premium, so cross-validation shrinks: 1/(1 + ξ*) is well below 1.
    expect(mean(results.map(({ cv }) => cv.shrinkage))).toBeLessThan(0.5);
  });

  it('shrinks to zero on returns with no premia, on average', () => {
    const shrinkage = economies.slice(0, 100).map((e) => crossValidatedPenalty(e).shrinkage);
    expect(mean(shrinkage)).toBeLessThan(0.1);
    expect(() => oosRiskPremiumEstimate(economies[0], [1])).toThrow(RangeError);
  });
});

describe('portfolioPanel', () => {
  // Pinned on ff25-size-bm-monthly sliced at 2026-08: months 1936-08 to 2026-08 (every J predicts the same months,
  // after 121 months of lags), out-of-sample from 1956-08, after the first 240-month window.
  it.each([
    [1, 0.0016266474017, 0.0017996318683, 0.3162277660168],
    [12, 0.0054982181246, 0.0047355497244, 0.5623413251903],
    [60, 0.0171692730904, 0.0052317486208, 1.7782794100390],
    [120, 0.0307728241739, 0.0109986140578, 1.7782794100390],
  ])('pins in-sample and out-of-sample R² at J = %i', (J, inSample, outOfSample, penalty) => {
    const panel = portfolioPanel(ff25, J);
    expect(panel.inSampleR2).toBeCloseTo(inSample, 10);
    expect(panel.outOfSampleR2).toBeCloseTo(outOfSample, 10);
    expect(panel.penalty).toBeCloseTo(penalty, 10);
    expect([panel.start, panel.end, panel.outOfSampleStart, panel.observations]).toEqual(['1936-08-01', '2026-08-01', '1956-08-01', 27025]);
  }, 30000);

  it('at J = 1 equals the uncentered R² of one standardised lag-2 return, (Σxy)²/(Σx²Σy²)', () => {
    const { X: returns } = ff25Returns(ff25);
    const centre = (row: readonly number[]) => row.map((value) => value - mean(row));
    const standardised = (row: readonly number[]) => {
      const c = centre(row);
      return c.map((value) => value / Math.sqrt(dot(c, c) / c.length));
    };
    let [xy, xx, yy] = [0, 0, 0];
    for (let m = 121; m < returns.length; m++) {
      const [x, y] = [standardised(returns[m - 2]), centre(returns[m])];
      [xy, xx, yy] = [xy + dot(x, y), xx + dot(x, x), yy + dot(y, y)];
    }
    expect(portfolioPanel(ff25, 1).inSampleR2).toBeCloseTo((xy * xy) / (xx * yy), 12);
  });

  it('adds squared returns as J more predictors, which cannot lower the in-sample R²', () => {
    const [plain, squared] = [portfolioPanel(ff25, 3), portfolioPanel(ff25, 3, { squared: true })];
    expect(squared.predictors).toBe(6);
    expect(squared.inSampleR2).toBeGreaterThan(plain.inSampleR2);
    expect(() => portfolioPanel(ff25, 130)).toThrow(RangeError);
  });
});
