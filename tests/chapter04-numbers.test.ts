/**
 * Every number in the prose of chapter 4, recomputed from shiller-monthly and the seeded
 * simulation through the library. If the data or the library changes, this test fails
 * before the chapter drifts.
 */
import { describe, expect, test } from 'vitest';
import shiller from '../src/data/series/shiller-monthly.json';
import type { Series } from '../src/lib/data/series';
import { arithmeticMean } from '../src/lib/finance/returns';
import {
  autocorrelations, bartlettMultiplier, bartlettShareOverlap, bartlettWeights, overlapCorrelation, overlapMeanVariance,
} from '../src/lib/stats/autocorr';
import { ols } from '../src/lib/stats/ols';
import {
  DEFAULT_SEED, hacPath, MAX_LAG, overlappingSums, shillerLogReturns, SIM_MONTHS, SIM_SIGMA, simulatedLogReturns,
} from '../src/components/plots/hacSample';

const data = shillerLogReturns(shiller as unknown as Series<'shiller-monthly'>);
const fixed = (v: number, digits: number) => v.toFixed(digits);
const pp = (v: number, digits: number) => (v * 100).toFixed(digits);
const trueSE = (n: number) => Math.sqrt(overlapMeanVariance(12, n, SIM_SIGMA ** 2));
const pct1 = (v: number) => (v * 100).toFixed(1);
/** Round like the chapter prints: `digits` decimals. */
const round = (v: number, digits: number) => Number(v.toFixed(digits));

