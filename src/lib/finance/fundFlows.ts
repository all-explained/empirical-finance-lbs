/**
 * The fund economy of Berk & Green (2004, "Mutual fund flows and performance in rational markets", Journal of
 * Political Economy 112, 1269–1295), for Chapters 55 and 56. Pages are those of NBER working paper 9275 (October
 * 2002) in source/papers/BerkGreen2004.pdf: printed page = pdf page − 2.
 *
 * Units. A period is a year, as in the paper, unless `bgParams` is given `periodsPerYear`. Returns are decimal excess
 * returns over the passive benchmark, which earns zero (R^B_t = 0), per period. Sizes and fees in dollars are in
 * $ millions.
 *
 * The economy (pdf pp. 10–13). A manager's active strategy earns R^act_t = α + ε_t, ε_t ~ N(0, σ²), on the first
 * dollar, before costs and fees (pdf p. 10). She charges a fee f per dollar of assets q_t, pays a fixed cost FC each
 * period and a convex variable cost C(q^act) = a_C (q^act)² on the q^act_t dollars she runs actively (pdf p. 10 and
 * p. 21), and indexes the other q^idx_t = q_t − q^act_t dollars. Investors earn the net return
 * R^n_{t+1} = w^act(q_t) R^act_{t+1} − c(q_t), with w^act(q) = q^act/q and the unit cost c(q) = (C(q^act) + q f)/q
 * (eqs. 1–2, pdf p. 11). Nobody knows α. Investors start from the prior α ~ N(α_0, τ_0²), learn from returns as
 * Bayesians, and supply money until the expected net return is zero, E_t[R^n_{t+1}] = 0 (eq. 3, pdf p. 11), which
 * gives α̂_t = c(q_t)/w^act(q_t) (eq. 4, pdf p. 12). The manager maximises fees subject to that (eqs. 5–9,
 * pdf pp. 12–13): she runs money actively up to C'(q^act) = α̂_t and indexes the rest (Proposition 1, eqs. 20–21,
 * pdf p. 15), and closes the fund when fees f q_t no longer cover FC, below q^min = FC/f.
 *
 * Notation follows docs/STYLE_GUIDE.md §3, Part XV. The paper's φ_t is α̂_t here, φ_0 is α_0, η is τ_0, the prior
 * precision γ = 1/η² is 1/τ_0² and the data precision ω = 1/σ² is 1/σ²; φ̄ is α^min, q̄ is q^min, a is a_C, F is FC,
 * h(q) is w^act(q), r_t is R^n_t, R_t is R^act_t, q_at and q_It are q^act_t and q^idx_t, P_t is π^surv_t and F_t(φ)
 * is p_t(α̂). Code names spell the quantities out.
 *
 * Figure 1's caption (pdf p. 26) writes φ* = 0.03 and φ̄ = 0.065, and Figure 4's caption (pdf p. 31) calls the prior
 * mean 0.065 φ̄. Both misname it: 0.065 is the prior mean φ_0 and 0.03 the exit belief φ̄, as Table 1 (pdf p. 28) says.
 * This file uses Table 1.
 */
import { gaussHermite } from '../math/quadrature';
import { cdf } from '../math/normal';
import { normalRng, type Rng } from '../math/rng';
import { bisection } from '../math/rootFind';
import { normalNormalPath, normalNormalUpdate, type NormalBelief, type NormalPathStep } from '../stats/bayes';

/** Parameters of the economy, per period (a year unless `periodsPerYear` > 1); sizes in $ millions. */
export interface BerkGreenParams {
  /** Periods per year: 1 is the paper's annual economy, 12 a monthly one. */
  periodsPerYear: number;
  /** f: the fee per dollar of assets, per period. */
  fee: number;
  /** σ: standard deviation of the active return R^act_t, per period. */
  sigma: number;
  /** α_0: prior mean of skill α, per period (the paper's φ_0). */
  priorMean: number;
  /** τ_0: prior standard deviation of α, per period (the paper's η). */
  priorSd: number;
  /** a_C in C(q) = a_C q², per period and per $ million run actively (the paper's a). */
  costCoefficient: number;
  /** FC: the fixed cost per period, $ millions (the paper's F). */
  fixedCost: number;
}

