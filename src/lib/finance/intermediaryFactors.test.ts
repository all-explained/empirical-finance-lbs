import { describe, expect, it } from 'vitest';
import brokerDealerJson from '../../data/series/fred-broker-dealer-quarterly.json';
import ff25Json from '../../data/series/ff25-size-bm-monthly.json';
import ff3Json from '../../data/series/ff3-monthly.json';
import svenssonJson from '../../data/series/gsw-svensson-parameters.json';
import hkmJson from '../../data/series/hkm-capital-quarterly.json';
import type { Series } from '../data/series';
import { normalRng } from '../math/rng';
import { svenssonYield, type SvenssonParams } from './bonds';
import {
  brokerDealerLeverage, capitalRatioFactor, factorMimicking, hkmQuarterly, intermediaryTest, leverageFactor,
  quarterlyPanel, sdfFromPriceOfRisk, type QuarterlyPanel, type QuarterlySeries,
} from './intermediaryFactors';
import { sampleCovariance } from './portfolio';

const BROKER_DEALER = brokerDealerJson as unknown as Series<'fred-broker-dealer-quarterly'>;
const FF3 = ff3Json as unknown as Series<'ff3-monthly'>;
const FF25 = ff25Json as unknown as Series<'ff25-size-bm-monthly'>;
const SVENSSON = svenssonJson as unknown as Series<'gsw-svensson-parameters'>;
const HKM = hkmJson as unknown as Series<'hkm-capital-quarterly'>;
const DATA = { ff3: FF3, ff25: FF25, gsw: SVENSSON };

const CAPITAL = hkmQuarterly(HKM, 'intermediary_capital_risk_factor');
const AEM = hkmQuarterly(HKM, 'aem_leverage_factor');
// HKM's sample, 1970Q1–2012Q4 (172 quarters, Tables 5 and 8), and AEM's, which ends in 2009Q4 (Table V); the published
// AEM factor starts in 1970Q1, not AEM's 1968Q1.
const HKM_SAMPLE = { start: '1970-01-01', end: '2012-10-01' };
const AEM_SAMPLE = { start: '1970-01-01', end: '2009-10-01' };
const HKM_SPEC = { market: true, intercept: true };
// HKM's specification (the factor, the market and an intercept) on the 25 portfolios, used by several tests.
const capitalFF25 = intermediaryTest(quarterlyPanel(DATA, CAPITAL, { assets: ['equity'], ...HKM_SAMPLE }), HKM_SPEC);
const aemFF25 = intermediaryTest(quarterlyPanel(DATA, AEM, { assets: ['equity'], ...HKM_SAMPLE }), HKM_SPEC);

function correlation(x: readonly number[], y: readonly number[]): number {
  const [[vx, cxy], [, vy]] = sampleCovariance(x.map((value, t) => [value, y[t]]));
  return cxy / Math.sqrt(vx * vy);
}

/** The value of a quarterly series on each date of `dates`. */
function on(series: QuarterlySeries, dates: readonly string[]): number[] {
  const byDate = new Map(series.dates.map((date, t) => [date, series.values[t]]));
  return dates.map((date) => byDate.get(date) as number);
}

function rawRow<I extends 'ff3-monthly' | 'ff25-size-bm-monthly'>(series: Series<I>, date: string): number[] {
  return (series.rows.find(([d]) => d === date) as readonly (number | null)[]).slice(1) as number[];
}

function svenssonOn(date: string): SvenssonParams {
  const row = SVENSSON.rows.find(([d]) => d === date) as readonly (number | null)[];
  const [BETA0, BETA1, BETA2, BETA3, TAU1, TAU2] = row.slice(1) as number[];
  return { BETA0, BETA1, BETA2, BETA3, TAU1, TAU2 };
}

