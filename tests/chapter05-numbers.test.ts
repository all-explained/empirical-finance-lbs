/**
 * Every number in the prose of chapter 5, recomputed from shiller-monthly through the
 * library. If the data or the library changes, this test fails before the chapter drifts.
 */
import { describe, expect, test } from 'vitest';
import sh from '../src/data/series/shiller-monthly.json';
import type { Series } from '../src/lib/data/series';
import { fitAR1 } from '../src/lib/finance/predictive';
import { arithmeticMean, sampleVariance } from '../src/lib/finance/returns';
import { matPow } from '../src/lib/math/linalg';
import {
  ar1Forecast, ar1ForecastErrorVariance, ar1Mean, ar1PhiStandardError, ar1Variance, fitVAR1, halfLife, halfLifeApprox,
  sampleAutocorrelation, simulateAR1,
} from '../src/lib/stats/var';
import { DEFAULT_AR1 } from '../src/components/plots/AR1Simulator';
import { AR1_MAP_DEFAULT } from '../src/components/plots/AR1Map';
import { HALF_LIFE_DEFAULT } from '../src/components/plots/HalfLifeCurve';
import { SHOCK_WEIGHTS_DEFAULT } from '../src/components/plots/ShockWeights';
import { ORIGINS } from '../src/components/plots/VARForecast';
import { shillerValuation, valuationForecast, valuationModels } from '../src/components/plots/persistenceSample';

const data = shillerValuation(sh as unknown as Series<'shiller-monthly'>);
const at = (date: string) => data.dates.indexOf(date);
const fixed = (v: number, digits: number) => v.toFixed(digits);
const percent = (v: number, digits: number) => (v * 100).toFixed(digits);
const ratio = (logValue: number, digits: number) => percent(Math.exp(logValue), digits);
const years = (months: number, digits = 1) => (months / 12).toFixed(digits);
const ar = fitAR1(data.dp);
const se = fitVAR1([data.dp]).standardErrors[0][0];

