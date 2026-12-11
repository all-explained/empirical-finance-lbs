/**
 * Every number in the prose of chapter 52, recomputed from fred-cay-quarterly, fred-consumption-annual and
 * goyal-welch-monthly and from the seeded learning economies, through the library and the widget's sample helper.
 * If the data or the library changes, this test fails before the chapter drifts.
 */
import { describe, expect, test } from 'vitest';
import consumption from '../src/data/series/fred-consumption-annual.json';
import cay from '../src/data/series/fred-cay-quarterly.json';
import goyalWelchAnnual from '../src/data/series/goyal-welch-annual.json';
import goyalWelchMonthly from '../src/data/series/goyal-welch-monthly.json';
import {
  anticipatedUtilityPrices, ar1Learner, fixedParameters, jlmPricing, learningSample, lookAheadPrior,
  pricedLearningPremium, regimeFilter, regimeMle, revisionRegression, type Ar1Step,
} from '../src/lib/finance/consumptionLearning';
import { linearisationConstants } from '../src/lib/finance/presentValue';
import { arithmeticMean, sampleVariance } from '../src/lib/finance/returns';
import { inverse } from '../src/lib/math/linalg';
import { beliefPath, learningInputs, SEEDED_QUARTERS } from '../src/components/plots/beliefRevisionSample';
import type { QuarterlyConsumptionData } from '../src/components/plots/consumptionSample';

const inputs = learningInputs({
  consumption, goyalWelch: goyalWelchAnnual, cay, goyalWelchMonthly,
} as unknown as QuarterlyConsumptionData);
const { sample, historical, truth } = inputs;
const jlm = learningSample(sample, 'jlm');
const { preferences, leverage } = jlmPricing;
const pct = (v: number, digits: number) => (v * 100).toFixed(digits);
const fixed = (v: number, digits: number) => v.toFixed(digits);
const BURN_IN = 40;

if (historical.kind !== 'conjugate') throw new Error('the historical prior is conjugate');
const learned = ar1Learner(historical, jlm.dc);
const last = learned.at(-1)!;

