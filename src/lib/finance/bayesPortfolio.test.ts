import { describe, expect, it } from 'vitest';
import { race } from '../../components/plots/oosSample';
import { betweenDates, loadSeries } from '../data/series';
import { normalRng, mulberry32 } from '../math/rng';
import { pdf } from '../math/normal';
import { predictiveDistribution, trainingPrior, type NormalInverseGamma } from '../stats/bayes';
import {
  bayesianPredictiveRegression, estimationRiskWeights, horizonPredictive, iidPredictive, INVESTOR_SAMPLES, JKP_TRAINING,
  JKP_WEIGHT_CAPS, monthlyMarket, myopicWeight, powerUtilityWeight, realTimeInvestors, seededSampleLength,
  type ReturnBelief,
} from './bayesPortfolio';
import { expandingForecasts, oosR2 } from './outOfSample';
import { arithmeticMean, ff3MarketReturns, sampleVariance } from './returns';

const market = monthlyMarket(await loadSeries('goyal-welch-monthly'));
const run = bayesianPredictiveRegression({ kind: 'training' }, market);
const flat: NormalInverseGamma = { mean: [0], precision: [[0]], shape: 0, scale: 0 };

// A proper prior for the i.i.d. model: μ | σ² ~ N(0.4%, σ²/24), σ² ~ IG(3, 0.0075), so s₀ = 5% a month; and 60 seeded
// months of returns. The posterior has precision 24 + 60 = 84 and ν = 2(3 + 30) = 66, an even number of degrees.
const prior: NormalInverseGamma = { mean: [0.004], precision: [[24]], shape: 3, scale: 0.0075 };
const sixty = (() => {
  const z = normalRng(11);
  return Array.from({ length: 60 }, () => 0.006 + 0.045 * z());
})();

/**
 * n seeded k-month sums from the posterior: σ² = νs²/χ²_ν with χ²_ν = −2 Σ log U over ν/2 uniforms (ν even),
 * μ ~ N(μ̂, σ²V), then k monthly returns N(μ, σ²). Returns the sums.
 */
function posteriorSums(posterior: NormalInverseGamma, k: number, n: number, seed: number): number[] {
  const z = normalRng(seed);
  const u = mulberry32(seed + 1);
  const nu = 2 * posterior.shape;
  return Array.from({ length: n }, () => {
    let chi = 0;
    for (let i = 0; i < nu / 2; i++) chi -= 2 * Math.log(1 - u());
    const sigma2 = 2 * posterior.scale / chi;
    const mu = posterior.mean[0] + Math.sqrt(sigma2 / posterior.precision[0][0]) * z();
    let sum = 0;
    for (let i = 0; i < k; i++) sum += mu + Math.sqrt(sigma2) * z();
    return sum;
  });
}

/** Mean and variance of draws, with the standard errors of both: √(v/n) and √((m₄ − v²)/n). */
function moments(draws: number[]) {
  const n = draws.length;
  const mean = arithmeticMean(draws);
  const variance = draws.reduce((s, d) => s + (d - mean) ** 2, 0) / n;
  const m4 = draws.reduce((s, d) => s + (d - mean) ** 4, 0) / n;
  return { mean, variance, meanSe: Math.sqrt(variance / n), varianceSe: Math.sqrt((m4 - variance * variance) / n) };
}

const normal = (mean: number, scale: number): ReturnBelief => ({ mean, scale, degrees: Infinity, meanVariance: 0 });

