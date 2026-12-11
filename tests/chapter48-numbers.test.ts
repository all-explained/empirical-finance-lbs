/**
 * Every number in the prose of chapter 48, recomputed from gsw-svensson-parameters, ff3-monthly and
 * ff25-size-bm-monthly through horizonSample, and from the model presets of horizonDependence.ts. If the data or the
 * library changes, this test fails before the chapter drifts.
 */
import { describe, expect, test } from 'vitest';
import ff25 from '../src/data/series/ff25-size-bm-monthly.json';
import ff3 from '../src/data/series/ff3-monthly.json';
import gsw from '../src/data/series/gsw-svensson-parameters.json';
import { horizonView, MODELS, modelTests, persistenceGrid, type HorizonData, type ModelName } from '../src/components/plots/horizonSample';
import { jumpEntropy } from '../src/lib/finance/entropy';
import {
  arma11Coefficients, bczVasicekTarget, campbellCochraneHorizonParams, differenceHabitParams, horizonDependenceBand,
  jumpHorizon, jumpPresets, maSdf, powerUtilityParams, powerUtilitySdf, ratioHabitParams, ratioHabitSdf, recursiveParams,
  recursiveSdf, vasicekCalibration,
} from '../src/lib/finance/horizonDependence';

const view = horizonView({ 'gsw-svensson-parameters': gsw, 'ff3-monthly': ff3, 'ff25-size-bm-monthly': ff25 } as unknown as HorizonData);
const bound = view.bound.largest;
const f = (v: number, digits = 4) => v.toFixed(digits);
const H = (name: ModelName, n = 60) => MODELS[name].profile(MODELS[name].preset).horizonDependence(n);
const I1 = (name: ModelName) => MODELS[name].profile(MODELS[name].preset).entropy;
const at = (name: ModelName, phi: number) => modelTests(MODELS[name].profile(phi), bound.value);
/** Persistences 0, 0.001, …, up to max. */
const fineGrid = (max: number) => Array.from({ length: Math.round(max * 1000) + 1 }, (_, k) => k / 1000);
const timesBand = (h: number) => (Math.abs(h) / horizonDependenceBand.bound).toFixed(1);

