import { describe, expect, test } from 'vitest';
import fred from '../../data/series/fred-macro-monthly.json';
import gsw from '../../data/series/gsw-zero-coupon.json';
import type { Series } from '../data/series';
import { chiSquareSurvival } from '../math/distributions';
import { inverse, matMul, transpose } from '../math/linalg';
import { normalRng } from '../math/rng';
import { ols } from '../stats/ols';
import { simulateAR1 } from '../stats/var';
import { affineLoadings, simulateAffine, twoFactorModel } from './affine';
import { gswCurve, type YieldCurve } from './bonds';
import {
  DEFAULT_BOOTSTRAP_SAMPLES, hiddenFactorDemo, macroPredictors, simulatedSpanning, spanningBootstrap, spanningInputs,
  spanningRanges, spanningRegression, type MacroPredictors, type SpanningInputs,
} from './spanning';

const curve = gswCurve(gsw as unknown as Series<'gsw-zero-coupon'>);
const macro = macroPredictors(fred as unknown as Series<'fred-macro-monthly'>);
const [FULL, SHARED] = spanningRanges.map((range) => spanningInputs(curve, macro, { range }));

const mean = (v: readonly number[]) => v.reduce((s, x) => s + x, 0) / v.length;
const sd = (v: readonly number[]) => Math.sqrt(mean(v.map((x) => (x - mean(v)) ** 2)));

/** The ISO date of month t counted from 2000-01, on the 28th. */
function monthDate(t: number): string {
  return `${2000 + Math.floor(t / 12)}-${String((t % 12) + 1).padStart(2, '0')}-28`;
}

/**
 * A seeded world under the spanning null: yields at 1 to 10 years from the default `twoFactorModel` with 5 basis
 * points of measurement error, and two macro predictors that are AR(1)s with persistence 0.98 and 0.99, independent of
 * the yields. T months of returns, so T + 12 months of yields.
 */
function nullWorld(seed: number, T = 300): SpanningInputs {
  const months = T + 12;
  const sim = simulateAffine(seed, twoFactorModel(), months, {
    maturities: Array.from({ length: 10 }, (_, i) => 12 * (i + 1)), measurementError: 0.0005,
  });
  const dates = Array.from({ length: months }, (_, t) => monthDate(t));
  const world: YieldCurve = { dates, maturities: Array.from({ length: 10 }, (_, i) => i + 1), y: sim.yields };
  const predictors: MacroPredictors = {
    dates,
    gro: simulateAR1({ T: months, phi: 0.98, sigma: 0.3, seed: seed + 2 }),
    infl: simulateAR1({ T: months, phi: 0.99, sigma: 0.002, seed: seed + 3 }),
  };
  return spanningInputs(world, predictors, { range: { first: '2000-01', last: monthDate(T - 1).slice(0, 7) } });
}

describe('macroPredictors', () => {
  test('gro is the three-month mean of CFNAI and infl the twelve-month log change of CPI', () => {
    // fred-macro-monthly: CFNAI 0.37, 0.60, 0.16 in 1999-11, 1999-12, 2000-01; CPIAUCSL 164.7 in 1999-01, 169.3 in 2000-01.
    const t = macro.dates.indexOf('2000-01-01');
    expect(macro.gro[t]).toBeCloseTo((0.37 + 0.6 + 0.16) / 3, 14);
    expect(macro.infl[t]).toBeCloseTo(Math.log(169.3 / 164.7), 14);
  });

  test('a month needs its two previous months and the month a year earlier', () => {
    // The file starts in 1967-03 and skips 2025-10.
    expect(macro.dates[0]).toBe('1968-03-01');
    expect(macro.dates.filter((d) => d >= '2025-09-01' && d <= '2026-01-01')).toEqual(['2025-09-01', '2026-01-01']);
  });
});

