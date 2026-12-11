import { describe, expect, it } from 'vitest';
import { mulberry32 } from '../math/rng';
import { ols } from '../stats/ols';
import {
  DEFAULT_PANEL_PARAMS, DEFAULT_PANEL_SEED, DEFAULT_QUOTES, TENOR_YEARS, balanceSheetCost, basis, cipForward,
  contractDates, crossesQuarterEnd, forwardPremium, netArbitrageProfit, quarterEndRegression, roundTrip,
  simulateBasisPanel, syntheticDollarRate, termSpreadRegression, type BasisPanel, type FxQuotes, type QuarterEndFit,
} from './cip';

// Du, Tepper & Verdelhan (2018), NBER working paper 23170; pages are pdf pages. Rates are annually compounded
// decimals a year, n is in years, spot and forward are in foreign currency per dollar; the panel is in basis points.
const { spot: S, forward: F, yUsd, yFx } = DEFAULT_QUOTES as { spot: number; forward: number; yUsd: number; yFx: number };
const n3m = TENOR_YEARS['3m'];

// The default quotes with bid–ask spreads: 1 pip on spot and forward, 2 basis points on each rate.
const spreadQuotes: FxQuotes = {
  spot: { bid: 99.99, ask: 100.01 },
  forward: { bid: 99.64, ask: 99.66 },
  yUsd: { bid: 0.0098, ask: 0.0102 },
  yFx: { bid: -0.0012, ask: -0.0008 },
};

describe('forward premium, CIP forward, synthetic rate and basis', () => {
  it('ρ = (1/n)(f − s) and (1/n)FP/S, eq. (2) and footnote 6 (pdf pp. 10, 12), on the default quotes', () => {
    // FP = 99.65 − 100 = −0.35, so (1/n)FP/S = 4 × (−0.0035) = −0.014; 4 log(0.9965) = −0.0140245573…
    const rho = forwardPremium(S, F, n3m);
    expect(rho.points).toBeCloseTo(-0.014, 14);
    expect(rho.log).toBeCloseTo(4 * Math.log(0.9965), 15);
    expect(rho.log).toBeCloseTo(-0.01402455731715036, 15);
    expect(() => forwardPremium(S, F, 0)).toThrow(RangeError);
  });

  it('cipForward solves eq. (1) (pdf p. 10) and makes the basis zero to 1e-14', () => {
    // F = 100 × (0.999/1.01)^0.25 = 99.7266036…
    expect(cipForward(S, yUsd, yFx, n3m)).toBeCloseTo(99.72660363077681, 11);
    for (const [yu, yf, n] of [[0.01, -0.001, 0.25], [0.05, 0.002, 1 / 52], [0.002, 0.045, 1 / 12], [0.03, 0.03, 5]]) {
      const forward = cipForward(110, yu, yf, n);
      const x = basis(110, forward, yu, yf, n);
      expect(Math.abs(x.exact)).toBeLessThan(1e-14);
      expect(Math.abs(x.log)).toBeLessThan(1e-14);
      expect(Math.abs(syntheticDollarRate(110, forward, yf, n) - yu)).toBeLessThan(1e-14);
    }
  });

  it('basis: eq. (3) exactly and eq. (4) in logs (pdf p. 11), on the default quotes', () => {
    // x = 1.01 × (0.9965)^4 − 1 + 0.001 = −0.00306594 (about −31 basis points).
    const x = basis(S, F, yUsd, yFx, n3m);
    expect(x.exact).toBeCloseTo(-0.0030659380634366915, 14);
    expect(x.log).toBeCloseTo(-0.003073726130398734, 14);
    // Eq. (3) holds with this x: (1 + y^$)^n = (1 + y + x)^n S/F.
    expect((1 + yFx + x.exact) ** n3m * (S / F)).toBeCloseTo((1 + yUsd) ** n3m, 14);
    // The curriculum's y^$ − (y − (1/n)(f − s)), with log rates, is eq. (4).
    expect(Math.log(1 + yUsd) - (Math.log(1 + yFx) - (Math.log(F) - Math.log(S)) / n3m)).toBeCloseTo(x.log, 14);
  });

  it('the log basis is log(1 + x/(1 + y)), within 5.3e-4 of the exact basis for rates up to 5% at three months', () => {
    // Gap x − log(1 + x/(1 + y)) ≈ x y/(1 + y) + x²/2: largest at x = ±100 bp and y = 5%. It is not below 1e-6:
    // that would need both |x| and the rates near zero.
    let largest = 0;
    for (const yu of [0, 0.01, 0.025, 0.05]) {
      for (const yf of [0, 0.01, 0.025, 0.05]) {
        for (const x of [-0.01, -0.003, 0, 0.003, 0.01]) {
          const forward = S * ((1 + yf + x) / (1 + yu)) ** n3m;
          const b = basis(S, forward, yu, yf, n3m);
          expect(b.exact).toBeCloseTo(x, 14);
          expect(b.log).toBeCloseTo(Math.log(1 + x / (1 + yf)), 14);
          largest = Math.max(largest, Math.abs(b.exact - b.log));
        }
      }
    }
    expect(largest).toBeCloseTo(0.01 * 0.05 / 1.05 + 0.01 ** 2 / 2, 5);
    expect(largest).toBeLessThan(5.3e-4);
  });

  it('syntheticDollarRate: (S/F)^(1/n)(1 + y) − 1 = 1.3109% on the default quotes, log version y − ρ', () => {
    const synthetic = syntheticDollarRate(S, F, yFx, n3m);
    expect(synthetic).toBeCloseTo(0.013109239418972907, 14);
    expect(Math.log(1 + synthetic)).toBeCloseTo(Math.log(1 + yFx) - forwardPremium(S, F, n3m).log, 14);
  });
});

