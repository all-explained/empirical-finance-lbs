/**
 * Every number in the prose of chapter 46, recomputed from goyal-welch-annual, fred-debt-gdp-annual and
 * fred-treasury-monthly through the library and the widget's sample helper. If the data or the library changes,
 * this test fails before the chapter drifts.
 */
import { describe, expect, test } from 'vitest';
import debt from '../src/data/series/fred-debt-gdp-annual.json';
import treasury from '../src/data/series/fred-treasury-monthly.json';
import goyalWelch from '../src/data/series/goyal-welch-annual.json';
import { convenienceView, fittedDemand, type ConvenienceData } from '../src/components/plots/convenienceSample';
import { getColumn } from '../src/lib/data/series';
import { treasuryCurve } from '../src/lib/finance/bonds';
import {
  convenienceRegression, convenienceSample, convenienceYield, equilibriumSpread,
} from '../src/lib/finance/convenience';

const data = { 'goyal-welch-annual': goyalWelch, 'fred-debt-gdp-annual': debt, 'fred-treasury-monthly': treasury } as unknown as ConvenienceData;
const paper = convenienceView(data, 'paper');
const ours = convenienceView(data, 'ours');
/** Decimal yields in percentage points, and basis points. */
const pts = (v: number, digits = 2) => (v * 100).toFixed(digits);
const bp = (v: number) => (v * 1e4).toFixed(2);
const mean = (values: number[]) => values.reduce((sum, v) => sum + v, 0) / values.length;
const at = (year: number) => {
  const t = ours.sample.years.indexOf(year);
  return [pts(ours.sample.debtToGdp[t], 0), pts(ours.sample.spread[t])];
};
const slope = (fit: ReturnType<typeof convenienceRegression>) => [pts(fit.semiElasticity.estimate), fit.semiElasticity.tStat.toFixed(2), fit.r2.toFixed(2)];

