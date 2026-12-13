/**
 * Every number in the prose of chapter 3, recomputed from ff3-monthly and ff25-size-bm-monthly through
 * the library. If the data or the library changes, this test fails before the chapter drifts.
 */
import { describe, expect, test } from 'vitest';
import ff3 from '../src/data/series/ff3-monthly.json';
import ff25 from '../src/data/series/ff25-size-bm-monthly.json';
import type { Series } from '../src/lib/data/series';
import { cdf, invCdf } from '../src/lib/math/normal';
import { deviationSums, lineThroughMeans, noiseLevels, rSquaredParts, slopeWeights, topWeightShare } from '../src/lib/stats/leastSquares';
import { ols } from '../src/lib/stats/ols';
import { DEFAULT_SEED, SQUARES_START_SLOPE, WINDOW, lastMonths, marketSample, simulatedSample, type RegressionSample } from '../src/components/plots/regressionSample';

const full = marketSample(ff3 as unknown as Series<'ff3-monthly'>, ff25 as unknown as Series<'ff25-size-bm-monthly'>);
const recent = lastMonths(full);
const fixed = (v: number, digits: number) => v.toFixed(digits);
const percent = (v: number, digits: number) => (v * 100).toFixed(digits);
const both = (s: RegressionSample) => [ols(s.y, [s.x]), ols(s.y, [s.x], { errors: 'white' })];