describe('spanningInputs', () => {
  test('both presets on the committed data, and the returns of 2000-12', () => {
    expect([FULL.dates.length, FULL.dates[0], FULL.dates.at(-1)]).toEqual([455, '1985-11-29', '2025-09-30']);
    expect([SHARED.dates.length, SHARED.dates[0], SHARED.dates.at(-1)]).toEqual([252, '1985-11-29', '2007-12-31']);
    const t = FULL.dates.indexOf('2000-12-29');
    // SVENY01–10 on 2000-12-29 and SVENY01–09 on 2001-12-31; rx^(n) = n y^(n)_t - y^(1)_t - (n - 1) y^(n-1)_{t+1}.
    const now = [5.4462, 5.1458, 5.0326, 5.0145, 5.0442, 5.0966, 5.1585, 5.2225, 5.2846, 5.3428].map((v) => v / 100);
    const later = [2.0841, 3.0627, 3.7433, 4.2103, 4.5575, 4.8304, 5.0517, 5.2339, 5.385].map((v) => v / 100);
    const rx = (n: number) => n * now[n - 1] - now[0] - (n - 1) * later[n - 2];
    [2, 5, 10].forEach((n, j) => expect(FULL.rx[t][j]).toBeCloseTo(rx(n), 14));
    expect(FULL.rxAvg[t]).toBeCloseTo(mean([2, 3, 4, 5, 6, 7, 8, 9, 10].map(rx)), 14);
    // PC_t = q_k'(y_t - mean), and mac_t is the macro row of the same month.
    FULL.loadings.forEach((q, k) => expect(FULL.pc[t][k]).toBeCloseTo(q.reduce((s, qi, i) => s + qi * (now[i] - FULL.yieldMean[i]), 0), 14));
    expect(FULL.mac[t]).toEqual([macro.gro[macro.dates.indexOf('2000-12-01')], macro.infl[macro.dates.indexOf('2000-12-01')]]);
  });

  test('the VAR sample keeps months without a return; three components fit yields to under 2 basis points', () => {
    // 1985-11 to 2025-09 is 479 months, of which the curve has 467; GSW has no 1991-03, so 1990-03 has no return.
    expect(FULL.predictors.dates.length).toBe(467);
    expect(FULL.dates.includes('1990-03-30')).toBe(false);
    expect(FULL.predictors.dates.includes('1990-03-30')).toBe(true);
    // Pinned: 1.65 and 1.39 basis points.
    expect(FULL.fittingError).toBeCloseTo(0.00016497257969813308, 12);
    expect(SHARED.fittingError).toBeCloseTo(0.00013878113899693238, 12);
  });

  test('rejects malformed ranges', () => {
    expect(() => spanningInputs(curve, macro, { range: { first: '1990-1', last: '1990-06' } })).toThrow(RangeError);
    expect(() => spanningInputs(curve, macro, { range: { first: '1991-01', last: '1990-06' } })).toThrow(RangeError);
  });
});

