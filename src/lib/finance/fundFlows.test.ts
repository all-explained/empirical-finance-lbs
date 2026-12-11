import { describe, expect, it } from 'vitest';
import { cdf } from '../math/normal';
import { normalRng } from '../math/rng';
import {
  activeAmount, activeShare, beliefFromSize, bgParams, criticalSize, exitBelief, expectedFlowByAge, flowOfFunds,
  indexedAmount, liquidationReturn, minimumSize, netAlphaAtFixedSize, netReturnVolatility, newMoneyFlow,
  posteriorSkill, simulateCohort, simulateFund, sizeFromBelief, skillAboveFeeShare, survivalCurve, unitCost,
} from './fundFlows';

// Berk & Green (2004), NBER working paper 9275; pages are pdf pages. Table 1 (pdf p. 28): f = 1.5%, σ = 20% (ω = 25),
// α_0 = φ_0 = 6.5%, τ_0 = η = 6% (γ ≈ 277), α^min = φ̄ = 3%; q^min = $5 million (pdf p. 31).
const table1 = bgParams();
const gamma = 1 / 0.06 ** 2;
const omega = 1 / 0.2 ** 2;
const weight = (age: number) => omega / (gamma + (age + 1) * omega);
// A fee of 2% with Table 1's a_C and FC: q^min = 3.75 < q^c = 6.67, so funds between them run every dollar actively.
const constrained = bgParams({ fee: 0.02 });

describe('bgParams', () => {
  it('is Table 1 with a_C = f/q^min and FC = f q^min, so q_0/q^min ≈ 4.7 and FC ≈ $75,000 (pdf pp. 27–31)', () => {
    expect(table1).toEqual({
      periodsPerYear: 1, fee: 0.015, sigma: 0.2, priorMean: 0.065, priorSd: 0.06, costCoefficient: 0.003, fixedCost: 0.075,
    });
    const q0 = sizeFromBelief(table1.priorMean, table1);
    expect(Math.abs(q0 / minimumSize(table1) - 4.7)).toBeLessThan(0.05);
    expect(Math.abs(table1.fixedCost * 1e6 - 75000)).toBeLessThan(1000);
    // q_0 = α_0²/(4 a_C f) = 0.065²/(4 · 0.003 · 0.015) = 23.47, "around $25 million" (pdf p. 31).
    expect(q0).toBeCloseTo(0.065 ** 2 / (4 * 0.003 * 0.015), 12);
  });

  it('keeps a_C and FC when only the fee changes, and checks its inputs', () => {
    expect(constrained.costCoefficient).toBe(0.003);
    expect(constrained.fixedCost).toBe(0.075);
    expect(() => bgParams({ periodsPerYear: 0 })).toThrow(RangeError);
    expect(() => bgParams({ sigma: -1 })).toThrow(RangeError);
  });

  it('turns the year into m periods: rates over m, σ over √m, sizes unchanged', () => {
    const monthly = bgParams({ periodsPerYear: 12 });
    expect(monthly.fee).toBeCloseTo(0.015 / 12, 15);
    expect(monthly.sigma).toBeCloseTo(0.2 / Math.sqrt(12), 15);
    expect(monthly.priorSd).toBeCloseTo(0.005, 15);
    expect(minimumSize(monthly)).toBeCloseTo(5, 12);
    expect(criticalSize(monthly)).toBeCloseTo(5, 12);
    expect(sizeFromBelief(0.08 / 12, monthly)).toBeCloseTo(sizeFromBelief(0.08, table1), 10);
    // After 12 months the belief has the annual τ_1, divided by 12: precision 144(1/τ_0² + 1/σ²).
    const months = posteriorSkill({ mean: monthly.priorMean, variance: monthly.priorSd ** 2 }, new Array(12).fill(0), monthly.sigma);
    expect(12 * Math.sqrt(months[11].variance)).toBeCloseTo(1 / Math.sqrt(gamma + omega), 12);
  });
});

