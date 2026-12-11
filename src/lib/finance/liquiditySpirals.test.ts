import { describe, expect, it } from 'vitest';
import { invCdf } from '../math/normal';
import {
  customerDemand, equilibria, priceCorrespondence, speculatorDemand, spiralDecomposition, spiralExample, varMargin,
  type SpiralMarket,
} from './liquiditySpirals';

// Φ⁻¹(0.99), the VaR multiplier at π = 1%.
const z = invCdf(0.99);

/** The stable illiquid equilibrium price, the one the spirals act on. */
function illiquidPrice(market: SpiralMarket): number {
  const stable = equilibria(market).filter((e) => e.stable && !e.perfectLiquidity);
  expect(stable).toHaveLength(1);
  return stable[0].price;
}

/** Figure 2 mirrored around v_1 = 120: customers buy (Z_1 = −40) and speculators short, eq. (24). */
const mirrored: SpiralMarket = { ...spiralExample, p0: 110, v0: 100, dv1: 20, Z1: -40 };

describe('varMargin', () => {
  it('uninformed: equals 2.326(5 + 0.3|ΔP_1|) at π = 1% to 1e-3, on both sides (eq. (22), pdf p. 23)', () => {
    for (const p of [60, 86.5, 120, 130, 150]) {
      const { long, short } = varMargin(p, spiralExample);
      const base = 5 + 0.3 * Math.abs(p - 130);
      expect(Math.abs(long / base - 2.326)).toBeLessThan(1e-3);
      expect(long).toBeCloseTo(z * base, 12);
      expect(short).toBe(long);
    }
  });

  it('informed: max{Φ⁻¹(1 − π)σ_2 ± Λ_1, 0} with σ_2 = 11 (eqs. (20)–(21), pdf p. 21)', () => {
    const informed: SpiralMarket = { ...spiralExample, financiers: 'informed' };
    const atValue = varMargin(120, informed);
    expect(atValue.long).toBeCloseTo(11 * z, 12);
    expect(atValue.short).toBeCloseTo(11 * z, 12);
    const below = varMargin(110, informed);
    expect(below.long).toBeCloseTo(11 * z - 10, 12);
    expect(below.short).toBeCloseTo(11 * z + 10, 12);
    // Deep illiquidity floors the long margin at zero: Λ_1 = −30 < −25.59.
    expect(varMargin(90, informed).long).toBe(0);
  });

  it('informed: illiquidity lowers the long margin (Proposition 1, pdf p. 21); uninformed: it raises it (Proposition 2)', () => {
    const informed: SpiralMarket = { ...spiralExample, financiers: 'informed' };
    expect(varMargin(100, informed).long).toBeLessThan(varMargin(110, informed).long);
    expect(varMargin(110, informed).long).toBeLessThan(varMargin(120, informed).long);
    expect(varMargin(100, spiralExample).long).toBeGreaterThan(varMargin(110, spiralExample).long);
  });

  it('rejects π outside (0, 1)', () => {
    expect(() => varMargin(100, { ...spiralExample, pi: 0 })).toThrow(RangeError);
  });
});

describe('customerDemand', () => {
  it('is −Z_1 = −40 at P_1 = v_1 = 120 and 2(v_1 − P_1)/(γσ_2²) − Z_1 by hand at P_1 = 100 (eq. (12), pdf p. 19)', () => {
    expect(customerDemand(120, spiralExample)).toBeCloseTo(-40, 12);
    // 2 · 20 / (0.025 · 11²) = 40/3.025 = 13.2231…
    expect(customerDemand(100, spiralExample)).toBeCloseTo(40 / 3.025 - 40, 12);
  });

  it('uses σ_2 = σ + θ|Δv_1|: σ_2 = 8 when Δv_1 = −10', () => {
    const market: SpiralMarket = { ...spiralExample, v0: 130, dv1: -10 };
    expect(customerDemand(100, market)).toBeCloseTo(40 / (0.025 * 64) - 40, 12);
  });
});

