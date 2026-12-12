/**
 * Every number in the prose of chapter 62, recomputed from the committed series through subjectivePremia.ts, directly
 * or through the widget's helpers in subjectivePremiaSample.ts. If the data or the library changes, this test fails
 * before the chapter drifts. Nagel & Xu's (2023) values are theirs and marked so in the prose; those the library keeps
 * in `nagelXu2023` are checked against it, and the rest (6.40, 3.56, 0.96, page and table numbers) are citations.
 */
import { describe, expect, test } from 'vitest';
import { loadSeries } from '../src/lib/data/series';
import {
  cyclicalityRatios, expd, expectedDividendGrowth, fadingMemoryBelief, nagelXu2023, predictorNames, quarterlyMemory,
  realTimeForecasts, type PredictorName,
} from '../src/lib/finance/subjectivePremia';
import {
  beliefs, NU_RANGE, realTimeAt, slopeRatio, snapshot, subjectivePremia, surveyPremia, yearWeights,
} from '../src/components/plots/subjectivePremiaSample';

const shiller = await loadSeries('shiller-monthly');
const data = subjectivePremia(shiller, await loadSeries('goyal-welch-monthly'), await loadSeries('fred-treasury-monthly'),
  await loadSeries('fred-macro-monthly'), await loadSeries('fred-cay-quarterly'), await loadSeries('livingston-sp500-semiannual'));
const fading = realTimeAt(data, quarterlyMemory);
const equal = realTimeForecasts(data.panel, data.returns, { weighting: 'equal' });

const pct = (v: number, digits = 2) => (100 * v).toFixed(digits);
const f = (v: number, digits = 2) => v.toFixed(digits);
const ols = (name: PredictorName) => data.objective[name].single.slope;
const biasAdjusted = Object.fromEntries(predictorNames.map((name) => [name, data.objective[name].biasAdjusted]));
const surveySlopes = Object.fromEntries(predictorNames.map((name) => [name, data.subjective[name].single.slope]));
const surveyAt = (date: string) => data.survey.dates.indexOf(date);
const premiaAt = (name: PredictorName, date: string) => surveyPremia(data, fading, name).find((p) => p.date === date)!;
/** Share of the belief at the end of the quarter dated `quarter` that falls on the years `from` to `to`. */
const weightOn = (quarter: string, from: number, to: number, nu = quarterlyMemory) => yearWeights(data.growth, nu,
  data.growth.dates.indexOf(quarter)).filter(([year]) => year >= from && year <= to).reduce((sum, [, w]) => sum + w, 0);

describe('chapter 62 prose numbers: the hook', () => {
  test('June 1982: dividend yield 5.82%, in-sample D/P premium 13.97%, survey 4.18%', () => {
    expect(pct(data.survey.dividendYield[surveyAt('1982-06-01')])).toBe('5.82');
    const p = premiaAt('D/P', '1982-06-01');
    expect([pct(p.inSample!), pct(p.survey)]).toEqual(['13.97', '4.18']);
  });

  test('December 2002: dividend yield 1.76%, in-sample premium 1.79%, survey 17.43%', () => {
    expect(pct(data.survey.dividendYield[surveyAt('2002-12-01')])).toBe('1.76');
    const p = premiaAt('D/P', '2002-12-01');
    expect([pct(p.inSample!), pct(p.survey)]).toEqual(['1.79', '17.43']);
  });

  test('D/P slopes: realised 4.47 (t 2.19) on 1926–2020, survey −0.39 (t −0.45) on 138 surveys', () => {
    const realised = data.objective['D/P'].single;
    expect([pct(realised.slope), f(realised.tStat)]).toEqual(['4.47', '2.19']);
    expect([data.panel.start, data.panel.end]).toEqual(['1926-12-01', '2019-12-01']);
    const survey = data.subjective['D/P'].single;
    expect([pct(survey.slope), f(survey.tStat), survey.nobs]).toEqual(['-0.39', '-0.45', 138]);
  });
});

describe('chapter 62 prose numbers: the widget copies in the Intuition', () => {
  test('D/P at ν = 0.982: survey slope −0.09 and real-time slope 0.19 times the in-sample one', () => {
    expect(quarterlyMemory).toBe(0.982);
    expect(f(slopeRatio(surveySlopes['D/P'], ols('D/P'), 'D/P'))).toBe('-0.09');
    expect(f(slopeRatio(fading.slopes.shrink['D/P'], ols('D/P'), 'D/P'))).toBe('0.19');
  });

  test('the belief of 2023 Q2 puts 50.1% on 2013 and before; half-lives 9.5 and 1.6 years', () => {
    expect(data.growth.dates.at(-1)).toBe('2023-04-01');
    expect(pct(weightOn('2023-04-01', 0, 2013), 1)).toBe('50.1');
    expect(f(beliefs(data.growth, 0.982).halfLifeYears, 1)).toBe('9.5');
    expect(f(beliefs(data.growth, 0.9).halfLifeYears, 1)).toBe('1.6');
    expect(NU_RANGE).toEqual([0.9, 0.995]);
  });
});