describe('sizes and beliefs', () => {
  it('gives q^c = f/a_C (eq. 39), q^min = FC/f and α^min = 2f at Table 1 (Table 1, eq. 57)', () => {
    expect(criticalSize(table1)).toBeCloseTo(5, 12);
    expect(minimumSize(table1)).toBeCloseTo(5, 12);
    expect(exitBelief(table1)).toBeCloseTo(0.03, 14);
    expect(criticalSize(constrained)).toBeCloseTo(0.02 / 0.003, 12);
    expect(minimumSize(constrained)).toBeCloseTo(3.75, 12);
    expect(exitBelief(constrained)).toBeCloseTo(0.003 * 3.75 + 0.02, 14);
  });

  it('splits a fund by Proposition 1 (eqs. 20–23) in both cases', () => {
    // Interior, Table 1, q = 20: q^act = √(20 · 0.015/0.003) = 10, w^act = 1/2, c = 2f.
    expect(activeAmount(20, table1)).toBeCloseTo(10, 12);
    expect(indexedAmount(20, table1)).toBeCloseTo(10, 12);
    expect(activeShare(20, table1)).toBeCloseTo(0.5, 14);
    expect(unitCost(20, table1)).toBeCloseTo(0.03, 14);
    // Constrained, f = 2%, q = 5 < q^c: every dollar active, c = a_C q + f = 0.035.
    expect(activeAmount(5, constrained)).toBe(5);
    expect(indexedAmount(5, constrained)).toBe(0);
    expect(activeShare(5, constrained)).toBe(1);
    expect(unitCost(5, constrained)).toBeCloseTo(0.035, 14);
    for (const [q, p] of [[20, table1], [5, constrained], [12, constrained]] as const) {
      const act = activeAmount(q, p);
      // c(q) = (C(q^act) + q f)/q (eq. 2); interior, C'(q^act) = 2 a_C q^act = α̂ (eq. 14).
      expect(unitCost(q, p)).toBeCloseTo((p.costCoefficient * act * act + q * p.fee) / q, 14);
      if (q >= criticalSize(p)) expect(2 * p.costCoefficient * act).toBeCloseTo(beliefFromSize(q, p), 14);
    }
    expect(() => activeShare(-1, table1)).toThrow(RangeError);
  });

  it('inverts beliefFromSize with sizeFromBelief to 1e-12 in both cases (eqs. 37 and 53)', () => {
    for (const p of [table1, constrained]) {
      for (const q of [0.5, 3.75, 5, 6, 6.67, 10, 23.47, 100]) {
        expect(Math.abs(sizeFromBelief(beliefFromSize(q, p), p) - q) / q).toBeLessThan(1e-12);
      }
      for (const phi of [p.fee + 1e-3, 0.03, 0.035, 0.04, 0.065, 0.2]) {
        expect(Math.abs(beliefFromSize(sizeFromBelief(phi, p), p) - phi)).toBeLessThan(1e-12);
      }
    }
    expect(sizeFromBelief(0.01, table1)).toBe(0);
  });

  it('gives investors a zero expected net return at every size (eq. 3)', () => {
    for (const p of [table1, constrained]) {
      for (const q of [0.5, 3, 5, 6, 8, 20, 50, 400]) {
        expect(Math.abs(netAlphaAtFixedSize(beliefFromSize(q, p), q, p))).toBeLessThan(1e-12);
      }
    }
    // A true α of 10% at a frozen q = 20: w^act α − c = 0.5 · 0.10 − 0.03 = 2% a year.
    expect(netAlphaAtFixedSize(0.1, 20, table1)).toBeCloseTo(0.02, 14);
  });

  it('gives the volatility of investor returns of eq. (50), σ · 2f/α̂ above q^c, and σ below', () => {
    for (const q of [5, 23.47, 80]) {
      const varianceEq50 = (1 / omega) * (2 * table1.fee / beliefFromSize(q, table1)) ** 2;
      expect(netReturnVolatility(q, table1)).toBeCloseTo(Math.sqrt(varianceEq50), 14);
    }
    expect(netReturnVolatility(5, constrained)).toBe(0.2);
  });

  it('finds that about 80% of managers beat the fee on the first dollar (pdf pp. 30–31)', () => {
    expect(skillAboveFeeShare(table1)).toBeCloseTo(cdf((0.065 - 0.015) / 0.06), 15);
    expect(Math.abs(skillAboveFeeShare(table1) - 0.8)).toBeLessThan(0.01);
  });
});

