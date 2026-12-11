/**
 * Margin-constrained speculators and liquidity spirals (Part XVI, Chapter 59): the time-1 market of Brunnermeier &
 * Pedersen, with customers who arrive one by one, risk-neutral speculators whose positions must fit inside a margin
 * budget, and financiers who set margins by a value-at-risk rule.
 *
 * Notation (docs/STYLE_GUIDE.md §3, Part XVI): P_t is the price (the paper's p_t), x^±_t are the speculators' long and short positions, m^±_t the dollar
 * margins, W_t speculator capital, Z_t the customers' total shock, v_t the fundamental, Λ_t = P_t − v_t illiquidity,
 * σ and θ the ARCH parameters, π the VaR probability, η_t the wealth shock and φ_1 the shadow cost of capital.
 *
 * Units: prices, the fundamental, margins and wealth are in the paper's units (dollars of its numerical example);
 * positions and Z_1 are in shares. The risk-free rate is zero.
 *
 * Reading: Brunnermeier & Pedersen (2009, Review of Financial Studies), NBER working paper 12939 (February 2007),
 * cited by its pdf pages (printed page = pdf page − 2). The funding constraint x⁺m⁺ + x⁻m⁻ ≤ W, eq. (1), pdf pp. 11
 * and 16; the ARCH fundamental, eqs. (2)–(3), pdf pp. 15–16; customers, eq. (4), pdf p. 16; speculators' wealth,
 * eq. (5), and VaR margins, eqs. (6)–(7), pdf p. 17; illiquidity, eq. (8), and the equilibrium, pdf p. 18; customer
 * demand, eq. (12), and the shadow cost, eq. (14), pdf p. 19; informed margins, eqs. (16)–(21) and Proposition 1,
 * pdf pp. 20–21; uninformed margins, eq. (22) and Proposition 2, pdf p. 22; stability, Proposition 3 and the
 * numerical example, pdf p. 23; Figure 2, pdf pp. 24–25; Figure 3, pdf pp. 25–26; Proposition 4 and eqs. (23)–(24),
 * pdf pp. 27–28.
 *
 * Which σ_2 reproduces Figure 2. Customers know the fundamental, so their time-1 demand uses σ_2 = σ + θ|Δv_1|,
 * eqs. (3) and (12). The example gives v_1 = 120 and P_0 = 130 but not v_0 (pdf p. 23). Reading v_0 = P_0 = 130
 * gives Δv_1 = −10 and σ_2 = 8, and then the illiquid equilibria are 116.48 (stable) and 118.19 (unstable). Reading
 * v_0 = 140 gives Δv_1 = −20 and σ_2 = 11, and then the illiquid stable equilibrium is 86.53, the paper's "about 86.5"
 * (pdf p. 25). Figure 3, Panel B, settles it: the perfect-liquidity branch passes P_1 = 140 at Δv = 0 and P_1 = 120
 * at Δv = −20 (pdf p. 26), so v_0 = 140, and the time-0 price sits 10 below the fundamental. spiralExample uses this
 * reading. Figure 3, Panel A, draws the perfect-liquidity branch at 120, so it too has Δv_1 = −20, although the text
 * says Δv_1 = −5 (pdf p. 25).
 */
import { bisection } from '../math/rootFind';
import { invCdf } from '../math/normal';

/** Who sets the margins: financiers who see the fundamental (eqs. (20)–(21)) or only prices (eq. (22), a → 0). */
export type Financiers = 'informed' | 'uninformed';

/** The time-1 market with one asset (J = 1). */
export interface SpiralMarket {
  /** σ > 0, the base volatility of the fundamental, eq. (3). */
  sigma: number;
  /** θ ≥ 0, the ARCH loading of volatility on the last absolute change, eq. (3). */
  theta: number;
  /** π in (0, 1), the probability that a price move exceeds the margin, eqs. (6)–(7). */
  pi: number;
  /** P_0, the time-0 price. */
  p0: number;
  /** v_0, the time-0 fundamental. */
  v0: number;
  /** Δv_1, the fundamental shock, so v_1 = v_0 + Δv_1. */
  dv1: number;
  /** Z_1 = z_0 + z_1, the shares the two customers present at time 1 will receive at time 3. */
  Z1: number;
  /** γ > 0, the customers' absolute risk aversion. */
  gamma: number;
  /** x_0, the speculators' position carried from time 0 (shares, positive for long). */
  x0: number;
  /** W_0, the speculators' cash wealth before marking to market and the shock η_1. */
  W0: number;
  /** η_1, the shock to speculator wealth from other activities, eq. (5). */
  eta1: number;
  financiers: Financiers;
}

