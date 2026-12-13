/**
 * Every number in the prose of chapter 2, recomputed from ff3-monthly and the seeded
 * simulation through the library. If the data or the library changes, this test fails
 * before the chapter drifts.
 */
import { describe, expect, test } from 'vitest';
import ff3 from '../src/data/series/ff3-monthly.json';
import type { Series } from '../src/lib/data/series';
import { arithmeticMean, sampleVariance } from '../src/lib/finance/returns';
import { cdf } from '../src/lib/math/normal';
import {
  annualiseMean, annualiseSharpe, annualiseVolatility, excessKurtosis, meanStandardError, sharpeRatio, skewness,
} from '../src/lib/stats/moments';
import {
  DEFAULT_SEED, SAMPLES, TRUE_MEAN, TRUE_VOL, marketExcess, relativeSpreads, sampleMoments, simulateSamples, summariseExcess,
} from '../src/components/plots/meanSampling';
import { TAIL_EDGES } from '../src/components/plots/TailWeights';
import {
  mixtureKurtosis, momentContributions, momentTails, relativeVolatilityError, runningSum, sharpeStandardError,
  yearsForStandardError,
} from '../src/lib/stats/precision';

const { dates, excess } = marketExcess(ff3 as unknown as Series<'ff3-monthly'>);
const T = excess.length;
const mean = arithmeticMean(excess);
const sd = Math.sqrt(sampleVariance(excess));
const se = meanStandardError(excess);
const kurt = excessKurtosis(excess);
const pct = (v: number, digits: number) => (v * 100).toFixed(digits);
const fixed = (v: number, digits: number) => v.toFixed(digits);
const sub = (keep: (date: string) => boolean) => excess.filter((_, i) => keep(dates[i]));
const pre = sub((d) => d < '1947-01-01');
const post = sub((d) => d >= '1947-01-01');
// se(σ̂)/σ ≈ √((2 + excess kurtosis)/(4T)), from the Formalisation.
const relSeVol = (k: number) => Math.sqrt((2 + k) / (4 * T));

describe('chapter 2 prose numbers', () => {
  test('hook: the sample and the equity premium', () => {
    expect([dates[0], dates.at(-1), T]).toEqual(['1926-07-01', '2026-08-01', 1202]);
    expect(pct(mean, 2)).toBe('0.70');
    expect(pct(annualiseMean(mean), 1)).toBe('8.3');
    expect(pct(annualiseMean(se), 1)).toBe('1.8');
    expect(pct(annualiseMean(mean - 2 * se), 1)).toBe('4.7');
    expect(pct(annualiseMean(mean + 2 * se), 1)).toBe('12.0');
    expect(pct(annualiseVolatility(sd), 1)).toBe('18.4');
    // "give or take less than one percentage point", even with fat tails
    expect(annualiseVolatility(sd) * relSeVol(kurt)).toBeLessThan(0.01);
  });

  test('formalisation: standard errors and the Sharpe ratio', () => {
    expect(pct(sd, 2)).toBe('5.30');
    expect(pct(se, 2)).toBe('0.15');
    expect(fixed(mean / se, 1)).toBe('4.5');
    expect(fixed(T / 12, 0)).toBe('100');
    expect((annualiseVolatility(sd) / 0.01) ** 2).toBeCloseTo(340, -1); // years for a 1% standard error
    expect(pct(relSeVol(0), 1)).toBe('2.0'); // 1/√(2T)
    expect(pct(se / mean, 0)).toBe('22');
    const sr = sharpeRatio(excess);
    expect([fixed(sr, 2), fixed(annualiseSharpe(sr), 2)]).toEqual(['0.13', '0.45']);
    expect(fixed(annualiseMean(se) / annualiseVolatility(sd), 2)).toBe('0.10');
  });

  test('playground: fat tails and the subsamples', () => {
    expect([fixed(skewness(excess), 2), fixed(kurt, 1)]).toEqual(['0.15', '7.4']);
    const z = excess.map((v) => (v - mean) / sd);
    expect([z.filter((v) => v < -3).length, z.filter((v) => v > 3).length]).toEqual([11, 6]);
    expect(fixed(T * cdf(-3), 1)).toBe('1.6');
    const worst = excess.indexOf(Math.min(...excess));
    const best = excess.indexOf(Math.max(...excess));
    expect([dates[worst], pct(excess[worst], 1), fixed(z[worst], 1)]).toEqual(['1931-09-01', '-28.7', '-5.6']);
    expect([dates[best], pct(excess[best], 1), fixed(z[best], 1)]).toEqual(['1933-04-01', '38.8', '7.2']);
    expect(z.filter((v) => Math.abs(v) > 5).length).toBeGreaterThanOrEqual(3); // "several" five-SD months
    expect(pct(excess.filter((v) => v < 0).length / T, 0)).toBe('39');
    expect([fixed(skewness(pre), 2), fixed(skewness(post), 2), fixed(excessKurtosis(post), 1)]).toEqual(['0.49', '-0.49', '1.7']);
    expect([pct(annualiseVolatility(Math.sqrt(sampleVariance(pre))), 1), pct(annualiseVolatility(Math.sqrt(sampleVariance(post))), 1)])
      .toEqual(['28.1', '14.9']);
    expect(pct(relSeVol(kurt), 1)).toBe('4.4');
    expect(fixed(se / mean / relSeVol(kurt), 0)).toBe('5'); // "five times better than the mean"
  });

  test('intuition: the seeded simulation', () => {
    expect([DEFAULT_SEED, SAMPLES, pct(TRUE_MEAN, 1), pct(TRUE_VOL, 1)]).toEqual([1, 1000, '0.5', '4.5']);
    expect([pct(annualiseMean(TRUE_MEAN), 1), pct(annualiseVolatility(TRUE_VOL), 1)]).toEqual(['6.0', '15.6']);
    const samples = simulateSamples(DEFAULT_SEED);
    const spread = (n: number) => annualiseMean(Math.sqrt(sampleVariance(sampleMoments(samples, n).means)));
    const at600 = sampleMoments(samples, 600);
    const volSpread = annualiseVolatility(Math.sqrt(sampleVariance(at600.vols)));
    const relMean = spread(600) / annualiseMean(TRUE_MEAN);
    const relVol = volSpread / annualiseVolatility(TRUE_VOL);
    expect([pct(spread(600), 1), pct(spread(150), 1)]).toEqual(['2.2', '4.5']);
    expect(spread(150) / spread(600)).toBeCloseTo(2, 1); // "the spread doubles"
    expect([pct(relMean, 0), pct(relVol, 0)]).toEqual(['37', '3']);
    expect(relMean / relVol).toBeGreaterThan(10); // "more than ten times as precise"
    const at60 = sampleMoments(samples, 60).means;
    expect(pct(at60.filter((m) => m < 0).length / SAMPLES, 0)).toBe('21');
    // The market's ±2 s.e. bar over the last 600 months is about as wide as the simulated cloud.
    const market600 = annualiseMean(meanStandardError(excess.slice(-600)));
    expect(pct(market600, 1)).toBe(pct(spread(600), 1));
  });
});