describe('chapter 5 prose numbers', () => {
  test('hook: the dividend–price ratio from 1881 to 2023', () => {
    expect([data.dates[0], data.dates.at(-1), data.dates.length]).toEqual(['1881-01-01', '2023-06-01', 1710]);
    expect(ratio(data.dp[at('1932-06-01')], 1)).toBe('13.8');
    expect(Math.max(...data.dp)).toBe(data.dp[at('1932-06-01')]);
    expect(ratio(data.dp[at('2000-08-01')], 1)).toBe('1.1');
    expect(Math.min(...data.dp)).toBe(data.dp[at('2000-08-01')]); // "its lowest month"
    expect(ratio(data.dp[at('2023-06-01')], 2)).toBe('1.58');
    expect(ratio(arithmeticMean(data.dp), 1)).toBe('3.8'); // typical level: exp of the mean log ratio
    expect(Math.floor(data.dates.length / 12)).toBe(142); // "these 142 years"
  });

  test('intuition: half-lives in the widget', () => {
    expect([DEFAULT_AR1.phi, DEFAULT_AR1.sigma, DEFAULT_AR1.T, DEFAULT_AR1.seed]).toEqual([0.98, 0.04, 600, 1]);
    expect([fixed(halfLife(0.98), 0), years(halfLife(0.98))]).toEqual(['34', '2.9']);
    expect(halfLife(0.5)).toBeCloseTo(1, 12);
    expect(years(halfLife(0.999), 0)).toBe('58');
    // The dp preset rounds the estimates to the slider step of 0.001.
    expect([fixed(ar.phi, 3), fixed(ar.residualStd, 3), fixed(ar.phi, 4)]).toEqual(['0.997', '0.043', '0.9966']);
    expect([fixed(halfLife(ar.phi), 0), years(halfLife(ar.phi))]).toEqual(['205', '17.1']);
  });

  test('formalisation: variance, standard error and its range', () => {
    expect(fixed(Math.sqrt(ar1Variance(ar.phi, ar.residualStd)), 2)).toBe('0.52');
    expect(fixed(Math.sqrt(sampleVariance(data.dp)), 2)).toBe('0.45');
    expect(fixed(se, 4)).toBe('0.0023');
    expect([fixed(ar.phi - 2 * se, 4), years(halfLife(ar.phi - 2 * se))]).toEqual(['0.9921', '7.3']);
    expect(fixed(ar.phi + 2 * se, 4)).toBe('1.0012');
  });

  test('formalisation: subsamples', () => {
    const split = at('1952-01-01');
    const early = fitAR1(data.dp.slice(0, split));
    const late = fitAR1(data.dp.slice(split));
    expect([data.dates[split - 1], fixed(early.phi, 3), years(halfLife(early.phi))]).toEqual(['1951-12-01', '0.979', '2.7']);
    expect([fixed(late.phi, 3), years(halfLife(late.phi))]).toEqual(['0.995', '12.7']);
  });

  test('formalisation: sample autocorrelations and their small-sample fall', () => {
    const acf = sampleAutocorrelation(data.dp, 120);
    expect([fixed(ar.phi ** 12, 3), fixed(acf[12], 3)]).toEqual(['0.960', '0.892']);
    expect([fixed(ar.phi ** 120, 3), fixed(acf[120], 3)]).toEqual(['0.666', '0.556']);
    let below = 0;
    let sum = 0;
    for (let seed = 1; seed <= 200; seed++) {
      const lag120 = sampleAutocorrelation(simulateAR1({ T: 1710, phi: 0.9966, sigma: 0.043, seed }), 120)[120];
      if (lag120 < 0.9966 ** 120) below++;
      sum += lag120;
    }
    expect([below, fixed(sum / 200, 2)]).toEqual([188, '0.39']);
  });

  test('formalisation: the VAR(1) of dp and ep', () => {
    const { A, standardErrors } = fitVAR1([data.dp, data.ep]);
    expect(A.flat().map((v) => fixed(v, 3))).toEqual(['0.989', '0.012', '-0.007', '0.997']);
    expect([fixed(standardErrors[0][1], 4), fixed(A[0][1] / standardErrors[0][1], 1)]).toEqual(['0.0038', '3.2']);
    expect([fixed(standardErrors[1][0], 4), fixed(A[1][0] / standardErrors[1][0], 1)]).toEqual(['0.0040', '-1.7']);
  });

  test('playground: forecasts from June 2023 and December 1999', () => {
    const models = valuationModels(data);
    expect(ORIGINS.slice(0, 2)).toEqual(['2023-06-01', '1999-12-01']);
    const t = at('2023-06-01');
    expect(ratio(valuationForecast(models, data, t, 120, 'var')[0], 2)).toBe('2.64');
    expect(ratio(valuationForecast(models, data, t, 120, 'ar')[0], 2)).toBe('1.99');
    expect(ratio(data.dp[t] - data.ep[t], 0)).toBe('38'); // payout: dividends over earnings
    expect(ratio(models.var.mean[0] - models.var.mean[1], 0)).toBe('54');
    const s = at('1999-12-01');
    const [varDp, varEp] = valuationForecast(models, data, s, 120, 'var');
    const [arDp] = valuationForecast(models, data, s, 120, 'ar');
    expect(data.dates[s + 120]).toBe('2009-12-01');
    expect([ratio(data.dp[s + 120], 2), ratio(varDp, 2), ratio(arDp, 2)]).toEqual(['2.02', '2.32', '1.63']);
    expect([ratio(varEp, 2), ratio(data.ep[s + 120], 2)]).toEqual(['7.11', '4.59']);
    expect([ratio(models.var.mean[0], 2), ratio(models.dp.mean[0], 2)]).toEqual(['3.57', '3.17']);
    const j = at('1932-06-01');
    expect([data.dates[j + 12], ratio(data.dp[j + 12], 1)]).toEqual(['1933-06-01', '4.5']);
  });

  test('formalisation: the map widget (5.2), (5.3), (5.5)', () => {
    const { phi, intercept, start, steps } = AR1_MAP_DEFAULT;
    expect([phi, intercept, start, steps]).toEqual([0.75, 0.5, 5, 6]);
    const mean = ar1Mean(intercept, phi);
    expect(mean).toBeCloseTo(2, 12);
    expect([fixed(phi ** steps, 3), fixed((start - mean) * phi ** steps, 2)]).toEqual(['0.178', '0.53']);
    expect(ar1Forecast(start, mean, phi, steps) - mean).toBeCloseTo((start - mean) * phi ** steps, 12);
    expect(ar1Mean(intercept, 0.5)).toBeCloseTo(1, 12);
    expect(ar1Mean(intercept, 0)).toBe(0.5);
    expect(fixed(0.02 * 1, 2)).toBe('0.02'); // "at phi = 0.98 the intercept is 2% of the mean": 1 − 0.98
  });

  test('formalisation: the shock widget (5.4), (5.6)', () => {
    expect([SHOCK_WEIGHTS_DEFAULT.phi, SHOCK_WEIGHTS_DEFAULT.k]).toEqual([0.9, 24]);
    expect([fixed(0.9 ** 24, 3), fixed(0.9 ** 12, 3), fixed(0.95 ** 24, 3)]).toEqual(['0.080', '0.282', '0.292']);
    const limit = ar1Variance(0.9, 1);
    const partial = ar1ForecastErrorVariance(0.9, 1, 24);
    expect([fixed(limit, 2), fixed(Math.sqrt(limit), 2), fixed(partial, 2), fixed(100 * partial / limit, 0)]).toEqual(['5.26', '2.29', '5.23', '99']);
    expect(fixed(ar1Variance(0.95, 1), 2)).toBe('10.26');
  });

  test('formalisation: the half-life curve (5.9), (5.10) and its band (5.13)', () => {
    expect([fixed(halfLife(ar.phi), 1), fixed(halfLifeApprox(ar.phi), 1)]).toEqual(['204.8', '205.1']);
    expect([years(halfLife(0.99)), years(halfLife(0.995))]).toEqual(['5.7', '11.5']);
    expect(halfLife(0.995) / halfLife(0.99)).toBeCloseTo(2, 1); // "doubles"
    expect([HALF_LIFE_DEFAULT.phi, HALF_LIFE_DEFAULT.T]).toEqual([0.98, 600]);
    expect([fixed(halfLife(0.98), 1), fixed(halfLifeApprox(0.98), 1)]).toEqual(['34.3', '34.7']);
    expect(fixed(Math.sqrt(2 / Math.log(2)), 2)).toBe('1.70');
    const T = data.dp.length;
    const band = (phi: number, n: number) => {
      const s = ar1PhiStandardError(phi, n);
      return { s, lo: years(halfLife(phi - 2 * s)), hi: phi + 2 * s < 1 ? years(halfLife(phi + 2 * s)) : 'never' };
    };
    const dp = band(ar.phi, T);
    expect([fixed(dp.s, 4), dp.lo, dp.hi]).toEqual(['0.0020', '7.8', 'never']);
    expect([fixed(T / halfLife(ar.phi), 1), fixed(dp.s / (1 - ar.phi), 2)]).toEqual(['8.4', '0.59']);
    // (5.13) against its shortcut forms on the data
    expect(fixed(Math.sqrt(2 / (T * (1 - ar.phi))), 2)).toBe('0.59');
    expect(fixed(1.70 * Math.sqrt(halfLife(ar.phi) / T), 2)).toBe('0.59');
    const long = band(ar.phi, 300 * 12);
    expect([long.lo, long.hi]).toEqual(['9.4', '90.1']);
    const example = band(0.98, 600);
    expect([example.lo, example.hi]).toEqual(['1.6', '15.4']);
    // The regression's own standard error is larger because the sample variance is below the model's.
    expect([fixed(se, 4), fixed(dp.s, 4)]).toEqual(['0.0023', '0.0020']);
    expect([fixed(Math.sqrt(sampleVariance(data.dp)), 2), fixed(Math.sqrt(ar1Variance(ar.phi, ar.residualStd)), 2)]).toEqual(['0.45', '0.52']);
  });

  test('formalisation: the fitted long-run level (5.11), (5.12) and the data view', () => {
    const lagged = data.dp.slice(0, -1);
    const next = data.dp.slice(1);
    const meanLag = arithmeticMean(lagged);
    const meanNext = arithmeticMean(next);
    const T = data.dp.length;
    expect(meanNext - meanLag).toBeCloseTo((data.dp[T - 1] - data.dp[0]) / (T - 1), 14);
    const level = ar1Mean(ar.intercept, ar.phi);
    expect(level).toBeCloseTo(meanLag + (meanNext - meanLag) / (1 - ar.phi), 10);
    expect(ar.intercept).toBeCloseTo(meanNext - ar.phi * meanLag, 12);
    expect([ratio(level, 2), ratio(arithmeticMean(data.dp), 2)]).toEqual(['3.17', '3.76']);
    expect([fixed(1 - ar.phi, 4), fixed(0.5 * 0.0034, 4), fixed(0.043 / 0.0017, 0)]).toEqual(['0.0034', '0.0017', '25']);
  });

  test('formalisation: the VAR as a path (5.15), (5.16)', () => {
    const models = valuationModels(data);
    const t = at('2023-06-01');
    const gap = (z: readonly number[]) => [z[0] - models.var.mean[0], z[1] - models.var.mean[1]];
    expect(gap([data.dp[t], data.ep[t]]).map((v) => fixed(v, 2))).toEqual(['-0.81', '-0.47']);
    expect(gap(valuationForecast(models, data, t, 120, 'var')).map((v) => fixed(v, 2))).toEqual(['-0.30', '0.06']);
    // two AR(1)s: neither gap changes sign along the way
    for (let k = 0; k <= 120; k++) {
      const [dp, ep] = valuationForecast(models, data, t, k, 'ar');
      expect(dp - models.dp.mean[0]).toBeLessThan(0);
      expect(ep - models.ep.mean[0]).toBeLessThan(0);
    }
  });

  test('worked example: every printed number, from the data and as printed arithmetic', () => {
    const p = (value: number, text: string) => {
      const digits = text.includes('.') ? text.split('.')[1].length : 0;
      expect(value.toFixed(digits)).toBe(text);
    };
    const T = data.dp.length;
    const lagged = data.dp.slice(0, -1);
    const next = data.dp.slice(1);
    const mLag = arithmeticMean(lagged);
    const mNext = arithmeticMean(next);
    const S00 = lagged.reduce((sum, v) => sum + (v - mLag) ** 2, 0);
    const S01 = lagged.reduce((sum, v, i) => sum + (v - mLag) * (next[i] - mNext), 0);
    // step 1: the four sums, from the data
    p(mLag, '-3.279338'); p(mNext, '-3.279921'); p(S00, '348.66555'); p(S01, '347.48731');
    expect([T, T - 1]).toEqual([1710, 1709]);
    // step 2
    p(S01 / S00, '0.9966207'); p(347.48731 / 348.66555, '0.9966207'); p(1 - 0.9966207, '0.0033793');
    // step 3
    p(data.dp[T - 1], '-4.146972'); p(data.dp[0], '-3.150961');
    p(-4.146972 - -3.150961, '-0.996011'); p(-0.996011 / 1709, '-0.0005828'); p(mNext - mLag, '-0.0005828');
    // step 4
    p(-0.0005828 / 0.0033793, '-0.172462'); p(-3.279338 - 0.172462, '-3.451800');
    p(ar1Mean(ar.intercept, ar.phi), '-3.451802'); // the data, carried to more digits
    // step 5
    p(Math.exp(-3.4518), '0.03169'); p(Math.exp(-3.279338), '0.03765'); expect(percent(Math.exp(-3.4518), 2)).toBe('3.17');
    // step 6
    p(-4.146972 - -3.4518, '-0.695172'); p(Math.exp(-4.146972) * 100, '1.58'); p(Math.exp(-0.695), '0.50');
    // steps 7 and 8
    p(Math.log(0.9966207), '-0.0033850'); p(-0.693147 / -0.003385, '204.77'); p(halfLife(ar.phi), '204.77');
    p(204.77 / 12, '17.06'); p(0.693147 / 0.0033793, '205.12'); p(205.12 - 204.77, '0.35');
    // steps 9 and 10
    p(120 * -0.003385, '-0.406200'); p(Math.exp(-0.4062), '0.66618'); p(ar.phi ** 120, '0.66618');
    p(0.66618 * -0.695172, '-0.463110'); p(-3.4518 - 0.46311, '-3.914910'); p(Math.exp(-3.91491), '0.01994');
    p(Math.exp(valuationForecast(valuationModels(data), data, T - 1, 120, 'ar')[0]), '0.01994');
    // steps 11 to 14: precision
    p(ar.residualStd, '0.042534'); p(Math.sqrt(348.66555), '18.67259'); p(0.042534 / 18.67259, '0.0022779'); p(se, '0.0022779');
    p(2 * 0.0022779, '0.0045558'); p(0.9966207 - 0.0045558, '0.9920649'); p(0.9966207 + 0.0045558, '1.0011765');
    p(Math.log(0.9920649), '-0.0079668'); p(-0.693147 / -0.0079668, '87.00'); p(87.00 / 12, '7.25');
    expect(halfLife(ar.phi - 2 * se)).toBeCloseTo(87.00, 1); // the data, before rounding the band to 7 digits
    // steps 15 to 20: the VAR
    const models = valuationModels(data);
    const A = models.var.A;
    p(models.var.mean[0], '-3.332525'); p(models.var.mean[1], '-2.709133'); p(data.ep[T - 1], '-3.177431');
    p(-4.146972 + 3.332525, '-0.814447'); p(-3.177431 + 2.709133, '-0.468298');
    p(A[0][0], '0.989137'); p(A[0][1], '0.012109'); p(A[1][0], '-0.006982'); p(A[1][1], '0.997094');
    p(0.989137 * -0.814447, '-0.805600'); p(0.012109 * -0.468298, '-0.005671'); p(-0.8056 - 0.005671, '-0.811271');
    p(-0.006982 * -0.814447, '0.005686'); p(0.997094 * -0.468298, '-0.466937'); p(0.005686 - 0.466937, '-0.461251');
    p(-0.814447 - -0.811271, '-0.003176'); // "closes by only 0.0032"
    const step = valuationForecast(models, data, T - 1, 1, 'var');
    p(step[0] - models.var.mean[0], '-0.811271'); p(step[1] - models.var.mean[1], '-0.461251');
    const A120 = matPow(A, 120);
    p(A120[0][0], '0.05903'); p(A120[0][1], '0.53936'); p(A120[1][0], '-0.31098'); p(A120[1][1], '0.41345');
    p(0.05903 * -0.814447, '-0.048077'); p(0.53936 * -0.468298, '-0.252581'); p(-0.048077 - 0.252581, '-0.300658');
    p(-3.332525 - 0.300658, '-3.633183'); p(Math.exp(-3.633183), '0.02643');
    p(Math.exp(valuationForecast(models, data, T - 1, 120, 'var')[0]), '0.02643');
    // the callout: "about half", "a third of it in ten [years]", "about eight half-lives"
    expect(fixed(1 - 0.66618, 2)).toBe('0.33');
    expect(fixed(T / halfLife(ar.phi), 0)).toBe('8');
  });
});
