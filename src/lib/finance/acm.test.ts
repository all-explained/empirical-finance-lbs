import { describe, expect, test } from 'vitest';
import svensson from '../../data/series/gsw-svensson-parameters.json';
import { type Series } from '../data/series';
import { identity, inverse, matMul, transpose } from '../math/linalg';
import { normalRng } from '../math/rng';
import { fitVAR1 } from '../stats/var';
import {
  acmEstimate, acmFit, acmInputs, acmReturnMonths, acmSamples, acmStepRegressions, acmYieldMonths, type AcmInputs,
} from './acm';
import { affineLoadings, affineYields, simulateAffine, type AffineModel } from './affine';
import { svenssonYield, type SvenssonParams } from './bonds';

const SVENSSON = svensson as unknown as Series<'gsw-svensson-parameters'>;
const paper = acmInputs(SVENSSON);
const all = acmInputs(SVENSSON, { sample: 'all' });
const paperEstimate = acmEstimate(paper);
const allEstimate = acmEstimate(all);
const TABLE2 = [12, 24, 36, 60, 84, 120];
const paperFit = acmFit(paper, paperEstimate, TABLE2);
const allFit = acmFit(all, allEstimate, TABLE2);

const maxAbs = (values: readonly number[]) => Math.max(...values.map(Math.abs));
const diagonal = (M: readonly (readonly number[])[]) => M.map((row, k) => row[k]);

/** The committed Svensson parameters of the row dated `date`. */
function paramsOn(date: string): SvenssonParams {
  const row = SVENSSON.rows.find(([d]) => d === date) as readonly (number | null)[];
  const [BETA0, BETA1, BETA2, BETA3, TAU1, TAU2] = row.slice(1) as number[];
  return { BETA0, BETA1, BETA2, BETA3, TAU1, TAU2 };
}

/**
 * A two-factor model in monthly units, with every parameter switched on and the state in short-rate units: the
 * same scale as the model of affine.test.ts.
 */
const model: AffineModel = {
  mu: [0.0004, -0.0001],
  Phi: [[0.98, 0.01], [-0.02, 0.9]],
  Sigma: [[0.0025 ** 2, -0.3 * 0.0025 * 0.003], [-0.3 * 0.0025 * 0.003, 0.003 ** 2]],
  shortRateIntercept: 0.0002,
  shortRateLoadings: [1 / 12, 1 / 15],
  Lambda0: [-0.0009, 0.0002],
  Lambda1: [[0.01, -0.004], [0.003, 0.02]],
};
const MONTHS = 6000;
const simulation = simulateAffine(7, model, MONTHS, { maturities: Array.from({ length: 120 }, (_, i) => i + 1) });
const { B } = affineLoadings(model, 120);

/**
 * AcmInputs on the simulated path, the state observed and not demeaned (so step 1 has an intercept). Each excess
 * return is read from the model yields, rx^(n)_{t+1} = (n y^(n)_t − (n − 1) y^(n−1)_{t+1})/12 − y^(1)_t/12, plus
 * i.i.d. normal pricing errors of standard deviation `errorSd` from normalRng(11).
 */
function simulatedInputs(errorSd: number): AcmInputs {
  const y = simulation.yields;
  const error = normalRng(11);
  return {
    dates: y.map((_, t) => `month ${t}`), yieldMonths: acmYieldMonths.slice(), yields: y.map((row) => row.slice(2)),
    x: simulation.x, shortRate: y.map((row) => row[0] / 12), returnMonths: acmReturnMonths.slice(),
    rx: y.map((row, t) => (t + 1 < MONTHS
      ? acmReturnMonths.map((n) => (n * row[n - 1] - (n - 1) * y[t + 1][n - 2]) / 12 - row[0] / 12 + errorSd * error())
      : null)),
    demeaned: false,
  };
}

