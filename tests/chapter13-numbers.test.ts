/**
 * Every number in the prose of chapter 13, recomputed from goyal-welch-annual and
 * goyal-welch-monthly through the library and the widget's sample helper. If the data or
 * the library changes, this test fails before the chapter drifts.
 */
import { describe, expect, test } from 'vitest';
import gwa from '../src/data/series/goyal-welch-annual.json';
import gwm from '../src/data/series/goyal-welch-monthly.json';
import type { Series } from '../src/lib/data/series';
import { ols } from '../src/lib/stats/ols';
import { cdf } from '../src/lib/math/normal';
import {
  NULL_RACE, oneForecast, PREDICTORS, predictorRun, predictorsFromSeries, race, raceParts, raceWorld, simulatedRaces,
  type Restrictions,
} from '../src/components/plots/oosSample';

const annual = predictorsFromSeries(gwa as unknown as Series<'goyal-welch-annual'>);
const monthly = predictorsFromSeries(gwm as unknown as Series<'goyal-welch-monthly'>);
const none: Restrictions = { slope: false, floor: false };
const both: Restrictions = { slope: true, floor: true };
const percent = (v: number, digits: number) => (v * 100).toFixed(digits);
const fixed = (v: number, digits: number) => v.toFixed(digits);
const dpRun = predictorRun(annual, 'dp', 'annual', none);
const dp1965 = race(dpRun, 1965, 'annual');
const gainAt = (year: number) => dp1965.gain[dp1965.x.indexOf(year)];
const winners = (restrictions: Restrictions) => PREDICTORS
  .filter((p) => race(predictorRun(annual, p.key, 'annual', restrictions), 1965, 'annual').r2 > 0)
  .map((p) => p.key);