describe('roundTrip', () => {
  it('pins the default round trip on $100 for three months (Figure 1, pdf p. 12)', () => {
    const trip = roundTrip(100, DEFAULT_QUOTES, n3m);
    expect(trip.side).toBe('negative');
    expect(trip.legs.map((leg) => leg.label)).toEqual([
      'Borrow dollars', 'Sell dollars spot', 'Invest the foreign currency', 'Buy dollars forward',
    ]);
    const [borrow, sell, invest, forward] = trip.legs;
    expect(borrow.date0).toEqual({ usd: 100, fx: 0 });
    expect(borrow.dateN.usd).toBeCloseTo(-100.24906793143211, 10); // −100 × 1.01^0.25
    expect(sell.date0).toEqual({ usd: -100, fx: 10000 });
    expect(invest.date0).toEqual({ usd: 0, fx: -10000 });
    expect(invest.dateN.fx).toBeCloseTo(9997.499061952749, 9); // 10,000 × 0.999^0.25
    expect(forward.dateN.fx).toBeCloseTo(-9997.499061952749, 9);
    expect(forward.dateN.usd).toBeCloseTo(100.32613208181384, 10); // 9997.499…/99.65
    expect(trip.netN.usd).toBeCloseTo(0.0770641503817302, 12);
    expect(trip.profitUsd).toBeCloseTo(0.0770641503817302, 12);
    // Annual profit: synthetic 1.3109% − direct 1% = 31.09 bp = −(1 + y^$)x/(1 + y + x).
    expect(trip.annualProfit).toBeCloseTo(0.0031092394189729065, 14);
    const x = basis(S, F, yUsd, yFx, n3m).exact;
    expect(trip.annualProfit).toBeCloseTo(-(1 + yUsd) * x / (1 + yFx + x), 14);
    expect(trip.noArbitrage).toBe(false);
  });

  it('zero net cash at date 0 and a date-n profit of notional·S·|(1 + y + x)^n − (1 + y)^n| in foreign currency', () => {
    const cases: [number, number, number, number][] = [[0.01, -0.001, -0.004, 0.25], [0.02, 0.04, 0.003, 1 / 12], [0.05, 0.01, -0.01, 1]];
    for (const [yu, yf, x, n] of cases) {
      const forward = S * ((1 + yf + x) / (1 + yu)) ** n;
      const trip = roundTrip(250, { spot: S, forward, yUsd: yu, yFx: yf }, n);
      expect(trip.net0.usd).toBe(0);
      expect(trip.net0.fx).toBe(0);
      const reference = 250 * S * ((1 + yf + x) ** n - (1 + yf) ** n);
      if (x < 0) {
        // Negative basis: the profit is in dollars; converted at the forward it is −reference.
        expect(trip.side).toBe('negative');
        expect(trip.netN.fx).toBeCloseTo(0, 9);
        expect(trip.netN.usd * forward).toBeCloseTo(-reference, 9);
      } else {
        // Positive basis: the mirror trade borrows the foreign currency and its profit is in foreign currency.
        expect(trip.side).toBe('positive');
        expect(trip.legs[0].label).toBe('Borrow the foreign currency');
        expect(trip.netN.usd).toBeCloseTo(0, 9);
        expect(trip.netN.fx).toBeCloseTo(reference, 9);
        expect(trip.profitUsd).toBeCloseTo(reference / forward, 9);
      }
      expect(trip.annualProfit).toBeGreaterThan(0);
    }
  });

  it('with bid and ask quotes the profit is never larger than at mid (seeded spreads, 500 draws)', () => {
    const u = mulberry32(207);
    for (let draw = 0; draw < 500; draw++) {
      const mid = { spot: 100, forward: 99 + 2 * u(), yUsd: 0.05 * u(), yFx: 0.05 * u() - 0.01 };
      const half = [0.05 * u(), 0.05 * u(), 0.001 * u(), 0.001 * u()];
      const quotes: FxQuotes = {
        spot: { bid: mid.spot - half[0], ask: mid.spot + half[0] },
        forward: { bid: mid.forward - half[1], ask: mid.forward + half[1] },
        yUsd: { bid: mid.yUsd - half[2], ask: mid.yUsd + half[2] },
        yFx: { bid: mid.yFx - half[3], ask: mid.yFx + half[3] },
      };
      const atMid = roundTrip(1, mid, n3m);
      const withSpreads = roundTrip(1, quotes, n3m);
      expect(withSpreads.side).toBe(atMid.side);
      expect(withSpreads.annualProfit).toBeLessThanOrEqual(atMid.annualProfit + 1e-15);
      expect(withSpreads.profitUsd).toBeLessThanOrEqual(atMid.profitUsd + 1e-15);
    }
  });

  it('bid–ask: eq. (11) (pdf p. 21) within 2e-4 of the exact profit, and the bounds of footnote 4 (pdf p. 11)', () => {
    const trip = roundTrip(1, spreadQuotes, n3m);
    // Eq. (11): π^− = [y^bid − (1/n)FP^ask/S^bid] − y^{$,ask}, with FP^ask = F^ask − S^bid.
    const eq11 = -0.0012 - (1 / n3m) * (99.66 - 99.99) / 99.99 - 0.0102;
    expect(eq11).toBeCloseTo(0.0018013201320132, 12);
    expect(trip.annualProfit).toBeCloseTo(syntheticDollarRate(99.99, 99.66, -0.0012, n3m) - 0.0102, 15);
    expect(Math.abs(trip.annualProfit - eq11)).toBeLessThan(2e-4);
    expect(trip.annualProfit).toBeGreaterThan(0);
    expect(trip.noArbitrage).toBe(false);
    // Eq. (12) for the mirror trade on a positive basis: π^+ = y^{$,bid} − [y^ask − (1/n)FP^bid/S^ask].
    const positive: FxQuotes = { ...spreadQuotes, forward: { bid: 99.79, ask: 99.81 } };
    const mirror = roundTrip(1, positive, n3m);
    const eq12 = 0.0098 - (-0.0008 - (1 / n3m) * (99.79 - 100.01) / 100.01);
    expect(mirror.side).toBe('positive');
    expect(Math.abs(mirror.annualProfit - eq12)).toBeLessThan(2e-4);
    // Spreads wide enough to contain the basis: both inequalities of footnote 4 hold and no side makes money.
    const wide: FxQuotes = { ...spreadQuotes, yUsd: { bid: 0.006, ask: 0.014 } };
    const inside = roundTrip(1, wide, n3m);
    const [Sb, Sa, Fb, Fa] = [99.99, 100.01, 99.64, 99.66];
    expect(Fa / Sb >= 0.9988 ** n3m / 1.014 ** n3m && Fb / Sa <= 0.9992 ** n3m / 1.006 ** n3m).toBe(true);
    expect(inside.noArbitrage).toBe(true);
    expect(inside.annualProfit).toBeLessThan(0);
    // At mid quotes and the CIP forward both sides earn zero, up to rounding.
    expect(Math.abs(roundTrip(1, { spot: S, forward: cipForward(S, yUsd, yFx, n3m), yUsd, yFx }, n3m).annualProfit)).toBeLessThan(1e-15);
    expect(() => roundTrip(1, { ...spreadQuotes, spot: { bid: 101, ask: 100 } }, n3m)).toThrow(RangeError);
  });
});

