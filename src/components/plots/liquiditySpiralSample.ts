/**
 * Chapter 59 helpers for LiquiditySpiral and tests/chapter59-numbers.test.ts. Every number comes from
 * liquiditySpirals.ts: margins from varMargin, the two demand curves from speculatorDemand and customerDemand, the
 * equilibria from equilibria and the spiral terms from spiralDecomposition. Prices, margins and wealth are in the units
 * of Brunnermeier & Pedersen's numerical example; positions are in shares.
 */
import {
  customerDemand, equilibria, speculatorDemand, spiralDecomposition, spiralExample, varMargin,
  type Financiers, type Margins, type SpiralDecomposition, type SpiralEquilibrium, type SpiralMarket,
} from '../../lib/finance/liquiditySpirals';

/** Price axis of the plot; every equilibrium on the sliders' ranges lies inside it. */
export const PRICE_RANGE: [number, number] = [-40, 200];
/** Quantity axis of the plot, in shares. */
export const QUANTITY_RANGE: [number, number] = [-80, 80];
/** Most loops the step button shows before it starts again. */
export const MAX_LOOPS = 8;
const PRICE_GRID = Array.from({ length: 401 }, (_, i) => PRICE_RANGE[0] + (i * (PRICE_RANGE[1] - PRICE_RANGE[0])) / 400);

export interface SpiralInputs {
  /** η_1, the speculators' wealth shock in dollars. */
  eta1: number;
  /** θ, the ARCH loading of volatility on the last absolute change. */
  theta: number;
  /** Δv_1, the fundamental shock. */
  dv1: number;
  financiers: Financiers;
  /** x_0, the speculators' position carried from time 0, in shares. */
  x0: number;
}

export const SPIRAL_DEFAULTS: SpiralInputs = {
  eta1: spiralExample.eta1, theta: spiralExample.theta, dv1: spiralExample.dv1, financiers: spiralExample.financiers,
  x0: spiralExample.x0,
};

/** The numerical example of pdf p. 23 with the widget's inputs in place of its own. */
export function spiralMarket(inputs: SpiralInputs): SpiralMarket {
  return { ...spiralExample, ...inputs };
}

export interface SpiralPicture {
  market: SpiralMarket;
  /** v_1 = v_0 + Δv_1. */
  v1: number;
  /** The right and left edges of the margin "star", x = W_1/m⁺_1 and x = −W_1/m⁻_1, over the price grid. */
  starLong: [number, number][];
  starShort: [number, number][];
  /** The speculators' demand x_1 below and above v_1, and its flat piece at P_1 = v_1. */
  demandBelow: [number, number][];
  demandAbove: [number, number][];
  demandAtValue: [number, number];
  /** The customers' supply, the negative of their demand. */
  supply: [number, number][];
  equilibria: SpiralEquilibrium[];
  /** The most liquid stable equilibrium, where the readout sits, or null when there is none. */
  chosen: SpiralEquilibrium | null;
  /** Margins at the chosen equilibrium. */
  margins: Margins | null;
  /** The parts of ∂P_1/∂η_1 at the chosen equilibrium; null at perfect liquidity. */
  decomposition: SpiralDecomposition | null;
}

/**
 * The two edges of the star at price P_1, x = W_1/m⁺_1 and x = −W_1/m⁻_1. The library does not export W_1, so we read
 * it off speculatorDemand at P_1 = v_1, where the position spans the whole budget: the same market with uninformed
 * margins and v_1 = P_1 (v_0 = P_1, Δv_1 = 0) holds up to W_1/m with m = varMargin > 0 (uninformed margins depend on
 * neither v_0 nor Δv_1, and neither does W_1). A zero informed margin gives an infinite edge, which the plot clamps.
 */
function starEdges(p: number, market: SpiralMarket): [number, number] {
  const probe: SpiralMarket = { ...market, financiers: 'uninformed', v0: p, dv1: 0 };
  const wealth = speculatorDemand(p, probe).high * varMargin(p, probe).long;
  const { long, short } = varMargin(p, market);
  return [wealth / long, -wealth / short];
}

/** Everything LiquiditySpiral draws and reads out, for one setting of the inputs. */
export function spiralPicture(inputs: SpiralInputs): SpiralPicture {
  const market = spiralMarket(inputs);
  const v1 = market.v0 + market.dv1;
  const below = PRICE_GRID.filter((p) => p < v1);
  const above = PRICE_GRID.filter((p) => p > v1);
  const at = speculatorDemand(v1, market);
  const edges = PRICE_GRID.map((p) => starEdges(p, market));
  const all = equilibria(market);
  const stable = all.filter((e) => e.stable);
  const chosen = stable.length ? stable[stable.length - 1] : null;
  let decomposition: SpiralDecomposition | null = null;
  if (chosen && !chosen.perfectLiquidity && Number.isFinite(chosen.shadowCost) && Number.isFinite(chosen.position)) {
    const kink = market.financiers === 'uninformed' && market.theta > 0 && chosen.price === market.p0;
    if (!kink) decomposition = spiralDecomposition(market, chosen.price);
  }
  return {
    market,
    v1,
    starLong: edges.map(([long], i) => [long, PRICE_GRID[i]]),
    starShort: edges.map(([, short], i) => [short, PRICE_GRID[i]]),
    demandBelow: below.map((p) => [speculatorDemand(p, market).low, p]),
    demandAbove: above.map((p) => [speculatorDemand(p, market).low, p]),
    demandAtValue: [at.low, at.high],
    supply: PRICE_GRID.map((p) => [-customerDemand(p, market), p]),
    equilibria: all,
    chosen,
    margins: chosen ? varMargin(chosen.price, market) : null,
    decomposition,
  };
}

/** Partial sums of the loop series: after n loops, direct·(1 + g + … + gⁿ), for n = 0, …, MAX_LOOPS. */
export function loopSums(decomposition: SpiralDecomposition): number[] {
  const sums: number[] = [];
  let sum = 0;
  for (const term of decomposition.loops.slice(0, MAX_LOOPS + 1)) {
    sum += term;
    sums.push(sum);
  }
  return sums;
}
