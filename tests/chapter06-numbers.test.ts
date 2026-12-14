/**
 * Every number in the prose of chapter 6, recomputed from ff25-size-bm-monthly and
 * gsw-zero-coupon through the library. If the data or the library changes, this test
 * fails before the chapter drifts.
 */
import { describe, expect, test } from 'vitest';
import ff25 from '../src/data/series/ff25-size-bm-monthly.json';
import gsw from '../src/data/series/gsw-zero-coupon.json';
import type { Series } from '../src/lib/data/series';
import { sampleCovariance } from '../src/lib/finance/portfolio';
import {
  applyCovariance, directionCovariance, directionVariance, eigenWeights, pca, reconstructionError, rotatePair, twoSeriesPCA, unitDirection,
} from '../src/lib/stats/pca';
import { PRESETS, presetPanel, type Preset } from '../src/components/plots/pcaSample';

const panelOf = (preset: Preset) => presetPanel(
  preset,
  ff25 as unknown as Series<'ff25-size-bm-monthly'>,
  gsw as unknown as Series<'gsw-zero-coupon'>,
);
const percent = (v: number, digits = 1) => (v * 100).toFixed(digits);
const fixed = (v: number, digits = 2) => v.toFixed(digits);
const signChanges = (q: number[]) => q.slice(1).filter((v, i) => Math.sign(v) !== Math.sign(q[i])).length;
const argmax = (q: number[]) => q.indexOf(Math.max(...q));
const argmin = (q: number[]) => q.indexOf(Math.min(...q));
const deg = (d: number) => (d * Math.PI) / 180;

const ff = panelOf('ff25');
const ffFit = pca(ff.X);
const late = panelOf('ff25-1963');
const lateFit = pca(late.X);
const yc = panelOf('gsw');
const ycFit = pca(yc.X);
const totalOf = (values: number[]) => values.reduce((s, v) => s + v, 0);
const leftShare = (X: number[][], fit: typeof ffFit, K: number) => reconstructionError(X, fit, K) / ((X.length - 1) * totalOf(fit.values));

function correlations(cov: number[][]): number[] {
  const out: number[] = [];
  for (let i = 0; i < cov.length; i++) for (let j = i + 1; j < cov.length; j++) out.push(cov[i][j] / Math.sqrt(cov[i][i] * cov[j][j]));
  return out;
}

/** The two-series cloud the widget opens on. */
function cloud(preset: Preset) {
  const [a, b] = PRESETS[preset].pair;
  const panel = panelOf(preset);
  const fit = pca(panel.X.map((row) => [row[a], row[b]]));
  const axisShare = (d: number) => directionVariance(fit.covariance, rotatePair(fit.loadings[0], fit.loadings[1], deg(d))[0]) / totalOf(fit.values);
  return { names: [panel.names[a], panel.names[b]], fit, axisShare };
}

