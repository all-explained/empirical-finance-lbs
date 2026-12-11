/**
 * Every number in the prose of chapter 44, recomputed from gsw-svensson-parameters through acm.ts, affine.ts and the
 * widgets' hook acmSample.ts. If the data or the library changes, this test fails before the chapter drifts.
 */
import { describe, expect, test } from 'vitest';
import svensson from '../src/data/series/gsw-svensson-parameters.json';
import { acmViews } from '../src/components/plots/acmSample';
import type { Series } from '../src/lib/data/series';
import { acmStepRegressions } from '../src/lib/finance/acm';
import { expectedExcessReturn } from '../src/lib/finance/affine';
import { pca } from '../src/lib/stats/pca';

const views = acmViews(svensson as unknown as Series<'gsw-svensson-parameters'>);
const { paper, all } = views;
const fixed = (v: number, digits: number) => v.toFixed(digits);
const pct = (v: number, digits = 2) => (100 * v).toFixed(digits);
const mean = (values: number[]) => values.reduce((sum, v) => sum + v, 0) / values.length;
const sd = (values: number[]) => Math.sqrt(values.reduce((sum, v) => sum + (v - mean(values)) ** 2, 0) / (values.length - 1));
/** Column j of the fit (maturity j + 1 years) in the month starting with `month`. */
const at = (view: typeof paper, month: string, j = 9) => {
  const t = view.fit.dates.findIndex((d) => d.startsWith(month));
  const observed = view.inputs.yields[t][view.inputs.yieldMonths.indexOf(12 * (j + 1))];
  return {
    observed: pct(observed), fitted: pct(view.fit.fitted[t][j]), riskNeutral: pct(view.fit.riskNeutral[t][j]),
    premium: pct(view.fit.termPremium[t][j]), errorBp: fixed(1e4 * (observed - view.fit.fitted[t][j]), 1),
  };
};
const tp10 = (view: typeof paper) => view.fit.termPremium.map((row) => row[9]);