describe('balanceSheetCost and netArbitrageProfit', () => {
  it('a 3% leverage ratio at a 10% return on equity needs a 30 basis point basis (pdf p. 27)', () => {
    const cost = balanceSheetCost({ leverageRatio: 0.03, roe: 0.1 });
    expect(cost.leverageCapital).toBe(0.03);
    expect(cost.riskWeightedCapital).toBe(0);
    expect(cost.requiredBasis).toBeCloseTo(0.003, 15);
    expect(() => balanceSheetCost({ leverageRatio: -0.03, roe: 0.1 })).toThrow(RangeError);
  });

  it('risk-weighted charge (VaR + SVaR)/26 × 12.5 × 3 × CR matches Table 5 (pdf p. 67) to its two decimals', () => {
    // 2000: VaR 4.87%, CR 8% → 0.56%. 2008: 19.21%, 8% → 2.22%. 2013: 8.94% + 20.28%, 8% → 3.37%.
    const charge = (valueAtRisk: number, stressedValueAtRisk: number, capitalRatio: number) =>
      balanceSheetCost({ leverageRatio: 0, roe: 0.1, valueAtRisk, stressedValueAtRisk, capitalRatio }).riskWeightedCapital;
    expect(Math.abs(charge(0.0487, 0, 0.08) - 0.0056)).toBeLessThan(5e-5);
    expect(Math.abs(charge(0.1921, 0, 0.08) - 0.0222)).toBeLessThan(5e-5);
    expect(Math.abs(charge(0.0894, 0.2028, 0.08) - 0.0337)).toBeLessThan(5e-5);
    // The binding charge is the larger one: 3.37% beats a 3% leverage ratio, so the basis needed is 33.7 bp at 10%.
    const both = balanceSheetCost({ leverageRatio: 0.03, roe: 0.1, valueAtRisk: 0.0894, stressedValueAtRisk: 0.2028, capitalRatio: 0.08 });
    expect(both.capital).toBeCloseTo(0.03371538461538462, 15);
    expect(both.requiredBasis).toBeCloseTo(0.003371538461538462, 15);
  });

  it('pins the net profit of the default round trip at three balance-sheet costs', () => {
    const trip = roundTrip(100, DEFAULT_QUOTES, n3m);
    const net = (leverageRatio: number) => netArbitrageProfit(trip, balanceSheetCost({ leverageRatio, roe: 0.1 }));
    // No leverage ratio (foreign banks before the crisis, pdf p. 27): the gross 31.09 bp.
    expect(net(0)).toBeCloseTo(0.0031092394189729065, 14);
    // Basel III's 3%: 1.09 bp left, so the bank just trades.
    expect(net(0.03)).toBeCloseTo(0.0001092394189729064, 14);
    // A 5% supplementary leverage ratio for U.S. banks (pdf p. 27): −18.91 bp, so it does not.
    expect(net(0.05)).toBeCloseTo(-0.0018907605810270945, 14);
  });
});

