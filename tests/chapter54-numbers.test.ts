/**
 * Every number in the prose of chapter 54, recomputed from shiller-monthly, fred-treasury-monthly and
 * spf-rates-quarterly through expectationsSurveySample.ts and src/lib/finance/expectations.ts, and from the seeded
 * forecasters the widget draws. If the data or the library changes, this test fails before the chapter drifts. The
 * figures of Malmendier & Nagel (2011), Bordalo et al. (2020) and Adam & Nagel (2023) are theirs and marked so in the
 * prose; only those that the library uses as inputs are checked here.
 */
import { describe, expect, test } from 'vitest';
import sh from '../src/data/series/shiller-monthly.json';
import tr from '../src/data/series/fred-treasury-monthly.json';
import spfJson from '../src/data/series/spf-rates-quarterly.json';
import type { Series } from '../src/lib/data/series';
import type { SpfRates } from '../src/lib/data/spf';
import {
  cgCoefficients, cgRegression, cohortExperience, diagnosticPresets, experienceWeights,
} from '../src/lib/finance/expectations';
import { steadyStateVariance } from '../src/lib/stats/bayes';
import {
  AGES, expectationsSurvey, HORIZON, MN_LAMBDA, SIM, SIM_LAGS, simParams, simulatedCg,
} from '../src/components/plots/expectationsSurveySample';

const shiller = sh as unknown as Series<'shiller-monthly'>;
const treasury = tr as unknown as Series<'fred-treasury-monthly'>;
const spf = spfJson as unknown as SpfRates;
const survey = expectationsSurvey(shiller, treasury, spf);
const pct = (v: number, digits = 2) => (100 * v).toFixed(digits);
const sum = (values: number[]) => values.reduce((a, b) => a + b, 0);
const experienced = (year: number, birth: number, lambda = MN_LAMBDA) => pct(cohortExperience(survey.returns, year, [birth], lambda)[0]);
/** Steady-state gain 𝒦 and σ_ε²/V̄ of a preset, as cgCoefficients computes them. */
function gain(params: { persistence: number; shockSd: number; noiseSd: number }) {
  const V = steadyStateVariance({ persistence: params.persistence, stateVariance: params.shockSd ** 2, observationVariance: params.noiseSd ** 2 });
  return { K: V / (V + params.noiseSd ** 2), ratio: params.noiseSd ** 2 / V };
}

