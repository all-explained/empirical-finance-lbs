import type { YieldCurve } from '../../lib/finance/bonds';
import {
  cpInputs, singleFactorLoadings, subsampleTents, yieldFactorForecasts, type MaturityLoading, type SubsampleTent,
  type YieldFactorForecasts,
} from '../../lib/finance/bondRiskPremia';

export interface TentRange extends SubsampleTent {
  /** b^(n) for n = 2, …, 5, with the unrestricted regression of each rx^(n) on the forward-rate vector. */
  loadings: MaturityLoading[];
  /** R² of level, slope and curvature, and the shares of yields and of cp_t, in the same months. */
  factors: YieldFactorForecasts;
}

/**
 * Chapter 42: on each default range of `subsampleTents`, the tent, the loadings b^(n) and the forecasts with yield
 * principal components. `TentFactor` and the chapter's numbers test share it.
 */
export function tentRanges(curve: YieldCurve): TentRange[] {
  return subsampleTents(curve).map((range) => {
    const inputs = cpInputs(curve, range);
    return {
      ...range,
      loadings: singleFactorLoadings(inputs, range.tent.weights),
      factors: yieldFactorForecasts(inputs, curve),
    };
  });
}
