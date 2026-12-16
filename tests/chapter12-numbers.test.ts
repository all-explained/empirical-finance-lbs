/**
 * Every number in the prose of chapter 12, recomputed from goyal-welch-annual and the seeded
 * simulation of the StambaughBias widget. If the data or the library changes, this test fails
 * before the chapter drifts.
 */
import { describe, expect, test } from 'vitest';
import gw from '../src/data/series/goyal-welch-annual.json';
import type { Series } from '../src/lib/data/series';
import { arithmeticMean } from '../src/lib/finance/returns';
import { getColumn } from '../src/lib/data/series';
import { goyalWelchAnnualPredictors } from '../src/lib/finance/predictive';
import { invCdf } from '../src/lib/math/normal';
import { ols } from '../src/lib/stats/ols';
import {
  ar1Estimates, biasCorrectedSlope, kendallBias, kendallBiasParts, rejectionRate, simulateAR1Path, stambaughBias,
  systemResiduals, upperCriticalValue,
} from '../src/lib/stats/stambaugh';
import {
  dataFit, dataShocks, DEFAULT_SEED, KENDALL_GRID, KENDALL_SAMPLES, KENDALL_T, kendallPoint, nullSlopes, SAMPLES,
} from '../src/components/plots/stambaughSample';
import { SHOCK_SPLIT_YEAR } from '../src/components/plots/ShockSplit';

const series = gw as unknown as Series<'goyal-welch-annual'>;
const fit = dataFit(series);
const shocks = dataShocks(series);
const sigmaU = Math.sqrt(fit.sigmaUU);
const sigmaV = Math.sqrt(fit.sigmaV2);
const fixed = (v: number, digits: number) => v.toFixed(digits);
const percent = (v: number, digits: number) => (v * 100).toFixed(digits);

/** What the widget shows for these sliders, at its default seed. */
function world(T: number, phi: number, corr: number) {
  const s = nullSlopes({ T, phi, corr, seed: DEFAULT_SEED, sigmaU, sigmaV });
  const b = s.map((x) => x.bHat);
  const t = s.map((x) => x.tStat);
  return {
    bias: stambaughBias(corr * sigmaU * sigmaV, fit.sigmaV2, phi, T),
    meanB: arithmeticMean(b),
    phiGap: arithmeticMean(s.map((x) => x.phiHat)) - phi,
    critical: upperCriticalValue(t, 0.05),
    size: rejectionRate(t, 1.645),
    aboveB: rejectionRate(b, fit.bHat),
    aboveT: rejectionRate(t, fit.tStat),
    countT: t.filter((x) => x > fit.tStat).length,
    countNominal: t.filter((x) => x > 1.645).length,
    beta: corr * sigmaU / sigmaV,
  };
}
const sum = (a: number[], b: number[]) => a.reduce((acc, value, t) => acc + value * b[t], 0);

