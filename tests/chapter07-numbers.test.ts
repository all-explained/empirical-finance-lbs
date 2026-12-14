/**
 * Every number in the prose of chapter 7, recomputed from ff3-monthly and ff25-size-bm-monthly
 * through the library. If the data or the library changes, this test fails before the chapter drifts.
 */
import { describe, expect, test } from 'vitest';
import ff3Json from '../src/data/series/ff3-monthly.json';
import ff25Json from '../src/data/series/ff25-size-bm-monthly.json';
import type { Series } from '../src/lib/data/series';
import { frontierFunds, maxSharpeSquared, meanVarianceWeights, sampleCovariance } from '../src/lib/finance/portfolio';
import { inverse } from '../src/lib/math/linalg';
import { DEFAULT_GAMMA } from '../src/components/plots/FrontierBuilder';
import { TRIANGLE_SHARPES } from '../src/components/plots/MeanVarianceDiagrams';
import { arithmeticMean, sampleVariance } from '../src/lib/finance/returns';
import { annualiseMean, annualiseVolatility, meanStandardError } from '../src/lib/stats/moments';
import { annualMoments, capmSample, frontierView, MIX_ASSETS, mixView, PERIODS, smlView, splitView, type Portfolio } from '../src/components/plots/capmSample';

const ff3 = ff3Json as unknown as Series<'ff3-monthly'>;
const ff25 = ff25Json as unknown as Series<'ff25-size-bm-monthly'>;
const post = capmSample(ff3, ff25, PERIODS.post1963.start);
const full = capmSample(ff3, ff25, PERIODS.full.start);
const sml = smlView(post);
const smlFull = smlView(full);
const col = (name: Portfolio) => post.assets.map((row) => row[post.names.indexOf(name)]);
const at = (name: Portfolio) => post.names.indexOf(name);
const pct = (v: number, digits = 1) => (v * 100).toFixed(digits);
const fixed = (v: number, digits: number) => v.toFixed(digits);
const CORNERS: Portfolio[] = ['ME1-BM1', 'ME1-BM5', 'ME5-BM1', 'ME5-BM5'];

