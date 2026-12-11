import { describe, expect, it } from 'vitest';
import {
  capitalShockPath, hkParams, hkRestriction, riskPremiumApprox, simulateHk, solveHk, stationaryDistribution,
  type HkParams,
} from './intermediaryModel';

// He & Krishnamurthy (2013), cited by pdf pages of NBER working paper 14517. Rates are decimals a year.
const solution = solveHk();
const { m, lambda, g, sigma, rho, gamma, l } = hkParams;
const yb = (1 + l) / rho;
// One path of 100 000 years after 1000 years of burn-in, seed 1 (pdf p. 24 averages 5000 paths of 4000 years).
const stationary = stationaryDistribution();

describe('hkParams and hkRestriction', () => {
  it('hold Table 2 (pdf p. 23)', () => {
    expect(hkParams).toEqual({ m: 4, lambda: 0.6, g: 0.0184, sigma: 0.09, rho: 0.05, gamma: 2, l: 1.3 });
    expect(Object.isFrozen(hkParams)).toBe(true);
  });

  it('meet restriction (28), pdf p. 49: 0.05 + 0.0184 − 0.0081 − 0.13/2.3 = 0.003778 > 0', () => {
    expect(hkRestriction(hkParams)).toBeCloseTo(0.05 + 0.0184 - (2 * 0.09 ** 2) / 2 - 0.13 / 2.3, 15);
    expect(hkRestriction(hkParams)).toBeCloseTo(0.0037783, 7);
  });

  it('make solveHk reject parameters that break restriction (28) or their ranges', () => {
    expect(hkRestriction({ ...hkParams, l: 10 })).toBeLessThan(0);
    expect(() => solveHk({ ...hkParams, l: 10 })).toThrow(RangeError);
    expect(() => solveHk({ ...hkParams, lambda: 1 })).toThrow(RangeError);
    expect(() => solveHk({ ...hkParams, m: 0 })).toThrow(RangeError);
  });
});

