/**
 * Every number in the prose of chapter 47, recomputed from ff3-monthly, ff25-size-bm-monthly and
 * gsw-svensson-parameters through the widgets' entropySample, and from the model formulas of entropy.ts. If the data
 * or the library changes, this test fails before the chapter drifts.
 */
import { describe, expect, test } from 'vitest';
import ff25 from '../src/data/series/ff25-size-bm-monthly.json';
import ff3 from '../src/data/series/ff3-monthly.json';
import gsw from '../src/data/series/gsw-svensson-parameters.json';
import { DEFAULT_SIGMA, entropyViews, JUMPS, sdfEntropy, type EntropyData } from '../src/components/plots/entropySample';
import { jumpEntropy, lognormalMaxSharpe } from '../src/lib/finance/entropy';

const views = entropyViews({ 'ff3-monthly': ff3, 'ff25-size-bm-monthly': ff25, 'gsw-svensson-parameters': gsw } as unknown as EntropyData);
const [all, recent] = [views.presets.all, views.presets.gsw];
const f = (v: number, digits = 4) => v.toFixed(digits);
const pct = (v: number) => (v * 100).toFixed(2);
const estimate = ({ value, se }: { value: number; se: number }, digits = 4) => [f(value, digits), f(se, digits)];

describe('chapter 47 prose numbers', () => {
  test('hook: the market and ME1-BM5 over every month', () => {
    expect([all.estimate.start, all.estimate.end, all.estimate.months]).toEqual(['1926-07-01', '2026-08-01', 1202]);
    expect([pct(all.assets.market.bound.value), pct(all.assets.market.bound.se)]).toEqual(['0.55', '0.16']);
    expect(all.assets.largest.name).toBe('ME1-BM5');
    expect([pct(all.assets.largest.bound.value), pct(all.assets.largest.bound.se)]).toEqual(['0.97', '0.26']);
  });

  test('intuition: the opening view of both widgets and the first try-this', () => {
    expect(DEFAULT_SIGMA).toBe(0.1);
    expect([f(sdfEntropy(0.1, 'normal')), f(all.assets.market.bound.value)]).toEqual(['0.0050', '0.0055']);
    expect([f(sdfEntropy(0.11, 'normal')), f(lognormalMaxSharpe(0.11), 3), f(all.assets.market.sharpe.value, 3)]).toEqual(['0.0060', '0.110', '0.131']);
    expect(sdfEntropy(0.11, 'normal')).toBeGreaterThan(all.assets.market.bound.value);
    expect(lognormalMaxSharpe(0.11)).toBeLessThan(all.assets.market.sharpe.value);
  });

  test('formalisation: the jump model of Backus, Chernov & Zin, Table 4', () => {
    expect([JUMPS.gamma, JUMPS.jumpIntensity * 12, JUMPS.jumpMean, JUMPS.jumpSd]).toEqual([5, 0.01, -0.3, 0.15]);
    const column2 = jumpEntropy({ ...JUMPS, sigmaN: 0.0094 });
    expect([f(column2.jump), f(column2.normal), f(column2.total)]).toEqual(['0.0029', '0.0011', '0.0040']);
    expect(column2.jump / all.assets.market.bound.value).toBeGreaterThan(0.5);
    const column1 = jumpEntropy({ ...JUMPS, sigmaN: 0.0135, jumpIntensity: 0 });
    expect([f(column1.total), f(column1.total + column2.jump)]).toEqual(['0.0023', '0.0051']);
  });

  test('formalisation: the bound on our data', () => {
    expect([all.estimate.months, all.estimate.lags, estimate(all.assets.market.bound), estimate(all.assets.largest.bound)])
      .toEqual([1202, 6, ['0.0055', '0.0016'], ['0.0097', '0.0026']]);
    expect([recent.estimate.start, recent.estimate.end, recent.estimate.months, recent.estimate.lags]).toEqual(['1985-11-01', '2026-08-01', 490, 5]);
    expect([recent.assets.largest.name, estimate(recent.assets.market.bound), estimate(recent.assets.largest.bound)])
      .toEqual(['ME1-BM5', ['0.0067', '0.0020'], ['0.0088', '0.0031']]);
    const { value, se } = all.assets.market.bound;
    expect(f((0.01 - value) / se, 1)).toBe('2.8');
  });

  test('formalisation: the permanent part against Alvarez & Jermann', () => {
    const [y25, y29] = views.permanent.yield;
    const [h25, h29] = views.permanent.holding;
    expect([y25.maturityMonths, y29.maturityMonths, y25.start, y25.end, y25.months, y25.skipped]).toEqual([300, 348, '1985-12-31', '2026-08-31', 466, 23]);
    expect([estimate(y25.ratio, 2), estimate(y29.ratio, 2)]).toEqual([['0.74', '0.08'], ['0.74', '0.08']]);
    expect([estimate(h25.ratio, 2), estimate(h29.ratio, 2)]).toEqual([['0.42', '0.35'], ['0.39', '0.40']]);
    expect([y25.probNegative, y29.probNegative].map((p) => (p * 100).toFixed(1))).toEqual(['0.5', '0.5']);
    expect(f(h25.probNegative, 2)).toBe('0.16');
    expect([pct(h25.termPremium.value), pct(y25.termPremium.value)]).toEqual(['0.40', '0.18']);
  });

  test('playground: the try-this prompts', () => {
    expect([f(recent.assets.market.bound.value), f(recent.assets.market.sharpe.value, 3)]).toEqual(['0.0067', '0.173']);
    expect([f(sdfEntropy(0.12, 'normal')), f(lognormalMaxSharpe(0.12), 3)]).toEqual(['0.0072', '0.120']);
    expect(lognormalMaxSharpe(0.17)).toBeLessThan(recent.assets.market.sharpe.value);
    expect([f(lognormalMaxSharpe(0.175), 3), lognormalMaxSharpe(0.175) >= recent.assets.market.sharpe.value]).toEqual(['0.176', true]);

    const largest = all.assets.largest;
    expect([f(largest.bound.value), f(sdfEntropy(0.14, 'normal')), sdfEntropy(0.135, 'normal') < largest.bound.value]).toEqual(['0.0097', '0.0098', true]);
    expect([f(largest.sharpe.value, 3), f(lognormalMaxSharpe(0.15), 3), lognormalMaxSharpe(0.145) < largest.sharpe.value]).toEqual(['0.148', '0.151', true]);

    expect([f(sdfEntropy(0.1, 'normal')), f(sdfEntropy(0.1, 'jumps')), f(sdfEntropy(0.12, 'jumps'))]).toEqual(['0.0050', '0.0079', '0.0101']);
    expect(sdfEntropy(0.12, 'normal')).toBeLessThan(largest.bound.value);
    expect(sdfEntropy(0.12, 'jumps')).toBeGreaterThan(largest.bound.value);
  });

  test('check yourself: the lognormal entropy at 0.12', () => {
    expect([f(0.12 ** 2), f(sdfEntropy(0.12, 'normal'))]).toEqual(['0.0144', '0.0072']);
  });
});
