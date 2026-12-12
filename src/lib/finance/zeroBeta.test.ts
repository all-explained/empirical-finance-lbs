import { describe, expect, it } from 'vitest';
import ebpJson from '../../data/series/fed-ebp-monthly.json';
import sizeBmJson from '../../data/series/ff25-size-bm-monthly.json';
import sizeBetaJson from '../../data/series/ff25-size-beta-monthly.json';
import industryJson from '../../data/series/ff30-industry-monthly.json';
import ff5Json from '../../data/series/ff5-monthly.json';
import unrateJson from '../../data/series/fred-unrate-monthly.json';
import goyalWelchJson from '../../data/series/goyal-welch-monthly.json';
import type { Series } from '../data/series';
import { inverse, matMul, transpose } from '../math/linalg';
import { normalRng } from '../math/rng';
import { sampleMeans } from './portfolio';
import { timeSeriesRegressions } from './timeSeriesTests';
import {
  conditionalZeroBeta, crossSectionalZeroBeta, DI_TELLA_SAMPLE, DI_TELLA_TABLE_1, shrinkCovariance,
  simulateZeroBetaEconomy, smlWithIntercept, zeroBetaPanel, zeroBetaWeights, type ZeroBetaData,
} from './zeroBeta';

const DATA: ZeroBetaData = {
  ff5: ff5Json as unknown as Series<'ff5-monthly'>,
  sizeBeta: sizeBetaJson as unknown as Series<'ff25-size-beta-monthly'>,
  sizeBm: sizeBmJson as unknown as Series<'ff25-size-bm-monthly'>,
  industry: industryJson as unknown as Series<'ff30-industry-monthly'>,
  goyalWelch: goyalWelchJson as unknown as Series<'goyal-welch-monthly'>,
  ebp: ebpJson as unknown as Series<'fed-ebp-monthly'>,
  unemployment: unrateJson as unknown as Series<'fred-unrate-monthly'>,
};

function dot(x: readonly number[], y: readonly number[]): number {
  return x.reduce((sum, value, i) => sum + value * y[i], 0);
}

function quadratic(w: readonly number[], Sigma: readonly (readonly number[])[]): number {
  return dot(w, Sigma.map((row) => dot(row, w)));
}

// The seeded economy of the recovery tests: 12 assets, the market and one other factor, two instruments, 600 months.
// The bill is the first instrument; the zero-beta rate loads 1.5 on it and −0.5 on the second, with a mean of 0.8% a
// month against a 0.3% bill.
const PLANTED = [0.008, 1.5, -0.5];
const ECONOMY = simulateZeroBetaEconomy(20240218, { T: 600, N: 12, coefficients: PLANTED });

describe('shrinkCovariance', () => {
  // Four months of two assets with mean zero: S = diag(0.5, 2) with divisor T, m = 1.25, d² = 0.5625,
  // b̄² = (1/16) · 4 · 2.125 = 0.53125, so ρ = b̄²/d² = 17/18 and Σ* = diag(29/24, 31/24).
  const returns = [[1, 0], [-1, 0], [0, 2], [0, -2]];

  it('matches the Ledoit–Wolf (2004) intensity worked by hand', () => {
    const { covariance, intensity, scale } = shrinkCovariance(returns);
    expect(intensity).toBeCloseTo(17 / 18, 14);
    expect(scale).toBeCloseTo(1.25, 14);
    expect(covariance[0][0]).toBeCloseTo(29 / 24, 14);
    expect(covariance[1][1]).toBeCloseTo(31 / 24, 14);
    expect(covariance[0][1]).toBe(0);
  });

  it('returns the divisor-T sample covariance at intensity 0 and rejects intensities outside [0, 1]', () => {
    expect(shrinkCovariance(returns, { intensity: 0 }).covariance).toEqual([[0.5, 0], [0, 2]]);
    expect(() => shrinkCovariance(returns, { intensity: 1.5 })).toThrow(RangeError);
  });
});