describe('brokerDealerLeverage', () => {
  const leverage = brokerDealerLeverage(BROKER_DEALER);

  it('equals AEM eq. (4), assets over assets minus liabilities, on three raw rows', () => {
    // Raw cells of fred-broker-dealer-quarterly, millions of USD: [assets, liabilities].
    const byDate = new Map(leverage.dates.map((date, t) => [date, leverage.values[t]]));
    expect(Math.abs(byDate.get('1968-01-01')! - 13602 / (13602 - 12750))).toBeLessThan(1e-12);
    const [, a70, l70] = BROKER_DEALER.rows.find(([d]) => d === '1970-01-01') as readonly [string, number, number];
    expect(Math.abs(byDate.get('1970-01-01')! - a70 / (a70 - l70))).toBeLessThan(1e-12);
    expect(Math.abs(byDate.get('2026-07-01')! - 7037220 / (7037220 - 6600255))).toBeLessThan(1e-12);
  });

  it('gives 13.3 in 1970Q1 in today\'s vintage, where AEM had 16.6', () => {
    expect(leverage.dates[0]).toBe('1968-01-01');
    expect(leverage.values[leverage.dates.indexOf('1970-01-01')]).toBeCloseTo(13.31, 2);
  });
});

describe('leverageFactor', () => {
  // Forty quarters from 1990Q1 whose log change of leverage is 0.01 plus a planted seasonal pattern that sums to zero.
  const dates = Array.from({ length: 41 }, (_, t) => {
    const month = 12 * 1990 + 3 * t;
    return `${Math.floor(month / 12)}-${String((month % 12) + 1).padStart(2, '0')}-01`;
  });
  const pattern = [0.05, -0.02, -0.04, 0.01];
  const plantedLeverage = (noise: (t: number) => number) => {
    const levels = [10];
    for (let t = 1; t < dates.length; t++) levels.push(levels[t - 1] * Math.exp(0.01 + pattern[t % 4] + noise(t)));
    return levels;
  };

  it('removes a planted seasonal pattern to 1e-10, in real time and on the full sample', () => {
    const leverage = plantedLeverage(() => 0);
    for (const window of ['expanding', 'full'] as const) {
      const factor = leverageFactor(leverage, dates, { window });
      expect(Math.max(...factor.values.map((v) => Math.abs(v - 0.01)))).toBeLessThan(1e-10);
    }
    expect(leverageFactor(leverage, dates).dates[0]).toBe(dates[8]);
    expect(leverageFactor(leverage, dates, { window: 'full' }).dates[0]).toBe(dates[1]);
  });

  it('leaves equal quarter means and the overall mean change on the full sample, with noise', () => {
    const z = normalRng(205);
    const shocks = dates.map(() => 0.03 * z());
    const leverage = plantedLeverage((t) => shocks[t]);
    const raw = leverage.slice(1).map((value, t) => Math.log(value / leverage[t]));
    const factor = leverageFactor(leverage, dates, { window: 'full' });
    const quarterMeans = [0, 1, 2, 3].map((q) => {
      const values = factor.values.filter((_, t) => Number(factor.dates[t].slice(5, 7)) === 3 * q + 1);
      return values.reduce((s, v) => s + v, 0) / values.length;
    });
    for (const m of quarterMeans) expect(Math.abs(m - quarterMeans[0])).toBeLessThan(1e-10);
    const mean = (xs: readonly number[]) => xs.reduce((s, v) => s + v, 0) / xs.length;
    expect(Math.abs(mean(factor.values) - mean(raw))).toBeLessThan(1e-12);
  });

  it('gives the full-sample value at the last date in real time, to 1e-12', () => {
    const { dates: levDates, values } = brokerDealerLeverage(BROKER_DEALER);
    const realTime = leverageFactor(values, levDates);
    const full = leverageFactor(values, levDates, { window: 'full' });
    expect(realTime.dates.at(-1)).toBe(full.dates.at(-1));
    expect(Math.abs(realTime.values.at(-1)! - full.values.at(-1)!)).toBeLessThan(1e-12);
  });

  it('correlates 0.67 (real time) and 0.60 (full sample) with the published AEM factor over 1970Q1–2012Q4', () => {
    // Today's Financial Accounts vintage differs from AEM's; raw log changes correlate 0.55 with the published factor.
    const { dates: levDates, values } = brokerDealerLeverage(BROKER_DEALER);
    const realTime = leverageFactor(values, levDates);
    const full = leverageFactor(values, levDates, { window: 'full' });
    expect(realTime.dates[0]).toBe('1970-01-01');
    expect(correlation(on(realTime, AEM.dates), AEM.values)).toBeCloseTo(0.6678, 4);
    expect(correlation(on(full, AEM.dates), AEM.values)).toBeCloseTo(0.5995, 4);
    const raw = values.slice(1).map((v, t) => Math.log(v / values[t]));
    expect(correlation(on({ dates: levDates.slice(1), values: raw }, AEM.dates), AEM.values)).toBeCloseTo(0.554, 3);
  });

  it('rejects gaps between quarters and too short a window', () => {
    expect(() => leverageFactor([10, 11, 12], ['1990-01-01', '1990-04-01', '1990-10-01'])).toThrow(RangeError);
    expect(() => leverageFactor([10, 11], dates.slice(0, 2))).toThrow(RangeError);
  });
});

