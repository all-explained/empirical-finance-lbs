/**
 * Every number in the prose of chapter 50, recomputed through the widgets' helpers in bayesSample.ts (which call
 * bayes.ts) on seed 1 and on the committed ff3-monthly. If the data or the library changes, this test fails before
 * the chapter drifts. The page numbers of Johannes, Korteweg & Polson (2014) and Adam & Nagel (2023) are citations,
 * not numbers, and are not recomputed here.
 */
import { describe, expect, test } from 'vitest';
import ff3 from '../src/data/series/ff3-monthly.json';
import type { Series } from '../src/lib/data/series';
import { arithmeticMean } from '../src/lib/finance/returns';
import { invCdf } from '../src/lib/math/normal';
import { kalmanLocalLevel, normalNormalUpdate } from '../src/lib/stats/bayes';
import { annualiseMean, annualiseVolatility, meanStandardError } from '../src/lib/stats/moments';
import {
  DEFAULT_PRIOR, DEFAULT_SEED, DEFAULT_SNR, marketWindow, monthsToMatch, priorOf, RANDOM_WALK_START_SD, simulatedReturns,
  TRUE_MEAN, TRUE_VOL, trackerView, updaterPath,
} from '../src/components/plots/bayesSample';
import { marketExcess } from '../src/components/plots/meanSampling';

/** Percent a year from a monthly decimal, as the widgets print it. */
const year = (v: number, digits = 1) => (annualiseMean(v) * 100).toFixed(digits);
const pct = (v: number, digits = 1) => (v * 100).toFixed(digits);
const market = marketWindow(marketExcess(ff3 as unknown as Series<'ff3-monthly'>), 1926);
const T = market.returns.length;
const rBar = arithmeticMean(market.returns);
const se = market.sigma / Math.sqrt(T);
const PRIOR_A = priorOf({ mean: 0.06 / 12, sd: 0.06 / 12 });
const PRIOR_B = priorOf({ mean: 0.05 / 12, sd: 0.025 / 12 });

