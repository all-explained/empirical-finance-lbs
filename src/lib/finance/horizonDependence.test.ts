import { describe, expect, it } from 'vitest';
import { loadSeries, type Series } from '../data/series';
import { mulberry32 } from '../math/rng';
import { jumpEntropy } from './entropy';
import { campbellCochraneParameters, habitLogSdf, steadyStateSurplus } from './habit';
import {
  arma11Coefficients, campbellCochraneHorizon, campbellCochraneHorizonParams, dataHorizonDependence,
  differenceHabitParams, differenceHabitSdf, horizonDependenceBand, jumpHorizon, jumpPresets, maSdf, maxHorizon,
  powerUtilityParams, powerUtilitySdf, ratioHabitParams, ratioHabitSdf, recursiveParams, recursiveSdf,
  vasicekCalibration,
} from './horizonDependence';

const gsw = await loadSeries('gsw-svensson-parameters');

describe('maSdf', () => {
  it('gives an i.i.d. SDF H(n) = 0 and multiperiod entropy n times the one-period value', () => {
    const sdf = maSdf([0.2]);
    expect(sdf.entropy).toBeCloseTo(0.02, 15);
    for (const n of [1, 12, 60, 120, 500]) {
      expect(sdf.multiperiodEntropy(n)).toBeCloseTo(n * 0.02, 12);
      expect(sdf.entropyPerPeriod(n)).toBeCloseTo(0.02, 15);
      expect(sdf.horizonDependence(n)).toBeCloseTo(0, 15);
      expect(sdf.meanYieldSpread(n)).toBeCloseTo(0, 15);
      expect(sdf.meanExcessReturn(n)).toBeCloseTo(0, 15);
    }
  });

  it('matches eqs. (12)–(14) by hand for the MA(1) ω = (0.2, −0.05), and treats later weights as zero', () => {
    // Ω_0 = 0.2 and Ω_j = 0.15 for j ≥ 1, so Σ_{j≤n} Ω_{j−1}² = 0.04 + 0.0225(n − 1).
    const sdf = maSdf([0.2, -0.05]);
    expect(sdf.partialSums).toEqual([0.2, 0.15000000000000002]);
    expect(sdf.multiperiodEntropy(3)).toBeCloseTo((0.04 + 2 * 0.0225) / 2, 15);
    expect(sdf.horizonDependence(3)).toBeCloseTo((2 * (0.0225 - 0.04)) / 6, 15);
    expect(sdf.meanExcessReturn(1)).toBeCloseTo(0, 15);
    expect(sdf.meanExcessReturn(5)).toBeCloseTo((0.04 - 0.0225) / 2, 15);
    expect(sdf.meanYieldSpread(3)).toBeCloseTo(-sdf.horizonDependence(3), 15);
    expect(() => sdf.horizonDependence(0)).toThrow(RangeError);
    expect(() => maSdf([])).toThrow(RangeError);
  });

  it('reproduces mean spreads and excess returns from the pricing recursion of a seeded ARMA(1,1) SDF to 1e-10', () => {
    // log q^(n)_t = c_n + Σ_j b^(n)_j ε_{t−j}. With m_{t+1} = m̄ + Σ_j ω_j ε_{t+1−j}, the conditional normal gives
    // q^(n)_t = E_t[M_{t+1} q^(n−1)_{t+1}]: c_n = m̄ + c_{n−1} + (ω_0 + b^(n−1)_0)²/2 and b^(n)_j = ω_{j+1} + b^(n−1)_{j+1}.
    // The shocks have mean zero, so E[y^(n)_t] = −c_n/n, and eq. (10) says H(n) = −E[y^(n)_t − y^(1)_t].
    const uniform = mulberry32(173);
    for (let draw = 0; draw < 5; draw++) {
      const [omega0, omega1, phi, mBar] = [0.05 + 0.3 * uniform(), 0.02 * (uniform() - 0.5), 0.95 * uniform(), -0.003];
      const weights = arma11Coefficients(omega0, omega1, phi, 400);
      const sdf = maSdf(weights);
      let c = 0;
      let b = new Array<number>(weights.length).fill(0);
      const meanYield: number[] = [];
      const meanLogPrice: number[] = [0];
      for (let n = 1; n <= maxHorizon; n++) {
        c = mBar + c + (weights[0] + b[0]) ** 2 / 2;
        b = b.map((_, j) => (weights[j + 1] ?? 0) + (b[j + 1] ?? 0));
        meanYield.push(-c / n);
        meanLogPrice.push(c);
      }
      for (const n of [2, 12, 60, 120]) {
        expect(Math.abs(sdf.meanYieldSpread(n) - (meanYield[n - 1] - meanYield[0]))).toBeLessThan(1e-10);
        expect(Math.abs(sdf.horizonDependence(n) + (meanYield[n - 1] - meanYield[0]))).toBeLessThan(1e-10);
        // r^(n)_{t+1} − y^(1)_t = log q^(n−1)_{t+1} − log q^(n)_t − y^(1)_t, in means.
        const excess = meanLogPrice[n - 1] - meanLogPrice[n] - meanYield[0];
        expect(Math.abs(sdf.meanExcessReturn(n) - excess)).toBeLessThan(1e-10);
      }
    }
  });
});

