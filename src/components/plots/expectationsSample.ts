import { useMemo } from 'react';
import type { YieldCurve } from '../../lib/finance/bonds';
import {
  fitExpectationsWorld, simulateExpectationsWorld, type ExpectationsWorld, type HypothesisOptions, type MonthlyAR1,
} from '../../lib/finance/expectationsHypothesis';
import { OVERLAP_LAGS, useBondView } from './bondSample';
import type { Source } from './predictiveSample';

/** Maturities of the spread views of PredictiveRegression and HorizonCurve, in years. */
export const SPREAD_MATURITIES = Array.from({ length: 19 }, (_, i) => i + 2);

/** Hansen–Hodrick errors with the eleven lags of Chapter 40: one-year changes observed monthly share eleven months. */
export const SPREAD_OPTIONS: HypothesisOptions = { errors: 'hansen-hodrick', lags: OVERLAP_LAGS };

/**
 * The moving term premium tp_t of the "moving" world. Limit: it is illustrative, not fitted: a shock halves in about
 * 13 months (φ_tp = 0.95), and its standard deviation, σ_tp / √(1 − φ_tp²) = 0.48 points, is a quarter of the
 * fitted one-year yield's.
 */
export const MOVING_PREMIUM: MonthlyAR1 = { phi: 0.95, sigma: 0.0015 };

/** A term premium that is constant, as the hypothesis says, or that also moves over time. */
export type Premium = 'constant' | 'moving';

/** The world fitted to the data by `fitExpectationsWorld`, with the moving premium added when asked. */
export function expectationsWorld(curve: YieldCurve, premium: Premium): ExpectationsWorld {
  const world = fitExpectationsWorld(curve);
  return premium === 'moving' ? { ...world, movingPremium: MOVING_PREMIUM } : world;
}

/** A seeded path of the world as long as the data, in the shape of `gswCurve`. */
export function simulatedCurve(curve: YieldCurve, seed: number, premium: Premium): YieldCurve {
  return simulateExpectationsWorld(seed, expectationsWorld(curve, premium), { months: curve.dates.length });
}

/**
 * The curve of a spread view: `gsw-zero-coupon` through `useBondView`, or a seeded path of the world fitted to it.
 * `data` is always the GSW curve, which sets the simulation's length and the world of `slopeDistribution`.
 */
export function useExpectationsCurve(
  source: Source, seed: number, premium: Premium,
): { data: YieldCurve | null; curve: YieldCurve | null; failed: boolean } {
  const { view, failed } = useBondView();
  const data = view?.curve ?? null;
  const curve = useMemo(
    () => (data && source === 'sim' ? simulatedCurve(data, seed, premium) : data),
    [data, source, seed, premium],
  );
  return { data, curve, failed };
}
