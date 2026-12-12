import { useMemo } from 'react';
import type { Series } from '../../lib/data/series';
import { arithmeticMean } from '../../lib/finance/returns';
import {
  cyclicalityRatios, fadingMemoryBelief, livingstonExpectedReturn, objectivePremia, oneYearExcessReturns, oneYearYield,
  predictorNames, predictorPanel, quarterlyPredictors, realDividendGrowth, realTimeForecasts, subjectiveSlopes,
  type DividendGrowth, type LivingstonExpectations, type ObjectiveSlopes, type OneYearExcessReturns, type PredictorName,
  type PredictorPanel, type PredictorSlopes, type RealTimeForecasts,
} from '../../lib/finance/subjectivePremia';
import { ols } from '../../lib/stats/ols';
import { useSeriesData } from './seriesSample';

/** Range of the memory slider, a weight a quarter: half-lives from 1.6 to 34.6 years. */
export const NU_RANGE: [number, number] = [0.9, 0.995];

/** First survey of the slopes, the library's default and Nagel & Xu's Table 1 (pdf p. 9). */
const FIRST_SURVEY = '1952-06-01';

/** The month before an ISO date YYYY-MM-01. */
function previousMonth(date: string): string {
  const year = Number(date.slice(0, 4));
  const month = Number(date.slice(5, 7));
  return month === 1 ? `${year - 1}-12-01` : `${year}-${String(month - 1).padStart(2, '0')}-01`;
}

/** The last index whose date is at or before `date` in ascending ISO dates, or −1. */
export function lastAtOrBefore(dates: readonly string[], date: string): number {
  let found = -1;
  for (let i = 0; i < dates.length && dates[i] <= date; i++) found = i;
  return found;
}

/** End month of a quarter dated by its first month. */
export const quarterEnd = (date: string): string =>
  `${date.slice(0, 4)}-${String(Number(date.slice(5, 7)) + 2).padStart(2, '0')}-01`;

/** Decimal year of the middle of a month, for the time axis. */
export const yearOf = (date: string): number => Number(date.slice(0, 4)) + (Number(date.slice(5, 7)) - 0.5) / 12;

/** In-sample predictive regression of the one-year excess return on one standardised predictor (Table 3). */
export interface InSampleFit {
  intercept: number;
  slope: number;
  /** Fitted value â + b̂ x_t at every panel month with the predictor, a decimal a year; null elsewhere. */
  fitted: (number | null)[];
}

/**
 * The single-predictor regression of `objectivePremia` (the same months: predictor and future return present,
 * quarter-end months for CAY and EXPD, the panel's sample) refitted with `ols` for its intercept, which the library
 * does not return; the chapter's test checks that the slope equals the library's.
 */
export function inSampleFit(panel: PredictorPanel, returns: OneYearExcessReturns, name: PredictorName): InSampleFit {
  const x = panel.predictors[name];
  const quarterly = quarterlyPredictors.includes(name);
  const rows = panel.dates.flatMap((date, t) => (date >= panel.start && date <= panel.end && x[t] != null
    && returns.future[t] != null && panel.past[t] != null && (!quarterly || Number(date.slice(5, 7)) % 3 === 0) ? [t] : []));
  const fit = ols(rows.map((t) => returns.future[t] as number), [rows.map((t) => x[t] as number)]);
  const [intercept, slope] = fit.coefficients;
  return { intercept, slope, fitted: x.map((value) => (value == null ? null : intercept + slope * value)) };
}

export interface SubjectivePremia {
  /** Quarterly real dividend growth of the S&P composite, log growth a quarter, dated by the quarter's first month. */
  growth: DividendGrowth;
  /** Mean quarterly growth of each calendar year with four quarters, [year, log growth a quarter]. */
  yearlyGrowth: [number, number][];
  survey: LivingstonExpectations;
  returns: OneYearExcessReturns;
  panel: PredictorPanel;
  objective: Record<PredictorName, ObjectiveSlopes>;
  subjective: Record<PredictorName, PredictorSlopes>;
  inSample: Record<PredictorName, InSampleFit>;
}

/** Run the library once on the six committed files. */
export function subjectivePremia(
  shiller: Series<'shiller-monthly'>, goyal: Series<'goyal-welch-monthly'>, treasury: Series<'fred-treasury-monthly'>,
  macro: Series<'fred-macro-monthly'>, cay: Series<'fred-cay-quarterly'>, livingston: Series<'livingston-sp500-semiannual'>,
): SubjectivePremia {
  const yields = oneYearYield(treasury, goyal);
  const returns = oneYearExcessReturns(goyal, yields);
  const panel = predictorPanel({ goyal, macro, cay, shiller }, returns);
  const survey = livingstonExpectedReturn(livingston, shiller, yields);
  const growth = realDividendGrowth(shiller, 'quarterly');
  const byYear = new Map<number, number[]>();
  growth.dates.forEach((date, i) => {
    const year = Number(date.slice(0, 4));
    byYear.set(year, [...(byYear.get(year) ?? []), growth.growth[i]]);
  });
  const yearlyGrowth = [...byYear].filter(([, quarters]) => quarters.length === 4)
    .map(([year, quarters]): [number, number] => [year, arithmeticMean(quarters)]);
  const inSample = Object.fromEntries(predictorNames.map((name) => [name, inSampleFit(panel, returns, name)])) as
    Record<PredictorName, InSampleFit>;
  return {
    growth, yearlyGrowth, survey, returns, panel, inSample,
    objective: objectivePremia(panel, returns), subjective: subjectiveSlopes(panel, survey),
  };
}