describe('acmInputs', () => {
  test('the paper\'s maturities: yields at 3 to 120 months, returns at 12 maturities (pdf p. 16)', () => {
    expect([acmYieldMonths.length, acmYieldMonths[0], acmYieldMonths.at(-1)]).toEqual([118, 3, 120]);
    expect(acmReturnMonths).toEqual([6, 12, 18, 24, 30, 36, 42, 48, 54, 60, 84, 120]);
    expect(acmSamples.paper).toEqual({ start: '1987-01-01', end: '2011-12-31' });
  });

  test('the samples: 292 of the paper\'s 300 months and 284 pairs; all 479 months and 467 pairs', () => {
    expect([paper.dates[0], paper.dates.at(-1), paper.dates.length, paperEstimate.pairs.length])
      .toEqual(['1987-01-30', '2011-12-30', 292, 284]);
    expect([all.dates[0], all.dates.at(-1), all.dates.length, allEstimate.pairs.length])
      .toEqual(['1985-11-29', '2026-09-30', 479, 467]);
    expect(paper.rx.at(-1)).toBeNull();
  });

  test('the short rate and the 10-year excess return of December 2000, from the Svensson formula', () => {
    const t = paper.dates.indexOf('2000-12-29');
    const [now, next] = [paramsOn('2000-12-29'), paramsOn('2001-01-31')];
    const shortRate = svenssonYield(now, 1 / 12) / 12;
    expect(paper.shortRate[t]).toBeCloseTo(shortRate, 15);
    expect(paper.shortRate[t]).toBeCloseTo(0.005033713877676281, 15);
    const rx = 10 * svenssonYield(now, 10) - (119 / 12) * svenssonYield(next, 119 / 12) - shortRate;
    expect((paper.rx[t] as number[])[11]).toBeCloseTo(rx, 15);
    expect((paper.rx[t] as number[])[11]).toBeCloseTo(-0.0033867, 7);
  });

  test('the state: five components with mean 0 and variance 1; the 10-year exposure to the first is negative', () => {
    [paper, all].forEach((inputs) => {
      const T = inputs.dates.length;
      expect(inputs.x[0]).toHaveLength(5);
      const means = [0, 1, 2, 3, 4].map((k) => inputs.x.reduce((s, row) => s + row[k], 0) / T);
      const variances = [0, 1, 2, 3, 4].map((k) => inputs.x.reduce((s, row) => s + row[k] ** 2, 0) / (T - 1));
      expect(maxAbs(means)).toBeLessThan(1e-12);
      variances.forEach((v) => expect(v).toBeCloseTo(1, 10));
    });
    // Fig. 4 (pdf p. 61): about −0.17, as with components of unit variance and returns in decimals.
    expect(paperEstimate.beta[11][0]).toBeCloseTo(-0.16921, 5);
    expect(acmInputs(SVENSSON, { factors: 3 }).x[0]).toHaveLength(3);
    expect(() => acmInputs(SVENSSON, { factors: 0 })).toThrow(RangeError);
  });
});

