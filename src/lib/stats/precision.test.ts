import { describe, expect, it } from 'vitest';
import { normalRng } from '../math/rng';
import { arithmeticMean } from '../finance/returns';
import { excessKurtosis, skewness } from './moments';
import {
  mixtureKurtosis, momentContributions, momentTails, normalMomentDensity, randomWalk, relativeVolatilityError,
  runningSum, sharpeStandardError, yearsForStandardError,
} from './precision';

/* Hand-worked sample x = [1, 2, 3, 4, 10]: mean 4, deviations [-3, -2, -1, 0, 6], divisor-T moments
 * m2 = 50/5 = 10, m3 = 180/5 = 36, m4 = 1394/5 = 278.8. Standardised z = deviation/√10.
 * Skewness 36/10^1.5 = 1.1384199576606167, kurtosis 278.8/100 = 2.788.
 */
const x = Object.freeze([1, 2, 3, 4, 10]);

describe('running sums and random walks', () => {
  it('adds up from zero, so the last value over T is the mean', () => {
    expect(runningSum([1, 2, 3])).toEqual([0, 1, 3, 6]);
    expect(runningSum([])).toEqual([0]);
    expect(runningSum(x).at(-1)! / x.length).toBe(arithmeticMean(x));
  });

  it('builds a seeded walk of drift plus scaled normal draws', () => {
    const walk = randomWalk(7, 4, 0.5, 2);
    const z = normalRng(7);
    const steps = [0, 1, 2, 3].map(() => 0.5 + 2 * z());
    expect(walk).toHaveLength(5);
    expect(walk[0]).toBe(0);
    walk.slice(1).forEach((w, i) => expect(w - walk[i]).toBeCloseTo(steps[i], 12));
    expect(randomWalk(7, 4, 0.5, 2)).toEqual(walk);
  });
});

describe('precision of the volatility and the Sharpe ratio', () => {
  it('gives se(σ̂)/σ = √((2 + excess kurtosis)/(4T))', () => {
    expect(relativeVolatilityError(50)).toBeCloseTo(0.1, 14); // √(2/200)
    expect(relativeVolatilityError(100, 2)).toBeCloseTo(0.1, 14); // √(4/400)
    expect(() => relativeVolatilityError(1)).toThrow(RangeError);
    expect(() => relativeVolatilityError(10, -3)).toThrow(RangeError);
  });

  it('gives the delta-method standard error of a Sharpe ratio', () => {
    // Normal: √((1 + 0.25 × 2/4)/100) = √0.01125.
    expect(sharpeStandardError(0.5, 100)).toBeCloseTo(0.10606601717798213, 14);
    // Skewness −1, excess kurtosis 6: (1 + 0.25 × 8/4 + 0.5)/100 = 0.02.
    expect(sharpeStandardError(0.5, 100, -1, 6)).toBeCloseTo(0.1414213562373095, 14);
    // SR = 0 leaves the standard error of a mean in units of σ: 1/√T.
    expect(sharpeStandardError(0, 400)).toBeCloseTo(0.05, 14);
  });

  it('counts the years needed for a target standard error', () => {
    expect(yearsForStandardError(0.2, 0.01)).toBeCloseTo(400, 10);
    expect(() => yearsForStandardError(0.2, 0)).toThrow(RangeError);
  });
});

describe('higher moments', () => {
  it('gives the kurtosis of a two-variance normal mixture', () => {
    expect(mixtureKurtosis(0.5, 1, 3)).toBeCloseTo(3.75, 14); // 3(0.5 + 4.5)/2²
    expect(mixtureKurtosis(0.3, 2, 2)).toBeCloseTo(3, 14);
    expect(mixtureKurtosis(0.2, 5, 1)).toBeGreaterThan(3);
    expect(() => mixtureKurtosis(1.2, 1, 2)).toThrow(RangeError);
  });

  it('puts the normal’s third and fourth moments at 0 and 3', () => {
    expect(normalMomentDensity(1, 4)).toBeCloseTo(0.24197072451914337, 14); // φ(1)
    const h = 0.001;
    let m3 = 0;
    let m4 = 0;
    for (let z = -10; z <= 10 + 1e-9; z += h) {
      m3 += normalMomentDensity(z, 3) * h;
      m4 += normalMomentDensity(z, 4) * h;
    }
    expect(m3).toBeCloseTo(0, 8);
    expect(m4).toBeCloseTo(3, 8);
  });

  it('splits the standardised moments into bins that add up to skewness and kurtosis', () => {
    const edges = [-1, 0, 1, 2];
    const k4 = momentContributions(x, 4, edges);
    // z⁴ = d⁴/100: (0.81 + 0.16 + 0.01)/5 = 0.196 in [−1, 0), 0 in [0, 1), 12.96/5 = 2.592 in [1, 2).
    expect(k4.contributions[0]).toBeCloseTo(0.196, 14);
    expect(k4.contributions[1]).toBe(0);
    expect(k4.contributions[2]).toBeCloseTo(2.592, 14);
    expect(k4.total).toBeCloseTo(2.788, 14);
    expect(k4.total - 3).toBeCloseTo(excessKurtosis(x), 14);
    const k3 = momentContributions(x, 3, edges);
    // z³ = d³/10^1.5: −36/(5 × 31.62…) = −0.2276839915 and 216/(5 × 31.62…) = 1.3661039492.
    expect(k3.contributions[0]).toBeCloseTo(-0.22768399153212334, 14);
    expect(k3.contributions[2]).toBeCloseTo(1.36610394919276, 13);
    expect(k3.total).toBeCloseTo(skewness(x), 14);
    // Values beyond the edges land in the end bins.
    expect(momentContributions(x, 4, [-0.5, 0, 0.5]).total).toBeCloseTo(2.788, 14);
  });

  it('splits a moment into the left tail, the middle and the right tail', () => {
    const { z } = momentContributions(x, 4, [-1, 2]);
    // z = d/√10 with d = [−3, −2, −1, 0, 6]; cut 0.8 keeps −3/√10 = −0.949 in the left tail and 6/√10 in the right.
    const t = momentTails(z, 4, 0.8);
    expect(t.left).toBeCloseTo(81 / 500, 14);
    expect(t.middle).toBeCloseTo(17 / 500, 14);
    expect(t.right).toBeCloseTo(1296 / 500, 14);
    expect([t.nLeft, t.nRight]).toEqual([1, 1]);
    expect(t.left + t.middle + t.right).toBeCloseTo(2.788, 14);
  });
});