describe('solveHk', () => {
  it('meets F(y^b) = y^b, eq. (20), with y^b = (1 + l)/ρ = 46, and F′(y^b) close to 1 (pdf p. 49)', () => {
    expect(solution.upperBoundary).toBeCloseTo(46, 12);
    expect(Math.abs(solution.priceDividend(yb) - yb)).toBeLessThan(1e-6);
    expect(Math.abs(solution.dF[solution.dF.length - 1] - 1)).toBeLessThan(1e-3);
  });

  it('meets F(0) = (1 + F′(0) l)/(ρ + g(γ − 1) + γ(1 − γ)σ²/2 − lγρ/(1 + l)), eq. (27), to 1e-6', () => {
    const F0 = solution.priceDividend(0);
    expect(Math.abs(F0 - (1 + solution.lowerSlope * l) / hkRestriction(hkParams))).toBeLessThan(1e-6);
    expect(F0).toBe(solution.lowerValue);
    // The line below ε = 0.1 pastes onto the ODE solution: F′(ε) = (F(ε) − F(0))/ε (pdf p. 50).
    expect(solution.y[0]).toBe(0.1);
    expect(solution.dF[0]).toBeCloseTo((solution.F[0] - F0) / 0.1, 12);
  });

  it('pins F(0) = 61.2376 and F′(0) = −0.59125: prices fall as households grow richer, until y nears y^b', () => {
    expect(solution.lowerValue).toBeCloseTo(61.23764, 4);
    expect(solution.lowerSlope).toBeCloseTo(-0.591252, 5);
  });

  it('gives y^c = m F(y^c)/(1 + m − λ) to 1e-8 (pdf p. 18), with y^c = 41.4485 pinned for the chapter', () => {
    const Fc = solution.priceDividend(solution.cutoff);
    expect(Math.abs(solution.cutoff - (m * Fc) / (1 + m - lambda))).toBeLessThan(1e-8);
    expect(solution.cutoff).toBeCloseTo(41.44854, 4);
  });

  it('puts the cut-off at w/P = (1 − λ)/(1 + m − λ) = 0.0909, within 0.005 of the paper\'s 0.091 (pdf p. 24)', () => {
    expect(solution.cutoffShare).toBeCloseTo(0.4 / 4.4, 9);
    expect(Math.abs(solution.cutoffShare - 0.091)).toBeLessThan(0.005);
  });

  it('gives α^I by eq. (19) below y^c and eq. (18) above it; the constraint binds above y^c (pdf p. 49)', () => {
    for (const y of [10, 30, solution.cutoff - 0.5]) {
      const s = solution.state(y);
      expect(s.constrained).toBe(false);
      expect(s.alphaH).toBe(1);
      expect(s.alphaI).toBeCloseTo(s.F / (s.F - lambda * y), 12); // eq. (19)
      expect(s.thetaS).toBeCloseTo(((1 - lambda) * y) / (s.F - lambda * y), 12);
      expect(s.thetaB).toBeCloseTo((lambda * y * (s.F - y)) / (s.F - lambda * y), 12);
    }
    for (const y of [solution.cutoff + 0.5, 44, 45.5]) {
      const s = solution.state(y);
      expect(s.constrained).toBe(true);
      expect(s.alphaI).toBeCloseTo((1 / (1 + m)) * (s.F / (s.F - y)), 12); // eq. (18)
      expect(s.alphaH).toBeCloseTo((m * (s.F - y)) / ((1 - lambda) * y), 12); // eq. (17)
      expect(s.thetaS).toBeCloseTo(m / (1 + m), 14);
      expect(s.thetaB).toBeCloseTo(y - (m * s.F) / (1 + m), 12);
    }
    // α^I is continuous at the cut-off: both formulas give (1 + m − λ)/((1 + m)(1 − λ)) = 2.2 there.
    expect(solution.state(solution.cutoff).alphaI).toBeCloseTo(4.4 / (5 * 0.4), 7);
  });

  it('satisfies the drift and diffusion of y (A.1), the Euler equation (22) and the printed interest rate (pdf pp. 47–49)', () => {
    for (const y of [5, 20, 35, 41, 42, 44, 45.5]) {
      const s = solution.state(y);
      const G = 1 / (1 - s.thetaS * s.dF);
      const x = 1 + l - rho * y;
      expect(s.sigmaY).toBeCloseTo(-s.thetaB * sigma * G, 12);
      const muY = G * (s.thetaS + l + (s.interestRate + sigma ** 2 - g) * s.thetaB - rho * y + 0.5 * s.thetaS * s.d2F * s.sigmaY ** 2);
      expect(Math.abs(s.muY - muY)).toBeLessThan(1e-9 * Math.max(1, Math.abs(muY)));
      const lhs = g + (s.dF / s.F) * s.muY + (0.5 * s.d2F * s.sigmaY ** 2) / s.F + 1 / s.F + (s.dF / s.F) * s.sigmaY * sigma;
      const sigmaC = sigma - (rho * s.sigmaY) / x;
      const rhs = rho + gamma * g - ((gamma * rho) / x) * (s.muY + s.sigmaY * sigma)
        + gamma * sigmaC * (sigma + (s.dF / s.F) * s.sigmaY) - 0.5 * gamma * (gamma + 1) * sigmaC ** 2;
      expect(Math.abs(lhs - rhs)).toBeLessThan(1e-9 * Math.max(1, Math.abs(rhs)));
      // r on pdf p. 49, with G′ = θ_s G² F''.
      const dG = s.thetaS * G ** 2 * s.d2F;
      const r = (rho + g * gamma - ((rho * gamma * G) / x) * (s.thetaS + l - g * s.thetaB - rho * y + (sigma ** 2 / 2) * dG * s.thetaB ** 2)
        - ((gamma * (gamma + 1) * sigma ** 2) / 2) * (1 + (rho * s.thetaB * G) / x) ** 2) / (1 + (rho * gamma * G * s.thetaB) / x);
      expect(Math.abs(s.interestRate - r)).toBeLessThan(1e-12 * Math.max(1, Math.abs(r)));
      // F'' from the ODE matches a central difference of the solved F.
      const h = 1e-3;
      const fd = (solution.priceDividend(y + h) - 2 * solution.priceDividend(y) + solution.priceDividend(y - h)) / h ** 2;
      expect(Math.abs(s.d2F - fd)).toBeLessThan(1e-5);
    }
  });

  it('defines the premium, volatility, Sharpe ratio and capital share from one another (eq. 15, pdf p. 24)', () => {
    const s = solution.state(30);
    const sigmaC = sigma - (rho * s.sigmaY) / (1 + l - rho * 30);
    const sigmaR = sigma + (s.dF / s.F) * s.sigmaY;
    expect(s.riskPremium).toBeCloseTo(gamma * sigmaC * sigmaR, 14);
    expect(s.volatility).toBeCloseTo(Math.abs(sigmaR), 14);
    expect(s.sharpe).toBeCloseTo(s.riskPremium / s.volatility, 14);
    expect(s.capitalShare).toBeCloseTo((s.F - 30) / s.F, 14);
    expect(s.debtToAssets).toBeCloseTo(1 - 1 / s.alphaI, 14);
  });

  it('pins the premium at w/P = 0.05, 0.091 and 0.15 for the chapter: 4.756%, 3.126% and 3.204% a year', () => {
    expect(solution.state(solution.yAtShare(0.05)).riskPremium).toBeCloseTo(0.047559, 5);
    expect(solution.state(solution.yAtShare(0.091)).riskPremium).toBeCloseTo(0.031263, 5);
    expect(solution.state(solution.yAtShare(0.15)).riskPremium).toBeCloseTo(0.032036, 5);
    expect(solution.state(solution.yAtShare(0.15)).capitalShare).toBeCloseTo(0.15, 10);
  });

  it('gives a return volatility within 0.005 of 9.2% (pdf p. 22), on average over the stationary distribution', () => {
    expect(Math.abs(stationary.all.volatility - 0.092)).toBeLessThan(0.005);
    expect(stationary.all.volatility).toBeCloseTo(0.0928, 3);
  });

  it('moves the cut-off left with m = 8, to w/P = 0.4/8.4 = 0.0476, and puts more time unconstrained (Table 3)', () => {
    const wide = solveHk({ ...hkParams, m: 8 });
    expect(wide.cutoffShare).toBeCloseTo(0.4 / 8.4, 9);
    expect(wide.cutoffShare).toBeLessThan(solution.cutoffShare);
    expect(wide.cutoff).toBeGreaterThan(solution.cutoff);
  });

  it('caches by parameters, freezes its arrays and rejects states outside [0, y^b − η]', () => {
    expect(solveHk({ ...hkParams })).toBe(solution);
    expect(Object.isFrozen(solution.F)).toBe(true);
    expect(() => solution.state(-1)).toThrow(RangeError);
    expect(() => solution.state(yb)).toThrow(RangeError);
    expect(() => solution.yAtShare(0)).toThrow(RangeError);
    expect(solution.yAtShare(1)).toBe(0);
  });
});

