/**
 * Chapter 50 helpers for BayesUpdater and KalmanTracker and for tests/chapter50-numbers.test.ts. Every belief comes
 * from bayes.ts and every simulation from its seeded simulateDriftingMean. Returns are monthly decimals; the widgets
 * annualise them for display. There is no loading code here: the market's excess return comes from useMarketExcess.
 */
import { arithmeticMean, sampleVariance } from '../../lib/finance/returns';
import { pdf } from '../../lib/math/normal';
import {
  exponentialWeights, kalmanLocalLevel, normalNormalPath, simulateDriftingMean, steadyStateGain, steadyStateVariance,
  type LocalLevelParams, type NormalBelief,
} from '../../lib/stats/bayes';
import { halfLife } from '../../lib/stats/var';
import { TRUE_MEAN, TRUE_VOL } from './meanSampling';

export const DEFAULT_SEED = 1;
/** Months of simulated returns: the style guide's default T. */
export const SIM_MONTHS = 600;
/** The widget's opening prior on the monthly mean: 2% a year with a standard deviation of 3% a year. */
export const DEFAULT_PRIOR = { mean: 0.02 / 12, sd: 0.03 / 12 };
/** The first and last start years of the ff3-monthly window (it starts in July 1926); the last keeps ten years of data. */
export const FIRST_START_YEAR = 1926;
export const LAST_START_YEAR = 2016;

export { TRUE_MEAN, TRUE_VOL };

/**
 * n seeded months of returns with a fixed mean: a hidden mean that never moves (φ = 1, σ_u = 0) starting at TRUE_MEAN,
 * seen with noise TRUE_VOL. Month t is the same for every n.
 */
export function simulatedReturns(seed: number, n = SIM_MONTHS): number[] {
  return simulateDriftingMean(seed, {
    persistence: 1, stateVariance: 0, observationVariance: TRUE_VOL ** 2, initialMean: TRUE_MEAN, initialVariance: 0,
  }, n).returns;
}

/** The market's excess returns from January of `startYear` to the end, with their sample standard deviation as σ. */
export function marketWindow(data: { dates: string[]; excess: number[] }, startYear: number): { dates: string[]; returns: number[]; sigma: number } {
  const first = data.dates.findIndex((date) => date >= `${startYear}-01-01`);
  if (first < 0) throw new RangeError(`marketWindow: no data from ${startYear}`);
  const returns = data.excess.slice(first);
  return { dates: data.dates.slice(first), returns, sigma: Math.sqrt(sampleVariance(returns)) };
}

/** A prior on the monthly mean from its mean and standard deviation. */
export const priorOf = ({ mean, sd }: { mean: number; sd: number }): NormalBelief => ({ mean, variance: sd * sd });

/** The posterior after each month, from normalNormalPath. */
export const updaterPath = (prior: NormalBelief, returns: readonly number[], sigma: number) => normalNormalPath(prior, returns, sigma);

/**
 * The likelihood of μ after the first t returns, scaled to integrate to one: N(r̄_t, σ²/t). It is the posterior of a
 * flat prior, the limit of normalNormalUpdate as τ₀ grows.
 */
export function likelihoodOf(returns: readonly number[], t: number, sigma: number): NormalBelief {
  return { mean: arithmeticMean(returns.slice(0, t)), variance: (sigma * sigma) / t };
}

/** Months of data whose precision t/σ² equals the prior's 1/τ₀²: after them the prior has weight one half. */
export const monthsToMatch = (prior: NormalBelief, sigma: number) => (sigma * sigma) / prior.variance;

/** Density of a normal belief at x. */
export const densityAt = (belief: NormalBelief, x: number) => {
  const sd = Math.sqrt(belief.variance);
  return pdf((x - belief.mean) / sd) / sd;
};

// ---------------------------------------------------------------------------------------------------------------
// KalmanTracker.

export type HiddenMean = 'random-walk' | 'ar1';
/** Persistence of the AR(1) hidden mean: the style guide's default φ. */
export const AR1_PERSISTENCE = 0.98;
/** The random walk's starting belief: N(TRUE_MEAN, (0.5%)²) a month, 6% ± 6% a year. */
export const RANDOM_WALK_START_SD = 0.005;
/** Default signal-to-noise ratio σ_u/σ: each month the hidden mean moves by 1% of the return noise. */
export const DEFAULT_SNR = 0.01;
/** Months of past returns the weights view shows. */
export const WEIGHT_MONTHS = 120;

/** The hidden mean's model, with σ = TRUE_VOL and σ_u = snr × σ. */
export function hiddenMeanParams(kind: HiddenMean, snr: number): LocalLevelParams {
  const base = { mean: TRUE_MEAN, stateVariance: (snr * TRUE_VOL) ** 2, observationVariance: TRUE_VOL ** 2 };
  return kind === 'ar1'
    ? { ...base, persistence: AR1_PERSISTENCE }
    : { ...base, persistence: 1, initialMean: TRUE_MEAN, initialVariance: RANDOM_WALK_START_SD ** 2 };
}

/** A seeded hidden mean, its returns, the filter run on them, and the steady state with its weights. */
export function trackerView(kind: HiddenMean, snr: number, seed: number, months = SIM_MONTHS) {
  const params = hiddenMeanParams(kind, snr);
  const { means, returns } = simulateDriftingMean(seed, params, months);
  const steps = kalmanLocalLevel(params, returns);
  const gain = steadyStateGain(params);
  return {
    params, means, returns, steps, gain,
    steadyVariance: steadyStateVariance(params),
    weights: exponentialWeights(gain, WEIGHT_MONTHS, params.persistence),
    /** Months until a past return's weight halves: the weights fall by the factor (1 − 𝒦)φ each month. */
    halfLife: halfLife((1 - gain) * params.persistence),
  };
}
