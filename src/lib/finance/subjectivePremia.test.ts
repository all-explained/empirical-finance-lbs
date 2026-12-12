import { describe, expect, it } from 'vitest';
import { getColumn, loadSeries } from '../data/series';
import { normalRng } from '../math/rng';
import { ols } from '../stats/ols';
import { arithmeticMean, sampleVariance } from './returns';
import {
  cyclicalityRatios, expd, expectedDividendGrowth, fadingMemoryBelief, livingstonExpectedReturn, nagelXu2023,
  objectivePremia, oneYearExcessReturns, oneYearYield, predictorNames, predictorPanel, quarterlyMemory,
  realDividendGrowth, realTimeForecasts, subjectiveSlopes, type OneYearExcessReturns, type PredictorName,
  type PredictorPanel,
} from './subjectivePremia';

const goyal = await loadSeries('goyal-welch-monthly');
const shiller = await loadSeries('shiller-monthly');
const treasury = await loadSeries('fred-treasury-monthly');
const macro = await loadSeries('fred-macro-monthly');
const cay = await loadSeries('fred-cay-quarterly');
const livingston = await loadSeries('livingston-sp500-semiannual');

const yields = oneYearYield(treasury, goyal);
const returns = oneYearExcessReturns(goyal, yields);
const panel = predictorPanel({ goyal, macro, cay, shiller }, returns);
const survey = livingstonExpectedReturn(livingston, shiller, yields);
const objective = objectivePremia(panel, returns);
const subjective = subjectiveSlopes(panel, survey);
const biasAdjusted = Object.fromEntries(predictorNames.map((name) => [name, objective[name].biasAdjusted]));
const equal = realTimeForecasts(panel, returns, { weighting: 'equal' });
const exponential = realTimeForecasts(panel, returns, { weighting: 'exponential' });

const sum = (values: readonly number[]) => values.reduce((total, value) => total + value, 0);
const sd = (values: readonly number[]) => Math.sqrt(sampleVariance(values));
const rowOf = <T extends readonly unknown[]>(rows: readonly T[], date: string): T => rows.find((row) => row[0] === date)!;

describe('fadingMemoryBelief: (1 − ν) Σ ν^j g_{t−j}, truncated and renormalised', () => {
  const growth = [0.03, -0.01, 0.05, 0.02, -0.04, 0.06];

  it('with ν = 0 returns the last growth at every date', () => {
    expect(fadingMemoryBelief(growth, 0).belief).toEqual(growth);
  });

  it.each([0.5, 0.9, 0.982])('puts weights that sum to 1 to 1e-12 at ν = %s', (nu) => {
    const { weights } = fadingMemoryBelief(Array(200).fill(0.01), nu);
    expect(Math.abs(sum(weights) - 1)).toBeLessThan(1e-12);
  });

  it.each([0.3, 0.9, 0.982])('on a constant series of 0.02 returns 0.02 at ν = %s', (nu) => {
    for (const b of fadingMemoryBelief(Array(50).fill(0.02), nu).belief) expect(b).toBeCloseTo(0.02, 14);
  });

  it('matches a hand computation: ν = 0.5 on 0.1, 0.2, 0.3 gives (0.3 + 0.5 × 0.2 + 0.25 × 0.1)/1.75', () => {
    expect(fadingMemoryBelief([0.1, 0.2, 0.3], 0.5).belief[2]).toBeCloseTo(0.425 / 1.75, 15);
  });

  it.each([0.5, 0.9, 0.982])('has half-life log 0.5/log ν and effective memory 1/(1 − ν) at ν = %s', (nu) => {
    const belief = fadingMemoryBelief(growth, nu, { periodsPerYear: 4 });
    expect(belief.halfLife).toBeCloseTo(Math.log(0.5) / Math.log(nu), 12);
    expect(nu ** belief.halfLife).toBeCloseTo(0.5, 12);
    expect(belief.effectiveMemory).toBeCloseTo(1 / (1 - nu), 12);
    expect(belief.halfLifeYears).toBeCloseTo(belief.halfLife / 4, 12);
  });

  it('gives Nagel & Xu’s quarterly ν = 0.982 a half-life of 9.54 years and a memory of 13.9 years', () => {
    const belief = fadingMemoryBelief(growth, quarterlyMemory, { periodsPerYear: 4 });
    expect(belief.halfLifeYears).toBeCloseTo(9.5401, 4);
    expect(belief.effectiveMemoryYears).toBeCloseTo(13.8889, 4);
  });

  it('rejects ν outside [0, 1)', () => {
    expect(() => fadingMemoryBelief(growth, 1)).toThrow(RangeError);
    expect(() => fadingMemoryBelief(growth, -0.1)).toThrow(RangeError);
  });

  // Pinned for Chapter 62's FadingMemory widget: quarterly real S&P dividend growth, log per quarter, beliefs at the
  // ends of 1932Q4, 1974Q4 and 2009Q2.
  const quarterly = realDividendGrowth(shiller, 'quarterly');
  const pinned: [number, [number, number, number]][] = [
    [0.5, [-0.100207, -0.013091, -0.037210]],
    [0.9, [-0.024716, -0.007253, 0.001992]],
    [0.982, [-0.000343, 0.001077, 0.004885]],
  ];
  it.each(pinned)('pins the belief paths at ν = %s on 1932Q4, 1974Q4 and 2009Q2', (nu, values) => {
    const { belief } = fadingMemoryBelief(quarterly.growth, nu);
    ['1932-10-01', '1974-10-01', '2009-04-01'].forEach((date, i) => {
      expect(belief[quarterly.dates.indexOf(date)]).toBeCloseTo(values[i], 6);
    });
  });
});