// Percent units for the worked example and the new widgets. `p6` rounds as the chapter prints.
const x = excess.map((v) => v * 100);
const fx = (v: number, digits: number) => v.toFixed(digits);
const sumPow = (k: number) => x.reduce((s, v) => s + (v - mean * 100) ** k, 0);

describe('chapter 2 new widgets and diagrams', () => {
  test('DriftFan: all months and the last 362', () => {
    const fan = (n: number) => {
      const y = excess.slice(-n);
      const m = arithmeticMean(y);
      const s = meanStandardError(y);
      return {
        start: dates.at(-n), end: pct(runningSum(y).at(-1)!, 1), half: pct(n * 2 * s, 1),
        slope: pct(annualiseMean(m), 1), lo: pct(annualiseMean(m - 2 * s), 1), hi: pct(annualiseMean(m + 2 * s), 1),
        se: pct(annualiseMean(s), 1), t: fx(m / s, 1),
      };
    };
    expect(fan(1202)).toEqual({ start: '1926-07-01', end: '836.1', half: '367.6', slope: '8.3', lo: '4.7', hi: '12.0', se: '1.8', t: '4.5' });
    expect(fan(362)).toEqual({ start: '1996-07-01', end: '271.0', half: '174.2', slope: '9.0', lo: '3.2', hi: '14.8', se: '2.9', t: '3.1' });
    // The fan's end is 2σ̂√T: the same number as T × 2 se.
    expect(2 * Math.sqrt(sampleVariance(excess)) * Math.sqrt(T)).toBeCloseTo(T * 2 * se, 12);
  });

  test('SamplingErrorMean spread view: dots and formulas', () => {
    const spreads = relativeSpreads(simulateSamples(DEFAULT_SEED));
    const at = (n: number) => spreads.find((s) => s.T === n)!;
    expect(pct(TRUE_VOL / (TRUE_MEAN * Math.sqrt(600)), 1)).toBe('36.7');
    expect(pct(at(600).mean, 0)).toBe('37');
    expect(pct(TRUE_VOL / (TRUE_MEAN * Math.sqrt(60)), 1)).toBe('116.2');
    expect(pct(at(60).vol, 0)).toBe('9');
    expect(pct(relativeVolatilityError(600), 1)).toBe('2.9');
    // The dots sit on the curves: within 10% of the formula at every T.
    for (const s of spreads) {
      expect(s.mean / (TRUE_VOL / (TRUE_MEAN * Math.sqrt(s.T)))).toBeCloseTo(1, 0);
      expect(Math.abs(s.vol / relativeVolatilityError(s.T) - 1)).toBeLessThan(0.1);
    }
  });

  test('TailWeights: where the skewness and kurtosis come from', () => {
    const k4 = momentContributions(excess, 4, TAIL_EDGES);
    const k3 = momentContributions(excess, 3, TAIL_EDGES);
    expect(fx(k4.total, 2)).toBe('10.37');
    expect(k4.total - 3).toBeCloseTo(kurt, 12);
    expect(k3.total).toBeCloseTo(skewness(excess), 12);
    const t4 = momentTails(k4.z, 4, 3);
    expect([t4.nLeft, t4.nRight, t4.nLeft + t4.nRight]).toEqual([11, 6, 17]);
    expect(pct((t4.nLeft + t4.nRight) / T, 1)).toBe('1.4');
    expect(Math.round((100 * (t4.left + t4.right)) / k4.total)).toBe(83);
    const top = k4.z.indexOf(Math.max(...k4.z));
    expect([dates[top], fx(k4.z[top] ** 4 / T, 2)]).toEqual(['1933-04-01', '2.23']);
    const t3 = momentTails(k3.z, 3, 3);
    expect([fx(t3.right, 2), fx(t3.left, 2), fx(t3.middle, 2), T - 17]).toEqual(['0.92', '-0.61', '-0.16', 1185]);
    expect(fx(t3.left + t3.middle + t3.right, 2)).toBe('0.15');
  });

  test('MeanRuler and SharpeSlopeDiagram: the market summary', () => {
    const s = summariseExcess(excess);
    expect([fx(s.annMean * 100, 1), fx(s.annSe * 100, 2), fx(s.mean / s.se, 1)]).toEqual(['8.3', '1.83', '4.5']);
    expect([fx((s.annMean - 2 * s.annSe) * 100, 1), fx((s.annMean + 2 * s.annSe) * 100, 1)]).toEqual(['4.7', '12.0']);
    expect([fx(s.sr, 2), fx(s.srAnn, 2), fx(s.srAnnSe, 2)]).toEqual(['0.13', '0.45', '0.10']);
    // The fan of slopes through the ends of the ±2 s.e. bar: 0.25 to 0.65, = 0.45 ± 2 × 0.10.
    expect([fx((s.annMean - 2 * s.annSe) / s.annVol, 2), fx((s.annMean + 2 * s.annSe) / s.annVol, 2)]).toEqual(['0.25', '0.65']);
    expect((s.annMean + 2 * s.annSe) / s.annVol).toBeCloseTo(s.srAnn + 2 * s.srAnnSe, 12);
  });
});