describe('riskPremiumApprox', () => {
  it('is γ α^I σ_R², within 0.5 percentage points of the exact premium for w/P from 0.11 to 0.9 (pdf pp. 24–25)', () => {
    for (const share of [0.11, 0.15, 0.2, 0.3, 0.5, 0.7, 0.9]) {
      const y = solution.yAtShare(share);
      const s = solution.state(y);
      const { approximate, exact } = riskPremiumApprox(y, solution);
      expect(approximate).toBeCloseTo(gamma * s.alphaI * s.volatility ** 2, 14);
      expect(exact).toBe(s.riskPremium);
      expect(Math.abs(approximate - exact)).toBeLessThan(0.005);
    }
  });

  it('misses by up to 0.63 points just above the cut-off, and the square printed on pdf p. 25 by about 4 points', () => {
    const y = solution.yAtShare(0.0912);
    const { approximate, exact } = riskPremiumApprox(y, solution);
    expect(approximate - exact).toBeGreaterThan(0.005);
    expect(approximate - exact).toBeLessThan(0.0065);
    const s = solution.state(solution.yAtShare(0.15));
    const printed = gamma * s.alphaI ** 2 * s.volatility ** 2;
    expect(printed).toBeCloseTo(0.0717, 4);
    expect(printed - s.riskPremium).toBeGreaterThan(0.035);
  });
});