describe('realDividendGrowth and expd (Shiller dividends per index unit, real)', () => {
  // Real dividend paid in a period: Σ D_m/(12 CPI_m) over its months.
  const real = (dates: string[]) => sum(dates.map((date) => {
    const [, , dividend, , cpi] = rowOf(shiller.rows, date) as readonly [string, number, number, number, number];
    return dividend / (12 * cpi);
  }));

  it('matches a hand computation of 2000Q1 over 1999Q4', () => {
    const { dates, growth } = realDividendGrowth(shiller, 'quarterly');
    const expected = Math.log(real(['2000-01-01', '2000-02-01', '2000-03-01'])
      / real(['1999-10-01', '1999-11-01', '1999-12-01']));
    expect(growth[dates.indexOf('2000-01-01')]).toBeCloseTo(expected, 14);
  });

  it('matches a hand computation of 1990 over 1989 and runs from 1882 to 2022', () => {
    const { dates, growth } = realDividendGrowth(shiller, 'annual');
    const months = (year: number) => Array.from({ length: 12 }, (_, m) => `${year}-${String(m + 1).padStart(2, '0')}-01`);
    expect(growth[dates.indexOf('1990-01-01')]).toBeCloseTo(Math.log(real(months(1990)) / real(months(1989))), 14);
    expect([dates[0], dates.at(-1)]).toEqual(['1882-01-01', '2022-01-01']);
  });

  it('EXPD is the ν = 0.982 belief on quarterly growth: 0.0084 a quarter at 2023Q2, 3.4% a year', () => {
    const quarterly = realDividendGrowth(shiller, 'quarterly');
    const series = expd(shiller);
    expect(series.dates).toEqual(quarterly.dates);
    expect(series.expd.at(-1)).toBeCloseTo(fadingMemoryBelief(quarterly.growth, 0.982).belief.at(-1)!, 15);
    expect(series.expd.at(-1)).toBeCloseTo(0.008362, 6);
  });
});

describe('oneYearYield and oneYearExcessReturns', () => {
  it('uses GS1 from 1977-02 (5.47%) and the three-month bill tbl before it', () => {
    expect(yields.get('1977-02-01')).toBeCloseTo(0.0547, 15);
    expect(yields.get('1977-01-01')).toBe(rowOf(goyal.rows, '1977-01-01')[5]);
    expect(yields.get('1952-05-01')).toBe(0.0167);
  });

  it('compounds the next twelve CRSP_SPvw returns over the yield: hand computation at 1926-12', () => {
    const market = getColumn(goyal, 'CRSP_SPvw');
    const t = goyal.rows.findIndex(([date]) => date === '1926-12-01');
    const gross = market.slice(t + 1, t + 13).reduce((product, r) => product! * (1 + r!), 1)!;
    const i = returns.dates.indexOf('1926-12-01');
    expect(returns.future[i]).toBeCloseTo(gross - 1 - (rowOf(goyal.rows, '1926-12-01')[5] as number), 14);
    // The past return at 1927-12 covers the same twelve months over the same yield.
    expect(returns.past[returns.dates.indexOf('1927-12-01')]).toBeCloseTo(returns.future[i]!, 14);
  });

  it('has a realised mean of 8.4% and s.d. of 21.3% over 1926-12 to 2019-12, near Table 1’s 8.15% and 21.15%', () => {
    const sample = returns.future.filter((r, t): r is number =>
      r != null && returns.dates[t] >= '1926-12-01' && returns.dates[t] <= '2019-12-01');
    expect(sample).toHaveLength(1117);
    expect(arithmeticMean(sample)).toBeCloseTo(0.083723, 6);
    expect(sd(sample)).toBeCloseTo(0.212776, 6);
  });
});