describe('chapter 52 prose numbers', () => {
  test('hook: the historical prior, postwar growth and the premium', () => {
    const { mean, shape, scale } = historical.belief;
    expect(pct(mean[0] / (1 - mean[1]), 2)).toBe('0.71');
    expect(pct(Math.sqrt(scale / (shape - 1)), 2)).toBe('0.87');
    expect(fixed(mean[1], 2)).toBe('0.56');
    expect([jlm.dates[0], jlm.dates.at(-1), jlm.dc.length]).toEqual(['1952-04-01', '2009-01-01', 228]);
    expect(pct(arithmeticMean(jlm.dc), 2)).toBe('0.53');
    // "Shocks about half as large": the posterior shock size at 2009-Q1 against the prior's.
    expect(fixed(last.sigma / Math.sqrt(scale / (shape - 1)), 2)).toBe('0.52');
    expect(pct(4 * arithmeticMean(jlm.re), 2)).toBe('4.73');
    const known = anticipatedUtilityPrices(ar1Learner(fixedParameters(jlm.dc), jlm.dc).slice(BURN_IN), preferences, leverage);
    expect(pct(known.means.exAnte, 2)).toBe('0.62');
  });

  test('intuition: the default seeded economy', () => {
    expect(SEEDED_QUARTERS).toBe(228);
    expect(pct(truth.a / (1 - truth.phi), 3)).toBe('0.518');
    expect(fixed(truth.phi, 2)).toBe('0.39');
    expect(pct(truth.sigma, 2)).toBe('0.42');
    const path = beliefPath(inputs, 'seeded', 'historical');
    const end = path.beliefs.at(-1)!;
    expect([pct(end.mean.mean, 2), pct(end.mean.lower, 2), pct(end.mean.upper, 2)]).toEqual(['0.61', '0.52', '0.69']);
    expect(truth.a / (1 - truth.phi)).toBeLessThan(end.mean.lower);
    expect(pct(path.surprise.at(-1)!, 1)).toBe('65.9');
    // "Most of it comes early": the sum after the first 40 quarters.
    expect(pct(path.surprise[40], 1)).toBe('64.8');
    expect([pct(path.prices.means.realised, 2), pct(path.prices.means.exAnte, 2)]).toEqual(['2.28', '1.12']);
    expect([pct(4 * path.prices.exAnte[0], 2), pct(4 * path.prices.exAnte.at(-1)!, 2)]).toEqual(['4.81', '0.83']);
    expect(pct(beliefPath(inputs, 'seeded', 'fixed').surprise.at(-1)!, 1)).toBe('0.0');
  });

  test('formalisation: the regime model on our growth', () => {
    const { params } = regimeMle(jlm.dc);
    expect([pct(params.mu[0], 2), pct(params.mu[1], 2)]).toEqual(['0.69', '0.11']);
    expect([fixed(params.stay[0], 3), fixed(params.stay[1], 3)]).toEqual(['0.937', '0.843']);
    expect(fixed(1 / (1 - params.stay[0]), 1)).toBe('15.9');
  });

  test('formalisation: one quarter of updating, as the prose writes it, gives the library posterior', () => {
    // The recursion of the prose: V, b and ν s² one pair at a time, from the historical prior.
    const { mean, precision, shape, scale } = historical.belief;
    let V = inverse(precision);
    let b = [...mean];
    let nu = 2 * shape;
    let nuS2 = 2 * scale;
    for (let t = 1; t < jlm.dc.length; t++) {
      const z = [1, jlm.dc[t - 1]];
      const y = jlm.dc[t];
      const error = y - (z[0] * b[0] + z[1] * b[1]);
      const spread = 1 + z.reduce((sum, zi, i) => sum + zi * (V[i][0] * z[0] + V[i][1] * z[1]), 0);
      const Vinv = inverse(V);
      const nextVinv = Vinv.map((row, i) => row.map((value, j) => value + z[i] * z[j]));
      const nextV = inverse(nextVinv);
      const rhs = [0, 1].map((i) => Vinv[i][0] * b[0] + Vinv[i][1] * b[1] + z[i] * y);
      b = [0, 1].map((i) => nextV[i][0] * rhs[0] + nextV[i][1] * rhs[1]);
      V = nextV;
      nu += 1;
      nuS2 += error * error / spread;
    }
    expect(b[0]).toBeCloseTo(last.a, 12);
    expect(b[1]).toBeCloseTo(last.phi, 10);
    expect(Math.sqrt(nuS2 / (nu - 2))).toBeCloseTo(last.sigma, 12);
  });

  test('formalisation: the posterior at 2009-Q1 and after 2020', () => {
    expect([pct(last.mean.mean, 2), pct(last.mean.lower, 2), pct(last.mean.upper, 2)]).toEqual(['0.53', '0.44', '0.61']);
    expect([fixed(last.persistence.mean, 2), fixed(last.persistence.lower, 2), fixed(last.persistence.upper, 2)]).toEqual(['0.43', '0.34', '0.53']);
    const growth2020 = sample.dates.flatMap((date, t) => (date === '2020-04-01' || date === '2020-07-01' ? [pct(sample.dc[t], 2)] : []));
    expect(growth2020).toEqual(['-10.08', '7.35']);
    const full = ar1Learner(historical, sample.dc).at(-1)!;
    expect(sample.dates.at(-1)).toBe('2025-10-01');
    expect(fixed(full.persistence.mean, 2)).toBe('-0.02');
    expect([pct(last.sigma, 3), pct(full.sigma, 3)]).toEqual(['0.456', '0.891']);
  });

  test('formalisation: the revision splits into parameter learning, the state and the covariance term', () => {
    // E_{t−1}[Δc_{t+1}] = â + φ̂ E_{t−1}[Δc_t] + Cov(a, φ_c) + Var(φ_c) Δc_{t−1}, so the revision is the sum of the prose.
    const t = 100;
    const [now, before] = [learned[t], learned[t - 1]];
    const extra = before.expectedNextButOne - (before.a + before.phi * before.expectedNext);
    const parts = (now.a - before.a) + (now.phi - before.phi) * now.dc + before.phi * (now.dc - before.expectedNext) - extra;
    expect(parts).toBeCloseTo(now.revision, 15);
  });

  test('formalisation: a revision of mean growth moves prices', () => {
    const base = { dc: last.dc, a: last.a, phi: last.phi, sigma: last.sigma };
    // +0.1 point in μ̂_c at the same x_t: a rises by 0.001(1 − φ̂_c) and Δc_t by 0.001.
    const up = { dc: last.dc + 0.001, a: last.a + 0.001 * (1 - last.phi), phi: last.phi, sigma: last.sigma };
    const [p0, p1] = [anticipatedUtilityPrices([base, base], preferences, leverage), anticipatedUtilityPrices([up, up], preferences, leverage)];
    expect(fixed(p1.pc[0] - p0.pc[0], 3)).toBe('0.080');
    expect(fixed(p1.pd[0] - p0.pd[0], 3)).toBe('0.057');
    // "1/(1 − ρ_c) is in the hundreds" at the 2009-Q1 beliefs.
    const { rho } = linearisationConstants(p0.pc[0]);
    expect(1 / (1 - rho)).toBeGreaterThan(100);
    expect(1 / (1 - rho)).toBeLessThan(1000);
    expect([preferences.gamma, preferences.psi, preferences.delta]).toEqual([10, 1.5, 0.998 ** 3]);
  });

  test('formalisation: the revision regressions next to JLM Table 1', () => {
    const benchmark = regimeFilter(regimeMle(jlm.dc).params, jlm.dc).steps;
    const fits = [
      revisionRegression(learned, jlm, { controls: false }), revisionRegression(learned, jlm),
      revisionRegression(learned, jlm, { benchmark }),
    ];
    const rows = fits.map((fit) => [fixed(fit.slope, 2), fixed(fit.standardError, 2), pct(fit.adjR2, 1)]);
    expect(rows).toEqual([['11.13', '3.52', '4.8'], ['95.01', '50.04', '9.0'], ['111.19', '51.51', '11.7']]);
    expect([fits[0].first, fits[0].last, fits[0].nobs]).toEqual(['1962-04-01', '2008-10-01', 187]);
    expect([fixed(fits[0].tStat, 2), fixed(fits[1].tStat, 2)]).toEqual(['3.16', '1.90']);
    expect([fixed(fits[2].coefficients[4], 2), fixed(fits[2].standardErrors[4], 2)]).toEqual(['32.68', '12.44']);
    const look = revisionRegression(ar1Learner(lookAheadPrior(jlm.dc), jlm.dc), jlm, { controls: false });
    expect([fixed(look.slope, 2), fixed(look.standardError, 2), pct(look.adjR2, 1)]).toEqual(['14.44', '4.22', '5.8']);
    const fullSteps = ar1Learner(historical, sample.dc);
    const full = [revisionRegression(fullSteps, sample, { controls: false }), revisionRegression(fullSteps, sample)];
    expect([fixed(full[0].slope, 2), fixed(full[0].tStat, 2)]).toEqual(['3.80', '6.92']);
    expect([fixed(full[1].slope, 2), fixed(full[1].standardError, 2)]).toEqual(['-1.76', '2.19']);
  });

  test('formalisation: realised and ex-ante premia next to JLM Table 3, and why ours fall short', () => {
    const premia = ([historical, lookAheadPrior(jlm.dc), fixedParameters(jlm.dc)]).map((prior) => {
      const { means } = anticipatedUtilityPrices(ar1Learner(prior, jlm.dc).slice(BURN_IN), preferences, leverage);
      return [pct(means.realised, 2), pct(means.exAnte, 2), pct(means.riskFree, 2)];
    });
    expect(premia).toEqual([['0.60', '1.00', '3.73'], ['0.06', '0.63', '3.76'], ['0.80', '0.62', '3.70']]);
    // After the burn-in: the mean belief against growth, and the shock size and pd_t at both ends.
    const after: Ar1Step[] = learned.slice(BURN_IN);
    expect(jlm.dates[BURN_IN]).toBe('1962-04-01');
    expect(pct(arithmeticMean(after.slice(0, -1).map((step) => step.mean.mean)), 2)).toBe('0.58');
    expect(pct(arithmeticMean(after.slice(1).map((step) => step.dc)), 2)).toBe('0.53');
    expect([pct(after[0].sigma, 2), pct(after.at(-1)!.sigma, 2)]).toEqual(['0.63', '0.46']);
    const { pd } = anticipatedUtilityPrices(after, preferences, leverage);
    expect([fixed(pd[0], 2), fixed(pd.at(-1)!, 2)]).toEqual(['4.93', '5.09']);
    const data = beliefPath(inputs, 'data', 'historical');
    expect(pct(data.surprise[data.dates!.indexOf('2009-01-01')], 1)).toBe('29.8');
  });

  test('formalisation: the priced-learning premium', () => {
    const sigma = Math.sqrt(sampleVariance(jlm.dc));
    expect(pct(sigma, 3)).toBe('0.461');
    const at = (quarters: number) => pricedLearningPremium({ ...preferences, mean: arithmeticMean(jlm.dc), sigma, posteriorVariance: sigma ** 2 / quarters });
    const forty = at(40);
    expect(fixed(forty.priceOfRisk, 1)).toBe('60.4');
    expect([pct(4 * forty.premium, 2), pct(4 * forty.iidPremium, 2), fixed(forty.premium / forty.iidPremium, 1)]).toEqual(['1.47', '0.08', '17.3']);
    const all = at(228);
    expect([pct(4 * all.premium, 2), fixed(all.premium / all.iidPremium, 1)]).toEqual(['0.22', '2.6']);
  });

  test('playground: our data and new seeds', () => {
    const data = beliefPath(inputs, 'data', 'historical');
    const at2009 = data.dates!.indexOf('2009-01-01');
    expect([data.dates![0], data.dates!.at(-1)]).toEqual(['1952-04-01', '2025-10-01']);
    expect([pct(data.beliefs[0].sigma, 3), pct(data.beliefs[at2009].sigma, 3)]).toEqual(['0.871', '0.456']);
    // 2020: persistence jumps at Q2 and turns negative at Q3; pd_t falls and recovers; the sum plunges at Q2.
    const [q1, q2, q3] = ['2020-01-01', '2020-04-01', '2020-07-01'].map((date) => data.dates!.indexOf(date));
    expect(pct(data.dc[q2], 2)).toBe('-10.08');
    expect(fixed(data.beliefs[q2].persistence.mean, 2)).toBe('0.71');
    expect([fixed(data.prices.pd[q1], 2), fixed(data.prices.pd[q2], 2)]).toEqual(['5.01', '2.92']);
    expect(pct(data.surprise[q2], 1)).toBe('-279.7');
    expect(data.beliefs[q3].persistence.mean).toBeLessThan(0);
    expect(data.prices.pd[q3]).toBeGreaterThan(data.prices.pd[q1]);
    expect(fixed(data.beliefs.at(-1)!.sigma / data.beliefs[at2009].sigma, 1)).toBe('2.0');
    expect(pct(data.surprise.at(-1)!, 1)).toBe('-7.4');
    const sums = Array.from({ length: 20 }, (_, i) => beliefPath(inputs, 'seeded', 'historical', i + 1).surprise.at(-1)!);
    expect(sums.filter((sum) => sum > 0)).toHaveLength(17);
    expect(pct(sums[1], 1)).toBe('-35.6');
  });

  test('check yourself and the warning: the fixed-parameter sum and the size of the ex-ante premium', () => {
    for (const source of ['seeded', 'data'] as const) {
      expect(Math.abs(beliefPath(inputs, source, 'fixed').surprise.at(-1)!)).toBeLessThan(0.0005);
    }
    const { means } = anticipatedUtilityPrices(learned.slice(BURN_IN), preferences, leverage);
    expect(pct(means.exAnte, 0)).toBe('1');
  });
});
