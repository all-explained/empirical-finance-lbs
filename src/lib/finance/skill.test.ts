import { describe, expect, it } from 'vitest';
import { normalRng } from '../math/rng';
import { meanStandardError } from '../stats/moments';
import { ols } from '../stats/ols';
import { bgParams, simulateCohort } from './fundFlows';
import {
  averageSkill, benchmarkReturns, factorBenchmark, grossAlpha, netAlpha, panelValueAdded, persistenceSort,
  simulateFundPanel, skillEstimate, skillRatio, valueAdded, type FundPanel,
} from './skill';

// Berk & van Binsbergen (2015), NBER working paper 18184; pages are pdf pages. Returns are monthly decimal excess
// returns, sizes $ millions, value added $ millions a month.
const monthly = bgParams({ periodsPerYear: 12 });

function draws(seed: number, n: number, mean: number, sd: number): number[] {
  const z = normalRng(seed);
  return Array.from({ length: n }, () => mean + sd * z());
}

const sum = (values: readonly number[]) => values.reduce((total, value) => total + value, 0);

describe('valueAdded, skillEstimate and skillRatio', () => {
  it('V_{i,t} = q_{i,t−1}(R^g − R^B) equals q f + q ε^n, eqs. (3) and (5) (pdf p. 7), to 1e-12', () => {
    const panel = simulateFundPanel(3, monthly, { funds: 4, years: 6 });
    const fund = panel.funds[0];
    const V = valueAdded(fund.sizePrev, fund.gross, fund.benchmark);
    V.forEach((v, t) => {
      const q = fund.sizePrev[t];
      expect(Math.abs(v - (q * fund.fee[t] + q * (fund.net[t] - fund.benchmark[t])))).toBeLessThan(1e-12);
    });
    const [first, second] = valueAdded([10, 20], [0.03, -0.01], [0.01, 0.01]);
    expect(first).toBeCloseTo(0.2, 15);
    expect(second).toBeCloseTo(-0.4, 15);
  });

  it('Ŝ_i is the mean and σ(Ŝ_i) = √(Σ(V − Ŝ)²)/T_i, eqs. (7) and (17) (pdf pp. 7 and 18)', () => {
    // V = 1, 2, 3, 6: mean 3, Σ(V − 3)² = 4 + 1 + 0 + 9 = 14.
    expect(skillEstimate([1, 2, 3, 6])).toEqual({ skill: 3, standardError: Math.sqrt(14) / 4, months: 4 });
    const v = draws(5, 30, 0.1, 1);
    expect(skillEstimate(v).standardError).toBeCloseTo(meanStandardError(v) * Math.sqrt(29 / 30), 14);
  });

  it('the skill ratio is the t-statistic of eq. (17) on a short series, computed by hand', () => {
    // 0.1, −0.2, 0.4, 0.3, 0.1: mean 0.14, Σ(V − 0.14)² = 0.212, σ(Ŝ) = √0.212/5 = 0.0920869, ratio 1.5203028.
    expect(skillRatio([0.1, -0.2, 0.4, 0.3, 0.1])).toBeCloseTo(1.5203028496707427, 12);
    expect(() => skillRatio([1, 1, 1])).toThrow(RangeError);
  });
});

describe('averageSkill', () => {
  const funds = [[1, 3], [2], [-1, -1, -1, -1]];

  it('is eq. (8) with the standard error of the Ŝ_i, and eq. (9) weighted by months (pdf pp. 7–8)', () => {
    // Ŝ = 2, 2, −1: mean 1, sample variance 3, so the standard error is √(3/3) = 1; one fund in three is below zero.
    const equal = averageSkill(funds, 'equal');
    expect(equal.mean).toBeCloseTo(1, 14);
    expect(equal.standardError).toBeCloseTo(1, 14);
    expect(equal.shareBelowZero).toBeCloseTo(1 / 3, 14);
    // T = 2, 1, 4: S̄_tw = (2·2 + 1·2 + 4·(−1))/7 = 2/7, the pooled mean of the seven months.
    const time = averageSkill(funds, 'time');
    expect(time.mean).toBeCloseTo(2 / 7, 14);
    expect(time.mean).toBeCloseTo(sum(funds.flat()) / 7, 14);
    // √(3/2 · Σ w_i²(Ŝ_i − 2/7)²) with w = 2/7, 1/7, 4/7.
    expect(time.standardError).toBeCloseTo(1.1222634354993892, 12);
    expect(time.funds).toBe(3);
  });

  it('weighted by months is the equal-weighted mean and standard error when every fund has the same months', () => {
    const same = [[1, 2], [4, 0], [-3, -1]];
    const equal = averageSkill(same, 'equal');
    const time = averageSkill(same, 'time');
    expect(time.mean).toBeCloseTo(equal.mean, 14);
    expect(time.standardError).toBeCloseTo(equal.standardError, 14);
  });
});

