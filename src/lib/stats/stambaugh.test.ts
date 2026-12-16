import { describe, expect, it } from 'vitest';
import { fitAR1, predictiveRegression, simulatePredictive } from '../finance/predictive';
import { arithmeticMean, sampleVariance } from '../finance/returns';
import { invCdf } from '../math/normal';
import { mulberry32 } from '../math/rng';
import {
  ar1Estimates, biasCorrectedSlope, kendallBias, kendallBiasParts, predictiveSystem, quantile, rejectionRate,
  simulateAR1Bias, simulateAR1Path, simulateSlopes, splitShock, stambaughBias, systemResiduals, upperCriticalValue,
} from './stambaugh';

describe('first-order bias formulas', () => {
  it('match hand values', () => {
    // -(1 + 3 * 0.9) / 100 = -0.037; -(1 + 0) / 50 = -0.02.
    expect(kendallBias(0.9, 100)).toBeCloseTo(-0.037, 15);
    expect(kendallBias(0, 50)).toBeCloseTo(-0.02, 15);
    // (-0.5 / 1) * -0.037 = 0.0185; (0.02 / 0.04) * -0.037 = -0.0185.
    expect(stambaughBias(-0.5, 1, 0.9, 100)).toBeCloseTo(0.0185, 15);
    expect(stambaughBias(0.02, 0.04, 0.9, 100)).toBeCloseTo(-0.0185, 15);
    expect(stambaughBias(0, 1, 0.9, 100)).toBeCloseTo(0, 15);
    // 0.1 - 0.0185 = 0.0815.
    expect(biasCorrectedSlope(0.1, 0.9, -0.5, 1, 100)).toBeCloseTo(0.0815, 15);
  });

  it('split Kendall into a mean part and a ratio part', () => {
    // phi = 0.9, T = 100: -(1 + 0.9)/100 = -0.019 and -1.8/100 = -0.018, which add up to -0.037.
    const parts = kendallBiasParts(0.9, 100);
    expect(parts.mean).toBeCloseTo(-0.019, 15);
    expect(parts.ratio).toBeCloseTo(-0.018, 15);
    for (const [phi, T] of [[0, 50], [0.5, 99], [0.95, 200]]) {
      const { mean, ratio } = kendallBiasParts(phi, T);
      expect(mean + ratio).toBeCloseTo(kendallBias(phi, T), 15);
    }
  });
});

describe('predictiveSystem', () => {
  it('recovers slopes and residual covariances of a built series', () => {
    // x cycles 1, 0, -1, 0, so on the 8 pairs (x[t], x[t+1]) the AR(1) fit is phi = 0,
    // intercept 0 and v = x[t+1] = [0,-1,0,1,0,-1,0,1]. With w = [1,-1,1,-1,...], which is
    // orthogonal to 1, x[t] and v, set u = v + w and r[t+1] = 2 + 0.5 x[t] + u.
    // Then bHat = 0.5; sigmaV2 = 4/6, sigmaUV = 4/6, sigmaUU = (4 + 8)/6 = 2 (divisor T - 2 = 6);
    // corr = (2/3)/sqrt(2 * 2/3) = 1/sqrt(3); se(bHat) = sqrt(2 / sum x[t]² = 4), tStat = 0.5/sqrt(0.5).
    const x = [1, 0, -1, 0, 1, 0, -1, 0, 1];
    const r = [100, 3.5, 0, 2.5, 2, 3.5, 0, 2.5, 2];
    const fit = predictiveSystem(r, x);
    expect(fit.T).toBe(8);
    expect(fit.bHat).toBeCloseTo(0.5, 12);
    expect(fit.tStat).toBeCloseTo(Math.sqrt(0.5), 12);
    expect(fit.phiHat).toBeCloseTo(0, 12);
    expect(fit.sigmaV2).toBeCloseTo(2 / 3, 12);
    expect(fit.sigmaUV).toBeCloseTo(2 / 3, 12);
    expect(fit.sigmaUU).toBeCloseTo(2, 12);
    expect(fit.corr).toBeCloseTo(1 / Math.sqrt(3), 12);
    // r[0] is never used.
    expect(predictiveSystem([-7, ...r.slice(1)], x)).toEqual(fit);
  });
});