/** Annual inputs to `bgParams`; each defaults to Table 1's calibration. */
export interface BerkGreenOptions {
  periodsPerYear?: number;
  fee?: number;
  sigma?: number;
  priorMean?: number;
  priorSd?: number;
  costCoefficient?: number;
  fixedCost?: number;
}

/** Table 1 (pdf p. 28) and the minimum size of pdf p. 31, annual. */
const TABLE_1 = { fee: 0.015, sigma: 0.2, priorMean: 0.065, priorSd: 0.06, minimumSize: 5 };

/**
 * The calibration of Table 1 (pdf p. 28), annual: f = 1.5%, σ = 20% (ω = 25), α_0 = 6.5% and τ_0 = 6% (γ ≈ 277).
 * The paper imposes eq. (40) as an equality, FC = f²/a_C, so that q^min = q^c and a fund that operates always indexes
 * some money (pdf p. 27). Then α^min = 2√(a_C q^min f) = 2f = 3% (eqs. 37–38), and with q^min = $5 million
 * (pdf p. 31): 2√(a_C q^min f) = 2f ⇔ a_C q^min = f ⇔ a_C = f/q^min = 0.003, and FC = f q^min = $0.075 million, the
 * paper's $75,000. So q_0 = α_0²/(4 a_C f) ≈ $23.5 million, 4.7 times q^min (pdf p. 31).
 *
 * Every option is annual. A `fee` option changes the fee only: a_C and FC keep their Table 1 values (the cost
 * technology), so a fee above 1.5% opens a constrained range q^min ≤ q < q^c where the manager indexes nothing.
 *
 * `periodsPerYear` = m turns the annual economy into one of m periods a year: f, α_0, τ_0, a_C and FC are divided by
 * m and σ by √m. Sizes do not change (q^min = FC/f, q^c = f/a_C and q = α̂²/(4 a_C f) are ratios in which m cancels),
 * and after each whole year the belief has the annual economy's distribution, divided by m: the prior precision
 * m²/τ_0² plus m data precisions m/σ² a year is m² times the annual 1/τ_0² + 1/σ². A monthly panel (for Chapter 56)
 * is `simulateCohort` with m = 12. One difference remains: the fund can close in any month, so a year's survival is
 * a little lower than in the annual economy.
 */
export function bgParams(options: BerkGreenOptions = {}): BerkGreenParams {
  const m = options.periodsPerYear ?? 1;
  if (!(Number.isSafeInteger(m) && m >= 1)) throw new RangeError('bgParams: periodsPerYear must be a positive integer');
  const annual = {
    fee: options.fee ?? TABLE_1.fee,
    sigma: options.sigma ?? TABLE_1.sigma,
    priorMean: options.priorMean ?? TABLE_1.priorMean,
    priorSd: options.priorSd ?? TABLE_1.priorSd,
    costCoefficient: options.costCoefficient ?? TABLE_1.fee / TABLE_1.minimumSize,
    fixedCost: options.fixedCost ?? TABLE_1.fee * TABLE_1.minimumSize,
  };
  const params = {
    periodsPerYear: m,
    fee: annual.fee / m,
    sigma: annual.sigma / Math.sqrt(m),
    priorMean: annual.priorMean / m,
    priorSd: annual.priorSd / m,
    costCoefficient: annual.costCoefficient / m,
    fixedCost: annual.fixedCost / m,
  };
  check(params, 'bgParams');
  return params;
}

function check(p: BerkGreenParams, name: string): void {
  for (const key of ['fee', 'sigma', 'priorSd', 'costCoefficient', 'fixedCost'] as const) {
    if (!(p[key] > 0 && Number.isFinite(p[key]))) throw new RangeError(`${name}: ${key} must be positive and finite`);
  }
  if (!Number.isFinite(p.priorMean)) throw new RangeError(`${name}: priorMean must be finite`);
}

function requireSize(q: number, name: string): void {
  if (!(q >= 0 && Number.isFinite(q))) throw new RangeError(`${name}: size must be non-negative and finite`);
}

function requireAge(age: number, name: string): void {
  if (!(Number.isSafeInteger(age) && age >= 0)) throw new RangeError(`${name}: age must be a non-negative integer`);
}

// ---------------------------------------------------------------------------------------------------------------
// The manager's policy and the competitive size, with C(q) = a_C q².