describe('acmEstimate', () => {
  test('a long seeded simulation without pricing errors: β̂^(n) = B_{n−1} and Φ̂ − Λ̂_1 = Φ − Λ_1', () => {
    // The returns are exact functions of the state, so step 2 fits them with no residual, and the identity
    // ξ^(n)' = B_{n−1}'(Λ_1 + Φ̂ − Φ) makes Λ̂_1 = Λ_1 + (Φ̂ − Φ): the risk-adjusted dynamics are recovered exactly.
    const estimate = acmEstimate(simulatedInputs(0));
    expect(maxAbs(estimate.beta.flatMap((b, i) => b.map((v, k) => v - B[acmReturnMonths[i] - 1][k]))))
      .toBeLessThan(1e-12);
    expect(estimate.pricingErrorVariance).toBeLessThan(1e-28);
    const adjusted = estimate.Phi.flatMap((row, i) => row.map((v, j) => v - estimate.Lambda1[i][j]));
    const trueAdjusted = model.Phi.flatMap((row, i) => row.map((v, j) => v - model.Lambda1[i][j]));
    expect(maxAbs(adjusted.map((v, i) => v - trueAdjusted[i]))).toBeLessThan(1e-10);
    // Bands from 6000 months: Φ̂ and Λ̂_1 within 0.01 of the truth (largest gap 0.0073), Λ̂_0 within 2e-4 (1.0e-4).
    expect(maxAbs(estimate.Phi.flat().map((v, i) => v - model.Phi.flat()[i]))).toBeLessThan(0.01);
    expect(maxAbs(estimate.Lambda1.flat().map((v, i) => v - model.Lambda1.flat()[i]))).toBeLessThan(0.01);
    expect(maxAbs(estimate.Lambda0.map((v, i) => v - model.Lambda0[i]))).toBeLessThan(2e-4);
  });

  test('with pricing errors of 3e-4 a month: β̂ within 4 standard errors of eq. 20, σ̂²_pe within 5%', () => {
    const estimate = acmEstimate(simulatedInputs(3e-4));
    const t = estimate.beta.flatMap((b, i) => b.map((v, k) => (v - B[acmReturnMonths[i] - 1][k]) / estimate.betaSE[i][k]));
    expect(maxAbs(t)).toBeLessThan(4); // largest 2.1 of 24
    expect(estimate.pricingErrorVariance / 9e-8).toBeCloseTo(1, 1); // 0.9992
    expect(maxAbs(estimate.Phi.flat().map((v, i) => v - model.Phi.flat()[i]))).toBeLessThan(0.01);
    expect(maxAbs(estimate.Lambda1.flat().map((v, i) => v - model.Lambda1.flat()[i]))).toBeLessThan(0.01);
    expect(maxAbs(estimate.Lambda0.map((v, i) => v - model.Lambda0[i]))).toBeLessThan(2e-4);
  });

  test('step 1 on an unbroken series equals fitVAR1; with a demeaned state it has no intercept', () => {
    const sim = simulatedInputs(0);
    const estimate = acmEstimate(sim);
    const fit = fitVAR1([0, 1].map((k) => sim.x.map((row) => row[k])));
    expect(maxAbs(estimate.Phi.flat().map((v, i) => v - fit.A.flat()[i]))).toBeLessThan(1e-12);
    expect(maxAbs(estimate.varIntercept.map((v, i) => v - fit.intercept[i]))).toBeLessThan(1e-14);
    expect(paperEstimate.varIntercept).toEqual([0, 0, 0, 0, 0]);
    expect(paperEstimate.model.mu).toEqual([0, 0, 0, 0, 0]);
  });

  test('step 3 equals eq. 18 (pdf p. 10) computed directly, to 1e-10', () => {
    // Λ̂ = [Λ̂_0 Λ̂_1] = (β̂β̂')^{-1}β̂(rx + ½B̂^⋆vec(Σ̂)1_T' + ½σ̂²1_N1_T') M_V Z' (Z M_V Z')^{-1}, with
    // Z = [1_T X_−']' and M_V = I_T − V̂'(V̂V̂')^{-1}V̂.
    const { pairs, beta, Sigma, innovations, pricingErrorVariance } = paperEstimate;
    const Tp = pairs.length;
    const betaKN = transpose(beta);
    const V = transpose(innovations);
    const Z = [pairs.map(() => 1), ...transpose(pairs.map((t) => paper.x[t]))];
    const convexity = beta.map((b) => b.reduce((s, bj, j) => s + bj * b.reduce((u, bk, k) => u + Sigma[j][k] * bk, 0), 0));
    const lhs = beta.map((_, i) => pairs.map((t) => (paper.rx[t] as number[])[i] + 0.5 * (convexity[i] + pricingErrorVariance)));
    const VtV = matMul(matMul(transpose(V), inverse(matMul(V, transpose(V)))), V);
    const M = identity(Tp).map((row, s) => row.map((value, u) => value - VtV[s][u]));
    const MZt = matMul(M, transpose(Z));
    const Lambda = matMul(matMul(matMul(inverse(matMul(betaKN, beta)), betaKN), matMul(lhs, MZt)), inverse(matMul(Z, MZt)));
    expect(maxAbs(Lambda.map((row, k) => row[0] - paperEstimate.Lambda0[k]))).toBeLessThan(1e-10);
    expect(maxAbs(Lambda.flatMap((row, k) => row.slice(1).map((v, j) => v - paperEstimate.Lambda1[k][j])))).toBeLessThan(1e-10);
  });

  test('pinned on the committed data: Λ̂_0 and the diagonal of Λ̂_1 for both samples', () => {
    // Table 3 (pdf p. 21), theirs: Λ̂_0 = (−0.019, 0.013, −0.030, 0.042, 0.005), diagonal of Λ̂_1 =
    // (−0.003, −0.011, −0.093, −0.058, −0.324); the signs of components 2 and 4 are the opposite of ours.
    [-0.0186992, -0.012211, -0.0302585, -0.0397497, 0.0130587].forEach((v, k) => expect(paperEstimate.Lambda0[k]).toBeCloseTo(v, 6));
    [-0.00329872, -0.00543803, -0.0968964, -0.0526758, -0.33294].forEach((v, k) => expect(diagonal(paperEstimate.Lambda1)[k]).toBeCloseTo(v, 6));
    [-0.0125286, -0.00563752, -0.00116269, -0.0329091, -0.00299043].forEach((v, k) => expect(allEstimate.Lambda0[k]).toBeCloseTo(v, 6));
    [-0.0127282, -0.00390415, -0.0415081, -0.0836832, -0.311057].forEach((v, k) => expect(diagonal(allEstimate.Lambda1)[k]).toBeCloseTo(v, 6));
    expect(paperEstimate.shortRateLoadings).toHaveLength(5);
    expect(() => acmEstimate({ ...paper, x: paper.x.slice(1) })).toThrow(RangeError);
  });
});

