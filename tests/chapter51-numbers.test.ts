/**
 * Every number in the prose of chapter 51, recomputed from goyal-welch-monthly and a seeded simulation through
 * bayesPortfolio.ts and the widget's helpers in oosSample.ts. If the data or the library changes, this test fails
 * before the chapter drifts. The numbers of Johannes, Korteweg & Polson (2014) are theirs and marked so in the
 * prose; they are not recomputed here.
 */
import { describe, expect, test } from 'vitest';
import gwm from '../src/data/series/goyal-welch-monthly.json';
import type { Series } from '../src/lib/data/series';
import { bayesianRaces, bayesianRun, INVESTOR_GAMMA, sampleInvestors } from '../src/components/plots/oosSample';
import {
  estimationRiskWeights, horizonPredictive, iidPredictive, JKP_TRAINING, monthlyMarket, myopicWeight,
  realTimeInvestors, seededSampleLength,
} from '../src/lib/finance/bayesPortfolio';
import { arithmeticMean } from '../src/lib/finance/returns';
import { studentTQuantile } from '../src/lib/math/distributions';
import { coefficientMarginal, type NormalInverseGamma } from '../src/lib/stats/bayes';

const market = monthlyMarket(gwm as unknown as Series<'goyal-welch-monthly'>);
/** The widget's prior that adds nothing: V_0⁻¹ = 0 and ν_0 = 0. */
const noPrior: NormalInverseGamma = { mean: [0], precision: [[0]], shape: 0, scale: 0 };
const fixed = (v: number, digits = 2) => v.toFixed(digits);
const pct = (v: number, digits = 1) => (100 * v).toFixed(digits);
const last = (T: number) => market.r.slice(-T);
/** Power weights at horizons 1 and 120 for the last T months, γ = 4, as ParameterUncertainty draws them. */
const power = (T: number) => {
  const grid = estimationRiskWeights(noPrior, market.r, 4, [1, 120], [T]);
  return { bayesian: grid.bayesian[0], plugIn: grid.plugIn[0] };
};
/** Mean–variance weights at horizon k for the last T months, γ = 4. */
const meanVariance = (T: number, k: number) => {
  const h = horizonPredictive(noPrior, last(T), k);
  return { bayesian: myopicWeight(h, 4), plugIn: myopicWeight(h.plugIn, 4) };
};
const run = bayesianRun(market);
const jkp = sampleInvestors(run, 'jkp');
const full = sampleInvestors(run, 'full');