describe('chapter 7 prose numbers', () => {
  test('samples', () => {
    expect([post.dates[0], post.dates.at(-1), post.dates.length]).toEqual(['1963-07-01', '2026-08-01', 758]);
    expect(fixed(post.dates.length / 12, 0)).toBe('63'); // "63 years of data"
    expect([full.dates[0], full.dates.at(-1)]).toEqual(['1926-07-01', '2026-08-01']);
    expect([post.names.length, sml.beta.length]).toEqual([25, 25]); // "the 25 size and book-to-market portfolios"
  });

  test('the Sharpe-ratio triangle (7.7): uncorrelated 0.3 and 0.4 give 0.5', () => {
    expect([...TRIANGLE_SHARPES]).toEqual([0.3, 0.4]);
    expect(fixed(Math.sqrt(maxSharpeSquared([0.3, 0.4], [[1, 0], [0, 1]])), 2)).toBe('0.50');
    expect([fixed(0.3 ** 2, 2), fixed(0.4 ** 2, 2), fixed(0.3 ** 2 + 0.4 ** 2, 2)]).toEqual(['0.09', '0.16', '0.25']);
  });

  test('hook: small growth against small value, 1963–2026', () => {
    const sg = col('ME1-BM1');
    const sv = col('ME1-BM5');
    expect(pct(annualiseMean(arithmeticMean(sg)))).toBe('4.0');
    expect(pct(annualiseMean(arithmeticMean(sv)))).toBe('13.4');
    expect(pct(annualiseVolatility(Math.sqrt(sampleVariance(sg))))).toBe('27.6');
    expect(pct(annualiseVolatility(Math.sqrt(sampleVariance(sv))))).toBe('21.7');
    const gap = sv.map((v, t) => v - sg[t]);
    const [mean, se] = [annualiseMean(arithmeticMean(gap)), annualiseMean(meanStandardError(gap))];
    expect([pct(mean), pct(se), fixed(mean / se, 0)]).toEqual(['9.4', '1.9', '5']);
  });

  test('frontier widget: four corners, tangency weights and a −2 pp shift', () => {
    const m = annualMoments(post, CORNERS);
    const base = frontierView(m.mean, m.Sigma, m.rf, [])?.tangency;
    expect(base?.weights.map((w) => pct(w, 0))).toEqual(['-117', '149', '79', '-12']);
    expect(fixed(base!.sharpe, 2)).toBe('1.04');
    const shifted = [...m.mean];
    shifted[1] -= 0.02;
    const moved = frontierView(shifted, m.Sigma, m.rf, [])?.tangency;
    expect([pct(moved!.weights[1], 0), fixed(moved!.sharpe, 2)]).toEqual(['126', '0.90']);
    expect(pct(sml.meanSE[at('ME1-BM5')])).toBe('2.7'); // standard error of small value's average
  });

  test('security market line, 1963–2026', () => {
    const sg = at('ME1-BM1');
    const sv = at('ME1-BM5');
    expect([fixed(sml.beta[sg], 2), pct(sml.beta[sg] * sml.premium), pct(sml.alpha[sg]), fixed(sml.alphaT[sg], 2)])
      .toEqual(['1.42', '10.2', '-6.3', '-2.94']);
    expect([fixed(sml.beta[sv], 2), pct(sml.alpha[sv]), fixed(sml.alphaT[sv], 2)]).toEqual(['1.06', '5.7', '3.17']);
    expect([pct(sml.premium), pct(annualiseMean(meanStandardError(post.market)))]).toEqual(['7.2', '1.9']);
    expect(pct(sml.fit.slope)).toBe('-4.3');
    expect([fixed(Math.min(...sml.beta), 2), fixed(Math.max(...sml.beta), 2)]).toEqual(['0.86', '1.42']);
    expect([pct(Math.min(...sml.meanExcess)), pct(Math.max(...sml.meanExcess))]).toEqual(['4.0', '13.4']);
    expect([pct(Math.min(...sml.alpha)), pct(Math.max(...sml.alpha))]).toEqual(['-6.3', '5.7']);
    // In every size group, the value portfolio (BM5) has a higher alpha than the growth portfolio (BM1).
    for (let size = 1; size <= 5; size++) {
      expect(sml.alpha[at(`ME${size}-BM5` as Portfolio)]).toBeGreaterThan(sml.alpha[at(`ME${size}-BM1` as Portfolio)]);
    }
  });

  test('security market line, 1926–2026', () => {
    expect([pct(smlFull.premium), pct(smlFull.fit.slope), pct(smlFull.fit.intercept)]).toEqual(['8.3', '4.8', '4.9']);
    // "The dots move closer to the CAPM line": smaller mean absolute alpha than since 1963.
    const meanAbs = (a: number[]) => arithmeticMean(a.map(Math.abs));
    expect(meanAbs(smlFull.alpha)).toBeLessThan(meanAbs(sml.alpha));
  });

  test('two-asset widget (7.2): half and half, and correlation 0', () => {
    const m = annualMoments(post, MIX_ASSETS);
    const meanExcess = [m.mean[0] - m.rf, m.mean[1] - m.rf] as [number, number];
    const vol = [Math.sqrt(m.Sigma[0][0]), Math.sqrt(m.Sigma[1][1])] as [number, number];
    const corr = m.Sigma[0][1] / (vol[0] * vol[1]);
    expect(fixed(corr, 2)).toBe('0.84'); // the widget's starting correlation
    const half = mixView(meanExcess, vol, corr, 0.5); // the widget starts at the sample correlation
    const pct2 = (v: number) => (v * 1e4).toFixed(0);
    expect([pct2(half.terms[0][0]), pct2(half.terms[1][1]), pct2(half.terms[0][1]), pct2(half.variance)]).toEqual(['190', '117', '126', '560']);
    expect(pct(half.volatility)).toBe('23.7');
    expect(pct(0.5 * vol[0] + 0.5 * vol[1])).toBe('24.6');
    expect(pct(mixView(meanExcess, vol, 0, 0.5).volatility)).toBe('17.5');
    // "all mixes": the steepest line touches the curve at 247% in small value, Sharpe ratio 0.93 (data correlation).
    const t = mixView(meanExcess, vol, corr, 0.5).tangency!;
    expect([pct(t.weights[1], 0), pct(t.weights[0], 0), fixed(t.sharpe, 2)]).toEqual(['247', '-147', '0.93']);
  });

  test('frontier widget: the two funds (7.4), the tip (7.5) and γ = 5 (7.8)', () => {
    const m = annualMoments(post, CORNERS);
    const { minimum, meanFund } = frontierFunds(m.mean, m.Sigma);
    expect([pct(minimum.mean), pct(minimum.volatility), pct(meanFund.mean), pct(meanFund.volatility)]).toEqual(['16.1', '14.7', '22.2', '17.2']);
    expect((minimum.volatility ** 2 * 100).toFixed(2)).toBe('2.16');
    const base = frontierView(m.mean, m.Sigma, m.rf, [])!.tangency!;
    expect(DEFAULT_GAMMA).toBe(5);
    const w = meanVarianceWeights(m.mean.map((v) => v - m.rf), m.Sigma, DEFAULT_GAMMA);
    const share = w.reduce((a, b) => a + b, 0);
    expect([pct(share, 0), pct(1 - share, 0), pct(base.sharpe / DEFAULT_GAMMA)]).toEqual(['109', '-9', '20.9']);
  });

  test('risk split (7.10) and monthly regression (7.12)', () => {
    const v = splitView(post);
    const sg = v.rows[at('ME1-BM1')];
    const sv = v.rows[at('ME1-BM5')];
    expect([pct(sg.systematicVol), pct(sg.idiosyncraticVol), pct(sg.totalVol), fixed(v.marketSharpe, 2), pct(sg.prediction)])
      .toEqual(['21.9', '16.8', '27.6', '0.47', '10.2']);
    expect([pct(sv.systematicVol), pct(sv.idiosyncraticVol), pct(sv.totalVol), pct(sv.prediction)]).toEqual(['16.4', '14.1', '21.7', '7.7']);
    // The split is exact: total variance = market leg² + residual leg².
    expect(sg.total).toBeCloseTo(sg.systematic + sg.idiosyncratic, 12);
    expect(sg.prediction).toBeCloseTo(sg.systematicVol * v.marketSharpe, 12);
    expect([pct(sg.meanAsset, 2), pct(sg.beta * sg.meanMarket, 2), pct(sg.alpha, 2), pct(12 * sg.alpha)]).toEqual(['0.33', '0.85', '-0.52', '-6.3']);
    expect(sg.alpha).toBeCloseTo(sg.meanAsset - sg.beta * sg.meanMarket, 12); // (7.12)
    expect(12 * sg.alpha).toBeCloseTo(sml.alpha[at('ME1-BM1')], 12);
    expect(fixed(sg.beta, 2)).toBe('1.42');
  });

  test('worked example: the tangency portfolio of small growth and small value', () => {
    const sg = col('ME1-BM1').map((v) => v * 100);
    const sv = col('ME1-BM5').map((v) => v * 100);
    const T = sg.length;
    const sum = (a: number[]) => a.reduce((x, y) => x + y, 0);
    const close = (value: number, printed: number, digits: number) => expect(Math.abs(value - printed)).toBeLessThan(0.5 * 10 ** -digits + 1e-12);
    // Step 1: sums and means.
    close(sum(sg), 250.1485, 4);
    close(sum(sv), 844.773, 4);
    expect(T).toBe(758);
    close(250.1485 / 758, 0.330011, 6);
    close(844.773 / 758, 1.114476, 6);
    close(12 * 0.330011, 3.9601, 4);
    close(12 * 1.114476, 13.3737, 4);
    close(12 * sum(sg) / T, 3.9601, 4);
    // Step 2: July 1963.
    expect(post.dates[0]).toBe('1963-07-01');
    close(sg[0], 0.8587, 4);
    close(sv[0], -1.5147, 4);
    close(0.8587 - 0.330011, 0.528689, 6);
    close(-1.5147 - 1.114476, -2.629176, 6);
    close(0.528689 * -2.629176, -1.39002, 5);
    // Steps 3–4: sums of products and the annual covariance matrix.
    const mg = sum(sg) / T;
    const mv = sum(sv) / T;
    close(sum(sg.map((v) => (v - mg) ** 2)), 48058.907, 3);
    close(sum(sv.map((v) => (v - mv) ** 2)), 29606.195, 3);
    close(sum(sg.map((v, t) => (v - mg) * (sv[t] - mv))), 31771.483, 3);
    close(12 * 48058.907 / 757, 761.832, 3);
    close(12 * 29606.195 / 757, 469.319, 3);
    close(12 * 31771.483 / 757, 503.643, 3);
    const S = sampleCovariance(post.assets.map((r) => [r[at('ME1-BM1')], r[at('ME1-BM5')]])).map((r) => r.map((c) => c * 12 * 1e4));
    close(S[0][0], 761.832, 3);
    close(S[1][1], 469.319, 3);
    close(S[0][1], 503.643, 3);
    // Steps 5–6.
    close(Math.sqrt(761.832), 27.601, 3);
    close(Math.sqrt(469.319), 21.664, 3);
    close(Math.sqrt(761.832 * 469.319), 597.948, 3);
    close(503.643 / 597.948, 0.8423, 4);
    // Steps 7–8: determinant and inverse.
    close(761.832 * 469.319, 357542.232, 3);
    close(503.643 ** 2, 253656.271, 3);
    close(357542.232 - 253656.271, 103885.961, 3);
    const inv = inverse([[761.832, 503.643], [503.643, 469.319]]);
    close(inv[0][0] * 103885.961, 469.319, 3);
    close(inv[0][1] * 103885.961, -503.643, 3);
    // Steps 9–11.
    close(469.319 * 3.9601, 1858.55, 3);
    close(503.643 * 13.3737, 6735.57, 3);
    close(1858.55 - 6735.57, -4877.02, 3);
    close(-4877.02 / 103885.961, -0.0469459, 7);
    close(503.643 * 3.9601, 1994.477, 3);
    close(761.832 * 13.3737, 10188.513, 3);
    close(-1994.477 + 10188.513, 8194.036, 3);
    close(8194.036 / 103885.961, 0.0788753, 7);
    close(-0.0469459 + 0.0788753, 0.0319294, 7);
    // Step 12: weights, against the printed arithmetic and the library's tangency portfolio.
    close(-0.0469459 / 0.0319294, -1.4703, 4);
    close(0.0788753 / 0.0319294, 2.4703, 4);
    const m = annualMoments(post, MIX_ASSETS);
    const tan = frontierView(m.mean, m.Sigma, m.rf, [])!.tangency!;
    close(tan.weights[0], -1.4703, 4);
    close(tan.weights[1], 2.4703, 4);
    // Steps 13–14: the squared Sharpe ratio.
    close(3.9601 * -0.0469459, -0.18591, 6);
    close(13.3737 * 0.0788753, 1.054855, 6);
    close(-0.18591 + 1.054855, 0.868945, 6);
    close(Math.sqrt(0.868945), 0.9322, 4);
    close(tan.sharpe, 0.9322, 4);
    // Step 15: each alone.
    close(3.9601 / 27.601, 0.1435, 4);
    close(13.3737 / 21.664, 0.6173, 4);
    // Step 16: the tangency portfolio's mean and volatility.
    close(-1.4703 * 3.9601, -5.8225, 4);
    close(2.4703 * 13.3737, 33.0371, 4);
    close(-5.8225 + 33.0371, 27.2146, 4);
    close(27.2146 / 0.9322, 29.19, 2);
    close(100 * (tan.mean - m.rf), 27.2146, 3);
    close(100 * tan.volatility, 29.19, 2);
    // "What the numbers mean".
    expect(fixed(Math.sqrt(0.1435 ** 2 + 0.6173 ** 2), 2)).toBe('0.63');
    expect([pct(sml.meanSE[at('ME1-BM1')]), pct(sml.meanSE[at('ME1-BM5')])]).toEqual(['3.5', '2.7']);
    expect(fixed(splitView(post).marketSharpe, 2)).toBe('0.47');
  });
});