describe('zeroBetaWeights', () => {
  it('matches eq. (15) worked by hand: Σ = I and β = (1, 2, 3)\' give w = (4/3, 1/3, −2/3)', () => {
    const w = zeroBetaWeights([[1], [2], [3]], [[1, 0, 0], [0, 1, 0], [0, 0, 1]]);
    [4 / 3, 1 / 3, -2 / 3].forEach((value, i) => expect(w[i]).toBeCloseTo(value, 14));
  });

  // Ten assets, two factors, a seeded covariance: a factor structure plus idiosyncratic variance.
  const z = normalRng(66);
  const beta = Array.from({ length: 10 }, (_, i) => [0.4 + 0.15 * i, z()]);
  const Sigma = beta.map((bi, i) => beta.map((bj, j) => (
    0.002 * bi[0] * bj[0] + 0.001 * bi[1] * bj[1] + (i === j ? 0.0009 : 0)
  )));
  const w = zeroBetaWeights(beta, Sigma);

  it('is fully invested with zero beta to every factor, to 1e-10', () => {
    expect(Math.abs(w.reduce((sum, value) => sum + value, 0) - 1)).toBeLessThan(1e-10);
    for (let k = 0; k < 2; k++) expect(Math.abs(dot(w, beta.map((row) => row[k])))).toBeLessThan(1e-10);
  });

  it('has the least variance among 200 seeded feasible zero-beta portfolios', () => {
    // w + (I − A(A'A)⁻¹A')v with A = [1 β] keeps both constraints for any v.
    const A = beta.map((row) => [1, ...row]);
    const projector = matMul(A, matMul(inverse(matMul(transpose(A), A)), transpose(A)));
    const best = quadratic(w, Sigma);
    for (let draw = 0; draw < 200; draw++) {
      const v = beta.map(() => 0.3 * z());
      const other = w.map((value, i) => value + v[i] - dot(projector[i], v));
      expect(Math.abs(dot(other, beta.map((row) => row[0])))).toBeLessThan(1e-10);
      expect(quadratic(other, Sigma)).toBeGreaterThanOrEqual(best);
    }
  });

  it('refuses a β whose span contains the vector of ones', () => {
    expect(() => zeroBetaWeights([[2], [2], [2]], [[1, 0, 0], [0, 1, 0], [0, 0, 1]])).toThrow(/span/);
  });
});

describe('simulateZeroBetaEconomy', () => {
  it('plants R⁰ = ϑ\'x above the bill, with market betas spread over [0.3, 1.7]', () => {
    const { panel, truth } = ECONOMY;
    expect(panel.returns).toHaveLength(600);
    expect(panel.returns[0]).toHaveLength(12);
    expect(truth.beta[0][0]).toBe(0.3);
    expect(truth.beta[11][0]).toBeCloseTo(1.7, 14);
    // R⁰_{t−1} = 0.008 + 1.5 (R^f_t − 0.003) − 0.5 x_{2,t−1}, exactly, month by month.
    panel.instruments.forEach((x, t) => {
      expect(truth.zeroBeta[t]).toBeCloseTo(0.008 + 1.5 * (x[0] - 0.003) - 0.5 * x[1], 15);
      expect(panel.riskFree[t]).toBe(x[0]);
    });
    const spread = truth.zeroBeta.map((r0, t) => r0 - panel.riskFree[t]);
    expect(sampleMeans(spread.map((s) => [s]))[0]).toBeGreaterThan(0.004);
    expect(simulateZeroBetaEconomy(20240218, { T: 600, N: 12, coefficients: PLANTED }).panel.returns[599])
      .toEqual(panel.returns[599]);
  });
});

