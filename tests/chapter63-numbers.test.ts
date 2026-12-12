/**
 * Every number in the prose of chapter 63, recomputed through beliefOverreaction.ts, directly or through the widget's
 * helpers in overreactionSample.ts. Data numbers come from shiller-monthly through shillerRationalPrice; model numbers
 * from simulateOverreaction on the default seed 63 (and seeds 64–66 where the prose names them), 200 years. Numbers
 * the chapter quotes from Bordalo et al. (2024) (Tables 1, 2, 3 and 5, ρ = 0.9774, r = 8.48%, g = 5.81%) are
 * citations, as are page and equation numbers, and are not recomputed here.
 */
import { describe, expect, test } from 'vitest';
import shillerJson from '../src/data/series/shiller-monthly.json';
import type { Series } from '../src/lib/data/series';
import {
  campbellShillerPrice, DEFAULT_OVERREACTION_PARAMS, DEFAULT_OVERREACTION_SEED, DEFAULT_OVERREACTION_YEARS,
  impliedCoefficients, shillerRationalPrice,
} from '../src/lib/finance/beliefOverreaction';
import { ols } from '../src/lib/stats/ols';
import { forecastErrorAt, overreactionView, PATHS_WINDOW, revisionPoints } from '../src/components/plots/overreactionSample';

const shiller = shillerJson as unknown as Series<'shiller-monthly'>;
const f = (v: number, digits = 2) => v.toFixed(digits);
const P = DEFAULT_OVERREACTION_PARAMS;
const view = overreactionView(DEFAULT_OVERREACTION_SEED, P.theta, P.phiEpsilon);
const { path } = view;

describe('chapter 63 prose numbers: Shiller data', () => {
  const full = shillerRationalPrice(shiller);
  const at = (year: number) => full.years.indexOf(year);

  test('1881 to 2020: 18.00% against 1.51%, about 12 times; mean log ratio 3.277 and ρ = 0.9636', () => {
    expect([full.years[0], full.years[full.years.length - 1]]).toEqual([1881, 2020]);
    expect([f(full.sdPrice * 100), f(full.sdRational * 100)]).toEqual(['18.00', '1.51']);
    expect(Math.round(full.sdPrice / full.sdRational)).toBe(12);
    expect([f(full.meanPd, 3), f(full.rho, 4)]).toEqual(['3.277', '0.9636']);
  });

  test('1982 to 2020, 39 years: 15.71% against 0.28%', () => {
    const recent = shillerRationalPrice(shiller, { start: 1982 });
    expect(recent.years.length).toBe(39);
    expect([f(recent.sdPrice * 100), f(recent.sdRational * 100)]).toEqual(['15.71', '0.28']);
  });

  test('1999: log price 7.26, rational 6.36, about 2.5 times; 1941: 0.41 times, the widest gaps', () => {
    const gap = full.logPrice.map((p, i) => p - full.logRational[i]);
    expect([f(full.logPrice[at(1999)]), f(full.logRational[at(1999)])]).toEqual(['7.26', '6.36']);
    expect(f(Math.exp(gap[at(1999)]), 1)).toBe('2.5');
    expect(f(Math.exp(gap[at(1941)]))).toBe('0.41');
    expect(Math.max(...gap)).toBe(gap[at(1999)]);
    expect(Math.min(...gap)).toBe(gap[at(1941)]);
  });
});

