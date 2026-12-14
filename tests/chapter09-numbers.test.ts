/**
 * Every number in the prose of chapter 9, recomputed from goyal-welch-annual through the
 * library. If the data or the library changes, this test fails before the chapter drifts.
 */
import { describe, expect, test } from 'vitest';
import gw from '../src/data/series/goyal-welch-annual.json';
import type { Series } from '../src/lib/data/series';
import {
  ar1VarianceRatio, forwardSums, horizonSlopes, horizonSlopeTerms, impliedHorizonR2, impliedHorizonSlope, predictiveRegression,
} from '../src/lib/finance/predictive';
import { arithmeticMean, sampleVariance } from '../src/lib/finance/returns';
import { autocorrelations, varianceRatio } from '../src/lib/stats/autocorr';
import { ols } from '../src/lib/stats/ols';
import { dataSample, simulatedSample, DEFAULT_SEED } from '../src/components/plots/predictiveSample';

const data = dataSample(gw as unknown as Series<'goyal-welch-annual'>);
const at = (year: number) => data.years.indexOf(year);
const fixed = (v: number, digits: number) => v.toFixed(digits);
const percent = (v: number, digits: number) => (v * 100).toFixed(digits);
const tenYearsAfter = (year: number) => Math.exp(data.r.slice(at(year) + 1, at(year) + 11).reduce((s, v) => s + v, 0));