/** q^c = f/a_C, eq. (39) (pdf p. 20): below it the manager runs every dollar actively. $ millions. */
export function criticalSize(params: BerkGreenParams): number {
  return params.fee / params.costCoefficient;
}

/** q^min = FC/f (pdf p. 13): below it fees do not cover the fixed cost and the fund closes. $ millions. */
export function minimumSize(params: BerkGreenParams): number {
  return params.fixedCost / params.fee;
}

/**
 * q^act: the dollars run actively at size q ($ millions), Proposition 1, eq. (20) (pdf p. 15): all of q below q^c,
 * and G⁻¹(q) = √(q f/a_C) above it (eq. 34, pdf p. 20), where C'(q^act) = α̂ = c(q)/w^act(q).
 */
export function activeAmount(q: number, params: BerkGreenParams): number {
  requireSize(q, 'activeAmount');
  return q < criticalSize(params) ? q : Math.sqrt(q * params.fee / params.costCoefficient);
}

/** q^idx = q − q^act: the dollars indexed at size q ($ millions), eq. (21) (pdf p. 15). */
export function indexedAmount(q: number, params: BerkGreenParams): number {
  return q - activeAmount(q, params);
}

/**
 * w^act(q) = q^act/q, the share of the fund run actively, eq. (22) (pdf p. 17): 1 below q^c and √(f/(a_C q)) above
 * it (eqs. 35 and 54, pdf pp. 20 and 31). At q = 0 it is the limit 1.
 */
export function activeShare(q: number, params: BerkGreenParams): number {
  requireSize(q, 'activeShare');
  return q < criticalSize(params) ? 1 : Math.sqrt(params.fee / (params.costCoefficient * q));
}

/**
 * c(q) = (C(q^act) + q f)/q, the cost per dollar of assets, per period, eq. (23) (pdf p. 17): a_C q + f below q^c
 * and 2f above it, since C(G⁻¹(q))/q = f there (eqs. 36 and 55, pdf pp. 20 and 31). At q = 0 it is the limit f.
 */
export function unitCost(q: number, params: BerkGreenParams): number {
  requireSize(q, 'unitCost');
  return q < criticalSize(params) ? params.costCoefficient * q + params.fee : 2 * params.fee;
}

/**
 * The belief α̂ that makes size q competitive, α̂ = c(q)/w^act(q) (eq. 24, pdf p. 17): a_C q + f below q^c and
 * 2√(a_C q f) above it (eq. 55, pdf p. 31). Per period.
 */
export function beliefFromSize(q: number, params: BerkGreenParams): number {
  requireSize(q, 'beliefFromSize');
  const { fee, costCoefficient: a } = params;
  return q < criticalSize(params) ? a * q + fee : 2 * Math.sqrt(a * q * fee);
}

/**
 * The size investors supply at belief α̂ (per period), the inverse of `beliefFromSize`: (α̂ − f)/a_C below
 * α^c = 2f (eq. 53, pdf p. 31) and α̂²/(4 a_C f) above it (eq. 37, pdf p. 20); 0 when α̂ ≤ f. $ millions. This is
 * the competitive size before the closing rule: the fund closes when it is below q^min (eq. 58, pdf p. 31).
 */
export function sizeFromBelief(phi: number, params: BerkGreenParams): number {
  if (!Number.isFinite(phi)) throw new RangeError('sizeFromBelief: belief must be finite');
  const { fee, costCoefficient: a } = params;
  return phi < 2 * fee ? Math.max(0, (phi - fee) / a) : phi * phi / (4 * a * fee);
}

/** α^min = α̂ at q^min (the paper's φ̄, eq. 57, pdf p. 31): the fund closes when the belief falls below it. Per period. */
export function exitBelief(params: BerkGreenParams): number {
  return beliefFromSize(minimumSize(params), params);
}

/**
 * The expected net return E[R^n] = w^act(q) α − c(q) to investors if the fund's size were frozen at q ($ millions)
 * and its true skill were α (eq. 1, pdf p. 11), per period. Under competitive flows q follows α̂_t, so the expected
 * net return given investors' information is zero at every date (eq. 3); this is what a fixed size would give.
 */
export function netAlphaAtFixedSize(alpha: number, q: number, params: BerkGreenParams): number {
  return activeShare(q, params) * alpha - unitCost(q, params);
}