describe('grossAlpha and netAlpha', () => {
  it('are the means of R − R^B, eqs. (2) and (4) (pdf pp. 6–7), and differ by the mean fee', () => {
    const benchmark = [0.01, -0.02, 0.03, 0.0];
    const net = [0.012, -0.021, 0.035, -0.002];
    const gross = net.map((r) => r + 0.001);
    // R^n − R^B = 0.002, −0.001, 0.005, −0.002: mean 0.001.
    const n = netAlpha(net, benchmark);
    expect(n.alpha).toBeCloseTo(0.001, 15);
    expect(n.standardError).toBeCloseTo(meanStandardError([0.002, -0.001, 0.005, -0.002]), 15);
    expect(n.tStat).toBeCloseTo(n.alpha / n.standardError, 12);
    expect(grossAlpha(gross, benchmark).alpha - n.alpha).toBeCloseTo(0.001, 15);
  });
});

describe('benchmarkReturns', () => {
  const T = 120;
  const S = 60;
  const R1 = draws(11, T, 0.006, 0.045);
  const R2 = draws(12, T, 0.005, 0.05);
  const second = R2.map((r, t) => (t < S ? null : r));

  it('with one index fund is the direct projection of R^g on it, eq. (16) (pdf p. 11), to 1e-10', () => {
    const gross = R1.map((r, t) => 0.001 + 0.9 * r + draws(13, T, 0, 0.02)[t]);
    const slope = ols(gross, [R1]).coefficients[1];
    const { benchmark, loadings } = benchmarkReturns(gross, [R1]);
    benchmark.forEach((b, t) => expect(Math.abs(b - slope * R1[t])).toBeLessThan(1e-10));
    loadings.forEach((row) => expect(Math.abs(row[0] - slope)).toBeLessThan(1e-10));
  });

  it('with two index funds of unequal lives is eq. (18) on the first subsample and eq. (19) on the second (Proposition 1, pdf pp. 33–35), to 1e-10', () => {
    // A fund whose projections agree in sample: R^g = c + b R1 + d Z + e, where Z is R2's basis fund
    // R2 − θ R1, demeaned and zero before S, and e is orthogonal to (1, R1) before S and to (1, R1, R2) after.
    const [c, b, d] = [0.002, 0.9, 0.4];
    const e = draws(14, T, 0, 0.02);
    const e1 = ols(e.slice(0, S), [R1.slice(0, S)]).residuals;
    const e2 = ols(e.slice(S), [R1.slice(S), R2.slice(S)]).residuals;
    const theta = ols(R2.slice(S), [R1.slice(S)]).coefficients[1];
    const orth = R2.slice(S).map((r, s) => r - theta * R1[S + s]);
    const orthMean = sum(orth) / orth.length;
    const gross = R1.map((r, t) => c + b * r + (t < S ? e1[t] : d * (orth[t - S] - orthMean) + e2[t - S]));
    const beta = ols(gross.slice(0, S), [R1.slice(0, S)]).coefficients[1];
    const gamma = ols(gross.slice(S), [R1.slice(S), R2.slice(S)]).coefficients.slice(1);
    const { benchmark, loadings } = benchmarkReturns(gross, [R1, second]);
    for (let t = 0; t < T; t++) {
      const expected = t < S ? beta * R1[t] : gamma[0] * R1[t] + gamma[1] * R2[t];
      expect(Math.abs(benchmark[t] - expected)).toBeLessThan(1e-10);
      const row = loadings[t];
      expect(Math.abs(row[0] - (t < S ? beta : gamma[0]))).toBeLessThan(1e-10);
      expect(Math.abs(row[1] - (t < S ? 0 : gamma[1]))).toBeLessThan(1e-10);
    }
  });

  it('on any sample uses the full-sample slope on the first fund and the subsample γ_2 on the second, exactly', () => {
    const gross = R1.map((r, t) => 0.001 + 0.8 * r + (t < S ? 0 : 0.3 * R2[t]) + draws(15, T, 0, 0.03)[t]);
    const beta = ols(gross, [R1]).coefficients[1];
    const gamma = ols(gross.slice(S), [R1.slice(S), R2.slice(S)]).coefficients.slice(1);
    const theta = ols(R2.slice(S), [R1.slice(S)]).coefficients[1];
    // The fund is listed second here: the basis orders index funds by start date, not by input position.
    const { benchmark, loadings } = benchmarkReturns(gross, [second, R1]);
    const rows = loadings;
    for (let t = 0; t < T; t++) {
      expect(Math.abs(rows[t][1] - (t < S ? beta : beta - theta * gamma[1]))).toBeLessThan(1e-10);
      expect(Math.abs(rows[t][0] - (t < S ? 0 : gamma[1]))).toBeLessThan(1e-10);
      expect(Math.abs(benchmark[t] - (rows[t][1] * R1[t] + rows[t][0] * (t < S ? 0 : R2[t])))).toBeLessThan(1e-12);
    }
  });

  it('leaves out an index fund with fewer than 12 months, and rejects one with a gap after it starts', () => {
    const gross = R1.map((r) => 0.9 * r);
    const late = R2.map((r, t) => (t < T - 11 ? null : r));
    const rows = benchmarkReturns(gross, [R1, late]).loadings;
    expect(rows.every((row) => row[1] === 0)).toBe(true);
    expect(rows[0][0]).toBeCloseTo(0.9, 12);
    const gap = R2.map((r, t) => (t === 70 ? null : t < S ? null : r));
    expect(() => benchmarkReturns(gross, [R1, gap])).toThrow(RangeError);
  });
});