describe('chapter 13 prose numbers', () => {
  test('hook: the in-sample regression of chapter 9 and the real-time race', () => {
    const fit = ols(annual.r.slice(1), [annual.predictors.dp.slice(0, -1) as number[]]);
    expect([annual.dates[0].slice(0, 4), annual.dates.at(-1)!.slice(0, 4)]).toEqual(['1926', '2025']);
    expect([fixed(fit.coefficients[1], 3), percent(fit.r2, 1)]).toEqual(['0.042', '1.2']);
    expect([dp1965.x.length, dp1965.first.slice(0, 4), dp1965.last.slice(0, 4)]).toEqual([61, '1965', '2025']);
    expect(percent(dp1965.r2, 1)).toBe('-3.1');
    expect(PREDICTORS.length).toBe(12);
    expect(winners(none)).toEqual([]);
  });

  test('intuition: the shape of the dp line', () => {
    expect(fixed(gainAt(1975), 3)).toBe('0.094');
    expect(fixed(gainAt(1994), 3)).toBe('0.096');
    expect(gainAt(1997)).toBeGreaterThan(0);
    expect(gainAt(1998)).toBeLessThan(0);
    expect(fixed(dp1965.gain.at(-1)!, 3)).toBe('-0.052');
    const i = dpRun.dates.findIndex((d) => d.startsWith('1996'));
    expect([percent(dpRun.forecast[i], 1), percent(dpRun.benchmark[i], 1)]).toEqual(['-2.7', '6.0']);
  });

  test('formalisation: the running score, Clark–West and the restrictions', () => {
    // The mean's sum of squared errors: CSED at the last date over R²_OS.
    expect(fixed(dp1965.gain.at(-1)! / dp1965.r2, 2)).toBe('1.68');
    expect([fixed(dp1965.clarkWest.statistic, 2), fixed(dp1965.clarkWest.pValue, 2)]).toEqual(['0.72', '0.23']);
    const dy1947 = race(predictorRun(annual, 'dy', 'annual', none), 1947, 'annual');
    expect([percent(dy1947.r2, 1), fixed(dy1947.clarkWest.statistic, 2), fixed(dy1947.clarkWest.pValue, 3)])
      .toEqual(['-17.1', '1.31', '0.095']);
    const from1965 = dpRun.dates.findIndex((d) => d.startsWith('1965'));
    expect(dpRun.forecast.slice(from1965).filter((f) => f < 0).length).toBe(14);
    expect(percent(race(predictorRun(annual, 'dp', 'annual', both), 1965, 'annual').r2, 1)).toBe('-1.0');
    expect(winners(both)).toEqual(['tbl', 'lty', 'svar']);
    expect(percent(dp1965.ceGain, 2)).toBe('-0.50');
  });

  test('formalisation: one forecast date, (13.1) and (13.2), and the rules (13.10)', () => {
    const f = oneForecast(annual, 'dp', 1996, none);
    expect([f.window.pairs, f.firstPair, f.lastPair]).toEqual([69, '1926', '1994']);
    expect([fixed(f.window.slope, 4), fixed(f.x - f.window.xMean, 4)]).toEqual(['0.1357', '-0.6391']);
    expect([percent(f.window.gap, 2), percent(f.window.forecast, 2), percent(f.window.rMean, 2), percent(f.actual, 2)])
      .toEqual(['-8.67', '-2.68', '5.99', '15.84']);
    const e0 = f.actual - f.window.rMean;
    expect([fixed(2 * e0 * f.window.gap, 4), fixed(f.window.gap ** 2, 4)]).toEqual(['-0.0171', '0.0075']);
    const ruled = oneForecast(annual, 'dp', 1996, both);
    expect([ruled.used, ruled.floored, ruled.signRule]).toEqual([0, true, false]);
    const e1 = (used: number) => f.actual - used;
    expect([percent(e1(f.window.forecast), 2), percent(e1(ruled.used), 2)]).toEqual(['18.52', '15.84']);
    expect([fixed(e0 ** 2 - e1(f.window.forecast) ** 2, 4), fixed(e0 ** 2 - e1(ruled.used) ** 2, 4)]).toEqual(['-0.0246', '-0.0154']);
  });

  test('formalisation: the squared errors (13.3)–(13.4) and the parts of the gain (13.5)–(13.7)', () => {
    const p = raceParts(annual, 'dp', 1965);
    expect([fixed(p.sseMean, 2), fixed(p.sseModel, 2), fixed(p.sseMean - p.sseModel, 3)]).toEqual(['1.68', '1.73', '-0.052']);
    const running = (i: number) => p.meanError.slice(0, i + 1).reduce((s, e, j) => s + e * e - p.modelError[j] ** 2, 0);
    expect([fixed(running(p.x.indexOf(1994)), 3), fixed(-running(p.x.indexOf(1999)), 3)]).toEqual(['0.096', '0.047']);
    const p1980 = raceParts(annual, 'dp', 1980);
    let mean = 0;
    let model = 0;
    const behind = p1980.meanError.filter((e, i) => (mean += e * e) < (model += p1980.modelError[i] ** 2)).length;
    expect([behind, p1980.x.length]).toEqual([36, 46]);
    const sum = (v: number[]) => v.reduce((a, b) => a + b, 0);
    expect([fixed(sum(p.leverage), 2), percent(p.nullR2, 1)]).toEqual(['2.02', '-3.3']);
    // Clark–West: the bars, their mean and its standard error.
    const cw = sum(p.reward) / p.x.length;
    expect([fixed(cw, 5), fixed(cw / p.clarkWest.statistic, 5)]).toEqual(['0.00154', '0.00213']);
    // The investors of (13.11) and (13.12).
    expect(p.model.weights.filter((w) => w === 0).length).toBe(14);
    expect([fixed(Math.min(...p.mean.weights), 2), fixed(Math.max(...p.mean.weights), 2)]).toEqual(['0.35', '0.57']);
    expect([percent(p.model.utility, 2), percent(p.mean.utility, 2), percent(p.ceGain, 2)]).toEqual(['1.10', '1.60', '-0.50']);
  });

  test('formalisation: 1,000 simulated races on the real dp path', () => {
    const world = raceWorld(annual);
    expect([NULL_RACE.histories, NULL_RACE.seed, NULL_RACE.firstYear, fixed(world.slope, 3)]).toEqual([1000, 1, 1965, '0.042']);
    const share = (v: number[], f: (x: number) => boolean) => percent(v.filter(f).length / v.length, 1);
    const mean = (v: number[]) => v.reduce((a, b) => a + b, 0) / v.length;
    const nullRaces = simulatedRaces(world, 0);
    expect([percent(mean(nullRaces.r2), 2), percent(raceParts(annual, 'dp', 1965).nullR2, 2)]).toEqual(['-3.31', '-3.26']);
    expect(share(nullRaces.r2, (v) => v > 0)).toBe('11.1');
    expect(share(nullRaces.r2, (v) => v < dp1965.r2)).toBe('51.5');
    expect(share(nullRaces.clarkWest, (v) => v > 1.645)).toBe('2.3');
    const trueRaces = simulatedRaces(world, world.slope);
    expect([percent(mean(trueRaces.r2), 2), share(trueRaces.r2, (v) => v > 0), share(trueRaces.clarkWest, (v) => v > 1.645)])
      .toEqual(['-1.58', '28.6', '14.6']);
  });

  test('worked example: the forecast of 1996 and the dp race from 1965', () => {
    // Every printed number, from the data, and every printed line as arithmetic of the numbers printed before it.
    const close = (value: number, printed: number, digits: number) => expect(Math.abs(value - printed)).toBeLessThanOrEqual(0.5 * 10 ** -digits + 1e-12);
    const f = oneForecast(annual, 'dp', 1996, none);
    const w = f.window;
    close(w.xMean, -3.160207, 6); close(w.rMean, 0.059903, 6); close(w.sxx, 6.261749, 6); close(w.sxy, 0.849822, 6);
    close(w.slope, 0.135716, 6); close(0.849822 / 6.261749, 0.135716, 6);
    close(f.x, -3.799335, 6); close(-3.799335 - -3.160207, -0.639128, 6); close(f.x - w.xMean, -0.639128, 6);
    close(w.gap, -0.08674, 6); close(0.135716 * -0.639128, -0.08674, 6);
    close(w.forecast, -0.026837, 6); close(0.059903 - 0.08674, -0.026837, 6);
    close(f.actual, 0.158405, 6);
    close(f.actual - w.rMean, 0.098502, 6); close(0.158405 - 0.059903, 0.098502, 6);
    close(f.actual - w.forecast, 0.185242, 6); close(0.158405 + 0.026837, 0.185242, 6);
    close(2 * 0.098502 * -0.08674, -0.017088, 6); close(0.08674 ** 2, 0.007524, 6);
    close(2 * (f.actual - w.rMean) * w.gap, -0.017088, 6); close(w.gap ** 2, 0.007524, 6);
    close(-0.017088 - 0.007524, -0.024612, 6); close((f.actual - w.rMean) ** 2 - (f.actual - w.forecast) ** 2, -0.024612, 6);
    close(0.639128 ** 2, 0.408485, 6); close(0.408485 / 6.261749, 0.065235, 6); close(w.leverage, 0.065235, 6);

    const p = raceParts(annual, 'dp', 1965);
    const sum = (v: number[]) => v.reduce((a, b) => a + b, 0);
    expect(p.x.length).toBe(61);
    close(p.sseMean, 1.678439, 6); close(p.sseModel, 1.730595, 6);
    close(1.730595 / 1.678439, 1.031074, 6); close(1 - 1.031074, -0.031074, 6); close(p.r2, -0.031074, 6);
    close(1.678439 * -0.031074, -0.052156, 6); close(p.sseMean - p.sseModel, -0.052156, 6);
    close(sum(p.reward), 0.094225, 6); close(0.094225 + 0.052156, 0.146381, 6);
    // Printed as the sum of two rounded numbers, so it matches the data to five digits (0.1463804).
    close(sum(p.penalty), 0.146381, 5);
    close(0.094225 / 61, 0.00154467, 8); close(sum(p.reward) / 61, 0.00154467, 8);
    const sd = Math.sqrt(sum(p.reward.map((v) => (v - sum(p.reward) / 61) ** 2)) / 60);
    close(sd, 0.016643, 6); close(Math.sqrt(61), 7.81025, 6); close(0.016643 / 7.81025, 0.00213092, 8);
    close(0.00154467 / 0.00213092, 0.7249, 4); close(p.clarkWest.statistic, 0.7249, 4);
    close(1 - cdf(0.7249), 0.2343, 4); close(p.clarkWest.pValue, 0.2343, 4);
    close(sum(p.leverage), 2.02049, 6); close(sum(p.pairs.map((t) => 1 / t)), 0.96569, 6);
    close(61 + 0.96569, 61.96569, 6); close(-2.02049 / 61.96569, -0.032607, 6); close(p.nullR2, -0.032607, 6);
  });

  test('playground: lty on monthly data with both restrictions', () => {
    const lty = race(predictorRun(monthly, 'lty', 'monthly', both), 1965, 'monthly');
    expect(lty.x.length).toBe(732);
    expect([percent(lty.r2, 2), fixed(lty.clarkWest.statistic, 2), fixed(lty.clarkWest.pValue, 3), percent(lty.ceGain, 2)])
      .toEqual(['0.41', '1.82', '0.035', '0.20']);
  });
});