/**
 * Standard deviation of the net return at size q, w^act(q) σ (eq. 49, pdf p. 23), per period. Above q^c it is
 * σ·2f/α̂ (eq. 50, pdf p. 25): it falls as the fund grows and indexes more.
 */
export function netReturnVolatility(q: number, params: BerkGreenParams): number {
  return activeShare(q, params) * params.sigma;
}

/**
 * The share of the prior whose skill beats the fee, P(α > f) = Φ((α_0 − f)/τ_0): "about 80%" at Table 1 (Figure 4,
 * pdf pp. 30–31). Those managers beat their fee on the first dollar they run.
 */
export function skillAboveFeeShare(params: BerkGreenParams): number {
  return cdf((params.priorMean - params.fee) / params.priorSd);
}

// ---------------------------------------------------------------------------------------------------------------
// Learning about skill.

/**
 * The belief about α after each return: Berk & Green's eq. (28) (pdf p. 18),
 *   α̂_t = (1/τ_0² + (t − 1)/σ²)/(1/τ_0² + t/σ²) · α̂_{t−1} + (1/σ²)/(1/τ_0² + t/σ²) · R^act_t,
 * is normal–normal updating with prior precision 1/τ_0² (the paper's γ = 1/η²) and data precision 1/σ² (their
 * ω): unrolled from α̂_0 = α_0 it is α̂_t = (α_0/τ_0² + Σ R^act_s/σ²)/(1/τ_0² + t/σ²), the posterior mean of
 * `normalNormalUpdate`, which is what this returns, from `normalNormalPath`. `prior` is {mean: α_0, variance: τ_0²};
 * `returns` are the active returns R^act_t (recover them from net returns as (R^n_t + c(q_{t−1}))/w^act(q_{t−1})).
 * Entry t − 1 is the belief after t periods.
 */
export function posteriorSkill(prior: NormalBelief, returns: readonly number[], sigma: number): NormalPathStep[] {
  return normalNormalPath(prior, returns, sigma);
}

/** Weight of the t-th return in α̂_t, (1/σ²)/(1/τ_0² + t/σ²) (eq. 28). */
function gain(t: number, params: BerkGreenParams): number {
  const dataPrecision = 1 / (params.sigma * params.sigma);
  return dataPrecision / (1 / (params.priorSd * params.priorSd) + t * dataPrecision);
}

/**
 * Eq. (25) (pdf p. 17): the belief after net return r in period t = age + 1, from α̂_{t−1} = phiPrev,
 * α̂_t = α̂_{t−1} + (r/w^act(q_{t−1}))·(1/σ²)/(1/τ_0² + t/σ²), since R^act_t − α̂_{t−1} = r/w^act(q_{t−1}).
 */
function nextBelief(phiPrev: number, r: number, age: number, params: BerkGreenParams): number {
  return phiPrev + r * gain(age + 1, params) / activeShare(sizeFromBelief(phiPrev, params), params);
}

function requireAlive(phiPrev: number, params: BerkGreenParams, name: string): void {
  if (!(phiPrev >= exitBelief(params) && Number.isFinite(phiPrev))) {
    throw new RangeError(`${name}: the belief must be at least the exit belief α^min (the fund is open)`);
  }
}

/**
 * The net return below which a fund closes in period t = age + 1 (age = the number of returns investors have seen),
 * from α̂_{t−1} = phiPrev: the r that takes the belief to α^min in eq. (25),
 * r* = (α^min − α̂_{t−1}) w^act(q_{t−1}) (1/τ_0² + t/σ²)/(1/σ²). Above q^c this is eq. (44) (pdf p. 21),
 * 2((α^min − α̂_{t−1})/α̂_{t−1}) f (1/τ_0² + t/σ²)/(1/σ²). Per period; zero at α̂_{t−1} = α^min.
 */
export function liquidationReturn(phiPrev: number, age: number, params: BerkGreenParams): number {
  requireAge(age, 'liquidationReturn');
  requireAlive(phiPrev, params, 'liquidationReturn');
  const share = activeShare(sizeFromBelief(phiPrev, params), params);
  return (exitBelief(params) - phiPrev) * share / gain(age + 1, params);
}