describe('chapter 51 prose numbers', () => {
  test('hook: thirty years of returns and the ten-year weights', () => {
    expect([market.dates.at(-360), market.dates.at(-1)]).toEqual(['1996-01-01', '2025-12-01']);
    const { posterior, mean } = iidPredictive(noPrior, last(360));
    const marginal = coefficientMarginal(posterior);
    const sd = Math.sqrt(marginal.scale[0][0]);
    const interval = [0.025, 0.975].map((p) => 12 * studentTQuantile(p, marginal.degrees, marginal.location[0], sd));
    expect([pct(12 * mean), pct(interval[0]), pct(interval[1])]).toEqual(['7.8', '2.3', '13.3']);
    const w = power(360);
    expect([fixed(w.plugIn[1]), fixed(w.bayesian[1])]).toEqual(['0.96', '0.75']);
  });

  test('intuition: noise against the uncertainty about the mean, and the try-this', () => {
    const { belief } = iidPredictive(noPrior, last(360));
    expect(pct(belief.scale)).toBe('4.4');
    expect(pct(belief.scale * Math.sqrt(belief.meanVariance), 2)).toBe('0.23');
    const grid = estimationRiskWeights(noPrior, market.r, 4, Array.from({ length: 120 }, (_, i) => i + 1), [360]);
    // "Stays near 0.95 at every horizon": every plug-in weight rounds to 0.95 or 0.96.
    grid.plugIn[0].forEach((w) => expect(['0.95', '0.96']).toContain(fixed(w)));
    expect([fixed(grid.bayesian[0][0]), fixed(grid.bayesian[0][119])]).toEqual(['0.95', '0.75']);
    const long = power(1200);
    expect([fixed(long.bayesian[1]), fixed(long.plugIn[1])]).toEqual(['0.57', '0.61']);
  });

  test('formalisation: the one-month ratio and the horizon', () => {
    const { predictive, belief } = iidPredictive(noPrior, last(360));
    expect([predictive.degrees, belief.meanVariance]).toEqual([360, 1 / 360]);
    const one = meanVariance(360, 1);
    expect(fixed(one.bayesian / one.plugIn, 3)).toBe('0.992');
    expect(fixed(358 / 361, 3)).toBe('0.992');
    const short = meanVariance(120, 120);
    expect([fixed(short.bayesian), fixed(short.plugIn)]).toEqual(['0.64', '1.31']);
  });

  test('formalisation: power utility against mean–variance', () => {
    const w = power(360);
    expect(fixed(w.bayesian[1] / w.plugIn[1])).toBe('0.79');
    const mv = meanVariance(360, 120);
    expect([fixed(mv.bayesian), fixed(mv.plugIn)]).toEqual(['0.62', '0.83']);
    const long = power(1200);
    expect(fixed(long.bayesian[1] / long.plugIn[1])).toBe('0.92');
  });

  test('formalisation: the seeded world (seed 2)', () => {
    const path = seededSampleLength(2, { mean: 0.005, sd: 0.045, gamma: 4 }, 60);
    expect(fixed(path.trueWeight)).toBe('0.74');
    expect([fixed(path.plugIn.at(-1)!), fixed(path.bayesian.at(-1)!)]).toEqual(['2.01', '1.92']);
    expect(pct(arithmeticMean(path.returns), 2)).toBe('1.53');
  });

  test('formalisation: the real-time run and the slope on dp', () => {
    expect(JKP_TRAINING).toEqual({ start: '1927-01-01', end: '1929-12-01' });
    expect(market.dates.filter((d) => d >= JKP_TRAINING.start && d <= JKP_TRAINING.end)).toHaveLength(36);
    expect([run.dates[0], run.predictive[0].degrees]).toEqual(['1930-01-01', 34]);
    const at = (date: string) => run.slope[run.dates.indexOf(date)];
    const s30 = at('1930-01-01');
    expect([fixed(s30.mean, 3), fixed(s30.lower, 3), fixed(s30.upper, 3)]).toEqual(['0.106', '-0.066', '0.279']);
    const s07 = at('2007-12-01');
    expect([fixed(s07.mean, 4), fixed(s07.lower, 4), fixed(s07.upper, 4)]).toEqual(['0.0061', '-0.0041', '0.0162']);
    const s25 = at('2025-12-01');
    expect([fixed(s25.mean, 4), fixed(s25.lower, 4), fixed(s25.upper, 4)]).toEqual(['0.0032', '-0.0049', '0.0114']);
    expect(run.dates).toHaveLength(96 * 12);
  });

  test('formalisation and recap: CE yields and Sharpe ratios, 1930–2007', () => {
    expect(INVESTOR_GAMMA).toBe(4);
    expect(jkp.dates).toHaveLength(936);
    const ce = [jkp.bayesian, jkp.ols, jkp.constantMean].map((p) => fixed(p.powerCeYield));
    const sharpe = [jkp.bayesian, jkp.ols, jkp.constantMean].map((p) => fixed(p.sharpe, 3));
    expect(ce).toEqual(['3.27', '1.18', '4.98']);
    expect(sharpe).toEqual(['0.040', '0.029', '0.097']);
  });

  test('formalisation: where the Bayesian investor gains', () => {
    const june = jkp.dates.indexOf('1932-06-01');
    expect([fixed(jkp.ols.weights[june]), fixed(jkp.bayesian.weights[june])]).toEqual(['-1.31', '-0.74']);
    const from1940 = jkp.dates.indexOf('1940-01-01');
    const gaps = jkp.bayesian.weights.slice(from1940).map((w, i) => Math.abs(w - jkp.ols.weights[from1940 + i]));
    expect(Math.max(...gaps)).toBeLessThan(0.01);
    const late = realTimeInvestors(run, 4, { sample: { start: '1940-01-01', end: '2007-12-01' } });
    expect([fixed(late.bayesian.powerCeYield), fixed(late.ols.powerCeYield)]).toEqual(['5.96', '5.97']);
  });

  test('playground: the race and the full sample', () => {
    const races = bayesianRaces(run, 'jkp');
    expect([pct(races.bayesian.r2, 2), pct(races.plugIn.r2, 2)]).toEqual(['-2.62', '-2.62']);
    expect(fixed(jkp.bayesian.powerCeYield - jkp.ols.powerCeYield)).toBe('2.09');
    expect([full.bayesian, full.ols, full.constantMean].map((p) => fixed(p.powerCeYield))).toEqual(['3.41', '1.71', '5.09']);
  });

  test('check yourself: with k = T the mean–variance weight is about halved', () => {
    const w = meanVariance(240, 240);
    expect(fixed(w.bayesian / w.plugIn)).toBe('0.50');
  });
});
