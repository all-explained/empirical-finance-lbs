import { beforeAll, describe, expect, it } from 'vitest';
import {
  DEFAULT_SEED, DEMO_BETA0, DEMO_SHOCK, ESTIMATION_INVESTOR, ESTIMATION_OPTIONS, TOTAL_WEALTH, aggregateElasticity,
  clearMarket, coliquidity, demandElasticity, demandWeights, estimateDemand, instrument, simulateDemandEconomy,
  simulateDemandPanel, supplyShock, threeInvestorDemo, varianceDecomposition,
  type DemandEconomy, type DemandEstimate,
} from './demandSystem';
import { inverse } from '../math/linalg';

function maxAbs(a: readonly number[], b: readonly number[]): number {
  return Math.max(...a.map((value, n) => Math.abs(value - b[n])));
}

/** f(p) − p of eq. (17), recomputed from demandWeights. */
function clearingGap(economy: DemandEconomy, prices: readonly number[]): number[] {
  const me = prices.map((p, n) => p + economy.supply[n]);
  return prices.map((p, n) => {
    const money = economy.investors.reduce((sum, inv) => sum
      + inv.wealth * demandWeights(inv, me, economy.characteristics, inv.latent, inv.universe).weights[n], 0);
    return Math.log(money) - economy.supply[n] - p;
  });
}

/** log shares held, q_i = log(A_i w_i) − p, or summed over investors, at the given prices. */
function logSharesHeld(economy: DemandEconomy, prices: readonly number[], investor?: number): number[] {
  const me = prices.map((p, n) => p + economy.supply[n]);
  return prices.map((p, n) => Math.log(economy.investors.reduce((sum, inv, i) => (investor === undefined || i === investor
    ? sum + inv.wealth * demandWeights(inv, me, economy.characteristics, inv.latent, inv.universe).weights[n] : sum), 0)) - p);
}

/** −∂q/∂p' by central differences, over the given assets. */
function numericElasticity(economy: DemandEconomy, prices: readonly number[], assets: readonly number[], investor?: number): number[][] {
  const h = 1e-5;
  const columns = assets.map((m) => {
    const up = [...prices];
    const down = [...prices];
    up[m] += h;
    down[m] -= h;
    const qUp = logSharesHeld(economy, up, investor);
    const qDown = logSharesHeld(economy, down, investor);
    return assets.map((n) => -(qUp[n] - qDown[n]) / (2 * h));
  });
  return assets.map((_, r) => columns.map((column) => column[r]));
}

/** Two index funds (eq. 13) over every asset of a five-asset market, and nothing else. */
function indexFundsOnly(supply: number[]): DemandEconomy {
  return {
    supply,
    characteristics: supply.map(() => []),
    investors: [
      { wealth: 60, beta0: 1, beta: [], intercept: Math.log(2), universe: supply.map(() => true), latent: supply.map(() => 1) },
      { wealth: 40, beta0: 1, beta: [], intercept: 0, universe: supply.map(() => true), latent: supply.map(() => 1) },
    ],
  };
}

