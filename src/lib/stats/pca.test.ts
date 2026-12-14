import { describe, expect, test } from 'vitest';
import ff25 from '../../data/series/ff25-size-bm-monthly.json';
import gsw from '../../data/series/gsw-zero-coupon.json';
import type { Series } from '../data/series';
import { sampleCovariance } from '../finance/portfolio';
import { normalRng } from '../math/rng';
import {
  applyCovariance, directionCovariance, directionVariance, eigenWeights, ff25Returns, gswYieldChanges, gswYieldLevels, gswYields,
  pca, projectOnDirection, reconstruct, reconstructionError, rotatePair, scores, twoSeriesPCA, unitDirection,
} from './pca';

// Hand example: mean zero, sample covariance [[10/3, 8/3], [8/3, 10/3]] with divisor T - 1 = 3.
// Eigenvalues 10/3 ± 8/3 = 6 and 2/3, eigenvectors (1, 1)/√2 and (1, -1)/√2 (or its negative).
const HAND = [[2, 1], [-2, -1], [1, 2], [-1, -2]];

/** A seeded T × 5 panel with correlated columns: one common shock plus noise. */
function seededPanel(T = 200, seed = 7): number[][] {
  const z = normalRng(seed);
  return Array.from({ length: T }, () => {
    const common = z();
    return [1, 0.8, 0.6, 0.4, 0.2].map((b, i) => b * common + (0.3 + 0.1 * i) * z() + i);
  });
}

describe('sample covariance (reused from portfolio.ts)', () => {
  test('hand example', () => {
    const S = sampleCovariance(HAND);
    expect(S[0][0]).toBeCloseTo(10 / 3, 12);
    expect(S[1][1]).toBeCloseTo(10 / 3, 12);
    expect(S[0][1]).toBeCloseTo(8 / 3, 12);
    expect(S[1][0]).toBe(S[0][1]);
  });

  test('rejects short, ragged and non-finite panels', () => {
    expect(() => sampleCovariance([[1, 2]])).toThrow(RangeError);
    expect(() => sampleCovariance([[1, 2], [3]])).toThrow(RangeError);
    expect(() => sampleCovariance([[1, NaN], [3, 4]])).toThrow(RangeError);
  });
});