describe('simulateHk', () => {
  const path = simulateHk(1, hkParams, { years: 2 });

  it('starts at y^c (pdf p. 24) and keeps one entry per month, 2 years = 25 dates', () => {
    expect(path.t).toHaveLength(25);
    expect(path.t[12]).toBe(1);
    expect(path.y[0]).toBe(solution.cutoff);
    expect(path.capitalShare[0]).toBeCloseTo(0.4 / 4.4, 9);
  });

  it('takes a seeded Euler step dy = μ_y/12 + σ_y √(1/12) z: pinned first steps with seed 1', () => {
    expect(path.y[1]).toBeCloseTo(41.3492341, 6);
    expect(path.y[2]).toBeCloseTo(41.3485557, 6);
    expect(path.riskPremium[1]).toBeCloseTo(solution.state(path.y[1]).riskPremium, 14);
    expect(path.constrained[1]).toBe(false);
    expect(simulateHk(1, hkParams, { years: 2 })).toEqual(path);
  });

  it('stays inside (0, y^b) over 10 000 years, and reaches both regions', () => {
    const long = simulateHk(3, hkParams, { years: 10_000 });
    const top = solution.y[solution.y.length - 1];
    expect(long.y.every((y) => y > 0 && y <= top)).toBe(true);
    expect(long.constrained.some(Boolean)).toBe(true);
    expect(long.constrained.some((c) => !c)).toBe(true);
    expect(long.riskPremium.every(Number.isFinite)).toBe(true);
  });

  it('rejects a length that is not a whole number of months', () => {
    expect(() => simulateHk(1, hkParams, { years: 1 / 24 })).toThrow(RangeError);
    expect(() => simulateHk(1, hkParams, { years: 0 })).toThrow(RangeError);
  });
});

describe('stationaryDistribution', () => {
  it('matches the m = 4 averages of Table 3, Panel A (pdf p. 29) within stated tolerances', () => {
    // Theirs: premium 3.41% (avg), 3.14% (unconstrained), 3.99% (constrained); within 0.1 points.
    expect(Math.abs(stationary.all.riskPremium - 0.0341)).toBeLessThan(0.001);
    expect(Math.abs(stationary.unconstrained.riskPremium - 0.0314)).toBeLessThan(0.001);
    expect(Math.abs(stationary.constrained.riskPremium - 0.0399)).toBeLessThan(0.001);
    // Theirs: Sharpe ratio 36.95%, 33.79%, 43.19%; within one point.
    expect(Math.abs(stationary.all.sharpe - 0.3695)).toBeLessThan(0.01);
    expect(Math.abs(stationary.unconstrained.sharpe - 0.3379)).toBeLessThan(0.01);
    expect(Math.abs(stationary.constrained.sharpe - 0.4319)).toBeLessThan(0.01);
    // Theirs: interest rate 0.62% (avg; also pdf p. 23), 0.87%, 0.12%; within 0.1 points.
    expect(Math.abs(stationary.all.interestRate - 0.0062)).toBeLessThan(0.001);
    expect(Math.abs(stationary.unconstrained.interestRate - 0.0087)).toBeLessThan(0.001);
    expect(Math.abs(stationary.constrained.interestRate - 0.0012)).toBeLessThan(0.001);
    // Theirs: debt/assets 55.29%, 50.26%, 65.24%; within one point.
    expect(Math.abs(stationary.all.debtToAssets - 0.5529)).toBeLessThan(0.01);
    expect(Math.abs(stationary.unconstrained.debtToAssets - 0.5026)).toBeLessThan(0.01);
    expect(Math.abs(stationary.constrained.debtToAssets - 0.6524)).toBeLessThan(0.01);
  });

  it('spends 66% of months unconstrained: within 3 points of the table\'s 64.45% (the text says 66.45%)', () => {
    expect(Math.abs(stationary.unconstrainedShare - 0.6445)).toBeLessThan(0.03);
    expect(stationary.unconstrainedShare).toBeCloseTo(0.6609, 3);
  });

  it('puts a premium above 6% in 1.5% of months, of the order of Panel B\'s 1.58%', () => {
    const [above3, above6, above9, above12] = stationary.premiumAbove;
    expect(above6.threshold).toBe(0.06);
    expect(above6.share).toBeGreaterThan(0.0158 / 2);
    expect(above6.share).toBeLessThan(0.0158 * 2);
    // Theirs: 93.93%, 0.26% and 0.08% above 3%, 9% and 12%.
    expect(Math.abs(above3.share - 0.9393)).toBeLessThan(0.02);
    expect(above9.share).toBeGreaterThan(0.0026 / 3);
    expect(above9.share).toBeLessThan(0.0026 * 3);
    expect(above12.share).toBeLessThan(above9.share);
  });

  it('gives a histogram of w/P that sums to one, with its median between 0.10 and 0.11 (Figure 4, pdf p. 28)', () => {
    expect(stationary.edges).toHaveLength(101);
    expect(stationary.shares.reduce((a, b) => a + b, 0)).toBeCloseTo(1, 12);
    const below = (edge: number) => stationary.shares.slice(0, Math.round(edge * 100)).reduce((a, b) => a + b, 0);
    expect(below(0.1)).toBeLessThan(0.5);
    expect(below(0.11)).toBeGreaterThan(0.5);
    expect(stationary.months).toBe(1_200_000);
  });

  it('with m = 8 matches Table 3\'s m = 8 column and spends more time unconstrained (80.39%)', () => {
    const wide = stationaryDistribution({ ...hkParams, m: 8 } satisfies HkParams);
    expect(Math.abs(wide.unconstrainedShare - 0.8039)).toBeLessThan(0.03);
    expect(wide.unconstrainedShare).toBeGreaterThan(stationary.unconstrainedShare);
    expect(Math.abs(wide.all.riskPremium - 0.0343)).toBeLessThan(0.001);
    expect(Math.abs(wide.unconstrained.riskPremium - 0.0328)).toBeLessThan(0.001);
    expect(Math.abs(wide.constrained.riskPremium - 0.0407)).toBeLessThan(0.001);
    expect(Math.abs(wide.all.interestRate - 0.0058)).toBeLessThan(0.001);
  });
});