describe('demandWeights', () => {
  it('matches eqs. (10)–(12) by hand on two assets', () => {
    // δ = (e^0, e^{0.5 log 4 + 1}) = (1, 2e), so w = (1, 2e)/(2 + 2e) and w(0) = 1/(2 + 2e).
    const { weights, outside } = demandWeights(
      { beta0: 0.5, beta: [1], intercept: 0 }, [0, Math.log(4)], [[0], [1]], [1, 1], [true, true],
    );
    const denominator = 2 + 2 * Math.E;
    expect(weights[0]).toBeCloseTo(1 / denominator, 14);
    expect(weights[1]).toBeCloseTo(2 * Math.E / denominator, 14);
    expect(outside).toBeCloseTo(1 / denominator, 14);
  });

  it('sums with the outside weight to 1 to 1e-12, with zeros outside the universe and at zero latent demand', () => {
    const economy = simulateDemandEconomy(DEFAULT_SEED);
    const prices = clearMarket(economy).prices;
    const me = prices.map((p, n) => p + economy.supply[n]);
    for (const inv of economy.investors) {
      const latent = inv.latent.map((value, n) => (n === 3 ? 0 : value));
      const { weights, outside } = demandWeights(inv, me, economy.characteristics, latent, inv.universe);
      expect(Math.abs(weights.reduce((sum, w) => sum + w, outside) - 1)).toBeLessThan(1e-12);
      weights.forEach((w, n) => expect(w === 0).toBe(!inv.universe[n] || n === 3));
    }
  });

  it('gives the index fund of eq. (13) market weights to 1e-12', () => {
    const me = [0.3, -1.2, 2.5, 0.8, 1.1];
    const intercept = -2;
    const fund = demandWeights({ beta0: 1, beta: [0], intercept }, me, me.map(() => [Math.PI]), me.map(() => 1), me.map(() => true));
    const total = me.reduce((sum, value) => sum + Math.exp(value), 0);
    fund.weights.forEach((w, n) => expect(Math.abs(w - Math.exp(me[n]) / (Math.exp(-intercept) + total))).toBeLessThan(1e-12));
    expect(Math.abs(fund.outside - Math.exp(-intercept) / (Math.exp(-intercept) + total))).toBeLessThan(1e-12);
    // A tilt on a characteristic that every asset shares only moves money between the inside and the outside asset.
    const tilted = demandWeights({ beta0: 1, beta: [0.7], intercept }, me, me.map(() => [Math.PI]), me.map(() => 1), me.map(() => true));
    tilted.weights.forEach((w, n) => expect(Math.abs(w / (1 - tilted.outside) - Math.exp(me[n]) / total)).toBeLessThan(1e-12));
  });

  it('rejects negative latent demand', () => {
    expect(() => demandWeights({ beta0: 0.5, beta: [], intercept: 0 }, [0, 0], [[], []], [1, -0.1], [true, true])).toThrow(RangeError);
  });
});

describe('demand elasticities', () => {
  const economy = simulateDemandEconomy(DEFAULT_SEED);
  const prices = clearMarket(economy).prices;

  it('eq. (14) equals a finite-difference −∂q_i/∂p′ to 1e-6, with diagonal 1 − β_0(1 − w)', () => {
    for (const i of [0, 4, economy.investors.length - 1]) {
      const { assets, matrix, diagonal } = demandElasticity(economy, prices, i);
      expect(assets.length).toBe(economy.investors[i].universe.filter(Boolean).length);
      const numeric = numericElasticity(economy, prices, assets, i);
      matrix.forEach((row, r) => expect(maxAbs(row, numeric[r])).toBeLessThan(1e-6));
      const inv = economy.investors[i];
      const me = prices.map((p, n) => p + economy.supply[n]);
      const { weights } = demandWeights(inv, me, economy.characteristics, inv.latent, inv.universe);
      diagonal.forEach((value, r) => expect(value).toBeCloseTo(1 - inv.beta0 * (1 - weights[assets[r]]), 14));
    }
  });

  it('gives the index fund (β_0 = 1) an own elasticity equal to its weight', () => {
    const fund = economy.investors.length - 1;
    const inv = economy.investors[fund];
    const me = prices.map((p, n) => p + economy.supply[n]);
    const { weights } = demandWeights(inv, me, economy.characteristics, inv.latent, inv.universe);
    demandElasticity(economy, prices, fund).diagonal.forEach((value, n) => expect(value).toBeCloseTo(weights[n], 14));
  });

  it('eq. (15) equals a finite-difference −∂q/∂p′ to 1e-6', () => {
    const { matrix } = aggregateElasticity(economy, prices);
    const numeric = numericElasticity(economy, prices, prices.map((_, n) => n));
    matrix.forEach((row, n) => expect(maxAbs(row, numeric[n])).toBeLessThan(1e-6));
  });

  it('has a positive diagonal when every β_0 < 1 (Assumption 2)', () => {
    const elastic = simulateDemandEconomy(7, { indexShare: 0, beta0Range: [0.5, 0.99] });
    expect(elastic.investors.every((inv) => inv.beta0 < 1)).toBe(true);
    const diagonal = aggregateElasticity(elastic, clearMarket(elastic).prices).diagonal;
    expect(Math.min(...diagonal)).toBeGreaterThan(0);
  });
});