describe('pca', () => {
  test('hand example: eigenvalues, loadings and shares', () => {
    const fit = pca(HAND);
    expect(fit.values[0]).toBeCloseTo(6, 10);
    expect(fit.values[1]).toBeCloseTo(2 / 3, 10);
    expect(fit.loadings[0][0]).toBeCloseTo(Math.SQRT1_2, 10);
    expect(fit.loadings[0][1]).toBeCloseTo(Math.SQRT1_2, 10);
    expect(Math.abs(fit.loadings[1][0])).toBeCloseTo(Math.SQRT1_2, 10);
    expect(fit.loadings[1][0] * fit.loadings[1][1]).toBeCloseTo(-0.5, 10);
    expect(fit.share[0]).toBeCloseTo(0.9, 10); // 6 / (6 + 2/3)
    expect(fit.cumulativeShare[1]).toBeCloseTo(1, 12);
  });

  test('hand example: scores, reconstruction and error', () => {
    const fit = pca(HAND);
    const s = scores(HAND, fit, 1).map(([v]) => v);
    [3, -3, 3, -3].forEach((v, t) => expect(s[t]).toBeCloseTo(v / Math.SQRT2, 10));
    const fitted = reconstruct(HAND, fit, 1);
    [[1.5, 1.5], [-1.5, -1.5], [1.5, 1.5], [-1.5, -1.5]].forEach((row, t) => row.forEach((v, i) => expect(fitted[t][i]).toBeCloseTo(v, 10)));
    expect(reconstructionError(HAND, fit, 1)).toBeCloseTo(2, 10); // (T - 1) ℓ_2 = 3 × 2/3
    expect(reconstructionError(HAND, fit, 0)).toBeCloseTo(3 * (6 + 2 / 3), 10);
  });

  test('seeded panel: Σ = QLQ\', orthonormal loadings, trace = Σ ℓ', () => {
    const X = seededPanel();
    const fit = pca(X);
    const n = fit.values.length;
    for (let i = 0; i < n; i++) {
      for (let j = 0; j < n; j++) {
        const rebuilt = fit.values.reduce((s, l, k) => s + l * fit.loadings[k][i] * fit.loadings[k][j], 0);
        expect(rebuilt).toBeCloseTo(fit.covariance[i][j], 10);
        const dot = fit.loadings[i].reduce((s, v, k) => s + v * fit.loadings[j][k], 0);
        expect(dot).toBeCloseTo(i === j ? 1 : 0, 10);
      }
    }
    const trace = fit.covariance.reduce((s, row, i) => s + row[i], 0);
    expect(fit.values.reduce((s, v) => s + v, 0)).toBeCloseTo(trace, 10);
    expect(fit.cumulativeShare.at(-1)).toBeCloseTo(1, 12);
    fit.loadings.forEach((q, k) => expect(directionVariance(fit.covariance, q)).toBeCloseTo(fit.values[k], 10));
  });

  test('seeded panel: scores are uncorrelated with variances ℓ_k', () => {
    const X = seededPanel();
    const fit = pca(X);
    const S = sampleCovariance(scores(X, fit, 5));
    S.forEach((row, i) => row.forEach((v, j) => expect(v).toBeCloseTo(i === j ? fit.values[i] : 0, 10)));
  });

  test('seeded panel: error is (T - 1) Σ_{k>K} ℓ_k, and no unit direction beats q_1', () => {
    const X = seededPanel();
    const fit = pca(X);
    for (let K = 0; K <= 5; K++) {
      const tail = fit.values.slice(K).reduce((s, v) => s + v, 0);
      expect(reconstructionError(X, fit, K)).toBeCloseTo((X.length - 1) * tail, 8);
    }
    const best = reconstructionError(X, fit, 1);
    const z = normalRng(11);
    for (let draw = 0; draw < 200; draw++) {
      const w = Array.from({ length: 5 }, () => z());
      const norm = Math.hypot(...w);
      const u = w.map((v) => v / norm);
      const error = X.reduce((sum, row) => {
        const d = row.map((v, i) => v - fit.mean[i]);
        const s = d.reduce((acc, v, i) => acc + v * u[i], 0);
        return sum + d.reduce((acc, v, i) => acc + (v - s * u[i]) ** 2, 0);
      }, 0);
      expect(error).toBeGreaterThanOrEqual(best - 1e-9);
    }
  });

  test('rotatePair keeps the total variance of the pair; projectOnDirection matches reconstruct', () => {
    const fit = pca(HAND);
    const [w1, w2] = rotatePair(fit.loadings[0], fit.loadings[1], Math.PI / 4);
    // Rotating (1, 1)/√2 and (1, -1)/√2 by 45° gives (1, 0) and (0, -1) up to sign.
    expect(Math.abs(w1[0])).toBeCloseTo(1, 12);
    expect(Math.abs(w2[1])).toBeCloseTo(1, 12);
    expect(directionVariance(fit.covariance, w1)).toBeCloseTo(10 / 3, 10);
    expect(directionVariance(fit.covariance, w1) + directionVariance(fit.covariance, w2)).toBeCloseTo(6 + 2 / 3, 10);
    const fitted = reconstruct(HAND, fit, 1);
    HAND.forEach((z, t) => projectOnDirection(z, fit.mean, fit.loadings[0]).forEach((v, i) => expect(v).toBeCloseTo(fitted[t][i], 12)));
    expect(() => rotatePair([1], [0, 1], 0)).toThrow(RangeError);
  });

  test('directionCovariance, applyCovariance and eigenWeights on the hand example', () => {
    const fit = pca(HAND);
    const S = fit.covariance; // [[10/3, 8/3], [8/3, 10/3]]
    // a = (1, 0), b = (0, 1): a'Σb is the off-diagonal entry; with a = b it is the variance.
    expect(directionCovariance(S, [1, 0], [0, 1])).toBeCloseTo(8 / 3, 12);
    expect(directionCovariance(S, [1, 2], [1, 2])).toBeCloseTo(directionVariance(S, [1, 2]), 12);
    // Σ(3, -1) = (10 - 8/3, 8 - 10/3) = (22/3, 14/3), and (1, 2)'(22/3, 14/3) = 22/3 + 28/3 = 50/3.
    expect(directionCovariance(S, [1, 2], [3, -1])).toBeCloseTo(50 / 3, 12);
    // Σ(1, 1)/√2 = 6 (1, 1)/√2: an eigenvector keeps its direction. Σ(1, 0) = (10/3, 8/3) does not.
    applyCovariance(S, fit.loadings[0]).forEach((v, i) => expect(v).toBeCloseTo(6 * fit.loadings[0][i], 12));
    expect(applyCovariance(S, [1, 0])).toEqual([S[0][0], S[1][0]]);
    // w = (1, 0) mixes the two eigenvectors half and half: c_1² = c_2² = 1/2, and ℓ_1 c_1² + ℓ_2 c_2² = 10/3.
    const c = eigenWeights(fit.loadings, [1, 0]);
    expect(c[0] ** 2).toBeCloseTo(0.5, 12);
    expect(c[1] ** 2).toBeCloseTo(0.5, 12);
    expect(fit.values[0] * c[0] ** 2 + fit.values[1] * c[1] ** 2).toBeCloseTo(10 / 3, 12);
    expect(unitDirection(Math.PI / 3)[0]).toBeCloseTo(0.5, 15);
    expect(unitDirection(Math.PI / 3)[1]).toBeCloseTo(Math.sqrt(3) / 2, 15);
    expect(() => directionCovariance(S, [1], [1, 0])).toThrow(RangeError);
    expect(() => applyCovariance(S, [1])).toThrow(RangeError);
    expect(() => eigenWeights(fit.loadings, [1])).toThrow(RangeError);
  });

  test('twoSeriesPCA: hand-worked matrices', () => {
    // [[10/3, 8/3], [8/3, 10/3]]: m = 10/3, d = 0, A = 8/3, so ℓ = 6 and 2/3 at 45°.
    const hand = twoSeriesPCA([[10 / 3, 8 / 3], [8 / 3, 10 / 3]]);
    expect(hand.values[0]).toBeCloseTo(6, 12);
    expect(hand.values[1]).toBeCloseTo(2 / 3, 12);
    expect(hand.angle).toBeCloseTo(Math.PI / 4, 12);
    // [[3, √3], [√3, 1]]: m = 2, d = 1, A = √(1 + 3) = 2, so ℓ = 4 and 0; tan 2θ = √3 gives θ = 30°.
    const tilted = twoSeriesPCA([[3, Math.sqrt(3)], [Math.sqrt(3), 1]]);
    expect([tilted.middle, tilted.half, tilted.amplitude]).toEqual([2, 1, 2]);
    expect(tilted.values[0]).toBeCloseTo(4, 12);
    expect(tilted.values[1]).toBeCloseTo(0, 12);
    expect(tilted.angle).toBeCloseTo(Math.PI / 6, 12);
    // A negative covariance tilts the long axis past 90°: [[1, -1], [-1, 1]] has ℓ = 2 and 0 at 135°.
    const falling = twoSeriesPCA([[1, -1], [-1, 1]]);
    expect(falling.values).toEqual([2, 0]);
    expect(falling.angle).toBeCloseTo((3 * Math.PI) / 4, 12);
    // Diagonal: the axes are the series themselves. The larger variance second puts q_1 at 90°.
    expect(twoSeriesPCA([[4, 0], [0, 1]]).angle).toBe(0);
    expect(twoSeriesPCA([[1, 0], [0, 4]]).angle).toBeCloseTo(Math.PI / 2, 12);
    // Round cloud: every direction carries the same variance, and the angle is set to zero.
    expect(twoSeriesPCA([[2, 0], [0, 2]])).toEqual({ middle: 2, half: 0, amplitude: 0, values: [2, 2], angle: 0 });
    expect(() => twoSeriesPCA([[1]])).toThrow(RangeError);
  });

  test('twoSeriesPCA agrees with pca and with the wave in θ on a seeded pair', () => {
    const X = seededPanel().map((row) => [row[0], row[3]]);
    const fit = pca(X);
    const closed = twoSeriesPCA(fit.covariance);
    expect(closed.values[0]).toBeCloseTo(fit.values[0], 10);
    expect(closed.values[1]).toBeCloseTo(fit.values[1], 10);
    const q1 = unitDirection(closed.angle);
    expect(Math.abs(q1[0] * fit.loadings[0][0] + q1[1] * fit.loadings[0][1])).toBeCloseTo(1, 10);
    for (let deg = 0; deg < 180; deg += 7) {
      const theta = (deg * Math.PI) / 180;
      const wave = closed.middle + closed.amplitude * Math.cos(2 * (theta - closed.angle));
      const mix = closed.values[0] * Math.cos(theta - closed.angle) ** 2 + closed.values[1] * Math.sin(theta - closed.angle) ** 2;
      expect(directionVariance(fit.covariance, unitDirection(theta))).toBeCloseTo(wave, 10);
      expect(mix).toBeCloseTo(wave, 10);
    }
  });

  test('rejects bad K and constant panels', () => {
    const fit = pca(HAND);
    expect(() => scores(HAND, fit, 3)).toThrow(RangeError);
    expect(() => scores(HAND, fit, 0.5)).toThrow(RangeError);
    expect(() => pca([[1, 1], [1, 1]])).toThrow(RangeError);
    expect(() => directionVariance(fit.covariance, [1])).toThrow(RangeError);
  });
});