describe('crossSectionalZeroBeta', () => {
  const { panel, truth } = ECONOMY;
  const factors = panel.market.map((m, t) => [m - panel.riskFree[t], ...panel.factors[t]]);
  const fit = crossSectionalZeroBeta(panel.returns, factors, { kind: 'raw', riskFree: panel.riskFree });

  it('recovers the planted mean zero-beta rate within three Shanken standard errors', () => {
    const planted = truth.zeroBeta.reduce((sum, value) => sum + value, 0) / truth.zeroBeta.length;
    expect(Math.abs(fit.zeroBeta - planted)).toBeLessThan(3 * fit.shankenSE);
    expect(fit.spread).toBeCloseTo(fit.zeroBeta - fit.riskFree, 15);
    expect(fit.shankenSE).toBeGreaterThan(fit.fmbSE * 0.9);
  });

  it('gives the intercept Shanken variance (1/T)[(X\'X)⁻¹X\'Σ_εX(X\'X)⁻¹]₀₀(1 + λ\'Σ_f⁻¹λ), X = [1 β]', () => {
    const ts = timeSeriesRegressions(panel.returns, factors);
    const X = ts.beta.map((row) => [1, ...row]);
    const A = matMul(inverse(matMul(transpose(X), X)), transpose(X));
    const core = matMul(matMul(A, ts.residualCovariance), transpose(A))[0][0];
    const c = dot(fit.lambda, inverse(ts.factorCovariance).map((row) => dot(row, fit.lambda)));
    expect(fit.shankenSE).toBeCloseTo(Math.sqrt((core * (1 + c)) / 600), 14);
  });

  it('gives the same R⁰ from raw and excess returns when the bill rate is constant', () => {
    const flat = simulateZeroBetaEconomy(7, { T: 300, N: 10, coefficients: [0.007] }).panel;
    const f = flat.market.map((m, t) => [m - flat.riskFree[t], ...flat.factors[t]]);
    const raw = crossSectionalZeroBeta(flat.returns, f, { kind: 'raw', riskFree: flat.riskFree });
    const excess = crossSectionalZeroBeta(
      flat.returns.map((row, t) => row.map((r) => r - flat.riskFree[t])), f, { kind: 'excess', riskFree: flat.riskFree },
    );
    expect(excess.zeroBeta).toBeCloseTo(raw.zeroBeta, 14);
    expect(excess.shankenSE).toBeCloseTo(raw.shankenSE, 14);
    expect(raw.riskFree).toBeCloseTo(0.003, 15);
  });
});

describe('conditionalZeroBeta on the seeded economy', () => {
  const fit = conditionalZeroBeta(ECONOMY.panel);

  it('recovers the planted slopes within three GMM standard errors', () => {
    expect(fit.converged).toBe(true);
    PLANTED.slice(1).forEach((value, l) => {
      expect(Math.abs(fit.coefficients[l + 1] - value)).toBeLessThan(3 * fit.se[l + 1]);
    });
    const planted = ECONOMY.truth.zeroBeta.reduce((sum, value) => sum + value, 0) / 600;
    expect(Math.abs(fit.coefficients[0] - planted)).toBeLessThan(3 * fit.se[0]);
  });

  it('satisfies every moment of the full system at the fixed point, to 1e-8', () => {
    expect(fit.moments).toHaveLength(12 * 3 + 3);
    expect(Math.max(...fit.moments.map(Math.abs))).toBeLessThan(1e-8);
  });

  it('collapses to the mean return of the unconditional zero-beta portfolio when x is only a constant', () => {
    const panel = { ...ECONOMY.panel, instruments: ECONOMY.panel.instruments.map(() => []), instrumentNames: [] };
    const constant = conditionalZeroBeta(panel);
    // A constant R⁰ moves neither the betas nor the covariance, so w⁰ comes from the raw returns.
    const betas = timeSeriesRegressions(panel.returns, panel.market.map((m, t) => [m, ...panel.factors[t]])).beta;
    const w = zeroBetaWeights(betas, shrinkCovariance(panel.returns).covariance);
    const meanReturn = panel.returns.reduce((sum, row) => sum + dot(w, row), 0) / 600;
    expect(constant.coefficients).toHaveLength(1);
    expect(constant.coefficients[0]).toBeCloseTo(meanReturn, 12);
    expect(constant.nominal.sd).toBe(0);
    expect(constant.wald.df).toBe(0);
  });
});

