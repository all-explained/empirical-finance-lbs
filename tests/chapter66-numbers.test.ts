/**
 * Every number in the prose of chapter 66, recomputed through zeroBeta.ts, directly or through the widget's helper in
 * zeroBetaSample.ts. Data: the committed series, on the paper's return months 1973-03 to 2020-12 (DI_TELLA_SAMPLE)
 * unless a test names another sample. Page, table and equation numbers, the paper's counts (130 portfolios) and the
 * paper's own estimates, named as theirs in the prose, are citations and are not recomputed, except the arithmetic
 * the prose does on Table 1 (how many standard errors 2.747 lies above one).
 */
import { describe, expect, test } from 'vitest';
import ebpJson from '../src/data/series/fed-ebp-monthly.json';
import sizeBmJson from '../src/data/series/ff25-size-bm-monthly.json';
import sizeBetaJson from '../src/data/series/ff25-size-beta-monthly.json';
import industryJson from '../src/data/series/ff30-industry-monthly.json';
import ff5Json from '../src/data/series/ff5-monthly.json';
import unrateJson from '../src/data/series/fred-unrate-monthly.json';
import goyalWelchJson from '../src/data/series/goyal-welch-monthly.json';
import { asZeroBetaData, zeroBetaView, type ZeroBetaSeries } from '../src/components/plots/zeroBetaSample';
import { conditionalZeroBeta, DI_TELLA_TABLE_1, smlWithIntercept, zeroBetaPanel } from '../src/lib/finance/zeroBeta';

const SERIES = {
  'ff5-monthly': ff5Json, 'ff25-size-beta-monthly': sizeBetaJson, 'ff25-size-bm-monthly': sizeBmJson,
  'ff30-industry-monthly': industryJson, 'goyal-welch-monthly': goyalWelchJson, 'fed-ebp-monthly': ebpJson,
  'fred-unrate-monthly': unrateJson,
} as unknown as ZeroBetaSeries;
const DATA = asZeroBetaData(SERIES);

/** Percent with `digits` decimals, as the chapter prints it. */
const pct = (v: number, digits = 1) => (v * 100).toFixed(digits);
const fixed = (v: number, digits: number) => v.toFixed(digits);

const sizeBeta = zeroBetaView(SERIES, 'size-beta', 'paper');
const betaRange = (view: { beta: number[] }) => [fixed(Math.min(...view.beta), 2), fixed(Math.max(...view.beta), 2)];

describe('chapter 66 prose numbers: the free intercept', () => {
  test('hook: 574 months, the bill, the market and the lowest- and highest-beta size–beta portfolios', () => {
    expect([sizeBeta.months, sizeBeta.first, sizeBeta.last]).toEqual([574, '1973-03', '2020-12']);
    expect([pct(sizeBeta.riskFree), pct(sizeBeta.market)]).toEqual(['4.4', '11.8']);
    const lo = sizeBeta.beta.indexOf(Math.min(...sizeBeta.beta));
    const hi = sizeBeta.beta.indexOf(Math.max(...sizeBeta.beta));
    expect([sizeBeta.names[lo], fixed(sizeBeta.beta[lo], 2), pct(sizeBeta.meanReturn[lo])]).toEqual(['BIG-LoBETA', '0.65', '11.5']);
    expect([sizeBeta.names[hi], fixed(sizeBeta.beta[hi], 2), pct(sizeBeta.meanReturn[hi])]).toEqual(['ME2-BETA5', '1.52', '13.6']);
  });

  test('the intercept 13.1% a year (1.09% a month), s.e. 2.2 by Fama–MacBeth and Shanken, spread 8.7, 3.9 s.e.', () => {
    expect([pct(sizeBeta.zeroBeta), pct(sizeBeta.zeroBeta / 12, 2)]).toEqual(['13.1', '1.09']);
    expect([pct(sizeBeta.fmbSE), pct(sizeBeta.shankenSE), fixed(sizeBeta.shankenSE * 100, 2)]).toEqual(['2.2', '2.2', '2.21']);
    expect([pct(sizeBeta.spread), fixed(sizeBeta.spread / sizeBeta.shankenSE, 1)]).toEqual(['8.7', '3.9']);
    expect(pct(sizeBeta.slope)).toBe('0.8');
    // "three times the bill rate", "about three times".
    expect(Math.round(sizeBeta.zeroBeta / sizeBeta.riskFree)).toBe(3);
  });

  test('the widget line is smlWithIntercept\'s: the same intercept and slope', () => {
    const panel = zeroBetaPanel(DATA, { assets: ['size-beta'] });
    const sml = smlWithIntercept(panel.returns, panel.market, panel.riskFree);
    expect(12 * sml.intercept).toBeCloseTo(sizeBeta.zeroBeta, 12);
    expect(12 * sml.slope).toBeCloseTo(sizeBeta.slope, 12);
    expect(sml.beta).toEqual(sizeBeta.beta);
  });

  test('other test assets: size–value, industries and all 80', () => {
    const sizeBm = zeroBetaView(SERIES, 'size-bm', 'paper');
    expect(betaRange(sizeBm)).toEqual(['0.87', '1.40']);
    expect([pct(sizeBm.zeroBeta), pct(sizeBm.shankenSE)]).toEqual(['17.5', '5.2']);
    const industry = zeroBetaView(SERIES, 'industry', 'paper');
    expect([pct(industry.zeroBeta), pct(industry.shankenSE)]).toEqual(['12.0', '3.0']);
    const all = zeroBetaView(SERIES, 'all', 'paper');
    expect([all.names.length, pct(all.zeroBeta), pct(all.shankenSE)]).toEqual([80, '12.8', '2.5']);
    expect(betaRange(sizeBeta)).toEqual(['0.65', '1.52']);
  });

  test('playground: 2001–2025, size–beta and size–value', () => {
    const recent = zeroBetaView(SERIES, 'size-beta', 'recent');
    expect([recent.first, recent.last]).toEqual(['2001-01', '2025-10']);
    expect([pct(recent.riskFree), pct(recent.zeroBeta), pct(recent.shankenSE), pct(recent.spread)]).toEqual(['1.7', '7.3', '3.0', '5.6']);
    expect(fixed(recent.spread / recent.shankenSE, 2)).toBe('1.85');
    const recentBm = zeroBetaView(SERIES, 'size-bm', 'recent');
    expect([pct(recentBm.zeroBeta), pct(recentBm.shankenSE), ...betaRange(recentBm)]).toEqual(['12.1', '5.4', '0.87', '1.40']);
  });
});

