/**
 * Every number in the prose of chapter 61, recomputed through demandSystem.ts, directly or through the widget's
 * helpers in demandSystemSample.ts. The widget economy is threeInvestorDemo at DEFAULT_SEED (61); the estimates use
 * simulateDemandEconomy(61, ESTIMATION_OPTIONS) and the variance decomposition simulateDemandPanel(61). Assets are
 * numbered from 0 here and from 1 in the prose. Numbers the chapter quotes from Koijen & Yogo (2019) (68%, 67 stocks,
 * \$100 million, 4.05, fewer than 100 steps, 26%, 0.64% and 0.22%, Table 3) are citations, as are page and equation
 * numbers, and are not recomputed here.
 */
import { describe, expect, test } from 'vitest';
import {
  aggregateElasticity, clearMarket, coliquidity, DEFAULT_SEED, demandElasticity, demandWeights, ESTIMATION_INVESTOR,
  ESTIMATION_OPTIONS, estimateDemand, instrument, simulateDemandEconomy, simulateDemandPanel, supplyShock, threeInvestorDemo,
  varianceDecomposition,
} from '../src/lib/finance/demandSystem';
import { DEMAND_DEFAULTS, demandEconomy, demandView, sharesHeld } from '../src/components/plots/demandSystemSample';

const f = (v: number, digits = 3) => v.toFixed(digits);
const pct = (v: number, digits = 1) => (v * 100).toFixed(digits);
const demo = threeInvestorDemo();
const cleared = clearMarket(demo);
const view = demandView(DEMAND_DEFAULTS.xi0, DEFAULT_SEED, 0, 0.1);

describe('chapter 61 prose numbers: the widget economy, seed 61', () => {
  test('the widget defaults are the demo: seed 61, ξ_0 = 0.3, a shock of 0.1 to asset 1, and the demo itself', () => {
    expect(DEMAND_DEFAULTS).toEqual({ xi0: 0.3, shock: 0.1, asset: 0, seed: 61 });
    expect(demandEconomy(0.3, DEFAULT_SEED)).toEqual(demo);
    expect(demo.investors.map((inv) => inv.wealth)).toEqual([30, 30, 40]);
    expect(demo.investors.map((inv) => inv.universe.flatMap((held, n) => (held ? [n + 1] : [])))).toEqual([
      [1, 2, 3, 4, 5], [4, 5, 6, 7, 8], [1, 2, 3, 4, 5, 6, 7, 8],
    ]);
  });

  test('a float shock of 0.1 is 10.5% more shares; asset 1 falls by 0.175 in logs, about 16%', () => {
    expect(pct(Math.exp(0.1) - 1)).toBe('10.5');
    const shock = supplyShock(demo, 0, 0.1);
    expect(f(shock.change[0])).toBe('-0.175');
    expect(pct(1 - Math.exp(shock.change[0]), 0)).toBe('16');
    expect(view.change).toEqual(shock.change);
  });

  test('every ξ_0 = 0 gives exactly 0.100; every ξ_0 = 0.8 gives 0.492', () => {
    expect(f(supplyShock(threeInvestorDemo([0, 0, 0]), 0, 0.1).change[0])).toBe('-0.100');
    expect(f(supplyShock(threeInvestorDemo([0.8, 0.8, 0.8]), 0, 0.1).change[0])).toBe('-0.492');
  });

  test('asset 1: held 62.5% by the trader (elasticity 0.724) and 37.5% by the fund (0.325); aggregate 0.575', () => {
    const me = cleared.prices.map((p, n) => p + demo.supply[n]);
    const money = demo.investors.map((inv) => inv.wealth * demandWeights(inv, me, demo.characteristics, inv.latent, inv.universe).weights[0]);
    const total = money.reduce((sum, value) => sum + value, 0);
    expect(money.map((value) => pct(value / total))).toEqual(['62.5', '0.0', '37.5']);
    expect(sharesHeld(demo, cleared.prices, 0).share).toEqual(money.map((value) => value / total));
    expect(view.holdings).toEqual(money.map((value) => value / total));
    expect(f(demandElasticity(demo, cleared.prices, 0).diagonal[0])).toBe('0.724');
    expect(f(demandElasticity(demo, cleared.prices, 2).diagonal[0])).toBe('0.325');
    const E = aggregateElasticity(demo, cleared.prices).diagonal;
    expect(f(E[0])).toBe('0.575');
    expect(f(view.elasticity)).toBe('0.575');
    // The holdings-weighted average of the individual elasticities is the aggregate one.
    const each = [demandElasticity(demo, cleared.prices, 0).diagonal[0], demandElasticity(demo, cleared.prices, 2).diagonal[0]];
    expect(Math.abs((money[0] * each[0] + money[2] * each[1]) / total - E[0])).toBeLessThan(1e-12);
  });

  test('the eight aggregate elasticities run from 0.428 to 0.599, about one half', () => {
    const E = aggregateElasticity(demo, cleared.prices).diagonal;
    expect([f(Math.min(...E)), f(Math.max(...E))]).toEqual(['0.428', '0.599']);
  });

  test('the demo clears in 53 steps', () => {
    expect(cleared.iterations).toBe(53);
    expect(view.steps).toBe(53);
  });

  test('the slope of the widget\'s aggregate curve at the clearing price is the aggregate elasticity', () => {
    const { all } = view.curves;
    const mid = (all.length - 1) / 2;
    const slope = -(all[mid + 1][0] - all[mid - 1][0]) / (all[mid + 1][1] - all[mid - 1][1]);
    expect(Math.abs(slope - view.elasticity)).toBeLessThan(1e-3);
    expect(Math.abs(all[mid][0] - demo.supply[0])).toBeLessThan(1e-10);
  });

  test('the trader\'s instrument: log(40/9) = 1.492 for asset 1, log(30/6 + 40/9) = 2.245 for asset 4', () => {
    const iv = instrument(demo, 0);
    expect([f(iv[0]), f(Math.log(40 / 9))]).toEqual(['1.492', '1.492']);
    expect([f(iv[3]), f(Math.log(30 / 6 + 40 / 9))]).toEqual(['2.245', '2.245']);
  });

  test('aggregate coliquidity: its diagonal runs from 1.59 to 2.29, so 0.1 in log latent demand moves 0.16 to 0.23', () => {
    const C = coliquidity(demo, cleared.prices);
    const diagonal = C.map((row, n) => row[n]);
    expect([f(Math.min(...diagonal), 2), f(Math.max(...diagonal), 2)]).toEqual(['1.59', '2.29']);
    expect([f(0.1 * Math.min(...diagonal), 2), f(0.1 * Math.max(...diagonal), 2)]).toEqual(['0.16', '0.23']);
  });

  test('the own elasticity alone predicts −0.1/0.575 = −0.174 against the full −0.175', () => {
    const shock = supplyShock(demo, 0, 0.1);
    expect(f(shock.elasticityOnly[0])).toBe('-0.174');
    expect(f(-0.1 / aggregateElasticity(demo, cleared.prices).diagonal[0])).toBe('-0.174');
    expect(view.elasticityOnly).toEqual(shock.elasticityOnly);
  });
});