describe('systemResiduals and splitShock', () => {
  it('give the residuals behind predictiveSystem and split them by hand', () => {
    // The built series of the test above: v = [0,-1,0,1,0,-1,0,1] and u = v + w with w = [1,-1,1,-1,...].
    const x = [1, 0, -1, 0, 1, 0, -1, 0, 1];
    const r = [100, 3.5, 0, 2.5, 2, 3.5, 0, 2.5, 2];
    const { u, v } = systemResiduals(r, x);
    const v0 = [0, -1, 0, 1, 0, -1, 0, 1];
    const w = [1, -1, 1, -1, 1, -1, 1, -1];
    v.forEach((value, t) => expect(value).toBeCloseTo(v0[t], 12));
    u.forEach((value, t) => expect(value).toBeCloseTo(v0[t] + w[t], 12));
    // sum(u v) = sum(v²) + sum(w v) = 4 + 0, so beta = 4/4 = 1 and e = u - v = w.
    const { beta, e } = splitShock(u, v);
    expect(beta).toBeCloseTo(1, 12);
    e.forEach((value, t) => expect(value).toBeCloseTo(w[t], 12));
    // u = 2v + 1 on v = [1, 2]: sum(u v) = 3 + 10 = 13, sum(v²) = 5, beta = 2.6, e = [3 - 2.6, 5 - 5.2].
    const hand = splitShock([3, 5], [1, 2]);
    expect(hand.beta).toBeCloseTo(2.6, 15);
    expect(hand.e[0]).toBeCloseTo(0.4, 15);
    expect(hand.e[1]).toBeCloseTo(-0.2, 15);
    expect(() => splitShock([1], [0])).toThrow(RangeError);
    expect(() => splitShock([1, 2], [1])).toThrow(RangeError);
  });
});

describe('AR(1) bias: the two estimators and Kendall\'s formula', () => {
  it('estimates a hand path both ways', () => {
    // x = [1, 2, 0, 1]: pairs (1, 2), (2, 0), (0, 1). Through the origin: (2 + 0 + 0)/(1 + 4 + 0) = 0.4.
    // With an intercept: both means are 1, S_xy = 0*1 + 1*(-1) + (-1)*0 = -1, S_xx = 0 + 1 + 1 = 2, slope -0.5.
    const fit = ar1Estimates([1, 2, 0, 1]);
    expect(fit.knownMean).toBeCloseTo(0.4, 15);
    expect(fit.estimatedMean).toBeCloseTo(-0.5, 12);
    // The sums agree with the general OLS of fitAR1 on a long path.
    const path = simulateAR1Path(0.9, 300, 2);
    expect(ar1Estimates(path).estimatedMean).toBeCloseTo(fitAR1(path).phi, 10);
    expect(() => ar1Estimates([1, 2])).toThrow(RangeError);
  });

  it('draws a seeded stationary path of T + 1 values', () => {
    const path = simulateAR1Path(0.8, 50, 5);
    expect(path).toHaveLength(51);
    expect(simulateAR1Path(0.8, 50, 5)).toEqual(path);
    expect(simulateAR1Path(0.8, 50, 6)).not.toEqual(path);
    expect(() => simulateAR1Path(1, 50, 5)).toThrow(RangeError);
    expect(() => simulateAR1Path(0.5, 1, 5)).toThrow(RangeError);
  });

  it('matches -2 phi / T with a known mean and -(1 + 3 phi) / T with an estimated one', () => {
    // phi = 0.5, T = 200: theory -0.005 and -0.0125. The Monte Carlo standard error of a mean of 20,000
    // estimates is about sqrt((1 - phi²)/T)/sqrt(20000) = 0.0004; terms of order 1/T² are about 0.0001.
    const { mean, ratio } = kendallBiasParts(0.5, 200);
    const sim = simulateAR1Bias({ phi: 0.5, T: 200, samples: 20000, seed: 11 });
    expect(Math.abs(sim.knownMean - ratio)).toBeLessThan(0.0015);
    expect(Math.abs(sim.estimatedMean - (mean + ratio))).toBeLessThan(0.0015);
    // The gap between the two is the mean part, -(1 + phi)/T = -0.0075.
    expect(Math.abs(sim.estimatedMean - sim.knownMean - mean)).toBeLessThan(0.001);
    // With phi = 0 the ratio part vanishes and only -1/T is left.
    const zero = simulateAR1Bias({ phi: 0, T: 200, samples: 20000, seed: 11 });
    expect(Math.abs(zero.knownMean)).toBeLessThan(0.0015);
    expect(Math.abs(zero.estimatedMean + 1 / 200)).toBeLessThan(0.0015);
    expect(() => simulateAR1Bias({ phi: 0.5, T: 50, samples: 0, seed: 1 })).toThrow(RangeError);
  });
});

describe('quantiles and test size', () => {
  it('match hand values', () => {
    // Type 7 on [1..5]: h = 4p; p = 0.1 -> 1 + 0.4 * (2 - 1) = 1.4.
    const values = Object.freeze([5, 3, 1, 4, 2]);
    expect(quantile(values, 0)).toBe(1);
    expect(quantile(values, 0.1)).toBeCloseTo(1.4, 15);
    expect(quantile(values, 0.25)).toBe(2);
    expect(quantile(values, 0.5)).toBe(3);
    expect(quantile(values, 1)).toBe(5);
    expect(quantile([7], 0.3)).toBe(7);
    expect(values).toEqual([5, 3, 1, 4, 2]);
    // Upper 10% of [1..5] is the 0.9 quantile: 1 + 3.6 = 4.6; 2 of 5 exceed 3.
    expect(upperCriticalValue(values, 0.1)).toBeCloseTo(4.6, 15);
    expect(rejectionRate(values, 3)).toBe(0.4);
    expect(rejectionRate(values, 5)).toBe(0);
    expect(() => quantile([], 0.5)).toThrow(RangeError);
    expect(() => quantile([1], 1.5)).toThrow(RangeError);
    expect(() => quantile([1], NaN)).toThrow(RangeError);
  });
});