describe('factorBenchmark', () => {
  it('with the true factors and loadings recovers the planted value added within three standard errors', () => {
    const T = 240;
    const factors = [draws(21, T, 0.006, 0.045), draws(22, T, 0.002, 0.03), draws(23, T, 0.003, 0.03)];
    const rows = factors[0].map((_, t) => factors.map((f) => f[t]));
    const beta = [1.1, 0.4, -0.2];
    const a = 0.002;
    const size = draws(24, T, 500, 50);
    const shock = draws(25, T, 0, 0.01);
    const gross = rows.map((row, t) => a + sum(row.map((f, k) => beta[k] * f)) + shock[t]);
    const fit = factorBenchmark(gross, rows);
    fit.loadings.forEach((value, k) => expect(Math.abs(value - beta[k])).toBeLessThan(0.1));
    // Planted skill: E[q(α + e)] = α · mean size.
    const planted = a * sum(size) / T;
    const estimate = skillEstimate(valueAdded(size, gross, fit.benchmark));
    expect(Math.abs(estimate.skill - planted)).toBeLessThan(3 * estimate.standardError);
    // The benchmark is β̂'f_t with the OLS slopes.
    const slopes = ols(gross, factors).coefficients.slice(1);
    fit.benchmark.forEach((value, t) => expect(value).toBeCloseTo(sum(rows[t].map((f, k) => slopes[k] * f)), 14));
  });
});

