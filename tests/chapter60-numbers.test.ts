/**
 * Every number in the prose of chapter 60 that comes from our library, recomputed through cip.ts, directly or through
 * the widget's helper cipArbitrageSample.ts. Inputs: the library's DEFAULT_QUOTES (the worked example), the widget's
 * CIP_DEFAULTS and the playground's inputs, Table 5's VaR inputs (pdf p. 67), and the seeded quarter-end panel
 * (DEFAULT_PANEL_SEED = 60, DEFAULT_PANEL_PARAMS). Numbers the chapter quotes as Du, Tepper & Verdelhan's (Table 1's
 * means, Tables 6 and 7, the 11 to 19 basis points of repo profits, 4.88%) are citations, as are page and equation
 * numbers, and are not recomputed here.
 */
import { describe, expect, test } from 'vitest';
import {
  balanceSheetCost, basis, contractDates, crossesQuarterEnd, DEFAULT_PANEL_PARAMS, DEFAULT_PANEL_SEED, DEFAULT_QUOTES,
  forwardPremium, quarterEndRegression, roundTrip, simulateBasisPanel, syntheticDollarRate, TENOR_YEARS, termSpreadRegression,
} from '../src/lib/finance/cip';
import { CIP_DEFAULTS, cipView } from '../src/components/plots/cipArbitrageSample';

const f = (v: number, digits = 2) => v.toFixed(digits);
const bp = (v: number, digits = 1) => f(v * 1e4, digits);
const q = DEFAULT_QUOTES as { spot: number; forward: number; yUsd: number; yFx: number };
const n = TENOR_YEARS['3m'];

describe('chapter 60 prose numbers: the worked example', () => {
  test('quotes: S = 100, a three-month forward of 99.65, y^USD = 1%, y = −0.1%, n = 1/4', () => {
    expect([q.spot, q.forward, q.yUsd, q.yFx, n]).toEqual([100, 99.65, 0.01, -0.001, 0.25]);
    expect(TENOR_YEARS).toEqual({ '1w': 1 / 52, '1m': 1 / 12, '3m': 1 / 4 });
  });

  test('forward premium −140.2 bp in logs, −140.0 from forward points; parity needs −109.5', () => {
    const rho = forwardPremium(q.spot, q.forward, n);
    expect([bp(rho.log), bp(rho.points)]).toEqual(['-140.2', '-140.0']);
    expect(bp(Math.log(1 + q.yFx) - Math.log(1 + q.yUsd))).toBe('-109.5');
  });

  test('basis −30.7 bp exact and in logs; synthetic dollar rate 1.311%', () => {
    const x = basis(q.spot, q.forward, q.yUsd, q.yFx, n);
    expect([bp(x.exact), bp(x.log)]).toEqual(['-30.7', '-30.7']);
    expect(f(syntheticDollarRate(q.spot, q.forward, q.yFx, n) * 100, 3)).toBe('1.311');
  });

  test('round trip: owe 1.00249, receive 1.00326, profit 0.00077 per dollar, 31.1 bp a year', () => {
    const trip = roundTrip(1, q, n);
    expect(trip.side).toBe('negative');
    expect(f(-trip.legs[0].dateN.usd, 5)).toBe('1.00249');
    expect(f(trip.legs[3].dateN.usd, 5)).toBe('1.00326');
    expect(f(trip.profitUsd, 5)).toBe('0.00077');
    expect(bp(trip.annualProfit)).toBe('31.1');
  });
});

describe('chapter 60 prose numbers: balance-sheet costs', () => {
  test('leverage ratio: 3% × 10% = 30 bp; quiz: 5% × 12% = 60 bp', () => {
    expect(bp(balanceSheetCost({ leverageRatio: 0.03, roe: 0.1 }).requiredBasis, 0)).toBe('30');
    expect(bp(balanceSheetCost({ leverageRatio: 0.05, roe: 0.12 }).requiredBasis, 0)).toBe('60');
  });

  test('risk-weighted charge of the five-year trade: 0.22% with 2006 inputs, 4.89% with 2015 inputs, 48.9 bp at 10%', () => {
    const y2006 = balanceSheetCost({ leverageRatio: 0, roe: 0.1, valueAtRisk: 0.0192, capitalRatio: 0.08 });
    const y2015 = balanceSheetCost({ leverageRatio: 0.03, roe: 0.1, valueAtRisk: 0.092, stressedValueAtRisk: 0.2028, capitalRatio: 0.115 });
    expect(f(y2006.riskWeightedCapital * 100)).toBe('0.22');
    expect(f(y2015.riskWeightedCapital * 100)).toBe('4.89');
    expect(bp(y2015.requiredBasis)).toBe('48.9');
  });
});

