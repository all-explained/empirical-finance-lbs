import {
  DEFAULT_OVERREACTION_PARAMS, DEFAULT_OVERREACTION_SEED, DEFAULT_OVERREACTION_YEARS, errorRegression, excessVolatility,
  returnRegression, simulateOverreaction,
  type ExcessVolatility, type OverreactionParams, type OverreactionPath, type RevisionRegression,
} from '../../lib/finance/beliefOverreaction';
import { arithmeticMean } from '../../lib/finance/returns';

export const OVERREACTION_SEED = DEFAULT_OVERREACTION_SEED;
export const OVERREACTION_YEARS = DEFAULT_OVERREACTION_YEARS;
/** Five years: LTG_t averages five years of believed growth, and the regressions look five years ahead (Table 5). */
export const HORIZON = DEFAULT_OVERREACTION_PARAMS.ltgHorizon;
/** Slider ranges. θ_DE must exceed −1; φ_ε must stay below φ_d = 0.9, the paper's ρ < μ. */
export const THETA_RANGE = { min: -0.8, max: 2, step: 0.1 } as const;
export const PHI_EPSILON_RANGE = { min: 0, max: 0.85, step: 0.05 } as const;
/** Years in view on Paths: 200 years at once hide the gap between the two forecasts. */
export const PATHS_WINDOW = 50;

/** The library's defaults with the two parameters the widget moves. */
export function overreactionParams(theta: number, phiEpsilon: number): OverreactionParams {
  return { ...DEFAULT_OVERREACTION_PARAMS, theta, phiEpsilon };
}

/** One point of the return regression: the date t, ΔLTG_t, LTG_{t−1} and the discounted five-year return. */
export interface RevisionPoint { t: number; revision: number; lagged: number; fiveYearReturn: number }

export interface OverreactionView {
  path: OverreactionPath;
  errors: RevisionRegression;
  returns: RevisionRegression;
  volatility: ExcessVolatility;
  points: RevisionPoint[];
  /** The fitted return line against ΔLTG_t, with LTG_{t−1} held at its sample mean: y = intercept + b_1 ΔLTG_t. */
  lineIntercept: number;
}

/**
 * The regression sample of `returnRegression`, t = 1, …, T − 1 − h, rebuilt as points for the scatter: the library
 * returns only the fit. The dependent variable is Σ_{j=1}^h ρ^{j−1} r_{t+j}, as in `returnRegression`; a test checks
 * that OLS on these points gives the library's slopes, so the two definitions cannot drift apart.
 */
export function revisionPoints(path: OverreactionPath, horizon = HORIZON): RevisionPoint[] {
  return Array.from({ length: path.ltg.length - 1 - horizon }, (_, j) => {
    const t = j + 1;
    let fiveYearReturn = 0;
    for (let k = 1; k <= horizon; k++) fiveYearReturn += path.rho ** (k - 1) * path.returns[t + k - 1];
    return { t, revision: path.ltg[t] - path.ltg[t - 1], lagged: path.ltg[t - 1], fiveYearReturn };
  });
}

/**
 * The forecast error of LTG_t, mean realised dividend growth over the next h years minus LTG_t, the dependent variable
 * of `errorRegression`. Null when the path ends before t + h.
 */
export function forecastErrorAt(path: OverreactionPath, t: number, horizon = HORIZON): number | null {
  if (t + horizon >= path.dividendGrowth.length) return null;
  return arithmeticMean(path.dividendGrowth.slice(t + 1, t + 1 + horizon)) - path.ltg[t];
}

/** Everything the widget shows for one seed and parameter pair. */
export function overreactionView(seed: number, theta: number, phiEpsilon: number): OverreactionView {
  const path = simulateOverreaction(seed, overreactionParams(theta, phiEpsilon), OVERREACTION_YEARS);
  const returns = returnRegression(path);
  const points = revisionPoints(path);
  return {
    path,
    errors: errorRegression(path),
    returns,
    volatility: excessVolatility(path),
    points,
    lineIntercept: returns.intercept + returns.slopes[1] * arithmeticMean(points.map((p) => p.lagged)),
  };
}