/**
 * The percentage change in assets (q_t − q_{t−1})/q_{t−1} after net return r in period t = age + 1, from
 * α̂_{t−1} = phiPrev; age is the number of returns investors have seen. With k = (1/σ²)/(1/τ_0² + t/σ²) and the
 * size above q^c before and after, it is eq. (43) (pdf p. 21), r k/f + (r k)²/(4f²): zero at r = 0 and quadratic.
 * The constrained cases are eqs. (61)–(63) (pdf p. 32): r k/(α̂_{t−1} − f) below q^c before and after;
 * ((α̂_{t−1} − 2f)² + 2α̂_{t−1} r k + (r k)²)/(4f(α̂_{t−1} − f)) when the fund crosses q^c upward; and
 * (4f/α̂_{t−1})(1 − f/α̂_{t−1}) − 1 + 2 r k/α̂_{t−1} when it crosses downward. Below the liquidation return of
 * eq. (44) investors withdraw everything and the flow is −1 (eq. 45, pdf p. 22).
 */
export function flowOfFunds(phiPrev: number, r: number, age: number, params: BerkGreenParams): number {
  requireAge(age, 'flowOfFunds');
  requireAlive(phiPrev, params, 'flowOfFunds');
  if (!Number.isFinite(r)) throw new RangeError('flowOfFunds: return must be finite');
  const phi = nextBelief(phiPrev, r, age, params);
  if (phi < exitBelief(params)) return -1;
  const f = params.fee;
  const rk = r * gain(age + 1, params);
  const [wasConstrained, isConstrained] = [phiPrev < 2 * f, phi < 2 * f];
  if (wasConstrained && isConstrained) return rk / (phiPrev - f);
  if (wasConstrained) return ((phiPrev - 2 * f) ** 2 + 2 * phiPrev * rk + rk * rk) / (4 * f * (phiPrev - f));
  if (isConstrained) return (4 * f / phiPrev) * (1 - f / phiPrev) - 1 + 2 * rk / phiPrev;
  return rk / f + rk * rk / (4 * f * f);
}

/**
 * The flow of new money, (q_t − q_{t−1}(1 + r))/q_{t−1}: the change in assets net of the return earned on them, as
 * empirical studies define it (eq. 46, pdf p. 22), with the paper's convention of −1 when the fund is liquidated
 * (pdf p. 22), not −(1 + r). Same arguments as `flowOfFunds`.
 */
export function newMoneyFlow(phiPrev: number, r: number, age: number, params: BerkGreenParams): number {
  const flow = flowOfFunds(phiPrev, r, age, params);
  return r < liquidationReturn(phiPrev, age, params) ? -1 : flow - r;
}

// ---------------------------------------------------------------------------------------------------------------
// Survival and the cross-section of flows.

/** The survival probabilities of a cohort and the density of beliefs among its survivors. */
export interface SurvivalCurve {
  /** π^surv_t, the probability that a new fund is still open after t periods: entry t − 1, t = 1, …, periods. */
  survival: number[];
  /** Beliefs α̂ from α^min to α_0 + 8τ_0, evenly spaced, per period. */
  grid: number[];
  /** p_t(α̂) on the grid, the density of α̂_t over survivors: entry t − 1. It integrates to π^surv_t. */
  density: number[][];
}

/** Gauss–Hermite nodes for the prior on α in eq. (30); the integrand is smooth in α. */
const SKILL_NODES = 24;

/** Trapezoid weights for an even grid of n points with step h. */
function trapezoidWeights(n: number, h: number): number[] {
  return Array.from({ length: n }, (_, i) => (i === 0 || i === n - 1 ? h / 2 : h));
}

