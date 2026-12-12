/**
 * Every number in the prose of chapter 58, recomputed through intermediaryModel.ts and intermediaryFactors.ts,
 * directly or through the widgets' helpers in intermediarySample.ts. The model numbers use Table 2's parameters
 * and seed 1; the data numbers use the committed series. Page, table and equation numbers are citations, and the
 * papers' own estimates are named as theirs in the prose; neither is recomputed here.
 */
import { describe, expect, test } from 'vitest';
import brokerDealerJson from '../src/data/series/fred-broker-dealer-quarterly.json';
import ff25Json from '../src/data/series/ff25-size-bm-monthly.json';
import ff3Json from '../src/data/series/ff3-monthly.json';
import svenssonJson from '../src/data/series/gsw-svensson-parameters.json';
import hkmMonthlyJson from '../src/data/series/hkm-capital-monthly.json';
import hkmJson from '../src/data/series/hkm-capital-quarterly.json';
import { getColumn, type Series } from '../src/lib/data/series';
import {
  brokerDealerLeverage, capitalRatioFactor, factorMimicking, hkmQuarterly, intermediaryTest, leverageFactor, quarterlyPanel,
  sdfFromPriceOfRisk, type QuarterlySeries,
} from '../src/lib/finance/intermediaryFactors';
import { hkParams, riskPremiumApprox, solveHk, stationaryDistribution } from '../src/lib/finance/intermediaryModel';
import { sampleCovariance } from '../src/lib/finance/portfolio';
import {
  capitalBetaView, DEFAULT_LOSS, DEFAULT_SEED, HKM_SAMPLE, modelParams, shockPath, START_SHARE, type IntermediaryData,
} from '../src/components/plots/intermediarySample';

const FF3 = ff3Json as unknown as Series<'ff3-monthly'>;
const FF25 = ff25Json as unknown as Series<'ff25-size-bm-monthly'>;
const HKM = hkmJson as unknown as Series<'hkm-capital-quarterly'>;
const HKM_MONTHLY = hkmMonthlyJson as unknown as Series<'hkm-capital-monthly'>;
const DATA = { ff3: FF3, ff25: FF25, gsw: svenssonJson as unknown as Series<'gsw-svensson-parameters'> };
const WIDGET_DATA: IntermediaryData = { 'ff3-monthly': FF3, 'ff25-size-bm-monthly': FF25, 'hkm-capital-quarterly': HKM };

/** Percent with `digits` decimals, as the chapter prints it. */
const pct = (v: number, digits = 1) => (v * 100).toFixed(digits);
const fixed = (v: number, digits: number) => v.toFixed(digits);
const at = (series: QuarterlySeries, date: string) => series.values[series.dates.indexOf(date)];
function correlation(x: readonly number[], y: readonly number[]): number {
  const [[vx, cxy], [, vy]] = sampleCovariance(x.map((value, t) => [value, y[t]]));
  return cxy / Math.sqrt(vx * vy);
}

const ratio = hkmQuarterly(HKM, 'intermediary_capital_ratio');
const capital = hkmQuarterly(HKM, 'intermediary_capital_risk_factor');
const aem = hkmQuarterly(HKM, 'aem_leverage_factor');
const SPEC = { market: true, intercept: true };
const TREASURY_SAMPLE = { start: '1986-01-01', end: '2012-10-01' };
const ff25Panel = (factor: QuarterlySeries) => quarterlyPanel(DATA, factor, { assets: ['equity'], ...HKM_SAMPLE });
const treasuryPanel = (factor: QuarterlySeries) => quarterlyPanel(DATA, factor, { assets: ['treasury'], ...TREASURY_SAMPLE });