describe('chapter 46 prose numbers', () => {
  test('hook: the spread in every year, 1974 and 1946', () => {
    const { years, spread, debtToGdp } = ours.sample;
    expect([years.length, years[0], years.at(-1)]).toEqual([87, 1939, 2025]);
    expect(spread.every((s) => s > 0)).toBe(true);
    expect(pts(mean(spread))).toBe('0.72');
    expect([pts(Math.min(...spread)), years[spread.indexOf(Math.min(...spread))]]).toEqual(['0.11', 1959]);
    expect([at(1974), at(1946)]).toEqual([['22', '1.29'], ['106', '0.49']]);
    const [d74, d46] = [1974, 1946].map((y) => debtToGdp[years.indexOf(y)]);
    expect(Math.round(d46 / d74)).toBe(5);
    expect(d46 / d74).toBeLessThan(5);
  });

  test('intuition and playground: the widget at 37% of GDP on the paper years', () => {
    const log = equilibriumSpread(fittedDemand(paper, 'log'), 0.37);
    expect([pts(log.spread), bp(log.perPoint)]).toEqual(['0.64', '-1.07']);
    const exp = equilibriumSpread(fittedDemand(paper, 'exponential'), 0.37);
    expect(pts(exp.convenienceYield!)).toBe('0.26');
    const flight = equilibriumSpread(fittedDemand(paper, 'log', 2), 0.37);
    expect([pts(flight.spread), pts(flight.spread - log.spread)]).toEqual(['0.92', '0.28']);
    expect(pts(-paper.log.semiElasticity.estimate * Math.log(2))).toBe('0.28');
    expect(pts(equilibriumSpread(fittedDemand(paper, 'exponential', 2), 0.37).convenienceYield!)).toBe('0.75');
  });

  test('formalisation: the semi-elasticity and Table I on the paper years', () => {
    expect(Math.log(0.38 / 0.37).toFixed(4)).toBe('0.0267');
    expect([paper.sample.years.length, paper.sample.years[0], paper.sample.years.at(-1)]).toEqual([67, 1939, 2005]);
    expect(slope(paper.log)).toEqual(['-0.40', '-3.60', '0.20']);
    expect(slope(convenienceRegression(paper.sample, ['defaultSpread']))).toEqual(['-0.24', '-1.88', '0.30']);
    expect(slope(convenienceRegression(paper.sample, ['defaultSpread', 'slope']))).toEqual(['-0.24', '-1.88', '0.30']);
    // Quiz 1: −0.40 × 0.0267 points.
    expect((-0.4 * Math.log(0.38 / 0.37)).toFixed(4)).toBe('-0.0107');
    const check = paper.sample.check!;
    expect([check.decemberCorrelation.toFixed(2), check.years.length]).toEqual(['0.79', 23]);
  });

  test('formalisation: the exponential fit and the convenience yield', () => {
    const { limit, scale, decay, r2, atBound } = paper.exponential;
    expect(atBound).toBe(false);
    expect([pts(limit.estimate), limit.tStat.toFixed(2)]).toEqual(['0.35', '4.04']);
    expect([pts(scale.estimate), scale.tStat.toFixed(2)]).toEqual(['2.16', '1.43']);
    expect([decay.estimate.toFixed(2), decay.tStat.toFixed(2), r2.toFixed(2)]).toEqual(['-5.76', '-1.98', '0.24']);
    expect(pts(convenienceYield(paper.exponential.params, 0.37))).toBe('0.26');
    // The risk-free rate: the convenience yield at the 2005 debt ratio.
    const d2005 = paper.sample.debtToGdp.at(-1)!;
    expect([pts(d2005, 0), pts(convenienceYield(paper.exponential.params, d2005))]).toEqual(['35', '0.28']);
  });

  test('formalisation: after 2005', () => {
    expect(slope(ours.log)).toEqual(['0.04', '0.34', '0.00']);
    const withDefault = convenienceRegression(ours.sample, ['defaultSpread']);
    expect([pts(withDefault.semiElasticity.estimate), withDefault.semiElasticity.tStat.toFixed(2)]).toEqual(['0.25', '2.11']);
    const late = convenienceRegression(convenienceSample(goyalWelch as never, debt as never, { range: { first: 2006 } }));
    expect([late.nobs, pts(late.semiElasticity.estimate), late.semiElasticity.tStat.toFixed(2)]).toEqual([20, '0.02', '0.05']);
    expect(ours.exponential.atBound).toBe(true);
    expect([ours.exponential.params.decay.toFixed(2), pts(ours.exponential.params.scale)]).toEqual(['-0.10', '-1.69']);
    expect([at(2007)[0], at(2020)[0]]).toEqual(['35', '98']);
    expect([at(2008)[1], at(2020)[1]]).toEqual(['2.02', '1.33']);
    expect(Math.max(...ours.sample.spread)).toBe(ours.sample.spread[ours.sample.years.indexOf(2008)]);
  });

  test('formalisation: lty against the December 10- and 20-year yields', () => {
    const check = ours.sample.check!;
    // cs_t minus (Aaa minus the December 20-year yield) is the 20-year yield minus lty.
    const gap = (keep: (year: number) => boolean) => pts(mean(check.years.flatMap((y, i) => (keep(y) ? [check.spread[i] - check.decemberSpread20[i]] : []))));
    expect([gap((y) => y <= 2017), gap((y) => y >= 2019)]).toEqual(['0.02', '0.39']);
    const curve = treasuryCurve(treasury as never);
    const lty = getColumn(goyalWelch as never, 'lty');
    const ten = curve.maturities.indexOf(10);
    (goyalWelch as unknown as { rows: [string][] }).rows.forEach(([date], t) => {
      const year = Number(date.slice(0, 4));
      if (year < 2019) return;
      const december = curve.dates.findIndex((d) => d.startsWith(`${year}-12`));
      expect(Math.abs(lty[t]! - curve.par[december][ten])).toBeLessThan(5e-5);
    });
  });
});