describe('chapter 12 prose numbers', () => {
  test('data: the predictive system on goyal-welch-annual', () => {
    expect([fit.first, fit.last, fit.T]).toEqual([1926, 2024, 99]); // dp 1926–2024, returns 1927–2025
    expect([fixed(fit.bHat, 3), fixed(fit.tStat, 2)]).toEqual(['0.042', '1.07']);
    expect([fixed(fit.phiHat, 2), fixed(fit.corr, 2), fixed(fit.sigmaUV / fit.sigmaV2, 2)]).toEqual(['0.92', '-0.86', '-0.78']);
    expect(fixed(kendallBias(fit.phiHat, fit.T), 3)).toBe('-0.038');
    const bias = stambaughBias(fit.sigmaUV, fit.sigmaV2, fit.phiHat, fit.T);
    expect(fixed(bias, 3)).toBe('0.030');
    expect(percent(bias / fit.bHat, 0)).toBe('70');
    expect(fixed(biasCorrectedSlope(fit.bHat, fit.phiHat, fit.sigmaUV, fit.sigmaV2, fit.T), 3)).toBe('0.013');
  });

  test('simulation setup', () => {
    expect([SAMPLES, DEFAULT_SEED]).toEqual([1000, 1]);
  });

  test('hook and playground: the world calibrated to the data', () => {
    const w = world(fit.T, fit.phiHat, fit.corr);
    // The widget's theory line equals the data's bias: corr * sigmaU * sigmaV is the data's sigmaUV.
    expect(fixed(w.bias, 3)).toBe('0.030');
    expect([fixed(w.meanB, 3), percent(w.aboveB, 1), percent(w.aboveT, 1)]).toEqual(['0.033', '36.1', '31.6']);
    expect(w.aboveB > 1 / 3).toBe(true); // "more than a third"
    expect([fixed(w.phiGap, 3), fixed(w.critical, 2), percent(w.size, 1)]).toEqual(['-0.041', '2.17', '15.9']);
    expect(w.size / 0.05 > 3).toBe(true); // "more than three times as large"
  });

  test('intuition: the widget opens at phi = 0.95, T = 100, corr = 0, then corr = -0.90', () => {
    const w0 = world(100, 0.95, 0);
    expect([fixed(w0.meanB, 3), percent(w0.size, 1)]).toEqual(['0.001', '5.7']);
    const w9 = world(100, 0.95, -0.9);
    expect([fixed(w9.meanB, 3), percent(w9.size, 1)]).toEqual(['0.036', '18.1']);
  });

  test('playground: phi = 0.99, T = 500, corr = +0.86', () => {
    const high = world(fit.T, 0.99, fit.corr);
    expect([percent(high.size, 1), fixed(high.critical, 2)]).toEqual(['25.9', '2.56']);
    const long = world(500, fit.phiHat, fit.corr);
    expect([fixed(long.bias, 3), percent(long.size, 1)]).toEqual(['0.006', '9.8']);
    expect(world(fit.T, fit.phiHat, 0.86).bias < 0).toBe(true);
  });

  test('textbook cut-offs: one-sided 5% and two-sided 5% normal quantiles', () => {
    expect([fixed(invCdf(0.95), 3), fixed(invCdf(0.975), 2)]).toEqual(['1.645', '1.96']);
  });

  test('intuition: one path at phi = 0.92, T = 99, seed 1', () => {
    const path = simulateAR1Path(0.92, KENDALL_T, DEFAULT_SEED);
    const xbar = path.slice(0, -1).reduce((acc, x) => acc + x, 0) / KENDALL_T;
    const est = ar1Estimates(path);
    expect([fixed(xbar, 2), fixed(est.knownMean, 3), fixed(est.estimatedMean, 3)]).toEqual(['1.87', '0.925', '0.796']);
  });

  test('(12.2) and ShockSplit: the residual covariance matrix and 2008', () => {
    expect([fixed(fit.sigmaUU, 4), fixed(fit.sigmaUV, 4), fixed(fit.sigmaV2, 4)]).toEqual(['0.0375', '-0.0352', '0.0450']);
    expect(fixed(shocks.beta, 3)).toBe('-0.781');
    expect(shocks.beta).toBeCloseTo(fit.sigmaUV / fit.sigmaV2, 12);
    expect(SHOCK_SPLIT_YEAR).toBe(2008);
    const i = shocks.years.indexOf(2008);
    expect([fixed(shocks.v[i], 3), fixed(shocks.u[i], 3)]).toEqual(['0.483', '-0.514']);
    expect([fixed(shocks.beta * shocks.v[i], 3), fixed(shocks.e[i], 3)]).toEqual(['-0.377', '-0.137']);
    // 1937 and 1931 are the two largest rises of the ratio, and both returns fell.
    const order = shocks.v.map((_, t) => t).sort((p, q) => shocks.v[q] - shocks.v[p]);
    expect(order.slice(0, 2).map((t) => shocks.years[t])).toEqual([1937, 1931]);
    expect(order.slice(0, 2).every((t) => shocks.u[t] < 0)).toBe(true);
    expect([shocks.years[0], shocks.years.at(-1), shocks.u.length]).toEqual([1927, 2025, 99]);
    // The plot ranges hold every year.
    expect(Math.min(...shocks.v) > -0.7 && Math.max(...shocks.v) < 0.7).toBe(true);
    expect(Math.min(...shocks.u) > -0.8 && Math.max(...shocks.u) < 0.5).toBe(true);
  });

  test('why the shocks move against each other: Campbell–Shiller on 1926–2025', () => {
    const { dp, r } = goyalWelchAnnualPredictors(series);
    const years = series.rows.map(([date]) => date.slice(0, 4));
    const start = years.indexOf('1926');
    const d = getColumn(series, 'D12').slice(start).map((value) => Math.log(value!));
    const p = getColumn(series, 'Index').slice(start).map((value) => Math.log(value!));
    const market = getColumn(series, 'CRSP_SPvw').slice(start + 1).map((value) => Math.log1p(value!));
    expect(d.length).toBe(dp.length);
    const pdBar = p.reduce((acc, value, t) => acc + value - d[t], 0) / p.length;
    const rho = Math.exp(pdBar) / (1 + Math.exp(pdBar));
    const x = dp.slice(0, -1);
    const { v, u } = systemResiduals(r, dp);
    const dividendShock = ols(d.slice(1).map((value, t) => value - d[t]), [x]).residuals;
    const totalShock = ols(market, [x]).residuals;
    const betaD = sum(dividendShock, v) / sum(v, v);
    expect([fixed(rho, 3), fixed(betaD, 3), fixed(-0.969 + 0.21, 3)]).toEqual(['0.969', '0.210', '-0.759']);
    expect([fixed(sum(totalShock, v) / sum(v, v), 3), fixed(sum(u, v) / sum(v, v), 3)]).toEqual(['-0.776', '-0.781']);
    expect(fixed(rho, 2)).toBe('0.97');
  });

  test('(12.5)–(12.6): the scatter view in the calibrated world', () => {
    const w = world(fit.T, fit.phiHat, fit.corr);
    expect([fixed(w.beta, 3), fixed(w.phiGap, 3), fixed(w.meanB, 3)]).toEqual(['-0.781', '-0.041', '0.033']);
    expect(fixed(-0.781 * -0.041, 3)).toBe('0.032');
    expect(world(fit.T, fit.phiHat, 0).beta).toBe(0);
  });

  test('(12.7): the KendallBias widget against the formula', () => {
    expect([KENDALL_T, KENDALL_SAMPLES]).toEqual([99, 10000]);
    const at = (phi: number) => {
      const k = kendallPoint(phi);
      return [fixed(kendallBias(phi, KENDALL_T), 4), fixed(k.estimatedMean, 4)];
    };
    expect(at(0.92)).toEqual(['-0.0380', '-0.0408']);
    expect(at(0.99)).toEqual(['-0.0401', '-0.0498']);
    // "Up to phi = 0.8 the dots sit on their lines": within 0.15 in units of 1/T, for both estimators.
    for (const phi of KENDALL_GRID.filter((value) => value <= 0.8)) {
      const k = kendallPoint(phi);
      const { mean, ratio } = kendallBiasParts(phi, KENDALL_T);
      expect(Math.abs(KENDALL_T * (k.estimatedMean - mean - ratio))).toBeLessThan(0.15);
      expect(Math.abs(KENDALL_T * (k.knownMean - ratio))).toBeLessThan(0.15);
    }
  });

  test('worked example: every printed line', () => {
    const { u, v } = systemResiduals(goyalWelchAnnualPredictors(series).r, goyalWelchAnnualPredictors(series).dp);
    expect([fixed(fit.bHat, 6), fixed(fit.phiHat, 6), fit.T]).toEqual(['0.042295', '0.923883', 99]);
    expect([fixed(sum(u, u), 6), fixed(sum(u, v), 6), fixed(sum(v, v), 6)]).toEqual(['3.634904', '-3.411515', '4.368396']);
    const i = shocks.years.indexOf(2008);
    expect([fixed(u[i], 6), fixed(v[i], 6), fixed(-0.513936 * 0.483172, 6)]).toEqual(['-0.513936', '0.483172', '-0.248319']);
    // Printed arithmetic, from the printed numbers.
    expect(fixed(-3.411515 / 4.368396, 6)).toBe('-0.780954');
    expect(fixed(Math.sqrt(3.634904 * 4.368396), 6)).toBe('3.984809');
    expect(fixed(-3.411515 / 3.984809, 6)).toBe('-0.856130');
    expect([fixed(1 + 0.923883, 6), fixed(2 * 0.923883, 6)]).toEqual(['1.923883', '1.847766']);
    expect([fixed(-1.923883 / 99, 6), fixed(-1.847766 / 99, 6), fixed(-0.019433 - 0.018664, 6)]).toEqual(['-0.019433', '-0.018664', '-0.038097']);
    expect(fixed(-0.780954 * -0.038097, 6)).toBe('0.029752');
    expect(fixed(0.029752 / 0.042295, 6)).toBe('0.703440');
    expect(fixed(0.042295 - 0.029752, 6)).toBe('0.012543');
    // The same numbers from the data, unrounded.
    const parts = kendallBiasParts(fit.phiHat, fit.T);
    expect([fixed(parts.mean, 6), fixed(parts.ratio, 6), fixed(kendallBias(fit.phiHat, fit.T), 6)]).toEqual(['-0.019433', '-0.018664', '-0.038097']);
    expect(fixed(stambaughBias(fit.sigmaUV, fit.sigmaV2, fit.phiHat, fit.T), 6)).toBe('0.029752');
    expect(fixed(biasCorrectedSlope(fit.bHat, fit.phiHat, fit.sigmaUV, fit.sigmaV2, fit.T), 6)).toBe('0.012543');
    const w = world(fit.T, fit.phiHat, fit.corr);
    expect([w.countT, w.countNominal]).toEqual([316, 159]);
    expect([fixed(316 / 1000, 3), fixed(159 / 1000, 3)]).toEqual(['0.316', '0.159']);
  });
});