describe('acmStepRegressions', () => {
  test('with one component the one-regressor slopes equal the full estimate', () => {
    const one = acmInputs(SVENSSON, { factors: 1 });
    const estimate = acmEstimate(one);
    const step1 = acmStepRegressions(one, estimate, { step: 1, component: 0 });
    expect([step1.intercept, step1.slope - estimate.Phi[0][0]]).toEqual([0, expect.closeTo(0, 14)]);
    const step3 = acmStepRegressions(one, estimate, { step: 3, component: 0 });
    expect(step3.slope).toBeCloseTo(estimate.Lambda1[0][0], 14);
    expect(step3.labels).toEqual(acmReturnMonths.map(String));
    // Frisch–Waugh needs shocks orthogonal to a constant, so it holds when step 1 has an intercept.
    const withIntercept = { ...one, demeaned: false };
    const step2 = acmStepRegressions(withIntercept, acmEstimate(withIntercept), { step: 2, maturity: 60, component: 0 });
    expect(step2.slope).toBeCloseTo(step2.full, 12);
  });

  test('pinned with five components on the paper\'s sample: what one regression shows and leaves out', () => {
    const step1 = acmStepRegressions(paper, paperEstimate, { step: 1, component: 0 });
    expect([step1.x.length, step1.labels[0]]).toEqual([284, '1987-02-27']);
    expect([step1.slope, step1.full]).toEqual([expect.closeTo(0.996629, 6), expect.closeTo(0.996472, 6)]);
    const step2 = acmStepRegressions(paper, paperEstimate, { step: 2, maturity: 120, component: 0 });
    expect([step2.intercept, step2.slope, step2.full])
      .toEqual([expect.closeTo(0.00213778, 8), expect.closeTo(-0.197401, 6), expect.closeTo(-0.169210, 6)]);
    // Across maturities the fifth component's slopes line up with its exposures with the opposite sign of Λ̂_1,55.
    const step3 = acmStepRegressions(paper, paperEstimate, { step: 3, component: 4 });
    expect([step3.x.length, step3.intercept, step3.slope, step3.full])
      .toEqual([12, 0, expect.closeTo(1.25381, 5), expect.closeTo(-0.33294, 5)]);
    expect(() => acmStepRegressions(paper, paperEstimate, { step: 2, maturity: 7, component: 0 })).toThrow(RangeError);
    expect(() => acmStepRegressions(paper, paperEstimate, { step: 1, component: 5 })).toThrow(RangeError);
  });
});

