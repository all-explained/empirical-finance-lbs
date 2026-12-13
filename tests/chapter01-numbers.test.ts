/**
 * Every number in chapter 1, recomputed from ff3-monthly through the library: the hook, the formalisation, the
 * widget presets the "Try this" prompts quote, the derivations and each line of the worked example (both against
 * the data and as the printed arithmetic). If the data or the library changes, this test fails before the chapter
 * drifts.
 */
import { describe, expect, test } from 'vitest';
import ff3 from '../src/data/series/ff3-monthly.json';
import type { Series } from '../src/lib/data/series';
import {
  addedPath, arithmeticMean, ff3MarketReturns, growthPath, logReturn, logReturnQuadratic, meanLogApprox,
  portfolioReturn, sampleVariance, simpleReturn, twoPointMeanLog,
} from '../src/lib/finance/returns';
import { meanStandardError } from '../src/lib/stats/moments';

const { dates, market, rf } = ff3MarketReturns(ff3 as unknown as Series<'ff3-monthly'>);
const excess = market.map((m, t) => m - rf[t]);
const T = market.length;
const logs = market.map(logReturn);
const sum = (v: number[]) => v.reduce((a, b) => a + b, 0);
const meanSimple = arithmeticMean(market);
const variance = sampleVariance(market);
const meanLog = arithmeticMean(logs);
const wealth = growthPath(market, 'simple');
const bills = growthPath(rf, 'simple');
const atMean = growthPath(market.map(() => meanSimple), 'simple');
const fixed = (v: number, digits: number) => v.toFixed(digits);
const pct = (v: number, digits: number) => (v * 100).toFixed(digits);
// wealth[i + 1] is the value at the end of month dates[i].
const valuesIn = (year: string) => dates.flatMap((d, i) => (d.startsWith(year) ? [wealth[i + 1]] : []));