describe('chapter 54 prose numbers', () => {
  test('hook and recap: experienced returns of the cohorts aged 25 and 75 in 1982 and 2000', () => {
    expect(MN_LAMBDA).toBe(1.466);
    expect([experienced(1982, 1957), experienced(1982, 1907)]).toEqual(['0.43', '5.96']);
    expect([experienced(2000, 1975), experienced(2000, 1925)]).toEqual(['15.46', '10.07']);
    expect(pct(sum(survey.returns.returns) / survey.returns.returns.length)).toBe('7.77');
    expect([survey.returns.years[0], survey.returns.years.at(-1), survey.returns.years.length]).toEqual([1881, 2022, 142]);
  });

  test('intuition and formalisation: the weights at 50, 25 and 75', () => {
    const at50 = experienceWeights(50, MN_LAMBDA);
    expect([pct(at50[0]), pct(sum(at50.slice(0, 10)), 1)]).toEqual(['4.91', '42.7']);
    // Lags 25 to 49 are the years at ages 1 to 25.
    expect(pct(sum(at50.slice(24)), 1)).toBe('19.5');
    expect(pct(experienceWeights(25, MN_LAMBDA)[0])).toBe('9.77');
    expect(pct(experienceWeights(75, MN_LAMBDA)[0])).toBe('3.28');
    expect(pct(experienceWeights(50, 0)[0])).toBe('2.04');
    expect(pct(experienceWeights(50, 3)[0])).toBe('7.84');
  });

  test('formalisation: the widest gap between the cohorts aged 25 and 75 is in 1975', () => {
    expect(survey.years).toEqual([1881 - 1 + AGES[1], 2023]);
    let widest = { year: 0, gap: 0 };
    for (let year = survey.years[0]; year <= survey.years[1]; year++) {
      const [old, young] = cohortExperience(survey.returns, year, [year - 75, year - 25], MN_LAMBDA);
      if (Math.abs(young - old) > Math.abs(widest.gap)) widest = { year, gap: young - old };
    }
    expect([widest.year, pct(widest.gap)]).toEqual([1975, '-6.22']);
  });

  test('formalisation: the SPF table on Bordalo et al.\'s window, h = 3', () => {
    expect(HORIZON).toBe(3);
    const row = (fit: { slope: number; standardError: number; pValue: number; nobs: number }) =>
      [fit.slope.toFixed(3), fit.standardError.toFixed(3), fit.pValue.toFixed(3), fit.nobs];
    expect(row(survey.spf.TBILL.consensus)).toEqual(['0.711', '0.173', '0.000', 133]);
    expect(row(survey.spf.TBILL.individual)).toEqual(['0.244', '0.094', '0.009', 3407]);
    expect(row(survey.spf.TBOND.consensus)).toEqual(['-0.010', '0.190', '0.959', 91]);
    expect(row(survey.spf.TBOND.individual)).toEqual(['-0.183', '0.098', '0.062', 2624]);
    expect(cgRegression({ spf, treasury }, 'TBILL', HORIZON, 'consensus', 'bordalo').lags).toBe(4);
  });

  test('formalisation: the SPF slopes on every survey quarter to 2025:Q4', () => {
    const full = (variable: 'TBILL' | 'TBOND', level: 'consensus' | 'individual') => {
      const fit = cgRegression({ spf, treasury }, variable, HORIZON, level, 'full');
      expect(fit.quarters.at(-1)).toBe('2025-10-01');
      return [fit.coefficients[1].toFixed(3), fit.standardErrors[1].toFixed(3)];
    };
    expect([full('TBILL', 'consensus'), full('TBILL', 'individual')]).toEqual([['0.896', '0.199'], ['0.385', '0.099']]);
    expect([full('TBOND', 'consensus'), full('TBOND', 'individual')]).toEqual([['0.175', '0.145'], ['-0.080', '0.083']]);
  });

  test('formalisation: the model at the presets', () => {
    const bond = diagnosticPresets.TBOND;
    expect([bond.theta, (bond.noiseSd / bond.shockSd).toFixed(2), bond.persistence.toFixed(3), bond.shockSd]).toEqual([0.59, '2.91', '0.967', 0.3818]);
    const { K, ratio } = gain(bond);
    expect([K.toFixed(3), ratio.toFixed(3)]).toEqual(['0.271', '2.694']);
    expect(((1 - K) / K).toFixed(3)).toBe('2.694');
    expect(cgCoefficients(bond, HORIZON).consensus.toFixed(3)).toBe('1.587');
    expect(cgCoefficients(bond, HORIZON, SIM.forecasters).consensus.toFixed(3)).toBe('1.001');
    expect(cgCoefficients(bond, HORIZON).individual.toFixed(3)).toBe('-0.329');
    expect(diagnosticPresets.TBILL.theta).toBe(0.18);
    expect(cgCoefficients(diagnosticPresets.TBILL, HORIZON).individual.toFixed(3)).toBe('-0.149');
  });

  test('intuition and playground: the seeded panel', () => {
    expect([SIM.quarters, SIM.forecasters, SIM.seed]).toEqual([133, 25, 2]);
    // SIM_LAGS is cgRegression's rule for 133 quarters, the same count as the 3-month SPF consensus above.
    expect(SIM_LAGS).toBe(cgRegression({ spf, treasury }, 'TBILL', HORIZON, 'consensus', 'bordalo').lags);
    expect(simulatedCg(SIM.seed, 0.59, 2.91, 'consensus').slope.toFixed(3)).toBe('1.164');
    expect(simulatedCg(SIM.seed, 0.59, 2.91, 'individual').slope.toFixed(3)).toBe('-0.239');
    const rational = simulatedCg(SIM.seed, 0, 2.91, 'individual');
    expect(rational.theory).toBeCloseTo(0, 15);
    expect([rational.slope.toFixed(3), rational.pValue.toFixed(3)]).toEqual(['0.265', '0.027']);
    const quiet = simulatedCg(SIM.seed, 0.59, 0.5, 'consensus');
    expect(quiet.theory.toFixed(3)).toBe('-0.230');
    expect(gain(simParams(0.59, 0.5)).ratio).toBeLessThan(0.59);
  });

  test('playground: rational panels reject a zero pooled slope too often', () => {
    const rejections = Array.from({ length: 80 }, (_, j) => simulatedCg(j + 1, 0, 2.91, 'individual'))
      .filter((fit) => fit.pValue < 0.05).length;
    expect(rejections).toBe(31);
  });

  test('playground: the 1957 cohort in 1982 with equal weights', () => {
    expect(experienced(1982, 1957, 0)).toBe('4.16');
  });

  test('formalisation and check yourself: a rational consensus has b = (1 − 𝒦)/𝒦, 3 at a gain of 0.25', () => {
    const rational = { ...diagnosticPresets.TBOND, theta: 0 };
    const { K } = gain(rational);
    expect(cgCoefficients(rational, HORIZON).consensus).toBeCloseTo((1 - K) / K, 10);
    expect((1 - 0.25) / 0.25).toBe(3);
  });
});
