/**
 * Slow-moving capital (Part XVI, Chapter 59): the price path after a surprise supply shock in Duffie's market, where
 * a share q of investors trades only once every k periods, so the shock is first absorbed by the few investors who
 * are present and the price recovers, with overshooting ripples, as the rest arrive.
 *
 * Notation (docs/STYLE_GUIDE.md §3, Part XVI): q is the share of inattentive investors, k their period of
 * inattention, γ_in and γ_fr the risk aversions of inattentive and frequent investors (Duffie's θ and φ), R^f the
 * risk-free rate per period (his r − 1), Z_t supply, D_t dividends (his X_t), P_t the price (his S_t), x^in_t and
 * x^fr_t the positions of the inattentive cohort trading at t and of the frequent investors (his D_t and K_t), P_∞
 * the post-shock steady state and κ the decay rate of the price gap.
 *
 * Units: one period is Duffie's trading period. Dividends have mean zero, so a price is the value of the risky asset
 * relative to a claim whose dividends are zero on average: P_t = 0 with zero supply, and P_t < 0 is the discount
 * investors demand for holding the supply. Read P_t as a price change from the pre-shock price 0.
 *
 * Reading: Duffie (2010, Journal of Finance), the published article, cited by its pdf pages (journal page = pdf
 * page + 1236). The model, eqs. (1)–(4), pdf pp. 13–15; the surprise supply shock and its parameters (q = 0.8,
 * k = 32, θ = φ = 1 (γ_in = γ_fr = 1), interest 1% a period, dividend variance 0.1, shock 2, available mass 1 − q + q/k = 0.225),
 * pdf p. 16; Figures 5 and 6 and the overshooting, pdf pp. 16–18.
 */
import { solve } from '../math/linalg';
import { halfLife } from '../stats/var';
import { ols } from '../stats/ols';

export interface SlowCapitalParams {
  /** q in [0, 1], the share of investors who are inattentive. */
  q: number;
  /** k ≥ 1, an integer: inattentive investors trade once every k periods, a share 1/k of them each period. */
  k: number;
  /** γ_in > 0, the (harmonic-mean) absolute risk aversion of inattentive investors, Duffie's θ. */
  gammaInattentive: number;
  /** γ_fr > 0, the (harmonic-mean) absolute risk aversion of frequent investors, Duffie's φ. */
  gammaFrequent: number;
  /** R^f > 0, the risk-free rate per period (Duffie's gross return r is 1 + R^f). */
  riskFree: number;
  /** σ_D², the variance of the i.i.d. dividend D_t per period. */
  dividendVariance: number;
  /** Z, the supply from date 1 on (0 before), known from date 1. */
  shock: number;
}

/** Duffie's surprise supply shock (pdf p. 16): q = 0.8, k = 32, γ_in = γ_fr = 1, R^f = 1%, σ_D² = 0.1, Z = 2. */
export const duffieExample: SlowCapitalParams = {
  q: 0.8, k: 32, gammaInattentive: 1, gammaFrequent: 1, riskFree: 0.01, dividendVariance: 0.1, shock: 2,
};

export interface SlowCapitalPath {
  /** The market the path belongs to. */
  params: SlowCapitalParams;
  /** Dates 0, 1, …, horizon; date 0 is the pre-shock market with zero supply. */
  dates: number[];
  /** P_t, relative to zero expected dividends: 0 at date 0. */
  price: number[];
  /** P_t − P_∞, the gap to the post-shock steady state. */
  gap: number[];
  /** x^fr_t, the position of all frequent investors at t. */
  frequent: number[];
  /** x^in_t, the position bought at t by the inattentive cohort that trades at t (mass q/k), held until t + k. */
  inattentive: number[];
  /** P_∞ = −Z/(R^f(1 − q)/(γ_frσ_D²) + ((1 + R^f)^k − 1)q/(γ_inV_k)), the post-shock steady state, with V_k the
   * variance of a k-period payoff (see slowCapitalPath). */
  steadyState: number;
  /** 1 − q + q/k, the mass of investors who can trade at date 1 (pdf p. 16). */
  availableMass: number;
}

export interface RecoveryRate {
  /** κ in |P_t − P_∞| ≈ C·e^{−κt}, fitted by least squares to log|gap| at the peaks of |gap|. */
  kappa: number;
  /** ln 2/κ periods, from halfLife(e^{−κ}). */
  halfLife: number;
  /** The dates of the peaks of |gap| that the fit uses, from date 1 on. */
  peakDates: number[];
}

function validate(params: SlowCapitalParams, name: string): void {
  const { q, k, gammaInattentive, gammaFrequent, riskFree, dividendVariance, shock } = params;
  if (!(q >= 0 && q <= 1)) throw new RangeError(`${name}: q must lie in [0, 1]`);
  if (!Number.isInteger(k) || k < 1) throw new RangeError(`${name}: k must be a positive integer`);
  const positive = [gammaInattentive, gammaFrequent, riskFree, dividendVariance];
  if (!positive.every((value) => value > 0 && Number.isFinite(value))) {
    throw new RangeError(`${name}: needs γ_in, γ_fr, R^f and σ_D² positive`);
  }
  if (!Number.isFinite(shock)) throw new RangeError(`${name}: the shock must be finite`);
}