describe('data panels', () => {
  test('ff25Returns: decimal returns in column order', () => {
    const p = ff25Returns(ff25 as unknown as Series<'ff25-size-bm-monthly'>);
    expect([p.X.length, p.names.length, p.dates[0], p.names[0], p.names[24]]).toEqual([1202, 25, '1926-07-01', 'ME1-BM1', 'ME5-BM5']);
    const raw = (ff25 as unknown as Series<'ff25-size-bm-monthly'>).rows[0];
    p.X[0].forEach((v, i) => expect(v).toBeCloseTo((raw[i + 1] as number) / 100, 12));
  });

  test('gswYields: decimal yields in maturity order', () => {
    const s = gsw as unknown as Series<'gsw-zero-coupon'>;
    const p = gswYields(s);
    expect([p.X.length, p.names.length, p.dates[0], p.names[0], p.names[29]]).toEqual([s.rows.length, 30, '1985-11-29', 'SVENY01', 'SVENY30']);
    // The first source row: SVENY01 = 7.7914 and SVENY30 = 10.3233 percent.
    expect(p.X[0][0]).toBeCloseTo(0.077914, 12);
    expect(p.X[0][29]).toBeCloseTo((s.rows[0][30] as number) / 100, 12);
  });

  test('gswYieldChanges: first monthly change of every maturity', () => {
    const s = gsw as unknown as Series<'gsw-zero-coupon'>;
    const p = gswYieldChanges(s);
    expect([p.X.length, p.names.length, p.dates[0]]).toEqual([s.rows.length - 1, 30, s.rows[1][0]]);
    p.X[0].forEach((v, i) => expect(v).toBeCloseTo(((s.rows[1][i + 1] as number) - (s.rows[0][i + 1] as number)) / 100, 12));
  });

  test('gswYieldLevels: the chosen maturities in the order given; differenced, they are gswYieldChanges', () => {
    const s = gsw as unknown as Series<'gsw-zero-coupon'>;
    const p = gswYieldLevels(s, [5, 1]);
    // The first source row: SVENY05 = 9.2024 and SVENY01 = 7.7914 percent.
    expect([p.X.length, p.names, p.dates[0]]).toEqual([s.rows.length, ['SVENY05', 'SVENY01'], '1985-11-29']);
    expect(p.X[0][0]).toBeCloseTo(0.092024, 12);
    expect(p.X[0][1]).toBeCloseTo(0.077914, 12);
    const maturities = Array.from({ length: 30 }, (_, i) => i + 1);
    const levels = gswYieldLevels(s, maturities).X;
    const changes = gswYieldChanges(s);
    changes.X.forEach((row, t) => row.forEach((v, i) => expect(Math.abs(levels[t + 1][i] - levels[t][i] - v)).toBeLessThan(1e-14)));
    expect(() => gswYieldLevels(s, [])).toThrow(RangeError);
    expect(() => gswYieldLevels(s, [0, 5])).toThrow(RangeError);
    expect(() => gswYieldLevels(s, [31])).toThrow(RangeError);
    expect(() => gswYieldLevels(s, [1.5])).toThrow(RangeError);
  });
});