describe('capitalShockPath', () => {
  const shock = capitalShockPath();

  it('drops w/P from 0.15 to 0.05 on its default inputs, and the premium jumps from 3.20% to 4.76%', () => {
    expect(shock.before.capitalShare).toBeCloseTo(0.15, 10);
    expect(shock.before.riskPremium).toBeCloseTo(0.032036, 5);
    expect(shock.capitalShare[0]).toBeCloseTo(0.05, 10);
    expect(shock.riskPremium[0]).toBeCloseTo(0.047559, 5);
    expect(shock.t).toHaveLength(241);
  });

  it('recovers slowly with no further shocks: pinned w/P and premium after 1, 5, 10 and 20 years', () => {
    const pinned: [number, number, number][] = [
      [12, 0.052954, 0.045670],
      [60, 0.061819, 0.040942],
      [120, 0.068887, 0.037931],
      [240, 0.076562, 0.035211],
    ];
    for (const [month, share, premium] of pinned) {
      expect(shock.capitalShare[month]).toBeCloseTo(share, 5);
      expect(shock.riskPremium[month]).toBeCloseTo(premium, 5);
    }
    for (let k = 1; k < shock.t.length; k++) expect(shock.capitalShare[k]).toBeGreaterThan(shock.capitalShare[k - 1]);
    expect(shock.constrained.every(Boolean)).toBe(true);
  });

  it('runs with seeded shocks when given a seed, and rejects a loss larger than the capital share', () => {
    const seeded = capitalShockPath(hkParams, 0.15, 0.1, 20, 7);
    expect(seeded.capitalShare[0]).toBeCloseTo(0.05, 10);
    expect(seeded.capitalShare[240]).toBeCloseTo(0.0515863, 5);
    expect(() => capitalShockPath(hkParams, 0.15, 0.2)).toThrow(RangeError);
    expect(() => capitalShockPath(hkParams, 0.15, -0.01)).toThrow(RangeError);
  });
});