describe('contractDates and crossesQuarterEnd', () => {
  it('settles T + 2 business days (footnote 21, pdf p. 34) and rolls month tenors by modified following', () => {
    expect(contractDates('2015-06-26', '1w')).toEqual({ settlement: '2015-06-30', maturity: '2015-07-07' });
    expect(contractDates('2016-12-22', '1w')).toEqual({ settlement: '2016-12-26', maturity: '2017-01-02' });
    // 2016-12-01 + 1 month is Sunday 1 January 2017, rolled forward to Monday 2 January.
    expect(contractDates('2016-11-29', '1m')).toEqual({ settlement: '2016-12-01', maturity: '2017-01-02' });
    // 2018-08-31 + 1 month is Sunday 30 September; rolling forward leaves the month, so it rolls back to Friday the 28th.
    expect(contractDates('2018-08-29', '1m')).toEqual({ settlement: '2018-08-31', maturity: '2018-09-28' });
    // 2016-01-29 + 1 month clamps to 29 February 2016, a Monday.
    expect(contractDates('2016-01-27', '1m')).toEqual({ settlement: '2016-01-29', maturity: '2016-02-29' });
    expect(() => contractDates('2015-06-27', '1w')).toThrow(RangeError); // a Saturday
    expect(() => contractDates('2015-02-30', '1w')).toThrow(RangeError);
  });

  it('is right on hand-checked dates around three quarter ends', () => {
    // 30 June 2015 (a Tuesday). One week: Fri 19 June settles Tue 23 June and matures Tue 30 June, on the quarter end,
    // so it is off the books by the snapshot; Mon 22 June matures 1 July; Mon 29 June settles 1 July.
    expect(crossesQuarterEnd('2015-06-19', '1w')).toBe(false);
    expect(crossesQuarterEnd('2015-06-22', '1w')).toBe(true);
    expect(crossesQuarterEnd('2015-06-26', '1w')).toBe(true);
    expect(crossesQuarterEnd('2015-06-29', '1w')).toBe(false);
    // One month: Wed 27 May settles Fri 29 May and matures Mon 29 June; Thu 28 May settles 1 June, matures 1 July.
    expect(crossesQuarterEnd('2015-05-27', '1m')).toBe(false);
    expect(crossesQuarterEnd('2015-05-28', '1m')).toBe(true);
    expect(crossesQuarterEnd('2015-06-29', '1m')).toBe(false);
    // 31 December 2016 (a Saturday). Wed 21 Dec settles Fri 23 Dec and matures Fri 30 Dec; Thu 22 Dec settles
    // Mon 26 Dec (holidays ignored) and matures 2 January; Thu 29 Dec settles 2 January.
    expect(crossesQuarterEnd('2016-12-21', '1w')).toBe(false);
    expect(crossesQuarterEnd('2016-12-22', '1w')).toBe(true);
    expect(crossesQuarterEnd('2016-12-28', '1w')).toBe(true);
    expect(crossesQuarterEnd('2016-12-29', '1w')).toBe(false);
    expect(crossesQuarterEnd('2016-11-28', '1m')).toBe(false); // settles 30 Nov, matures Fri 30 Dec
    expect(crossesQuarterEnd('2016-11-29', '1m')).toBe(true);
    // 30 September 2018 (a Sunday): modified following keeps the one-month maturity on Fri 28 September.
    expect(crossesQuarterEnd('2018-08-29', '1m')).toBe(false);
    expect(crossesQuarterEnd('2018-08-30', '1m')).toBe(true); // settles Mon 3 Sep, matures Wed 3 Oct
    // A three-month contract always crosses (pdf p. 35).
    for (const date of ['2015-06-29', '2016-12-21', '2018-08-29', '2018-10-01']) expect(crossesQuarterEnd(date, '3m')).toBe(true);
  });
});