describe('monthlyMarket', () => {
  it('builds eq. (14) and the dividend yield from the source row by hand', () => {
    // Source 1927-01: CRSP_SPvw = −0.00291, Rfree = 0.0025. Source 1926-12: D12 = 0.69, Index = 13.49.
    const jan = market.dates.indexOf('1927-01-01');
    expect(market.r[jan]).toBeCloseTo(Math.log(1 - 0.00291) - Math.log(1.0025), 15);
    expect(market.rf[jan]).toBeCloseTo(Math.log(1.0025), 15);
    expect(market.predictors.dp[jan - 1]).toBeCloseTo(Math.log(0.69) - Math.log(13.49), 15);
  });

  it('tracks the CRSP all-stock market of ff3-monthly, which JKP use, with correlation 0.9916 over 1927–2007', async () => {
    // JKP (pdf p. 12) use the CRSP NYSE–AMEX–NASDAQ value-weighted index; Mkt-RF + RF of ff3-monthly is that index.
    const ff = ff3MarketReturns(betweenDates(await loadSeries('ff3-monthly'), '1927-01-01', '2007-12-01'));
    const french = ff.market.map((m, i) => Math.log1p(m) - Math.log1p(ff.rf[i]));
    const ours = ff.dates.map((date) => market.r[market.dates.indexOf(date)]);
    const [a, b] = [arithmeticMean(ours), arithmeticMean(french)];
    const cov = ours.reduce((s, v, i) => s + (v - a) * (french[i] - b), 0);
    const corr = cov / Math.sqrt(ours.reduce((s, v) => s + (v - a) ** 2, 0) * french.reduce((s, v) => s + (v - b) ** 2, 0));
    expect(ours).toHaveLength(972);
    expect(corr).toBeCloseTo(0.99158, 5);
    // Mean monthly log excess returns 0.4995% (S&P 500) and 0.4944% (all stocks).
    expect(a).toBeCloseTo(0.004995, 6);
    expect(b).toBeCloseTo(0.004944, 6);
  });
});

describe('iidPredictive', () => {
  const result = iidPredictive(prior, sixty);

  it('matches a seeded Monte Carlo over the posterior within three standard errors', () => {
    const mc = moments(posteriorSums(result.posterior, 1, 200_000, 3));
    expect(Math.abs(mc.mean - result.mean)).toBeLessThan(3 * mc.meanSe);
    expect(Math.abs(mc.variance - result.variance)).toBeLessThan(3 * mc.varianceSe);
  });

  it('exceeds the plug-in variance by the closed-form factor (1 + V_T) ν_T/(ν_T − 2) = (1 + 1/84) 66/64', () => {
    expect(result.posterior.precision[0][0]).toBe(84);
    expect(result.predictive.degrees).toBe(66);
    expect(result.variance / result.plugIn.scale ** 2).toBeCloseTo((1 + 1 / 84) * 66 / 64, 12);
    expect(result.plugIn).toMatchObject({ mean: result.mean, degrees: Infinity, meanVariance: 0 });
  });
});

describe('horizonPredictive', () => {
  const posterior = iidPredictive(prior, sixty).posterior;

  it.each([1, 12, 120])('matches a seeded Monte Carlo of %i-month sums within three standard errors', (k) => {
    const h = horizonPredictive(prior, sixty, k);
    const mc = moments(posteriorSums(posterior, k, 40_000, 100 + k));
    expect(Math.abs(mc.mean - h.mean)).toBeLessThan(3 * mc.meanSe);
    expect(Math.abs(mc.variance - h.variance)).toBeLessThan(3 * mc.varianceSe);
  });

  it('raises the variance per month by (1 + kV_T) while the plug-in stays at s_T²', () => {
    const [one, ten] = [horizonPredictive(prior, sixty, 1), horizonPredictive(prior, sixty, 120)];
    const s2 = posterior.scale / posterior.shape;
    // (1 + 120/84)/(1 + 1/84) = 204/85.
    expect(ten.perMonthVariance / one.perMonthVariance).toBeCloseTo(204 / 85, 12);
    expect(one.perMonthVariance).toBeCloseTo(s2 * (1 + 1 / 84) * 66 / 64, 15);
    expect(ten.plugIn.perMonthVariance).toBeCloseTo(s2, 15);
    expect(one.plugIn.perMonthVariance).toBeCloseTo(s2, 15);
    expect(ten.mean).toBeCloseTo(120 * one.mean, 14);
  });
});