describe('clearMarket', () => {
  const economy = simulateDemandEconomy(DEFAULT_SEED);

  it('meets eq. (17) to 1e-10 from three starting prices, and they agree', () => {
    const starts = [undefined, economy.supply.map((s) => -s), economy.supply.map((_, n) => 3 * Math.sin(n))];
    const solutions = starts.map((start) => clearMarket(economy, { start }));
    for (const { prices, residual } of solutions) {
      expect(residual).toBeLessThan(1e-10);
      expect(Math.max(...clearingGap(economy, prices).map(Math.abs))).toBeLessThan(1e-10);
      expect(maxAbs(prices, solutions[0].prices)).toBeLessThan(1e-10);
    }
  });

  it('converges in fewer than 100 diagonal steps on the default economy (pdf p. 57): 72, and 5 full Newton steps', () => {
    expect(clearMarket(economy).iterations).toBe(72);
    expect(clearMarket(economy, { method: 'full' }).iterations).toBe(5);
    expect(clearMarket(threeInvestorDemo()).iterations).toBe(53);
  });

  it('agrees with the full-Jacobian Newton solve to 1e-8', () => {
    expect(maxAbs(clearMarket(economy).prices, clearMarket(economy, { method: 'full' }).prices)).toBeLessThan(1e-8);
    const demo = threeInvestorDemo([0.8, 0.8, 0.8]);
    expect(maxAbs(clearMarket(demo).prices, clearMarket(demo, { method: 'full' }).prices)).toBeLessThan(1e-8);
  });

  it('throws when Assumption 2 fails and the steps do not converge, and names it', () => {
    // One investor, one asset: the fixed points solve h(me) = log A + β_K + (β_0 − 1)me − log(1 + e^{β_0 me + β_K}) = 0.
    // With β_0 = 3, β_K = 0 and A = 1, h peaks where the weight is 2/3, at (2/3)log 2 − log 3 = −0.64 < 0: no
    // equilibrium, and the steps run off to me = −∞. With β_0 = 0.9 the same market clears.
    const single = (beta0: number): DemandEconomy => ({
      supply: [0], characteristics: [[]],
      investors: [{ wealth: 1, beta0, beta: [], intercept: 0, universe: [true], latent: [1] }],
    });
    expect(() => clearMarket(single(3))).toThrow(/Assumption 2/);
    expect(clearMarket(single(0.9)).residual).toBeLessThan(1e-12);
    expect(() => clearMarket(threeInvestorDemo(), { maxIter: 3 })).toThrow(/no convergence in 3 steps$/);
  });

  it('moves only the own price, one for one, when shares outstanding change, since demand sees only me = p + s', () => {
    const before = clearMarket(economy).prices;
    const after = clearMarket({ ...economy, supply: economy.supply.map((s, n) => (n === 5 ? s + 0.2 : s)) }).prices;
    after.forEach((p, n) => expect(Math.abs(p - before[n] - (n === 5 ? -0.2 : 0))).toBeLessThan(1e-10));
  });

  it('index funds only: prices mirror supply, and a supply shock moves only its own price one for one', () => {
    // β_0 = 1 breaks Proposition 2: clearing pins only total market equity, Σ_i A_i/(e^{−β_K,i} + ΣME) = 1, here
    // 60/(0.5 + M) + 40/(1 + M) = 1, so M² − 98.5M − 79.5 = 0 and M = (98.5 + √(98.5² + 4·79.5))/2. From the default start every ME(n) is equal,
    // so p(n) = log(M/5) − s(n), and a change in one s(n) moves only p(n).
    const M = (98.5 + Math.sqrt(98.5 ** 2 + 4 * 79.5)) / 2;
    const supply = [0.4, -0.3, 1.2, 0, -0.9];
    const before = clearMarket(indexFundsOnly(supply)).prices;
    before.forEach((p, n) => expect(Math.abs(p - (Math.log(M / 5) - supply[n]))).toBeLessThan(1e-10));
    const after = clearMarket(indexFundsOnly(supply.map((s, n) => (n === 2 ? s + 0.1 : s)))).prices;
    after.forEach((p, n) => expect(Math.abs(p - before[n] - (n === 2 ? -0.1 : 0))).toBeLessThan(1e-10));
  });
});