describe('learning and flows', () => {
  it('is eq. (28) written out by hand to 1e-14', () => {
    const returns = [0.25, -0.31, 0.04, 0.12, -0.08, 0.5, -0.02];
    const path = posteriorSkill({ mean: 0.065, variance: 0.06 ** 2 }, returns, 0.2);
    let phi = 0.065;
    returns.forEach((R, i) => {
      const t = i + 1;
      phi = ((gamma + (t - 1) * omega) * phi + omega * R) / (gamma + t * omega);
      expect(Math.abs(path[i].mean - phi)).toBeLessThan(1e-14);
      expect(path[i].variance).toBeCloseTo(1 / (gamma + t * omega), 15);
    });
  });

  it('is zero at r = 0 and matches eq. (43) by hand at three points', () => {
    for (const [phi, age] of [[0.03, 0], [0.065, 3], [0.12, 10]]) expect(flowOfFunds(phi, 0, age, table1)).toBe(0);
    expect(flowOfFunds(0.035, 0, 2, constrained)).toBe(0);
    for (const [phi, r, age] of [[0.065, 0.1, 0], [0.05, -0.05, 2], [0.09, 0.3, 9]]) {
      const k = weight(age);
      expect(flowOfFunds(phi, r, age, table1)).toBeCloseTo((r / 0.015) * k + (r * r / (4 * 0.015 ** 2)) * k * k, 13);
    }
  });

  it('equals the change in sizeFromBelief after one posteriorSkill step to 1e-12, in all four cases', () => {
    const cases: [number, number, number][] = [
      [0.065, 0.12, 4], [0.05, -0.1, 1], // above q^c before and after (eq. 43)
      [0.033, 0.03, 2], // below q^c before and after (eq. 61)
      [0.036, 0.3, 1], // crosses q^c upward (eq. 62)
      [0.045, -0.06, 1], // crosses q^c downward (eq. 63)
    ];
    const seen = new Set<string>();
    for (const [phi, r, age] of cases) {
      const q = sizeFromBelief(phi, constrained);
      const R = (r + unitCost(q, constrained)) / activeShare(q, constrained);
      const prior = { mean: phi, variance: 1 / (1 / constrained.priorSd ** 2 + age / constrained.sigma ** 2) };
      const next = posteriorSkill(prior, [R], constrained.sigma)[0].mean;
      expect(next).toBeGreaterThanOrEqual(exitBelief(constrained));
      seen.add(`${phi < 0.04}${next < 0.04}`);
      expect(Math.abs(flowOfFunds(phi, r, age, constrained) - (sizeFromBelief(next, constrained) / q - 1))).toBeLessThan(1e-12);
    }
    expect(seen.size).toBe(4);
  });

  it('closes the fund below the liquidation return of eq. (44)', () => {
    for (const [phi, age] of [[0.065, 0], [0.04, 3], [0.1, 12]]) {
      const rStar = liquidationReturn(phi, age, table1);
      expect(rStar).toBeCloseTo(2 * ((0.03 - phi) / phi) * 0.015 / weight(age), 13);
      expect(flowOfFunds(phi, rStar - 1e-9, age, table1)).toBe(-1);
      // Just above r*, the fund shrinks to q^min.
      expect(flowOfFunds(phi, rStar + 1e-9, age, table1)).toBeCloseTo(5 / sizeFromBelief(phi, table1) - 1, 6);
    }
    expect(liquidationReturn(exitBelief(table1), 4, table1)).toBeCloseTo(0, 15);
    // Every fund closes below −2f(γ + tω)/ω (pdf p. 22): r* tends to it as α̂ grows.
    expect(liquidationReturn(1e6, 2, table1)).toBeCloseTo(-2 * 0.015 / weight(2), 6);
    expect(() => flowOfFunds(0.02, 0.1, 1, table1)).toThrow(RangeError);
  });

  it('gives the flow of new money of eq. (46), −1 at liquidation', () => {
    for (const [phi, r, age] of [[0.065, 0.1, 0], [0.05, -0.05, 2], [0.09, 0.3, 9]]) {
      const k = weight(age);
      expect(newMoneyFlow(phi, r, age, table1)).toBeCloseTo((k / 0.015 - 1) * r + (r * k) ** 2 / (4 * 0.015 ** 2), 13);
    }
    expect(newMoneyFlow(0.065, -0.5, 0, table1)).toBe(-1);
    expect(newMoneyFlow(0.035, -0.02, 2, constrained)).toBeCloseTo(flowOfFunds(0.035, -0.02, 2, constrained) + 0.02, 15);
  });
});

