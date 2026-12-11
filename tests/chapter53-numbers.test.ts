/**
 * Every number in the prose of chapter 53, recomputed from the seeded economies of src/lib/finance/bigDataLearning.ts
 * and from ff25-size-bm-monthly, with the settings the widget uses (src/components/plots/bigDataSample.ts). If the
 * data or the library changes, this test fails before the chapter drifts. Martin & Nagel's (2022) CRSP figures are
 * theirs and marked so in the prose; their Figure 3a values are checked in bigDataLearning.test.ts.
 */
import { describe, expect, test } from 'vitest';
import ffJson from '../src/data/series/ff25-size-bm-monthly.json';
import type { Series } from '../src/lib/data/series';
import {
  asymptoticR2, crossValidatedPenalty, inSampleTest, martinNagelEconomy, oosRiskPremiumEstimate, outOfSampleTest,
  portfolioPanel, r2Curve, shrinkageMatrix,
} from '../src/lib/finance/bigDataLearning';
import { invCdf } from '../src/lib/math/normal';
import { PANEL_J, SIM, simGrid } from '../src/components/plots/bigDataSample';

const ff25 = ffJson as unknown as Series<'ff25-size-bm-monthly'>;
const pct = (v: number, digits = 2) => (100 * v).toFixed(digits);
const range = (n: number) => Array.from({ length: n }, (_, i) => i + 1);
/** The economy of the Formalisation: N = 100, J = 50, θ_g = 1, one period of learning. */
const economy = (seed: number) => martinNagelEconomy(seed, { N: 100, J: 50, theta: SIM.theta, periods: SIM.periods });
/** The widget's simulated curve on its default seed and N, at prior tightness 2^k times the correct one. */
const widgetCurve = (k: number) => r2Curve(SIM.seed, { N: SIM.N, theta: SIM.theta, periods: SIM.periods }, simGrid(SIM.N), 2 ** -k);
const panels = new Map(PANEL_J.map((J) => [J, portfolioPanel(ff25, J)]));

describe('chapter 53 prose numbers', () => {
  test('hook and the portfolio table: in-sample, out-of-sample and ridge R² at J = 1, 12 and 60', () => {
    const at60 = panels.get(60)!;
    expect([at60.start, at60.end, at60.outOfSampleStart, at60.observations]).toEqual(['1936-08-01', '2026-08-01', '1956-08-01', 27025]);
    expect(at60.observations / 25).toBe(1081);
    expect([pct(at60.inSampleR2), pct(at60.outOfSampleR2), pct(at60.ridgeR2)]).toEqual(['1.72', '0.52', '0.65']);
    const at12 = panels.get(12)!;
    expect([pct(at12.inSampleR2), pct(at12.outOfSampleR2), pct(at12.ridgeR2)]).toEqual(['0.55', '0.47', '0.37']);
    const at1 = panels.get(1)!;
    expect([pct(at1.inSampleR2), pct(at1.outOfSampleR2), pct(at1.ridgeR2)]).toEqual(['0.16', '0.18', '0.12']);
    expect([1, 12, 60].map((J) => (J / 25).toFixed(2))).toEqual(['0.04', '0.48', '2.40']);
    // Noise alone: J regressors fit about J/n of n observations; the playground's gap at J = 60.
    expect(pct(60 / at60.observations)).toBe('0.22');
    expect(pct(at60.inSampleR2 - at60.outOfSampleR2)).toBe('1.19');
    // The out-of-sample R² is positive at every J of the widget.
    expect([...panels.values()].every((p) => p.outOfSampleR2 > 0)).toBe(true);
  }, 60000);

  test('intuition: the widget opens at J = 50 of N = 100 with the correct prior', () => {
    const curve = widgetCurve(0);
    expect(curve.J[9]).toBe(50);
    expect([pct(curve.inSample[9], 1), pct(curve.adjustedInSample[9], 1), pct(curve.outOfSample[9])]).toEqual(['61.5', '22.9', '0.43']);
  });

  test('formalisation: shrinkage of the largest and smallest principal components', () => {
    const { eigenvalues, factors } = shrinkageMatrix(economy(1));
    expect([eigenvalues[0].toFixed(2), factors[0].toFixed(2)]).toEqual(['2.89', '0.85']);
    expect([eigenvalues.at(-1)!.toFixed(3), factors.at(-1)!.toFixed(2)]).toEqual(['0.081', '0.14']);
  });

  test('formalisation: mean squares of under-reaction, noise and news', () => {
    const meanSquare = (v: number[]) => v.reduce((sum, x) => sum + x * x, 0) / v.length;
    const { underReaction, noise, shock } = economy(1).parts;
    expect([underReaction, noise, shock].map((part) => meanSquare(part).toFixed(3))).toEqual(['0.092', '0.171', '0.734']);
  });

  test('formalisation: μ_ζ, the rejection probability and the rejection rate in 1,000 economies', () => {
    const limit = asymptoticR2(0.5, SIM.theta, SIM.periods, { N: 100 });
    expect([limit.zetaMean.toFixed(3), limit.rejectionProbability.toFixed(3)]).toEqual(['1.586', '0.789']);
    const critical = invCdf(0.95);
    let [rejections, oos] = [0, 0];
    for (const seed of range(1000)) {
      const e = economy(seed);
      if (inSampleTest(e).scaledWald > critical) rejections++;
      oos += outOfSampleTest(e).r2 / 1000;
    }
    expect(pct(rejections / 1000, 1)).toBe('78.4');
    expect(pct(oos)).toBe('-0.27');
  }, 60000);

  test('formalisation: adjusted in-sample R² in the limit at ψ = 0.9 after one and four periods', () => {
    expect(pct(asymptoticR2(0.9, SIM.theta, 1).adjustedR2, 1)).toBe('27.0');
    expect(pct(asymptoticR2(0.9, SIM.theta, 4).adjustedR2, 1)).toBe('12.7');
  });

  test('formalisation and playground: a prior four times too tight or too loose', () => {
    expect(pct(widgetCurve(2).outOfSample[9], 1)).toBe('29.9');
    expect(pct(widgetCurve(-2).outOfSample[9], 1)).toBe('-21.3');
    expect([2 ** 2, 2 ** -2].map((v) => v.toFixed(2))).toEqual(['4.00', '0.25']);
  });

  test('formalisation: risk premia and cross-validation over 200 economies with λ_j = 0.05', () => {
    const lambda = new Array<number>(50).fill(0.05);
    let [premium, estimate, inSample, shrinkage] = [0, 0, 0, 0];
    for (const seed of range(200)) {
      const e = economy(seed);
      const r = oosRiskPremiumEstimate(e, lambda);
      const cv = crossValidatedPenalty(e, lambda);
      [premium, estimate, inSample, shrinkage] = [premium + r.premium / 200, estimate + r.estimate / 200, inSample + r.inSample / 200, shrinkage + cv.shrinkage / 200];
      if (Number.isFinite(cv.penalty)) expect(cv.cvReturn).toBeCloseTo(cv.oosReturn, 12);
    }
    expect([premium, estimate, inSample, shrinkage].map((v) => v.toFixed(3))).toEqual(['0.126', '0.126', '0.907', '0.123']);
  }, 60000);
});