describe('chapter 63 prose numbers: the model, seed 63', () => {
  test('defaults: 200 years, 50 in view on Paths, φ_d = 0.9, φ_ε = 0.7, θ_DE = 0.9, ρ = 0.9774', () => {
    expect(PATHS_WINDOW).toBe(50);
    expect([DEFAULT_OVERREACTION_SEED, DEFAULT_OVERREACTION_YEARS, P.phiD, P.phiEpsilon, P.theta]).toEqual([63, 200, 0.9, 0.7, 0.9]);
    expect(f(path.rho, 4)).toBe('0.9774');
  });

  test('year 12: LTG 12.86% against 10.66%, log ratios 4.44 and 4.22, error −1.30 points a year', () => {
    const t = 12;
    expect([f(path.ltg[t] * 100), f(path.ltgRational[t] * 100)]).toEqual(['12.86', '10.66']);
    expect([f(path.logPrice[t] - path.logDividend[t]), f(path.logPriceRational[t] - path.logDividend[t])]).toEqual(['4.44', '4.22']);
    expect(f(forecastErrorAt(path, t)! * 100)).toBe('-1.30');
  });

  test('price volatility: 1.84 times the rational price; exactly 1 at θ_DE = 0; 0.59 at −0.5; 2.42 at 1.5', () => {
    expect(f(view.volatility.ratio)).toBe('1.84');
    expect(overreactionView(63, 0, P.phiEpsilon).volatility.ratio).toBeCloseTo(1, 12);
    expect(f(overreactionView(63, -0.5, P.phiEpsilon).volatility.ratio)).toBe('0.59');
    expect(f(overreactionView(63, 1.5, P.phiEpsilon).volatility.ratio)).toBe('2.42');
  });

  test('a distortion of 0.01 raises the log price by 0.0831, about 8.3%', () => {
    const growth = (shift: number) => Array.from({ length: P.horizon }, (_, s) => path.meanGrowth + shift * P.phiD ** s);
    const effect = campbellShillerPrice({ growth: growth(0.01), terminalGrowth: path.meanGrowth }, P)
      - campbellShillerPrice({ growth: growth(0), terminalGrowth: path.meanGrowth }, P);
    expect(f(effect, 4)).toBe('0.0831');
    expect(f(effect * 100, 1)).toBe('8.3');
  });

  test('population slopes: error −0.4645 and −0.3186, return −4.0065 and −2.7475; the loading 2.624', () => {
    const implied = impliedCoefficients(P);
    expect(implied.errorSlopes.map((v) => f(v, 4))).toEqual(['-0.4645', '-0.3186']);
    expect(implied.returnSlopes.map((v) => f(v, 4))).toEqual(['-4.0065', '-2.7475']);
    expect(f(-implied.distortionLoading, 3)).toBe('2.624');
    expect(Math.round(-implied.returnSlopes[0])).toBe(4);
  });

  test('error regression: −0.786 (t −9.06) and −0.526 (t −4.92); adj. R² 34.7%', () => {
    const e = view.errors;
    expect([e.nobs, e.lags]).toEqual([194, 5]);
    expect(e.standardized.map((v) => f(v, 3))).toEqual(['-0.786', '-0.526']);
    expect(e.tStats.map((v) => f(v))).toEqual(['-9.06', '-4.92']);
    expect(f(e.adjR2 * 100, 1)).toBe('34.7');
  });

  test('return regression: −0.400 (t −3.52) and −0.265 (t −2.12); adj. R² 8.1%', () => {
    const r = view.returns;
    expect(r.nobs).toBe(194);
    expect(r.standardized.map((v) => f(v, 3))).toEqual(['-0.400', '-0.265']);
    expect(r.tStats.map((v) => f(v))).toEqual(['-3.52', '-2.12']);
    expect(f(r.adjR2 * 100, 1)).toBe('8.1');
  });

  test('seeds 64, 65 and 66: return slopes −4.389, −6.000 and −4.760', () => {
    expect([64, 65, 66].map((seed) => f(overreactionView(seed, P.theta, P.phiEpsilon).returns.slopes[0], 3))).toEqual(['-4.389', '-6.000', '-4.760']);
  });
});

describe('chapter 63 prose numbers: playground', () => {
  test('defaults: slope −4.18, t −3.52', () => {
    expect([f(view.returns.slopes[0]), f(view.returns.tStats[0])]).toEqual(['-4.18', '-3.52']);
  });

  test('θ_DE = 0: −0.13 (t −0.08); −0.5: 9.78 (t 3.54); 1.5: −5.25; φ_ε = 0: −4.51', () => {
    const rational = overreactionView(63, 0, P.phiEpsilon).returns;
    expect([f(rational.slopes[0]), f(rational.tStats[0])]).toEqual(['-0.13', '-0.08']);
    const under = overreactionView(63, -0.5, P.phiEpsilon).returns;
    expect([f(under.slopes[0]), f(under.tStats[0])]).toEqual(['9.78', '3.54']);
    expect(f(overreactionView(63, 1.5, P.phiEpsilon).returns.slopes[0])).toBe('-5.25');
    expect(f(overreactionView(63, P.theta, 0).returns.slopes[0])).toBe('-4.51');
  });
});

describe('overreactionSample helpers match the library', () => {
  test('OLS on revisionPoints gives returnRegression exactly', () => {
    const points = revisionPoints(path);
    const fit = ols(points.map((p) => p.fiveYearReturn), [points.map((p) => p.revision), points.map((p) => p.lagged)]);
    expect(fit.coefficients[1]).toBeCloseTo(view.returns.slopes[0], 10);
    expect(fit.coefficients[2]).toBeCloseTo(view.returns.slopes[1], 10);
    expect(points.length).toBe(view.returns.nobs);
  });

  test('OLS of forecastErrorAt on the same regressors gives errorRegression exactly', () => {
    const points = revisionPoints(path);
    const fit = ols(points.map((p) => forecastErrorAt(path, p.t)!), [points.map((p) => p.revision), points.map((p) => p.lagged)]);
    expect(fit.coefficients[1]).toBeCloseTo(view.errors.slopes[0], 10);
    expect(fit.coefficients[2]).toBeCloseTo(view.errors.slopes[1], 10);
    expect(forecastErrorAt(path, DEFAULT_OVERREACTION_YEARS - 5)).toBeNull();
  });
});
