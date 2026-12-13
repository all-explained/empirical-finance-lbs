import { describe, expect, it } from 'vitest';
import {
  crossProducts, deviationSums, lineThroughMeans, noiseLevels, rSquaredParts, slopeAndIntercept, slopeWeights, topWeightShare,
  tStatistic,
} from './leastSquares';
import { ols } from './ols';

// Hand-worked sample: x̄ = 2.5, ȳ = 2.75, S_xx = 5, S_xy = 5.5, S_yy = 8.75, so b̂ = 1.1 and â = 0.
// Residuals y − 1.1x are −0.1, 0.8, −1.3, 0.6, with SSE = 2.7 and Σ(x − x̄)²ε̂² = 1.415.
const x = [1, 2, 3, 4];
const y = [1, 3, 2, 5];

describe('one-regressor least squares by hand', () => {
  it('computes the means and the three deviation sums', () => {
    expect(deviationSums(x, y)).toEqual({ xBar: 2.5, yBar: 2.75, sxx: 5, sxy: 5.5, syy: 8.75 });
  });

  it('gives slope S_xy/S_xx and the intercept through the means', () => {
    const { slope, intercept } = slopeAndIntercept(x, y);
    expect(slope).toBeCloseTo(1.1, 12);
    expect(intercept).toBeCloseTo(0, 12);
  });

  it('puts every line through the point of means and sums its squared residuals', () => {
    const flat = lineThroughMeans(x, y, 0);
    expect(flat.a).toBe(2.75);
    expect(flat.sse).toBeCloseTo(8.75, 12);
    const best = lineThroughMeans(x, y, 1.1);
    best.residuals.forEach((e, t) => expect(e).toBeCloseTo([-0.1, 0.8, -1.3, 0.6][t], 12));
    expect(best.sse).toBeCloseTo(2.7, 12);
    // The slope minimises the profile: any other slope gives a larger sum.
    expect(lineThroughMeans(x, y, 1.0).sse).toBeGreaterThan(best.sse);
    expect(lineThroughMeans(x, y, 1.2).sse).toBeGreaterThan(best.sse);
  });

  it('splits S_xy into signed rectangles and gives the error weights', () => {
    expect(crossProducts(x, y)).toEqual([2.625, -0.125, -0.375, 3.375]);
    slopeWeights(x).forEach((w, t) => expect(w).toBeCloseTo([-0.3, -0.1, 0.1, 0.3][t], 12));
  });

  it('measures how much of the weight the far months carry', () => {
    // Squared weights 0.09, 0.01, 0.01, 0.09 sum to 0.2: the top quarter (one month) carries 0.09/0.2.
    expect(topWeightShare(slopeWeights(x), 0.25)).toBeCloseTo(0.45, 12);
    expect(topWeightShare(slopeWeights(x), 0.5)).toBeCloseTo(0.9, 12);
    expect(topWeightShare(slopeWeights(x), 1)).toBeCloseTo(1, 12);
    expect(() => topWeightShare([1], 0)).toThrow(RangeError);
  });

  it('computes both noise levels and standard errors', () => {
    const { residuals } = lineThroughMeans(x, y, 1.1);
    const n = noiseLevels(x, residuals);
    expect(n.classical).toBeCloseTo(Math.sqrt(1.35), 12);
    expect(n.white).toBeCloseTo(Math.sqrt(1.415 / 5), 12);
    expect(n.seClassical).toBeCloseTo(Math.sqrt(1.35 / 5), 12);
    expect(n.seWhite).toBeCloseTo(Math.sqrt(1.415) / 5, 12);
    expect(n.ratio).toBeCloseTo(n.seWhite / n.seClassical, 12);
  });

  it('computes R² from SSE and SST', () => {
    const parts = rSquaredParts(x, y);
    expect(parts.sst).toBeCloseTo(8.75, 12);
    expect(parts.sse).toBeCloseTo(2.7, 12);
    expect(parts.explained).toBeCloseTo(1.1 ** 2 * 5, 12);
    expect(parts.r2).toBeCloseTo(1 - 2.7 / 8.75, 12);
  });

  it('measures a t-statistic in standard errors', () => {
    expect(tStatistic(0.8, 1, 0.1)).toBeCloseTo(-2, 12);
    expect(() => tStatistic(1, 0, 0)).toThrow(RangeError);
  });

  it('rejects samples it cannot fit', () => {
    expect(() => deviationSums([1, 2], [1, 2])).toThrow(RangeError);
    expect(() => deviationSums([1, 1, 1], [1, 2, 3])).toThrow(RangeError);
    expect(() => deviationSums([1, 2, 3], [1, 2])).toThrow(RangeError);
  });
});

describe('agreement with the general estimator', () => {
  // A sample whose noise grows with |x|, so White and classical standard errors differ.
  const xs = Array.from({ length: 40 }, (_, t) => Math.sin(t * 1.7) * 3 + t / 20);
  const ys = xs.map((v, t) => 0.4 + 1.3 * v + Math.cos(t * 2.3) * (0.2 + Math.abs(v)));

  it('matches ols() slope, intercept, standard errors and R²', () => {
    const classical = ols(ys, [xs]);
    const white = ols(ys, [xs], { errors: 'white' });
    const { slope, intercept } = slopeAndIntercept(xs, ys);
    expect(slope).toBeCloseTo(classical.coefficients[1], 12);
    expect(intercept).toBeCloseTo(classical.coefficients[0], 12);
    const n = noiseLevels(xs, classical.residuals);
    expect(n.seClassical).toBeCloseTo(classical.standardErrors[1], 12);
    expect(n.seWhite).toBeCloseTo(white.standardErrors[1], 12);
    expect(rSquaredParts(xs, ys).r2).toBeCloseTo(classical.r2, 12);
  });
});