describe('chapter 4 prose numbers', () => {
  test('hook: overlapping and non-overlapping 12-month returns', () => {
    expect([data.dates[0], data.dates.at(-1), data.r.length]).toEqual(['1881-02-01', '2023-06-01', 1709]);
    const h = hacPath(data.r, 12);
    expect(h.y.length).toBe(1698);
    expect(pp(h.mean, 1)).toBe('8.7');
    // Classical OLS and Newey–West with L = 0 agree to the reported digits.
    const classical = ols(h.y, []);
    expect([pp(classical.standardErrors[0], 2), fixed(classical.tStats[0], 1)]).toEqual(['0.44', '19.7']);
    expect([pp(h.se[0], 2), fixed(h.mean / h.se[0], 1)]).toEqual(['0.44', '19.7']);
    // 142 separate 12-month blocks from February 1881.
    const blocks: number[] = [];
    for (let s = 0; s + 12 <= data.r.length; s += 12) blocks.push(data.r.slice(s, s + 12).reduce((a, b) => a + b, 0));
    const fit = ols(blocks, []);
    expect([blocks.length, pp(fit.coefficients[0], 1), pp(fit.standardErrors[0], 2), fixed(fit.tStats[0], 1)])
      .toEqual([142, '8.7', '1.45', '6.0']);
    expect(Math.round(fit.standardErrors[0] / h.se[0])).toBe(3); // "three times more precise"
  });

  test('intuition: shared months and the seeded OverlapDemo', () => {
    expect(fixed(overlapCorrelation(12, 1), 2)).toBe('0.92');
    expect(overlapCorrelation(12, 12)).toBe(0);
    const y = overlappingSums(simulatedLogReturns(DEFAULT_SEED), 12);
    expect(fixed(autocorrelations(y, 1)[1], 2)).toBe('0.91');
  });

  test('formalisation: MA(k-1) algebra and Bartlett weights', () => {
    // S = k² sigma²: overlapMeanVariance(k, n, 1) * n tends to k² for long samples.
    expect(overlapMeanVariance(12, 1e7, 1) * 1e7).toBeCloseTo(144, 2);
    expect(fixed(Math.sqrt(12), 2)).toBe('3.46');
    expect(bartlettWeights(11)[6]).toBe(0.5);
    expect([overlapCorrelation(12, 1), overlapCorrelation(12, 11)]).toEqual([11 / 12, 1 / 12]);
  });

  test('playground: shiller-monthly, 12-month and 1-month returns', () => {
    const h = hacPath(data.r, 12);
    expect([fixed(h.rho[1], 2), fixed(h.rho[11], 2)]).toEqual(['0.95', '0.07']);
    expect([pp(h.se[12], 2), fixed(h.mean / h.se[12], 1)]).toEqual(['1.30', '6.7']);
    expect([pp(h.se[24], 2), fixed(h.mean / h.se[24], 1)]).toEqual(['1.38', '6.3']);
    expect(MAX_LAG).toBe(24);
    expect(fixed(h.se[24] / h.se[0], 1)).toBe('3.1');
    expect(pp(2 * h.se[24], 1)).toBe('2.8');
    const m = hacPath(data.r, 1);
    expect([pp(m.se[0] * 12, 2), fixed(m.rho[1], 2), pp(m.se[24] * 12, 2)]).toEqual(['1.19', '0.26', '1.49']);
    expect(pp(arithmeticMean(data.r) * 12, 1)).toBe('8.7');
  });

  test('playground: seeded simulation', () => {
    expect([SIM_MONTHS / 12, pp(0.005 * 12, 0), DEFAULT_SEED]).toEqual([50, '6', 1]);
    const s1 = hacPath(simulatedLogReturns(DEFAULT_SEED), 12);
    expect(pp(trueSE(s1.y.length), 2)).toBe('2.22');
    expect([pp(s1.se[0], 2), fixed(s1.mean / s1.se[0], 1), pp(s1.se[24], 2)]).toEqual(['0.66', '7.9', '1.97']);
    // Re-roll adds 1 to the seed: three presses from seed 1 reach seed 4.
    const s4 = hacPath(simulatedLogReturns(DEFAULT_SEED + 3), 12);
    expect(pp(s4.mean, 1)).toBe('-0.6');
    expect(0.06 - s4.mean).toBeGreaterThan(0.06); // misses the true 6% by more than six points
  });

  test('playground: Newey–West understates on average in the simulation', () => {
    const seeds = Array.from({ length: 200 }, (_, i) => i + 1);
    const se24 = seeds.map((seed) => hacPath(simulatedLogReturns(seed), 12).se[24]);
    const average = arithmeticMean(se24);
    expect(pp(average, 2)).toBe('2.00');
    expect(average).toBeLessThan(trueSE(SIM_MONTHS - 11));
  });

  test('formalisation: the grid widget and the share (4.10)', () => {
    // First CovarianceGrid (k = 12): one row holds 144 σ²; the classical view keeps the diagonal, 12 σ².
    expect([12 * 12, 144 * bartlettShareOverlap(12, 0)]).toEqual([144, 12]);
    expect([pct1(bartlettShareOverlap(12, 0)), pct1(Math.sqrt(bartlettShareOverlap(12, 0)))]).toEqual(['8.3', '28.9']);
    expect(Math.sqrt(bartlettShareOverlap(12, 0))).toBeCloseTo(1 / Math.sqrt(12), 15);
    expect(bartlettShareOverlap(1, 0)).toBe(1); // k = 1: the classical formula is right
    // Second CovarianceGrid starts at L = 11, then L = 24.
    expect([pct1(bartlettShareOverlap(12, 11)), pct1(Math.sqrt(bartlettShareOverlap(12, 11)))]).toEqual(['66.9', '81.8']);
    expect([pct1(bartlettShareOverlap(12, 24)), pct1(Math.sqrt(bartlettShareOverlap(12, 24)))]).toEqual(['84.1', '91.7']);
    // "How to choose L": 67% and 18% too small; 84% and 8% too small; L must reach 40 to come within 5%.
    expect([(bartlettShareOverlap(12, 11) * 100).toFixed(0), ((1 - Math.sqrt(bartlettShareOverlap(12, 11))) * 100).toFixed(0)]).toEqual(['67', '18']);
    expect([(bartlettShareOverlap(12, 24) * 100).toFixed(0), ((1 - Math.sqrt(bartlettShareOverlap(12, 24))) * 100).toFixed(0)]).toEqual(['84', '8']);
    expect(Math.sqrt(bartlettShareOverlap(12, 40))).toBeGreaterThanOrEqual(0.95);
    expect(Math.sqrt(bartlettShareOverlap(12, 39))).toBeLessThan(0.95);
    // (4.10) in closed form, for every L >= k - 1 the widget reaches.
    for (let L = 11; L <= 48; L++) expect(bartlettShareOverlap(12, L)).toBeCloseTo(1 - 143 / (36 * (L + 1)), 14);
    // The long-sample step of (4.6): 1 - j/T is at least 0.993 for j <= 11 and T = 1,698.
    expect(1 - 11 / 1698).toBeGreaterThanOrEqual(0.993);
  });

  test('playground: the multiplier readout and the Bartlett share of the simulated truth', () => {
    const h = hacPath(data.r, 12);
    expect([bartlettMultiplier(h.rho, 12).toFixed(3), Math.sqrt(bartlettMultiplier(h.rho, 12)).toFixed(3)]).toEqual(['8.747', '2.958']);
    expect(h.se[0] * Math.sqrt(bartlettMultiplier(h.rho, 24))).toBeCloseTo(h.se[24], 14); // (4.11)
    // "L = 24 keeps 91.7% of the true standard error, 2.03 points".
    const truth = trueSE(SIM_MONTHS - 11);
    expect(pp(truth * Math.sqrt(bartlettShareOverlap(12, 24)), 2)).toBe('2.03');
  });

  test('worked example: Newey–West at L = 12 by hand', () => {
    const h = hacPath(data.r, 12);
    const fit = ols(h.y, []);
    const e = fit.residuals.map((v) => v * 100); // percent
    const T = e.length;
    const sumY = h.y.reduce((a, b) => a + b, 0) * 100;
    const sse = e.reduce((a, v) => a + v * v, 0);
    const lag1 = e.slice(1).reduce((a, v, i) => a + v * e[i], 0);

    // Step 1: the mean.
    expect([T, sumY.toFixed(2)]).toEqual([1698, '14765.37']);
    expect((14765.37 / 1698).toFixed(5)).toBe('8.69574');
    expect((h.mean * 100).toFixed(5)).toBe('8.69574');
    // Step 2: the first row, February 1881 to January 1882.
    expect([data.dates[0], data.dates[11]]).toEqual(['1881-02-01', '1882-01-01']);
    expect([(h.y[0] * 100).toFixed(5), e[0].toFixed(5)]).toEqual(['0.30563', '-8.39011']);
    expect((0.30563 - 8.69574).toFixed(5)).toBe('-8.39011');
    // Step 3: the squared residuals and Gamma_0.
    expect(sse.toFixed(2)).toBe('560833.58');
    expect((560833.58 / 1698).toFixed(4)).toBe('330.2907');
    expect(Math.sqrt(330.2907).toFixed(2)).toBe('18.17');
    // Step 4: se_0, and the classical standard error.
    expect((330.2907 / 1698).toFixed(6)).toBe('0.194517');
    expect(Math.sqrt(0.194517).toFixed(5)).toBe('0.44104');
    expect((h.se[0] * 100).toFixed(5)).toBe('0.44104');
    expect((fit.standardErrors[0] * 100).toFixed(5)).toBe('0.44117');
    // Step 5: the first autocorrelation.
    expect(lag1.toFixed(2)).toBe('532011.37');
    expect((532011.37 / 560833.58).toFixed(5)).toBe('0.94861');
    expect(h.rho[1].toFixed(5)).toBe('0.94861');
    // Steps 6 to 8: (13 - j) times each autocorrelation, to four decimals.
    const printedAc = [0.9486, 0.8675, 0.7847, 0.7050, 0.6258, 0.5433, 0.4610, 0.3758, 0.2823, 0.1788, 0.0712, -0.0243];
    expect(h.rho.slice(1, 13).map((v) => v.toFixed(4))).toEqual(printedAc.map((v) => v.toFixed(4)));
    const printedProducts = [11.3832, 9.5425, 7.8470, 6.3450, 5.0064, 3.8031, 2.7660, 1.8790, 1.1292, 0.5364, 0.1424, -0.0243];
    printedAc.forEach((ac, i) => expect(round((12 - i) * ac, 4)).toBe(printedProducts[i]));
    // Step 9: the sum over 13.
    expect(round(printedProducts.reduce((a, b) => a + b, 0), 4)).toBe(50.3559);
    expect((50.3559 / 13).toFixed(5)).toBe('3.87353');
    // Step 10: the multiplier, which matches the widget's.
    expect((1 + 2 * 3.87353).toFixed(5)).toBe('8.74706');
    expect(bartlettMultiplier(h.rho, 12).toFixed(3)).toBe('8.747');
    // Step 11: se_12.
    expect(Math.sqrt(8.74706).toFixed(5)).toBe('2.95754');
    expect((0.44104 * 2.95754).toFixed(5)).toBe('1.30439');
    expect((h.se[12] * 100).toFixed(2)).toBe('1.30');
    // Step 12: t-statistics.
    expect((8.69574 / 1.30439).toFixed(2)).toBe('6.67');
    expect((8.69574 / 0.44104).toFixed(2)).toBe('19.72');
    expect(fixed(h.mean / h.se[12], 1)).toBe('6.7');
    // Step 13: what (4.10) predicts for independent months.
    expect(12 ** 2 - 1).toBe(143);
    expect((12 - 143 / 39).toFixed(5)).toBe('8.33333');
    expect((12 * (1 - 143 / (3 * 12 * 13))).toFixed(5)).toBe('8.33333');
    expect((12 * bartlettShareOverlap(12, 12)).toFixed(5)).toBe('8.33333');
    expect(Math.sqrt(8.33333).toFixed(5)).toBe('2.88675');
    // What the numbers mean: three times as large; 8.75 against 8.33; lag-1 autocorrelation 0.26; 2.6 points.
    expect(Math.round(1.30 / 0.44)).toBe(3);
    expect([(8.74706).toFixed(2), (8.33333).toFixed(2)]).toEqual(['8.75', '8.33']);
    expect(hacPath(data.r, 1).rho[1].toFixed(2)).toBe('0.26');
    expect((2 * h.se[12] * 100).toFixed(1)).toBe('2.6');
  });
});
