/**
 * Chapter 55 helpers for BerkGreen and for tests/chapter55-numbers.test.ts. Every number comes from fundFlows.ts:
 * the seeded fund from simulateFund (which draws from rng.ts), the flows by age from expectedFlowByAge. A period is a
 * year; returns are decimal excess returns over the passive benchmark, and sizes are in $ millions.
 */
import {
  activeAmount, activeShare, bgParams, expectedFlowByAge, netAlphaAtFixedSize, newMoneyFlow, simulateFund,
  survivalCurve, type BerkGreenParams, type FundPath,
} from '../../lib/finance/fundFlows';

export const DEFAULT_SEED = 1;
/** Years the seeded fund runs. */
export const YEARS = 30;
/** The manager's true skill α in the opening example, a year: well above the 1.5% fee. */
export const DEFAULT_SKILL = 0.1;
/** The year the first copy of the widget opens on. */
export const OPEN_YEAR = 10;
/** The fund ages of Berk & Green's Figure 1. */
export const FLOW_AGES = [2, 5, 10, 20] as const;
/** Net returns on the Flows view's x-axis, a year. */
export const FLOW_RETURNS = Array.from({ length: 81 }, (_, i) => -0.5 + i * 0.0125);
/**
 * Belief grid of the widget's survival curve. The default of 401 points takes about a second in a browser for 20
 * years; 201 points cost a quarter of that, and the expected flows move by about 1e-3, which a plot cannot show. The
 * prose numbers use the library's default grid.
 */
export const WIDGET_GRID = 201;

/** Table 1 of Berk & Green with the fee and the prior's standard deviation of the sliders, both a year. */
export const fundParams = (fee: number, priorSd: number): BerkGreenParams => bgParams({ fee, priorSd });

/** The fund's state at the end of year t (t = 0 is the day it opens), with what happened during year t. */
export interface FundYear {
  t: number;
  /** α̂_t and τ_t. */
  belief: number;
  beliefSd: number;
  /** q_t, q^act_t and q^idx_t after the year's flow, $ millions; 0 once the fund has closed. */
  size: number;
  active: number;
  indexed: number;
  /** w^act(q_t); null once the fund has closed. */
  share: number | null;
  /** R^n_t, the mean of R^n_1, …, R^n_t, and E[R^n_t | α] = w^act(q_{t−1}) α − c(q_{t−1}); null at t = 0. */
  netReturn: number | null;
  runningMean: number | null;
  frozenNet: number | null;
  /** NM_t, the flow of new money in year t, −1 when the fund closes; null at t = 0. */
  newMoney: number | null;
  closed: boolean;
}

/** A seeded fund with true skill α under `params`, as one row per year from year 0 to its last year. */
export function fundYears(seed: number, params: BerkGreenParams, alpha: number, years = YEARS): { path: FundPath; rows: FundYear[] } {
  const path = simulateFund(seed, params, years, alpha);
  const q0 = path.startSize;
  const rows: FundYear[] = [{
    t: 0, belief: params.priorMean, beliefSd: params.priorSd, size: q0, active: activeAmount(q0, params),
    indexed: q0 - activeAmount(q0, params), share: activeShare(q0, params), netReturn: null, runningMean: null,
    frozenNet: null, newMoney: null, closed: false,
  }];
  let sum = 0;
  path.periods.forEach((period, i) => {
    const previous = rows[i];
    const closed = path.closingPeriod === period.t;
    sum += period.netReturn;
    const active = closed ? 0 : activeAmount(period.sizeEnd, params);
    rows.push({
      t: period.t,
      belief: period.belief,
      beliefSd: period.beliefSd,
      size: period.sizeEnd,
      active,
      indexed: period.sizeEnd - active,
      share: closed ? null : activeShare(period.sizeEnd, params),
      netReturn: period.netReturn,
      runningMean: sum / period.t,
      frozenNet: netAlphaAtFixedSize(alpha, period.size, params),
      newMoney: newMoneyFlow(previous.belief, period.netReturn, period.t - 1, params),
      closed,
    });
  });
  return { path, rows };
}

/** E[NM_t | R^n_t] for each age of Figure 1 over `returns`, from one survival curve of 20 years. */
export function flowCurves(params: BerkGreenParams, returns: readonly number[] = FLOW_RETURNS, gridSize?: number) {
  const curve = survivalCurve(params, Math.max(...FLOW_AGES), gridSize);
  return FLOW_AGES.map((age) => ({ age, flows: expectedFlowByAge(params, age, returns, curve) }));
}