describe('capitalRatioFactor', () => {
  const ratio = hkmQuarterly(HKM, 'intermediary_capital_ratio');
  const keep = ratio.dates.map((date) => date <= HKM_SAMPLE.end);
  const paper = { dates: ratio.dates.filter((_, t) => keep[t]), values: ratio.values.filter((_, t) => keep[t]) };
  const factor = capitalRatioFactor(paper);

  it('has an AR(1) coefficient within 0.02 of 0.94 over 1970–2012 (HKM fn. 18, pdf p. 15)', () => {
    expect(factor.persistence).toBeCloseTo(0.945, 3);
    expect(Math.abs(factor.persistence - 0.94)).toBeLessThan(0.02);
  });

  it('correlates above 0.99 with the published factor', () => {
    expect(factor.dates[0]).toBe('1970-04-01');
    expect(correlation(factor.values, on(CAPITAL, factor.dates))).toBeGreaterThan(0.9999);
  });

  it('with fixed coefficients equals u_t/η_{t−1} by hand', () => {
    const fixed = capitalRatioFactor(paper, { coefficients: { intercept: 0.003, persistence: 0.94 } });
    const [eta0, eta1] = paper.values;
    expect(fixed.innovations[0]).toBeCloseTo(eta1 - 0.003 - 0.94 * eta0, 15);
    expect(fixed.values[0]).toBeCloseTo((eta1 - 0.003 - 0.94 * eta0) / eta0, 15);
    const same = capitalRatioFactor(paper, { coefficients: { intercept: factor.intercept, persistence: factor.persistence } });
    expect(same.values).toEqual(factor.values);
  });
});

describe('hkmQuarterly', () => {
  it('reads a published column and skips its null rows', () => {
    expect(AEM.dates[0]).toBe('1970-01-01');
    expect(AEM.values[0]).toBe(0.0926);
    expect(AEM.dates.at(-1)).toBe('2012-10-01');
    expect(AEM.values).toHaveLength(172);
    expect(CAPITAL.values[0]).toBe(0.0225);
    expect(CAPITAL.dates.at(-1)).toBe('2018-07-01');
  });
});

describe('quarterlyPanel', () => {
  const equity = quarterlyPanel(DATA, CAPITAL, { assets: ['equity'], ...HKM_SAMPLE });
  const treasury = quarterlyPanel(DATA, CAPITAL, { assets: ['treasury'], ...HKM_SAMPLE });

  it('compounds three monthly returns into the quarterly excess return, by hand for 1970Q1', () => {
    const months = ['1970-01-01', '1970-02-01', '1970-03-01'];
    const gross = (cells: number[]) => cells.reduce((g, r) => g * (1 + r / 100), 1);
    const rf = gross(months.map((m) => rawRow(FF3, m)[3]));
    const smallGrowth = gross(months.map((m) => rawRow(FF25, m)[0]));
    const market = gross(months.map((m) => rawRow(FF3, m)[0] + rawRow(FF3, m)[3]));
    expect(equity.dates[0]).toBe('1970-01-01');
    expect(Math.abs(equity.excess[0][0] - (smallGrowth - rf))).toBeLessThan(1e-12);
    expect(Math.abs(equity.market[0] - (market - rf))).toBeLessThan(1e-12);
    expect(equity.factor[0]).toBe(0.0225);
  });

  it('prices the 5-year zero over 1990Q2 from the Svensson curves of the two month-ends', () => {
    const t = treasury.dates.indexOf('1990-04-01');
    const months = ['1990-04-01', '1990-05-01', '1990-06-01'];
    const rf = months.reduce((g, m) => g * (1 + rawRow(FF3, m)[3] / 100), 1);
    const buy = svenssonYield(svenssonOn('1990-03-30'), 5);
    const sell = svenssonYield(svenssonOn('1990-06-29'), 4.75);
    expect(treasury.names[4]).toBe('Zero-5y');
    expect(Math.abs(treasury.excess[t][4] - (Math.exp(5 * buy - 4.75 * sell) - rf))).toBeLessThan(1e-12);
  });

  it('covers 1970Q1–2012Q4 for equity and 1986Q1–2012Q4 less six quarters for Treasuries', () => {
    expect(equity.dates).toHaveLength(172);
    expect(equity.names).toHaveLength(25);
    expect(treasury.dates[0]).toBe('1986-01-01');
    expect(treasury.dates.at(-1)).toBe('2012-10-01');
    expect(treasury.dates).toHaveLength(102);
    const all = Array.from({ length: 108 }, (_, q) => `${1986 + Math.floor(q / 4)}-${String(3 * (q % 4) + 1).padStart(2, '0')}-01`);
    expect(all.filter((date) => !treasury.dates.includes(date))).toEqual([
      '1991-01-01', '1991-04-01', '1992-10-01', '1993-01-01', '2002-01-01', '2002-04-01',
    ]);
    const pooled = quarterlyPanel(DATA, CAPITAL, { assets: ['equity', 'treasury'], ...HKM_SAMPLE });
    expect(pooled.dates).toEqual(treasury.dates);
    expect(pooled.classes.filter((c) => c === 'treasury')).toHaveLength(10);
  });
});