describe('coliquidity', () => {
  /** ∂p/∂log ε′ by central differences: scale latent demand for asset m by e^{±h} for one investor or for all. */
  function numericColiquidity(economy: DemandEconomy, prices: number[], investor?: number): number[][] {
    const h = 1e-5;
    const columns = prices.map((_, m) => {
      const shift = (sign: number): DemandEconomy => ({
        ...economy,
        investors: economy.investors.map((inv, i) => (investor === undefined || i === investor
          ? { ...inv, latent: inv.latent.map((e, n) => (n === m ? e * Math.exp(sign * h) : e)) } : inv)),
      });
      const up = clearMarket(shift(1), { start: prices }).prices;
      const down = clearMarket(shift(-1), { start: prices }).prices;
      return up.map((value, n) => (value - down[n]) / (2 * h));
    });
    return prices.map((_, n) => columns.map((column) => column[n]));
  }

  const economy = threeInvestorDemo();
  const prices = clearMarket(economy).prices;

  it('eq. (23) equals a finite-difference derivative of prices in one investor\'s latent demand to 1e-6', () => {
    for (const i of [0, 1, 2]) {
      const numeric = numericColiquidity(economy, prices, i);
      coliquidity(economy, prices, i).forEach((row, n) => expect(maxAbs(row, numeric[n])).toBeLessThan(1e-6));
    }
  });

  it('eq. (24) equals the derivative when every investor\'s latent demand moves, and the sum of eq. (23)', () => {
    const aggregate = coliquidity(economy, prices);
    const numeric = numericColiquidity(economy, prices);
    aggregate.forEach((row, n) => expect(maxAbs(row, numeric[n])).toBeLessThan(1e-6));
    const sum = [0, 1, 2].map((i) => coliquidity(economy, prices, i))
      .reduce((acc, matrix) => acc.map((row, n) => row.map((value, m) => value + matrix[n][m])));
    aggregate.forEach((row, n) => expect(maxAbs(row, sum[n])).toBeLessThan(1e-12));
  });

  it('pins the demo\'s aggregate price impact: the diagonal of eq. (24)', () => {
    const diagonal = coliquidity(economy, prices).map((row, n) => row[n]);
    expect(diagonal.map((value) => Number(value.toFixed(6)))).toEqual(DEMO_PRICE_IMPACT);
  });
});

