/**
 * Chapter 59 helpers for SlowCapital and tests/chapter59-numbers.test.ts. Every number comes from slowCapital.ts: the
 * path from slowCapitalPath and the decay rate from recoveryRate, on Duffie's example with the widget's q and k.
 * One period is Duffie's trading period; prices are measured from the pre-shock price 0.
 */
import {
  duffieExample, recoveryRate, slowCapitalPath, type RecoveryRate, type SlowCapitalPath,
} from '../../lib/finance/slowCapital';

/** Last date on the plot. */
export const LAST_DATE = 120;
/** The values of k a second path can take. */
export const COMPARE_KS = [8, 16, 32] as const;

export interface SlowCapitalView {
  path: SlowCapitalPath;
  rate: RecoveryRate;
  /** P_1 − P_0, the price drop at the shock (P_0 = 0). */
  drop: number;
  /** P_1 − P_∞, the gap at date 1. */
  firstGap: number;
  /** The largest gap above the steady state, P_t − P_∞ > 0, and its date; null if the path never overshoots. */
  overshoot: { size: number; date: number } | null;
  /** |P_1 − P_∞|e^{−κ(t − 1)} for t = 1, …, LAST_DATE: the fitted decay rate κ, drawn from the date-1 gap. */
  envelope: [number, number][];
}

/**
 * Duffie's surprise supply shock with share q of inattentive investors and period of inattention k. The horizon is
 * 10k, which the library's tests show is ample, and at least LAST_DATE + 2k, so the plotted dates are far from the
 * cut where the path is forced onto P_∞.
 */
export function slowCapitalView(q: number, k: number): SlowCapitalView {
  const path = slowCapitalPath({ ...duffieExample, q, k }, Math.max(10 * k, LAST_DATE + 2 * k));
  const rate = recoveryRate(path);
  let overshoot: SlowCapitalView['overshoot'] = null;
  for (let t = 1; t <= LAST_DATE; t++) {
    if (path.gap[t] > 0 && (!overshoot || path.gap[t] > overshoot.size)) overshoot = { size: path.gap[t], date: t };
  }
  const envelope = path.dates.slice(1, LAST_DATE + 1).map((t) => [t, Math.abs(path.gap[1]) * Math.exp(-rate.kappa * (t - 1))] as [number, number]);
  return { path, rate, drop: path.price[1] - path.price[0], firstGap: path.gap[1], overshoot, envelope };
}