describe('smlWithIntercept', () => {
  it('puts the free intercept at the bill rate when the CAPM holds exactly', () => {
    // R_i = R^f + β_i(R_m − R^f) with R^f = 0.2% and R_m − R^f = (3, −1, 2, 0)%: betas 0.5, 1, 1.5 and means
    // 0.2% + 1% · β_i, so the line is 0.002 + 0.01 β.
    const marketExcess = [0.03, -0.01, 0.02, 0];
    const riskFree = [0.002, 0.002, 0.002, 0.002];
    const returns = marketExcess.map((m) => [0.5, 1, 1.5].map((b) => 0.002 + b * m));
    const sml = smlWithIntercept(returns, marketExcess.map((m) => m + 0.002), riskFree);
    [0.5, 1, 1.5].forEach((b, i) => expect(sml.beta[i]).toBeCloseTo(b, 14));
    expect(sml.intercept).toBeCloseTo(0.002, 14);
    expect(sml.slope).toBeCloseTo(0.01, 14);
    expect(sml.riskFree).toBeCloseTo(0.002, 15);
  });
});

describe('zeroBetaPanel', () => {
  const panel = zeroBetaPanel(DATA);

  it('builds the paper\'s 574 months with 80 test assets, six factors besides the market and five instruments', () => {
    expect(panel.dates[0]).toBe('1973-03-01');
    expect(panel.dates.at(-1)).toBe('2020-12-01');
    expect(panel.dates).toHaveLength(574);
    expect(panel.returns[0]).toHaveLength(80);
    expect(panel.factorNames).toEqual(['SMB', 'HML', 'RMW', 'CMA', 'TERM', 'DEF']);
    expect(panel.instrumentNames).toEqual(['bill', 'unemployment', 'ebp', 'term', 'inflation']);
  });

  it('reads March 1973 from the source cells, with instruments from February 1973', () => {
    // ff5 1973-03: Mkt-RF −1.30, SMB −2.29, RF 0.46 (percent). Goyal–Welch 1973-02: tbl 0.0560, lty 0.0688;
    // 1973-03: ltr 0.0082, corpr 0.0045, Rfree 0.0046, infl 0.00932401. EBP 1973-02: −0.05588 pp; UNRATE 5.0%.
    // The mean of infl from 1972-03 to 1973-02 is 0.0031735283.
    expect(panel.returns[0][0]).toBeCloseTo(-0.013641, 14);
    expect(panel.names[0]).toBe('SMALL-LoBETA');
    expect(panel.names.at(-1)).toBe('Other');
    expect(panel.market[0]).toBeCloseTo(-0.0084, 14);
    expect(panel.riskFree[0]).toBeCloseTo(0.0046, 14);
    expect(panel.factors[0][0]).toBeCloseTo(-0.0229, 14);
    expect(panel.factors[0][4]).toBeCloseTo(0.0082 - 0.0046, 14);
    expect(panel.factors[0][5]).toBeCloseTo(0.0045 - 0.0082, 14);
    expect(panel.instruments[0][0]).toBeCloseTo(0.056 / 12, 14);
    expect(panel.instruments[0][1]).toBeCloseTo(0.05, 14);
    expect(panel.instruments[0][2]).toBeCloseTo(-0.0005588315149273337, 14);
    expect(panel.instruments[0][3]).toBeCloseTo(0.0688 - 0.056, 14);
    expect(panel.instruments[0][4]).toBeCloseTo(0.0031735283333, 12);
    expect(panel.inflation[0]).toBeCloseTo(0.00932401, 14);
  });
});