describe('chapter 61 prose numbers: the playground', () => {
  test('trader at 0.95: elasticity 0.219, fall 0.459, 120 steps; at −0.50: 1.071 and 0.093', () => {
    const high = demandView(0.95, DEFAULT_SEED, 0, 0.1);
    expect([f(high.elasticity), f(high.change[0]), high.steps]).toEqual(['0.219', '-0.459', 120]);
    const low = demandView(-0.5, DEFAULT_SEED, 0, 0.1);
    expect([f(low.elasticity), f(low.change[0])]).toEqual(['1.071', '-0.093']);
  });

  test('asset 8, which the trader may not hold, moves from 0.245 to 0.247 as ξ_0 goes from 0.3 to 0.95', () => {
    expect(demo.investors[0].universe[7]).toBe(false);
    expect(f(demandView(0.3, DEFAULT_SEED, 7, 0.1).change[7])).toBe('-0.245');
    expect(f(demandView(0.95, DEFAULT_SEED, 7, 0.1).change[7])).toBe('-0.247');
  });

  test('on new seeds, a more elastic trader always means a smaller fall of asset 1', () => {
    for (const seed of [62, 63, 64, 65, 66]) {
      const falls = [-0.5, 0.3, 0.95].map((xi0) => -demandView(xi0, seed, 0, 0.1).change[0]);
      expect(falls[0]).toBeLessThan(falls[1]);
      expect(falls[1]).toBeLessThan(falls[2]);
    }
  });
});

describe('chapter 61 prose numbers: estimation and the variance decomposition, seed 61', () => {
  test('1,500 assets, planted ξ_0 = 0.686: NLS 1.001 (0.045), GMM 0.701 (0.007), first-stage t 35.71, index check 1', () => {
    const economy = simulateDemandEconomy(DEFAULT_SEED, ESTIMATION_OPTIONS);
    expect(economy.supply.length).toBe(1500);
    expect(f(economy.investors[ESTIMATION_INVESTOR].beta0)).toBe('0.686');
    const sample = { economy, prices: clearMarket(economy).prices };
    const nls = estimateDemand(sample, ESTIMATION_INVESTOR, 'nls');
    const gmm = estimateDemand(sample, ESTIMATION_INVESTOR, 'gmm');
    expect([f(nls.coefficients[0]), f(nls.standardErrors[0])]).toEqual(['1.001', '0.045']);
    expect([f(gmm.coefficients[0]), f(gmm.standardErrors[0])]).toEqual(['0.701', '0.007']);
    expect(f(gmm.firstStageT, 2)).toBe('35.71');
    expect([f(nls.indexFund[0]), f(gmm.indexFund[0])]).toEqual(['1.000', '1.000']);
  });

  test('the decomposition on 40 assets: 0.4%, 4.4%, 2.6%, 5.7% and 86.9%', () => {
    const [before, after] = simulateDemandPanel(DEFAULT_SEED);
    expect(before.supply.length).toBe(40);
    const { shares } = varianceDecomposition(before, after);
    expect([shares.supply, shares.characteristics, shares.wealth, shares.coefficients, shares.latent].map((v) => pct(v)))
      .toEqual(['0.4', '4.4', '2.6', '5.7', '86.9']);
  });
});