describe('chapter 66 prose numbers: the conditional rate', () => {
  const panel = zeroBetaPanel(DATA);
  const fit = conditionalZeroBeta(panel);
  const [constant, bill, unemployment, ebp, term, inflation] = fit.coefficients;
  const N = panel.names.length;
  const K = panel.factorNames.length + 1;
  const L = panel.instrumentNames.length;

  test('80 portfolios, K = 7, 646 moments, δ_LW = 0.011, 24 iterations', () => {
    expect([panel.dates.length, N, K, L]).toEqual([574, 80, 7, 5]);
    expect(N * (K + 1) + L + 1).toBe(646);
    expect(fit.moments.length).toBe(646);
    expect(fixed(fit.shrinkage, 3)).toBe('0.011');
    expect([fit.converged, fit.iterations]).toEqual([true, 24]);
  });

  test('Table 1 beside ours: ϑ, standard errors and the Wald test', () => {
    expect([bill, unemployment, ebp, term, inflation].map((v) => fixed(v, 2))).toEqual(['2.45', '0.05', '-0.51', '0.08', '-2.28']);
    expect(fit.se.slice(1).map((v) => fixed(v, 2))).toEqual(['0.80', '0.13', '0.32', '0.14', '1.04']);
    expect([fixed(constant * 100, 2), fixed(fit.se[0] * 100, 2)]).toEqual(['1.07', '0.13']);
    expect([fixed(fit.wald.statistic, 1), fixed(fit.wald.pValue, 3)]).toEqual(['13.1', '0.022']);
    // "about half of theirs or less" for the EBP and term-spread slopes.
    expect(ebp / DI_TELLA_TABLE_1.ebp).toBeLessThanOrEqual(0.52);
    expect(term / DI_TELLA_TABLE_1.term).toBeLessThanOrEqual(0.5);
    expect(fit.wald.statistic).toBeLessThan(DI_TELLA_TABLE_1.wald);
  });

  test('the summary rows, % a year', () => {
    const a = fit.annualised;
    expect([pct(a.nominal.mean), pct(a.inflation), pct(a.real.mean), pct(a.real.sd), pct(a.spread.mean)])
      .toEqual(['12.9', '3.8', '9.1', '6.8', '8.4']);
    expect(fixed(a.sharpe, 2)).toBe('0.87');
    expect(pct(a.spread.sd)).toBe('5.8');
  });

  test('more than one for one: 1.45 a point, 1.8 s.e. above one; theirs 2.5', () => {
    expect(fixed(bill - 1, 2)).toBe('1.45');
    expect(fixed((bill - 1) / fit.se[1], 1)).toBe('1.8');
    expect(fixed((DI_TELLA_TABLE_1.bill - 1) / DI_TELLA_TABLE_1.se.bill, 1)).toBe('2.5');
  });
});