describe('chapter 44 prose numbers', () => {
  test('hook and history: the 10-year yield from 2020-07 to 2026-09, split', () => {
    expect(at(all, '2020-07')).toEqual({ observed: '0.55', fitted: '0.55', riskNeutral: '1.86', premium: '-1.31', errorBp: '0.0' });
    expect(at(all, '2026-09')).toEqual({ observed: '5.28', fitted: '5.28', riskNeutral: '4.12', premium: '1.16', errorBp: '0.1' });
    const [s, t] = ['2020-07', '2026-09'].map((m) => all.fit.dates.findIndex((d) => d.startsWith(m)));
    const rise = (column: number[][]) => pct(column[t][9] - column[s][9]);
    expect([pct(all.inputs.yields[t][117] - all.inputs.yields[s][117]), rise(all.fit.riskNeutral), rise(all.fit.termPremium)])
      .toEqual(['4.73', '2.26', '2.47']);
  });

  test('intuition: five components summarise the curve; the level shock and the 10-year bond', () => {
    const shares = (view: typeof paper) => {
      const { values } = pca(view.inputs.yields);
      const total = values.reduce((sum, v) => sum + v, 0);
      return [1, 3, 5].map((k) => values.slice(0, k).reduce((sum, v) => sum + v, 0) / total);
    };
    expect([paper.inputs.dates.length, paper.inputs.yieldMonths.length]).toEqual([292, 118]);
    expect(shares(paper).map((s, i) => pct(s, [1, 2, 4][i]))).toEqual(['97.0', '99.99', '99.9998']);
    const step2 = acmStepRegressions(paper.inputs, paper.estimate, { step: 2, maturity: 120, component: 0 });
    expect([fixed(step2.slope, 3), fixed(step2.full, 3)]).toEqual(['-0.197', '-0.169']);
    const slope = (maturity: number, component: number) => acmStepRegressions(paper.inputs, paper.estimate, { step: 2, maturity, component }).slope;
    expect([fixed(slope(6, 0), 3), fixed(slope(120, 1), 3)]).toEqual(['-0.005', '0.091']);
    const shockSd = Math.sqrt(paper.estimate.Sigma[0][0]);
    expect([fixed(shockSd, 2), pct(shockSd * -step2.slope, 1)]).toEqual(['0.13', '2.6']);
  });

  test('formalisation: step 1, the sample and the persistence of the components', () => {
    expect(paper.estimate.pairs.length).toBe(284);
    expect(paper.estimate.varIntercept).toEqual([0, 0, 0, 0, 0]);
    const step1 = acmStepRegressions(paper.inputs, paper.estimate, { step: 1, component: 0 });
    expect([fixed(step1.slope, 3), fixed(step1.full, 3)]).toEqual(['0.997', '0.996']);
    expect(paper.estimate.Phi.map((row, k) => fixed(row[k], 2))).toEqual(['1.00', '0.98', '0.83', '0.78', '0.55']);
  });

  test('formalisation: step 2 leaves pricing errors of 1.6 basis points a month', () => {
    expect(fixed(1e4 * Math.sqrt(paper.estimate.pricingErrorVariance), 1)).toBe('1.6');
  });

  test('formalisation: step 3 and its one-regressor view of the fifth component', () => {
    const step3 = acmStepRegressions(paper.inputs, paper.estimate, { step: 3, component: 4 });
    expect([step3.x.length, fixed(step3.slope, 2), fixed(step3.full, 2)]).toEqual([12, '1.25', '-0.33']);
  });

  test('formalisation: β̂ against B_{n−1}, with no recursion imposed', () => {
    const gaps = paper.fit.exposures.flatMap((e) => e.beta.map((b, k) => ({ n: e.n, k, b, B: e.B[k], se: e.se[k], gap: Math.abs(b - e.B[k]) })));
    const worst = gaps.reduce((a, b) => (b.gap > a.gap ? b : a));
    expect([worst.n, worst.k, fixed(worst.gap, 5), fixed(worst.b, 4), fixed(worst.B, 4)]).toEqual([120, 0, '0.00106', '-0.1692', '-0.1703']);
    expect([pct(worst.gap / Math.abs(worst.B), 1), fixed(worst.gap / worst.se, 0), fixed(worst.se, 5)]).toEqual(['0.6', '10', '0.00011']);
  });

  test('formalisation: yield pricing errors against Table 2, in basis points', () => {
    const errors = paper.fit.yieldErrors.filter((e) => [12, 24, 36, 60, 84, 120].includes(e.maturity));
    expect(errors.map((e) => [e.maturity, fixed(e.meanBp, 2), fixed(e.sdBp, 2)])).toEqual([
      [12, '-0.06', '0.46'], [24, '-0.05', '0.52'], [36, '-0.10', '0.48'], [60, '-0.25', '0.44'], [84, '-0.26', '0.45'], [120, '-0.34', '0.77'],
    ]);
    const largest = Math.max(...paper.inputs.yields.map((row, t) => Math.abs(row[117] - paper.fit.fitted[t][9])));
    expect(fixed(1e4 * largest, 1)).toBe('3.1');
  });

  test('formalisation: prices of risk against Table 3', () => {
    const { Lambda0, Lambda1 } = paper.estimate;
    expect(Lambda0.map((v) => fixed(v, 3))).toEqual(['-0.019', '-0.012', '-0.030', '-0.040', '0.013']);
    expect(Lambda1.map((row, k) => fixed(row[k], 3))).toEqual(['-0.003', '-0.005', '-0.097', '-0.053', '-0.333']);
    expect(Lambda1[0].map((v) => fixed(v, 3))).toEqual(['-0.003', '0.014', '-0.005', '-0.011', '0.027']);
    const { model } = paper.estimate;
    const unit = [0, 0, 0, 0, 1];
    const move = 12 * (expectedExcessReturn(model, unit, 120) - expectedExcessReturn(model, [0, 0, 0, 0, 0], 120));
    expect(pct(move)).toBe('-4.52');
  });

  test('formalisation: the 10-year term premium since 1985, and the two samples', () => {
    const premium = tp10(all);
    const T = premium.length;
    expect([T, all.fit.dates[0].slice(0, 7), all.fit.dates[T - 1].slice(0, 7)]).toEqual([479, '1985-11', '2026-09']);
    expect([premium.indexOf(Math.max(...premium)), pct(premium[0])]).toEqual([0, '4.66']);
    expect(['1994-12', '2008-12', '2011-12'].map((m) => at(all, m).premium)).toEqual(['2.68', '1.38', '0.32']);
    const negative = all.fit.dates.filter((_, t) => premium[t] < 0);
    expect([negative.length, negative[0].slice(0, 7), negative.at(-1)!.slice(0, 7)]).toEqual([78, '2012-05', '2023-07']);
    const lowest = premium.indexOf(Math.min(...premium));
    expect([all.fit.dates[lowest].slice(0, 7), pct(premium[lowest])]).toEqual(['2020-07', '-1.31']);
    expect([pct(mean(premium)), pct(sd(premium)), pct(sd(all.fit.riskNeutral.map((row) => row[9])))]).toEqual(['1.59', '1.36', '1.22']);
    const pairs = paper.fit.dates.map((d, t) => [tp10(paper)[t], premium[all.fit.dates.indexOf(d)]]);
    const gaps = pairs.map(([p, a]) => a - p);
    const [mp, ma] = [mean(pairs.map((q) => q[0])), mean(pairs.map((q) => q[1]))];
    const corr = pairs.reduce((s, [p, a]) => s + (p - mp) * (a - ma), 0)
      / Math.sqrt(pairs.reduce((s, [p]) => s + (p - mp) ** 2, 0) * pairs.reduce((s, [, a]) => s + (a - ma) ** 2, 0));
    expect([pairs.length, fixed(corr, 2), pct(mean(gaps)), pct(Math.max(...gaps.map(Math.abs)))]).toEqual([292, '0.98', '0.32', '1.22']);
  });

  test('playground: the opening view and the try-this months', () => {
    expect(at(paper, '2011-12')).toEqual({ observed: '1.98', fitted: '1.98', riskNeutral: '1.49', premium: '0.49', errorBp: '0.8' });
    expect([at(paper, '2008-12').fitted, at(paper, '2008-12').riskNeutral, at(paper, '2008-12').premium]).toEqual(['2.89', '1.49', '1.40']);
    expect([at(all, '2008-12').fitted, at(all, '2008-12').riskNeutral, at(all, '2008-12').premium]).toEqual(['2.89', '1.51', '1.38']);
    expect([at(all, '2026-09', 0).premium, at(all, '2026-09', 1).premium]).toEqual(['0.01', '0.12']);
  });
});
