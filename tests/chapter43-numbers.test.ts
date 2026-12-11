/**
 * Every number in the prose of chapter 43, recomputed from the seeded models of affine.ts, through the widgets'
 * helper, and from gsw-zero-coupon through bondSample. If the data or the library changes, this test fails before
 * the chapter drifts.
 */
import { describe, expect, test } from 'vitest';
import fred from '../src/data/series/fred-treasury-monthly.json';
import gsw from '../src/data/series/gsw-zero-coupon.json';
import { modelOf, stateOf } from '../src/components/plots/affineSample';
import { bondView, type BondData } from '../src/components/plots/bondSample';
import {
  affineLoadings, affineYields, expectedExcessReturn, oneFactorDefaults, riskNeutralYields, simulateAffine, termPremium,
} from '../src/lib/finance/affine';
import { arithmeticMean, sampleVariance } from '../src/lib/finance/returns';

const { curve } = bondView({ 'gsw-zero-coupon': gsw, 'fred-treasury-monthly': fred } as unknown as BondData);
const T = curve.dates.length;
const pct = (v: number, digits = 2) => (v * 100).toFixed(digits);
const sd = (values: number[]) => Math.sqrt(sampleVariance(values));
const YEARS = [12, 120, 360];
const one = modelOf('one');
const mean = oneFactorDefaults.mean;
/** The response of the 10-year yield to the annualised short rate, −12 B_120/120 in the one-factor model. */
const response = (B: number[][]) => (-12 * B[120][0] / 120).toFixed(3);
/** The widget's path: 600 months, the 30 annual maturities. */
const path = (kind: 'one' | 'two', seed: number) =>
  simulateAffine(seed, modelOf(kind), 600, { maturities: Array.from({ length: 30 }, (_, i) => 12 * (i + 1)) });
const stats = (rows: number[][], j: number) => {
  const values = rows.map((row) => row[j]);
  return [pct(arithmeticMean(values)), pct(sd(values))];
};

describe('chapter 43 prose numbers', () => {
  test('hook: the curve of 2026-09 and the average curve against a riskless model', () => {
    const last = curve.y[T - 1];
    expect([curve.dates[T - 1].slice(0, 7), pct(last[0]), pct(last[9]), pct(last[9] - last[0], 1)]).toEqual(['2026-09', '4.56', '5.28', '0.7']);
    expect([T, curve.dates[0].slice(0, 7)]).toEqual([479, '1985-11']);
    expect([0, 9, 29].map((j) => pct(arithmeticMean(curve.y.map((row) => row[j]))))).toEqual(['3.50', '4.80', '5.26']);
    expect(riskNeutralYields(one, [mean], YEARS).map((v) => pct(v))).toEqual(['3.12', '3.06', '2.96']);
  });

  test('intuition: the opening curve and the try-this prompts', () => {
    expect(pct(mean)).toBe('3.12');
    const y = affineYields(one, stateOf('one', mean), YEARS);
    expect(y.map((v) => pct(v))).toEqual(['3.41', '4.79', '5.36']);
    expect(pct(y[1] - y[0])).toBe('1.37');
    expect(pct(termPremium(one, [mean], [120])[0])).toBe('1.72');

    expect(affineYields(one, [0.044], YEARS).map((v) => pct(v))).toEqual(['4.55', '5.24', '5.52']);
    expect([0, 9, 29].map((j) => pct(curve.y[T - 1][j]))).toEqual(['4.56', '5.28', '5.66']);
    expect(pct(termPremium(one, [0.044], [120])[0])).toBe('1.43');

    const none = modelOf('one', { priceOfRisk: 0, priceOfRiskSlope: 0 });
    expect(termPremium(none, [mean], YEARS).every((v) => Math.abs(v) < 1e-12)).toBe(true);
    const hedge = modelOf('one', { priceOfRisk: 0.2, priceOfRiskSlope: 0 });
    expect(affineYields(hedge, [mean], [12, 120]).map((v) => pct(v))).toEqual(['2.85', '0.98']);
    expect(pct(termPremium(hedge, [mean], [120])[0])).toBe('-2.08');
  });

  test('formalisation: the price of risk and the reach of the short rate', () => {
    expect([oneFactorDefaults.priceOfRisk, oneFactorDefaults.volatility, one.Lambda0[0].toFixed(5)]).toEqual([-0.38, 0.0025, '-0.00095']);
    expect(response(affineLoadings(one, 120).B)).toBe('0.353');
    expect(response(affineLoadings(one, 120).BRF)).toBe('0.584');
    expect([oneFactorDefaults.persistence, (one.Phi[0][0] - one.Lambda1[0][0]).toFixed(3)]).toEqual([0.99, '0.978']);
    expect([0.95, 0.995].map((persistence) => response(affineLoadings(modelOf('one', { persistence }), 120).B))).toEqual(['0.134', '0.428']);
  });

  test('formalisation: the Jensen term, the term premium and expected excess returns', () => {
    const riskNeutral = riskNeutralYields(one, [mean], YEARS);
    expect([pct(riskNeutral[1]), pct(mean - riskNeutral[1]), pct(mean - riskNeutral[2])]).toEqual(['3.06', '0.06', '0.16']);
    expect([mean, 0.01, 0.06].map((r) => pct(termPremium(one, [r], [120])[0]))).toEqual(['1.72', '2.21', '1.06']);
    expect([mean, 0.01, 0.06].map((r) => pct(12 * expectedExcessReturn(one, [r], 120)))).toEqual(['2.38', '3.46', '0.92']);
  });

  test('playground: the seeded paths', () => {
    const sim = path('one', 1);
    expect(sim.x.length).toBe(600);
    expect([stats(sim.yields, 9), stats(sim.riskNeutralYields, 9), stats(sim.termPremia, 9)]).toEqual([['5.29', '0.45'], ['3.90', '0.74'], ['1.39', '0.29']]);
    expect([stats(sim.termPremia, 0)[0], stats(sim.termPremia, 29)[0]]).toEqual(['0.21', '2.19']);
    expect(stats(path('two', 1).termPremia, 9)).toEqual(['1.44', '0.39']);
    expect(pct(affineYields(one, [mean], [120])[0])).toBe('4.79');

    const short = path('one', 2).x.map((x) => x[0]);
    expect([short.filter((v) => v < 0).length, pct(Math.min(...short))]).toEqual([49, '-1.71']);
  });
});