describe('livingstonExpectedReturn (footnote 3 and eq. 1, pdf p. 11)', () => {
  const at = (date: string) => survey.premium[survey.dates.indexOf(date)];

  it('matches a hand computation in 1952-06: (197/202.376)² + 1.44/23.73 × 1.064 − 1 − 1.67%', () => {
    expect(at('1952-06-01')).toBeCloseTo((197 / 202.37647022920495) ** 2 + 1.44 / 23.73 * 1.064 - 1 - 0.0167, 10);
  });

  it('matches a hand computation in 1991-12, the last survey without a nowcast, with GS1 of 4.89%', () => {
    expect(at('1991-12-01')).toBeCloseTo((403.55 / 386.65) ** 2 + 12.2267 / 385.92 * 1.064 - 1 - 0.0489, 10);
  });

  it('matches a hand computation in 1992-06, with the nowcast and GS1 of 4.19%', () => {
    expect(at('1992-06-01')).toBeCloseTo(431.91 / 411.96 + 12.32 / 414.81 * expectedDividendGrowth - 1 - 0.0419, 10);
  });

  it('has a mean of 4.22% (Table 1: 4.09%) and an s.d. of 5.87% (5.86%) over the 138 surveys of 1952–2020', () => {
    const sample = survey.premium.filter((_, s) => survey.dates[s] <= '2020-12-01');
    expect(sample).toHaveLength(138);
    expect(Math.abs(arithmeticMean(sample) - nagelXu2023.livingston.mean)).toBeLessThan(0.005);
    expect(Math.abs(sd(sample) - nagelXu2023.livingston.sd)).toBeLessThan(0.005);
    expect(arithmeticMean(sample)).toBeCloseTo(0.042226, 6);
    expect(sd(sample)).toBeCloseTo(0.058725, 6);
  });
});

describe('predictorPanel (pdf pp. 14, 17 and 18)', () => {
  it.each([...predictorNames, 'past'] as const)('standardises %s to mean 0 and s.d. 1 over the realised sample', (name) => {
    const values = name === 'past' ? panel.past : panel.predictors[name];
    const quarterly = name === 'CAY' || name === 'EXPD';
    const sample = values.filter((value, t): value is number => value != null && returns.future[t] != null
      && panel.dates[t] >= '1926-12-01' && panel.dates[t] <= '2019-12-01'
      && (!quarterly || Number(panel.dates[t].slice(5, 7)) % 3 === 0));
    expect(arithmeticMean(sample)).toBeCloseTo(0, 12);
    expect(sd(sample)).toBeCloseTo(1, 12);
  });

  it('builds N-IP as −(log IP_{t−1} − log IP_{t−13}), from 1968-04', () => {
    const t = panel.dates.indexOf('2009-06-01');
    const ip = (date: string) => Math.log(rowOf(macro.rows, date)[1] as number);
    const raw = panel.predictors['N-IP'][t]! * panel.scale['N-IP'].sd + panel.scale['N-IP'].mean;
    expect(raw).toBeCloseTo(-(ip('2009-05-01') - ip('2008-05-01')), 12);
    expect(panel.dates[panel.predictors['N-IP'].findIndex((value) => value != null)]).toBe('1968-04-01');
  });

  it('builds D/P as log D12 − log Index and carries a quarter’s CAY through its next two months', () => {
    const t = panel.dates.indexOf('1990-03-01');
    const [, index, d12] = rowOf(goyal.rows, '1990-03-01') as readonly [string, number, number];
    expect(panel.predictors['D/P'][t]! * panel.scale['D/P'].sd + panel.scale['D/P'].mean)
      .toBeCloseTo(Math.log(d12 / index), 12);
    expect(panel.predictors.CAY[t + 1]).toBe(panel.predictors.CAY[t]);
    expect(panel.predictors.CAY[t + 2]).toBe(panel.predictors.CAY[t]);
    expect(panel.predictors.CAY[t + 3]).not.toBe(panel.predictors.CAY[t]);
  });
});