describe('simulateDemandEconomy', () => {
  const economy = simulateDemandEconomy(DEFAULT_SEED);

  it('is reproducible and has the stated defaults', () => {
    expect(simulateDemandEconomy(DEFAULT_SEED)).toEqual(economy);
    expect(economy.supply.length).toBe(40);
    expect(economy.characteristics[0].length).toBe(2);
    expect(economy.investors.length).toBe(7);
    const sizes = economy.investors.map((inv) => inv.universe.filter(Boolean).length);
    expect(sizes).toEqual([10, 10, 10, 10, 40, 40, 40]);
    const wealth = economy.investors.map((inv) => inv.wealth);
    expect(wealth.reduce((sum, value) => sum + value, 0)).toBeCloseTo(TOTAL_WEALTH, 12);
    const fund = economy.investors[6];
    expect(fund.wealth).toBeCloseTo(0.2 * TOTAL_WEALTH, 12);
    expect([fund.beta0, ...fund.beta, ...new Set(fund.latent)]).toEqual([1, 0, 0, 1]);
    economy.investors.slice(0, 6).forEach((inv) => expect(inv.beta0 >= 0.2 && inv.beta0 <= 0.7).toBe(true));
  });

  it('sets each intercept so the inside weight is 2/3 at the start prices with ε = 1', () => {
    // The default start of clearMarket: ME(n) = Σ_i A_i 1_i(n)/(1 + |N_i|).
    const me = economy.supply.map((_, n) => Math.log(economy.investors.reduce(
      (sum, inv) => sum + (inv.universe[n] ? inv.wealth / (1 + inv.universe.filter(Boolean).length) : 0), 0)));
    for (const inv of economy.investors) {
      const { outside } = demandWeights(inv, me, economy.characteristics, me.map(() => 1), inv.universe);
      expect(1 - outside).toBeCloseTo(2 / 3, 12);
    }
  });

  it('draws latent demand with mean one, as eq. (20) normalises it', () => {
    const big = simulateDemandEconomy(3, { assets: 4000, narrow: 0, broad: 1, latentCommon: 0 });
    const latent = big.investors[0].latent;
    const mean = latent.reduce((sum, value) => sum + value, 0) / latent.length;
    // Var(ε) = e^{σ²} − 1 with σ = 0.5, so the mean of 4,000 draws has a standard error of 0.0084.
    expect(Math.abs(mean - 1)).toBeLessThan(3 * Math.sqrt((Math.exp(0.25) - 1) / 4000));
  });
});

describe('supplyShock and threeInvestorDemo', () => {
  it('builds the three investors of the widget', () => {
    const demo = threeInvestorDemo();
    expect(demo.investors.map((inv) => inv.beta0)).toEqual(DEMO_BETA0);
    expect(demo.investors.map((inv) => inv.wealth)).toEqual([30, 30, 40]);
    expect(demo.investors.map((inv) => inv.universe.flatMap((flag, n) => (flag ? [n] : [])))).toEqual([
      [0, 1, 2, 3, 4], [3, 4, 5, 6, 7], [0, 1, 2, 3, 4, 5, 6, 7],
    ]);
    expect(() => threeInvestorDemo([0.5, 1, 0.5])).toThrow(RangeError);
  });

  it('matches −E⁻¹ times a small shock to first order, so the cross-effects come from the aggregate elasticity', () => {
    const economy = simulateDemandEconomy(DEFAULT_SEED);
    const shock = 1e-4;
    const result = supplyShock(economy, 7, shock);
    const Einv = inverse(aggregateElasticity(economy, result.before).matrix);
    result.change.forEach((value, n) => expect(Math.abs(value + Einv[n][7] * shock)).toBeLessThan(1e-7));
    expect(result.elasticityOnly[7]).toBeCloseTo(-shock / aggregateElasticity(economy, result.before).diagonal[7], 15);
  });

  it('moves only the shocked price, by the shock, when every β_0 = 0 (unit elastic demand)', () => {
    const { change, elasticityOnly } = supplyShock(threeInvestorDemo([0, 0, 0]), DEMO_SHOCK.asset, DEMO_SHOCK.shock);
    change.forEach((value, n) => expect(Math.abs(value - (n === 0 ? -0.1 : 0))).toBeLessThan(1e-12));
    expect(elasticityOnly[0]).toBeCloseTo(-0.1, 12);
  });

  it('pins the demo\'s prices before and after the default shock at three elasticities, and the aggregate elasticity', () => {
    for (const [beta0, pinned] of DEMO_PINS) {
      const demo = threeInvestorDemo(beta0);
      const { before, after, elasticityOnly } = supplyShock(demo, DEMO_SHOCK.asset, DEMO_SHOCK.shock);
      expect(maxAbs(before, pinned.before)).toBeLessThan(1e-6);
      expect(maxAbs(after, pinned.after)).toBeLessThan(1e-6);
      expect(elasticityOnly[0]).toBeCloseTo(pinned.elasticityOnly, 6);
      expect(maxAbs(aggregateElasticity(demo, before).diagonal, pinned.elasticity)).toBeLessThan(1e-6);
    }
  });
});

