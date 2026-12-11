import { describe, expect, test } from 'vitest';
import debtJson from '../../data/series/fred-debt-gdp-annual.json';
import treasuryJson from '../../data/series/fred-treasury-monthly.json';
import goyalWelchJson from '../../data/series/goyal-welch-annual.json';
import type { Series } from '../data/series';
import { normalRng } from '../math/rng';
import {
  convenienceRanges, convenienceRegression, convenienceSample, convenienceYield, decayBounds, demandCurve,
  equilibriumSpread, exponentialDemand, type ConvenienceSample, type DemandParams,
} from './convenience';

const goyalWelch = goyalWelchJson as unknown as Series<'goyal-welch-annual'>;
const debt = debtJson as unknown as Series<'fred-debt-gdp-annual'>;
const treasury = treasuryJson as unknown as Series<'fred-treasury-monthly'>;
const PAPER = convenienceSample(goyalWelch, debt, { range: 'paper', treasury });
const OURS = convenienceSample(goyalWelch, debt, { range: 'ours', treasury });

/** A sample built from arrays, for fixtures and simulations. */
function sampleOf(
  debtToGdp: number[], spread: number[], defaultSpread = debtToGdp.map(() => 0), slope = defaultSpread,
): ConvenienceSample {
  return {
    years: debtToGdp.map((_, t) => 1900 + t),
    spread, defaultSpread, slope, debtToGdp,
    logDebtToGdp: debtToGdp.map(Math.log),
    check: null,
  };
}

/** Seeded debt ratios between 0.2 and 1.1, like the US since 1939. */
function simulatedDebt(T: number, seed: number): number[] {
  const z = normalRng(seed);
  return Array.from({ length: T }, () => 0.65 + 0.45 * Math.tanh(z()));
}

describe('convenienceSample', () => {
  test('presets: the paper ends in 2005, ours keeps every year; debt starts in 1939', () => {
    expect(convenienceRanges.paper).toEqual({ first: 1925, last: 2005 });
    expect([PAPER.years[0], PAPER.years.at(-1), PAPER.years.length]).toEqual([1939, 2005, 67]);
    expect([OURS.years[0], OURS.years.at(-1), OURS.years.length]).toEqual([1939, 2025, 87]);
    const decade = convenienceSample(goyalWelch, debt, { range: { first: 1950, last: 1959 } });
    expect(decade.years).toEqual([1950, 1951, 1952, 1953, 1954, 1955, 1956, 1957, 1958, 1959]);
    expect(decade.check).toBeNull();
    expect(() => convenienceSample(goyalWelch, debt, { range: { first: 1900, last: 1930 } })).toThrow(RangeError);
  });

  test('1939 and 2025 rows against the source values (AAA 2.94%, BAA 4.92%, lty 2.26%, tbl 0.04%; debt 44.3%)', () => {
    expect(OURS.spread[0]).toBeCloseTo(0.0294 - 0.0226, 12);
    expect(OURS.defaultSpread[0]).toBeCloseTo(0.0492 - 0.0294, 12);
    expect(OURS.slope[0]).toBeCloseTo(0.0226 - 0.0004, 12);
    expect(OURS.debtToGdp[0]).toBeCloseTo(0.4430793, 12);
    expect(OURS.logDebtToGdp[0]).toBeCloseTo(Math.log(0.4430793), 12);
    expect(OURS.spread.at(-1)).toBeCloseTo(0.0531 - 0.0414, 12);
    expect(OURS.debtToGdp.at(-1)).toBeCloseTo(0.9775093, 12);
  });

  test('check: cs_t tracks AAA minus the December GS20 (corr 0.79, 0.83), not its annual average (0.21, 0.28)', () => {
    const paper = PAPER.check!;
    expect([paper.years[0], paper.years.at(-1), paper.years.length]).toEqual([1977, 2005, 23]);
    expect(paper.years).not.toContain(1990);
    expect(paper.decemberSpread20[0]).toBeCloseTo(0.0819 - 0.0787, 12);
    expect(paper.averageCorrelation).toBeCloseTo(0.2139, 4);
    expect(paper.decemberCorrelation).toBeCloseTo(0.7914, 4);
    const ours = OURS.check!;
    expect(ours.years.length).toBe(43);
    expect(ours.averageCorrelation).toBeCloseTo(0.2810, 4);
    expect(ours.decemberCorrelation).toBeCloseTo(0.8282, 4);
  });
});

