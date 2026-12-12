/**
 * Chapter 61's widget economy and what DemandSystem draws from it, all through demandSystem.ts (Koijen & Yogo 2019):
 * threeInvestorDemo with the elastic trader's coefficient on log market equity, the market cleared by clearMarket,
 * each investor's demand curve for one asset, and a supply shock by supplyShock. Assets are numbered from 0 here
 * and from 1 in the widget and the prose.
 */
import {
  aggregateElasticity, clearMarket, DEFAULT_SEED, DEMO_BETA0, DEMO_SHOCK, demandWeights, simulateDemandEconomy, supplyShock,
  threeInvestorDemo, type DemandEconomy,
} from '../../lib/finance/demandSystem';

/** The demo's investors, in threeInvestorDemo's order: universes of assets 1–5, 4–8 and all eight. */
export const INVESTORS = ['Elastic trader', 'Stock picker', 'Broad fund'] as const;
/** The elastic trader's ξ_0: below 1 (Assumption 2); at −0.5 its demand is more than unit elastic. */
export const XI0_RANGE = { min: -0.5, max: 0.95, step: 0.05 };
/** The float shock in log shares: 0.1 is about 10.5% more shares to hold, −0.1 about 9.5% fewer. */
export const SHOCK_RANGE = { min: -0.2, max: 0.2, step: 0.02 };
export const DEMAND_DEFAULTS = { xi0: DEMO_BETA0[0], shock: DEMO_SHOCK.shock, asset: DEMO_SHOCK.asset, seed: DEFAULT_SEED };
/** Half-width of the price grid of a demand curve, in log points around the clearing price. */
const CURVE_SPAN = 0.8;
const CURVE_POINTS = 41;

/**
 * The widget's economy. At DEFAULT_SEED it is threeInvestorDemo with the elastic trader's ξ_0 = xi0, whose draws are
 * fixed at that seed. Another seed keeps the assets, wealth, universes and intercepts and redraws only latent
 * demand, with threeInvestorDemo's law exp(0.4e − 0.08), from simulateDemandEconomy's own draws for that seed (three
 * broad investors, σ = 0.4, no common part). The intercepts do not depend on latent demand, so they stay valid.
 */
export function demandEconomy(xi0: number, seed: number): DemandEconomy {
  const economy = threeInvestorDemo([xi0, DEMO_BETA0[1], DEMO_BETA0[2]]);
  if (seed === DEFAULT_SEED) return economy;
  const draws = simulateDemandEconomy(seed, {
    assets: economy.supply.length, characteristics: 1, narrow: 0, broad: INVESTORS.length, indexShare: 0, latentSd: 0.4, latentCommon: 0,
  });
  return { ...economy, investors: economy.investors.map((inv, i) => ({ ...inv, latent: draws.investors[i].latent })) };
}

/** Log shares held of `asset` by each investor (null outside its universe) and by all, at the given log prices. */
export function sharesHeld(economy: DemandEconomy, prices: readonly number[], asset: number) {
  const me = prices.map((p, n) => p + economy.supply[n]);
  const money = economy.investors.map((inv) => inv.wealth * demandWeights(inv, me, economy.characteristics, inv.latent, inv.universe).weights[asset]);
  const total = money.reduce((sum, value) => sum + value, 0);
  return {
    each: money.map((value) => (value > 0 ? Math.log(value) - prices[asset] : null)),
    all: Math.log(total) - prices[asset],
    /** Each investor's share of the asset's market equity. */
    share: money.map((value) => value / total),
  };
}

export interface DemandView {
  /** Steps clearMarket takes from its default start. */
  steps: number;
  before: number[];
  after: number[];
  change: number[];
  elasticityOnly: number[];
  /** Own-price aggregate elasticity of the shocked asset before the shock. */
  elasticity: number;
  /** Each investor's share of the shocked asset before the shock. */
  holdings: number[];
  /** Log shares outstanding of the shocked asset. */
  supply: number;
  /** Demand curves of the shocked asset, other prices at their clearing values: [log shares held, log price]. */
  curves: { each: ([number, number][] | null)[]; all: [number, number][] };
}

/** Everything the widget shows for one setting of its controls. */
export function demandView(xi0: number, seed: number, asset: number, shock: number): DemandView {
  const economy = demandEconomy(xi0, seed);
  const { iterations } = clearMarket(economy);
  const { before, after, change, elasticityOnly } = supplyShock(economy, asset, shock);
  const grid = Array.from({ length: CURVE_POINTS }, (_, k) => before[asset] - CURVE_SPAN + (2 * CURVE_SPAN * k) / (CURVE_POINTS - 1));
  const held = grid.map((p) => sharesHeld(economy, before.map((value, n) => (n === asset ? p : value)), asset));
  return {
    steps: iterations, before, after, change, elasticityOnly,
    elasticity: aggregateElasticity(economy, before).diagonal[asset],
    holdings: sharesHeld(economy, before, asset).share,
    supply: economy.supply[asset],
    curves: {
      each: economy.investors.map((inv, i) => (inv.universe[asset] ? held.map((h, k) => [h.each[i]!, grid[k]] as [number, number]) : null)),
      all: held.map((h, k) => [h.all, grid[k]]),
    },
  };
}
