/**
 * Every number in the prose of chapter 59, recomputed through liquiditySpirals.ts and slowCapital.ts, directly or
 * through the widgets' helpers in liquiditySpiralSample.ts and slowCapitalSample.ts. The models are closed forms and
 * linear systems, so there is no seed: the inputs are Brunnermeier & Pedersen's numerical example (spiralExample) and
 * Duffie's surprise supply shock (duffieExample), checked here as the library's values. Numbers that the chapter
 * quotes from Duffie's evidence (61 deletions, 8%, 6%, 60 days) are citations, as are page and equation numbers, and
 * are not recomputed here.
 */
import { describe, expect, test } from 'vitest';
import { equilibria, spiralDecomposition, spiralExample, varMargin } from '../src/lib/finance/liquiditySpirals';
import { duffieExample, slowCapitalPath } from '../src/lib/finance/slowCapital';
import { invCdf } from '../src/lib/math/normal';
import { loopSums, SPIRAL_DEFAULTS, spiralPicture } from '../src/components/plots/liquiditySpiralSample';
import { slowCapitalView } from '../src/components/plots/slowCapitalSample';

const f = (v: number, digits = 2) => v.toFixed(digits);
const prices = (eq: { price: number }[]) => eq.map((e) => f(e.price));
const ex = spiralExample;

describe('chapter 59 prose numbers: Brunnermeier & Pedersen', () => {
  test('the example: inputs, v_0 = 140, Δv_1 = −20, σ_2 = 11 and Φ⁻¹(0.99) = 2.326', () => {
    expect([ex.sigma, ex.theta, ex.pi, ex.p0, ex.Z1, ex.gamma, ex.x0, ex.W0, ex.eta1]).toEqual([5, 0.3, 0.01, 130, 40, 0.025, 0, 750, 0]);
    expect([ex.v0, ex.dv1, ex.v0 + ex.dv1, ex.sigma + ex.theta * Math.abs(ex.dv1)]).toEqual([140, -20, 120, 11]);
    expect(ex.financiers).toBe('uninformed');
    expect(f(invCdf(0.99), 3)).toBe('2.326');
  });

  test('the three equilibria at η_1 = 0, and the market sits at the most liquid stable one', () => {
    const eq = equilibria(ex);
    expect(prices(eq)).toEqual(['86.53', '119.64', '120.00']);
    expect(eq.map((e) => e.stable)).toEqual([true, false, true]);
    expect(f(spiralPicture(SPIRAL_DEFAULTS).chosen!.price)).toBe('120.00');
  });

  test('margins at 130, 120 and 86.53, and what perfect liquidity costs', () => {
    const illiquid = equilibria(ex)[0];
    expect([varMargin(130, ex).long, varMargin(120, ex).long, varMargin(illiquid.price, ex).long].map((v) => f(v))).toEqual(['11.63', '18.61', '41.97']);
    expect(f(40 * varMargin(120, ex).long, 1)).toBe('744.4');
    expect([f(ex.p0 - illiquid.price), f(illiquid.position), f(-illiquid.illiquidity), f(illiquid.shadowCost)]).toEqual(['43.47', '17.87', '33.47', '1.80']);
  });

  test('the jump: perfect liquidity needs η_1 ≥ −5.57; −5 keeps it, −6 drops the price to 86.14', () => {
    expect(f(40 * varMargin(120, ex).long - ex.W0)).toBe('-5.57');
    expect(f(spiralPicture({ ...SPIRAL_DEFAULTS, eta1: -5 }).chosen!.price)).toBe('120.00');
    const after = spiralPicture({ ...SPIRAL_DEFAULTS, eta1: -6 });
    expect(after.equilibria.length).toBe(1);
    expect(f(after.chosen!.price)).toBe('86.14');
    expect(f((120 - after.chosen!.price) / 120 * 100, 1)).toBe('28.2');
    expect(f(6 / ex.W0 * 100, 1)).toBe('0.8');
  });

  test('the ARCH loading: the liquid equilibrium exists at θ = 0.30 and is gone at 0.31, at a price of 83.19', () => {
    expect(equilibria({ ...ex, theta: 0.3 }).some((e) => e.perfectLiquidity)).toBe(true);
    const gone = equilibria({ ...ex, theta: 0.31 });
    expect(gone.some((e) => e.perfectLiquidity)).toBe(false);
    expect(prices(gone)).toEqual(['83.19']);
  });

  test('the spirals at 86.53: d = 0.0360, g_m = 0.449, total 0.0655, one loop 0.0522, two 0.0595', () => {
    const d = spiralDecomposition(ex, equilibria(ex)[0].price);
    expect([f(d.direct, 4), f(d.direct * 100, 1), f(d.marginGain, 3), f(d.total, 4), f(d.lossSpiral, 4)]).toEqual(['0.0360', '3.6', '0.449', '0.0655', '0.0000']);
    expect(loopSums(d).slice(1, 3).map((v) => f(v, 4))).toEqual(['0.0522', '0.0595']);
  });

  test('informed lenders: one equilibrium at 114.89, d = 0.0739, total 0.0199, g_m = −2.70 and no loops', () => {
    const informed = { ...ex, financiers: 'informed' as const };
    const eq = equilibria(informed);
    expect(prices(eq)).toEqual(['114.89']);
    const d = spiralDecomposition(informed, eq[0].price);
    expect([f(d.direct, 4), f(d.total, 4), f(d.marginGain)]).toEqual(['0.0739', '0.0199', '-2.70']);
    expect(d.loops).toEqual([]);
  });

  test('playground, x_0 = 2: illiquid at 81.03 with all four parts; the liquid equilibrium is back at η_1 = 50', () => {
    const pic = spiralPicture({ ...SPIRAL_DEFAULTS, x0: 2 });
    expect(prices(pic.equilibria)).toEqual(['81.03']);
    const d = pic.decomposition!;
    expect([d.total, d.direct, d.marginSpiral, d.lossSpiral, d.interaction].map((v) => f(v, 4))).toEqual(['0.0545', '0.0330', '0.0161', '0.0023', '0.0030']);
    expect(spiralPicture({ ...SPIRAL_DEFAULTS, x0: 2, eta1: 50 }).chosen!.perfectLiquidity).toBe(true);
  });

  test('playground, θ = 0: the margin is 11.63 at every price and the market stays at 120 along the η_1 slider', () => {
    const flat = { ...ex, theta: 0 };
    expect([40, 86.53, 120, 200].map((p) => f(varMargin(p, flat).long))).toEqual(['11.63', '11.63', '11.63', '11.63']);
    for (const eta1 of [-200, -100, 0, 200]) {
      expect(spiralPicture({ ...SPIRAL_DEFAULTS, theta: 0, eta1 }).chosen!.perfectLiquidity).toBe(true);
    }
  });

  test('quiz and recap: d/(1 − g_m) with d = 0.036, g_m = 0.45; a loss of 6 of 750 moves 120 to 86.14', () => {
    expect([f(0.036 / (1 - 0.45), 3), f(0.036 + 0.036 * 0.45, 3)]).toEqual(['0.065', '0.052']);
  });
});