describe('convenienceRegression', () => {
  test('recovers b_cs = −0.008 and a Baa–Aaa slope of 0.3 within 0.0006 and 0.03 on 2,000 seeded years', () => {
    const z = normalRng(162);
    const dg = simulatedDebt(2000, 7);
    const def = dg.map(() => 0.01 + 0.004 * Math.abs(z()));
    const slope = dg.map(() => 0.01 * z());
    let e = 0;
    const spread = dg.map((d, t) => {
      e = 0.5 * e + 0.002 * z(); // AR(1) errors, as annual spreads are persistent
      return 0.002 - 0.008 * Math.log(d) + 0.3 * def[t] + e;
    });
    const fit = convenienceRegression(sampleOf(dg, spread, def, slope), ['defaultSpread', 'slope']);
    expect(Math.abs(fit.semiElasticity.estimate + 0.008)).toBeLessThan(0.0006);
    expect(Math.abs(fit.controlSlopes[0].estimate - 0.3)).toBeLessThan(0.03);
    expect(Math.abs(fit.controlSlopes[1].estimate)).toBeLessThan(0.03);
    expect([fit.nobs, fit.lags, fit.controls]).toEqual([2000, 1, ['defaultSpread', 'slope']]);
  });

  test('Newey–West standard error with 1 lag matches the hand formula on six points (0.00019257)', () => {
    const dg = [0.25, 0.4, 0.55, 0.7, 0.45, 0.3];
    const spread = [0.012, 0.0095, 0.007, 0.0062, 0.0081, 0.011];
    const fit = convenienceRegression(sampleOf(dg, spread));
    // Var(b) = Σ e_t² w_t² + 2 · (1 − 1/2) Σ e_t e_{t−1} w_t w_{t−1}, w_t = (x_t − x̄)/Σ(x − x̄)², x = log dg.
    const x = dg.map(Math.log);
    const xBar = x.reduce((s, v) => s + v, 0) / 6;
    const yBar = spread.reduce((s, v) => s + v, 0) / 6;
    const sxx = x.reduce((s, v) => s + (v - xBar) ** 2, 0);
    const b = x.reduce((s, v, t) => s + (v - xBar) * (spread[t] - yBar), 0) / sxx;
    const e = spread.map((y, t) => y - yBar - b * (x[t] - xBar));
    const w = x.map((v) => (v - xBar) / sxx);
    const variance = e.reduce((s, et, t) => s + et * et * w[t] * w[t] + (t > 0 ? et * e[t - 1] * w[t] * w[t - 1] : 0), 0);
    expect(fit.semiElasticity.estimate).toBeCloseTo(-0.005932578744, 12);
    expect(fit.semiElasticity.standardError).toBeCloseTo(Math.sqrt(variance), 14);
    expect(fit.semiElasticity.standardError).toBeCloseTo(0.000192574955, 12);
    expect(fit.intercept.estimate).toBeCloseTo(0.003766190349, 12);
  });

  test('line and points: the line spans the sample at mean controls; one point per year', () => {
    const fit = convenienceRegression(OURS, ['defaultSpread']);
    expect(fit.points).toHaveLength(87);
    expect(fit.points[0]).toEqual({ year: 1939, debtToGdp: OURS.debtToGdp[0], spread: OURS.spread[0] });
    expect(fit.line).toHaveLength(41);
    expect(fit.line[0].debtToGdp).toBeCloseTo(Math.min(...OURS.debtToGdp), 12);
    expect(fit.line.at(-1)!.debtToGdp).toBeCloseTo(Math.max(...OURS.debtToGdp), 12);
    const meanDefault = OURS.defaultSpread.reduce((s, v) => s + v, 0) / 87;
    const at = fit.intercept.estimate + fit.controlSlopes[0].estimate * meanDefault;
    expect(fit.line[10].spread).toBeCloseTo(at + fit.semiElasticity.estimate * Math.log(fit.line[10].debtToGdp), 14);
  });

  // Pinned on the committed data. Table I, Panel A (pdf p. 45), in percent: −0.78, −0.75, −0.80; R² 0.52, 0.53, 0.55.
  test.each([
    ['paper', [], -0.0040189, -3.5980, 0.19827],
    ['paper', ['defaultSpread'], -0.0023573, -1.8834, 0.30203],
    ['paper', ['defaultSpread', 'slope'], -0.0023794, -1.8789, 0.30212],
    ['ours', [], 0.00041967, 0.3450, 0.0019951],
    ['ours', ['defaultSpread'], 0.0024866, 2.1110, 0.29889],
    ['ours', ['defaultSpread', 'slope'], 0.0025006, 2.1341, 0.29906],
  ] as const)('%s preset with controls %j: b_cs, its t-statistic and R²', (range, controls, b, t, r2) => {
    const fit = convenienceRegression(range === 'paper' ? PAPER : OURS, controls);
    expect(fit.semiElasticity.estimate).toBeCloseTo(b, 7);
    expect(fit.semiElasticity.tStat).toBeCloseTo(t, 3);
    expect(fit.r2).toBeCloseTo(r2, 5);
  });

  test('paper preset, both controls: the Baa–Aaa slope 0.270 (t 3.27) and the slope 0.0024 (t 0.09)', () => {
    const [def, slope] = convenienceRegression(PAPER, ['defaultSpread', 'slope']).controlSlopes;
    expect(def.estimate).toBeCloseTo(0.27018, 5);
    expect(def.tStat).toBeCloseTo(3.2683, 3);
    expect(slope.estimate).toBeCloseTo(0.0023660, 6);
    expect(slope.tStat).toBeCloseTo(0.0947, 3);
  });
});