describe('chapter 9 prose numbers', () => {
  test('hook: dividend–price ratios and the decades after 1949 and 1999', () => {
    expect([data.years[0], data.years.at(-1), data.years.length]).toEqual([1926, 2025, 100]);
    expect(percent(Math.exp(data.dp[at(1931)]), 1)).toBe('10.1');
    expect(percent(Math.exp(data.dp[at(1999)]), 1)).toBe('1.1');
    expect(percent(Math.exp(data.dp[at(2025)]), 2)).toBe('1.15');
    expect(percent(Math.exp(data.dp[at(1949)]), 1)).toBe('6.8');
    expect(Math.min(...data.dp)).toBe(data.dp[at(1999)]);
    expect(fixed(tenYearsAfter(1949), 1)).toBe('4.8'); // stocks grew 4.8 times as much as T-bills
    expect(percent(1 - tenYearsAfter(1999), 0)).toBe('29'); // stocks ended 29% behind T-bills
    expect(fixed(tenYearsAfter(1999), 2)).toBe('0.71'); // e^{r^e} over the decade, (9.1)
  });

  test('regressions on the full sample', () => {
    const [h1, h5, h10] = horizonSlopes(data.r, data.dp, [1, 5, 10]);
    expect([fixed(h1.slope, 3), fixed(h1.tStat, 2), percent(h1.r2, 1), h1.nobs]).toEqual(['0.042', '0.94', '1.2', 99]);
    expect([fixed(h5.slope, 2), fixed(h5.tStat, 2), percent(h5.r2, 1)]).toEqual(['0.21', '1.66', '6.1']);
    expect([fixed(h10.slope, 2), fixed(h10.tStat, 2), percent(h10.r2, 1), h10.nobs]).toEqual(['0.39', '1.63', '11.8', 90]);
    const hh = predictiveRegression(data.r, data.dp, 10, { errors: 'hansen-hodrick' });
    const classical = predictiveRegression(data.r, data.dp, 10, { errors: 'classical' });
    expect([fixed(hh.tStat, 2), fixed(classical.tStat, 2)]).toEqual(['1.44', '3.43']);
    expect(Math.floor((data.r.length - 1) / 10)).toBe(9); // non-overlapping decades of returns 1927–2025
  });

  test('moments of returns and dp', () => {
    expect(percent(Math.sqrt(sampleVariance(data.r)), 1)).toBe('19.3');
    expect(percent(arithmeticMean(data.r), 1)).toBe('6.5');
    const sd = Math.sqrt(sampleVariance(data.dp));
    expect(fixed(sd, 2)).toBe('0.50');
    expect(percent(sd * data.b1, 1)).toBe('2.1');
  });

  test('AR(1) horizon link', () => {
    expect(fixed(data.phi, 2)).toBe('0.92');
    expect(fixed(data.phi ** 10, 2)).toBe('0.45');
    expect(fixed(impliedHorizonSlope(1, data.phi, 10), 1)).toBe('7.2');
    expect(fixed(impliedHorizonSlope(data.b1, data.phi, 10), 2)).toBe('0.30');
  });

  test('returns 1947–2009, the sample period of Cochrane (2011)', () => {
    // dp at the end of 1946–2008 forecasts the returns of 1947–2009.
    const fit = predictiveRegression(data.r.slice(at(1946), at(2009) + 1), data.dp.slice(at(1946), at(2009) + 1), 1);
    expect([fit.nobs, fixed(fit.slope, 2), fixed(fit.tStat, 2), percent(fit.r2, 1)]).toEqual([63, '0.12', '2.46', '10.1']);
  });

  test('seeded simulation', () => {
    const truth = fixed(impliedHorizonSlope(data.b1, data.phi, 10), 2);
    const s1 = simulatedSample(data, DEFAULT_SEED);
    const [h10] = horizonSlopes(s1.r, s1.dp, [10]);
    expect([DEFAULT_SEED, truth, fixed(h10.slope, 2), fixed(h10.tStat, 2)]).toEqual([1, '0.30', '0.63', '3.02']);
    const s5 = simulatedSample(data, 5);
    const [g10] = horizonSlopes(s5.r, s5.dp, [10]);
    expect([fixed(g10.slope, 2), fixed(g10.tStat, 2)]).toEqual(['-0.49', '-2.13']);
  });

  test('the AR(1) build-up: widget presets and try-this numbers', () => {
    const terms = horizonSlopeTerms(data.b1, data.phi, 10);
    expect([fixed(terms[0], 3), fixed(terms[9], 3)]).toEqual(['0.042', '0.021']);
    expect(fixed(impliedHorizonSlope(data.b1, data.phi, 10), 3)).toBe('0.304');
    expect(fixed(predictiveRegression(data.r, data.dp, 10).slope, 3)).toBe('0.392');
    expect(fixed(impliedHorizonSlope(data.b1, 0.99, 10), 3)).toBe('0.404');
    expect(fixed(impliedHorizonSlope(data.b1, 0.5, 10), 3)).toBe('0.085');
    const vr = ar1VarianceRatio(data.phi, 10);
    expect([fixed(vr, 2), fixed(Math.sqrt(vr), 2), fixed(90 / vr, 1)]).toEqual(['7.83', '2.80', '11.5']);
    expect(ar1VarianceRatio(0, 10)).toBe(1);
  });

  test('R² of the model, (9.7), and the correlation of the two shocks', () => {
    const r2One = horizonSlopes(data.r, data.dp, [1])[0].r2;
    expect(percent(impliedHorizonR2(r2One, data.phi, 10), 1)).toBe('5.6');
    let peak = 0;
    let peakK = 0;
    for (let k = 1; k <= 80; k++) {
      const v = impliedHorizonR2(r2One, data.phi, k);
      if (v > peak) [peak, peakK] = [v, k];
    }
    expect([peakK, percent(peak, 1)]).toEqual([14, '5.9']);
    expect(percent(impliedHorizonR2(r2One, data.phi, 40), 1)).toBe('3.9');
    expect(fixed(0.118 / 0.056, 1)).toBe('2.1'); // "twice what (9.7) implies"
    const e = ols(forwardSums(data.r, 1), [data.dp.slice(0, -1)]).residuals;
    const v = ols(data.dp.slice(1), [data.dp.slice(0, -1)]).residuals;
    const dot = (a: number[], b: number[]) => a.reduce((s, x, i) => s + x * b[i], 0);
    expect(fixed(dot(e, v) / Math.sqrt(dot(e, e) * dot(v, v)), 2)).toBe('-0.86'); // residuals have mean zero
  });

  test('the overlap penalty (9.8) on the data', () => {
    const k = 10;
    const regressors = data.dp.slice(0, data.dp.length - k);
    expect(regressors.length).toBe(90);
    const vr = varianceRatio(regressors, k);
    expect([fixed(vr, 2), fixed(Math.sqrt(vr), 2)]).toEqual(['7.50', '2.74']);
    const classical = predictiveRegression(data.r, data.dp, k, { errors: 'classical' });
    const nw = predictiveRegression(data.r, data.dp, k);
    const hh = predictiveRegression(data.r, data.dp, k, { errors: 'hansen-hodrick' });
    expect(fixed(classical.tStat / Math.sqrt(vr), 2)).toBe('1.25');
    expect([fixed(nw.standardError / classical.standardError, 2), fixed(hh.standardError / classical.standardError, 2)]).toEqual(['2.11', '2.38']);
  });

  test('worked example: data', () => {
    const r2One = horizonSlopes(data.r, data.dp, [1])[0].r2;
    expect([fixed(data.b1, 6), fixed(data.phi, 6), fixed(r2One, 6)]).toEqual(['0.042295', '0.923883', '0.011724']);
    expect(fixed(ar1VarianceRatio(data.phi, 10), 5)).toBe('7.83272');
    const regressors = data.dp.slice(0, 90);
    expect(fixed(varianceRatio(regressors, 10), 4)).toBe('7.4965');
    expect(fixed(autocorrelations(regressors, 1)[1], 4)).toBe('0.8803');
    const classical = predictiveRegression(data.r, data.dp, 10, { errors: 'classical' });
    expect(fixed(classical.tStat, 4)).toBe('3.4349');
    expect(fixed(Math.sqrt(sampleVariance(data.dp)), 6)).toBe('0.504160');
    expect(fixed(predictiveRegression(data.r, data.dp, 10).slope, 4)).toBe('0.3924');
    expect(fixed(predictiveRegression(data.r, data.dp, 10).r2 * 100, 1)).toBe('11.8');
  });

  test('worked example: the printed arithmetic', () => {
    const [b1, phi, r2] = [0.042295, 0.923883, 0.011724];
    expect(fixed(phi ** 10, 6)).toBe('0.453075');
    expect([fixed(1 - 0.453075, 6), fixed(1 - phi, 6)]).toEqual(['0.546925', '0.076117']);
    expect(fixed(0.546925 / 0.076117, 5)).toBe('7.18532');
    expect(fixed(b1 * 7.18532, 6)).toBe('0.303903');
    let sum = 0;
    for (let j = 1; j <= 9; j++) sum += (1 - j / 10) * phi ** j;
    expect([fixed(sum, 6), fixed(0.9 * phi, 6)]).toEqual(['3.416360', '0.831495']);
    expect(fixed(1 + 2 * 3.41636, 5)).toBe('7.83272');
    expect([fixed(1 - r2, 6), fixed(r2 * 7.83272, 6), fixed(0.988276 + 0.091831, 6)]).toEqual(['0.988276', '0.091831', '1.080107']);
    expect([fixed(7.18532 ** 2, 4), fixed(r2 * 51.6288, 6)]).toEqual(['51.6288', '0.605296']);
    expect([fixed(10 * 1.080107, 5), fixed(0.605296 / 10.80107, 5)]).toEqual(['10.80107', '0.05604']);
    expect([fixed(Math.sqrt(7.4965), 4), fixed(3.4349 / 2.738, 4), fixed(90 / 7.4965, 3)]).toEqual(['2.7380', '1.2545', '12.006']);
    expect([fixed(0.50416 * b1, 6), fixed(0.50416 * 0.3924, 6)]).toEqual(['0.021323', '0.197832']);
  });

  test('simulated world: true one-year R² and the dashed R² line', () => {
    const s1 = simulatedSample(data, DEFAULT_SEED);
    expect(s1.r2One).toBeDefined();
    expect(percent(s1.r2One!, 2)).toBe('1.46');
    expect(percent(impliedHorizonR2(s1.r2One!, data.phi, 10), 1)).toBe('6.9');
  });
});