/**
 * Real-time forecasts with exponential weights ν a quarter (eqs. 9–14 of Nagel & Xu), cached by ν to three decimals,
 * the slider's step: one run of the library learns all seven predictors and takes a few hundred milliseconds.
 */
const realTimeCache = new Map<string, RealTimeForecasts>();
export function realTimeAt(data: SubjectivePremia, nu: number): RealTimeForecasts {
  const key = nu.toFixed(3);
  let forecasts = realTimeCache.get(key);
  if (!forecasts) {
    forecasts = realTimeForecasts(data.panel, data.returns, { weighting: 'exponential', nu: Number(key) });
    realTimeCache.set(key, forecasts);
  }
  return forecasts;
}

/** A slope over the objective slope of the same predictor: the signed cyclicality ratio of eq. (7) with one predictor. */
export const slopeRatio = (numerator: number, denominator: number, name: PredictorName): number =>
  cyclicalityRatios({ [name]: numerator }, { [name]: denominator }).signed;

export interface Beliefs {
  /** Belief Ẽ_t[Δd_{t+1}] at the end of every quarter, log growth a quarter. */
  belief: number[];
  halfLifeYears: number;
}

export const beliefs = (growth: DividendGrowth, nu: number): Beliefs => {
  const { belief, halfLifeYears } = fadingMemoryBelief(growth.growth, nu, { periodsPerYear: 4 });
  return { belief, halfLifeYears };
};

/** The weights of the belief at the end of quarter `index`, summed by calendar year: [year, weight], oldest first. */
export function yearWeights(growth: DividendGrowth, nu: number, index: number): [number, number][] {
  const { weights } = fadingMemoryBelief(growth.growth.slice(0, index + 1), nu);
  const byYear = new Map<number, number>();
  weights.forEach((weight, lag) => {
    const year = Number(growth.dates[index - lag].slice(0, 4));
    byYear.set(year, (byYear.get(year) ?? 0) + weight);
  });
  return [...byYear].reverse();
}

/** The three premia at one survey: the survey's, and the objective premia known in the month before it. */
export interface SurveyPremia {
  /** Survey date, YYYY-MM-01, and the month before it, whose data forecasters have seen. */
  date: string;
  info: string;
  survey: number;
  inSample: number | null;
  realTime: number | null;
}

/**
 * Every Livingston survey from 1952-06 with its premium, the in-sample fitted value of `name` in the month before the
 * survey (as `subjectiveSlopes` pairs them), and the latest real-time forecast made by then, decimals a year.
 */
export function surveyPremia(data: SubjectivePremia, realTime: RealTimeForecasts, name: PredictorName): SurveyPremia[] {
  const month = new Map(data.panel.dates.map((date, t) => [date, t]));
  return data.survey.dates.flatMap((date, s) => {
    if (date < FIRST_SURVEY) return [];
    const info = previousMonth(date);
    const t = month.get(info);
    const q = lastAtOrBefore(realTime.dates, info);
    return [{
      date, info, survey: data.survey.premium[s],
      inSample: t === undefined ? null : data.inSample[name].fitted[t],
      realTime: q < 0 ? null : realTime.shrink[name][q],
    }];
  });
}

/** What is known at the end of month `info`. */
export interface Snapshot {
  /** The latest survey made with data to `info`, or null before the first. */
  survey: SurveyPremia | null;
  /** Index of the latest complete quarter of `growth`, or −1. */
  quarter: number;
  /** In-sample fitted premium at `info`, and the latest real-time forecast by then, decimals a year. */
  inSample: number | null;
  realTime: number | null;
}

export function snapshot(
  data: SubjectivePremia, realTime: RealTimeForecasts, premia: readonly SurveyPremia[], name: PredictorName, info: string,
): Snapshot {
  const s = lastAtOrBefore(premia.map((p) => p.info), info);
  const ends = data.growth.dates.map(quarterEnd);
  const t = data.panel.dates.indexOf(info);
  const q = lastAtOrBefore(realTime.dates, info);
  return {
    survey: s < 0 ? null : premia[s],
    quarter: lastAtOrBefore(ends, info),
    inSample: t < 0 ? null : data.inSample[name].fitted[t],
    realTime: q < 0 ? null : realTime.shrink[name][q],
  };
}

const IDS = [
  'shiller-monthly', 'goyal-welch-monthly', 'fred-treasury-monthly', 'fred-macro-monthly', 'fred-cay-quarterly',
  'livingston-sp500-semiannual',
] as const;

/** The one result per page: every copy of the widget imports this module, so they share it. */
let shared: { inputs: readonly unknown[]; premia: SubjectivePremia } | null = null;

/** The six series run through the library once; null while loading. */
export function useSubjectivePremia(): { data: SubjectivePremia | null; failed: boolean } {
  const series = useSeriesData(IDS);
  const data = useMemo(() => {
    if (!series.data) return null;
    const s = series.data;
    const inputs = IDS.map((id) => s[id]);
    if (!shared || shared.inputs.some((input, j) => input !== inputs[j])) {
      shared = {
        inputs,
        premia: subjectivePremia(s['shiller-monthly'], s['goyal-welch-monthly'], s['fred-treasury-monthly'],
          s['fred-macro-monthly'], s['fred-cay-quarterly'], s['livingston-sp500-semiannual']),
      };
    }
    return shared.premia;
  }, [series.data]);
  return { data, failed: series.failed };
}