describe('acmFit', () => {
  test('on the simulation without pricing errors the fitted yields equal the simulated ones to 1e-7', () => {
    const sim = simulatedInputs(0);
    const fit = acmFit(sim, acmEstimate(sim), [12, 60, 120]);
    // Largest gap 3.2e-8 per year: only the convexity term ½B'Σ̂B differs from ½B'ΣB.
    expect(maxAbs(fit.fitted.flatMap((row, t) => row.map((v, j) => v - simulation.yields[t][[12, 60, 120][j] - 1]))))
      .toBeLessThan(1e-7);
    const noisy = simulatedInputs(3e-4);
    const noisyFit = acmFit(noisy, acmEstimate(noisy), [12, 60, 120]);
    // With pricing errors in the returns the gap is 1.25e-4 (1.25 basis points).
    expect(maxAbs(noisyFit.fitted.flatMap((row, t) => row.map((v, j) => v - simulation.yields[t][[12, 60, 120][j] - 1]))))
      .toBeLessThan(3e-4);
  });

  test('the fitted yields are those of affine.ts; the term premium is fitted minus risk-neutral', () => {
    const t = paper.dates.indexOf('2000-12-29');
    expect(paperFit.fitted[t]).toEqual(affineYields(paperEstimate.model, paper.x[t], TABLE2));
    paperFit.termPremium[t].forEach((tp, j) => expect(tp).toBeCloseTo(paperFit.fitted[t][j] - paperFit.riskNeutral[t][j], 15));
    expect(() => acmFit(paper, paperEstimate, [1])).toThrow(RangeError);
  });

  test('pinned yield pricing errors at 2 and 10 years, in basis points, for both samples', () => {
    // Table 2, Panel A (pdf p. 55), theirs in percent: mean −0.000 and −0.004, standard deviation 0.006 and 0.008,
    // that is 0.0 and −0.4 bp, and 0.6 and 0.8 bp.
    const pick = (fit: typeof paperFit, n: number) => fit.yieldErrors[TABLE2.indexOf(n)];
    expect([pick(paperFit, 24).meanBp, pick(paperFit, 24).sdBp]).toEqual([expect.closeTo(-0.050267, 5), expect.closeTo(0.51969, 4)]);
    expect([pick(paperFit, 120).meanBp, pick(paperFit, 120).sdBp]).toEqual([expect.closeTo(-0.33803, 4), expect.closeTo(0.77174, 4)]);
    expect([pick(allFit, 24).meanBp, pick(allFit, 24).sdBp]).toEqual([expect.closeTo(-0.16007, 4), expect.closeTo(0.5188, 4)]);
    expect([pick(allFit, 120).meanBp, pick(allFit, 120).sdBp]).toEqual([expect.closeTo(-0.48878, 4), expect.closeTo(0.75358, 4)]);
  });

  test('pinned 10-year term premium, in percent, at the end of 1994, 2008 and 2011', () => {
    const tp10 = (fit: typeof paperFit, date: string) => 100 * fit.termPremium[fit.dates.indexOf(date)][TABLE2.indexOf(120)];
    [['1994-12-30', 2.13138, 2.68456], ['2008-12-31', 1.39924, 1.382], ['2011-12-30', 0.488342, 0.32222]].forEach(([date, p, a]) => {
      expect(tp10(paperFit, date as string)).toBeCloseTo(p as number, 4);
      expect(tp10(allFit, date as string)).toBeCloseTo(a as number, 4);
    });
  });

  test('β̂^(n) is close to B_{n−1} on our data, as Fig. 4 (pdf p. 61)', () => {
    // Largest gap 0.00106 on the paper's sample and 0.00130 on all months, both for the 10-year bond's exposure
    // to the first component (−0.1692 against −0.1703, and −0.2155 against −0.2168): under 1% of the exposure,
    // though about 10 and 15 of eq. 20's standard errors, which are small because σ̂²_pe is.
    const gap = (fit: typeof paperFit) => maxAbs(fit.exposures.flatMap((e) => e.beta.map((b, k) => b - e.B[k])));
    expect(gap(paperFit)).toBeCloseTo(0.00105681, 7);
    expect(gap(allFit)).toBeCloseTo(0.00129576, 7);
    const ten = paperFit.exposures[11];
    expect([ten.n, ten.B]).toEqual([120, affineLoadings(paperEstimate.model, 119).B[119]]);
  });

  test('one acmEstimate plus acmFit takes well under a second (73–97 ms on an Apple M2 Pro)', () => {
    const start = performance.now();
    acmFit(paper, acmEstimate(paper), TABLE2);
    expect(performance.now() - start).toBeLessThan(1000);
  });
});