describe('chapter 48 prose numbers', () => {
  test('hook: the entropy bound against the five-year spread', () => {
    expect([bound.name, f(bound.value), f(bound.se), view.bound.start.slice(0, 7)]).toEqual(['ME1-BM5', '0.0088', '0.0031', '1985-11']);
    const h60 = view.samples.all.estimates[59].value;
    expect([f(-h60, 5), (-h60 * 1200).toFixed(2), (bound.value / -h60).toFixed(1)]).toEqual(['0.00074', '0.89', '11.8']);
  });

  test('intuition: power utility at its preset against the band', () => {
    expect(horizonDependenceBand).toEqual({ maturity: 60, bound: 0.001 });
    expect([f(H('power')), timesBand(H('power')).slice(0, 2), f(I1('power'))]).toEqual(['0.0304', '30', '0.0026']);
    const t = at('power', MODELS.power.preset);
    expect([t.entropyPass, t.horizonPass]).toEqual([false, false]);
  });

  test('formalisation: H(n) in the data on both samples', () => {
    const rows = (['all', 'bcz'] as const).map((s) => {
      const d = view.samples[s];
      return [d.start.slice(0, 7), d.end.slice(0, 7), d.months, d.lags, ...[12, 60, 120].map((n) => `${f(d.estimates[n - 1].value, 5)} (${f(d.estimates[n - 1].se, 5)})`)];
    });
    expect(rows).toEqual([
      ['1985-11', '2026-09', 479, 36, '-0.00016 (0.00007)', '-0.00074 (0.00017)', '-0.00124 (0.00023)'],
      ['1985-11', '2011-12', 306, 36, '-0.00026 (0.00008)', '-0.00100 (0.00018)', '-0.00155 (0.00025)'],
    ]);
    const h60 = (['all', 'bcz'] as const).map((s) => view.samples[s].estimates[59].value);
    expect(h60.every((h) => Math.abs(h) <= horizonDependenceBand.bound)).toBe(true);
    expect([f(h60[1], 6), ...h60.map((h) => (-h * 1200).toFixed(2))]).toEqual(['-0.000998', '0.89', '1.20']);
    expect((['all', 'bcz'] as const).every((s) => Math.abs(view.samples[s].estimates[119].value) > horizonDependenceBand.bound)).toBe(true);
  });

  test('formalisation: the Vasicek SDF', () => {
    expect([bczVasicekTarget.phi, bczVasicekTarget.shortRateSd * 12, bczVasicekTarget.spread, bczVasicekTarget.maturity]).toEqual([0.85, 0.02, 0.001, 60]);
    const v = vasicekCalibration();
    const sdf = maSdf(arma11Coefficients(v.omega0, v.omega1, v.phi, 119));
    expect([f(v.omega0), v.omega1.toExponential(2), f(v.ratio), f(sdf.entropy), f(sdf.horizonDependence(60))]).toEqual(['0.1950', '-8.78e-4', '-0.0045', '0.0190', '-0.0010']);
  });

  test('formalisation: the tension', () => {
    expect([f(Math.sqrt(2 * bound.value)), (horizonDependenceBand.bound / (2 * bound.value)).toFixed(3)]).toEqual(['0.1324', '0.057']);
  });

  test('formalisation: power utility and long-run risk', () => {
    const { gamma, sigmaN, omegaC1, phiX } = powerUtilityParams;
    expect([gamma, sigmaN, omegaC1, phiX]).toEqual([10, 0.0072, 0.1246, 0.975]);
    expect((Math.sqrt(2 * bound.value) / sigmaN).toFixed(1)).toBe('18.4');
    const power = powerUtilitySdf(powerUtilityParams);
    expect([(power.partialSums[119] / power.weights[0]).toFixed(2), f(power.entropy), f(power.horizonDependence(60))]).toEqual(['5.74', '0.0026', '0.0304']);

    const lrr = recursiveSdf(recursiveParams);
    expect(recursiveParams.psi).toBe(1.5);
    expect([f(lrr.utilityConstant), lrr.omegaCAtRhoU.toFixed(2), f(lrr.entropy), f(lrr.horizonDependence(60))]).toEqual(['0.9954', '5.21', '0.0629', '0.0041']);
    // Table 2 prints γ(b_1) = 5.2054.
    expect(Math.abs(lrr.omegaCAtRhoU - 5.2054)).toBeLessThan(5e-3);
    expect([f(power.weights[1] / power.weights[0]), f(lrr.weights[1] / lrr.weights[0])]).toEqual(['0.1246', '0.0017']);
    expect([timesBand(H('recursive')), (H('recursive') * -1200).toFixed(1)]).toEqual(['4.1', '-5.0']);
  });

  test('formalisation: habits', () => {
    expect([ratioHabitParams.sigmaN, ratioHabitParams.gamma, ratioHabitParams.phiHabit, differenceHabitParams.surplus]).toEqual([0.0135, 10, 0.75, 0.5]);
    const ratio = ratioHabitSdf(ratioHabitParams);
    expect([f(ratio.entropy), ratio.entropy > bound.value, f(ratio.weights[1] / ratio.weights[0]), f(ratio.horizonDependence(60)), timesBand(H('ratioHabit'))]).toEqual(['0.0091', true, '-0.2250', '-0.0086', '8.6']);
    expect([(I1('differenceHabit') / I1('ratioHabit')).toFixed(6), f(I1('differenceHabit')), f(H('differenceHabit')), timesBand(H('differenceHabit'))]).toEqual(['4.000000', '0.0365', '-0.0258', '25.8']);

    const { gamma, phiS } = campbellCochraneHorizonParams;
    expect([gamma, f(phiS), f(I1('campbellCochrane')), f(2 * I1('campbellCochrane'))]).toEqual([2, '0.9885', '0.0115', '0.0231']);
    expect(I1('campbellCochrane')).toBeCloseTo((gamma * (1 - phiS)) / 2, 12);
    const cc = MODELS.campbellCochrane;
    expect(persistenceGrid(cc).every((phi) => cc.profile(phi).horizonDependence(60) === 0)).toBe(true);
    const t = at('campbellCochrane', phiS);
    expect([t.entropyPass, t.horizonPass]).toEqual([true, true]);
  });

  test('formalisation: jumps', () => {
    const iid = jumpPresets.iidJump;
    expect([iid.gamma, iid.sigmaN, iid.jumpIntensity * 12, iid.jumpMean, iid.jumpSd]).toEqual([5, 0.0094, 0.01, -0.3, 0.15]);
    const parts = jumpEntropy(iid);
    expect([f(parts.normal), f(parts.jump), f(parts.total), jumpHorizon(iid).horizonDependence(60)]).toEqual(['0.0011', '0.0029', '0.0040', 0]);
    expect(parts.total < bound.value).toBe(true);
    // The printed 0.0051 of Table 4, column 2: the normal term at the total s.d. of consumption growth, 0.0135.
    expect(f(jumpEntropy({ ...iid, sigmaN: 0.0135 }).total)).toBe('0.0051');

    const persistent = jumpPresets.persistentJump;
    expect([persistent.phiJ, persistent.psi]).toEqual([0.9934, 1]);
    expect([f(I1('jumps')), f(H('jumps'))]).toEqual(['0.8380', '0.2366']);
    // ψ = 1 makes ρ_U = δ = 0.999; Table 4's 0.5193 is our entropy at ρ_U = 0.997, Table 2's δ (inputs unrounded as
    // in horizonDependence.test.ts).
    expect([persistent.delta, jumpHorizon(persistent).utilityConstant, recursiveParams.delta]).toEqual([0.999, 0.999, 0.997]);
    const atTable2Delta = { ...persistent, delta: 0.997, intensityShock: 0.0114 / Math.sqrt(12), phiJ: Math.exp(-0.08 / 12) };
    expect(Math.abs(jumpHorizon(atTable2Delta).entropy - 0.5193)).toBeLessThan(2e-3);
    const grid = fineGrid(0.999);
    const horizonPass = grid.filter((phi) => at('jumps', phi).horizonPass);
    const entropyPass = grid.filter((phi) => at('jumps', phi).entropyPass);
    expect([horizonPass.at(-1), horizonPass.length, entropyPass[0]]).toEqual([0.719, 720, 0.901]);
    expect(grid.some((phi) => at('jumps', phi).horizonPass && at('jumps', phi).entropyPass)).toBe(false);
  });

  test('formalisation: our presets in the table next to Tables 2–4', () => {
    const rows = (['power', 'recursive', 'ratioHabit', 'differenceHabit', 'campbellCochrane'] as const).map((m) => [f(I1(m)), f(H(m))]);
    expect(rows).toEqual([['0.0026', '0.0304'], ['0.0629', '0.0041'], ['0.0091', '-0.0086'], ['0.0365', '-0.0258'], ['0.0115', '0.0000']]);
    const iid = jumpHorizon(jumpPresets.iidJump);
    expect([f(iid.entropy), iid.horizonDependence(60), f(I1('jumps')), f(H('jumps'))]).toEqual(['0.0040', 0, '0.8380', '0.2366']);
  });

  test('playground: the windows the sliders show', () => {
    const lrr = fineGrid(0.995).filter((phi) => at('recursive', phi).entropyPass && at('recursive', phi).horizonPass);
    expect([lrr[0], lrr.at(-1), lrr.length]).toEqual([0.865, 0.917, 53]);
    const onSlider = persistenceGrid(MODELS.recursive).filter((phi) => at('recursive', phi).entropyPass && at('recursive', phi).horizonPass);
    expect(onSlider).toEqual([0.87, 0.88, 0.89, 0.9, 0.91]);
    const zero = MODELS.jumps.profile(0);
    expect([f(zero.entropy), Math.abs(zero.horizonDependence(60)) < 1e-4]).toEqual(['0.0040', true]);
  });

  test('quiz: an i.i.d. log SDF', () => {
    const sdf = maSdf([0.2]);
    expect([f(sdf.entropy, 2), sdf.horizonDependence(60)]).toEqual(['0.02', 0]);
  });
});
