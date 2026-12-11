import { describe, expect, it } from 'vitest';
import { inverse, matMul, transpose } from '../math/linalg';
import { mulberry32, normalRng } from '../math/rng';
import { ols } from './ols';
import { bandwidthPath, binnedCounts, binnedMeans, fuzzyRD, localPolynomial, sharpRD, type RDKernel } from './rd';

const cutoff = 1000;

/** 400 ranks from 801 to 1200 with a curved trend, a jump of 0.05 for members and heteroskedastic noise. */
function sample() {
  const z = normalRng(3);
  const u = mulberry32(4);
  const x = Array.from({ length: 400 }, (_, i) => 801 + i);
  const side = x.map((value) => (value > cutoff ? 1 : 0));
  const d = side.map((s) => (u() < (s ? 0.9 : 0.1) ? 1 : 0));
  const y = x.map((value, i) => 0.01 - 0.0001 * (value - cutoff) + 2e-7 * (value - cutoff) ** 2 + 0.05 * d[i]
    + (0.05 + 0.0001 * Math.abs(value - cutoff)) * z());
  return { x, y, d, side };
}

/** Weighted 2SLS by hand: β = (Z'KX)⁻¹Z'Ky and the HC0 sandwich (Z'KX)⁻¹(Σ k_i² u_i² z_i z_i')(X'KZ)⁻¹. */
function twoStageLeastSquares(
  y: number[], X: number[][], Z: number[][], k: number[],
): { beta: number[]; covariance: number[][] } {
  const ZkX = matMul(transpose(Z.map((row, i) => row.map((value) => value * k[i]))), X);
  const Zky = matMul(transpose(Z.map((row, i) => row.map((value) => value * k[i]))), y.map((value) => [value]));
  const bread = inverse(ZkX);
  const beta = matMul(bread, Zky).map((row) => row[0]);
  const u = y.map((value, i) => value - X[i].reduce((sum, entry, j) => sum + entry * beta[j], 0));
  const meat = matMul(transpose(Z.map((row, i) => row.map((value) => value * k[i] * u[i]))),
    Z.map((row, i) => row.map((value) => value * k[i] * u[i])));
  return { beta, covariance: matMul(matMul(bread, meat), transpose(bread)) };
}

function weight(distance: number, bandwidth: number, kernel: RDKernel): number {
  const v = Math.abs(distance) / bandwidth;
  return kernel === 'uniform' ? Number(v <= 1) : Math.max(0, 1 - v);
}

describe('localPolynomial', () => {
  it('equals ols on each side with order 1 and a uniform kernel, to 1e-12', () => {
    const { x, y } = sample();
    const fit = localPolynomial(x, y, cutoff, 100, 1, 'uniform');
    const left = x.map((value, i) => ({ value, y: y[i] })).filter(({ value }) => value <= cutoff && value >= cutoff - 100);
    const right = x.map((value, i) => ({ value, y: y[i] })).filter(({ value }) => value > cutoff && value <= cutoff + 100);
    for (const [side, rows] of [[fit.left, left], [fit.right, right]] as const) {
      const reference = ols(rows.map((row) => row.y), [rows.map((row) => row.value - cutoff)], { errors: 'white' });
      expect(side.nobs).toBe(rows.length);
      side.coefficients.forEach((value, j) => expect(value).toBeCloseTo(reference.coefficients[j], 12));
      expect(side.limit).toBeCloseTo(reference.coefficients[0], 12);
      expect(side.standardError).toBeCloseTo(reference.standardErrors[0], 12);
    }
    expect(fit.left.nobs).toBe(101);
    expect(fit.right.nobs).toBe(100);
  });

  it('equals weighted least squares by hand with a triangular kernel and order 2, to 1e-10', () => {
    const { x, y } = sample();
    const fit = localPolynomial(x, y, cutoff, 150, 2, 'triangular');
    for (const [side, right] of [[fit.left, false], [fit.right, true]] as const) {
      const rows = x.map((value, i) => ({ value, y: y[i], k: weight(value - cutoff, 150, 'triangular') }))
        .filter((row) => row.k > 0 && (row.value > cutoff) === right);
      const X = rows.map((row) => [1, row.value - cutoff, (row.value - cutoff) ** 2]);
      const { beta, covariance } = twoStageLeastSquares(rows.map((row) => row.y), X, X, rows.map((row) => row.k));
      side.coefficients.forEach((value, j) => expect(value).toBeCloseTo(beta[j], 10));
      expect(side.standardError).toBeCloseTo(Math.sqrt(covariance[0][0]), 10);
      expect(side.nobs).toBe(right ? 149 : 150);
    }
  });

  it('rejects a bad order, kernel or bandwidth and a side with too few observations', () => {
    const { x, y } = sample();
    expect(() => localPolynomial(x, y, cutoff, 100, 3 as 1)).toThrow(RangeError);
    expect(() => localPolynomial(x, y, cutoff, 100, 1, 'epanechnikov' as RDKernel)).toThrow(RangeError);
    expect(() => localPolynomial(x, y, cutoff, 0)).toThrow(RangeError);
    expect(() => localPolynomial(x, y, cutoff, 1, 1)).toThrow(RangeError);
  });
});

