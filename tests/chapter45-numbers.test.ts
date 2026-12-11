/**
 * Every number in the prose of chapter 45 that comes from our data or the seeded simulations, recomputed through the
 * widget's helpers in spanningSample.ts and the library in spanning.ts, on gsw-zero-coupon and fred-macro-monthly. If
 * the data or the library changes, this test fails before the chapter drifts. Bauer and Hamilton's Table 2 numbers
 * are theirs, read from the paper, and are not here.
 */
import { describe, expect, test } from 'vitest';
import fred from '../src/data/series/fred-macro-monthly.json';
import gsw from '../src/data/series/gsw-zero-coupon.json';
import { shareAtOrAbove, spanningSamples, WORLD_SAMPLES } from '../src/components/plots/spanningSample';
import type { Series } from '../src/lib/data/series';
import { affineLoadings } from '../src/lib/finance/affine';
import { gswCurve } from '../src/lib/finance/bonds';
import {
  DEFAULT_BOOTSTRAP_SAMPLES, hiddenFactorDemo, simulatedSpanning, spanningBootstrap, spanningRegression,
} from '../src/lib/finance/spanning';
import { sampleAutocorrelation } from '../src/lib/stats/var';

const curve = gswCurve(gsw as unknown as Series<'gsw-zero-coupon'>);
const { full, shared } = spanningSamples(curve, fred as unknown as Series<'fred-macro-monthly'>);
const pct = (v: number, digits = 1) => (v * 100).toFixed(digits);
const mean = (v: readonly number[]) => v.reduce((s, x) => s + x, 0) / v.length;
const sd = (v: readonly number[]) => Math.sqrt(mean(v.map((x) => (x - mean(v)) ** 2)));
/** The widget's p-value format. */
const pValue = (p: number) => (p < 0.001 ? '< 0.001' : p.toFixed(3));
/** The seeded world of the widget: seed 1, 200 samples. */
const world = (inputs: typeof full, n: 2 | 10, persistence: number) =>
  simulatedSpanning(1, { persistence }, { inputs, n, samples: WORLD_SAMPLES });

describe('chapter 45 prose numbers', () => {
  test('hook: the 2-year bond on the months shared with Bauer and Hamilton', () => {
    expect([shared.dates.length, shared.dates[0].slice(0, 7), shared.dates.at(-1)!.slice(0, 7)]).toEqual([252, '1985-11', '2007-12']);
    const fit = spanningRegression(shared, 2);
    expect([pct(fit.components.r2), pct(fit.withMacro.r2), fit.wald.toFixed(1), pValue(fit.waldPValue)]).toEqual(['5.5', '29.6', '57.6', '< 0.001']);
  });

  test('intuition: persistence of the predictors and the non-overlapping years', () => {
    const ac = (column: number[]) => sampleAutocorrelation(column, 1)[1].toFixed(3);
    const { pc, mac } = shared.predictors;
    expect([ac(pc.map((r) => r[0])), ac(pc.map((r) => r[1])), ac(mac.map((r) => r[1])), ac(mac.map((r) => r[0]))]).toEqual(['0.975', '0.973', '0.946', '0.868']);
    expect(shared.dates.length / 12).toBe(21);
  });

  test('formalisation: the R² gain in the seeded world', () => {
    expect(full.dates.length).toBe(455);
    const iid = world(full, 10, 0);
    const slow = world(full, 10, 0.98);
    expect([mean(iid.r2Gains).toFixed(4), (1 / 455).toFixed(4)]).toEqual(['0.0024', '0.0022']);
    expect([mean(slow.r2Gains).toFixed(3), iid.critical.toFixed(3), slow.critical.toFixed(3)]).toEqual(['0.034', '0.010', '0.117']);
  });

  test('formalisation: the bootstrap on our data, seed 1', () => {
    expect((full.fittingError * 1e4).toFixed(1)).toBe('1.6');
    expect(DEFAULT_BOOTSTRAP_SAMPLES).toBe(1000);
    // [ΔR², asymptotic Wald p, 95th percentile of ΔR̃², share at or above, bootstrap Wald p].
    const rows = [
      [shared, 2, ['0.241', '< 0.001', '0.152', '0.6', '0.003']],
      [shared, 10, ['0.029', '0.361', '0.134', '56.4', '0.635']],
      [full, 2, ['0.088', '0.075', '0.077', '3.6', '0.300']],
      [full, 10, ['0.019', '0.586', '0.073', '46.2', '0.736']],
    ] as const;
    const sizes: string[] = [];
    for (const [inputs, n, expected] of rows) {
      const fit = spanningRegression(inputs, n);
      const boot = spanningBootstrap(1, inputs, n);
      expect([fit.r2Gain.toFixed(3), pValue(fit.waldPValue), boot.r2GainCritical.toFixed(3), pct(boot.r2GainPValue), boot.waldPValue.toFixed(3)]).toEqual([...expected]);
      if (inputs === shared) sizes.push(pct(boot.asymptoticSize));
    }
    expect(sizes).toEqual(['30.8', '30.7']);
    // The recap rounds 30.8% to 31%.
    expect(Number(sizes[0]).toFixed(0)).toBe('31');
  }, 60000);

  test('formalisation: the average return against Table 2, and the slopes on growth and inflation', () => {
    const avg = spanningRegression(shared, 'avg');
    expect([avg.components.adjR2.toFixed(3), avg.withMacro.adjR2.toFixed(3), avg.adjR2Gain.toFixed(3)]).toEqual(['0.079', '0.138', '0.059']);
    expect(spanningRegression(full, 'avg').adjR2Gain.toFixed(3)).toBe('0.028');
    const { coefficients, standardErrors } = spanningRegression(shared, 2).withMacro;
    expect([4, 5].map((j) => (coefficients[j] / standardErrors[j]).toFixed(2))).toEqual(['-5.47', '-0.07']);
  });

  test('formalisation: the hidden factor', () => {
    const noisy = hiddenFactorDemo(1);
    const visible = hiddenFactorDemo(1, { visibility: 1 });
    const exact = hiddenFactorDemo(1, { measurementError: 0 });
    // The 10-year yield's loading on x_{3,t}: −12 B_120 / 120, annualised.
    const loading = (demo: typeof noisy) => -12 * affineLoadings(demo.model, 120).B[120][2] / 120;
    expect([loading(noisy).toFixed(4), loading(visible).toFixed(3)]).toEqual(['0.0026', '0.131']);
    expect(Math.max(...exact.stateError)).toBeLessThan(1e-10);
    expect((noisy.stateError[2] / sd(noisy.x.map((x) => x[2]))).toFixed(0)).toBe('183');
    expect([pct(noisy.missedShare), pct(visible.missedShare, 2)]).toEqual(['17.2', '0.35']);
  });

  test('playground: the try-this prompts', () => {
    const data10 = spanningRegression(full, 10).r2Gain;
    const opening = world(full, 10, 0.98);
    expect([data10.toFixed(3), opening.critical.toFixed(3), pct(shareAtOrAbove(opening.r2Gains, data10))]).toEqual(['0.019', '0.117', '47.0']);
    const iid = world(full, 10, 0);
    expect([iid.critical.toFixed(3), pct(shareAtOrAbove(iid.r2Gains, data10))]).toEqual(['0.010', '0.5']);
    // The bootstrap views are the rows of the table above: 0.241, 0.152 and 0.6%; 0.088, 0.077, 3.6% and p = 0.075.
  });
});