/**
 * The numerical example of pdf p. 23 under the reading that reproduces Figure 2: σ = 5, θ = 0.3, π = 1%, P_0 = 130,
 * v_0 = 140 and Δv_1 = −20 (so v_1 = 120 and σ_2 = 11), Z_1 = 40, γ = 0.025, x_0 = 0, W_1 = 750 and η_1 = 0,
 * with uninformed financiers.
 */
export const spiralExample: SpiralMarket = {
  sigma: 5, theta: 0.3, pi: 0.01, p0: 130, v0: 140, dv1: -20, Z1: 40, gamma: 0.025, x0: 0, W0: 750, eta1: 0,
  financiers: 'uninformed',
};

export interface Margins {
  /** m⁺_1, the dollar margin per share held long. */
  long: number;
  /** m⁻_1, the dollar margin per share held short. */
  short: number;
}

export interface PositionRange {
  /** Smallest optimal position x_1 (shares). */
  low: number;
  /** Largest optimal position x_1 (shares); equal to low except at P_1 = v_1, where any feasible x_1 is optimal. */
  high: number;
}

export interface SpiralEquilibrium {
  /** P_1, in the paper's units. */
  price: number;
  /** Λ_1 = P_1 − v_1, eq. (8). */
  illiquidity: number;
  /** x_1, the speculators' position, which equals the customers' net supply (shares). */
  position: number;
  /** As the paper defines it (pdf p. 23): excess demand is positive just below the price and negative just above. */
  stable: boolean;
  /** P_1 = v_1. */
  perfectLiquidity: boolean;
  /** φ_1 = 1 + the larger of (v_1 − P_1)/m⁺_1 and (P_1 − v_1)/m⁻_1, eq. (14): 1 at perfect liquidity;
   * NaN when the speculators are bankrupt, W_1 ≤ 0, where the paper sets it to ϕ_1 (pdf p. 19). */
  shadowCost: number;
}

export interface EquilibriumScan {
  /** Lowest price scanned; default v_1 − 200. */
  pMin?: number;
  /** Highest price scanned; default v_1 + 200. */
  pMax?: number;
  /** Grid intervals on each side of v_1; default 2000. */
  steps?: number;
}

export interface PriceCorrespondencePoint {
  /** The value of the shock, η_1 or Δv_1. */
  value: number;
  equilibria: SpiralEquilibrium[];
}

export interface SpiralDecomposition {
  /** ∂P_1/∂η_1 from eq. (23) (long, Z_1, x_1 > 0) or eq. (24) (short, Z_1, x_1 < 0), per unit of wealth. */
  total: number;
  /** ±γσ_2²/(2m^±_1): the price effect with constant margins and no inventory (pdf p. 28). */
  direct: number;
  /** direct/(1 − g_m) − direct: what changing margins add on their own. */
  marginSpiral: number;
  /** direct/(1 − g_x) − direct: what losses on the existing position add on their own. */
  lossSpiral: number;
  /** total − direct − marginSpiral − lossSpiral: the two spirals together exceed the sum of each alone (pdf p. 29). */
  interaction: number;
  /** g_m = −(∂m^±_1/∂P_1)x_1·γσ_2²/(2m^±_1), the margin loop gain. */
  marginGain: number;
  /** g_x = ±x_0·γσ_2²/(2m^±_1), the loss loop gain. */
  lossGain: number;
  /** The loops of Figure 4, direct·(g_m + g_x)^n for n = 0, 1, …, until a term falls below 1e-15 of the total;
   * empty when |g_m + g_x| ≥ 1 and the series diverges although the closed form holds. */
  loops: number[];
}