describe('chapter 2 derivations with numbers', () => {
  test('the Sharpe ratio with the error of σ̂, Lo (2002) and Mertens (2002)', () => {
    const sr = sharpeRatio(excess);
    const sk = skewness(excess);
    expect([fx(sr, 6), fx(sk, 6), fx(2 + kurt, 6)]).toEqual(['0.131211', '0.152818', '9.371764']);
    // Printed arithmetic.
    expect(fx(0.131211 * 0.152818, 6)).toBe('0.020051');
    expect(fx((0.131211 ** 2 * 9.371764) / 4, 6)).toBe('0.040337');
    expect(fx(1 - 0.020051 + 0.040337, 6)).toBe('1.020286');
    expect(fx(1.020286 / 100.1667, 6)).toBe('0.010186');
    expect(fx(Math.sqrt(0.010186), 4)).toBe('0.1009');
    // Against the data and the library: √12 × the per-month standard error.
    expect(fx(Math.sqrt(12) * sharpeStandardError(sr, T, sk, kurt), 4)).toBe('0.1009');
    expect(fx(1 / Math.sqrt(T / 12), 4)).toBe('0.0999');
  });

  test('the mix of calm and wild periods', () => {
    const pre = excess.filter((_, i) => dates[i] < '1947-01-01');
    const post = excess.filter((_, i) => dates[i] >= '1947-01-01');
    expect([pre.length, fx(pre.length / T, 4), fx(1 - pre.length / T, 4)]).toEqual([246, '0.2047', '0.7953']);
    const v1 = sampleVariance(pre) * 1e4;
    const v2 = sampleVariance(post) * 1e4;
    expect([fx(v1, 2), fx(v2, 2)]).toEqual(['65.81', '18.46']);
    expect(fx(mixtureKurtosis(0.2047, 65.81, 18.46), 2)).toBe('4.38');
    expect(fx(mixtureKurtosis(pre.length / T, v1, v2) - 3, 2)).toBe('1.38');
    expect(fx(mixtureKurtosis(pre.length / T, v1, v2) - 3, 1)).toBe('1.4');
    expect([fx(excessKurtosis(pre), 1), fx(excessKurtosis(post), 1)]).toEqual(['4.9', '1.7']);
  });
});