describe('simulateSlopes', () => {
  const nominal = invCdf(0.95); // one-sided 5% normal critical value, 1.645

  it('is centred on zero when the shocks are uncorrelated', () => {
    const bHat = simulateSlopes({ T: 100, phi: 0.98, corr: 0, samples: 2000, seed: 7 }).map((s) => s.bHat);
    const mcse = Math.sqrt(sampleVariance(bHat) / bHat.length);
    expect(Math.abs(arithmeticMean(bHat))).toBeLessThan(2 * mcse);
  });

  it('shows the Stambaugh bias and over-rejection with a persistent predictor', () => {
    const phi = 0.98;
    const corr = -0.9;
    const T = 100;
    const draws = simulateSlopes({ T, phi, corr, samples: 2000, seed: 7 });
    const bHat = draws.map((s) => s.bHat);
    const tStats = draws.map((s) => s.tStat);
    // simulatePredictive defaults: sigma_u = 0.045 sqrt(0.99), sigma_v = sqrt(1 - phi²).
    const sigmaU = 0.045 * Math.sqrt(0.99);
    const sigmaV = Math.sqrt(1 - phi * phi);
    const theory = stambaughBias(corr * sigmaU * sigmaV, sigmaV * sigmaV, phi, T); // 0.00798
    const mean = arithmeticMean(bHat); // 0.00916 at seed 7
    expect(mean).toBeGreaterThan(0);
    // First order understates the bias near a unit root, and the intercept adds to it:
    // mean phiHat - phi is -0.045 here, against Kendall's -0.039. Tolerance: 20% of the theory.
    expect(Math.abs(mean - theory)).toBeLessThan(0.2 * theory);
    // The exact identity bHat - b = (sigmaUV/sigmaV2)(phiHat - phi) + noise ties the two means closely.
    const phiBias = arithmeticMean(draws.map((s) => s.phiHat)) - phi;
    expect(mean).toBeCloseTo(corr * sigmaU / sigmaV * phiBias, 3);
    // Nominal 5% rejects 23% here; the simulated critical value is 2.53.
    expect(rejectionRate(tStats, nominal)).toBeGreaterThan(0.15);
    expect(upperCriticalValue(tStats, 0.05)).toBeGreaterThan(2.2);
    expect(rejectionRate(tStats, upperCriticalValue(tStats, 0.05))).toBeCloseTo(0.05, 2);
  });

  it('reuses the same shocks for every phi, corr and T', () => {
    const options = { T: 60, phi: 0.9, corr: -0.5, samples: 20, seed: 3 };
    const draws = simulateSlopes(options);
    expect(simulateSlopes(options)).toEqual(draws);
    expect(simulateSlopes({ ...options, seed: 4 })).not.toEqual(draws);
    // Sample 0 uses the first derived seed, whatever phi, corr and T are.
    const sampleSeed = Math.floor(mulberry32(3)() * 2 ** 32);
    for (const [phi, corr, T] of [[0.9, -0.5, 60], [0.5, 0.3, 200]]) {
      const { r, x } = simulatePredictive({ T: T + 1, b1: 0, phi, corr, seed: sampleSeed });
      const [first] = simulateSlopes({ ...options, phi, corr, T });
      expect(first).toEqual({
        bHat: predictiveRegression(r, x, 1, { errors: 'classical' }).slope,
        tStat: predictiveRegression(r, x, 1, { errors: 'classical' }).tStat,
        phiHat: fitAR1(x).phi,
      });
    }
    // A small step in corr moves the same samples a little: slopes stay almost perfectly correlated.
    const a = simulateSlopes({ ...options, samples: 200 }).map((s) => s.bHat);
    const b = simulateSlopes({ ...options, samples: 200, corr: -0.6 }).map((s) => s.bHat);
    const ma = arithmeticMean(a);
    const mb = arithmeticMean(b);
    const cov = arithmeticMean(a.map((v, i) => (v - ma) * (b[i] - mb)));
    const corrAB = cov / Math.sqrt(arithmeticMean(a.map((v) => (v - ma) ** 2)) * arithmeticMean(b.map((v) => (v - mb) ** 2)));
    expect(corrAB).toBeGreaterThan(0.95);
  });

  it('rejects an invalid sample count', () => {
    expect(() => simulateSlopes({ T: 50, phi: 0.9, corr: 0, samples: 0, seed: 1 })).toThrow(RangeError);
  });
});