/** Survival and the density over survivors, integrating α out first: given the history, α ~ N(α̂_{t−1}, τ²_{t−1}), so
 * α̂_t ~ N(α̂_{t−1}, τ²_{t−1} − τ²_t), a martingale. A different route to Proposition 4, on a trapezoid grid. */
function martingaleSurvival(periods: number, gridSize: number) {
  const floor = 0.03;
  const top = 0.065 + 8 * 0.06;
  const h = (top - floor) / (gridSize - 1);
  const grid = Array.from({ length: gridSize }, (_, i) => floor + i * h);
  const trap = grid.map((_, i) => (i === 0 || i === gridSize - 1 ? h / 2 : h));
  const tau2 = (t: number) => 1 / (gamma + t * omega);
  const normal = (x: number, m: number, s: number) => Math.exp(-0.5 * ((x - m) / s) ** 2) / (s * Math.sqrt(2 * Math.PI));
  let p = grid.map((x) => normal(x, 0.065, Math.sqrt(tau2(0) - tau2(1))));
  const survival = [p.reduce((s, v, i) => s + v * trap[i], 0)];
  for (let t = 2; t <= periods; t++) {
    const s = Math.sqrt(tau2(t - 1) - tau2(t));
    const prev = p;
    p = grid.map((x) => prev.reduce((sum, v, i) => sum + v * trap[i] * normal(x, grid[i], s), 0));
    survival.push(p.reduce((sum, v, i) => sum + v * trap[i], 0));
  }
  return survival;
}

describe('survival', () => {
  const curve = survivalCurve(table1, 20);

  it('matches the model bars of Figure 2 (pdf p. 29) for years 1 to 5, read off the figure to ±1 point', () => {
    // Read from the figure: about 97.5, 92.5, 87.5, 83 and 80%.
    [0.975, 0.925, 0.875, 0.83, 0.8].forEach((bar, i) => expect(Math.abs(curve.survival[i] - bar)).toBeLessThan(0.01));
  });

  it('matches a seeded Monte Carlo of 200,000 funds within three standard errors for years 1 to 10', () => {
    const n = 200000;
    const alive = new Array(10).fill(0);
    for (const fund of simulateCohort(7, table1, n, 10)) {
      for (let t = 1; t <= 10; t++) if (fund.closingPeriod === null || fund.closingPeriod > t) alive[t - 1]++;
    }
    alive.forEach((count, i) => {
      const share = count / n;
      expect(Math.abs(curve.survival[i] - share)).toBeLessThan(3 * Math.sqrt(share * (1 - share) / n));
    });
  });

  it('matches the martingale form of Proposition 4, and the grid error is as the doc comment says', () => {
    const fine = survivalCurve(table1, 10, 1201);
    const reference = martingaleSurvival(10, 2401);
    fine.survival.forEach((value, i) => expect(Math.abs(value - reference[i])).toBeLessThan(3e-5));
    curve.survival.slice(0, 10).forEach((value, i) => expect(Math.abs(value - reference[i])).toBeLessThan(3e-4));
  });

  it('has densities that integrate to π^surv_t over the grid from α^min', () => {
    const h = curve.grid[1] - curve.grid[0];
    expect(curve.grid[0]).toBe(exitBelief(table1));
    curve.density.forEach((row, t) => {
      const mass = row.reduce((sum, v, i) => sum + v * (i === 0 || i === row.length - 1 ? h / 2 : h), 0);
      expect(mass).toBeCloseTo(curve.survival[t], 14);
    });
    expect(() => survivalCurve(bgParams({ priorMean: 0.02 }), 3)).toThrow(RangeError);
  });
});

