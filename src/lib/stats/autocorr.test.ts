import { describe, expect, it } from 'vitest';
import { forwardSums, simulatePredictive } from '../finance/predictive';
import { arithmeticMean, sampleVariance } from '../finance/returns';
import { normalRng } from '../math/rng';
import {
  autocorrelations, bartlettMultiplier, bartlettShareOverlap, bartlettWeights, overlapCorrelation, overlapMeanVariance, varianceRatio,
} from './autocorr';
import { ols } from './ols';

describe('autocorrelations', () => {
  it('matches a hand computation', () => {
    // x = 1..5: deviations -2,-1,0,1,2 with sum of squares 10.
    // Lag 1: 2+0+0+2 = 4; lag 2: 0-1+0 = -1; lag 3: -2-2 = -4; lag 4: -4.
    const rho = autocorrelations([1, 2, 3, 4, 5], 4);
    [1, 0.4, -0.1, -0.4, -0.4].forEach((value, j) => expect(rho[j]).toBeCloseTo(value, 14));
  });

  it('rejects bad input', () => {
    expect(() => autocorrelations([1, 2, 3], 3)).toThrow(RangeError);
    expect(() => autocorrelations([1, 2, 3], -1)).toThrow(RangeError);
    expect(() => autocorrelations([2, 2, 2], 1)).toThrow(RangeError);
    expect(() => autocorrelations([1, NaN, 3], 1)).toThrow(RangeError);
  });

  it('recovers the 1 - j/k triangle of overlapping sums of i.i.d. shocks', () => {
    const { r } = simulatePredictive({ T: 40000, b1: 0, sigmaR: 0.045, seed: 7 });
    const rho = autocorrelations(forwardSums(r, 12), 14);
    for (let j = 0; j <= 14; j++) expect(Math.abs(rho[j] - overlapCorrelation(12, j))).toBeLessThan(0.03);
  });
});

describe('bartlettWeights', () => {
  it('falls linearly from one', () => {
    expect(bartlettWeights(0)).toEqual([1]);
    expect(bartlettWeights(3)).toEqual([1, 0.75, 0.5, 0.25]);
    expect(() => bartlettWeights(-1)).toThrow(RangeError);
    expect(() => bartlettWeights(1.5)).toThrow(RangeError);
  });

  it('reproduces the Newey–West variance of a mean from ols', () => {
    // With x_t = 1: Var = (sum u²/T²)(1 + 2 sum_{j=1}^L w_j rho_j).
    const y = forwardSums(simulatePredictive({ T: 300, b1: 0, sigmaR: 0.045, seed: 3 }).r, 6);
    const T = y.length;
    const mean = y.reduce((s, v) => s + v, 0) / T;
    const sumSq = y.reduce((s, v) => s + (v - mean) ** 2, 0);
    for (const L of [0, 1, 5, 12]) {
      const rho = autocorrelations(y, L);
      const w = bartlettWeights(L);
      const longRun = 1 + 2 * rho.slice(1).reduce((s, value, i) => s + w[i + 1] * value, 0);
      const fit = ols(y, [], { errors: 'newey-west', lags: L });
      expect(fit.standardErrors[0] ** 2).toBeCloseTo((sumSq / T ** 2) * longRun, 14);
    }
  });
});

describe('bartlettMultiplier', () => {
  it('matches a hand computation', () => {
    // L = 2: weights 2/3 and 1/3, so 1 + 2(2/3 × 0.6 + 1/3 × 0.3) = 1 + 2 × 0.5 = 2.
    expect(bartlettMultiplier([1, 0.6, 0.3, 0.1], 2)).toBeCloseTo(2, 15);
    expect(bartlettMultiplier([1, 0.6], 0)).toBe(1);
    expect(() => bartlettMultiplier([1, 0.5], 2)).toThrow(RangeError);
    expect(() => bartlettMultiplier([1, 0.5], -1)).toThrow(RangeError);
  });

  it('turns the L = 0 standard error of a mean into the Newey–West one', () => {
    const y = forwardSums(simulatePredictive({ T: 300, b1: 0, sigmaR: 0.045, seed: 5 }).r, 12);
    const fit0 = ols(y, [], { errors: 'newey-west', lags: 0 });
    const ac = autocorrelations(fit0.residuals, 24);
    for (const L of [1, 6, 12, 24]) {
      const fit = ols(y, [], { errors: 'newey-west', lags: L });
      expect(fit.standardErrors[0]).toBeCloseTo(fit0.standardErrors[0] * Math.sqrt(bartlettMultiplier(ac, L)), 14);
    }
  });
});