describe('arma11Coefficients and vasicekCalibration', () => {
  it('builds ω_0, ω_1 and ω_{j+1} = φω_j', () => {
    const w = arma11Coefficients(0.2, -0.01, 0.5, 4);
    expect(w).toEqual([0.2, -0.01, -0.005, -0.0025, -0.00125]);
    expect(() => arma11Coefficients(0.2, -0.01, 1, 4)).toThrow(RangeError);
  });

  it('reproduces |a_1| = 8.78e-4, a_1 < 0, θ = −0.0045 and a_0 = 0.1953 of pdf p. 10 within their printed digits', () => {
    const { omega0, omega1, ratio } = vasicekCalibration();
    expect(omega1).toBeLessThan(0);
    expect(Math.abs(Math.abs(omega1) - 8.78e-4)).toBeLessThan(5e-7);
    expect(Math.abs(ratio + 0.0045)).toBeLessThan(5e-5);
    // Ours is 0.1950; the paper's 0.1953 is the value for a spread of 0.0010018, which rounds to its 0.001.
    expect(omega0).toBeCloseTo(0.19496, 5);
    expect(Math.abs(omega0 - 0.1953)).toBeLessThan(5e-4);
    const printed = vasicekCalibration({ phi: 0.85, shortRateSd: 0.02 / 12, spread: 0.0010018, maturity: 60 });
    expect(Math.abs(printed.omega0 - 0.1953)).toBeLessThan(5e-5);
    // The calibrated SDF hits the target: H(60) = −0.001.
    const sdf = maSdf(arma11Coefficients(omega0, omega1, 0.85, 59));
    expect(sdf.horizonDependence(60)).toBeCloseTo(-0.001, 14);
  });
});