describe('expectedFlowByAge', () => {
  const curve = survivalCurve(table1, 20);

  it('is zero at r = 0 and closed-form for r > 0, as Figure 1 draws it (pdf p. 24)', () => {
    for (const age of [0, 2, 5, 10, 20]) {
      const k = weight(age);
      const flows = expectedFlowByAge(table1, age, [0, 0.1, 0.38], curve);
      expect(flows[0]).toBeCloseTo(0, 14);
      for (const [i, r] of [[1, 0.1], [2, 0.38]]) expect(flows[i]).toBeCloseTo((k / 0.015 - 1) * r + (k * r) ** 2 / (4 * 0.015 ** 2), 13);
    }
    // Figure 1: the 2-year curve ends near 2.2 at r ≈ 0.38, and the 20-year curve near 1.8 at r ≈ 0.9.
    expect(expectedFlowByAge(table1, 2, [0.38], curve)[0]).toBeCloseTo(2.22, 2);
    expect(expectedFlowByAge(table1, 20, [0.9], curve)[0]).toBeCloseTo(1.84, 2);
  });

  it('is −1 when every fund closes, r ≤ −2f(γ + tω)/ω (pdf p. 22)', () => {
    for (const age of [2, 5, 10, 20]) {
      const r = -2 * 0.015 / weight(age) - 1e-6;
      expect(expectedFlowByAge(table1, age, [r], curve)[0]).toBe(-1);
    }
  });

  it('matches eq. (47) with ρ(r) for r < 0', () => {
    for (const age of [2, 5, 10, 20]) {
      const k = weight(age);
      const { grid, density } = { grid: curve.grid, density: curve.density[age - 1] };
      // ∫ from x to the top of the linear interpolant of the density.
      const tail = (x: number) => {
        let sum = 0;
        for (let i = 0; i < grid.length - 1; i++) {
          const [a, b] = [grid[i], grid[i + 1]];
          if (b <= x) continue;
          const lo = Math.max(a, x);
          const at = (y: number) => density[i] + ((y - a) / (b - a)) * (density[i + 1] - density[i]);
          sum += 0.5 * (at(lo) + at(b)) * (b - lo);
        }
        return sum;
      };
      const total = tail(0.03);
      for (const r of [-0.4, -0.25, -0.1, -0.02]) {
        if (r <= -2 * 0.015 / k) continue;
        const rho = 0.03 / (1 + (r / (2 * 0.015)) * k);
        const kept = tail(Math.max(0.03, rho)) / total;
        const eq47 = (k / 0.015 - 1) * r * kept + (k / (2 * 0.015)) ** 2 * r * r * kept - (1 - kept);
        expect(Math.abs(expectedFlowByAge(table1, age, [r], curve)[0] - eq47)).toBeLessThan(1e-10);
      }
    }
  });

  it('is within 1e-3 of the same average on a fine grid, and starts from α_0 at age 0', () => {
    const fine = survivalCurve(table1, 5, 1201);
    const returns = [-0.35, -0.2, -0.05];
    const coarse = expectedFlowByAge(table1, 5, returns, curve);
    expectedFlowByAge(table1, 5, returns, fine).forEach((value, i) => expect(Math.abs(coarse[i] - value)).toBeLessThan(1e-3));
    expect(expectedFlowByAge(table1, 0, [-0.1, 0.2])).toEqual([newMoneyFlow(0.065, -0.1, 0, table1), newMoneyFlow(0.065, 0.2, 0, table1)]);
  });
});