describe('myopicWeight', () => {
  it('is E[R^e]/(γ Var(R^e)): 0.005/(4 · 0.0025) = 0.5', () => {
    expect(myopicWeight({ mean: 0.005, variance: 0.0025 }, 4)).toBeCloseTo(0.5, 15);
  });

  it("clips to JKP's caps of −2 and +3, or to given bounds", () => {
    expect(myopicWeight({ mean: 0.05, variance: 0.0025 }, 4)).toBe(3);
    expect(myopicWeight({ mean: -0.05, variance: 0.0025 }, 4)).toBe(-2);
    expect(myopicWeight({ mean: 0.05, variance: 0.0025 }, 4, [0, 1.5])).toBe(1.5);
  });
});

describe('powerUtilityWeight', () => {
  it('equals the myopic weight on the simple-return moments to 1e-3 for a normal with small variance', () => {
    // r ~ N(0.02%, 1%²): R^e = e^r − 1 has mean e^{μ + σ²/2} − 1 and variance e^{2μ + σ²}(e^{σ²} − 1); myopic 0.6247.
    const [mu, sd] = [0.0002, 0.01];
    for (const gamma of [2, 4, 8]) {
      const moments = { mean: Math.exp(mu + sd * sd / 2) - 1, variance: Math.exp(2 * mu + sd * sd) * Math.expm1(sd * sd) };
      expect(Math.abs(powerUtilityWeight(normal(mu, sd), gamma) - myopicWeight(moments, gamma))).toBeLessThan(1e-3);
    }
  });

  it('handles γ = 1 as log utility: the argmax of E[log W] by a fine Riemann sum on ±8σ', () => {
    const [mu, sd] = [0.004, 0.05];
    const expectedLog = (w: number) => {
      let sum = 0;
      for (let z = -8; z <= 8; z += 1e-3) sum += pdf(z) * Math.log(1 + w * Math.expm1(mu + sd * z)) * 1e-3;
      return sum;
    };
    // Golden-section search on the concave E[log W].
    let [a, b] = [0, 3];
    const g = (Math.sqrt(5) - 1) / 2;
    while (b - a > 1e-6) {
      const [c, d] = [b - g * (b - a), a + g * (b - a)];
      if (expectedLog(c) > expectedLog(d)) b = d; else a = c;
    }
    expect(powerUtilityWeight(normal(mu, sd), 1)).toBeCloseTo((a + b) / 2, 4);
    // Near the Merton weight (μ + σ²/2)/σ² = 2.1.
    expect(powerUtilityWeight(normal(mu, sd), 1)).toBeCloseTo(2.1, 1);
  });

  it('respects the caps', () => {
    expect(powerUtilityWeight(normal(0.05, 0.04), 4)).toBe(JKP_WEIGHT_CAPS[1]);
    expect(powerUtilityWeight(normal(-0.05, 0.04), 4)).toBe(JKP_WEIGHT_CAPS[0]);
    expect(powerUtilityWeight(normal(0.05, 0.04), 4, 1, [0, 1])).toBe(1);
    // σ = 10%: the lowest node, about −7.6σ, loses 53%, so any w above about 1.9 can go bankrupt at that node.
    expect(() => powerUtilityWeight(normal(0, 0.1), 4, 1, [5, 6])).toThrow(RangeError);
  });

  it('holds 1/(2γ) at a zero mean log return, whose simple return has mean σ²/2', () => {
    // Merton's weight (μ + σ²/2)/(γσ²) with μ = 0.
    expect(powerUtilityWeight(normal(0, 0.04), 4)).toBeCloseTo(0.125, 3);
  });

  it('with a flat prior and a long sample, the Bayesian weight tends to the plug-in weight', () => {
    const z = normalRng(5);
    const returns = Array.from({ length: 6000 }, () => 0.005 + 0.045 * z());
    const gaps = [60, 600, 6000].map((T) => {
      const { belief, plugIn } = iidPredictive(flat, returns.slice(0, T));
      return powerUtilityWeight(plugIn, 4) - powerUtilityWeight(belief, 4);
    });
    expect(gaps[0]).toBeGreaterThan(gaps[1]);
    expect(gaps[1]).toBeGreaterThan(gaps[2]);
    expect(gaps[2]).toBeGreaterThan(0);
    expect(gaps[2]).toBeLessThan(1e-3);
  });
});