describe('model presets against Backus, Chernov and Zin, Tables 2–4 (pdf pp. 45–47)', () => {
  it('power utility, Table 2 column 1: entropy 0.0026 and H(60) 0.0304 against a printed 0.0305', () => {
    const sdf = powerUtilitySdf(powerUtilityParams);
    expect(Math.abs(sdf.entropy - 0.0026)).toBeLessThan(5e-5);
    expect(sdf.horizonDependence(60)).toBeCloseTo(0.030407, 6);
    expect(Math.abs(sdf.horizonDependence(60) - 0.0305)).toBeLessThan(1e-4);
    // Entropy and H(n) scale with γ² (pdf p. 11).
    const half = powerUtilitySdf({ ...powerUtilityParams, gamma: 5 });
    expect(half.horizonDependence(60)).toBeCloseTo(sdf.horizonDependence(60) / 4, 15);
  });

  it('recursive preferences, Table 2 column 2: b_1 = 0.9954, γ(b_1) ≈ 5.205, entropy ≈ 0.063, H(60) ≈ 0.0042', () => {
    const sdf = recursiveSdf(recursiveParams);
    expect(Math.abs(sdf.utilityConstant - 0.9954)).toBeLessThan(5e-5);
    // Printed 5.2054, 0.0631 and 0.0042; ours are 5.2062, 0.0629 and 0.0041.
    expect(sdf.omegaCAtRhoU).toBeCloseTo(5.206216, 6);
    expect(Math.abs(sdf.omegaCAtRhoU - 5.2054)).toBeLessThan(1e-3);
    expect(sdf.entropy).toBeCloseTo(0.062891, 6);
    expect(Math.abs(sdf.entropy - 0.0631)).toBeLessThan(3e-4);
    expect(sdf.horizonDependence(60)).toBeCloseTo(0.0041466, 7);
    expect(Math.abs(sdf.horizonDependence(60) - 0.0042)).toBeLessThan(1e-4);
    expect(Math.abs(sdf.weights[1] / sdf.weights[0] - 0.0017)).toBeLessThan(5e-5);
    // Only ω_0 differs from power utility with γ = 1/ψ (pdf p. 14): the later weights are identical.
    const reference = powerUtilitySdf({ ...powerUtilityParams, gamma: 1 / recursiveParams.psi });
    sdf.weights.slice(1).forEach((w, j) => expect(w).toBeCloseTo(reference.weights[j + 1], 15));
  });

  it('ratio habit, Table 3 column 2: entropy 0.0091, θ = −0.2250 and H(60) = −0.0086 (the text says −0.0025)', () => {
    const sdf = ratioHabitSdf(ratioHabitParams);
    expect(Math.abs(sdf.entropy - 0.0091)).toBeLessThan(5e-5);
    expect(sdf.weights[1] / sdf.weights[0]).toBeCloseTo(-0.225, 12);
    expect(Math.abs(sdf.horizonDependence(60) + 0.0086)).toBeLessThan(5e-5);
    // The text's −0.0025 needs χ_0 ≈ 0.043 with φ_x = 0.75, not χ_0 = 1 − φ_x = 0.25.
    const smallChi = maSdf([-0.135, ...arma11Coefficients(9 * 0.043 * 0.0135, 9 * 0.043 * 0.0135 * 0.75, 0.75, 118)]);
    expect(Math.abs(smallChi.horizonDependence(60) + 0.0025)).toBeLessThan(1e-4);
  });

  it('difference habit, Table 3 column 3: entropy 0.0365, θ = −0.1250 and H(60) = −0.0258', () => {
    const sdf = differenceHabitSdf(differenceHabitParams);
    expect(Math.abs(sdf.entropy - 0.0365)).toBeLessThan(5e-5);
    expect(sdf.weights[1] / sdf.weights[0]).toBeCloseTo(-0.125, 12);
    expect(Math.abs(sdf.horizonDependence(60) + 0.0258)).toBeLessThan(5e-5);
  });

  it('Campbell–Cochrane: entropy is half the conditional variance of habitLogSdf at the steady state, to 1e-12', () => {
    // campbellCochraneParameters are monthly already: σ_c = 0.015/√12 and φ = 0.87^{1/12}. At s_t = s̄,
    // s_{t+1} − s̄ = Λ(s̄)(Δc − μ_c), so habitLogSdf is linear in Δc and its variance is its slope² σ_c².
    const p = campbellCochraneParameters;
    const sBar = Math.log(steadyStateSurplus(p));
    const lambda = 1 / steadyStateSurplus(p) - 1;
    const logM = (dc: number) => habitLogSdf(sBar, sBar + lambda * (dc - p.mean), dc, p);
    const slope = (logM(p.mean + 0.01) - logM(p.mean - 0.01)) / 0.02;
    const halfVariance = (slope * p.sd) ** 2 / 2;
    const model = campbellCochraneHorizon({ gamma: p.gamma, phiS: p.phi });
    expect(Math.abs(model.entropy - halfVariance)).toBeLessThan(1e-12);
    // Table 3, column 4 prints 0.0231, twice ours: the paper's (1 − ρ)(1 − φ_s) without the ½.
    const table = campbellCochraneHorizon(campbellCochraneHorizonParams);
    expect(table.entropy).toBeCloseTo(0.011538, 6);
    expect(Math.abs(2 * table.entropy - 0.0231)).toBeLessThan(5e-5);
    for (const phiS of [0.9, 0.9885, 0.999]) {
      const moved = campbellCochraneHorizon({ gamma: 2, phiS });
      expect(moved.horizonDependence(60)).toBe(0);
      expect(moved.entropyPerPeriod(120)).toBe(moved.entropy);
    }
  });

  it('jumps, Table 4: columns 1 and 2 are i.i.d. (H = 0) with entropy 0.0023 and 0.0040 (printed 0.0051)', () => {
    const none = jumpHorizon(jumpPresets.noJump);
    expect(Math.abs(none.entropy - 0.0023)).toBeLessThan(5e-5);
    const iid = jumpHorizon(jumpPresets.iidJump);
    const { gamma, sigmaN, jumpIntensity, jumpMean, jumpSd } = jumpPresets.iidJump;
    expect(iid.entropy).toBeCloseTo(jumpEntropy({ gamma, sigmaN, jumpIntensity, jumpMean, jumpSd }).total, 15);
    expect(Math.abs(iid.entropy - 0.0040)).toBeLessThan(5e-5);
    for (const n of [1, 60, 120]) {
      expect(none.horizonDependence(n)).toBe(0);
      expect(iid.horizonDependence(n)).toBeCloseTo(0, 15);
    }
  });

  it('jumps, Table 4 column 3: pins ours (0.838, H(60) = 0.237) and shows where 0.5193 and −0.0002 come from', () => {
    const preset = jumpHorizon(jumpPresets.persistentJump);
    expect(preset.utilityConstant).toBe(0.999);
    expect(preset.entropy).toBeCloseTo(0.838037, 6);
    expect(preset.horizonDependence(60)).toBeCloseTo(0.236581, 6);
    // H(2) by hand: one intensity shock loads lead = cρ_Uω_J(ρ_U) on M_{t+1}, and lead + (k(α − 1) − c)ω_{J,0} on
    // the two-month SDF, so H(2) = [(lead + (k(α − 1) − c)ω_{J,0})² − lead²]/4.
    const { gamma, delta, jumpMean, jumpSd, intensityShock, phiJ } = jumpPresets.persistentJump;
    const k = (s: number) => Math.expm1(s * jumpMean + (s * jumpSd) ** 2 / 2);
    const alpha = 1 - gamma;
    const c = k(alpha); // (α − ρ)k(α)/α with ρ = 0
    const lead = c * delta * (intensityShock / (1 - delta * phiJ));
    expect(preset.horizonDependence(2)).toBeCloseTo(((lead + (k(alpha - 1) - c) * intensityShock) ** 2 - lead ** 2) / 4, 14);
    // The table's η(b_1) = 0.3419 and entropy 0.5193 hold at b_1 = 0.997 (Table 2's β), with η_0 = 0.0114/√12 and
    // φ_h = e^{−0.08/12} unrounded (Appendix A.9, pdf p. 39).
    const unrounded = { ...jumpPresets.persistentJump, delta: 0.997, intensityShock: 0.0114 / Math.sqrt(12), phiJ: Math.exp(-0.08 / 12) };
    expect(Math.abs(unrounded.intensityShock / (1 - 0.997 * unrounded.phiJ) - 0.3419)).toBeLessThan(5e-5);
    expect(Math.abs(jumpHorizon(unrounded).entropy - 0.5193)).toBeLessThan(2e-3);
    // With no intensity shock the model is column 2's i.i.d. jump model.
    const still = jumpHorizon({ ...jumpPresets.persistentJump, intensityShock: 0 });
    expect(still.horizonDependence(60)).toBe(0);
    expect(() => preset.horizonDependence(maxHorizon + 1)).toThrow(RangeError);
  });
});