describe('simulated funds', () => {
  it('follows the economy period by period, with a given α and the same shocks for every α', () => {
    const fund = simulateFund(11, table1, 30, 0.08);
    const other = simulateFund(11, table1, 30, 0.02);
    const z = normalRng(11);
    z();
    expect(fund.alpha).toBe(0.08);
    expect(fund.startSize).toBeCloseTo(23.47222222, 7);
    expect(fund.periods[0].activeReturn).toBeCloseTo(0.08 + 0.2 * z(), 15);
    expect(other.periods[0].activeReturn - fund.periods[0].activeReturn).toBeCloseTo(-0.06, 15);
    const beliefs = posteriorSkill({ mean: 0.065, variance: 0.06 ** 2 }, fund.periods.map((p) => p.activeReturn), 0.2);
    fund.periods.forEach((p, i) => {
      expect(p.t).toBe(i + 1);
      expect(p.size).toBe(i === 0 ? fund.startSize : fund.periods[i - 1].sizeEnd);
      expect(p.active + p.indexed).toBeCloseTo(p.size, 12);
      expect(p.netReturn).toBeCloseTo(activeShare(p.size, table1) * p.activeReturn - unitCost(p.size, table1), 15);
      expect(p.grossReturn).toBeCloseTo(p.netReturn + 0.015, 15);
      expect(p.fees).toBeCloseTo(0.015 * p.size, 15);
      expect(Math.abs(p.belief - beliefs[i].mean)).toBeLessThan(1e-14);
      expect(p.beliefSd).toBeCloseTo(Math.sqrt(beliefs[i].variance), 15);
      expect(p.flow).toBeCloseTo(p.belief < 0.03 ? -1 : flowOfFunds(i === 0 ? 0.065 : beliefs[i - 1].mean, p.netReturn, i, table1), 10);
    });
    expect(simulateFund(11, table1, 30, 0.08)).toEqual(fund);
  });

  it('closes a fund the period its belief falls below α^min, with flow −1 and size 0', () => {
    const closed = simulateCohort(3, table1, 200, 20).find((fund) => fund.closingPeriod !== null)!;
    const last = closed.periods[closed.periods.length - 1];
    expect(last.t).toBe(closed.closingPeriod);
    expect(last.belief).toBeLessThan(0.03);
    expect([last.sizeEnd, last.flow]).toEqual([0, -1]);
    closed.periods.slice(0, -1).forEach((p) => expect(p.belief).toBeGreaterThanOrEqual(0.03));
  });

  it('gives a zero mean net return across funds alive at the start of each year (eq. 3), within three standard errors', () => {
    const cohort = simulateCohort(5, table1, 50000, 5);
    for (let t = 1; t <= 5; t++) {
      const returns = cohort.flatMap((fund) => (fund.periods.length >= t ? [fund.periods[t - 1].netReturn] : []));
      const mean = returns.reduce((s, r) => s + r, 0) / returns.length;
      const sd = Math.sqrt(returns.reduce((s, r) => s + (r - mean) ** 2, 0) / (returns.length - 1));
      expect(Math.abs(mean)).toBeLessThan(3 * sd / Math.sqrt(returns.length));
    }
    // A fund with known skill earns netAlphaAtFixedSize at its start size in the first period, on average.
    const firsts = Array.from({ length: 4000 }, (_, s) => simulateFund(s, table1, 1, 0.1).periods[0].netReturn);
    const mean = firsts.reduce((s, r) => s + r, 0) / firsts.length;
    const se = netReturnVolatility(sizeFromBelief(0.065, table1), table1) / Math.sqrt(firsts.length);
    expect(Math.abs(mean - netAlphaAtFixedSize(0.1, sizeFromBelief(0.065, table1), table1))).toBeLessThan(3 * se);
  });

  it('runs a monthly economy whose sizes match the annual one', () => {
    const monthly = bgParams({ periodsPerYear: 12 });
    const fund = simulateFund(2, monthly, 24, 0.08 / 12);
    expect(fund.startSize).toBeCloseTo(sizeFromBelief(0.065, table1), 10);
    expect(fund.periods[0].fees).toBeCloseTo(fund.startSize * 0.015 / 12, 14);
    expect(() => simulateCohort(1, table1, -1, 5)).toThrow(RangeError);
  });
});