describe('chapter 3 prose numbers', () => {
  test('samples', () => {
    expect([full.dates[0], full.dates.at(-1), full.dates.length]).toEqual(['1926-07-01', '2026-08-01', 1202]);
    expect([recent.dates[0], recent.dates.at(-1), WINDOW]).toEqual(['2021-09-01', '2026-08-01', 60]);
  });

  test('last five years: big value stocks on the market', () => {
    const [c, w] = both(recent);
    expect(fixed(c.coefficients[1], 2)).toBe('1.14');
    expect(percent(c.coefficients[0], 2)).toBe('1.33'); // intercept, % a month
    expect(fixed(c.tStats[0], 2)).toBe('2.05');
    expect(percent(c.r2, 1)).toBe('53.6');
    expect([fixed(c.standardErrors[1], 3), fixed(c.tStats[1], 2)]).toEqual(['0.140', '8.18']);
    expect([fixed(w.standardErrors[1], 3), fixed(w.tStats[1], 2)]).toEqual(['0.175', '6.53']);
    expect(fixed((c.coefficients[1] - 1) / c.standardErrors[1], 2)).toBe('1.02'); // t for beta = 1
    expect(fixed(c.coefficients[1] - 2 * c.standardErrors[1], 2)).toBe('0.86');
    expect(fixed(c.coefficients[1] + 2 * c.standardErrors[1], 2)).toBe('1.42');
  });

  test('all 1,202 months', () => {
    const [c, w] = both(full);
    expect([fixed(c.coefficients[1], 2), percent(c.r2, 1)]).toEqual(['1.30', '66.7']);
    expect([fixed(c.standardErrors[1], 3), fixed(w.standardErrors[1], 3)]).toEqual(['0.027', '0.069']);
    expect(fixed(w.standardErrors[1] / c.standardErrors[1], 1)).toBe('2.6');
    expect(fixed((c.coefficients[1] - 1) / c.standardErrors[1], 1)).toBe('11.5');
    expect(fixed((c.coefficients[1] - 1) / w.standardErrors[1], 1)).toBe('4.4');
    const big = full.dates.filter((_, t) => Math.abs(full.x[t]) > 0.25);
    expect(big.length).toBe(4); // market moves above 25% in a month
    expect(big.every((d) => d >= '1931-01-01' && d <= '1933-12-01')).toBe(true);
    const largest = full.dates.map((d, t) => [d, c.residuals[t] ** 2] as const).sort((p, q) => q[1] - p[1]).slice(0, 10);
    expect(largest.filter(([d]) => d.startsWith('193')).length).toBe(9);
  });

  test('normal approximations', () => {
    expect(fixed(invCdf(0.975), 2)).toBe('1.96');
    expect(percent(2 * cdf(2) - 1, 0)).toBe('95'); // estimate ± 2 se
  });

  test('seeded simulation, true beta 1.2', () => {
    expect(DEFAULT_SEED).toBe(1);
    const [ec, ew] = both(simulatedSample(DEFAULT_SEED, false));
    expect([fixed(ec.coefficients[1], 2), fixed(ec.standardErrors[1], 3), fixed(ew.standardErrors[1], 3)]).toEqual(['1.32', '0.121', '0.119']);
    const [fc, fw] = both(simulatedSample(DEFAULT_SEED, true));
    expect([fixed(fc.coefficients[1], 2), fixed(fc.standardErrors[1], 3), fixed(fw.standardErrors[1], 3)]).toEqual(['1.23', '0.111', '0.158']);
    expect(fixed(fw.standardErrors[1] / fc.standardErrors[1], 1)).toBe('1.4');
    const [gc, gw] = both(simulatedSample(4, true)); // three re-rolls of the fanning case
    expect([fixed(gc.coefficients[1], 2), fixed(gc.standardErrors[1], 3), fixed(gw.standardErrors[1], 3)]).toEqual(['1.56', '0.100', '0.189']);
    const band = (f: typeof gc) => [-2, 2].map((k) => fixed(f.coefficients[1] + k * f.standardErrors[1], 2));
    expect([band(gc), band(gw)]).toEqual([['1.36', '1.76'], ['1.18', '1.94']]);
    expect(simulatedSample(DEFAULT_SEED, true).x.length).toBe(60);
  });

  test('the squares and plank widgets', () => {
    const sq = (v: number) => Math.round(v * 1e4).toLocaleString('en-US');
    const { sxx, sxy } = deviationSums(recent.x, recent.y);
    expect([fixed(SQUARES_START_SLOPE, 2), sq(lineThroughMeans(recent.x, recent.y, SQUARES_START_SLOPE).sse)]).toEqual(['0.50', '1,959']);
    expect([sq(rSquaredParts(recent.x, recent.y).sse), fixed(sxy / sxx, 2)]).toEqual(['1,434', '1.14']); // lowest area
    expect([sq(sxy), sq(sxx)]).toEqual(['1,450', '1,268']); // rectangles
    expect(Math.ceil(0.1 * recent.x.length)).toBe(6);
    expect([percent(topWeightShare(slopeWeights(recent.x), 0.1), 0), percent(topWeightShare(slopeWeights(full.x), 0.1), 0)]).toEqual(['41', '62']);
    const ratio = (s: RegressionSample) => noiseLevels(s.x, ols(s.y, [s.x]).residuals).ratio;
    expect([fixed(ratio(recent), 2), fixed(ratio(full), 2)]).toEqual(['1.25', '2.60']);
  });

  test('worked example: the hook from six sums, in percent', () => {
    const x = recent.x.map((v) => v * 100);
    const y = recent.y.map((v) => v * 100);
    const T = x.length;
    const sum = (v: number[]) => v.reduce((a, b) => a + b, 0);
    const { xBar, yBar, sxx, sxy, syy } = deviationSums(x, y);
    expect([fixed(sum(x), 3), fixed(sum(y), 3), fixed(xBar, 5), fixed(yBar, 5)]).toEqual(['44.220', '130.604', '0.73700', '2.17673']);
    expect([fixed(x[0], 2), fixed(y[0], 4), fixed(x[0] - xBar, 3), fixed(y[0] - yBar, 4)]).toEqual(['-4.40', '0.6758', '-5.137', '-1.5009']);
    expect([fixed((x[0] - xBar) ** 2, 3), fixed((x[0] - xBar) * (y[0] - yBar), 3)]).toEqual(['26.389', '7.710']);
    expect([fixed(sxx, 3), fixed(sxy, 3)]).toEqual(['1268.293', '1449.587']);
    const b = sxy / sxx;
    const a = yBar - b * xBar;
    expect([fixed(b, 5), fixed(b * xBar, 5), fixed(a, 5)]).toEqual(['1.14294', '0.84235', '1.33438']);
    const e = y.map((v, t) => v - a - b * x[t]);
    // Printed from the rounded slope, 1.14294 × 4.40 = 5.02894; the unrounded residual agrees to 1e-5.
    expect([fixed(1.14294 * 4.4, 5), fixed(0.6758 - 1.33438 + 5.02894, 5)]).toEqual(['5.02894', '4.37036']);
    expect(Math.abs(e[0] - 4.37036)).toBeLessThan(2e-5);
    const sse = sum(e.map((v) => v * v));
    expect([fixed(sse, 2), fixed(sse / (T - 2), 3), fixed(Math.sqrt(sse / (T - 2) / sxx), 5)]).toEqual(['1434.48', '24.732', '0.13964']);
    const middle = sum(x.map((v, t) => (v - xBar) ** 2 * e[t] ** 2));
    expect([fixed(middle, 0), fixed((x[0] - xBar) ** 2 * e[0] ** 2, 1), fixed(Math.sqrt(middle), 2), fixed(221.93 / 1268.293, 5)])
      .toEqual(['49251', '504.0', '221.93', '0.17498']);
    // The arithmetic as printed, from the rounded inputs of each step.
    expect([fixed(1.14294 / 0.13964, 2), fixed(1.14294 / 0.17498, 2), fixed(0.14294 / 0.13964, 2)]).toEqual(['8.18', '6.53', '1.02']);
    expect([fixed(1.14294 - 0.27928, 2), fixed(1.14294 + 0.27928, 2), fixed(2 * 0.13964, 5)]).toEqual(['0.86', '1.42', '0.27928']);
    expect([fixed(syy, 2), fixed(sse / syy, 5), fixed(1 - sse / syy, 3)]).toEqual(['3091.28', '0.46404', '0.536']);
    expect([fixed(1449.587 / 1268.293, 5), fixed(2.17673 - 0.84235, 5), fixed(1434.48 / 58, 3), fixed(24.732 / 1268.293, 6), fixed(Math.sqrt(0.0195), 5)])
      .toEqual(['1.14294', '1.33438', '24.732', '0.019500', '0.13964']);
    expect(fixed(0.17498 / 0.13964, 2)).toBe('1.25');
  });
});