describe('chapter 50 prose numbers', () => {
  test('hook: the equity premium and its standard error, July 1926 to August 2026', () => {
    expect([market.dates[0], market.dates.at(-1), T]).toEqual(['1926-07-01', '2026-08-01', 1202]);
    expect([pct(rBar, 2), year(rBar), year(meanStandardError(market.returns))]).toEqual(['0.70', '8.3', '1.8']);
  });

  test('intuition: the simulated learner with the sceptic prior, seed 1', () => {
    expect([annualiseMean(DEFAULT_PRIOR.mean), annualiseMean(DEFAULT_PRIOR.sd), annualiseMean(TRUE_MEAN)].map((v) => pct(v, 0)))
      .toEqual(['2', '3', '6']);
    const returns = simulatedReturns(DEFAULT_SEED);
    const path = updaterPath(priorOf(DEFAULT_PRIOR), returns, TRUE_VOL);
    const at = (t: number) => path[t - 1];
    expect(year(arithmeticMean(returns.slice(0, 120)))).toBe('6.4');
    expect([year(at(120).mean), year(at(120).lower), year(at(120).upper), pct(at(120).priorWeight)]).toEqual(['3.2', '-1.8', '8.2', '73.0']);
    expect(pct(at(324).priorWeight)).toBe('50.0');
    expect([year(at(600).mean), pct(at(600).priorWeight)]).toEqual(['4.0', '35.1']);
  });

  test('formalisation: the widget prior counts as 324 months', () => {
    expect([pct(TRUE_VOL), pct(DEFAULT_PRIOR.sd, 2)]).toEqual(['4.5', '0.25']);
    expect(monthsToMatch(priorOf(DEFAULT_PRIOR), TRUE_VOL)).toBeCloseTo(324, 9);
  });

  test('formalisation: the equity premium under no prior, prior A and prior B', () => {
    expect([pct(rBar, 2), pct(market.sigma, 2)]).toEqual(['0.70', '5.30']);
    const z = invCdf(0.975);
    expect([year(rBar - z * se), year(rBar + z * se)]).toEqual(['4.8', '11.9']);
    expect([Math.round(monthsToMatch(PRIOR_A, market.sigma)), (monthsToMatch(PRIOR_A, market.sigma) / 12).toFixed(1)]).toEqual([112, '9.4']);
    expect([Math.round(monthsToMatch(PRIOR_B, market.sigma)), (monthsToMatch(PRIOR_B, market.sigma) / 12).toFixed(1)]).toEqual([648, '54.0']);
    expect([year(PRIOR_B.mean - z * Math.sqrt(PRIOR_B.variance)), year(PRIOR_B.mean + z * Math.sqrt(PRIOR_B.variance))]).toEqual(['0.1', '9.9']);
    const row = (prior: typeof PRIOR_A) => {
      const last = updaterPath(prior, market.returns, market.sigma).at(-1)!;
      return [year(last.mean, 2), year(last.lower, 2), year(last.upper, 2), year(Math.sqrt(last.variance), 2), pct(last.priorWeight)];
    };
    expect(row(PRIOR_A)).toEqual(['8.15', '4.71', '11.59', '1.75', '8.6']);
    expect(row(PRIOR_B)).toEqual(['7.18', '4.28', '10.07', '1.48', '35.0']);
    expect([year(rBar, 2), year(rBar - updaterPath(PRIOR_B, market.returns, market.sigma).at(-1)!.mean)]).toEqual(['8.35', '1.2']);
  });

  test('formalisation: the economic limits of prior B', () => {
    const volatility = annualiseVolatility(market.sigma);
    expect([pct(volatility), (0.1 / volatility).toFixed(2)]).toEqual(['18.4', '0.54']);
    expect(pct(0.1 / (2 * 1.96), 2)).toBe('2.55');
  });

  test('formalisation: a training-sample prior on July 1926 to December 1929 gives back the full sample', () => {
    const n = market.dates.indexOf('1930-01-01');
    expect([n, T - n]).toEqual([42, 1160]);
    const train = { mean: arithmeticMean(market.returns.slice(0, n)), variance: market.sigma ** 2 / n };
    expect([year(train.mean, 2), year(Math.sqrt(train.variance), 2)]).toEqual(['13.95', '9.82']);
    const rest = market.returns.slice(n);
    const posterior = normalNormalUpdate(train, { mean: arithmeticMean(rest), count: rest.length, sigma: market.sigma });
    expect(posterior.mean).toBeCloseTo(rBar, 14);
    expect(posterior.variance).toBeCloseTo(se ** 2, 18);
    expect([year(posterior.mean, 2), year(Math.sqrt(posterior.variance), 2)]).toEqual(['8.35', '1.83']);
  });

  test('formalisation: the fixed-mean learner gain falls like 1/(σ²/τ₀² + t)', () => {
    const start = priorOf({ mean: TRUE_MEAN, sd: RANDOM_WALK_START_SD });
    expect(monthsToMatch(start, TRUE_VOL)).toBeCloseTo(81, 9);
    const returns = trackerView('random-walk', DEFAULT_SNR, DEFAULT_SEED).returns;
    const fixed = kalmanLocalLevel({
      persistence: 1, stateVariance: 0, observationVariance: TRUE_VOL ** 2, initialMean: TRUE_MEAN, initialVariance: start.variance,
    }, returns);
    expect(fixed[0].gain).toBeCloseTo(1 / 82, 12);
    expect(fixed[599].gain).toBeCloseTo(1 / 681, 12);
    expect([fixed[0].gain.toFixed(4), fixed[599].gain.toFixed(4)]).toEqual(['0.0122', '0.0015']);
  });

  test('formalisation: the random walk steady state at the default signal-to-noise ratio', () => {
    expect(DEFAULT_SNR).toBe(0.01);
    const v = trackerView('random-walk', DEFAULT_SNR, DEFAULT_SEED);
    expect([v.steps[11].gain.toFixed(4), v.gain.toFixed(4)]).toEqual(['0.0117', '0.0100']);
    expect(v.halfLife.toFixed(0)).toBe('69');
    expect(pct(v.weights.reduce((a, b) => a + b, 0), 0)).toBe('70');
    expect(year(Math.sqrt(v.gain) * TRUE_VOL, 2)).toBe('5.39');
    expect(year(Math.sqrt(v.steps[599].posteriorVariance), 2)).toBe('5.39');
  });

  test('playground: other ratios and the AR(1)', () => {
    const at = (kind: 'random-walk' | 'ar1', snr: number) => trackerView(kind, snr, DEFAULT_SEED);
    expect(at('random-walk', 0.002).halfLife.toFixed(0)).toBe('347');
    expect([at('random-walk', 0.1).gain.toFixed(4), at('random-walk', 0.1).halfLife.toFixed(0)]).toEqual(['0.0951', '7']);
    expect([at('ar1', DEFAULT_SNR).gain.toFixed(4), at('ar1', DEFAULT_SNR).halfLife.toFixed(0)]).toEqual(['0.0024', '31']);
  });
});