function validate(market: SpiralMarket, name: string): void {
  const { sigma, theta, pi, gamma } = market;
  if (!(sigma > 0) || !(theta >= 0) || !(gamma > 0) || !Number.isFinite(sigma + theta + gamma)) {
    throw new RangeError(`${name}: needs σ > 0, θ ≥ 0 and γ > 0`);
  }
  if (!(pi > 0 && pi < 1)) throw new RangeError(`${name}: π must lie in (0, 1)`);
  const rest = [market.p0, market.v0, market.dv1, market.Z1, market.x0, market.W0, market.eta1];
  if (!rest.every(Number.isFinite)) throw new RangeError(`${name}: every price, shock and wealth must be finite`);
}

function v1Of(market: SpiralMarket): number {
  return market.v0 + market.dv1;
}

/** σ_2 = σ + θ|Δv_1|, eq. (3): the volatility customers face from time 1 to 2. */
function sigma2Of(market: SpiralMarket): number {
  return market.sigma + market.theta * Math.abs(market.dv1);
}

/** W_1 = W_0 + (P_1 − P_0)x_0 + η_1, eq. (5): the existing position makes the loss effect. */
function wealthAt(p: number, market: SpiralMarket): number {
  return market.W0 + (p - market.p0) * market.x0 + market.eta1;
}

/**
 * Margins at time 1 when the price is P_1, in the paper's units (dollars per share).
 * Informed financiers know v_1 and that P_2 = v_2, so the VaR rule (6)–(7) gives eqs. (20)–(21):
 * m^±_1 = max{Φ⁻¹(1 − π)σ_2 ± Λ_1, 0} with σ_2 = σ + θ|Δv_1| and Λ_1 = P_1 − v_1: illiquidity lowers the margin of
 * the speculator who buys low or sells high (Proposition 1). Uninformed financiers see only prices and, as the prior
 * probability a of a liquidity shock goes to 0, set eq. (22): m_1 = Φ⁻¹(1 − π)(σ + θ|ΔP_1|) on both sides, so a
 * price move raises the margin (Proposition 2). At π = 1%, Φ⁻¹(0.99) = 2.326.
 */
export function varMargin(p: number, market: SpiralMarket): Margins {
  validate(market, 'varMargin');
  if (!Number.isFinite(p)) throw new RangeError('varMargin: P_1 must be finite');
  const z = invCdf(1 - market.pi);
  if (market.financiers === 'uninformed') {
    const m = z * (market.sigma + market.theta * Math.abs(p - market.p0));
    return { long: m, short: m };
  }
  const base = z * sigma2Of(market);
  const illiquidity = p - v1Of(market);
  return { long: Math.max(base + illiquidity, 0), short: Math.max(base - illiquidity, 0) };
}

/**
 * The time-1 demand of the customers present, in shares: by eq. (12) each demands (v_1 − P_1)/(γσ_2²) less his own
 * shock, so customers 0 and 1 together demand 2(v_1 − P_1)/(γσ_2²) − Z_1. Prices in the paper's units. Customer 2 arrives at time 2
 * (pdf p. 19), so two customers are present whenever arrival is sequential.
 */
export function customerDemand(p: number, market: SpiralMarket): number {
  validate(market, 'customerDemand');
  if (!Number.isFinite(p)) throw new RangeError('customerDemand: P_1 must be finite');
  const s2 = sigma2Of(market);
  return (2 * (v1Of(market) - p)) / (market.gamma * s2 * s2) - market.Z1;
}

/** x_1 on one side of v_1: all capital in margin, W_1/m⁺ long (side 1) or −W_1/m⁻ short (side −1); 0 when bankrupt. */
function branchPosition(p: number, market: SpiralMarket, side: 1 | -1): number {
  const wealth = wealthAt(p, market);
  if (wealth <= 0) return 0;
  const { long, short } = varMargin(p, market);
  return side === 1 ? wealth / long : -wealth / short;
}

/**
 * The risk-neutral speculators' optimal time-1 position at price P_1, in shares, as a range. Below v_1 the expected
 * profit per dollar of margin, (v_1 − P_1)/m⁺_1, is positive, so they put all capital in margin and hold
 * x_1 = W_1/m⁺_1; above v_1 they short −W_1/m⁻_1 (eq. (14) and pdf p. 19). At P_1 = v_1 they are indifferent between
 * every position inside the constraint, [−W_1/m⁻_1, W_1/m⁺_1]. Wealth is W_1 = W_0 + (P_1 − P_0)x_0 + η_1, eq. (5),
 * so an existing position makes the loss effect; with W_1 ≤ 0 they must hold nothing (pdf p. 17). Wealth and prices
 * are in the paper's units. A zero margin (informed financiers, deep illiquidity) gives an infinite position.
 */