describe('chapter 6 prose numbers', () => {
  test('hook: the 25 portfolios and the yield curve', () => {
    expect([ff.names.length, ff.dates[0], ff.dates.at(-1), ff.X.length]).toEqual([25, '1926-07-01', '2026-08-01', 1202]);
    expect((25 * 24) / 2).toBe(300); // separate covariances
    const r = correlations(ffFit.covariance);
    expect(r.length).toBe(300);
    expect(fixed(r.reduce((s, v) => s + v, 0) / r.length)).toBe('0.84');
    expect(fixed(Math.min(...r))).toBe('0.63');
    expect(percent(ffFit.share[0])).toBe('83.8');
    expect([yc.names.length, yc.dates[0], yc.dates.at(-1), yc.X.length]).toEqual([30, '1985-12-31', '2026-09-30', 478]);
    expect(percent(ycFit.cumulativeShare[2])).toBe('98.9');
  });

  test('intuition: the cloud of largest growth against smallest value', () => {
    const c = cloud('ff25');
    expect(c.names).toEqual(['ME5-BM1', 'ME1-BM5']);
    const cov = c.fit.covariance;
    expect(fixed(cov[0][1] / Math.sqrt(cov[0][0] * cov[1][1]))).toBe('0.67');
    expect(fixed((Math.atan2(c.fit.loadings[0][1], c.fit.loadings[0][0]) * 180) / Math.PI, 0)).toBe('65');
    expect(percent(c.axisShare(0))).toBe('88.1');
    expect(percent(c.axisShare(30))).toBe('69.0');
    expect(percent(c.axisShare(45), 0)).toBe('50');
  });

  test('formalisation: shares and what three components leave out', () => {
    expect(ffFit.share.slice(0, 3).map((s) => percent(s))).toEqual(['83.8', '4.4', '3.1']);
    expect(percent(ffFit.cumulativeShare[2])).toBe('91.2');
    expect(percent(leftShare(ff.X, ffFit, 3))).toBe('8.8');
    expect(percent(leftShare(yc.X, ycFit, 3))).toBe('1.1');
  });

  test('playground: loadings of the 25 portfolios', () => {
    const [q1, q2, q3] = ffFit.loadings;
    expect(q1.every((v) => v > 0)).toBe(true);
    expect([fixed(Math.min(...q1)), fixed(Math.max(...q1))]).toEqual(['0.13', '0.28']);
    expect([ff.names[argmax(q2)], ff.names[argmin(q2)]]).toEqual(['ME1-BM1', 'ME5-BM5']);
    expect(q2.slice(0, 5).every((v) => v > 0) && q2.slice(20).every((v) => v < 0)).toBe(true); // small positive, big negative
    expect(q2[0]).toBeGreaterThan(q2[4]); // growth tilt among the smallest stocks
    const byMagnitude = q3.map((v, i) => [Math.abs(v), i]).sort((a, b) => b[0] - a[0]);
    expect([byMagnitude[0][1], byMagnitude[1][1]].sort((a, b) => a - b)).toEqual([0, 24]); // the two corners
    expect([percent(ffFit.share[2]), percent(ffFit.share[3])]).toEqual(['3.1', '2.6']);
  });

  test('playground: the sample from July 1963', () => {
    expect([late.dates[0], late.dates.at(-1)]).toEqual(['1963-07-01', '2026-08-01']);
    expect(lateFit.share.slice(0, 3).map((s) => percent(s))).toEqual(['83.2', '6.3', '3.5']);
    const q3 = lateFit.loadings[2];
    for (let size = 0; size < 5; size++) {
      const row = q3.slice(5 * size, 5 * size + 5);
      row.slice(1).forEach((v, i) => expect(v).toBeLessThan(row[i])); // falls from growth to value
    }
  });

  test('playground: level, slope and curvature of the yield curve', () => {
    expect(ycFit.share.slice(0, 3).map((s) => percent(s))).toEqual(['89.0', '7.7', '2.2']);
    const [q1, q2, q3] = ycFit.loadings;
    expect(q1.every((v) => v > 0)).toBe(true);
    expect([fixed(Math.min(...q1)), fixed(Math.max(...q1))]).toEqual(['0.12', '0.20']);
    expect([fixed(q2[0]), fixed(q2[29]), signChanges(q2)]).toEqual(['0.38', '-0.15', 1]);
    expect([q3[0] > 0, q3[29] > 0, q3[14] < 0, signChanges(q3)]).toEqual([true, true, true, 2]);
  });

  test('playground: rotating components 1 and 2 of the portfolios by 30°', () => {
    const total = totalOf(ffFit.values);
    const [w1, w2] = rotatePair(ffFit.loadings[0], ffFit.loadings[1], deg(30));
    const [s1, s2] = [w1, w2].map((w) => directionVariance(ffFit.covariance, w) / total);
    expect([percent(s1), percent(s2), percent(s1 + s2)]).toEqual(['63.9', '24.2', '88.1']);
    expect(percent(ffFit.share[1])).toBe('4.4');
    expect(percent(ffFit.cumulativeShare[1])).toBe('88.1');
  });

  test('formalisation: the spin widget on the two portfolios, in percent', () => {
    const [a, b] = PRESETS.ff25.pair;
    const points = ff.X.map((row) => [row[a] * 100, row[b] * 100]);
    const S = sampleCovariance(points);
    const closed = twoSeriesPCA(S);
    const V = (d: number) => directionVariance(S, unitDirection(deg(d)));
    const total = S[0][0] + S[1][1];
    // Try this: θ = 0° is series 1 alone, 90° series 2 alone; the top at 65° and what is left across.
    expect([fixed(V(0), 1), fixed(V(90), 1), fixed(V(65), 1), fixed(total - V(65), 1)]).toEqual(['28.3', '82.9', '98.0', '13.3']);
    expect([fixed(closed.values[0], 1), fixed(closed.values[1], 1), fixed(total, 1)]).toEqual(['98.0', '13.3', '111.2']);
    expect(fixed(closed.angle / deg(1), 0)).toBe('65'); // the "Go to the top" button
    expect(Math.round(closed.angle / deg(1))).toBe(65);
    // At 65°, Σw lines up with w (readout rounds to 0°) and along and across are uncorrelated (0.00).
    const w = unitDirection(deg(65));
    const across = unitDirection(deg(155));
    const sw = applyCovariance(S, w);
    const gap = Math.acos(Math.abs(w[0] * sw[0] + w[1] * sw[1]) / Math.hypot(...sw)) / deg(1);
    expect(gap).toBeLessThan(0.5);
    const corr = directionCovariance(S, w, across) / Math.sqrt(V(65) * V(155));
    expect(fixed(Math.abs(corr), 2)).toBe('0.00');
    // The mix of axes is (6.4): ℓ1 c1² + ℓ2 c2² = w'Σw at every angle, and the wave (6.5) is the same curve.
    const loadings = [unitDirection(closed.angle), unitDirection(closed.angle + Math.PI / 2)];
    for (let d = 0; d <= 180; d += 15) {
      const c = eigenWeights(loadings, unitDirection(deg(d)));
      expect(closed.values[0] * c[0] ** 2 + closed.values[1] * c[1] ** 2).toBeCloseTo(V(d), 9);
      expect(closed.middle + closed.amplitude * Math.cos(2 * (deg(d) - closed.angle))).toBeCloseTo(V(d), 9);
    }
    // The spin widget's covariance is PCAExplorer's cloud covariance, scaled to percent.
    const cloudFit = cloud('ff25').fit;
    expect(S[0][1]).toBeCloseTo(cloudFit.covariance[0][1] * 1e4, 8);
  });

  test('formalisation: the eigen-mix figure at θ = 30° and θ1 = 65°', () => {
    const c1 = Math.cos(deg(30 - 65));
    const c2 = Math.sin(deg(30 - 65));
    expect([fixed(c1), fixed(c2), fixed(c1 ** 2), fixed(c2 ** 2)]).toEqual(['0.82', '-0.57', '0.67', '0.33']);
  });

  test('formalisation: the total of the two curves is the total variance', () => {
    const c = cloud('ff25');
    expect(fixed(totalOf(c.fit.values) * 1e4, 1)).toBe('111.2');
  });

  test('worked example: the two-portfolio cloud from three sums, in percent', () => {
    const [a, b] = PRESETS.ff25.pair;
    const z1 = ff.X.map((row) => row[a] * 100);
    const z2 = ff.X.map((row) => row[b] * 100);
    const T = z1.length;
    const sum = (v: number[]) => v.reduce((s, x) => s + x, 0);
    const [m1, m2] = [sum(z1) / T, sum(z2) / T];
    expect([T, fixed(sum(z1), 3), fixed(sum(z2), 3), fixed(m1, 4), fixed(m2, 4)]).toEqual([1202, '1156.831', '1946.493', '0.9624', '1.6194']);
    expect([fixed(1156.831 / 1202, 4), fixed(1946.493 / 1202, 4)]).toEqual(['0.9624', '1.6194']);
    expect([fixed(z1[0], 4), fixed(z2[0], 4), fixed(3.4622 - 0.9624, 4), fixed(1.9583 - 1.6194, 4)]).toEqual(['3.4622', '1.9583', '2.4998', '0.3389']);
    expect([fixed(z1[0] - m1, 4), fixed(z2[0] - m2, 4)]).toEqual(['2.4998', '0.3389']);
    expect([fixed(2.4998 ** 2, 4), fixed(0.3389 ** 2, 4), fixed(2.4998 * 0.3389, 4)]).toEqual(['6.2490', '0.1149', '0.8472']);
    const s11 = sum(z1.map((v) => (v - m1) ** 2));
    const s22 = sum(z2.map((v) => (v - m2) ** 2));
    const s12 = sum(z1.map((v, t) => (v - m1) * (z2[t] - m2)));
    expect([fixed(s11, 3), fixed(s22, 3), fixed(s12, 3)]).toEqual(['34008.750', '99569.630', '38886.435']);
    expect([fixed(s11 / (T - 1), 3), fixed(s22 / (T - 1), 3), fixed(s12 / (T - 1), 3)]).toEqual(['28.317', '82.906', '32.378']);
    expect([fixed(34008.75 / 1201, 3), fixed(99569.63 / 1201, 3), fixed(38886.435 / 1201, 3)]).toEqual(['28.317', '82.906', '32.378']);
    // Correlation, printed and from the data.
    expect([fixed(28.317 * 82.906, 3), fixed(Math.sqrt(2347.649), 4), fixed(32.378 / 48.4525, 3)]).toEqual(['2347.649', '48.4525', '0.668']);
    expect(fixed(s12 / Math.sqrt(s11 * s22), 3)).toBe('0.668');
    // The wave (6.5), printed arithmetic.
    expect([fixed(28.317 + 82.906, 3), fixed(111.223 / 2, 4), fixed(28.317 - 82.906, 3), fixed(-54.589 / 2, 4)]).toEqual(['111.223', '55.6115', '-54.589', '-27.2945']);
    expect([fixed(27.2945 ** 2, 4), fixed(32.378 ** 2, 4), fixed(744.9897 + 1048.3349, 4), fixed(Math.sqrt(1793.3246), 4)]).toEqual(['744.9897', '1048.3349', '1793.3246', '42.3477']);
    expect([fixed(55.6115 + 42.3477, 4), fixed(55.6115 - 42.3477, 4), fixed(97.9592 + 13.2638, 3), fixed(97.9592 / 111.223, 4)]).toEqual(['97.9592', '13.2638', '111.223', '0.8807']);
    // Against the library on the unrounded data.
    const closed = twoSeriesPCA([[s11 / (T - 1), s12 / (T - 1)], [s12 / (T - 1), s22 / (T - 1)]]);
    expect([fixed(closed.middle, 3), fixed(closed.half, 3), fixed(closed.amplitude, 3)]).toEqual(['55.611', '-27.294', '42.348']);
    // The printed 97.9592 and 13.2638 come from the entries rounded to three decimals; unrounded, 97.9591 and 13.2635.
    expect(Math.abs(closed.values[0] - 97.9592)).toBeLessThan(5e-4);
    expect(Math.abs(closed.values[1] - 13.2638)).toBeLessThan(5e-4);
    expect(percent(closed.values[0] / (closed.values[0] + closed.values[1]))).toBe('88.1');
    // The angle.
    expect([fixed(-27.2945 / 42.3477, 4), fixed(32.378 / 42.3477, 4), fixed(32.378 / 27.2945, 5)]).toEqual(['-0.6445', '0.7646', '1.18625']);
    expect([fixed(Math.atan(1.18625) / deg(1), 3), fixed(180 - 49.869, 3), fixed(130.131 / 2, 4)]).toEqual(['49.869', '130.131', '65.0655']);
    expect(Math.abs(closed.angle / deg(1) - 65.0655)).toBeLessThan(2e-3);
    expect([fixed(Math.cos(deg(65.0655)), 4), fixed(Math.sin(deg(65.0655)), 4)]).toEqual(['0.4216', '0.9068']);
    expect([fixed(cloud('ff25').fit.loadings[0][0], 4), fixed(cloud('ff25').fit.loadings[0][1], 4)]).toEqual(['0.4216', '0.9068']);
    // The check of (6.2), row by row.
    expect([fixed(28.317 * 0.4216 + 32.378 * 0.9068, 4), fixed(32.378 * 0.4216 + 82.906 * 0.9068, 4)]).toEqual(['41.2988', '88.8297']);
    expect([fixed(97.9592 * 0.4216, 4), fixed(97.9592 * 0.9068, 4)]).toEqual(['41.2996', '88.8294']);
    expect([fixed(Math.sqrt(3) / 2, 4), fixed((Math.sqrt(3) / 2) ** 2, 2), fixed(0.5 ** 2, 2)]).toEqual(['0.8660', '0.75', '0.25']);
    // Rotation (6.9) at 30° and 45°, and what one component loses.
    expect([fixed(Math.cos(deg(30)) ** 2, 2), fixed(Math.sin(deg(30)) ** 2, 2)]).toEqual(['0.75', '0.25']);
    expect([fixed(0.75 * 97.9592, 4), fixed(0.25 * 13.2638, 5), fixed(73.4694 + 3.31595, 5), fixed(76.78535 / 111.223, 4)]).toEqual(['73.4694', '3.31595', '76.78535', '0.6904']);
    expect([fixed(13.2638 / 111.223, 4), percent(13.2638 / 111.223)]).toEqual(['0.1193', '11.9']);
    expect(percent(leftShare(ff.X.map((row) => [row[a], row[b]]), cloud('ff25').fit, 1))).toBe('11.9');
    // The callout: 28.3, 82.9, 32.4; 98.0 and 13.3; 65°; 88.1%.
    expect([fixed(28.317, 1), fixed(82.906, 1), fixed(32.378, 1), fixed(97.9592, 1), fixed(13.2638, 1)]).toEqual(['28.3', '82.9', '32.4', '98.0', '13.3']);
  });
});