describe('instrument and estimateDemand', () => {
  it('builds eq. (19) from other investors\' universes and wealth, by hand on the demo', () => {
    // Investor 0 (assets 0–4): asset 0 is in investor 2's universe only (40 over 1 + 8); asset 4 also in investor 1's
    // (30 over 1 + 5). Investor 2 (every asset): asset 7 is in investor 1's universe only.
    const demo = threeInvestorDemo();
    expect(instrument(demo, 0)[0]).toBeCloseTo(Math.log(40 / 9), 14);
    expect(instrument(demo, 0)[4]).toBeCloseTo(Math.log(30 / 6 + 40 / 9), 14);
    expect(instrument(demo, 2)[7]).toBeCloseTo(Math.log(30 / 6), 14);
    expect(instrument({ ...demo, investors: demo.investors.slice(0, 2) }, 0)[0]).toBe(-Infinity);
  });

  let economy: DemandEconomy;
  let nls: DemandEstimate;
  let iv: DemandEstimate;
  beforeAll(() => {
    economy = simulateDemandEconomy(DEFAULT_SEED, ESTIMATION_OPTIONS);
    const prices = clearMarket(economy).prices;
    nls = estimateDemand({ economy, prices }, ESTIMATION_INVESTOR, 'nls');
    iv = estimateDemand({ economy, prices }, ESTIMATION_INVESTOR, 'gmm');
  });

  it('estimates on a broad investor whose latent demand shares a factor with everyone else\'s', () => {
    expect(economy.investors.length).toBe(15);
    expect(nls.nobs).toBe(1500);
    expect(iv.converged && nls.converged).toBe(true);
  });

  it('GMM with the instrument recovers the planted β_0 within three standard errors', () => {
    const planted = economy.investors[ESTIMATION_INVESTOR].beta0;
    expect(planted).toBeCloseTo(0.686308, 6);
    expect(Math.abs(iv.coefficients[0] - planted)).toBeLessThan(3 * iv.standardErrors[0]);
    expect(iv.coefficients[0]).toBeCloseTo(0.700869, 6);
    expect(iv.standardErrors[0]).toBeCloseTo(0.006760, 6);
  });

  it('nonlinear least squares under eq. (18) is biased upward: pins the bias on the default seed', () => {
    const planted = economy.investors[ESTIMATION_INVESTOR].beta0;
    expect(nls.coefficients[0] - planted).toBeGreaterThan(10 * iv.standardErrors[0]);
    expect(nls.coefficients[0] - planted).toBeGreaterThan(5 * nls.standardErrors[0]);
    expect(nls.coefficients[0]).toBeCloseTo(1.000925, 6);
    expect(nls.coefficients[0] - planted).toBeCloseTo(0.314617, 6);
    expect(iv.coefficients[0] - planted).toBeCloseTo(0.014561, 6);
  });

  it('passes the weak-instrument check and recovers 1 on the hypothetical index fund of eq. (21)', () => {
    expect(iv.firstStageT).toBeGreaterThan(4.05);
    expect(iv.firstStageT).toBeCloseTo(35.713065, 5);
    for (const fit of [iv, nls]) {
      expect(Math.abs(fit.indexFund[0] - 1)).toBeLessThan(0.05);
      fit.indexFund.slice(1).forEach((value) => expect(Math.abs(value)).toBeLessThan(0.05));
    }
  });
});

