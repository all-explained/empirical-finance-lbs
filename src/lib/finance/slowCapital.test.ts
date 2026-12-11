import { describe, expect, it } from 'vitest';
import { duffieExample, recoveryRate, slowCapitalPath, type SlowCapitalParams, type SlowCapitalPath } from './slowCapital';

/** Max over dates of |x^in_t + x^fr_t + Σ_{j=1}^{k−1} x^in_{t−j} − Z_t|, with both positions recomputed from the prices. */
function clearingError(path: SlowCapitalPath): number {
  const { q, k, gammaInattentive, gammaFrequent, riskFree, dividendVariance, shock } = path.params;
  const r = 1 + riskFree;
  let vk = 0;
  for (let j = 0; j < k; j++) vk += dividendVariance * r ** (2 * j);
  const horizon = path.price.length - 1;
  const P = (t: number) => (t > horizon ? path.steadyState : path.price[t]);
  let worst = 0;
  for (let t = 1; t <= horizon; t++) {
    const inattentive = (q / k) * (P(t + k) - r ** k * P(t)) / (gammaInattentive * vk);
    const frequent = (1 - q) * (P(t + 1) - r * P(t)) / (gammaFrequent * dividendVariance);
    worst = Math.max(worst, Math.abs(path.inattentive[t] - inattentive), Math.abs(path.frequent[t] - frequent));
    let held = 0;
    for (let j = 1; j < k && t - j >= 1; j++) held += path.inattentive[t - j];
    worst = Math.max(worst, Math.abs(path.inattentive[t] + path.frequent[t] + held - shock));
  }
  return Math.max(worst, Math.abs(path.inattentive[0] + path.frequent[0]));
}

const base = slowCapitalPath(duffieExample, 320);

describe('slowCapitalPath', () => {
  it('has available mass 1 − q + q/k = 0.225 at Duffie\'s parameters (pdf p. 16)', () => {
    expect(base.availableMass).toBeCloseTo(0.225, 15);
  });

  it('clears the market at every date to 1e-10, with the demands of pdf p. 15', () => {
    expect(clearingError(base)).toBeLessThan(1e-10);
    expect(clearingError(slowCapitalPath({ ...duffieExample, q: 0.4, k: 16 }, 160))).toBeLessThan(1e-10);
  });

  it('has the steady state P_∞ = −Z/(R^f(1 − q)/(γ_frσ_D²) + ((1 + R^f)^k − 1)q/(γ_inV_k)) = −22.8032 by hand', () => {
    const vk = (0.1 * (1.01 ** 64 - 1)) / (1.01 ** 2 - 1);
    expect(base.steadyState).toBeCloseTo(-2 / (0.01 * 0.2 / 0.1 + (1.01 ** 32 - 1) * 0.8 / vk), 12);
    expect(base.steadyState).toBeCloseTo(-22.8032, 4);
  });

  it('with every investor frequent (q = 0) jumps at once to −Zγ_frσ_D²/R^f = −20 and stays there', () => {
    const frequent = slowCapitalPath({ ...duffieExample, q: 0 }, 50);
    frequent.price.slice(1).forEach((price) => expect(price).toBeCloseTo(-20, 10));
  });

  it('drops on date 1 to −29.440, 6.636 below its steady state (Figure 5, pdf p. 16)', () => {
    expect(base.price[0]).toBe(0);
    expect(base.price[1]).toBeCloseTo(-29.4397, 4);
    expect(base.gap[1]).toBeCloseTo(-6.6365, 4);
    expect(Math.min(...base.price)).toBe(base.price[1]);
  });

  it('rises above its steady state before converging: +0.755 at date 26 (pdf p. 17)', () => {
    const early = base.gap.slice(1, 4 * 32);
    const peak = early.indexOf(Math.max(...early)) + 1;
    expect(peak).toBe(26);
    expect(base.gap[peak]).toBeCloseTo(0.7547, 4);
    expect(base.gap[1]).toBeLessThan(0);
    expect(Math.abs(base.gap[200])).toBeLessThan(1e-3);
  });

  it('drops less with a smaller q or k, and least for Figure 6\'s k = 16, q = 0.4 (pdf p. 17)', () => {
    const dateOne = (params: Partial<SlowCapitalParams>) => slowCapitalPath({ ...duffieExample, ...params }, 240).price[1];
    expect(dateOne({ q: 0.6 })).toBeGreaterThan(base.price[1]);
    expect(dateOne({ k: 16 })).toBeGreaterThan(base.price[1]);
    const figure6 = [{ q: 0.8, k: 32 }, { q: 0.6, k: 24 }, { q: 0.4, k: 16 }].map((p) => slowCapitalPath({ ...duffieExample, ...p }, 240));
    expect(figure6.map((path) => path.gap[1])).toEqual([
      expect.closeTo(-6.6365, 4), expect.closeTo(-2.2831, 4), expect.closeTo(-0.7646, 4),
    ]);
  });

  it('does not depend on the horizon cut: 10k and 20k dates agree on the first 4k to 1e-9', () => {
    for (const k of [8, 32]) {
      const short = slowCapitalPath({ ...duffieExample, k }, 10 * k);
      const long = slowCapitalPath({ ...duffieExample, k }, 20 * k);
      for (let t = 0; t <= 4 * k; t++) expect(Math.abs(short.price[t] - long.price[t])).toBeLessThan(1e-9);
    }
  });

  it('rejects a non-integer k or horizon', () => {
    expect(() => slowCapitalPath({ ...duffieExample, k: 2.5 }, 10)).toThrow(RangeError);
    expect(() => slowCapitalPath(duffieExample, 0)).toThrow(RangeError);
  });
});

describe('recoveryRate', () => {
  it('recovers κ = 0.02 and half-life ln 2/0.02 = 34.657 from an exact envelope 5e^{−0.02t}', () => {
    const gap = Array.from({ length: 301 }, (_, t) => 5 * Math.exp(-0.02 * t) * Math.cos((Math.PI * (t - 1)) / 10));
    const fit = recoveryRate({ ...base, params: { ...duffieExample, k: 5 }, gap });
    expect(fit.kappa).toBeCloseTo(0.02, 12);
    expect(fit.halfLife).toBeCloseTo(Math.LN2 / 0.02, 9);
    expect(fit.peakDates.slice(0, 3)).toEqual([1, 11, 21]);
  });

  it('pins κ for k = 8, 16, 32 at q = 0.8, rising with the arrival rate 1/k (κ·k ≈ 2.4)', () => {
    const kappas = [8, 16, 32].map((k) => recoveryRate(slowCapitalPath({ ...duffieExample, k }, 10 * k)).kappa);
    expect(kappas).toEqual([expect.closeTo(0.29637, 5), expect.closeTo(0.14893, 5), expect.closeTo(0.07445, 5)]);
    expect(kappas[0]).toBeGreaterThan(kappas[1]);
    expect(kappas[1]).toBeGreaterThan(kappas[2]);
    expect(recoveryRate(base).halfLife).toBeCloseTo(Math.LN2 / recoveryRate(base).kappa, 12);
  });

  it('needs three peaks', () => {
    expect(() => recoveryRate(slowCapitalPath(duffieExample, 70))).toThrow(RangeError);
  });
});