describe('chapter 60 prose numbers: quarter-end dates', () => {
  test('one week traded 21 June 2016 settles 23 June, matures 30 June and does not cross; a day later it crosses', () => {
    expect(contractDates('2016-06-21', '1w')).toEqual({ settlement: '2016-06-23', maturity: '2016-06-30' });
    expect(crossesQuarterEnd('2016-06-21', '1w')).toBe(false);
    expect(contractDates('2016-06-22', '1w')).toEqual({ settlement: '2016-06-24', maturity: '2016-07-01' });
    expect(crossesQuarterEnd('2016-06-22', '1w')).toBe(true);
  });
});

describe('chapter 60 prose numbers: the widget', () => {
  test('defaults: three months, 1%, −0.10%, basis −31 bp; owe 1.00249, get 1.00327, profit 0.00078, 31.4 bp, net 1.4', () => {
    expect(CIP_DEFAULTS).toMatchObject({ tenor: '3m', yUsd: 0.01, yFx: -0.001, basisBp: -31, leverageRatio: 0.03, roe: 0.1 });
    const view = cipView(CIP_DEFAULTS);
    expect(f(-view.trip.legs[0].dateN.usd, 5)).toBe('1.00249');
    expect(f(view.trip.legs[3].dateN.usd, 5)).toBe('1.00327');
    expect(f(view.trip.profitUsd, 5)).toBe('0.00078');
    expect([bp(view.trip.annualProfit), bp(view.charged), bp(view.net)]).toEqual(['31.4', '30.0', '1.4']);
    expect(view.trades).toBe(true);
  });

  test('playground: −20 bp nets 20.3 on 21 June; −9.7 on 22 June; −30 bp nets +0.4 there', () => {
    const playground = { ...CIP_DEFAULTS, tenor: '1w' as const, tradeDate: '2016-06-21', basisBp: -20 };
    const before = cipView(playground);
    expect([before.crosses, bp(before.charged), bp(before.net), before.trades]).toEqual([false, '0.0', '20.3', true]);
    const crossing = cipView({ ...playground, tradeDate: '2016-06-22' });
    expect([crossing.crosses, bp(crossing.charged), bp(crossing.net), crossing.trades]).toEqual([true, '30.0', '-9.7', false]);
    const wider = cipView({ ...playground, tradeDate: '2016-06-22', basisBp: -30 });
    expect([bp(wider.net), wider.trades]).toEqual(['0.4', true]);
  });

  test('every trade date crosses at three months', () => {
    for (const tradeDate of ['2016-05-27', '2016-05-31', '2016-06-21', '2016-06-22', '2016-06-28', '2016-06-29']) {
      expect(cipView({ ...CIP_DEFAULTS, tradeDate }).crosses).toBe(true);
    }
  });
});

describe('chapter 60 prose numbers: the seeded quarter-end panel', () => {
  const panel = simulateBasisPanel(DEFAULT_PANEL_SEED);
  const est = (e: { estimate: number; standardError: number }) => `${f(e.estimate)} (${f(e.standardError)})`;

  test('seed 60, seven currencies, 3 January 2000 to 15 September 2016: 4,359 days, 30,513 observations', () => {
    expect(DEFAULT_PANEL_SEED).toBe(60);
    expect(panel.currencies).toEqual(['CHF', 'DKK', 'EUR', 'GBP', 'JPY', 'NOK', 'SEK']);
    expect([panel.dates[0], panel.dates.at(-1), panel.dates.length]).toEqual(['2000-01-03', '2016-09-15', 4359]);
    expect(quarterEndRegression(panel, '1w').nobs).toBe(30513);
  });

  test('planted jumps: 15 and 35 bp at one week, 4.5 and 8 at one month', () => {
    expect([DEFAULT_PANEL_PARAMS.week, DEFAULT_PANEL_PARAMS.month]).toEqual([{ post07: 15, post15: 35 }, { post07: 4.5, post15: 8 }]);
  });

  test('eq. (16), one week: −0.09 (0.17), 15.37 (0.36), 34.85 (0.83)', () => {
    const { terms } = quarterEndRegression(panel, '1w');
    expect([est(terms.qend), est(terms.qendPost07), est(terms.qendPost15)]).toEqual(['-0.09 (0.17)', '15.37 (0.36)', '34.85 (0.83)']);
  });

  test('eq. (17), one month: −0.09 (0.10), 4.62 (0.20), 8.45 (0.44)', () => {
    const { terms } = quarterEndRegression(panel, '1m');
    expect([est(terms.qend), est(terms.qendPost07), est(terms.qendPost15)]).toEqual(['-0.09 (0.10)', '4.62 (0.20)', '8.45 (0.44)']);
  });

  test('eq. (18), term spread: falls by 4.36 (0.28) from 2007 and 8.12 (0.61) from 2015', () => {
    const { terms } = termSpreadRegression(panel);
    expect([est(terms.qendPost07), est(terms.qendPost15)]).toEqual(['-4.36 (0.28)', '-8.12 (0.61)']);
  });
});
