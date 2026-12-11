/**
 * Every number in the prose of chapter 41, recomputed from gsw-zero-coupon and the seeded simulations through the
 * library and the widgets' sample helper. If the data or the library changes, this test fails before the chapter
 * drifts.
 */
import { describe, expect, test } from 'vitest';
import gsw from '../src/data/series/gsw-zero-coupon.json';
import type { Series } from '../src/lib/data/series';
import { gswCurve, holdingReturns } from '../src/lib/finance/bonds';
import {
  forwardSpreadRegression, perfectForesightRegression, populationSlope, slopeDistribution, slopesByMaturity,
  yieldChangeRegression,
} from '../src/lib/finance/expectationsHypothesis';
import { arithmeticMean } from '../src/lib/finance/returns';
import { ols } from '../src/lib/stats/ols';
import {
  expectationsWorld, MOVING_PREMIUM, SPREAD_MATURITIES, SPREAD_OPTIONS, simulatedCurve,
} from '../src/components/plots/expectationsSample';
import { DEFAULT_SEED } from '../src/components/plots/predictiveSample';

const curve = gswCurve(gsw as unknown as Series<'gsw-zero-coupon'>);
const fixed = (v: number, digits: number) => v.toFixed(digits);
const points = (v: number, digits = 2) => (v * 100).toFixed(digits);
const percent = (v: number, digits = 1) => (v * 100).toFixed(digits);
const month = (date: string) => date.slice(0, 7);
const dy = (n: number) => yieldChangeRegression(curve, n, SPREAD_OPTIONS);
const rx = (n: number) => forwardSpreadRegression(curve, n, SPREAD_OPTIONS);
const world = expectationsWorld(curve, 'constant');
const band = (n: number, regression: 'yieldChange' | 'excessReturn', observed: number) =>
  slopeDistribution(DEFAULT_SEED, world, n, { months: curve.dates.length, regression, observed });
const quantiles = (d: ReturnType<typeof band>) => d.quantiles.map((q) => fixed(q.value, 2));

