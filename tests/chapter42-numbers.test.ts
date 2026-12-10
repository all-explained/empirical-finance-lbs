/**
 * Every number in the prose of chapter 42, recomputed from gsw-zero-coupon through the library and the widgets'
 * sample helpers. If the data or the library changes, this test fails before the chapter drifts. Numbers the prose
 * marks as Cochrane and Piazzesi's are read from their paper, not from our data, and are not here.
 */
import { describe, expect, test } from 'vitest';
import gsw from '../src/data/series/gsw-zero-coupon.json';
import type { Series } from '../src/lib/data/series';
import { gswCurve } from '../src/lib/finance/bonds';
import { pca } from '../src/lib/stats/pca';
import { presetPanel } from '../src/components/plots/pcaSample';
import { tentRanges } from '../src/components/plots/tentSample';

const series = gsw as unknown as Series<'gsw-zero-coupon'>;
const [full, shared, after] = tentRanges(gswCurve(series));
const fixed = (v: number, digits = 2) => v.toFixed(digits);
const percent = (v: number, digits = 1) => (v * 100).toFixed(digits);
/** ϑ_1, …, ϑ_5: the weights on y^(1), f^(2), …, f^(5), without the constant. */
const weights = (r: typeof full) => r.tent.weights.slice(1).map((v) => fixed(v));
const largestT = (r: typeof full) => Math.max(...r.tent.weights.slice(1).map((w, j) => Math.abs(w / r.tent.standardErrors[j + 1])));