describe('estimationRiskWeights', () => {
  // The last 10, 30 and 100 years of monthly log excess returns, flat prior, γ = 4, horizons 1, 12, 60 and 120 months.
  const grid = estimationRiskWeights(flat, market.r, 4, [1, 12, 60, 120], [120, 360, 1200]);

  it('pins the weights on the committed goyal-welch-monthly data (to 2025-12)', () => {
    const bayesian = [
      [1.3966532101845814, 1.2774955720858774, 0.96911329565163, 0.770925549140344],
      [0.9455044460388535, 0.9214710277414188, 0.8343592033479246, 0.7511902186902897],
      [0.6046788021313944, 0.6010477865424539, 0.585101546336865, 0.5653200662340588],
    ];
    const plugIn = [
      [1.4296279578092026, 1.4169123747827586, 1.1596562431851727, 1.093286874078223],
      [0.952421976474966, 0.9528587529505954, 0.954689387772764, 0.9568131228575274],
      [0.6058815057685247, 0.6066468314237822, 0.6094856116864562, 0.6122455537976316],
    ];
    grid.bayesian.forEach((row, i) => row.forEach((w, j) => expect(w).toBeCloseTo(bayesian[i][j], 8)));
    grid.plugIn.forEach((row, i) => row.forEach((w, j) => expect(w).toBeCloseTo(plugIn[i][j], 8)));
  });

  it('cuts the weight more at longer horizons and less with longer samples', () => {
    grid.bayesian.forEach((row, i) => {
      row.forEach((w, j) => expect(w).toBeLessThan(grid.plugIn[i][j]));
      row.slice(1).forEach((w, j) => expect(w).toBeLessThan(row[j]));
    });
    const relativeCut = grid.bayesian.map((row, i) => 1 - row[3] / grid.plugIn[i][3]);
    expect(relativeCut[0]).toBeGreaterThan(relativeCut[1]);
    expect(relativeCut[1]).toBeGreaterThan(relativeCut[2]);
  });

  it('uses the last T months: a cell equals powerUtilityWeight of iidPredictive on them', () => {
    const { belief } = iidPredictive(flat, market.r.slice(-360));
    expect(grid.bayesian[1][2]).toBe(powerUtilityWeight(belief, 4, 60));
  });
});

