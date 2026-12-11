import { useMemo } from 'react';
import type { Series } from '../../lib/data/series';
import { loadSpfRates, type SpfRates, type SpfVariable } from '../../lib/data/spf';
import {
  annualRealReturns, cgCoefficients, cgRegression, diagnosticForecasters, diagnosticPresets, type AnnualReturns,
  type DiagnosticParams,
} from '../../lib/finance/expectations';
import { cdf } from '../../lib/math/normal';
import { ols } from '../../lib/stats/ols';
import { useLoaded, useSeriesData } from './seriesSample';

/** Malmendier & Nagel's (2011) estimate of the weighting shape, from risk aversion (pdf p. 20). */
export const MN_LAMBDA = 1.466;

/** Bordalo et al.'s (2020) horizon, three quarters after the survey quarter (pdf p. 9). */
export const HORIZON = 3;

/** Ages of the cohorts the widget shows, in years. */
export const AGES: [number, number] = [20, 80];

export type Level = 'consensus' | 'individual';

/** One error-on-revision regression, from the SPF or from seeded forecasters, in the shape the widget draws. */
export interface CgFit {
  revisions: number[];
  errors: number[];
  intercept: number;
  slope: number;
  standardError: number;
  /** Two-sided, from the normal distribution, as `cgRegression` reports. */
  pValue: number;
  nobs: number;
}

export interface ExpectationsSurvey {
  /** Annual real S&P returns from shiller-monthly, 1881 to 2022. */
  returns: AnnualReturns;
  /** Calendar years the cohort view can show: every cohort aged AGES[0] to AGES[1] has its returns since birth. */
  years: [number, number];
  /** CG regressions on Bordalo et al.'s window of survey quarters, to 2014:Q4, at HORIZON. */
  spf: Record<SpfVariable, Record<Level, CgFit>>;
}

/** Run the library once on the three committed files. */
export function expectationsSurvey(
  shiller: Series<'shiller-monthly'>, treasury: Series<'fred-treasury-monthly'>, spf: SpfRates,
): ExpectationsSurvey {
  const returns = annualRealReturns(shiller);
  const fit = (variable: SpfVariable, level: Level): CgFit => {
    const r = cgRegression({ spf, treasury }, variable, HORIZON, level, 'bordalo');
    return {
      revisions: r.revisions, errors: r.errors, intercept: r.coefficients[0], slope: r.coefficients[1],
      standardError: r.standardErrors[1], pValue: r.pValues[1], nobs: r.nobs,
    };
  };
  const both = (variable: SpfVariable) => ({ consensus: fit(variable, 'consensus'), individual: fit(variable, 'individual') });
  // A cohort born in year b needs the returns of b + 1 to year − 1.
  const first = returns.years[0] - 1 + AGES[1];
  return { returns, years: [first, returns.years.at(-1)! + 1], spf: { TBILL: both('TBILL'), TBOND: both('TBOND') } };
}

const IDS = ['shiller-monthly', 'fred-treasury-monthly'] as const;

/** The one result per page: both widgets' islands import this module, so they share it. */
let shared: { inputs: readonly unknown[]; survey: ExpectationsSurvey } | null = null;

/** shiller-monthly, fred-treasury-monthly and spf-rates-quarterly, run through the library once; null while loading. */
export function useExpectationsSurvey(): { data: ExpectationsSurvey | null; failed: boolean } {
  const series = useSeriesData(IDS);
  const spf = useLoaded(loadSpfRates);
  const data = useMemo(() => {
    if (!series.data || !spf.data) return null;
    const inputs = [series.data['shiller-monthly'], series.data['fred-treasury-monthly'], spf.data];
    if (!shared || shared.inputs.some((input, j) => input !== inputs[j])) {
      shared = { inputs, survey: expectationsSurvey(series.data['shiller-monthly'], series.data['fred-treasury-monthly'], spf.data) };
    }
    return shared.survey;
  }, [series.data, spf.data]);
  return { data, failed: series.failed || spf.failed };
}

/**
 * The seeded panel: as many quarters as the 3-month rate's SPF sample (133) and about its forecasters per quarter
 * (3,407 / 133 ≈ 26). Its state moves like the 10-year rate, φ and σ_u of `diagnosticPresets.TBOND`. It opens on
 * seed 2, whose slopes at the 10-year preset sit near the model's; the chapter shows seed 1 as well.
 */
export const SIM = { quarters: 133, forecasters: 25, seed: 2 };

/**
 * Newey–West lags of the simulated consensus regression: `cgRegression`'s rule, max(h, ⌊4(T/100)^{2/9}⌋), gives 4
 * for the SPF's 133 quarters, and the chapter's test checks that. Limit: fixed, so it does not follow SIM.quarters.
 */
export const SIM_LAGS = 4;

/** The 10-year rate's preset with the reader's θ_DE and signal noise σ_ε/σ_u. */
export function simParams(theta: number, noiseRatio: number): DiagnosticParams {
  const { persistence, shockSd } = diagnosticPresets.TBOND;
  return { persistence, shockSd, noiseSd: noiseRatio * shockSd, theta };
}

/**
 * The CG regression on one seeded panel, with the errors `cgRegression` uses on the SPF: Newey–West for the
 * consensus, clustered by forecaster and quarter for the pooled individuals. `theory` is the population slope of
 * the same panel, Proposition 2 with SIM.forecasters forecasters.
 */
export function simulatedCg(seed: number, theta: number, noiseRatio: number, level: Level): CgFit & { theory: number } {
  const params = simParams(theta, noiseRatio);
  const sim = diagnosticForecasters(seed, params, SIM.quarters, SIM.forecasters, HORIZON);
  const theory = cgCoefficients(params, HORIZON, SIM.forecasters)[level];
  const paths = level === 'consensus' ? [sim.consensus] : sim.forecasters;
  const revisions = paths.flatMap((path) => path.revisions);
  const errors = paths.flatMap((path) => path.errors);
  const quarters = paths.flatMap((path) => path.revisions.map((_, t) => t));
  const ids = paths.flatMap((path, i) => path.revisions.map(() => i));
  const fit = level === 'consensus'
    ? ols(errors, [revisions], { errors: 'newey-west', lags: SIM_LAGS })
    : ols(errors, [revisions], { errors: 'cluster', clusters: [ids, quarters] });
  return {
    revisions, errors, intercept: fit.coefficients[0], slope: fit.coefficients[1], standardError: fit.standardErrors[1],
    pValue: 2 * (1 - cdf(Math.abs(fit.tStats[1]))), nobs: fit.nobs, theory,
  };
}