/**
 * Survival of a cohort of new funds, Propositions 3 and 4 (eqs. 29–30, pdf pp. 18–19). For each skill α, the density
 * of α̂_t over funds still open, f^α_t, follows eq. (29): α̂_t = (1 − k_t) α̂_{t−1} + k_t R^act_t with
 * k_t = (1/σ²)/(1/τ_0² + t/σ²), so
 *   f^α_t(α̂) = ∫_{α^min}^∞ f^α_{t−1}(v) n(α̂; (1 − k_t) v + k_t α, k_t² σ²) dv,
 * from f^α_1 = n(α̂; (1 − k_1) α_0 + k_1 α, k_1² σ²), where n(x; m, s²) is the normal density. Eq. (30) averages over
 * the prior, p_t(α̂) = ∫ f^α_t(α̂) n(α; α_0, τ_0²) dα, by Gauss–Hermite quadrature (`gaussHermite`), and
 * π^surv_t = ∫_{α^min}^∞ p_t(α̂) dα̂.
 *
 * Limits of this shortcut: the v-integral is the trapezoid rule on `gridSize` even points of [α^min, α_0 + 8τ_0].
 * Mass above the top is below Φ(−8) ≈ 1e-15, because α̂_t has unconditional standard deviation below τ_0. The error
 * falls with the square of the step: with the default 401 points (a step of 0.0013 a year at Table 1) π^surv_t is
 * within 3e-4 of its limit for t ≤ 10, and 1201 points bring that to 3e-5. Each period costs 24 × gridSize² normal
 * densities, about 20 ms at the default grid.
 */
export function survivalCurve(params: BerkGreenParams, periods: number, gridSize = 401): SurvivalCurve {
  check(params, 'survivalCurve');
  if (!(Number.isSafeInteger(periods) && periods >= 1)) throw new RangeError('survivalCurve: periods must be a positive integer');
  if (!(Number.isSafeInteger(gridSize) && gridSize >= 3)) throw new RangeError('survivalCurve: gridSize must be an integer of at least 3');
  const floor = exitBelief(params);
  if (params.priorMean < floor) throw new RangeError('survivalCurve: the prior mean is below the exit belief, so no fund opens');
  const { priorMean, priorSd, sigma } = params;
  const top = priorMean + 8 * priorSd;
  const h = (top - floor) / (gridSize - 1);
  const grid = Array.from({ length: gridSize }, (_, i) => floor + i * h);
  const trapezoid = trapezoidWeights(gridSize, h);
  const normal = (x: number, mean: number, sd: number) => Math.exp(-0.5 * ((x - mean) / sd) ** 2) / (sd * Math.sqrt(2 * Math.PI));
  const density = Array.from({ length: periods }, () => new Array<number>(gridSize).fill(0));
  const { nodes, weights } = gaussHermite(SKILL_NODES);
  nodes.forEach((x, j) => {
    const alpha = priorMean + Math.SQRT2 * priorSd * x;
    const weight = weights[j] / Math.sqrt(Math.PI);
    const k1 = gain(1, params);
    let current = grid.map((phi) => normal(phi, (1 - k1) * priorMean + k1 * alpha, k1 * sigma));
    for (let t = 1; t <= periods; t++) {
      if (t > 1) {
        const k = gain(t, params);
        const sd = k * sigma;
        const previous = current.map((value, i) => value * trapezoid[i]);
        const means = grid.map((v) => (1 - k) * v + k * alpha);
        current = grid.map((phi) => {
          let sum = 0;
          for (let i = 0; i < gridSize; i++) sum += previous[i] * Math.exp(-0.5 * ((phi - means[i]) / sd) ** 2);
          return sum / (sd * Math.sqrt(2 * Math.PI));
        });
      }
      const row = density[t - 1];
      for (let i = 0; i < gridSize; i++) row[i] += weight * current[i];
    }
  });
  const survival = density.map((row) => row.reduce((sum, value, i) => sum + value * trapezoid[i], 0));
  return { survival, grid, density };
}

/**
 * ∫ over [from, top] of a function sampled on an even grid, by the trapezoid rule. The first, partial step runs from
 * `from` to the next grid point and uses `valueAtFrom` there (by default the linear interpolation), so a function
 * that jumps at `from` is integrated from the side above the jump.
 */
function integrateFrom(grid: readonly number[], values: readonly number[], from: number, valueAtFrom?: number): number {
  const n = grid.length;
  const h = grid[1] - grid[0];
  if (from >= grid[n - 1]) return 0;
  const start = Math.max(0, Math.min(n - 2, Math.floor((from - grid[0]) / h)));
  const lower = Math.max(from, grid[start]);
  const atLower = valueAtFrom ?? values[start] + ((lower - grid[start]) / h) * (values[start + 1] - values[start]);
  let sum = 0.5 * (atLower + values[start + 1]) * (grid[start + 1] - lower);
  for (let i = start + 1; i < n - 1; i++) sum += 0.5 * (values[i] + values[i + 1]) * h;
  return sum;
}