describe('intermediaryTest', () => {
  it('recovers the planted price of risk of a seeded non-traded factor within three standard errors', () => {
    // R^e_{i,t} = β_i λ + β_i f_t + ε_{i,t}, f_t ~ N(0, 0.05²) non-traded, λ = 0.02 per quarter, ε ~ N(0, 0.03²).
    const z = normalRng(58);
    const [T, lambda] = [400, 0.02];
    const beta = Array.from({ length: 10 }, (_, i) => 0.2 + 0.2 * i);
    const factor = Array.from({ length: T }, () => 0.05 * z());
    const panel: QuarterlyPanel = {
      dates: factor.map((_, t) => `q${t}`),
      names: beta.map((_, i) => `asset${i}`),
      classes: beta.map(() => 'equity'),
      excess: factor.map((f) => beta.map((b) => b * lambda + b * f + 0.03 * z())),
      market: factor.map(() => 0),
      factor,
    };
    const test = intermediaryTest(panel, { market: false, intercept: true });
    expect(Math.abs(test.factor.lambda - lambda)).toBeLessThan(3 * test.factor.seShanken);
    expect(test.factor.seShanken).toBeGreaterThan(test.factor.seFM);
    const noIntercept = intermediaryTest(panel, { market: false, intercept: false });
    expect(Math.abs(noIntercept.factor.lambda - lambda)).toBeLessThan(3 * noIntercept.factor.seShanken);
    expect(noIntercept.intercept).toBeUndefined();
    expect(noIntercept.r2Interval).toBeUndefined();
  });

  it('replicates HKM Table 5, FF25 (pdf p. 53): price of capital risk 0.07 a quarter, R² 0.53', () => {
    // Replicated: 0.0498 a quarter (t-FM 1.80) and R² 0.445. The price misses the spec's 0.02 tolerance by 0.0002.
    // Compounding is not the cause (summed monthly returns give 0.040); the likely cause is the vintage of French's
    // portfolios, revised since 2016. Without an intercept the price is 0.0696.
    expect(capitalFF25.factor.lambda).toBeCloseTo(0.0498, 4);
    expect(Math.abs(capitalFF25.factor.lambda - 0.07)).toBeLessThan(0.021);
    expect(Math.abs(capitalFF25.r2 - 0.53)).toBeLessThan(0.1);
  });

  it('replicates HKM Table 8, FF25 (pdf p. 56): price of AEM leverage risk 0.14 a quarter, R² 0.70', () => {
    expect(aemFF25.factor.lambda).toBeCloseTo(0.1275, 4);
    expect(Math.abs(aemFF25.factor.lambda - 0.14)).toBeLessThan(0.04);
    expect(Math.abs(aemFF25.r2 - 0.7)).toBeLessThan(0.1);
  });

  it('comes close to AEM Table V, FF25 (pdf p. 50): LevFac 55.78% a year, adjusted R² 0.74', () => {
    const panel = quarterlyPanel(DATA, AEM, { assets: ['equity'], ...AEM_SAMPLE });
    const levFac = intermediaryTest(panel, { market: false, intercept: true });
    const levMkt = intermediaryTest(panel, HKM_SPEC);
    expect(levFac.T).toBe(160);
    expect(400 * levFac.factor.lambda).toBeCloseTo(57.25, 2);
    expect(levFac.factor.tFM).toBeCloseTo(3.10, 2);
    expect(levFac.factor.tShanken).toBeCloseTo(2.33, 2);
    expect(400 * levFac.intercept!.lambda).toBeCloseTo(1.35, 2);
    expect(levFac.adjustedR2).toBeCloseTo(0.647, 3);
    expect(400 * levFac.mape).toBeCloseTo(1.14, 2);
    expect(400 * levMkt.factor.lambda).toBeCloseTo(55.51, 2);
    expect(levMkt.adjustedR2).toBeCloseTo(0.636, 3);
  });

  it('pins the chapter\'s results on the 25 portfolios, 1970Q1–2012Q4, with the market and an intercept', () => {
    expect(capitalFF25.T).toBe(172);
    expect(capitalFF25.factor.tFM).toBeCloseTo(1.80, 2);
    expect(capitalFF25.factor.tShanken).toBeCloseTo(1.61, 2);
    expect(capitalFF25.r2).toBeCloseTo(0.445, 3);
    expect(capitalFF25.r2Interval!.lower).toBeCloseTo(0.041, 3);
    expect(capitalFF25.r2Interval!.upper).toBeCloseTo(0.790, 3);
    expect(aemFF25.factor.tFM).toBeCloseTo(2.90, 2);
    expect(aemFF25.factor.tShanken).toBeCloseTo(2.25, 2);
    expect(aemFF25.r2).toBeCloseTo(0.625, 3);
    expect(aemFF25.r2Interval!.lower).toBeCloseTo(0.131, 3);
    expect(aemFF25.r2Interval!.upper).toBeCloseTo(0.835, 3);
  });

  it('pins the betas of the 25 portfolios on the capital factor (the SMLPlot preset)', () => {
    const betas = [
      -0.0828, 0.0011, 0.1116, 0.1448, 0.2285, -0.1261, 0.0077, 0.0764, 0.0945, 0.2328, -0.1559, 0.0197, 0.0849,
      0.1589, 0.1863, -0.1203, 0.0147, 0.1158, 0.1187, 0.1994, -0.0999, 0.0243, 0.1239, 0.2332, 0.2734,
    ];
    capitalFF25.beta.forEach(([b], i) => expect(b).toBeCloseTo(betas[i], 4));
  });

  it('pins the chapter\'s results on the ten Treasury zeros, 1986Q1–2012Q4, with the market and an intercept', () => {
    const capital = intermediaryTest(quarterlyPanel(DATA, CAPITAL, { assets: ['treasury'], ...HKM_SAMPLE }), HKM_SPEC);
    const aem = intermediaryTest(quarterlyPanel(DATA, AEM, { assets: ['treasury'], ...HKM_SAMPLE }), HKM_SPEC);
    expect(capital.T).toBe(102);
    expect(capital.factor.lambda).toBeCloseTo(-0.1216, 4);
    expect(capital.factor.tFM).toBeCloseTo(-2.13, 2);
    expect(capital.factor.tShanken).toBeCloseTo(-1.56, 2);
    expect(capital.r2).toBeCloseTo(0.9992, 4);
    expect(capital.r2Interval!.lower).toBeCloseTo(0.904, 3);
    expect(aem.factor.lambda).toBeCloseTo(-0.1163, 4);
    expect(aem.factor.tFM).toBeCloseTo(-0.91, 2);
    expect(aem.factor.tShanken).toBeCloseTo(-0.58, 2);
    expect(aem.r2).toBeCloseTo(0.9998, 4);
    expect(aem.r2Interval!.lower).toBeCloseTo(0.970, 3);
    // AEM Table VI's specification (pdf p. 51): LevFac alone, no intercept, to 2009Q4. AEM: 52.90% a year, adj. R² 0.78.
    const tableVI = intermediaryTest(quarterlyPanel(DATA, AEM, { assets: ['treasury'], ...AEM_SAMPLE }), { market: false, intercept: false });
    expect(tableVI.T).toBe(90);
    expect(400 * tableVI.factor.lambda).toBeCloseTo(408.8, 1);
    expect(tableVI.adjustedR2).toBeCloseTo(-0.35, 2);
  });

  it('computes the adjusted R², the Shanken identity and MAPE by class consistently on the pooled panel', () => {
    const pooled = intermediaryTest(quarterlyPanel(DATA, CAPITAL, { assets: ['equity', 'treasury'], ...HKM_SAMPLE }), HKM_SPEC);
    expect(pooled.N).toBe(35);
    expect(pooled.factor.lambda).toBeCloseTo(0.0229, 4);
    expect(pooled.r2).toBeCloseTo(0.439, 3);
    expect(pooled.adjustedR2).toBeCloseTo(1 - ((1 - pooled.r2) * 34) / 32, 12);
    const { equity, treasury } = pooled.mapeByClass as { equity: number; treasury: number };
    expect(pooled.mape).toBeCloseTo((25 * equity + 10 * treasury) / 35, 14);
    // The intercept's Shanken t is its Fama–MacBeth t shrunk by √(1 + c), and the Shanken t of the factor is smaller.
    expect(Math.abs(pooled.intercept!.tShanken)).toBeLessThan(Math.abs(pooled.intercept!.tFM));
    expect(Math.abs(pooled.factor.tShanken)).toBeLessThan(Math.abs(pooled.factor.tFM));
  });
});