export function speculatorDemand(p: number, market: SpiralMarket): PositionRange {
  validate(market, 'speculatorDemand');
  if (!Number.isFinite(p)) throw new RangeError('speculatorDemand: P_1 must be finite');
  const v1 = v1Of(market);
  if (p < v1) {
    const x = branchPosition(p, market, 1);
    return { low: x, high: x };
  }
  if (p > v1) {
    const x = branchPosition(p, market, -1);
    return { low: x, high: x };
  }
  return { low: branchPosition(p, market, -1), high: branchPosition(p, market, 1) };
}

/**
 * Every time-1 equilibrium price, in the paper's units and in increasing order, each marked stable or unstable as
 * the paper defines it (pdf p. 23). Market clearing is x_1 + y^0_1 + y^1_1 = 0 (Definition 1, pdf p. 18).
 * Perfect liquidity, P_1 = v_1, is an equilibrium when the speculators can fund x_1 = Z_1, that is
 * −W_1/m⁻_1 ≤ Z_1 ≤ W_1/m⁺_1 at P_1 = v_1, and it is stable when both inequalities are strict. The illiquid
 * equilibria are the roots of excess demand on each side of v_1, found by scanning a grid and bisecting each sign
 * change; a root is stable when excess demand falls through zero.
 *
 * Limits of the scan: it looks only inside [pMin, pMax] (default v_1 ± 200), and two roots closer than one grid step
 * ((v_1 − pMin)/steps, 0.1 by default) or a root where excess demand touches zero without crossing are missed.
 */
export function equilibria(market: SpiralMarket, scan: EquilibriumScan = {}): SpiralEquilibrium[] {
  validate(market, 'equilibria');
  const v1 = v1Of(market);
  const { pMin = v1 - 200, pMax = v1 + 200, steps = 2000 } = scan;
  if (!(pMin < v1 && v1 < pMax) || !Number.isInteger(steps) || steps < 1) {
    throw new RangeError('equilibria: needs pMin < v_1 < pMax and a positive integer number of steps');
  }
  const found: SpiralEquilibrium[] = [];
  const sides: [1 | -1, number, number][] = [[1, pMin, v1], [-1, v1, pMax]];
  for (const [side, from, to] of sides) {
    // Excess demand on one branch, extended continuously to v_1 itself.
    const excess = (p: number) => branchPosition(p, market, side) + customerDemand(p, market);
    const h = (to - from) / steps;
    let left = from;
    let fLeft = excess(left);
    for (let i = 1; i <= steps; i++) {
      const right = i === steps ? to : from + i * h;
      const fRight = excess(right);
      if (fLeft * fRight < 0 || (fRight === 0 && right !== v1)) {
        const price = bisection(excess, left, right);
        // A root at v_1 itself is the edge of perfect liquidity, which is handled below.
        if (Math.abs(price - v1) > 1e-9 * Math.max(1, Math.abs(v1))) {
          const position = branchPosition(price, market, side);
          const stable = fLeft > 0 || (fLeft === 0 && fRight < 0);
          const { long, short } = varMargin(price, market);
          const shadowCost = wealthAt(price, market) <= 0 ? NaN : 1 + Math.max((v1 - price) / long, (price - v1) / short);
          found.push({ price, illiquidity: price - v1, position, stable, perfectLiquidity: false, shadowCost });
        }
      }
      left = right;
      fLeft = fRight;
    }
  }
  const { low, high } = speculatorDemand(v1, market);
  if (low <= market.Z1 && market.Z1 <= high) {
    const stable = (low < market.Z1 && market.Z1 < high) || (low === 0 && high === 0);
    found.push({ price: v1, illiquidity: 0, position: market.Z1, stable, perfectLiquidity: true, shadowCost: 1 });
  }
  return found.sort((a, b) => a.price - b.price);
}

/**
 * The equilibrium prices over a grid of one exogenous shock, η_1 or Δv_1, every other input held at market's values,
 * as Figure 3 draws them (pdf pp. 25–26): Panel A over η_1, Panel B over Δv_1 (which moves v_1 = v_0 + Δv_1 and
 * σ_2 together). The correspondence jumps where the perfect-liquidity equilibrium vanishes. Same scan and limits as
 * equilibria.
 */