describe('exponentialDemand and convenienceYield', () => {
  test('convenienceYield reproduces the paper: 2.48 e^{−3.19 × 0.37} = 0.76 and 2.73 e^{−3.61 × 0.37} = 0.72 points', () => {
    expect(convenienceYield({ limit: 0.0006, scale: 0.0248, decay: -3.19 }, 0.37)).toBeCloseTo(0.0076182, 7);
    expect(convenienceYield({ limit: 0.001, scale: 0.0273, decay: -3.61 }, 0.37)).toBeCloseTo(0.0071792, 7);
  });

  test('recovers Table VII column (1) parameters within bands on 2,000 seeded years', () => {
    const truth = { limit: 0.0006, scale: 0.0248, decay: -3.19 };
    const z = normalRng(46);
    const dg = simulatedDebt(2000, 3);
    const spread = dg.map((d) => truth.limit + convenienceYield(truth, d) + 0.001 * z());
    const fit = exponentialDemand(sampleOf(dg, spread));
    expect(fit.converged).toBe(true);
    expect(fit.atBound).toBe(false);
    expect(Math.abs(fit.params.decay - truth.decay)).toBeLessThan(0.25);
    expect(Math.abs(fit.params.scale - truth.scale)).toBeLessThan(0.002);
    expect(Math.abs(fit.params.limit - truth.limit)).toBeLessThan(0.0005);
    expect(Math.abs(convenienceYield(fit.params, 0.37) - convenienceYield(truth, 0.37))).toBeLessThan(0.0003);
    expect(fit.limit.standardError).toBeGreaterThan(0);
    expect(fit.line[0].spread).toBeCloseTo(fit.params.limit + convenienceYield(fit.params, fit.line[0].debtToGdp), 14);
  });

  test('the fitted convenience yield is positive, falls with debt and tends to 0 as debt grows', () => {
    const { params } = exponentialDemand(PAPER);
    const values = [0.1, 0.37, 1, 3, 10].map((d) => convenienceYield(params, d));
    values.forEach((v) => expect(v).toBeGreaterThan(0));
    values.slice(1).forEach((v, i) => expect(v).toBeLessThan(values[i]));
    expect(convenienceYield(params, 10)).toBeLessThan(1e-20);
  });

  // Table VII (pdf p. 51), in percent: b0 0.06, b1 2.48, b2 −3.19, R² 0.55; cy(0.37) is 76 (column 1) or 72 bp.
  test('paper preset pinned: cs_∞ 0.35%, cy_0 2.16%, b_cy −5.76, R² 0.236, cy at 2005 debt (0.352) 0.28%', () => {
    const fit = exponentialDemand(PAPER);
    expect(fit.params.limit).toBeCloseTo(0.0035029, 6);
    expect(fit.params.scale).toBeCloseTo(0.021646, 5);
    expect(fit.params.decay).toBeCloseTo(-5.7604, 3);
    expect(fit.decay.tStat).toBeCloseTo(-1.975, 2);
    expect(fit.r2).toBeCloseTo(0.23627, 4);
    expect(convenienceYield(fit.params, PAPER.debtToGdp.at(-1)!)).toBeCloseTo(0.0028465, 6);
    expect(convenienceYield(fit.params, 0.37)).toBeCloseTo(0.0025689, 6);
    const controlled = exponentialDemand(PAPER, ['defaultSpread', 'slope']);
    expect(convenienceYield(controlled.params, 0.37)).toBeCloseTo(0.0016608, 6);
    expect(controlled.controlSlopes).toHaveLength(2);
  });

  test('ours preset pinned: no decline with debt, so b_cy ends on its bound and cy at 2025 debt (0.978) is negative', () => {
    const fit = exponentialDemand(OURS);
    expect(fit.atBound).toBe(true);
    expect(fit.params.decay).toBeCloseTo(decayBounds[1], 6);
    expect(fit.params.scale).toBeLessThan(0);
    expect(convenienceYield(fit.params, OURS.debtToGdp.at(-1)!)).toBeCloseTo(-0.015308, 5);
  });
});