describe('speculatorDemand', () => {
  it('holds W_1/m⁺_1 below v_1, −W_1/m⁻_1 above it and any feasible position at v_1 (eq. (14), pdf p. 19)', () => {
    const below = speculatorDemand(100, spiralExample);
    expect(below.low).toBeCloseTo(750 / (z * 14), 12);
    expect(below.high).toBe(below.low);
    const above = speculatorDemand(125, spiralExample);
    expect(above.low).toBeCloseTo(-750 / (z * 6.5), 12);
    const at = speculatorDemand(120, spiralExample);
    expect(at.low).toBeCloseTo(-750 / (z * 8), 12);
    expect(at.high).toBeCloseTo(750 / (z * 8), 12);
  });

  it('marks the old position to market, W_1 = W_0 + (P_1 − p_0)x_0 + η_1 (eq. (5)), and holds nothing when bankrupt', () => {
    // x_0 = 10 at P_1 = 100 loses 300: W_1 = 450.
    expect(speculatorDemand(100, { ...spiralExample, x0: 10 }).low).toBeCloseTo(450 / (z * 14), 12);
    // x_0 = 30 loses 900 > 750.
    expect(speculatorDemand(100, { ...spiralExample, x0: 30 })).toEqual({ low: 0, high: 0 });
  });
});

describe('equilibria', () => {
  it('Figure 2, Panel A (η_1 = 0, σ_2 = 11): perfect liquidity at 120 and a stable illiquid 86.527, with an unstable one between', () => {
    const found = equilibria(spiralExample);
    expect(found.map((e) => e.stable)).toEqual([true, false, true]);
    expect(found[0].price).toBeCloseTo(86.527212, 5);
    expect(found[1].price).toBeCloseTo(119.639455, 5);
    expect(found[2]).toMatchObject({ price: 120, perfectLiquidity: true, position: 40, shadowCost: 1 });
    // The paper's "about 86.5" (pdf p. 25).
    expect(Math.abs(found[0].price - 86.5)).toBeLessThan(0.05);
  });

  it('clears the market at each illiquid price and sets φ_1 by eq. (14)', () => {
    for (const e of equilibria(spiralExample).filter((x) => !x.perfectLiquidity)) {
      expect(e.position + customerDemand(e.price, spiralExample)).toBeCloseTo(0, 9);
      expect(e.shadowCost).toBeCloseTo(1 + (120 - e.price) / varMargin(e.price, spiralExample).long, 12);
    }
    expect(equilibria(spiralExample)[0].shadowCost).toBeCloseTo(1.797511, 6);
  });

  it('Figure 2, Panel B (η_1 = −150): a unique, illiquid equilibrium at 78.605 (pdf p. 25)', () => {
    const found = equilibria({ ...spiralExample, eta1: -150 });
    expect(found).toHaveLength(1);
    expect(found[0].stable).toBe(true);
    expect(found[0].perfectLiquidity).toBe(false);
    expect(found[0].price).toBeCloseTo(78.605067, 5);
  });

  it('the other reading, v_0 = p_0 = 130 (σ_2 = 8), gives 116.480 and 118.186 instead, so it is not Figure 2', () => {
    const found = equilibria({ ...spiralExample, v0: 130, dv1: -10 });
    expect(found.map((e) => e.stable)).toEqual([true, false, true]);
    expect(found[0].price).toBeCloseTo(116.480224, 5);
    expect(found[1].price).toBeCloseTo(118.186442, 5);
  });

  it('mirrors Figure 2 when customers buy: the stable illiquid price is 240 − 86.527 and speculators short', () => {
    const found = equilibria(mirrored);
    expect(found.map((e) => e.stable)).toEqual([true, false, true]);
    expect(found[2].price).toBeCloseTo(240 - 86.527212, 5);
    expect(found[2].position).toBeLessThan(0);
  });
});