describe('chapter 58 prose numbers', () => {
  test('hook: the capital ratio and the two leverage measures in the crisis', () => {
    const months = HKM_MONTHLY.rows.map(([date]) => date);
    const monthly = getColumn(HKM_MONTHLY, 'intermediary_capital_ratio') as number[];
    const value = (date: string) => monthly[months.indexOf(date)];
    expect([pct(value('2007-06-01')), pct(value('2009-02-01'))]).toEqual(['7.0', '2.2']);
    const lowest = monthly.indexOf(Math.min(...monthly));
    expect([months[lowest], months[0].slice(0, 4), months.at(-1)!.slice(0, 4)]).toEqual(['2009-02-01', '1970', '2018']);
    expect([fixed(1 / at(ratio, '2007-04-01'), 1), fixed(1 / at(ratio, '2009-01-01'), 1)]).toEqual(['14.2', '37.7']);
    const book = brokerDealerLeverage(brokerDealerJson as unknown as Series<'fred-broker-dealer-quarterly'>);
    expect([fixed(at(book, '2007-04-01'), 1), fixed(at(book, '2009-01-01'), 1)]).toEqual(['45.0', '28.1']);
  });

  test('intuition: the Premium and Shock views at their defaults and at χ = 8', () => {
    expect([START_SHARE, DEFAULT_LOSS, DEFAULT_SEED]).toEqual([0.15, 0.1, 1]);
    const path = shockPath(4, DEFAULT_LOSS, DEFAULT_SEED);
    expect([pct(solveHk(modelParams(4)).cutoffShare), pct(path.before.capitalShare, 0), pct(path.before.riskPremium, 2)]).toEqual(['9.1', '15', '3.20']);
    expect([pct(path.capitalShare[0], 0), pct(path.riskPremium[0], 2), fixed(path.before.sharpe, 2), fixed(path.sharpe[0], 2)]).toEqual(['5', '4.76', '0.35', '0.51']);
    expect(path.constrained.indexOf(false)).toBe(64);
    const eight = shockPath(8, DEFAULT_LOSS, DEFAULT_SEED);
    expect([pct(solveHk(modelParams(8)).cutoffShare), eight.constrained[0], pct(eight.riskPremium[0], 2)]).toEqual(['4.8', false, '3.24']);
  });

  test('formalisation: Table 2, the cut-off and the intermediary weight', () => {
    expect(hkParams).toEqual({ m: 4, lambda: 0.6, g: 0.0184, sigma: 0.09, rho: 0.05, gamma: 2, l: 1.3 });
    const solution = solveHk();
    expect(fixed((1 - hkParams.lambda) / (1 + hkParams.m - hkParams.lambda), 3)).toBe('0.091');
    expect(solution.cutoffShare).toBeCloseTo(0.4 / 4.4, 6);
    const weight = (share: number) => solution.state(solution.yAtShare(share)).alphaI;
    expect([fixed(weight(solution.cutoffShare), 1), fixed(weight(0.15), 2), fixed(weight(0.05), 1)]).toEqual(['2.2', '2.04', '4.0']);
  });

  test('formalisation: the premium, its approximation and the return volatility', () => {
    const solution = solveHk();
    const state = (share: number) => solution.state(solution.yAtShare(share));
    const vols = Array.from({ length: 57 }, (_, i) => state(0.04 + i * 0.01).volatility);
    expect([pct(Math.min(...vols)), pct(Math.max(...vols))]).toEqual(['9.2', '9.6']);
    expect([0.6, 0.15, 0.02].map((s) => pct(state(s).riskPremium, 2))).toEqual(['2.34', '3.20', '9.11']);
    expect(pct(riskPremiumApprox(solution.yAtShare(0.15), solution).approximate, 2)).toBe('3.51');
  });

  test('formalisation: region averages from one seeded path (Table 3)', () => {
    const s = stationaryDistribution(hkParams, { seed: 1, years: 100_000, burnIn: 1000 });
    expect([pct(s.unconstrainedShare), pct(1 - s.unconstrainedShare)]).toEqual(['66.1', '33.9']);
    const row = (field: 'riskPremium' | 'sharpe' | 'interestRate', f: (v: number) => string) =>
      [s.all, s.unconstrained, s.constrained].map((a) => f(a[field]));
    expect(row('riskPremium', (v) => pct(v, 2))).toEqual(['3.43', '3.14', '3.98']);
    expect(row('sharpe', (v) => fixed(v, 2))).toEqual(['0.37', '0.34', '0.43']);
    expect(row('interestRate', (v) => pct(v, 2))).toEqual(['0.62', '0.87', '0.13']);
    expect(pct(s.premiumAbove.find((p) => p.threshold === 0.06)!.share, 2)).toBe('1.47');
  });

  test('formalisation: the two factors, the vintage and their correlation', () => {
    const early = { dates: ratio.dates.filter((d) => d <= HKM_SAMPLE.end), values: ratio.values.filter((_, t) => ratio.dates[t] <= HKM_SAMPLE.end) };
    expect(fixed(capitalRatioFactor(early).persistence, 3)).toBe('0.945');
    const book = brokerDealerLeverage(brokerDealerJson as unknown as Series<'fred-broker-dealer-quarterly'>);
    const rebuilt = leverageFactor(book.values, book.dates);
    expect([aem.dates[0], aem.dates.at(-1)]).toEqual(['1970-01-01', '2012-10-01']);
    expect(fixed(correlation(aem.dates.map((d) => at(rebuilt, d)), aem.values), 3)).toBe('0.668');
    expect(fixed(correlation(aem.dates.map((d) => at(capital, d)), aem.values), 2)).toBe('0.14');
  });

  test('formalisation: the two-pass tests on the 25 portfolios and the Treasury zeros', () => {
    const row = (factor: QuarterlySeries, panel: typeof ff25Panel) => {
      const r = intermediaryTest(panel(factor), SPEC);
      return [fixed(r.factor.lambda, 3), fixed(r.factor.tFM, 2), fixed(r.factor.tShanken, 2), fixed(r.r2, 3), r.T];
    };
    expect(row(capital, ff25Panel)).toEqual(['0.050', '1.80', '1.61', '0.445', 172]);
    expect(row(aem, ff25Panel)).toEqual(['0.127', '2.90', '2.25', '0.625', 172]);
    expect(row(capital, treasuryPanel)).toEqual(['-0.122', '-2.13', '-1.56', '0.999', 102]);
    expect(row(aem, treasuryPanel)).toEqual(['-0.116', '-0.91', '-0.58', '1.000', 102]);
    const interval = (factor: QuarterlySeries) => {
      const { lower, upper } = intermediaryTest(ff25Panel(factor), SPEC).r2Interval!;
      return [fixed(lower, 2), fixed(upper, 2)];
    };
    expect([interval(capital), interval(aem)]).toEqual([['0.04', '0.79'], ['0.13', '0.83']]);
    const panel = ff25Panel(capital);
    expect([panel.dates[0], panel.dates.at(-1), treasuryPanel(capital).dates[0]]).toEqual(['1970-01-01', '2012-10-01', '1986-01-01']);
  });

  test('formalisation: the SDF loading and the non-traded factor', () => {
    const cap = intermediaryTest(ff25Panel(capital), SPEC);
    const [b] = sdfFromPriceOfRisk([cap.factor.lambda], [[cap.factorCovariance[0][0]]]);
    expect(fixed(b, 2)).toBe('3.07');
    const panel = ff25Panel(aem);
    const lev = intermediaryTest(panel, SPEC);
    expect(pct(4 * lev.factor.lambda)).toBe('51.0');
    const mim = factorMimicking(panel.factor, panel.excess, lev.factor.lambda);
    expect([fixed(mim.varianceRatio, 2), pct(mim.tradedPrice, 2), pct(4 * mim.tradedPrice)]).toEqual(['4.39', '2.91', '11.6']);
    const capPanel = ff25Panel(capital);
    expect(fixed(factorMimicking(capPanel.factor, capPanel.excess, cap.factor.lambda).varianceRatio, 2)).toBe('1.37');
  });

  test('playground: the SMLPlot capital-beta preset', () => {
    const view = (factor: 'capital' | 'aem', market: boolean) => capitalBetaView(WIDGET_DATA, factor, market);
    const pick = (v: ReturnType<typeof view>, name: string) => v.names.indexOf(name);
    const withMarket = view('capital', true);
    expect([pct(withMarket.slope), fixed(withMarket.test.r2, 2)]).toEqual(['19.9', '0.44']);
    const [sg, sv] = [pick(withMarket, 'ME1-BM1'), pick(withMarket, 'ME1-BM5')];
    expect([fixed(withMarket.beta[sg], 2), pct(withMarket.alpha[sg]), fixed(withMarket.beta[sv], 2), pct(withMarket.alpha[sv])]).toEqual(['-0.08', '-5.4', '0.23', '2.0']);
    const alone = view('capital', false);
    expect([pct(alone.slope), fixed(alone.test.r2, 2), fixed(Math.min(...alone.beta), 2), fixed(Math.max(...alone.beta), 2)]).toEqual(['0.2', '0.00', '0.49', '0.84']);
    const lev = view('aem', true);
    const levAlone = view('aem', false);
    expect([pct(lev.slope), pct(levAlone.slope), fixed(lev.test.r2, 2), fixed(levAlone.test.r2, 2)]).toEqual(['51.0', '52.6', '0.62', '0.62']);
    expect([fixed(Math.min(...lev.beta), 2), fixed(Math.max(...lev.beta), 2)]).toEqual(['-0.05', '0.11']);
  });
});