describe('simulateFundPanel', () => {
  it('cuts the paths of simulateCohort at the panel end, opens funds in staggered years and plants V = q × Berk–Green gross return', () => {
    const panel = simulateFundPanel(7, monthly, { funds: 10, years: 5 });
    const paths = simulateCohort(7, monthly, 10, 60);
    expect(panel.months).toBe(60);
    expect(panel.funds.map((f) => f.open)).toEqual([0, 0, 12, 12, 24, 24, 36, 36, 48, 48]);
    expect(panel.indexStarts).toEqual([0]);
    panel.funds.forEach((fund, k) => {
      const periods = paths[k].periods.slice(0, 60 - fund.open);
      expect(fund.alpha).toBe(paths[k].alpha);
      expect(fund.sizePrev).toEqual(periods.map((p) => p.size));
      fund.gross.forEach((r, t) => {
        expect(Math.abs(r - fund.net[t] - monthly.fee)).toBeLessThan(1e-15);
        expect(Math.abs(r - fund.benchmark[t] - periods[t].grossReturn)).toBeLessThan(1e-15);
        expect(Math.abs(fund.benchmark[t] - fund.exposure[0] * (panel.indexReturns[0][fund.open + t] as number))).toBeLessThan(1e-15);
        expect(fund.valueAdded[t]).toBeCloseTo(fund.sizePrev[t] * (r - fund.benchmark[t]), 14);
      });
    });
  });

  it('starts the index funds on Table 1 dates and never loads a fund on one that opens after it', () => {
    const panel = simulateFundPanel(8, monthly, { funds: 35 });
    expect(panel.indexStarts).toEqual([0, 132, 168, 192, 216]);
    panel.indexReturns.forEach((series, j) => series.forEach((r, t) => expect(r === null).toBe(t < panel.indexStarts[j])));
    panel.funds.forEach((fund) => fund.exposure.forEach((b, j) => {
      if (panel.indexStarts[j] > fund.open) expect(b).toBe(0);
    }));
    expect(() => simulateFundPanel(8, bgParams())).toThrow(RangeError);
  });
});

// The panel of the chapter: 2,000 funds over 35 years, seed 1.
const panel: FundPanel = simulateFundPanel(1, monthly);
const estimated = panelValueAdded(panel);

describe('panelValueAdded', () => {
  it('is valueAdded against benchmarkReturns over each fund\'s life, for funds of at least 12 months', () => {
    const short = panel.funds.filter((f) => f.gross.length < 12).length;
    expect(estimated.length).toBe(panel.funds.length - short);
    const { fund: i, valueAdded: V, netAbnormal } = estimated[17];
    const fund = panel.funds[i];
    const index = panel.indexReturns.map((series) => series.slice(fund.open, fund.open + fund.gross.length));
    const { benchmark } = benchmarkReturns(fund.gross, index);
    expect(V).toEqual(valueAdded(fund.sizePrev, fund.gross, benchmark));
    netAbnormal.forEach((e, t) => expect(e).toBe(fund.net[t] - benchmark[t]));
  });

  it('on 2,000 Berk–Green funds: pooled net alpha is zero and value added is the fee income, within three standard errors', () => {
    // Time-weighted (eq. 9): E_t[R^n_{t+1}] = 0 makes the pooled sum of q R^n and of R^n a stopped martingale with mean
    // zero. The equal-weighted mean (eq. 8) is not zero: a fund that closes after a few bad months has a short, bad
    // average, which counts as much as a long one.
    const net = averageSkill(estimated.map((e) => e.netAbnormal), 'time');
    expect(Math.abs(net.mean)).toBeLessThan(3 * net.standardError);
    const value = averageSkill(estimated.map((e) => e.valueAdded), 'time');
    const fees = averageSkill(estimated.map((e) => panel.funds[e.fund].sizePrev.map((q, t) => q * panel.funds[e.fund].fee[t])), 'time');
    expect(value.mean).toBeGreaterThan(0);
    expect(Math.abs(value.mean - fees.mean)).toBeLessThan(3 * value.standardError);
    expect(averageSkill(estimated.map((e) => e.netAbnormal), 'equal').mean).toBeLessThan(0);
  });

  it('pins the panel\'s value added for Chapter 56 (Table 3, pdf p. 18)', () => {
    const series = estimated.map((e) => e.valueAdded);
    const equal = averageSkill(series, 'equal');
    const time = averageSkill(series, 'time');
    // 1,952 funds have the 12 months a benchmark needs. Ŝ_ew = $8,720 and Ŝ_tw = $57,066 a month; 923 funds (47.28%)
    // have Ŝ_i < 0. Berk & van Binsbergen's Table 3 (theirs): $140,000, $270,000 and 57.01%.
    expect(equal.funds).toBe(1952);
    expect(equal.mean).toBeCloseTo(0.008720008800075571, 12);
    expect(time.mean).toBeCloseTo(0.0570661915983663, 12);
    expect(equal.shareBelowZero).toBe(923 / 1952);
  });
});