// Values for Chapter 66, each on a named sample of return months, 1973-03 to 2020-12 (DI_TELLA_SAMPLE).
describe('Chapter 66 values on real data', () => {
  const sizeBeta = zeroBetaPanel(DATA, { ...DI_TELLA_SAMPLE, assets: ['size-beta'] });

  it('pins the CAPM zero-beta rate of the 25 size–beta portfolios (Fama–MacBeth and Shanken)', () => {
    const market = sizeBeta.market.map((m, t) => [m - sizeBeta.riskFree[t]]);
    const fit = crossSectionalZeroBeta(sizeBeta.returns, market, { kind: 'raw', riskFree: sizeBeta.riskFree });
    expect(fit.zeroBeta).toBeCloseTo(0.01092481, 7);
    expect(fit.fmbSE).toBeCloseTo(0.001840373, 7);
    expect(fit.shankenSE).toBeCloseTo(0.001840578, 7);
    expect(fit.spread).toBeCloseTo(0.007221147, 7);
    expect(fit.lambda[0]).toBeCloseTo(0.0006874837, 7);
  });

  it('pins the SMLPlot line with a free intercept on the 25 size–beta portfolios', () => {
    const sml = smlWithIntercept(sizeBeta.returns, sizeBeta.market, sizeBeta.riskFree);
    expect(sml.intercept).toBeCloseTo(0.01092104, 7);
    expect(sml.slope).toBeCloseTo(0.0006874837, 7);
    expect(sml.riskFree).toBeCloseTo(0.003703659, 7);
    expect(Math.min(...sml.beta)).toBeCloseTo(0.64814, 4);
    expect(Math.max(...sml.beta)).toBeCloseTo(1.5246, 4);
  });

  // The paper's specification on public data: 80 portfolios, FF5 and two bond factors, five instruments.
  const fit = conditionalZeroBeta(zeroBetaPanel(DATA));
  const [constant, bill, unemployment, ebp, term, inflation] = fit.coefficients;

  it('has Table 1\'s signs: a bill slope above 1, a negative EBP slope and a positive mean spread', () => {
    expect(fit.converged).toBe(true);
    expect(bill).toBeGreaterThan(1);
    expect(ebp).toBeLessThan(0);
    expect(fit.spread.mean).toBeGreaterThan(0);
    // The slopes are in Table 1's units (constant aside); each lies within two of our standard errors of theirs.
    [DI_TELLA_TABLE_1.bill, DI_TELLA_TABLE_1.unemployment, DI_TELLA_TABLE_1.ebp, DI_TELLA_TABLE_1.term,
      DI_TELLA_TABLE_1.inflation].forEach((theirs, l) => {
      expect(Math.abs(fit.coefficients[l + 1] - theirs)).toBeLessThan(2 * fit.se[l + 1]);
    });
    expect(Math.abs(100 * constant - DI_TELLA_TABLE_1.constant)).toBeLessThan(2 * 100 * fit.se[0]);
  });

  it('pins ϑ, its standard errors, the rate, the spread and the Sharpe ratio', () => {
    expect(constant).toBeCloseTo(0.0107106, 7);
    expect(bill).toBeCloseTo(2.44991, 4);
    expect(unemployment).toBeCloseTo(0.0518162, 4);
    expect(ebp).toBeCloseTo(-0.511182, 4);
    expect(term).toBeCloseTo(0.0782262, 4);
    expect(inflation).toBeCloseTo(-2.27687, 4);
    [0.0013044, 0.79763, 0.13339, 0.32369, 0.13885, 1.0445].forEach((value, l) => {
      expect(fit.se[l]).toBeCloseTo(value, l === 0 ? 7 : 4);
    });
    expect(fit.wald.statistic).toBeCloseTo(13.1374, 3);
    expect(fit.shrinkage).toBeCloseTo(0.0113266, 6);
    expect(fit.annualised.nominal.mean).toBeCloseTo(0.128527, 5);
    expect(fit.annualised.nominal.sd).toBeCloseTo(0.0656507, 5);
    expect(fit.annualised.real.mean).toBeCloseTo(0.0906746, 5);
    expect(fit.annualised.real.sd).toBeCloseTo(0.0683939, 5);
    expect(fit.annualised.spread.mean).toBeCloseTo(0.0840829, 5);
    expect(fit.annualised.spread.sd).toBeCloseTo(0.0584652, 5);
    expect(fit.annualised.inflation).toBeCloseTo(0.0378522, 5);
    expect(fit.annualised.sharpe).toBeCloseTo(0.871988, 4);
  });
});
