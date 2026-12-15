import { arithmeticMean } from '../../lib/finance/returns';
import { newsDecomposition, returnRevisions, simulateDogNull } from '../../lib/finance/news';
import { linearisationConstants, presentValueSlopes } from '../../lib/finance/presentValue';
import { fitVAR1 } from '../../lib/stats/var';
import type { PresentValueData } from './presentValueSample';

/** First year of dp in the sample; returns start one year later. */
export type Period = '1926' | '1872';
export const PERIOD_OPTIONS: { value: Period; label: string }[] = [
  { value: '1926', label: '1926–2025' },
  { value: '1872', label: '1872–2025' },
];
export const DEFAULT_SEED = 1;
/** Simulated samples per draw of the dog test. ponytail: 2,000 keeps a re-roll under a second; Cochrane (2008) uses 50,000. */
export const DOG_SAMPLES = 2000;

export interface PresentValueSample {
  /** Year of each observation: dp at the end of the year, r and dd earned during it. */
  years: number[];
  dp: number[];
  r: number[];
  dd: number[];
  /** Campbell–Shiller rho at this sample's mean pd. */
  rho: number;
}

/** Chapter 10's present-value data from the end of `start` to 2025. */
export function presentValueSample(data: PresentValueData, start: Period): PresentValueSample {
  const i0 = data.years.indexOf(Number(start));
  return {
    years: data.years.slice(i0), dp: data.dp.slice(i0), r: data.r.slice(i0), dd: data.dd.slice(i0),
    rho: linearisationConstants(arithmeticMean(data.pd.slice(i0))).rho,
  };
}

/** VAR(1) in (r, dp), return first; news[t] belongs to years[t + 1]. */
export function sampleNews(s: PresentValueSample) {
  return { years: s.years.slice(1), ...newsDecomposition([s.r, s.dp], s.rho) };
}

/** Chapter 11's news widgets open on 2008, and the revision widget looks this many years ahead. */
export const NEWS_YEAR = 2008;
export const REVISION_HORIZON = 40;

/** Return forecasts of the sample's VAR(1) made at the end of year − 1 and at the end of `year`, j = 0 … horizon years
 * after `year`. returnRevisions supplies the maths; this only picks the two states. */
export function sampleRevisions(s: PresentValueSample, year: number, horizon = REVISION_HORIZON) {
  const i = s.years.indexOf(year);
  if (i < 1) throw new RangeError(`sampleRevisions: no year before ${year} in the sample`);
  const fit = fitVAR1([s.r, s.dp]);
  const state = (k: number) => [s.r[k], s.dp[k]];
  return { fit, ...returnRevisions(fit, state(i - 1), state(i), s.rho, horizon) };
}

/** The data's slopes and the residual covariance of (dp, Δd) that calibrate the null. */
export function dogInputs(s: PresentValueSample) {
  return { estimates: presentValueSlopes(s.dp, s.r, s.dd, s.rho), residualCov: fitVAR1([s.dp, s.dd]).residualCovariance };
}

export function dogDraws(s: PresentValueSample, phi: number, seed: number) {
  const { estimates, residualCov } = dogInputs(s);
  return simulateDogNull({ T: estimates.nobs, phi, rho: s.rho, residualCov, samples: DOG_SAMPLES, seed });
}