describe('objectivePremia (Table 3, pdf p. 19)', () => {
  it('gives a D/P slope of 4.47 per s.d. on 1117 months of 1927–2020, within 2.0 of Table 3’s 6.40', () => {
    expect(objective['D/P'].single.nobs).toBe(1117);
    expect(Math.abs(100 * objective['D/P'].single.slope - 100 * nagelXu2023.realised['D/P'].slope)).toBeLessThan(2.0);
    expect(objective['D/P'].single.slope).toBeCloseTo(0.044666, 6);
  });

  it.each(predictorNames)('gives %s the sign of Table 3: objective premia are countercyclical', (name) => {
    expect(Math.sign(objective[name].single.slope)).toBe(Math.sign(nagelXu2023.realised[name].slope));
    expect(Math.sign(objective[name].biasAdjusted)).toBe(Math.sign(nagelXu2023.realised[name].biasAdjusted));
  });

  it('pins the EXPD and N-IP slopes and the bias-adjusted D/P slope (Table 3: −6.48, 1.74, 6.01)', () => {
    expect(objective.EXPD.single.slope).toBeCloseTo(-0.0373, 6);
    expect(objective.EXPD.single.nobs).toBe(373);
    expect(objective['N-IP'].single.slope).toBeCloseTo(0.030226, 6);
    expect(objective['N-IP'].single.nobs).toBe(621);
    expect(objective['D/P'].biasAdjusted).toBeCloseTo(0.026242, 6);
  });

  it('removes a positive bias from the D/P slope, whose shocks move against returns (Stambaugh 1999)', () => {
    expect(objective['D/P'].biasAdjusted).toBeLessThan(objective['D/P'].single.slope);
  });

  it('matches OLS of the one-year return on standardised CAY over its 272 quarters', () => {
    const rows = panel.dates.flatMap((date, t) => (Number(date.slice(5, 7)) % 3 === 0 && date <= '2019-12-01'
      && panel.predictors.CAY[t] != null && returns.future[t] != null ? [t] : []));
    const fit = ols(rows.map((t) => returns.future[t]!), [rows.map((t) => panel.predictors.CAY[t]!)]);
    expect(rows).toHaveLength(272);
    expect(objective.CAY.single.slope).toBeCloseTo(fit.coefficients[1], 14);
  });
});

describe('subjectiveSlopes (Table 4, Panel C, pdf p. 21)', () => {
  it('gives a D/P slope on the Livingston premium less than half the realised-return slope', () => {
    expect(Math.abs(subjective['D/P'].single.slope)).toBeLessThan(objective['D/P'].single.slope / 2);
    expect(subjective['D/P'].single.slope).toBeCloseTo(-0.003866, 6);
    expect(subjective['D/P'].single.nobs).toBe(138);
  });

  it('gives a positive N-IP slope, 2.76 per s.d. on 106 surveys from 1968 (Table 4: 5.62)', () => {
    expect(subjective['N-IP'].single.slope).toBeGreaterThan(0);
    expect(subjective['N-IP'].single.slope).toBeCloseTo(0.027599, 6);
    expect(subjective['N-IP'].single.nobs).toBe(106);
  });

  it('pins the EXPD slope (Table 4: −0.37) and the contrarian past-return slope with D/P (Table 4: −2.78)', () => {
    expect(subjective.EXPD.single.slope).toBeCloseTo(-0.000763, 6);
    expect(subjective['D/P'].controlled.pastSlope).toBeCloseTo(-0.034025, 6);
    for (const name of predictorNames) {
      expect(Math.sign(subjective[name].controlled.pastSlope)).toBe(Math.sign(nagelXu2023.livingstonPastSlopes[name]));
    }
  });
});