describe('priceCorrespondence', () => {
  it('over η_1 jumps where perfect liquidity vanishes, at η_1 = 40·m(120) − 750 = −5.57 (Figure 3, Panel A)', () => {
    const jump = 40 * 8 * z - 750;
    expect(jump).toBeCloseTo(-5.5687, 4);
    const [before, after] = priceCorrespondence(spiralExample, 'eta1', [jump + 1e-6, jump - 1e-6]);
    const top = (point: typeof before) => Math.max(...point.equilibria.filter((e) => e.stable).map((e) => e.price));
    expect(top(before)).toBe(120);
    expect(after.equilibria.some((e) => e.perfectLiquidity)).toBe(false);
    expect(top(after)).toBeCloseTo(86.1667, 3);
    expect(top(before) - top(after)).toBeGreaterThan(33);
  });

  it('over η_1 has a single illiquid price at −700 and only perfect liquidity at 1,200, as Figure 3 draws', () => {
    const [low, high] = priceCorrespondence(spiralExample, 'eta1', [-700, 1200]);
    expect(low.equilibria).toHaveLength(1);
    expect(low.equilibria[0].price).toBeCloseTo(60.7615, 3);
    expect(high.equilibria.map((e) => e.price)).toEqual([120]);
  });

  it('over Δv_1 moves v_1 and σ_2 together: 35.734 at −30, perfect liquidity at 140 at 0, 147.984 at +30 (Panel B)', () => {
    const [down, zero, up] = priceCorrespondence(spiralExample, 'dv1', [-30, 0, 30]);
    expect(down.equilibria).toHaveLength(1);
    expect(down.equilibria[0].price).toBeCloseTo(35.7341, 3);
    expect(zero.equilibria.map((e) => e.price)).toEqual([140]);
    expect(up.equilibria).toHaveLength(1);
    expect(up.equilibria[0].price).toBeCloseTo(147.9839, 3);
  });
});

describe('spiralDecomposition', () => {
  it('pins the terms at the illiquid equilibrium of Figure 2: total 0.06545 = direct 0.03604 + margin spiral 0.02941', () => {
    const terms = spiralDecomposition(spiralExample, illiquidPrice(spiralExample));
    expect(terms.total).toBeCloseTo(0.0654502, 7);
    expect(terms.direct).toBeCloseTo(0.0360363, 7);
    expect(terms.marginSpiral).toBeCloseTo(0.0294139, 7);
    expect(terms.marginGain).toBeCloseTo(0.449409, 6);
    expect(terms.lossGain).toBe(0);
  });

  it('equals a central finite difference of the equilibrium price in η_1 to 1e-6, long (eq. (23)) and short (eq. (24))', () => {
    const cases: SpiralMarket[] = [spiralExample, { ...spiralExample, x0: 5 }, mirrored, { ...mirrored, x0: -5 },
      { ...spiralExample, financiers: 'informed', eta1: -500 }];
    const h = 1e-3;
    for (const market of cases) {
      const p = illiquidPrice(market);
      const up = illiquidPrice({ ...market, eta1: market.eta1 + h });
      const down = illiquidPrice({ ...market, eta1: market.eta1 - h });
      expect(Math.abs(spiralDecomposition(market, p).total - (up - down) / (2 * h))).toBeLessThan(1e-6);
    }
  });

  it('has no margin spiral when θ = 0 and no loss spiral when x_0 = 0', () => {
    const flat: SpiralMarket = { ...spiralExample, theta: 0, eta1: -400 };
    const noMargin = spiralDecomposition(flat, illiquidPrice(flat));
    expect(noMargin.marginSpiral).toBe(0);
    expect(noMargin.total).toBeCloseTo(noMargin.direct, 15);
    expect(spiralDecomposition(spiralExample, illiquidPrice(spiralExample)).lossSpiral).toBe(0);
  });

  it('the loop series direct·Σ(g_m + g_x)^n sums to the closed form, and both spirals together exceed their sum (pdf p. 29)', () => {
    const market: SpiralMarket = { ...spiralExample, x0: 5 };
    const terms = spiralDecomposition(market, illiquidPrice(market));
    expect(terms.loops.reduce((sum, term) => sum + term, 0)).toBeCloseTo(terms.total, 14);
    expect(terms.loops[1] / terms.loops[0]).toBeCloseTo(terms.marginGain + terms.lossGain, 14);
    expect(terms.lossSpiral).toBeGreaterThan(0);
    expect(terms.interaction).toBeGreaterThan(0);
  });

  it('rejects a price that is not an equilibrium', () => {
    expect(() => spiralDecomposition(spiralExample, 100)).toThrow(RangeError);
  });
});