describe('chapter 62 prose numbers: from a forecast to a premium', () => {
  test('December 2002: price growth 17.05%, yield 1.76%, return 18.92%, one-year yield 1.49%, premium 17.43%', () => {
    const s = surveyAt('2002-12-01');
    expect(expectedDividendGrowth).toBe(1.064);
    expect([data.survey.priceGrowth, data.survey.dividendYield, data.survey.expectedReturn, data.survey.riskFree,
      data.survey.premium].map((column) => pct(column[s]))).toEqual(['17.05', '1.76', '18.92', '1.49', '17.43']);
    expect(pct(1.1705 + 0.0176 * expectedDividendGrowth - 1)).toBe('18.92');
  });

  test('138 surveys from June 1952 to December 2020: mean 4.22%, s.d. 5.87% (theirs 4.09% and 5.86%)', () => {
    const premia = data.survey.premium.filter((_, s) => data.survey.dates[s] >= '1952-06-01' && data.survey.dates[s] <= '2020-12-01');
    const mean = premia.reduce((a, b) => a + b, 0) / premia.length;
    const sd = Math.sqrt(premia.reduce((a, b) => a + (b - mean) ** 2, 0) / (premia.length - 1));
    expect([premia.length, pct(mean), pct(sd)]).toEqual([138, '4.22', '5.87']);
    expect([nagelXu2023.livingston.mean, nagelXu2023.livingston.sd]).toEqual([0.0409, 0.0586]);
  });
});

describe('chapter 62 prose numbers: the slope table and its gaps', () => {
  test('bias-adjusted realised slopes and survey slopes, ours', () => {
    expect(predictorNames.map((name) => pct(biasAdjusted[name]))).toEqual(['3.59', '2.62', '-3.63', '-5.01', '2.97', '3.31', '2.56']);
    expect(predictorNames.map((name) => pct(surveySlopes[name]))).toEqual(['-1.07', '-0.39', '-0.08', '-0.91', '2.76', '1.16', '4.21']);
  });

  test('theirs: Table 3 bias-adjusted and Table 4, Panel C, as the library keeps them', () => {
    expect(predictorNames).toEqual(['CAY', 'D/P', 'EXPD', 'NTIS', 'N-IP', 'TERM', 'DEFAULT']);
    expect(predictorNames.map((name) => pct(nagelXu2023.realised[name].biasAdjusted))).toEqual(['3.24', '6.01', '-6.44', '-4.87', '1.55', '4.40', '2.84']);
    expect(predictorNames.map((name) => pct(nagelXu2023.livingstonSlopes[name]))).toEqual(['-1.70', '1.01', '-0.37', '-1.05', '5.62', '1.06', '4.18']);
    expect(pct(nagelXu2023.realised['D/P'].slope)).toBe('6.40');
  });

  test('every realised slope has the paper\'s sign, and only EXPD and NTIS are negative', () => {
    for (const name of predictorNames) expect(Math.sign(biasAdjusted[name])).toBe(Math.sign(nagelXu2023.realised[name].biasAdjusted));
    expect(predictorNames.filter((name) => biasAdjusted[name] < 0)).toEqual(['EXPD', 'NTIS']);
  });

  test('138 surveys, 106 for N-IP from 1968; the valuation slopes and the realised t-statistics', () => {
    for (const name of predictorNames) expect(data.subjective[name].single.nobs).toBe(name === 'N-IP' ? 106 : 138);
    const t = data.panel.dates.findIndex((_, i) => data.panel.predictors['N-IP'][i] != null);
    expect(data.panel.dates[t].slice(0, 4)).toBe('1968');
    // A valuation predictor moves the objective premium 2.6 to 5.0 points, the survey premium about 1 point at most.
    const valuation: PredictorName[] = ['CAY', 'D/P', 'EXPD', 'NTIS'];
    const magnitudes = valuation.map((name) => Math.abs(biasAdjusted[name]));
    expect([pct(Math.min(...magnitudes), 1), pct(Math.max(...magnitudes), 1)]).toEqual(['2.6', '5.0']);
    expect(pct(Math.max(...valuation.map((name) => Math.abs(surveySlopes[name]))), 1)).toBe('1.1');
    const tStats = predictorNames.map((name) => Math.abs(data.objective[name].single.tStat));
    const others = tStats.filter((_, k) => predictorNames[k] !== 'DEFAULT');
    expect([f(Math.min(...others)), f(Math.max(...others)), f(data.objective.DEFAULT.single.tStat)]).toEqual(['1.92', '2.19', '1.01']);
  });
});