describe('chapter 1 prose numbers', () => {
  test('hook: one dollar since July 1926', () => {
    expect([T, dates[0], dates.at(-1)]).toEqual([1202, '1926-07-01', '2026-08-01']);
    expect(fixed(wealth[T], 0)).toBe('19717'); // "about $19,700"
    expect(fixed(bills[T], 2)).toBe('25.53'); // "about $25.50"
    expect(pct(meanSimple, 2)).toBe('0.97');
    expect(fixed(atMean[T], 0)).toBe('104161'); // "about $104,000"
    expect(fixed(atMean[T] / wealth[T], 2)).toBe('5.28'); // "more than five times"
    expect(fixed(atMean[T] - wealth[T], 0)).toBe('84444'); // "the missing $84,000"
  });

  test('intuition: the log scale and the crash', () => {
    const y1930 = valuesIn('1930');
    const y2020 = valuesIn('2020');
    expect([fixed(Math.min(...y1930), 2), fixed(Math.max(...y1930), 2)]).toEqual(['1.23', '2.01']);
    expect([fixed(Math.min(...y2020), 0), fixed(Math.max(...y2020), 0)]).toEqual(['6091', '9470']);
    const crash = wealth[dates.indexOf('1932-06-01') + 1] / wealth[dates.indexOf('1929-08-01') + 1] - 1;
    expect(pct(crash, 0)).toBe('-84');
    // A 1% move in 2020: $61 to $95.
    expect([fixed(Math.min(...y2020) / 100, 0), fixed(Math.max(...y2020) / 100, 0)]).toEqual(['61', '95']);
  });

  test('simple return (1.1), its picture and its derivation', () => {
    expect(fixed(simpleReturn(100, 108, 2), 2)).toBe('0.10');
    expect([fixed(simpleReturn(100, 108), 2), fixed(simpleReturn(100, 100, 2), 2)]).toEqual(['0.08', '0.02']);
    expect(fixed(1 + simpleReturn(100, 108, 2), 2)).toBe('1.10');
  });

  test('compounding (1.2): the picture of ten periods at 10%', () => {
    const path = growthPath(Array(10).fill(0.1), 'simple').map((v) => v * 100);
    const added = addedPath(0.1, 10).map((v) => v * 100);
    expect([fixed(path[1], 0), fixed(path[2], 0), fixed(path[10], 2)]).toEqual(['110', '121', '259.37']);
    expect([fixed(added[10], 0), fixed(path[10] - added[10], 2), fixed(path[2] - added[2], 0)]).toEqual(['200', '59.37', '1']);
  });

  test('log return (1.3), the number e and the log curve widget', () => {
    expect([fixed(logReturn(0.1), 4), pct(logReturn(0.1), 2), fixed(Math.exp(0.0953), 2)]).toEqual(['0.0953', '9.53', '1.10']);
    expect(pct(logReturn(0.01), 3)).toBe('0.995');
    expect(logReturn(-1)).toBe(-Infinity);
    expect([pct(logReturn(0.5), 2), pct(logReturn(-0.5), 2)]).toEqual(['40.55', '-69.31']); // widget try-this
    expect([pct(logReturn(0.5), 1), pct(logReturn(-0.5), 1)]).toEqual(['40.5', '-69.3']); // playground try-this
    expect([fixed((1 + 1 / 12) ** 12, 4), fixed((1 + 1 / 365) ** 365, 4), fixed(1.5 ** 2, 2), fixed(Math.E, 5)])
      .toEqual(['2.6130', '2.7146', '2.25', '2.71828']);
  });

  test('log returns add (1.4): plus 50% then minus 50%', () => {
    const [a, b] = [logReturn(0.5), logReturn(-0.5)];
    expect([fixed(a, 3), fixed(b, 3), fixed(a + b, 3)]).toEqual(['0.405', '-0.693', '-0.288']);
    expect([fixed(0.405 - 0.693, 3), fixed(Math.exp(-0.288), 3), fixed(growthPath([0.5, -0.5], 'simple')[2], 2)]).toEqual(['-0.288', '0.750', '0.75']);
    // T months of the mean log return add up to the true total, so the dashed line lands on the solid one.
    expect(Math.abs(Math.exp(T * meanLog) - wealth[T]) / wealth[T]).toBeLessThan(1e-10);
  });

  test('portfolio (1.5), its picture and the log counterexample', () => {
    expect(fixed(portfolioReturn([0.5, 0.5], [0.1, -0.02]), 2)).toBe('0.04');
    expect([fixed(0.5 * 1.1, 2), fixed(0.5 * 0.98, 2), fixed(0.55 + 0.49, 2), fixed(0.05 - 0.01, 2)]).toEqual(['0.55', '0.49', '1.04', '0.04']);
    expect(portfolioReturn([0.5, 0.5], [0.5, -0.5])).toBe(0);
    expect(fixed(0.5 * logReturn(0.5) + 0.5 * logReturn(-0.5), 3)).toBe('-0.144');
    expect(fixed(0.5 * 0.405 + 0.5 * -0.693, 3)).toBe('-0.144');
  });

  test('excess return (1.6) and the derivation of 0.70%, 8.3% and 0.15%', () => {
    const meanEx = arithmeticMean(excess);
    const sdEx = Math.sqrt(sampleVariance(excess));
    const se = meanStandardError(excess);
    expect([fixed(sum(excess), 4), fixed(meanEx, 7), pct(meanEx, 2)]).toEqual(['8.3614', '0.0069562', '0.70']);
    expect([fixed(12 * 0.0069562, 7), pct(12 * meanEx, 1)]).toEqual(['0.0834744', '8.3']);
    expect([fixed(sdEx, 6), fixed(Math.sqrt(1202), 4), fixed(se, 7), pct(se, 2)]).toEqual(['0.053016', '34.6699', '0.0015292', '0.15']);
    expect(fixed(se, 9)).toBe(fixed(sdEx / Math.sqrt(T), 9));
    // As printed: 0.053016 / 34.6699 and 0.0069562 / 0.0015292; "about four and a half".
    expect([fixed(0.053016 / 34.6699, 7), fixed(0.0069562 / 0.0015292, 2), fixed(meanEx / se, 2)]).toEqual(['0.0015292', '4.55', '4.55']);
  });

  test('parabola (1.7), volatility drag (1.8) and their widget presets', () => {
    expect(market.filter((r) => r >= -0.2 && r <= 0.2).length).toBe(1192); // "almost all monthly returns" of 1,202
    expect((0.05 ** 3 / 3).toFixed(5)).toBe('0.00004');
    // Sizes of the two terms in (1.8).
    expect([fixed(meanSimple ** 2 / 2, 7), fixed(variance / 2, 5), fixed(0.0096584 ** 2 / 2, 7), fixed(0.00280005 / 2, 5)])
      .toEqual(['0.0000466', '0.00140', '0.0000466', '0.00140']);
    expect(fixed(variance / meanSimple ** 2, 0)).toBe('30');
    // "Up and down" view: μ = 0, σ = 50%, then μ = 1%, σ = 6%.
    expect([pct(twoPointMeanLog(0, 0.5), 2), pct(meanLogApprox(0, 0.25), 2)]).toEqual(['-14.38', '-12.50']);
    expect([pct(twoPointMeanLog(0.01, 0.06), 2), pct(meanLogApprox(0.01, 0.0036), 2)]).toEqual(['0.82', '0.82']);
    expect(pct(logReturn(0.01) - twoPointMeanLog(0.01, 0.06), 2)).toBe('0.18');
    expect(pct(logReturnQuadratic(0.1), 2)).toBe('9.50');
  });

  test('the data check of (1.8) and the gap (1.9)', () => {
    expect([pct(meanSimple, 2), pct(Math.sqrt(variance), 2), pct(variance / 2, 2)]).toEqual(['0.97', '5.29', '0.14']);
    expect(pct(meanLogApprox(meanSimple, variance), 2)).toBe('0.83');
    expect(fixed(0.97 - 0.5 * 5.29 ** 2 / 100, 2)).toBe('0.83'); // the prose: 0.97% − ½(5.29%)², in percent
    expect(pct(meanLog, 2)).toBe('0.82');
    const gap = T * Math.log1p(meanSimple) - sum(logs);
    expect([fixed(gap, 2), fixed(Math.exp(gap), 1)]).toEqual(['1.66', '5.3']);
    const half = sum(market.map((r) => (r - meanSimple) ** 2)) / 2;
    expect(fixed(half, 2)).toBe('1.68');
  });

  test('worked example: from 1,202 monthly returns to the missing dollars', () => {
    // Step 1: July 1926 by hand.
    expect([fixed(market[0], 4), fixed(rf[0], 4), fixed(0.0289 + 0.0022, 4), fixed(Math.log(1.0311), 6), fixed(logs[0], 6)])
      .toEqual(['0.0311', '0.0022', '0.0311', '0.030626', '0.030626']);
    // Step 2: the mean.
    expect([fixed(sum(market), 4), fixed(meanSimple, 7), fixed(11.6094 / 1202, 7)]).toEqual(['11.6094', '0.0096584', '0.0096584']);
    // Step 3: the variance, and σ̂.
    const ss = sum(market.map((r) => (r - meanSimple) ** 2));
    expect([fixed(ss, 6), fixed(variance, 8), fixed(3.362863 / 1201, 8), fixed(Math.sqrt(0.00280005), 4)])
      .toEqual(['3.362863', '0.00280005', '0.00280005', '0.0529']);
    // Steps 4 and 5: the drag and the approximation, as printed and from the data.
    expect([(0.00280005 / 2).toFixed(9), (0.0096584 - 0.001400025).toFixed(9)]).toEqual(['0.001400025', '0.008258375']);
    expect(fixed(meanLogApprox(meanSimple, variance), 7)).toBe('0.0082584');
    // Step 6: the mean log return, 0.00003 below the approximation.
    expect([fixed(sum(logs), 6), fixed(meanLog, 7), fixed(9.889239 / 1202, 7), fixed(0.0082584 - 0.0082273, 5)])
      .toEqual(['9.889239', '0.0082273', '0.0082273', '0.00003']);
    // Step 7: the solid line's end.
    expect([fixed(Math.exp(9.889239), 0), fixed(wealth[T], 0)]).toEqual(['19717', '19717']);
    // Steps 8 and 9: the dashed line's end.
    expect([fixed(Math.log(1.0096584), 8), fixed(1202 * 0.00961206, 6), fixed(T * Math.log1p(meanSimple), 6)])
      .toEqual(['0.00961206', '11.553696', '11.553694']);
    expect([fixed(Math.exp(11.553696), 0), fixed(atMean[T], 0)]).toEqual(['104161', '104161']);
    // Steps 10 and 11: the gap, the factor and the missing dollars.
    expect([fixed(11.553696 - 9.889239, 6), fixed(Math.exp(1.664457), 4), fixed(104161 / 19717, 4), String(104161 - 19717)])
      .toEqual(['1.664457', '5.2828', '5.2828', '84444']);
    expect(fixed(T * Math.log1p(meanSimple) - sum(logs), 6)).toBe('1.664455');
    // Step 12: the right side of (1.9), 1% above the gap.
    expect([fixed(3.362863 / 2, 5), fixed(ss / 2, 5), pct((1.68143 - 1.664457) / 1.664457, 0)]).toEqual(['1.68143', '1.68143', '1']);
    // The callout: 5.28 times, 1.68 and 1.66, 0.14%, 0.82% and 0.97%.
    expect([fixed(104161 / 19717, 2), pct(0.001400025, 2), pct(meanLog, 2), pct(meanSimple, 2)]).toEqual(['5.28', '0.14', '0.82', '0.97']);
  });
});