describe('bayesianPredictiveRegression', () => {
  // The data from 1926-12, whose dp forecasts the first training return of 1927-01.
  const start = market.dates.indexOf('1926-12-01');
  const r = market.r.slice(start);
  const x = market.predictors.dp.slice(start) as number[];

  it('with a near-flat prior, forecasts as the expanding OLS of expandingForecasts to 1e-6', () => {
    const vague = bayesianPredictiveRegression({ kind: 'vague', precision: 1e-10 }, market);
    const ols = expandingForecasts(r, x, { minWindow: 36 });
    expect(vague.forecast).toHaveLength(ols.forecast.length);
    vague.forecast.forEach((f, i) => expect(Math.abs(f - ols.forecast[i])).toBeLessThan(1e-6));
    // The training prior is the flat prior updated on 1927–1929, so its posterior mean is OLS on all data too.
    run.forecast.forEach((f, i) => expect(Math.abs(f - ols.forecast[i])).toBeLessThan(1e-10));
    expect(run.ols).toEqual(ols.forecast);
  });

  it('trains on 1927–1929 and makes its first forecast for 1930-01 with the training posterior', () => {
    expect(run.training).toEqual(JKP_TRAINING);
    expect(run.dates[0]).toBe('1930-01-01');
    expect(run.dates.at(-1)).toBe('2025-12-01');
    const X = x.slice(0, 36).map((value) => [1, value]);
    const first = predictiveDistribution(trainingPrior(X, r.slice(1, 37)), [1, x[36]]);
    expect(run.predictive[0].location).toBeCloseTo(first.location, 14);
    expect(run.predictive[0].scale).toBeCloseTo(first.scale, 14);
    expect(run.predictive[0].degrees).toBe(34);
    // The CV-CM benchmark is the mean of the returns since 1927-01, like expandingForecasts' benchmark.
    expect(run.benchmark[0]).toBeCloseTo(arithmeticMean(r.slice(1, 37)), 14);
    expect(run.variance[0]).toBeCloseTo(sampleVariance(r.slice(1, 37)), 14);
  });

  it("gives each investor's belief the one-month predictive t", () => {
    const b = run.beliefs.bayesian[500];
    expect(b.mean).toBeCloseTo(run.predictive[500].location, 14);
    expect(b.scale * Math.sqrt(1 + b.meanVariance)).toBeCloseTo(run.predictive[500].scale, 14);
    expect(run.beliefs.ols[500]).toMatchObject({ mean: run.ols[500], degrees: Infinity, meanVariance: 0 });
  });

  it('pins the posterior mean and 99% interval of the slope on dp at the end of each preset', () => {
    const at = (date: string) => run.slope[run.dates.indexOf(date)];
    const jkp = at(INVESTOR_SAMPLES.jkp.end!);
    expect(jkp.mean).toBeCloseTo(0.006065270387877202, 10);
    expect(jkp.lower).toBeCloseTo(-0.004111444945850562, 10);
    expect(jkp.upper).toBeCloseTo(0.016241985721604964, 10);
    const full = at('2025-12-01');
    expect(full.mean).toBeCloseTo(0.003221988095416425, 10);
    expect(full.lower).toBeCloseTo(-0.004947503132246265, 10);
    expect(full.upper).toBeCloseTo(0.011391479323079115, 10);
  });

  it("races in Chapter 13's OOSRace like any predictor: R²_OS against the Bayesian mean is −2.42%", () => {
    const result = race(run, 1930, 'monthly');
    expect(result.r2).toBeCloseTo(oosR2(run.actual, run.forecast, run.benchmark), 14);
    expect(result.r2).toBeCloseTo(-0.02417842510752788, 10);
    expect(result.gain.at(-1)).toBeCloseTo(-0.08007172288470209, 10);
  });
});