describe('chapter 59 prose numbers: Duffie', () => {
  test('the example: Z = 2, γ_in = γ_fr = 1, R^f = 1%, σ_D² = 0.1, q = 0.8, k = 32', () => {
    const d = duffieExample;
    expect([d.shock, d.gammaInattentive, d.gammaFrequent, d.riskFree, d.dividendVariance, d.q, d.k]).toEqual([2, 1, 1, 0.01, 0.1, 0.8, 32]);
  });

  test('k = 32: mass 0.225, P_∞ = −22.80, P_1 = −29.44, gap −6.64, overshoot 0.75 at date 26, frequent take 1.90', () => {
    const v = slowCapitalView(0.8, 32);
    expect(f(v.path.availableMass, 3)).toBe('0.225');
    expect([f(v.path.steadyState), f(v.drop), f(v.firstGap)]).toEqual(['-22.80', '-29.44', '-6.64']);
    expect([f(v.overshoot!.size), v.overshoot!.date]).toEqual(['0.75', 26]);
    expect([f(v.path.frequent[1]), f(v.path.frequent[1] + v.path.inattentive[1])]).toEqual(['1.90', '2.00']);
  });

  test('everyone trading every period (q = 0) gives P_∞ = −20', () => {
    expect(f(slowCapitalPath({ ...duffieExample, q: 0 }, 64).steadyState)).toBe('-20.00');
  });

  test('κ, κk and half-lives at k = 8, 16, 32; the k = 8 path starts 1.50 below its steady state', () => {
    const views = [8, 16, 32].map((k) => slowCapitalView(0.8, k));
    expect(views.map((v) => f(v.rate.kappa, 3))).toEqual(['0.296', '0.149', '0.074']);
    expect(views.map((v, i) => f(v.rate.kappa * [8, 16, 32][i]))).toEqual(['2.37', '2.38', '2.38']);
    expect(views.map((v) => f(v.rate.halfLife, 1))).toEqual(['2.3', '4.7', '9.3']);
    expect(f(views[2].rate.halfLife, 1)).toBe(f(Math.log(2) / views[2].rate.kappa, 1));
    expect(f(-views[0].firstGap)).toBe('1.50');
    // The third quiz's distractor 18.6 is twice the half-life at k = 32.
    expect(f(2 * views[2].rate.halfLife, 1)).toBe('18.6');
  });
});