describe('simulateDemandPanel and varianceDecomposition', () => {
  const [before, after] = simulateDemandPanel(DEFAULT_SEED);
  const decomposition = varianceDecomposition(before, after);

  it('keeps date t, the universes and the index fund, and moves the rest', () => {
    expect(before).toEqual(simulateDemandEconomy(DEFAULT_SEED));
    expect(simulateDemandPanel(DEFAULT_SEED)).toEqual([before, after]);
    after.investors.forEach((inv, i) => expect(inv.universe).toEqual(before.investors[i].universe));
    const fund = after.investors[6];
    expect([fund.beta0, ...fund.beta, ...new Set(fund.latent)]).toEqual([1, 0, 0, 1]);
    expect(maxAbs(after.supply, before.supply)).toBeGreaterThan(0);
    expect(after.investors.every((inv) => inv.beta0 <= 1)).toBe(true);
  });

  it('shares add to one to 1e-10 and the steps add to the returns', () => {
    const { shares, components, returns } = decomposition;
    expect(Math.abs(Object.values(shares).reduce((sum, value) => sum + value, 0) - 1)).toBeLessThan(1e-10);
    const total = returns.map((_, n) => Object.values(components).reduce((sum, step) => sum + step[n], 0));
    expect(maxAbs(total, returns)).toBeLessThan(1e-12);
  });

  it('gives Δp(s) = −Δs exactly, since shares outstanding never move market equity', () => {
    decomposition.components.supply.forEach((value, n) => expect(Math.abs(value + after.supply[n] - before.supply[n])).toBeLessThan(1e-10));
  });

  it('pins the shares on the default seed', () => {
    const { shares } = decomposition;
    expect(shares.supply).toBeCloseTo(0.004197, 6);
    expect(shares.characteristics).toBeCloseTo(0.043899, 6);
    expect(shares.wealth).toBeCloseTo(0.025586, 6);
    expect(shares.coefficients).toBeCloseTo(0.056941, 6);
    expect(shares.latent).toBeCloseTo(0.869377, 6);
  });
});

/** Values printed by this library on the stated inputs, to six decimals. */
const DEMO_PRICE_IMPACT = [1.669509, 1.589027, 1.614522, 1.644598, 1.669697, 1.961887, 1.74985, 2.28946];

const DEMO_PINS: [[number, number, number], { before: number[]; after: number[]; elasticityOnly: number; elasticity: number[] }][] = [
  [[0, 0, 0], {
    before: [1.840023, 2.045620, 1.854580, 2.690446, 2.176106, 1.508223, 2.294706, 1.933503],
    after: [1.740023, 2.045620, 1.854580, 2.690446, 2.176106, 1.508223, 2.294706, 1.933503],
    elasticityOnly: -0.1,
    elasticity: [1, 1, 1, 1, 1, 1, 1, 1],
  }],
  [DEMO_BETA0, {
    before: [1.440495, 1.664006, 1.542077, 3.007199, 2.345428, 1.465587, 1.994060, 1.672525],
    after: [1.265497, 1.669559, 1.547739, 3.010916, 2.349739, 1.467397, 1.993674, 1.676513],
    elasticityOnly: -0.173966,
    elasticity: [0.574824, 0.599179, 0.587463, 0.570231, 0.565544, 0.486856, 0.528388, 0.427959],
  }],
  [[0.8, 0.8, 0.8], {
    before: [-0.293184, -0.224514, 0.032702, 3.617492, 2.574816, 1.186254, 1.011256, 1.178110],
    after: [-0.785329, -0.216405, 0.040706, 3.620802, 2.579489, 1.185709, 1.007668, 1.180207],
    elasticityOnly: -0.480561,
    elasticity: [0.208090, 0.207308, 0.212391, 0.457637, 0.338819, 0.280011, 0.236463, 0.245462],
  }],
];