describe('chapter 62 prose numbers: cyclicality, fading memory and real time', () => {
  test('Cyc₁ = 0.32 and Cyc₂ = 0.45 on our slopes; the paper\'s 0.16', () => {
    const ratios = cyclicalityRatios(surveySlopes, biasAdjusted);
    expect([f(ratios.signed), f(ratios.absolute)]).toEqual(['0.32', '0.45']);
    expect(nagelXu2023.signedCyclicality.baseline).toBe(0.16);
  });

  test('ν = 0.982: memory 55.6 quarters, 13.9 years; half-life 38.2 quarters, 9.5 years', () => {
    const belief = fadingMemoryBelief(data.growth.growth, 0.982, { periodsPerYear: 4 });
    expect([f(belief.effectiveMemory, 1), f(belief.effectiveMemoryYears, 1)]).toEqual(['55.6', '13.9']);
    expect([f(belief.halfLife, 1), f(belief.halfLifeYears, 1)]).toEqual(['38.2', '9.5']);
    expect(data.growth.dates[0].slice(0, 4)).toBe('1881');
  });

  test('EXPD at 2023 Q2 is 0.84% a quarter', () => {
    const e = expd(shiller);
    expect(e.dates.at(-1)).toBe('2023-04-01');
    expect(pct(e.expd.at(-1)!)).toBe('0.84');
  });

  test('Cyc₁*: 0.27 with equal weights and −0.02 at ν = 0.982; the paper\'s 0.46 and 0.25', () => {
    expect(f(cyclicalityRatios(equal.slopes.shrink, biasAdjusted).signed)).toBe('0.27');
    expect(f(cyclicalityRatios(fading.slopes.shrink, biasAdjusted).signed)).toBe('-0.02');
    expect([nagelXu2023.signedCyclicality.shrinkEqual, nagelXu2023.signedCyclicality.shrinkExponential]).toEqual([0.46, 0.25]);
  });

  test('D/P real-time slopes 2.79 with equal weights and 0.83 with fading memory, against 4.47 in sample', () => {
    expect([pct(equal.slopes.shrink['D/P']), pct(fading.slopes.shrink['D/P']), pct(ols('D/P'))]).toEqual(['2.79', '0.83', '4.47']);
  });
});

describe('chapter 62 prose numbers: playground', () => {
  test('EXPD: survey 0.02 and real time −0.46 times the in-sample slope', () => {
    expect(f(slopeRatio(surveySlopes.EXPD, ols('EXPD'), 'EXPD'))).toBe('0.02');
    expect(f(slopeRatio(fading.slopes.shrink.EXPD, ols('EXPD'), 'EXPD'))).toBe('-0.46');
  });

  test('D/P real-time ratio: −0.25 at ν = 0.900, 0.10 at 0.950, 0.42 at 0.995', () => {
    const ratio = (nu: number) => f(slopeRatio(realTimeAt(data, nu).slopes.shrink['D/P'], ols('D/P'), 'D/P'));
    expect([ratio(0.9), ratio(0.95), ratio(0.995)]).toEqual(['-0.25', '0.10', '0.42']);
  });

  test('DEFAULT: survey ratio 1.50; the 1930s carry 23.4% of the belief at the end of 1950 and 11.3% at the end of 1960', () => {
    expect(f(slopeRatio(surveySlopes.DEFAULT, ols('DEFAULT'), 'DEFAULT'))).toBe('1.50');
    expect(pct(weightOn('1950-10-01', 1930, 1939), 1)).toBe('23.4');
    expect(pct(weightOn('1960-10-01', 1930, 1939), 1)).toBe('11.3');
  });

  test('the widget snapshot at the survey of December 2002 matches the hook', () => {
    const premia = surveyPremia(data, fading, 'D/P');
    const now = snapshot(data, fading, premia, 'D/P', '2002-11-01');
    expect([pct(now.survey!.survey), pct(now.inSample!)]).toEqual(['17.43', '1.79']);
    expect(data.growth.dates[now.quarter]).toBe('2002-07-01');
  });

  test('the in-sample fit of the widget has the library\'s slope for every predictor', () => {
    for (const name of predictorNames) expect(data.inSample[name].slope).toBeCloseTo(ols(name), 12);
  });
});

describe('chapter 62 quiz numbers', () => {
  test('half-life 9.5 years (38.2 quarters) and memory 13.9 years (55.6 quarters) at ν = 0.982', () => {
    const belief = fadingMemoryBelief([0.01], 0.982, { periodsPerYear: 4 });
    expect([f(belief.halfLifeYears, 1), f(belief.halfLife, 1), f(belief.effectiveMemoryYears, 1), f(belief.effectiveMemory, 1)])
      .toEqual(['9.5', '38.2', '13.9', '55.6']);
  });

  test('price growth 5%, yield 3%, growth 1.064, R^f 2%: expected return 8.19%, premium 6.19%', () => {
    const expected = 1.05 + 0.03 * expectedDividendGrowth - 1;
    expect([pct(expected), pct(expected - 0.02)]).toEqual(['8.19', '6.19']);
  });

  test('zero survey slopes give Cyc₁ = 0', () => {
    const zeros = Object.fromEntries(predictorNames.map((name) => [name, 0]));
    expect(cyclicalityRatios(zeros, biasAdjusted).signed).toBe(0);
  });
});