function withinThreeSE(fit: QuarterEndFit, planted: Record<'qend' | 'qendPost07' | 'qendPost15', number>): void {
  for (const [term, value] of Object.entries(planted) as [keyof typeof planted, number][]) {
    expect(Math.abs(fit.terms[term].estimate - value)).toBeLessThan(3 * fit.terms[term].standardError);
  }
}

describe('simulateBasisPanel and the quarter-end regressions', () => {
  const panel = simulateBasisPanel(DEFAULT_PANEL_SEED);

  it('plants Table 1 means (pdf p. 63) on 4,359 weekdays from 2000-01-03 to 2016-09-15, seeded', () => {
    expect(panel.dates.length).toBe(4359);
    expect(panel.dates[0]).toBe('2000-01-03');
    expect(panel.dates.at(-1)).toBe('2016-09-15');
    expect(panel.currencies).toEqual(['CHF', 'DKK', 'EUR', 'GBP', 'JPY', 'NOK', 'SEK']);
    expect(DEFAULT_PANEL_PARAMS.currencies.find((c) => c.currency === 'DKK')?.means).toEqual([-1.0, -62.8, -60.5]);
    expect(panel.crosses['3m'].every(Boolean)).toBe(true);
    // A one-week contract crosses on about 5 of the 65 trading days of a quarter.
    const share = panel.crosses['1w'].filter(Boolean).length / panel.dates.length;
    expect(share).toBeGreaterThan(4 / 65);
    expect(share).toBeLessThan(6 / 65);
    expect(simulateBasisPanel(DEFAULT_PANEL_SEED).basisBp['1w'][3][1000]).toBe(panel.basisBp['1w'][3][1000]);
    // Three-month contracts carry no planted jump, so DKK's 2010–2016 mean three-month basis is the planted −60.5 bp
    // up to three standard errors of a mean of about 1,750 daily draws with standard deviation √(3² + 6²).
    const dkk = panel.basisBp['3m'][1].filter((_, t) => panel.dates[t] >= '2010-01-01');
    const mean = dkk.reduce((sum, v) => sum + v, 0) / dkk.length;
    expect(Math.abs(mean + 60.5)).toBeLessThan(3 * Math.sqrt(45 / dkk.length));
  });

  it('absorbing the fixed effects gives the dummy-variable regression with date clusters, to 1e-9', () => {
    const small: BasisPanel = simulateBasisPanel(3, {
      ...DEFAULT_PANEL_PARAMS, currencies: DEFAULT_PANEL_PARAMS.currencies.slice(0, 3), start: '2006-07-03', end: '2015-06-30',
    });
    const fit = quarterEndRegression(small, '1w');
    const T = small.dates.length;
    const y = small.basisBp['1w'].flatMap((row) => row.map(Math.abs));
    const perDate = (f: (t: number) => number) => [0, 1, 2].flatMap(() => Array.from({ length: T }, (_, t) => f(t)));
    const q = (t: number) => Number(small.crosses['1w'][t]);
    const X = [
      perDate(q), perDate((t) => q(t) * Number(small.post07[t])), perDate((t) => q(t) * Number(small.post15[t])),
      perDate((t) => Number(small.post07[t])), perDate((t) => Number(small.post15[t])),
      [0, 1, 2].flatMap((i) => new Array<number>(T).fill(Number(i === 1))),
      [0, 1, 2].flatMap((i) => new Array<number>(T).fill(Number(i === 2))),
    ];
    const reference = ols(y, X, { errors: 'cluster', clusters: [perDate((t) => t)] });
    const terms = Object.values(fit.terms);
    terms.forEach((term, k) => {
      expect(term.estimate).toBeCloseTo(reference.coefficients[k + 1], 9);
      expect(term.standardError).toBeCloseTo(reference.standardErrors[k + 1], 9);
    });
    const [a, d2, d3] = [reference.coefficients[0], reference.coefficients[6], reference.coefficients[7]];
    expect(fit.fixedEffects[0]).toBeCloseTo(a, 9);
    expect(fit.fixedEffects[1]).toBeCloseTo(a + d2, 9);
    expect(fit.fixedEffects[2]).toBeCloseTo(a + d3, 9);
    expect(fit.r2).toBeCloseTo(reference.r2, 12);
    expect(fit.nobs).toBe(reference.nobs);
  });

  it('eqs. (16)–(17) (pdf p. 34) recover each planted coefficient within three standard errors; estimates pinned', () => {
    const week = quarterEndRegression(panel, '1w');
    const month = quarterEndRegression(panel, '1m');
    withinThreeSE(week, { qend: 0, qendPost07: 15, qendPost15: 35 });
    withinThreeSE(month, { qend: 0, qendPost07: 4.5, qendPost15: 8 });
    expect(week.nobs).toBe(7 * 4359);
    // Seed 60, basis points (Chapter 60 reads these).
    expect(week.terms.qend.estimate).toBeCloseTo(-0.0874, 4);
    expect(week.terms.qendPost07.estimate).toBeCloseTo(15.3737, 4);
    expect(week.terms.qendPost07.standardError).toBeCloseTo(0.3581, 4);
    expect(week.terms.qendPost15.estimate).toBeCloseTo(34.8517, 4);
    expect(week.terms.qendPost15.standardError).toBeCloseTo(0.8339, 4);
    expect(month.terms.qend.estimate).toBeCloseTo(-0.0871, 4);
    expect(month.terms.qendPost07.estimate).toBeCloseTo(4.6178, 4);
    expect(month.terms.qendPost07.standardError).toBeCloseTo(0.2024, 4);
    expect(month.terms.qendPost15.estimate).toBeCloseTo(8.4501, 4);
    expect(month.terms.qendPost15.standardError).toBeCloseTo(0.4371, 4);
    expect(() => quarterEndRegression(panel, '3m' as '1w')).toThrow(RangeError);
  });

  it('eq. (18) (pdf p. 36): the 3m − 1m term spread falls by the planted one-month jumps; estimates pinned', () => {
    const fit = termSpreadRegression(panel);
    withinThreeSE(fit, { qend: 0, qendPost07: -4.5, qendPost15: -8 });
    expect(fit.terms.qendPost07.estimate).toBeCloseTo(-4.3569, 4);
    expect(fit.terms.qendPost07.standardError).toBeCloseTo(0.2793, 4);
    expect(fit.terms.qendPost15.estimate).toBeCloseTo(-8.1229, 4);
    expect(fit.terms.qendPost15.standardError).toBeCloseTo(0.6083, 4);
  });

  it('finds a quarter-end effect before 2007 at the 5% level in at most 9% of 200 seeds (nominal 5%)', () => {
    // Under the null no jump is planted before 2007, so |t(b^Q)| > 1.96 should happen in about 5% of seeds; 9% allows
    // for the binomial noise of 200 draws (standard deviation 1.5 points).
    let rejections = 0;
    for (let seed = 1; seed <= 200; seed++) {
      if (Math.abs(quarterEndRegression(simulateBasisPanel(seed), '1w').terms.qend.tStat) > 1.96) rejections += 1;
    }
    expect(rejections / 200).toBeLessThanOrEqual(0.09);
    expect(rejections).toBe(10);
  });
});