describe('chapter 41 prose numbers', () => {
  test('hook: the steepest month, and steep months against the rest', () => {
    const spreads = curve.y.map((row) => row[9] - row[0]);
    const steepest = spreads.indexOf(Math.max(...spreads));
    expect([month(curve.dates[steepest]), points(spreads[steepest])]).toEqual(['1992-09', '3.79']);
    const fit = dy(10);
    const at = fit.dates.indexOf(curve.dates[steepest]);
    expect(points(fit.points[at].y)).toBe('-1.46');
    const steep = fit.points.filter((p) => 9 * p.x > 0.02);
    const rest = fit.points.filter((p) => 9 * p.x <= 0.02);
    expect([steep.length, rest.length]).toEqual([128, 327]);
    const mean = (ps: typeof steep, key: 'x' | 'y') => arithmeticMean(ps.map((p) => p[key]));
    expect(points(mean(steep, 'x') - mean(rest, 'x'))).toBe('0.23');
    expect(points(mean(rest, 'y') - mean(steep, 'y'))).toBe('0.47');
    expect([points(mean(steep, 'y')), points(mean(rest, 'y'))]).toEqual(['-0.53', '-0.06']);
    expect(steep.filter((p) => p.y < 0).length).toBe(101);
  });

  test('intuition: the 10-year scatter in the data and in the seeded worlds', () => {
    const fit = dy(10);
    expect([fixed(fit.slope, 2), fixed(fit.tStatOne, 2)]).toEqual(['-1.25', '-3.20']);
    const constant = yieldChangeRegression(simulatedCurve(curve, DEFAULT_SEED, 'constant'), 10, SPREAD_OPTIONS);
    const moving = yieldChangeRegression(simulatedCurve(curve, DEFAULT_SEED, 'moving'), 10, SPREAD_OPTIONS);
    expect([fixed(constant.slope, 2), fixed(moving.slope, 2)]).toEqual(['2.45', '-0.18']);
    expect([curve.dates.length, constant.nobs]).toEqual([479, 467]);
    expect(populationSlope(world, 10)).toBeCloseTo(1, 12);
    expect(fixed(populationSlope(expectationsWorld(curve, 'moving'), 10), 2)).toBe('-0.68');
  });

  test('formalisation: perfect foresight, with Newey–West errors', () => {
    const pfs = [2, 5, 10].map((n) => perfectForesightRegression(curve, n, { errors: 'newey-west' }));
    expect(pfs.map((p) => `${fixed(p.slope, 2)} (${fixed(p.standardError, 2)})`)).toEqual(['0.73 (0.30)', '1.09 (0.32)', '1.04 (0.06)']);
    expect(pfs.map((p) => p.lags)).toEqual([18, 72, 162]);
    const ten = perfectForesightRegression(curve, 10);
    expect([ten.lags, ten.lags - 1, ten.nobs, month(ten.dates[0]), month(ten.dates.at(-1)!)]).toEqual([108, 107, 306, '1985-11', '2017-09']);
    expect(ten.standardError).toBeNaN();
  });

  test('formalisation: the 2-year forward-spread slopes add up to 1', () => {
    const { excessReturn, shortRateChange } = rx(2);
    expect([fixed(excessReturn.slope, 2), fixed(shortRateChange.slope, 2)]).toEqual(['0.27', '0.73']);
    expect(excessReturn.slope + shortRateChange.slope).toBeCloseTo(1, 12);
  });

  test('formalisation: overlap and the tables', () => {
    const fits = [2, 5, 10, 20].map(dy);
    expect(fits.map((f) => [f.nobs, f.lags, month(f.dates[0]), month(f.dates.at(-1)!)])).toEqual(
      Array(4).fill([455, 11, '1985-11', '2025-09']),
    );
    expect(Math.round(455 / 12)).toBe(38);
    expect(fits.map((f) => `${fixed(f.slope, 2)} (${fixed(f.standardError, 2)})`)).toEqual([
      '0.47 (0.68)', '-0.32 (0.70)', '-1.25 (0.70)', '-2.09 (1.02)',
    ]);
    expect(fits.map((f) => fixed(f.tStatOne, 2))).toEqual(['-0.79', '-1.89', '-3.20', '-3.03']);
    const returns = [2, 5, 10, 20].map((n) => rx(n).excessReturn);
    expect(returns.map((f) => `${fixed(f.slope, 2)} (${fixed(f.standardError, 2)})`)).toEqual([
      '0.27 (0.34)', '0.75 (0.39)', '1.40 (0.51)', '2.13 (0.95)',
    ]);
    expect(returns.map((f) => fixed(f.tStat, 2))).toEqual(['0.79', '1.95', '2.75', '2.24']);
  });

  test('formalisation: signs and order across maturities 2 to 20', () => {
    const change = slopesByMaturity(curve, 'yieldChange', SPREAD_MATURITIES, SPREAD_OPTIONS);
    const excess = slopesByMaturity(curve, 'excessReturn', SPREAD_MATURITIES, SPREAD_OPTIONS);
    expect(change.every((r) => r.slope < 1)).toBe(true);
    expect(change.filter((r) => r.slope < 0).map((r) => r.n)).toEqual(SPREAD_MATURITIES.filter((n) => n >= 4));
    expect(excess.every((r) => r.slope > 0)).toBe(true);
    expect(excess.every((r, i) => i === 0 || r.slope > excess[i - 1].slope)).toBe(true);
  });

  test('formalisation: how far chance moves the slope', () => {
    const a = world.shortRate.phi ** 12;
    expect([fixed(a, 3), fixed(2 / (1 - a), 1)]).toEqual(['0.914', '23.2']);
    const runs = [2, 5, 10].map((n) => band(n, 'yieldChange', dy(n).slope));
    expect(runs.map((d) => d.slopes.length)).toEqual([500, 500, 500]);
    expect(curve.dates.length).toBe(479);
    expect(quantiles(runs[0])).toEqual(['0.36', '1.60', '2.83', '4.66', '7.88']);
    expect(quantiles(runs[2])).toEqual(['0.43', '1.54', '2.64', '4.27', '7.15']);
    expect(runs.map((d) => percent(d.shareAtOrBelow!))).toEqual(['6.6', '1.4', '0.2']);
  });

  test('formalisation: the identity, and the world with a moving premium', () => {
    const n = 10;
    const returns = holdingReturns(curve, n);
    const row = new Map(curve.dates.map((date, t) => [date, t]));
    const spread = returns.map(({ date }) => curve.y[row.get(date)!][n - 1] - curve.y[row.get(date)!][0]);
    const slope = ols(returns.map((h) => h.rx), [spread]).coefficients[1];
    expect(1 - slope).toBeCloseTo(dy(n).slope, 10);
    expect(fixed(slope, 2)).toBe('2.25');
    expect(MOVING_PREMIUM.phi).toBe(0.95);
    const moving = expectationsWorld(curve, 'moving');
    expect([2, 5, 10].map((m) => fixed(populationSlope(moving, m), 2))).toEqual(['-0.77', '-0.76', '-0.68']);
  });

  test('playground: slopes by maturity and the bands at 10 years', () => {
    expect([fixed(dy(2).slope, 2), fixed(dy(20).slope, 2)]).toEqual(['0.47', '-2.09']);
    expect([fixed(rx(2).excessReturn.slope, 2), fixed(rx(20).excessReturn.slope, 2)]).toEqual(['0.27', '2.13']);
    const change = band(10, 'yieldChange', dy(10).slope);
    expect([quantiles(change)[0], quantiles(change)[2], quantiles(change)[4], percent(change.shareAtOrBelow!)]).toEqual(['0.43', '2.64', '7.15', '0.2']);
    const excess = band(10, 'excessReturn', rx(10).excessReturn.slope);
    expect([quantiles(excess)[0], quantiles(excess)[4]]).toEqual(['-3.44', '0.32']);
    expect(excess.shareAtOrBelow).toBe(1);
  });

  test('quiz: the predicted change and the forward-spread t-statistic', () => {
    expect(2 / (5 - 1)).toBe(0.5);
    const ten = rx(10).excessReturn;
    expect([fixed(ten.slope, 2), fixed(ten.standardError, 2), fixed(ten.tStat, 2)]).toEqual(['1.40', '0.51', '2.75']);
  });
});
