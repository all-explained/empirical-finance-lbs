/**
 * Every number in the prose of chapter 49, recomputed from the seeded models of dividendStrips.ts, through the
 * widget's helper, and from shiller-monthly through shillerValuation. If the data or the library changes, this test
 * fails before the chapter drifts. The figures of van Binsbergen, Brandt & Koijen (2012) and Gormsen (2021) are
 * theirs and marked so in the prose; they are not recomputed here.
 */
import { describe, expect, test } from 'vitest';
import sh from '../src/data/series/shiller-monthly.json';
import type { Series } from '../src/lib/data/series';
import { shillerValuation } from '../src/components/plots/persistenceSample';
import {
  CHAIN_INDEX, CYCLE_CENTRE, cyclesOf, DEFAULT_SEED, EXPIRIES, QUOTE_NOISE, recoveredStrips, stripView, twoFactor,
} from '../src/components/plots/dividendStripsSample';
import {
  gormsenStrips, gormsenVariant, lucasDefaults, lucasStrips, simulateGormsen, termPremiumRegression,
} from '../src/lib/finance/dividendStrips';

const pct = (v: number, digits = 2) => (v * 100).toFixed(digits);
const firstTenYears = (share: number[]) => share.reduce((a, b) => a + b, 0);
const valuation = shillerValuation(sh as unknown as Series<'shiller-monthly'>);
const cycles = cyclesOf(valuation);
/** One standard deviation of x^D_t is 10 steps of the 61-point grid of ±3 standard deviations. */
const SD_STEPS = 10;
const average = stripView('two-factor', twoFactor.xBar);

describe('chapter 49 prose numbers', () => {
  test('intuition: the stack and the premia at the mean price of discount-rate risk', () => {
    expect(cycles.grid[CYCLE_CENTRE]).toBeCloseTo(twoFactor.xBar, 12);
    expect([pct(firstTenYears(average.share), 1), pct(1 - firstTenYears(average.share), 1)]).toEqual(['10.3', '89.7']);
    expect(pct(firstTenYears(stripView('lucas', twoFactor.xBar).share), 1)).toBe('33.9');
    expect([pct(average.expected[0]), pct(average.expected[119])]).toEqual(['3.46', '2.47']);
    expect(Math.min(...average.expected)).toBeLessThan(average.expected[119]);
  });

  test('formalisation: the first strips from the seeded option chain', () => {
    expect([CHAIN_INDEX, QUOTE_NOISE, DEFAULT_SEED]).toEqual([1000, 0.5, 1]);
    const first = recoveredStrips(average, DEFAULT_SEED);
    const year = first.chain[EXPIRIES.indexOf(12)];
    expect(year.perStrike).toHaveLength(13);
    expect([year.median.toFixed(2), first.cumulative[11].toFixed(2)]).toEqual(['11.08', '11.20']);
    expect([Math.min(...year.perStrike).toFixed(2), Math.max(...year.perStrike).toFixed(2)]).toEqual(['9.60', '13.04']);
    expect(recoveredStrips(average, DEFAULT_SEED + 1).chain[EXPIRIES.indexOf(12)].median.toFixed(2)).toBe('11.47');
    expect([(QUOTE_NOISE * Math.SQRT2).toFixed(2), (first.cumulative[11] / 12).toFixed(2)]).toEqual(['0.71', '0.93']);
  });

  test('formalisation: the Lucas benchmark', () => {
    expect(lucasDefaults).toEqual({ delta: 0.998, gamma: 2, muC: 0.0015, sigmaC: 0.01 });
    const L = lucasStrips(lucasDefaults, 120);
    expect([L.growthFactor.toFixed(5), L.priceDividend.toFixed(1), pct(12 / L.priceDividend)]).toEqual(['0.99655', '289.2', '4.15']);
    expect([pct(12 * L.riskFreeRate), pct(12 * L.expectedExcessReturn)]).toEqual(['5.76', '0.24']);
  });

  test('formalisation: equity yields at the mean', () => {
    const s = gormsenStrips(twoFactor, { z: 0, x: twoFactor.xBar }, [1, 12, 60, 120]);
    expect(s.equityYield.map((v) => pct(v))).toEqual(['-0.28', '-0.95', '-2.29', '-2.74']);
    expect(pct(12 * twoFactor.muD)).toBe('3.24');
  });

  test('formalisation: the two premia and the slope over the cycle', () => {
    const s = gormsenStrips(twoFactor, { z: 0, x: twoFactor.xBar }, [1, 12, 120]);
    expect(s.dividendPremium.map((v) => pct(v))).toEqual(['3.46', '1.69', '-0.13']);
    expect(s.discountRatePremium.map((v) => pct(v))).toEqual(['0.00', '0.34', '2.61']);
    expect(twoFactor.xBar).toBe(0.04);
    expect(pct(average.slope)).toBe('-0.99');
    // The slope is linear in x^D_t: the dividend-risk part is fixed and the discount-rate part is x^D_t times a fixed gap.
    const at0 = stripView('two-factor', 0).slope;
    const perUnit = stripView('two-factor', 1).slope - at0;
    expect([pct(perUnit / 10), (-at0 / perUnit).toFixed(3)]).toEqual(['6.52', '0.055']);
    expect([CYCLE_CENTRE - SD_STEPS, CYCLE_CENTRE + SD_STEPS].map((i) => pct(stripView('two-factor', cycles.grid[i]).slope)))
      .toEqual(['-16.95', '14.97']);
  });

  test('formalisation: a seeded century of each model', () => {
    const run = (variant: 'two-factor' | 'dividend-risk' | 'discount-rate-risk') =>
      termPremiumRegression(simulateGormsen(1, gormsenVariant(twoFactor, variant), 1200, [12, 120]), 120, 12);
    const rows = (['two-factor', 'dividend-risk', 'discount-rate-risk'] as const).map(run);
    expect(rows.map((r) => [pct(r.mean), r.slope.toFixed(3), r.slopeStandardError.toFixed(3)])).toEqual([
      ['-0.66', '0.156', '0.066'],
      ['-2.18', '-0.063', '0.058'],
      ['2.11', '0.156', '0.066'],
    ]);
    expect([pct(rows[0].goodTimes), pct(rows[0].badTimes)]).toEqual(['-1.70', '3.48']);
  });

  test('formalisation: where the cycle slider sits in Shiller history', () => {
    expect(valuation.dates[0].slice(0, 4)).toBe('1881');
    expect([pct(Math.exp(average.indexDividendPrice)), average.indexDividendPrice.toFixed(2)]).toEqual(['1.14', '-4.47']);
    const mean = valuation.dp.reduce((a, b) => a + b, 0) / valuation.dp.length;
    expect([mean.toFixed(2), pct(Math.exp(mean))]).toEqual(['-3.28', '3.76']);
    const rank = cycles['two-factor']!.percentile;
    expect([CYCLE_CENTRE, CYCLE_CENTRE - SD_STEPS, CYCLE_CENTRE + SD_STEPS].map((i) => Math.round(rank[i]))).toEqual([42, 35, 50]);
  });

  test('playground: the single-risk models and the stack at the right end', () => {
    const dividendOnly = cycles.grid.map((x) => pct(stripView('dividend-risk', x).slope));
    expect(new Set(dividendOnly)).toEqual(new Set(['-3.60']));
    expect(stripView('discount-rate-risk', twoFactor.xBar).slope).toBeGreaterThan(0);
    expect(pct(firstTenYears(stripView('two-factor', cycles.grid.at(-1)!).share), 1)).toBe('11.8');
  });
});