export function priceCorrespondence(
  market: SpiralMarket, shock: 'eta1' | 'dv1', grid: readonly number[], scan: EquilibriumScan = {},
): PriceCorrespondencePoint[] {
  if (shock !== 'eta1' && shock !== 'dv1') throw new RangeError('priceCorrespondence: shock must be eta1 or dv1');
  if (!grid.every(Number.isFinite)) throw new RangeError('priceCorrespondence: the grid must be finite');
  return grid.map((value) => ({ value, equilibria: equilibria({ ...market, [shock]: value }, scan) }));
}

/**
 * The sensitivity ∂P_1/∂η_1 at an illiquid equilibrium P_1, per unit of wealth, split as Proposition 4 does
 * (pdf pp. 27–28). Differentiating the clearing condition ±W_1/m^±_1 + 2(v_1 − P_1)/(γσ_2²) − Z_1 = 0 in η_1 gives
 * eq. (23) for Z_1, x_1 > 0 and eq. (24) for Z_1, x_1 < 0, which we write with loop gains:
 *   ∂P_1/∂η_1 = direct/(1 − g_m − g_x),  direct = ±γσ_2²/(2m^±_1),
 *   g_m = −(∂m^±_1/∂P_1)x_1·γσ_2²/(2m^±_1),  g_x = ±x_0·γσ_2²/(2m^±_1).
 * The paper's k and l are 2m^±_1/(γσ_2²) and k(g_m + g_x). With 1/(1 − g) = Σ_n g^n, each term is one loop around
 * Figure 4. g_m is the margin spiral (zero when θ = 0 with uninformed financiers) and g_x the loss spiral (zero when
 * x_0 = 0). The margin slope ∂m^±_1/∂P_1 is Φ⁻¹(1 − π)θ·sign(P_1 − P_0) for uninformed financiers, and ±1 (0 where
 * the margin is floored at zero) for informed ones. Prices and wealth in the paper's units.
 */
export function spiralDecomposition(market: SpiralMarket, p: number): SpiralDecomposition {
  validate(market, 'spiralDecomposition');
  const v1 = v1Of(market);
  if (!Number.isFinite(p) || p === v1) throw new RangeError('spiralDecomposition: needs an illiquid price P_1 ≠ v_1');
  if (market.financiers === 'uninformed' && market.theta > 0 && p === market.p0) {
    throw new RangeError('spiralDecomposition: the uninformed margin has a kink at P_1 = P_0');
  }
  const side: 1 | -1 = p < v1 ? 1 : -1;
  const x1 = branchPosition(p, market, side);
  const excess = x1 + customerDemand(p, market);
  if (Math.abs(excess) > 1e-6 * Math.max(1, Math.abs(market.Z1))) {
    throw new RangeError('spiralDecomposition: P_1 is not an equilibrium price');
  }
  if (wealthAt(p, market) <= 0) throw new RangeError('spiralDecomposition: speculators are bankrupt at P_1');
  const margins = varMargin(p, market);
  const margin = side === 1 ? margins.long : margins.short;
  const z = invCdf(1 - market.pi);
  let slope: number;
  if (market.financiers === 'uninformed') slope = z * market.theta * Math.sign(p - market.p0);
  else slope = margin > 0 ? side : 0;
  const s2 = sigma2Of(market);
  const impact = (market.gamma * s2 * s2) / (2 * margin);
  const marginGain = -slope * x1 * impact;
  const lossGain = side * market.x0 * impact;
  const gain = marginGain + lossGain;
  const direct = side * impact;
  const total = direct / (1 - gain);
  const marginSpiral = direct / (1 - marginGain) - direct;
  const lossSpiral = direct / (1 - lossGain) - direct;
  const loops: number[] = [];
  // Cap the loops: at a gain of 0.99 the terms fall below 1e-15 of the total after about 3,400 loops.
  if (Math.abs(gain) < 1) {
    for (let term = direct; loops.length < 10000; term *= gain) {
      loops.push(term);
      if (Math.abs(term) < 1e-15 * Math.abs(total)) break;
    }
  }
  return {
    total, direct, marginSpiral, lossSpiral, interaction: total - direct - marginSpiral - lossSpiral, marginGain, lossGain,
    loops,
  };
}