describe('spanningRegression', () => {
  test('Wald statistic and R² match a hand computation on a small fixture', () => {
    // 20 months of seeded data; Hansen–Hodrick with 2 lags. The hand computation uses the normal equations.
    const g = normalRng(5);
    const T = 20;
    const pc = Array.from({ length: T }, () => [g(), g(), g()]);
    const mac = Array.from({ length: T }, () => [g(), g()]);
    const rxAvg = pc.map((p, t) => 0.3 * p[0] - 0.2 * p[1] + 0.4 * mac[t][1] + g());
    const fixture: SpanningInputs = {
      dates: pc.map((_, t) => monthDate(t)), pc, mac, rx: rxAvg.map((v) => [v, v, v]), rxAvg,
      predictors: { dates: [], pc: [], mac: [] }, loadings: [], yieldMean: [], fittingError: 0,
    };
    const fit = spanningRegression(fixture, 'avg', { lags: 2 });
    const X = pc.map((p, t) => [1, ...p, ...mac[t]]);
    const XtXi = inverse(matMul(transpose(X), X));
    const b = matMul(XtXi, matMul(transpose(X), rxAvg.map((v) => [v]))).map((row) => row[0]);
    const e = rxAvg.map((y, t) => y - X[t].reduce((s, x, j) => s + x * b[j], 0));
    const meat = X[0].map((_, i) => X[0].map((__, j) => {
      let s = 0;
      for (let t = 0; t < T; t++) s += e[t] * e[t] * X[t][i] * X[t][j];
      for (let l = 1; l <= 2; l++) {
        for (let t = l; t < T; t++) s += e[t] * e[t - l] * (X[t][i] * X[t - l][j] + X[t - l][i] * X[t][j]);
      }
      return s;
    }));
    const V = matMul(matMul(XtXi, meat), XtXi);
    const [v11, v12, v22] = [V[4][4], V[4][5], V[5][5]];
    const det = v11 * v22 - v12 * v12;
    const wald = (b[4] * b[4] * v22 - 2 * b[4] * b[5] * v12 + b[5] * b[5] * v11) / det;
    const sst = rxAvg.reduce((s, y) => s + (y - mean(rxAvg)) ** 2, 0);
    const r2 = 1 - e.reduce((s, v) => s + v * v, 0) / sst;
    b.forEach((v, j) => expect(fit.withMacro.coefficients[j]).toBeCloseTo(v, 12));
    expect(fit.wald).toBeCloseTo(wald, 10);
    expect(fit.waldPValue).toBeCloseTo(chiSquareSurvival(wald, 2), 12);
    expect(fit.withMacro.r2).toBeCloseTo(r2, 12);
    expect(fit.withMacro.adjR2).toBeCloseTo(1 - (1 - r2) * (T - 1) / (T - 6), 12);
    expect(fit.components.r2).toBeCloseTo(ols(rxAvg, [0, 1, 2].map((k) => pc.map((p) => p[k]))).r2, 14);
    expect(fit.r2Gain).toBeCloseTo(r2 - fit.components.r2, 14);
  });

  test('pinned R², Wald statistics and asymptotic p-values on the committed data', () => {
    // [R²_PC, R²_{PC,mac}, adjusted R²_PC, adjusted R²_{PC,mac}, Wald, p] with Hansen–Hodrick, 12 lags.
    const pins = [
      [FULL, 2, [0.135451296626523, 0.223432017309095, 0.12970041833357304, 0.2147842669450537, 5.179279054499055, 0.07504708764017749]],
      [FULL, 10, [0.16666982900520022, 0.1854607127101351, 0.16112661279015716, 0.17639011931047066, 1.0686755015788227, 0.5860572776278801]],
      [FULL, 'avg', [0.1456813036757536, 0.17720712335448174, 0.1399984742101822, 0.16804461916021096, 2.7089158835320033, 0.25808715480952515]],
      [SHARED, 2, [0.054789653111044445, 0.2958678337349153, 0.0433556569793232, 0.2815562043392835, 57.5871920639702, 3.1268001862742853e-13]],
      [SHARED, 10, [0.12166593840521345, 0.1505640352315316, 0.11104092959559908, 0.1332990765980262, 2.0385658528408315, 0.36085360600774175]],
      [SHARED, 'avg', [0.09021533842237639, 0.15540378424422296, 0.07920987880651809, 0.13823719449308924, 8.598301216327181, 0.013580088931474197]],
    ] as const;
    for (const [inputs, n, expected] of pins) {
      const fit = spanningRegression(inputs, n);
      const got = [fit.components.r2, fit.withMacro.r2, fit.components.adjR2, fit.withMacro.adjR2, fit.wald, fit.waldPValue];
      got.forEach((v, i) => expect(v).toBeCloseTo(expected[i], 10));
      expect(fit.r2Gain).toBeCloseTo(expected[1] - expected[0], 10);
      expect(fit.adjR2Gain).toBeCloseTo(expected[3] - expected[2], 10);
    }
    // Bauer and Hamilton's Newey–West with 18 lags, on the shared sample and the average return: Wald 8.35, p = 0.015.
    const nw = spanningRegression(SHARED, 'avg', { errors: 'newey-west' });
    expect(nw.wald).toBeCloseTo(8.347062700848266, 10);
    expect(nw.waldPValue).toBeCloseTo(0.015397789013463163, 10);
  });
});