describe('demandCurve and equilibriumSpread', () => {
  const log: DemandParams = { form: 'log', intercept: 0.002, semiElasticity: -0.0078 };
  const exponential: DemandParams = { form: 'exponential', limit: 0.001, scale: 0.0273, decay: -3.61 };

  test('both forms slope down over the grid, which runs from 0.05 to 1.2 by default', () => {
    for (const params of [log, exponential]) {
      const curve = demandCurve(params);
      expect(curve).toHaveLength(116);
      expect(curve[0].debtToGdp).toBeCloseTo(0.05, 12);
      expect(curve.at(-1)!.debtToGdp).toBeCloseTo(1.2, 12);
      curve.slice(1).forEach((p, i) => expect(p.spread).toBeLessThan(curve[i].spread));
    }
    expect(demandCurve(log, { low: 0.2, high: 0.6, points: 5 }).map((p) => p.debtToGdp)).toEqual([0.2, 0.3, 0.4, 0.5, 0.6]);
  });

  test('the equilibrium lies on the demand curve at the supply and falls as supply rises', () => {
    for (const params of [log, exponential, { ...exponential, shifter: 1.5 }]) {
      const [onCurve] = demandCurve(params, { low: 0.37, high: 0.5, points: 2 });
      expect(equilibriumSpread(params, 0.37).spread).toBeCloseTo(onCurve.spread, 15);
      const spreads = [0.2, 0.37, 0.6, 1].map((d) => equilibriumSpread(params, d).spread);
      spreads.slice(1).forEach((s, i) => expect(s).toBeLessThan(spreads[i]));
    }
  });

  test('the paper\'s 1.7 and 3.6 bp per point: b_cs = −0.66% gives −1.76 bp and −1.40% gives −3.73 bp at 0.37', () => {
    expect(equilibriumSpread({ form: 'log', intercept: 0, semiElasticity: -0.0066 }, 0.37).perPoint).toBeCloseTo(-0.000176010, 9);
    expect(equilibriumSpread({ form: 'log', intercept: 0, semiElasticity: -0.014 }, 0.37).perPoint).toBeCloseTo(-0.000373355, 9);
  });

  test('convenience yield: the spread minus cs_∞ in the exponential form (0.72 points at 0.37), null in the log form', () => {
    const point = equilibriumSpread(exponential, 0.37);
    expect(point.convenienceYield).toBeCloseTo(0.0071792, 7);
    expect(point.spread).toBeCloseTo(0.001 + 0.0071792, 7);
    expect(equilibriumSpread(log, 0.37).convenienceYield).toBeNull();
  });

  test('a shifter ξ = 2 doubles the debt needed for each spread and raises the spread at a given supply', () => {
    for (const params of [log, exponential]) {
      const shifted = { ...params, shifter: 2 };
      expect(equilibriumSpread(shifted, 0.74).spread).toBeCloseTo(equilibriumSpread(params, 0.37).spread, 15);
      expect(equilibriumSpread(shifted, 0.37).spread).toBeGreaterThan(equilibriumSpread(params, 0.37).spread);
    }
    expect(equilibriumSpread({ ...log, shifter: 2 }, 0.37).spread - equilibriumSpread(log, 0.37).spread)
      .toBeCloseTo(0.0078 * Math.log(2), 15);
    expect(() => equilibriumSpread({ ...log, shifter: 0 }, 0.37)).toThrow(RangeError);
    expect(() => equilibriumSpread(log, 0)).toThrow(RangeError);
  });
});