describe('chapter 42 prose numbers', () => {
  test('hook: the full-sample forecast', () => {
    expect([full.first, full.last, full.tent.nobs]).toEqual(['1985-11', '2025-09', 455]);
    expect(fixed(full.tent.r2, 3)).toBe('0.135');
    // Calendar months the file lacks between its first and last row, and the months of 1985-11 to 2025-09 they cost.
    const months = (date: string) => 12 * Number(date.slice(0, 4)) + Number(date.slice(5, 7));
    const rows = series.rows.map((r) => r[0] as string);
    expect(months(rows.at(-1)!) - months(rows[0]) + 1 - rows.length).toBe(12);
    expect(months('2025-09') - months('1985-11') + 1 - full.tent.nobs).toBe(24);
  });

  test('intuition: principal components of the 1- to 5-year yield levels', () => {
    const panel = presetPanel('gsw-levels', null as unknown as Series<'ff25-size-bm-monthly'>, series);
    const fit = pca(panel.X);
    expect([panel.X.length, panel.dates[0].slice(0, 7), panel.dates.at(-1)!.slice(0, 7)]).toEqual([479, '1985-11', '2026-09']);
    expect([percent(fit.share[0]), percent(fit.share[1]), percent(fit.share[2], 2)]).toEqual(['98.8', '1.2', '0.03']);
    expect(fit.share[3] + fit.share[4]).toBeLessThan(0.00002);
    expect([fixed(Math.min(...fit.loadings[0].map(Math.abs))), fixed(Math.max(...fit.loadings[0].map(Math.abs)))]).toEqual(['0.43', '0.46']);
    // Signs as the widget draws them: component 2 falls from the 1-year to the 5-year yield.
    expect([fixed(fit.loadings[1][0]), fixed(fit.loadings[1][4])]).toEqual(['0.69', '-0.56']);
    expect(fit.loadings[2].map((v) => fixed(v))).toEqual(['0.52', '-0.48', '-0.48', '-0.05', '0.52']);
  });

  test('formalisation: the tent on each range', () => {
    expect([shared.tent.nobs, after.tent.nobs]).toEqual([205, 250]);
    // "about 17 separate years of returns" in the 205 shared months; the f^(4) weight about halves after 2003.
    expect(Math.round(shared.tent.nobs / 12)).toBe(17);
    expect(fixed(after.tent.weights[4] / shared.tent.weights[4], 1)).toBe('0.5');
    // Every weight on 1985–2003 is within 2 standard errors of zero: "a flat line at zero passes through every bar".
    expect(largestT(shared)).toBeLessThan(2);
    expect(weights(full)).toEqual(['0.32', '0.67', '-6.99', '9.46', '-3.02']);
    expect(weights(shared)).toEqual(['-1.04', '2.07', '-16.11', '35.34', '-20.12']);
    expect(weights(after)).toEqual(['0.50', '3.50', '-15.59', '17.35', '-5.04']);
    expect(full.tent.standardErrors.slice(1).map((v) => fixed(v))).toEqual(['1.41', '8.59', '22.81', '26.38', '11.10']);
    expect(fixed(shared.tent.standardErrors[4])).toBe('37.78');
    expect([full, shared, after].map((r) => fixed(largestT(r)))).toEqual(['0.36', '1.30', '0.77']);
    expect([shared, after].map((r) => fixed(r.tent.r2, 3))).toEqual(['0.138', '0.217']);
  });

  test('formalisation: the loadings, and the restriction they impose', () => {
    expect([full, shared, after].map((r) => r.loadings.map((l) => fixed(l.b)))).toEqual([
      ['0.44', '0.83', '1.19', '1.54'],
      ['0.47', '0.86', '1.19', '1.48'],
      ['0.35', '0.77', '1.21', '1.67'],
    ]);
    for (const r of [full, shared, after]) expect(fixed(r.loadings.reduce((s, l) => s + l.b, 0) / 4, 6)).toBe('1.000000');
    // "rise with maturity in every range"; the 5-year loading is three to five times the 2-year one.
    for (const r of [full, shared, after]) {
      const b = r.loadings.map((l) => l.b);
      expect(b.every((v, i) => i === 0 || v > b[i - 1])).toBe(true);
      expect(b[3] / b[0]).toBeGreaterThan(3);
      expect(b[3] / b[0]).toBeLessThan(5);
    }
    const gap = Math.max(...[full, shared, after].flatMap((r) => r.loadings.map((l) => l.unrestrictedR2 - l.r2)));
    expect(fixed(gap, 3)).toBe('0.024');
  });

  test('formalisation: level, slope and curvature against the tent', () => {
    const r2 = (r: typeof full) => [r.factors.r2.level, r.factors.r2.levelSlope, r.factors.r2.levelSlopeCurvature, r.factors.r2.all].map((v) => fixed(v, 3));
    expect(r2(full)).toEqual(['0.042', '0.103', '0.134', '0.135']);
    expect(r2(shared)).toEqual(['0.010', '0.078', '0.085', '0.138']);
    expect(r2(after)).toEqual(['0.007', '0.081', '0.212', '0.217']);
    expect([full, shared, after].map((r) => percent(r.factors.factorShareFirstThree))).toEqual(['98.9', '61.5', '97.9']);
    expect(percent(shared.factors.factorShares[3])).toBe('28.5');
  });

  test('playground: each bond scaled by its loading, at the 4-year forward rate', () => {
    const atF4 = (r: typeof full) => r.loadings.map((l) => fixed(l.unrestricted[4] / l.b));
    expect(atF4(shared)).toEqual(['39.58', '35.71', '34.73', '34.27']);
    expect(atF4(full)).toEqual(['3.59', '5.63', '9.51', '13.15']);
    // 1985–2025: the four scaled lines spread most at f^(3) and f^(4), the two weights with the widest bars.
    const scaled = full.loadings.map((l) => l.unrestricted.slice(1).map((v) => v / l.b));
    const spread = [0, 1, 2, 3, 4].map((j) => Math.max(...scaled.map((s) => s[j])) - Math.min(...scaled.map((s) => s[j])));
    const topTwo = (v: number[]) => v.map((x, j) => [x, j]).sort((a, b) => b[0] - a[0]).slice(0, 2).map(([, j]) => j).sort();
    expect(topTwo(spread)).toEqual([2, 3]);
    expect(topTwo(full.tent.standardErrors.slice(1))).toEqual([2, 3]);
  });
});