describe('sharpRD', () => {
  it('recovers a planted jump of 0.05 on an exactly linear trend, to 1e-10', () => {
    const x = Array.from({ length: 601 }, (_, i) => 700 + i);
    const y = x.map((value) => 0.02 - 0.0003 * (value - cutoff) + (value > cutoff ? 0.05 : 0));
    for (const order of [1, 2] as const) {
      for (const kernel of ['uniform', 'triangular'] as const) {
        expect(sharpRD(x, y, cutoff, 100, order, kernel).estimate).toBeCloseTo(0.05, 10);
      }
    }
  });

  it('equals the side indicator of one pooled regression with interacted slopes, White SE, to 1e-12', () => {
    const { x, y, side } = sample();
    const keep = x.map((value) => Math.abs(value - cutoff) <= 100);
    const pick = (values: number[]) => values.filter((_, i) => keep[i]);
    const distance = pick(x.map((value) => value - cutoff));
    const s = pick(side);
    const pooled = ols(pick(y), [distance, s, s.map((value, i) => value * distance[i])], { errors: 'white' });
    const rd = sharpRD(x, y, cutoff, 100);
    expect(rd.estimate).toBeCloseTo(pooled.coefficients[2], 12);
    expect(rd.standardError).toBeCloseTo(pooled.standardErrors[2], 12);
    expect(rd.tStat).toBeCloseTo(pooled.tStats[2], 10);
    expect(rd.nobs).toBe(201);
  });
});

describe('fuzzyRD', () => {
  for (const [order, kernel, bandwidth] of [[1, 'uniform', 100], [2, 'triangular', 180]] as const) {
    it(`equals two-stage least squares by hand with the side indicator as instrument (order ${order}, ${kernel}), to 1e-10`, () => {
      const { x, y, d, side } = sample();
      const rows = x.map((value, i) => ({ t: value - cutoff, s: side[i], y: y[i], d: d[i], k: weight(value - cutoff, bandwidth, kernel) }))
        .filter((row) => row.k > 0);
      const controls = (row: typeof rows[number]) => [1, row.t, row.s * row.t, ...(order === 2 ? [row.t ** 2, row.s * row.t ** 2] : [])];
      const X = rows.map((row) => [row.d, ...controls(row)]);
      const Z = rows.map((row) => [row.s, ...controls(row)]);
      const { beta, covariance } = twoStageLeastSquares(rows.map((row) => row.y), X, Z, rows.map((row) => row.k));
      const rd = fuzzyRD(x, y, d, cutoff, bandwidth, order, kernel);
      expect(rd.estimate).toBeCloseTo(beta[0], 10);
      expect(rd.standardError).toBeCloseTo(Math.sqrt(covariance[0][0]), 10);
      expect(rd.reducedForm / rd.firstStage).toBeCloseTo(rd.estimate, 12);
      expect(rd.nobs).toBe(rows.length);
    });
  }

  it('equals sharpRD, estimate and standard error, when the first stage is one', () => {
    const { x, y, side } = sample();
    const fuzzy = fuzzyRD(x, y, side, cutoff, 120, 2);
    const sharp = sharpRD(x, y, cutoff, 120, 2);
    expect(fuzzy.firstStage).toBeCloseTo(1, 12);
    expect(fuzzy.estimate).toBeCloseTo(sharp.estimate, 12);
    expect(fuzzy.standardError).toBeCloseTo(sharp.standardError, 12);
  });

  it('rejects a treatment that does not jump', () => {
    const { x, y } = sample();
    expect(() => fuzzyRD(x, y, x.map(() => 1), cutoff, 100)).toThrow(RangeError);
  });
});

describe('bandwidthPath', () => {
  it('is fuzzyRD with a treatment and sharpRD without one, at each bandwidth of the grid', () => {
    const { x, y, d } = sample();
    const grid = [50, 100, 150];
    const fuzzy = bandwidthPath(x, y, d, cutoff, grid, 2, 'triangular');
    const sharp = bandwidthPath(x, y, null, cutoff, grid);
    grid.forEach((bandwidth, i) => {
      const f = fuzzyRD(x, y, d, cutoff, bandwidth, 2, 'triangular');
      const s = sharpRD(x, y, cutoff, bandwidth);
      expect(fuzzy[i]).toEqual({ bandwidth, estimate: f.estimate, standardError: f.standardError, tStat: f.tStat, nobs: f.nobs });
      expect(sharp[i]).toEqual({ bandwidth, ...s });
    });
    expect(sharp.map((point) => point.nobs)).toEqual([101, 201, 301]);
  });
});

describe('binnedMeans and binnedCounts', () => {
  it('bin (origin + (k − 1)·width, origin + k·width], so the cut-off closes a left bin, by hand', () => {
    const x = [996, 998, 999, 1000, 1001, 1002, 1005, 1007];
    const y = [1, 2, 3, 4, 5, 6, 7, 8];
    expect(binnedMeans(x, y, 5, 1000)).toEqual([
      { center: 997.5, count: 4, mean: 2.5 },
      { center: 1002.5, count: 3, mean: 6 },
      { center: 1007.5, count: 1, mean: 8 },
    ]);
    expect(binnedCounts(x, 5, 1000)).toEqual([
      { center: 997.5, count: 4 },
      { center: 1002.5, count: 3 },
      { center: 1007.5, count: 1 },
    ]);
    expect(binnedCounts([-0.5, 0.25, 0.5, 0.75], 0.5)).toEqual([
      { center: -0.75, count: 1 },
      { center: 0.25, count: 2 },
      { center: 0.75, count: 1 },
    ]);
  });

  it('rejects a bin width that is not positive', () => {
    expect(() => binnedCounts([1, 2], 0)).toThrow(RangeError);
  });
});