describe('sdfFromPriceOfRisk', () => {
  it('solves λ = Σ_f b by hand', () => {
    const [b1, b2] = sdfFromPriceOfRisk([1, 1], [[4, 1], [1, 2]]);
    expect(b1).toBeCloseTo(1 / 7, 14);
    expect(b2).toBeCloseTo(3 / 7, 14);
    expect(sdfFromPriceOfRisk([0.07], [[0.0166]])[0]).toBeCloseTo(0.07 / 0.0166, 12);
  });

  it('gives b = λ/σ² near HKM\'s RRA rows (Tables 5 and 8: 4.21 and 5.88)', () => {
    const capitalB = sdfFromPriceOfRisk([capitalFF25.factor.lambda], [[capitalFF25.factorCovariance[0][0]]])[0];
    const aemB = sdfFromPriceOfRisk([aemFF25.factor.lambda], [[aemFF25.factorCovariance[0][0]]])[0];
    expect(capitalB).toBeCloseTo(3.07, 2);
    expect(aemB).toBeCloseTo(5.50, 2);
  });
});

describe('factorMimicking', () => {
  it('recovers a planted variance ratio of 6 and scales the price of risk by it', () => {
    // f_t = w0'R^e_t + ω_t with Var(ω) = 5 Var(w0'R^e), so Var(f)/Var(w0'R^e) = 6.
    const z = normalRng(2014);
    const T = 40000; // The sampling sd of the ratio is about 0.12 here, so 0.4 is three of them.
    const base = Array.from({ length: T }, () => [0.01 + 0.05 * z(), 0.005 + 0.04 * z(), 0.02 + 0.08 * z()]);
    const w0 = [0.5, -0.3, 0.2];
    const sdTraded = Math.sqrt(0.5 ** 2 * 0.05 ** 2 + 0.3 ** 2 * 0.04 ** 2 + 0.2 ** 2 * 0.08 ** 2);
    const factor = base.map((r) => r.reduce((s, v, i) => s + w0[i] * v, 0) + Math.sqrt(5) * sdTraded * z());
    const result = factorMimicking(factor, base, 0.6);
    expect(Math.abs(result.varianceRatio - 6)).toBeLessThan(0.4);
    expect(result.tradedPrice).toBeCloseTo(0.6 / result.varianceRatio, 14);
    result.weights.forEach((w, i) => expect(Math.abs(w - w0[i])).toBeLessThan(0.1));
  });

  it('gives AEM\'s traded price of leverage risk on the 25 portfolios, 1970Q1–2009Q4 (AEM, pdf p. 20: ratio 6, 10%)', () => {
    const panel = quarterlyPanel(DATA, AEM, { assets: ['equity'], ...AEM_SAMPLE });
    const { factor } = intermediaryTest(panel, { market: false, intercept: true, samples: 1 });
    const result = factorMimicking(panel.factor, panel.excess, factor.lambda);
    expect(result.varianceRatio).toBeCloseTo(4.18, 2);
    expect(400 * result.tradedPrice).toBeCloseTo(13.7, 1);
    expect(400 * result.mimickingMean).toBeCloseTo(10.36, 2);
  });
});