/**
 * Duffie's market after a surprise permanent supply shock at date 1, with no lagged demands (his H_0 = 0), so every
 * position before date 1 is zero. Prices are relative to zero expected dividends (see the module comment).
 *
 * Derivation (ours; it checks out against eqs. (2)–(4), pdf pp. 14–15). From date 1 supply is Z for ever and known,
 * and dividends are i.i.d., so nothing new is learnt and the price path P_1, P_2, … is deterministic. Then the only
 * risk is dividends. With R = 1 + R^f, a cohort that buys at t holds until t + k and gets
 * P_{t+k} + Σ_{i=1}^{k} R^{k−i}D_{t+i} (pdf p. 14), with mean payoff in excess of financing P_{t+k} − R^kP_t and
 * variance V_k = σ_D²Σ_{j=0}^{k−1} R^{2j}; a frequent investor faces P_{t+1} − RP_t and σ_D². The CARA demands of
 * pdf p. 15 are then x^in_t = (q/k)(P_{t+k} − R^kP_t)/(γ_inV_k) and x^fr_t = (1 − q)(P_{t+1} − RP_t)/(γ_frσ_D²).
 * Eqs. (2)–(3) say the k − 1 earlier cohorts hold x^in_{t−1}, …, x^in_{t−k+1} off the market, so clearing, eq. (4),
 * reads
 *   x^in_t + x^fr_t + Σ_{j=1}^{k−1} x^in_{t−j} = Z,  t ≥ 1,
 * with x^in_s = 0 for s ≤ 0. Each equation is linear in P_{t−k+1}, …, P_{t+k}: one banded linear system in the path.
 * The end condition is P_t = P_∞ for t > horizon, where P_∞ solves the same equation with a constant price.
 * We read Duffie's μ_{t,t+k} as the mean payoff in excess of financing, which makes demand zero at zero supply; the
 * article does not print its appendix.
 *
 * Limits: the system is solved densely by Gaussian elimination, O(horizon³), fine to a few hundred dates; and the
 * path is cut at the horizon, where it is forced onto P_∞, so the last few k dates carry the cut. The early path
 * converges as the horizon grows; a horizon of 10k gives the first 4k dates of Duffie's example to 1e-9 of a
 * horizon of 20k.
 */
export function slowCapitalPath(params: SlowCapitalParams, horizon: number): SlowCapitalPath {
  validate(params, 'slowCapitalPath');
  if (!Number.isInteger(horizon) || horizon < 1) throw new RangeError('slowCapitalPath: horizon must be a positive integer');
  const { q, k, gammaInattentive, gammaFrequent, riskFree, dividendVariance, shock } = params;
  const gross = 1 + riskFree;
  let vk = 0;
  for (let j = 0; j < k; j++) vk += dividendVariance * gross ** (2 * j);
  const a = q / (k * gammaInattentive * vk);
  const b = (1 - q) / (gammaFrequent * dividendVariance);
  const grossK = gross ** k;
  const steadyState = -shock / (riskFree * b + (grossK - 1) * a * k);
  // Row t − 1 is the clearing condition at date t; column t − 1 is P_t; P_t beyond the horizon moves to the right.
  const A = Array.from({ length: horizon }, () => new Array<number>(horizon).fill(0));
  const rhs = new Array<number>(horizon).fill(shock);
  const add = (row: number, date: number, coefficient: number) => {
    if (date > horizon) rhs[row] -= coefficient * steadyState;
    else A[row][date - 1] += coefficient;
  };
  for (let t = 1; t <= horizon; t++) {
    add(t - 1, t + 1, b);
    add(t - 1, t, -b * gross);
    for (let s = Math.max(1, t - k + 1); s <= t; s++) {
      add(t - 1, s + k, a);
      add(t - 1, s, -a * grossK);
    }
  }
  const path = [0, ...solve(A, rhs)];
  const at = (date: number) => (date > horizon ? steadyState : path[date]);
  const dates = path.map((_, t) => t);
  return {
    params: { ...params },
    dates,
    price: path,
    gap: path.map((price) => price - steadyState),
    frequent: dates.map((t) => (t === 0 ? 0 : b * (at(t + 1) - gross * at(t)))),
    inattentive: dates.map((t) => (t === 0 ? 0 : a * (at(t + k) - grossK * at(t)))),
    steadyState,
    availableMass: 1 - q + q / k,
  };
}

/**
 * The decay rate κ of the price gap: fit log|P_t − P_∞| = c − κt by least squares at the peaks of |gap| (date 1 and
 * each later local maximum), the envelope of the overshooting ripples, and its half-life ln 2/κ. The curriculum's
 * "price gap that decays like e^{−κt}" is this fit, and κ rises with the arrival rate 1/k: at q = 0.8 it is larger
 * for k = 8 than for k = 16 or 32 (the tests pin all three).
 *
 * Limits: peaks within 2k dates of the horizon are dropped, since the cut there distorts the path, and so are peaks
 * below 1e-9 of the first, which are rounding; the fit needs three peaks, so the horizon must cover about three
 * ripples (10k is ample at Duffie's parameters).
 */
export function recoveryRate(path: SlowCapitalPath): RecoveryRate {
  const { k } = path.params;
  const size = path.gap.map(Math.abs);
  const last = path.gap.length - 1 - 2 * k;
  const peakDates: number[] = [];
  for (let t = 1; t <= last; t++) {
    const isPeak = (t === 1 || size[t] >= size[t - 1]) && size[t] > size[t + 1];
    if (isPeak && size[t] > 1e-9 * size[1]) peakDates.push(t);
  }
  if (peakDates.length < 3) throw new RangeError('recoveryRate: fewer than three peaks; lengthen the horizon');
  const fit = ols(peakDates.map((t) => Math.log(size[t])), [peakDates]);
  const kappa = -fit.coefficients[1];
  return { kappa, halfLife: halfLife(Math.exp(-kappa)), peakDates };
}