describe('bartlettShareOverlap', () => {
  it('matches hand-worked values and the closed form', () => {
    expect(bartlettShareOverlap(1, 0)).toBe(1);
    expect(bartlettShareOverlap(12, 0)).toBeCloseTo(1 / 12, 15); // the classical formula keeps Γ0 = kσ² only
    // k = 2, L = 1: [2 + 2 × (1/2) × 1]/4 = 3/4.
    expect(bartlettShareOverlap(2, 1)).toBeCloseTo(0.75, 15);
    // k = 3, L = 1 (shorter than k − 1 = 2): [3 + 2 × (1/2) × 2]/9 = 5/9.
    expect(bartlettShareOverlap(3, 1)).toBeCloseTo(5 / 9, 15);
    // k = 12: 1 − 143/(36(L + 1)); L = 12 gives 100/144.
    expect(bartlettShareOverlap(12, 12)).toBeCloseTo(100 / 144, 15);
    for (const L of [11, 24, 40, 100]) expect(bartlettShareOverlap(12, L)).toBeCloseTo(1 - 143 / (36 * (L + 1)), 14);
    expect(() => bartlettShareOverlap(0, 1)).toThrow(RangeError);
    expect(() => bartlettShareOverlap(3, -1)).toThrow(RangeError);
  });

  it('is the Newey–West variance computed from the true covariances', () => {
    // True autocorrelations (k − j)/k of overlapping sums, so the multiplier over Γ0 = kσ² is k times the share.
    const k = 6;
    const ac = Array.from({ length: 30 }, (_, j) => overlapCorrelation(k, j));
    for (const L of [0, 3, 5, 12, 29]) expect(bartlettMultiplier(ac, L)).toBeCloseTo(k * bartlettShareOverlap(k, L), 13);
  });
});

describe('overlapCorrelation', () => {
  it('counts shared periods', () => {
    expect(overlapCorrelation(12, 0)).toBe(1);
    expect(overlapCorrelation(12, 1)).toBeCloseTo(11 / 12, 15);
    expect(overlapCorrelation(12, -3)).toBeCloseTo(9 / 12, 15);
    expect(overlapCorrelation(12, 12)).toBe(0);
    expect(overlapCorrelation(12, 20)).toBe(0);
    expect(overlapCorrelation(1, 1)).toBe(0);
    expect(() => overlapCorrelation(0, 1)).toThrow(RangeError);
    expect(() => overlapCorrelation(12, 0.5)).toThrow(RangeError);
  });
});

describe('overlapMeanVariance', () => {
  it('matches hand cases and the k² limit', () => {
    expect(overlapMeanVariance(1, 10, 2)).toBeCloseTo(0.2, 15); // sigma2/n
    // n = 2 sums of k = 2: mean = (e1 + 2 e2 + e3)/2, variance (1 + 4 + 1)/4 = 1.5.
    expect(overlapMeanVariance(2, 2, 1)).toBeCloseTo(1.5, 15);
    // n = 1: one k-sum has variance k sigma2.
    expect(overlapMeanVariance(12, 1, 1)).toBe(12);
    expect(overlapMeanVariance(12, 1e6, 1) * 1e6 / 144).toBeCloseTo(1, 4);
    expect(() => overlapMeanVariance(0, 5, 1)).toThrow(RangeError);
    expect(() => overlapMeanVariance(3, 5, -1)).toThrow(RangeError);
  });

  it('agrees with a Monte Carlo of seeded samples', () => {
    const means = Array.from({ length: 400 }, (_, seed) => {
      const y = forwardSums(simulatePredictive({ T: 60, b1: 0, sigmaR: 1, seed: seed + 1 }).r, 6);
      return y.reduce((s, v) => s + v, 0) / y.length;
    });
    const m = means.reduce((s, v) => s + v, 0) / means.length;
    const v = means.reduce((s, x) => s + (x - m) ** 2, 0) / (means.length - 1);
    // forwardSums(r, 6) on 60 draws gives n = 54 sums; Monte Carlo error is about 7% with 400 draws.
    expect(v / overlapMeanVariance(6, 54, 1)).toBeGreaterThan(0.8);
    expect(v / overlapMeanVariance(6, 54, 1)).toBeLessThan(1.2);
  });
});

describe('varianceRatio', () => {
  it('matches a hand computation from the autocorrelations of 1..5', () => {
    // rho_1 = 0.4, rho_2 = -0.1: VR(2) = 1 + 2(1/2)(0.4); VR(3) = 1 + 2[(2/3)(0.4) + (1/3)(-0.1)].
    expect(varianceRatio([1, 2, 3, 4, 5], 1)).toBe(1);
    expect(varianceRatio([1, 2, 3, 4, 5], 2)).toBeCloseTo(1.4, 14);
    expect(varianceRatio([1, 2, 3, 4, 5], 3)).toBeCloseTo(1 + 2 * (0.8 / 3 - 0.1 / 3), 14);
    expect(() => varianceRatio([1, 2, 3], 0)).toThrow(RangeError);
    expect(() => varianceRatio([1, 2, 3], 4)).toThrow(RangeError);
  });

  it('is within 0.05 of 1 for 100,000 seeded white-noise draws, at 12 and 60 periods', () => {
    // Its standard error is about sqrt(4k/(3n)): 0.013 at k = 12 and 0.028 at k = 60.
    const normal = normalRng(11);
    const noise = Array.from({ length: 100_000 }, () => normal());
    expect(Math.abs(varianceRatio(noise, 12) - 1)).toBeLessThan(0.05);
    expect(Math.abs(varianceRatio(noise, 60) - 1)).toBeLessThan(0.05);
  });

  it('agrees with the ratio of sample variances of overlapping sums up to end effects', () => {
    const { x } = simulatePredictive({ T: 20000, phi: 0.9, seed: 5 });
    const sums = forwardSums([0, ...x], 12);
    const direct = sampleVariance(sums) / (12 * sampleVariance(x));
    expect(Math.abs(varianceRatio(x, 12) / direct - 1)).toBeLessThan(0.01);
    expect(arithmeticMean(sums)).toBeCloseTo(12 * arithmeticMean(x), 1);
  });
});