describe('chapter 2 worked example', () => {
  test('every line against the data', () => {
    expect([T, fx(x.reduce((a, b) => a + b, 0), 2), fx(mean * 100, 6)]).toEqual([1202, '836.14', '0.695624']);
    expect([dates[0], fx(x[0], 2), fx(x[0] - mean * 100, 6), fx((x[0] - mean * 100) ** 2, 6)]).toEqual(['1926-07-01', '2.89', '2.194376', '4.815286']);
    expect([fx(sumPow(2), 3), fx(sd ** 2 * 1e4, 6), fx(sd * 100, 6), fx(se * 100, 6), fx(mean / se, 3)])
      .toEqual(['33756.094', '28.106656', '5.301571', '0.152916', '4.549']);
    expect([fx(annualiseMean(mean) * 100, 6), fx(annualiseMean(se) * 100, 6)]).toEqual(['8.347488', '1.834990']);
    expect([fx(annualiseVolatility(sd) * 100, 6), fx(sharpeRatio(excess), 6), fx(annualiseSharpe(sharpeRatio(excess)), 6)])
      .toEqual(['18.365181', '0.131211', '0.454528']);
    expect(fx(1 / Math.sqrt(T / 12), 6)).toBe('0.099917');
    expect([fx(sumPow(4), 1), fx(sumPow(4) / T, 3), fx(sumPow(2) / T, 6), fx(kurt + 3, 5), fx(kurt, 5)])
      .toEqual(['9832241.1', '8179.901', '28.083273', '10.37176', '7.37176']);
    expect(fx(relativeVolatilityError(T, kurt), 6)).toBe('0.044150');
    expect(fx(relativeVolatilityError(T, kurt) * annualiseVolatility(sd) * 100, 3)).toBe('0.811');
    expect(fx(yearsForStandardError(annualiseVolatility(sd), 0.01), 2)).toBe('337.28');
  });

  test('every printed line is exact arithmetic of the numbers printed before it', () => {
    expect(fx(836.14 / 1202, 6)).toBe('0.695624');
    expect(fx(2.89 - 0.695624, 6)).toBe('2.194376');
    expect(fx(2.194376 ** 2, 6)).toBe('4.815286');
    expect(fx(33756.094 / 1201, 6)).toBe('28.106656');
    expect(fx(Math.sqrt(28.106656), 6)).toBe('5.301571');
    expect(fx(Math.sqrt(1202), 6)).toBe('34.669872');
    expect(fx(5.301571 / 34.669872, 6)).toBe('0.152916');
    expect(fx(0.695624 / 0.152916, 3)).toBe('4.549');
    expect([fx(12 * 0.695624, 6), fx(12 * 0.152916, 6)]).toEqual(['8.347488', '1.834992']);
    expect([fx(2 * 1.834992, 6), fx(8.347488 - 3.669984, 6), fx(8.347488 + 3.669984, 6)]).toEqual(['3.669984', '4.677504', '12.017472']);
    expect([fx(Math.sqrt(12), 6), fx(3.464102 * 5.301571, 6)]).toEqual(['3.464102', '18.365183']);
    expect([fx(1202 / 12, 4), fx(Math.sqrt(100.1667), 6), fx(18.365183 / 10.008332, 6)]).toEqual(['100.1667', '10.008332', '1.834989']);
    expect([fx(0.695624 / 5.301571, 6), fx(3.464102 * 0.131211, 6)]).toEqual(['0.131211', '0.454528']);
    expect(fx(1 / 10.008332, 6)).toBe('0.099917');
    expect([fx(9832241.1 / 1202, 3), fx(33756.094 / 1202, 6), fx(2.194376 ** 4, 3)]).toEqual(['8179.901', '28.083273', '23.187']);
    expect([fx(28.083273 ** 2, 4), fx(8179.901 / 788.6702, 5), fx(10.37176 - 3, 5)]).toEqual(['788.6702', '10.37176', '7.37176']);
    expect([fx(2 + 7.37176, 5), 4 * 1202, fx(9.37176 / 4808, 8), fx(Math.sqrt(0.0019492), 6)]).toEqual(['9.37176', 4808, '0.00194920', '0.044150']);
    expect(fx(0.04415 * 18.365183, 3)).toBe('0.811');
    expect(fx(18.365183 ** 2, 2)).toBe('337.28');
    // The rounded figures the chapter quotes.
    expect([fx(8.347488, 1), fx(1.834992, 1), fx(4.677504, 1), fx(12.017472, 1), fx(18.365183, 1)]).toEqual(['8.3', '1.8', '4.7', '12.0', '18.4']);
  });
});