describe('persistenceSort', () => {
  it('matches the procedure of pdf p. 19 written out with ols on a small panel', () => {
    // Four funds open at month 0 on one index fund; 60 months; h = 24 gives one sort date, t = 36.
    const months = 60;
    const index = draws(31, months, 0.006, 0.045);
    const small: FundPanel = {
      months,
      indexStarts: [0],
      indexReturns: [index],
      funds: [0.004, 0.001, -0.001, 0.002].map((a, i) => {
        const shock = draws(40 + i, months, 0, 0.02);
        const gross = index.map((r, t) => a + (0.8 + 0.1 * i) * r + shock[t]);
        const sizePrev = draws(50 + i, months, 100 * (i + 1), 5);
        return {
          alpha: a, open: 0, closingMonth: null, exposure: [0.8 + 0.1 * i], sizePrev, gross,
          net: gross.map((r) => r - 0.001), fee: gross.map(() => 0.001), benchmark: index.map((r) => (0.8 + 0.1 * i) * r),
          valueAdded: gross.map(() => 0),
        };
      }),
    };
    const result = persistenceSort(small, { horizon: 24, groups: 2, dropMonths: 3 });
    expect(result.sortDates).toEqual([36]);
    const V = (fund: FundPanel['funds'][number], from: number, to: number) => {
      const slope = ols(fund.gross.slice(from, to), [index.slice(from, to)]).coefficients[1];
      return fund.sizePrev.slice(from, to).map((q, s) => q * (fund.gross[from + s] - slope * index[from + s]));
    };
    const ranked = small.funds.map((fund) => ({ fund, signal: skillRatio(V(fund, 0, 36)) })).sort((x, y) => x.signal - y.signal);
    const groups = [ranked.slice(0, 2), ranked.slice(2)].map((members) => {
      const window = members.map(({ fund }) => V(fund, 36, 60).slice(3));
      return window[0].map((_, s) => (window[0][s] + window[1][s]) / 2);
    });
    groups.forEach((monthlyAverage, g) => {
      expect(result.deciles[g].months).toBe(21);
      expect(result.deciles[g].mean).toBeCloseTo(sum(monthlyAverage) / 21, 12);
      expect(result.deciles[g].standardError).toBeCloseTo(meanStandardError(monthlyAverage), 12);
    });
    const wins = groups[1].filter((top, s) => top > groups[0][s]).length;
    expect(result.topBeatsBottom).toBeCloseTo(wins / 21, 14);
  });

  const horizons = [3, 4, 5, 6, 7, 8, 9, 10];
  const sorts = horizons.map((years) => persistenceSort(panel, { horizon: 12 * years }));

  it('finds positive out-of-sample value added in the top decile at every horizon from 3 to 10 years (Figure 2, Table 4)', () => {
    sorts.forEach((sort) => {
      expect(sort.deciles[9].mean).toBeGreaterThan(0);
      expect(sort.deciles[9].mean).toBeGreaterThan(sort.deciles[0].mean);
    });
  });

  it('finds no spread in net alpha between the top and bottom deciles beyond three standard errors', () => {
    [3, 5, 10].forEach((years) => {
      const sort = persistenceSort(panel, { horizon: 12 * years, sortOn: 'netAlpha' });
      expect(Math.abs(sort.spread.mean)).toBeLessThan(3 * sort.spread.standardError);
    });
  });

  it('pins the top decile\'s value added at 3, 5 and 10 years for Chapter 56 (Table 4, pdf p. 21)', () => {
    const top = (years: number) => sorts[horizons.indexOf(years)].deciles[9].mean;
    // $119,835, $120,809 and $95,322 a month. Table 4 (theirs, Vanguard benchmark): $1.19, $2.32 and $2.38 million.
    expect(top(3)).toBeCloseTo(0.11983484388749074, 12);
    expect(top(5)).toBeCloseTo(0.12080938982257247, 12);
    expect(top(10)).toBeCloseTo(0.09532158927847788, 12);
  });
});