/**
 * The expected flow of new money for funds that have lived `age` periods, against the net return r of the next
 * period t = age + 1, over the cross-section of survivors: eq. (47) (pdf p. 23) and, below q^c, eqs. (67)–(68)
 * (pdf pp. 33–34). Figure 1 (pdf p. 24) draws ages 2, 5, 10 and 20 ("2 years" is the return from year 2 to year 3).
 * It averages `newMoneyFlow` over p_age(α̂): funds whose belief is below the cut where r = r*(α̂), found by
 * `bisection`, are liquidated and count −1. At age 0 every fund holds α̂ = α_0. For r ≥ 0 no fund closes and, above
 * q^c, the flow does not depend on α̂: (k/f − 1) r + (k r)²/(4f²).
 *
 * Pass the `curve` of a `survivalCurve` of at least `age` periods to reuse it across calls; the default computes one
 * with its default grid. Accuracy is that of the grid's density (about 1e-3 at the default).
 */
export function expectedFlowByAge(
  params: BerkGreenParams, age: number, returns: readonly number[], curve?: SurvivalCurve,
): number[] {
  requireAge(age, 'expectedFlowByAge');
  if (age === 0) return returns.map((r) => newMoneyFlow(params.priorMean, r, 0, params));
  const { grid, density: densities } = curve ?? survivalCurve(params, age);
  if (densities.length < age) throw new RangeError('expectedFlowByAge: the survival curve is shorter than the age');
  const density = densities[age - 1];
  const floor = grid[0];
  const top = grid[grid.length - 1];
  const h = grid[1] - grid[0];
  const densityAt = (phi: number) => {
    const i = Math.min(grid.length - 2, Math.floor((phi - floor) / h));
    return density[i] + ((phi - grid[i]) / h) * (density[i + 1] - density[i]);
  };
  const mass = integrateFrom(grid, density, floor);
  return returns.map((r) => {
    if (!Number.isFinite(r)) throw new RangeError('expectedFlowByAge: returns must be finite');
    // r*(α̂) falls from 0 at α^min as α̂ rises, so the funds with α̂ below the cut close.
    const excess = (phi: number) => liquidationReturn(phi, age, params) - r;
    if (r < 0 && excess(top) >= 0) return -1;
    const cut = r < 0 ? bisection(excess, floor, top, { tol: 1e-14 }) : floor;
    const flows = grid.map((phi, i) => (phi < cut ? 0 : newMoneyFlow(phi, r, age, params) * density[i]));
    // Just above the cut the belief ends at α^min, so q_t = q^min: the limit of the flow from above.
    const flowAtCut = r < 0 ? minimumSize(params) / sizeFromBelief(cut, params) - 1 - r : newMoneyFlow(floor, r, age, params);
    const survivors = integrateFrom(grid, flows, cut, flowAtCut * densityAt(cut));
    const closed = mass - integrateFrom(grid, density, cut);
    return (survivors - closed) / mass;
  });
}

// ---------------------------------------------------------------------------------------------------------------
// Seeded funds.

/** One period t of a fund: what it holds at the start, what it earns, and what investors do after. */
export interface FundPeriod {
  /** t, from 1. */
  t: number;
  /** q_{t−1}: assets at the start of the period, $ millions. */
  size: number;
  /** q^act_{t−1} and q^idx_{t−1}: the amounts run actively and indexed, $ millions. */
  active: number;
  indexed: number;
  /** R^act_t = α + ε_t: the active return before costs and fees. */
  activeReturn: number;
  /** R^g_t = R^n_t + f: the fund's return after costs, before fees. */
  grossReturn: number;
  /** R^n_t = w^act(q_{t−1}) R^act_t − c(q_{t−1}): the net return to investors (the paper's r_t). */
  netReturn: number;
  /** f q_{t−1}: fees earned in the period, $ millions. */
  fees: number;
  /** α̂_t and τ_t: investors' posterior mean and standard deviation of α after the return. */
  belief: number;
  beliefSd: number;
  /** q_t: assets after the flow, $ millions; 0 when the fund closes. */
  sizeEnd: number;
  /** (q_t − q_{t−1})/q_{t−1}: −1 when the fund closes. */
  flow: number;
}