describe('spanningBootstrap', () => {
  test(`pinned bootstrap p-values on the committed data, ${DEFAULT_BOOTSTRAP_SAMPLES} samples, seed 1`, () => {
    expect(DEFAULT_BOOTSTRAP_SAMPLES).toBe(1000);
    // [ΔR² p-value, Wald p-value, asymptotic size at 5%].
    const pins = [
      [FULL, 2, [0.036, 0.3, 0.263]],
      [FULL, 10, [0.462, 0.736, 0.262]],
      [SHARED, 2, [0.006, 0.003, 0.308]],
      [SHARED, 10, [0.564, 0.635, 0.307]],
    ] as const;
    for (const [inputs, n, [r2GainPValue, waldPValue, asymptoticSize]] of pins) {
      const boot = spanningBootstrap(1, inputs, n);
      const fit = spanningRegression(inputs, n);
      expect([boot.r2GainPValue, boot.waldPValue, boot.asymptoticSize]).toEqual([r2GainPValue, waldPValue, asymptoticSize]);
      // The data's statistics are the regression's; ΔR² by Frisch–Waugh–Lovell equals the difference of two R².
      expect(boot.r2Gain).toBeCloseTo(fit.r2Gain, 12);
      expect(boot.wald).toBe(fit.wald);
      expect(boot.r2Gains).toHaveLength(DEFAULT_BOOTSTRAP_SAMPLES);
    }
  }, 60000);

  test('reproducible from its seed', () => {
    const a = spanningBootstrap(7, SHARED, 10, { samples: 20 });
    const b = spanningBootstrap(7, SHARED, 10, { samples: 20 });
    const c = spanningBootstrap(8, SHARED, 10, { samples: 20 });
    expect(b.r2Gains).toEqual(a.r2Gains);
    expect(b.walds).toEqual(a.walds);
    expect(c.r2Gains).not.toEqual(a.r2Gains);
    expect(() => spanningBootstrap(7, SHARED, 10, { samples: 0 })).toThrow(RangeError);
  });

  test('size under the null and power under an alternative', () => {
    // 100 null worlds of 300 months (persistence 0.98 and 0.99, annual returns overlapping), 99 bootstrap samples each.
    // The asymptotic Wald test rejects in 37 and the bootstrap in 8. Bands: asymptotic above 0.15, bootstrap 0 to 0.12
    // (5% plus three binomial standard errors). Seeded, so the counts are exact.
    const D = 100;
    const B = 99;
    const worlds = Array.from({ length: D }, (_, d) => nullWorld(100 + 10 * d));
    const asymptotic = worlds.filter((inputs) => spanningRegression(inputs, 'avg').waldPValue < 0.05).length / D;
    const bootstrap = worlds.filter((inputs, d) => spanningBootstrap(d, inputs, 'avg', { samples: B }).waldPValue < 0.05).length / D;
    expect(asymptotic).toBeGreaterThan(0.15);
    expect(bootstrap).toBeLessThanOrEqual(0.12);
    expect([asymptotic, bootstrap]).toEqual([0.37, 0.08]);
    // The alternative adds sd(rx^avg)/sd(gro) times gro_t to rx^avg_{t+1}, in the first 40 worlds. The bootstrap rejects
    // in 35 of 40; band: above 0.7.
    const power = worlds.slice(0, 40).filter((inputs, d) => {
      const gro = inputs.mac.map((v) => v[0]);
      const slope = sd(inputs.rxAvg) / sd(gro);
      const alternative = { ...inputs, rxAvg: inputs.rxAvg.map((v, t) => v + slope * gro[t]) };
      return spanningBootstrap(d, alternative, 'avg', { samples: B }).waldPValue < 0.05;
    }).length / 40;
    expect(power).toBeGreaterThan(0.7);
    expect(power).toBe(0.875);
  }, 120000);
});