describe('realTimeInvestors', () => {
  const jkp = realTimeInvestors(run, 4, { sample: 'jkp' });
  const full = realTimeInvestors(run, 4, { sample: 'full' });

  it("pins CE yields (% a year) and monthly Sharpe ratios at γ = 4, one month, on JKP's sample 1930–2007", () => {
    expect(jkp.dates).toHaveLength(936);
    // [ceYield, powerCeYield, sharpe]: CV, CV-OLS, CV-CM.
    const pinned = [
      [jkp.bayesian, 3.5302772525490242, 3.266508683507663, 0.039993087567594864],
      [jkp.ols, 2.6947738359277005, 1.1766199741128247, 0.029141950324137092],
      [jkp.constantMean, 5.026824911502629, 4.979801308903742, 0.09686454840234951],
    ] as const;
    for (const [p, ce, power, sharpe] of pinned) {
      expect(p.ceYield).toBeCloseTo(ce, 8);
      expect(p.powerCeYield).toBeCloseTo(power, 8);
      expect(p.sharpe).toBeCloseTo(sharpe, 10);
    }
  });

  it('pins the same on the full committed sample 1930–2025', () => {
    expect(full.dates).toHaveLength(1152);
    const pinned = [
      [full.bayesian, 3.62388565283531, 3.4088591195746254, 0.05826896040059021],
      [full.ols, 2.946095791583963, 1.7099363795785472, 0.04461105300961884],
      [full.constantMean, 5.130827693844424, 5.089639932697132, 0.11867433501930752],
    ] as const;
    for (const [p, ce, power, sharpe] of pinned) {
      expect(p.ceYield).toBeCloseTo(ce, 8);
      expect(p.powerCeYield).toBeCloseTo(power, 8);
      expect(p.sharpe).toBeCloseTo(sharpe, 10);
    }
  });

  it('computes the CE yields and the Sharpe ratio by their formulas', () => {
    const keep = jkp.dates.map((date) => run.dates.indexOf(date));
    const rf = keep.map((i) => Math.expm1(run.riskFree[i]));
    const { weights, returns } = jkp.bayesian;
    returns.forEach((p, j) => expect(p).toBeCloseTo(weights[j] * (Math.exp(run.riskFree[keep[j]] + run.actual[keep[j]]) - Math.exp(run.riskFree[keep[j]])), 15));
    expect(jkp.bayesian.ceYield).toBeCloseTo(1200 * (arithmeticMean(rf) + arithmeticMean(returns) - 2 * sampleVariance(returns)), 10);
    const gross = returns.map((p, j) => 1 + rf[j] + p);
    expect(jkp.bayesian.powerCeYield).toBeCloseTo(1200 * (arithmeticMean(gross.map((g) => g ** -3)) ** (-1 / 3) - 1), 10);
    expect(jkp.bayesian.sharpe).toBeCloseTo(arithmeticMean(returns) / Math.sqrt(sampleVariance(returns)), 14);
  });

  it("keeps every weight inside JKP's caps, and the full sample starts with JKP's", () => {
    for (const p of [full.bayesian, full.ols, full.constantMean]) {
      expect(Math.min(...p.weights)).toBeGreaterThanOrEqual(-2);
      expect(Math.max(...p.weights)).toBeLessThanOrEqual(3);
    }
    expect(full.bayesian.weights.slice(0, 936)).toEqual(jkp.bayesian.weights);
  });
});

describe('seededSampleLength', () => {
  const world = { mean: 0.005, sd: 0.045, gamma: 4 };
  const path = seededSampleLength(2, world, 1200);

  it('draws mean + sd·z from normalRng(seed)', () => {
    const z = normalRng(2);
    path.returns.slice(0, 5).forEach((r) => expect(r).toBe(0.005 + 0.045 * z()));
    expect(path.sampleLengths[0]).toBe(12);
    expect(path.sampleLengths.at(-1)).toBe(1200);
  });

  it('gives the true weight of the known N(μ, σ²): the myopic weight on simple-return moments to 0.01', () => {
    const moments = {
      mean: Math.exp(world.mean + world.sd ** 2 / 2) - 1,
      variance: Math.exp(2 * world.mean + world.sd ** 2) * Math.expm1(world.sd ** 2),
    };
    expect(Math.abs(path.trueWeight - myopicWeight(moments, 4))).toBeLessThan(0.01);
  });

  it('makes the Bayesian and plug-in weights converge to each other and to the truth as the sample grows', () => {
    const gap = (i: number) => Math.abs(path.plugIn[i] - path.bayesian[i]);
    expect(gap(0)).toBeGreaterThan(0.05);
    expect(gap(path.bayesian.length - 1)).toBeLessThan(2e-3);
    // Sampling error of the plug-in weight μ̂/(γσ²) after T = 1200 months: (σ/√T)/(γσ²).
    const se = world.sd / Math.sqrt(1200) / (4 * world.sd ** 2);
    expect(Math.abs(path.plugIn.at(-1)! - path.trueWeight)).toBeLessThan(3 * se);
  });
});