describe('cyclicalityRatios (eqs. 7–8 and 15, pdf pp. 37 and 46)', () => {
  it('matches a hand computation: signed (0.01 − 0.02)/0.10 and absolute 0.03/0.10, over the shared predictors', () => {
    const ratios = cyclicalityRatios({ 'D/P': 0.01, EXPD: 0.02, TERM: 5 }, { 'D/P': 0.04, EXPD: -0.06 });
    expect(ratios.signed).toBeCloseTo(-0.1, 15);
    expect(ratios.absolute).toBeCloseTo(0.3, 15);
  });

  it('returns 1 to 1e-8 in a seeded economy where the survey equals the true premium', () => {
    const normal = normalRng(62);
    const T = 400;
    const loadings: Partial<Record<PredictorName, number>> = { 'D/P': 0.04, EXPD: -0.03, TERM: 0.02, 'N-IP': 0.01 };
    const x = Object.fromEntries(Object.keys(loadings).map((name) => [name, Array.from({ length: T }, () => normal())]));
    const premium = Array.from({ length: T }, (_, t) =>
      0.05 + sum(Object.entries(loadings).map(([name, b]) => b! * x[name][t])));
    const surveyed = [...premium];
    const slopes = (y: number[]) => Object.fromEntries(Object.keys(loadings).map((name) =>
      [name, ols(y, [x[name]]).coefficients[1]]));
    const ratios = cyclicalityRatios(slopes(surveyed), slopes(premium));
    expect(Math.abs(ratios.signed - 1)).toBeLessThan(1e-8);
    expect(Math.abs(ratios.absolute - 1)).toBeLessThan(1e-8);
    expect(cyclicalityRatios(slopes(surveyed.map((v) => -v)), slopes(premium)).signed).toBeCloseTo(-1, 8);
  });

  it('pins the Livingston baseline ratios, signed 0.32 and absolute 0.45 against the bias-adjusted slopes', () => {
    const single = Object.fromEntries(predictorNames.map((name) => [name, subjective[name].single.slope]));
    const ratios = cyclicalityRatios(single, biasAdjusted);
    expect(ratios.signed).toBeCloseTo(0.323368, 6);
    expect(ratios.absolute).toBeCloseTo(0.446012, 6);
  });

  it('gives a smaller signed ratio M₁* with exponential weights than with equal weights, as pdf p. 47 finds', () => {
    const shrinkEqual = cyclicalityRatios(equal.slopes.shrink, biasAdjusted);
    const shrinkExponential = cyclicalityRatios(exponential.slopes.shrink, biasAdjusted);
    expect(shrinkExponential.signed).toBeLessThan(shrinkEqual.signed);
    expect(shrinkEqual.signed).toBeCloseTo(0.270834, 6);
    expect(shrinkExponential.signed).toBeCloseTo(-0.021908, 6);
    expect(cyclicalityRatios(equal.slopes.combination, biasAdjusted).signed).toBeCloseTo(0.253552, 6);
    expect(cyclicalityRatios(exponential.slopes.combination, biasAdjusted).signed).toBeCloseTo(-0.114965, 6);
  });
});

describe('realTimeForecasts (eqs. 9–14 and 16, pdf pp. 43–47)', () => {
  // A seeded economy in which the one-year return is exactly 0.05 + 0.02 x^{D/P}: the regression is learned without
  // error, the out-of-sample errors match the forecast's departures from the mean, and the shrinkage share is 1.
  const normal = normalRng(214);
  const months = 360;
  const dates = Array.from({ length: months }, (_, t) => {
    const m = 1926 * 12 + 11 + t;
    return `${Math.floor(m / 12)}-${String((m % 12) + 1).padStart(2, '0')}-01`;
  });
  const predictors = Object.fromEntries(predictorNames.map((name) => [name, dates.map(() => normal())])) as
    Record<PredictorName, number[]>;
  const exact: OneYearExcessReturns = {
    dates, future: predictors['D/P'].map((x) => 0.05 + 0.02 * x), past: dates.map(() => 0), monthly: dates.map(() => 0),
  };
  const synthetic = { dates, predictors, past: exact.past, start: dates[0], end: dates.at(-1)! } as PredictorPanel;

  it.each(['equal', 'exponential'] as const)('recovers 0.05 + 0.02 x to 1e-10 with %s weights', (weighting) => {
    const forecasts = realTimeForecasts(synthetic, exact, { weighting, start: '1926-12-01', end: '2026-12-01' });
    const t = forecasts.dates.indexOf('1950-12-01');
    const x = predictors['D/P'][dates.indexOf('1950-12-01')];
    expect(forecasts.shrink['D/P'][t]).toBeCloseTo(0.05 + 0.02 * x, 10);
    expect(forecasts.slopes.shrink['D/P']).toBeCloseTo(0.02, 10);
    // The first forecast follows the 40-quarter burn-in and one year of out-of-sample errors: 44 quarters on.
    expect(forecasts.dates[forecasts.shrink['D/P'].findIndex((v) => v != null)]).toBe('1937-12-01');
  });

  it('starts the real D/P forecasts in 1937-12 and the N-IP forecasts in 1979-06', () => {
    for (const forecasts of [equal, exponential]) {
      expect(forecasts.dates[forecasts.shrink['D/P'].findIndex((v) => v != null)]).toBe('1937-12-01');
      expect(forecasts.dates[forecasts.shrink['N-IP'].findIndex((v) => v != null)]).toBe('1979-06-01');
    }
  });

  it('pins the slopes of the shrunk D/P forecasts on D/P (Table D.1: 5.56 equal, 3.70 exponential)', () => {
    expect(equal.slopes.shrink['D/P']).toBeCloseTo(0.0279, 4);
    expect(exponential.slopes.shrink['D/P']).toBeCloseTo(0.0083, 4);
  });

  it('rejects ν outside (0, 1) for exponential weights', () => {
    expect(() => realTimeForecasts(panel, returns, { weighting: 'exponential', nu: 1 })).toThrow(RangeError);
  });
});