/** A seeded fund: its true skill, its start size and its periods, the last one the period it closes in, if any. */
export interface FundPath {
  /** α: the manager's true skill, per period. */
  alpha: number;
  /** q_0 = the competitive size at α_0, $ millions. */
  startSize: number;
  /** The period in which the fund closes, or null if it is open after the last period. */
  closingPeriod: number | null;
  periods: FundPeriod[];
}

function requirePeriods(periods: number, name: string): void {
  if (!(Number.isSafeInteger(periods) && periods >= 0)) throw new RangeError(`${name}: periods must be a non-negative integer`);
}

// Each fund uses 1 + periods normal draws in a fixed order (α, then one shock a period, even after it closes), so one
// seed gives the same shocks for every parameter value and a slider morphs one path.
function drawFund(z: Rng, params: BerkGreenParams, periods: number, givenAlpha?: number): FundPath {
  const { fee, sigma, priorMean, priorSd } = params;
  const drawnAlpha = priorMean + priorSd * z();
  const alpha = givenAlpha ?? drawnAlpha;
  const shocks = Array.from({ length: periods }, () => z());
  const floor = exitBelief(params);
  const prior = { mean: priorMean, variance: priorSd * priorSd };
  const startSize = sizeFromBelief(priorMean, params);
  const path: FundPeriod[] = [];
  let size = startSize;
  let sum = 0;
  let closingPeriod: number | null = null;
  for (let t = 1; t <= periods; t++) {
    const activeReturn = alpha + sigma * shocks[t - 1];
    const share = activeShare(size, params);
    const netReturn = share * activeReturn - unitCost(size, params);
    sum += activeReturn;
    const belief = normalNormalUpdate(prior, { mean: sum / t, count: t, sigma });
    const closes = belief.mean < floor;
    const sizeEnd = closes ? 0 : sizeFromBelief(belief.mean, params);
    const active = activeAmount(size, params);
    path.push({
      t, size, active, indexed: size - active, activeReturn, grossReturn: netReturn + fee, netReturn, fees: fee * size,
      belief: belief.mean, beliefSd: Math.sqrt(belief.variance), sizeEnd, flow: sizeEnd / size - 1,
    });
    if (closes) {
      closingPeriod = t;
      break;
    }
    size = sizeEnd;
  }
  return { alpha, startSize, closingPeriod, periods: path };
}

function requireOpens(params: BerkGreenParams, name: string): void {
  check(params, name);
  if (params.priorMean < exitBelief(params)) throw new RangeError(`${name}: the prior mean is below the exit belief, so no fund opens`);
}

/**
 * A seeded fund over `periods` periods (years unless `periodsPerYear` > 1): its true α is drawn from the prior
 * N(α_0, τ_0²), or is `alpha` if given (the draw is still made, so the shocks do not move). It opens at q_0, the
 * competitive size at α_0; each period it earns R^act_t = α + σ ε_t, investors update α̂_t with
 * `normalNormalUpdate` (eq. 28), and the size moves to the competitive size at α̂_t, or the fund closes when α̂_t
 * falls below α^min (Proposition 2, pdf p. 17). Returns are per period, sizes and fees in $ millions.
 */
export function simulateFund(seed: number, params: BerkGreenParams, periods: number, alpha?: number): FundPath {
  requireOpens(params, 'simulateFund');
  requirePeriods(periods, 'simulateFund');
  if (alpha !== undefined && !Number.isFinite(alpha)) throw new RangeError('simulateFund: alpha must be finite');
  return drawFund(normalRng(seed), params, periods, alpha);
}

/**
 * A seeded cohort of `funds` funds that all open at date 0, each as in `simulateFund` with α drawn from the prior,
 * from one random stream: fund i uses the draws after those of funds 0, …, i − 1.
 */
export function simulateCohort(seed: number, params: BerkGreenParams, funds: number, periods: number): FundPath[] {
  requireOpens(params, 'simulateCohort');
  requirePeriods(periods, 'simulateCohort');
  if (!(Number.isSafeInteger(funds) && funds >= 0)) throw new RangeError('simulateCohort: funds must be a non-negative integer');
  const z = normalRng(seed);
  return Array.from({ length: funds }, () => drawFund(z, params, periods));
}