describe('simulatedSpanning', () => {
  test('with an independent mac_t, T ΔR² averages about 1 (χ²_1); persistence raises the 95th percentile', () => {
    const at = (persistence: number) => simulatedSpanning(1, { persistence }, { inputs: FULL });
    const iid = at(0);
    expect(iid.nobs).toBe(455);
    expect(iid.r2Gains).toHaveLength(200);
    // 200 samples: the mean of χ²_1 is 1 with standard error 0.1; measured 1.11.
    expect(mean(iid.r2Gains) * iid.nobs).toBeGreaterThan(0.8);
    expect(mean(iid.r2Gains) * iid.nobs).toBeLessThan(1.4);
    // Pinned 95th percentiles at φ_z = 0, 0.9, 0.98 and 0.995.
    const critical = [0, 0.9, 0.98, 0.995].map((phi) => at(phi).critical);
    [0.009818375925747982, 0.0668014314070518, 0.11685579402266726, 0.15957419482716653]
      .forEach((v, i) => expect(critical[i]).toBeCloseTo(v, 10));
  });

  test('reproducible from its seed', () => {
    const a = simulatedSpanning(1, { persistence: 0.98 }, { inputs: SHARED, samples: 20 });
    const b = simulatedSpanning(1, { persistence: 0.98 }, { inputs: SHARED, samples: 20 });
    const c = simulatedSpanning(2, { persistence: 0.98 }, { inputs: SHARED, samples: 20 });
    expect(b.r2Gains).toEqual(a.r2Gains);
    expect(c.r2Gains).not.toEqual(a.r2Gains);
    expect(() => simulatedSpanning(1, { persistence: 1 }, { inputs: SHARED })).toThrow(RangeError);
  });
});

describe('hiddenFactorDemo', () => {
  test('without measurement error the state, also the hidden factor, is recovered exactly', () => {
    const exact = hiddenFactorDemo(1, { measurementError: 0 });
    exact.stateError.forEach((e) => expect(e).toBeLessThan(1e-10));
    expect(exact.missedShare).toBeLessThan(1e-10);
  });

  test('with 5 basis points of error the hidden factor is lost and the components miss part of expected returns', () => {
    const noisy = hiddenFactorDemo(1);
    const hidden = sd(noisy.x.map((x) => x[2]));
    // B_120, the log-price loading of the 10-year bond on x_{3,t}, is -0.026 at visibility 0.02 and -1.31 at visibility 1;
    // its yield, -12 B_120 / 120, loads 0.0026 and 0.131.
    expect(affineLoadings(noisy.model, 120).B[120][2]).toBeCloseTo(-0.026261891676053598, 12);
    // Pinned, seed 1: the error on x_{3,t} is 183 times its standard deviation; the components miss 17.2% of E_t[rx].
    expect(noisy.stateError[2] / hidden).toBeGreaterThan(100);
    expect(noisy.stateError[2]).toBeCloseTo(1.2107081782234919, 10);
    expect(noisy.missedShare).toBeCloseTo(0.1721043985503875, 10);
    // Made visible, x_{3,t} loads on yields and the components miss 0.35%.
    const visible = hiddenFactorDemo(1, { visibility: 1 });
    expect(affineLoadings(visible.model, 120).B[120][2]).toBeCloseTo(-1.313094583802677, 12);
    expect(visible.missedShare).toBeCloseTo(0.0035209431966750637, 10);
  });
});