describe('dataHorizonDependence', () => {
  it('pins H(n) at 12, 60 and 120 months on both samples, against the ±0.001 band at 60 months', () => {
    const all = dataHorizonDependence(gsw, [12, 60, 120], 'all');
    expect([all.start, all.end, all.months, all.lags]).toEqual(['1985-11-29', '2026-09-30', 479, 36]);
    const bcz = dataHorizonDependence(gsw, [12, 60, 120], 'bcz');
    expect([bcz.start, bcz.end, bcz.months]).toEqual(['1985-11-29', '2011-12-30', 306]);
    const pinned = {
      all: [[-0.000159, 0.000066], [-0.000743, 0.000168], [-0.001242, 0.000231]],
      bcz: [[-0.000263, 0.000079], [-0.000998, 0.000180], [-0.001554, 0.000254]],
    };
    [all, bcz].forEach((result, i) => result.estimates.forEach(({ value, se }, k) => {
      const [h, s] = pinned[i === 0 ? 'all' : 'bcz'][k];
      expect(value).toBeCloseTo(h, 6);
      expect(se).toBeCloseTo(s, 6);
    }));
    // Both samples sit inside Backus, Chernov and Zin's band at 60 months.
    expect(horizonDependenceBand).toEqual({ maturity: 60, bound: 0.001 });
    for (const result of [all, bcz]) expect(Math.abs(result.estimates[1].value)).toBeLessThanOrEqual(0.001);
  });

  it('gives H(1) = 0, and −(y^(n) − y^(1))/12 on a curve with fixed Svensson parameters', () => {
    const fixed: Series<'gsw-svensson-parameters'> = {
      ...gsw,
      rows: gsw.rows.slice(0, 48).map(([date]) => [date, 5, -2, 0, 0, 2, 1] as const),
    };
    const result = dataHorizonDependence(fixed, [1, 60], 'all', { lags: 3 });
    expect(result.estimates[0].value).toBeCloseTo(0, 15);
    expect(result.estimates[0].se).toBeCloseTo(0, 15);
    // y(m) = 5 − 2(1 − e^{−m/2})/(m/2) percent a year: 60 months is m = 5 years, one month is m = 1/12.
    const y = (m: number) => (5 - (2 * -Math.expm1(-m / 2)) / (m / 2)) / 100;
    expect(result.estimates[1].value).toBeCloseTo(-(y(5) - y(1 / 12)) / 12, 15);
    expect(result.estimates[1].se).toBeCloseTo(0, 15);
    expect(() => dataHorizonDependence(gsw, [121], 'all')).toThrow(RangeError);
  });
});
