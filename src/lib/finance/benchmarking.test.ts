import { describe, expect, it } from 'vitest';
import { bandwidthPath, fuzzyRD } from '../stats/rd';
import {
  benchmarkedDemand, benchmarkEquilibrium, benchmarkExample, indexCutoffDefaults, indexWeights, priceEffectOfInclusion,
  simulateIndexCutoff, type BenchmarkEconomy,
} from './benchmarking';
import { tangencyWeights } from './portfolio';

const mu = [0.05, 0.08];
const Sigma = [[0.04, 0.01], [0.01, 0.09]];

function objective(theta: number[], gamma: number, c: number, wB: number[]): number {
  const active = theta.map((value, i) => value - c * wB[i]);
  const variance = active.reduce((sum, a, i) => sum + a * Sigma[i].reduce((inner, s, j) => inner + s * active[j], 0), 0);
  return theta.reduce((sum, value, i) => sum + value * mu[i], 0) - gamma / 2 * variance;
}

describe('benchmarkedDemand', () => {
  it('with c_B = 0 equals the mean–variance weight (1/γ)Σ⁻¹μ = (37, 27)/105 by hand, to 1e-12', () => {
    // Σ⁻¹ = [[0.09, −0.01], [−0.01, 0.04]] / 0.0035, so Σ⁻¹μ = (0.0037, 0.0027)/0.0035 and γ = 3.
    const { theta, meanVariance, hedge } = benchmarkedDemand(mu, Sigma, 3, 0, [0.6, 0.4]);
    expect(theta[0]).toBeCloseTo(37 / 105, 12);
    expect(theta[1]).toBeCloseTo(27 / 105, 12);
    expect(meanVariance).toEqual(theta);
    expect(hedge).toEqual([0, 0]);
    const tangency = tangencyWeights(mu, Sigma);
    theta.forEach((value, i) => expect(value / (theta[0] + theta[1])).toBeCloseTo(tangency[i], 12));
  });

  it('adds c_B·w_B and maximises E[θ\'R] − (γ/2)Var((θ − c_B·w_B)\'R): every perturbation lowers it', () => {
    const wB = [0.6, 0.4];
    const { theta, meanVariance, hedge } = benchmarkedDemand(mu, Sigma, 3, 0.8, wB);
    expect(hedge[0]).toBeCloseTo(0.48, 14);
    expect(hedge[1]).toBeCloseTo(0.32, 14);
    theta.forEach((value, i) => expect(value).toBeCloseTo(meanVariance[i] + hedge[i], 14));
    // At the optimum the objective is c_B·w_B'μ + μ'Σ⁻¹μ/(2γ) = 0.8·0.062 + (0.05·0.0037 + 0.08·0.0027)/0.0035/6.
    const best = objective(theta, 3, 0.8, wB);
    expect(best).toBeCloseTo(0.8 * 0.062 + (0.05 * 0.0037 + 0.08 * 0.0027) / 0.0035 / 6, 12);
    for (const step of [[1e-3, 0], [-1e-3, 0], [0, 1e-3], [0, -1e-3], [1e-3, -1e-3]]) {
      expect(objective(theta.map((value, i) => value + step[i]), 3, 0.8, wB)).toBeLessThan(best);
    }
  });

  it('rejects a non-positive γ and mismatched weights', () => {
    expect(() => benchmarkedDemand(mu, Sigma, 0, 1, [0.5, 0.5])).toThrow(RangeError);
    expect(() => benchmarkedDemand(mu, Sigma, 3, 1, [1])).toThrow(RangeError);
  });
});

/** Four assets of different sizes with a one-factor payoff covariance; assets 0 and 2 are in the benchmark. */
const loading = [15, 6, 30, 10];
const ownVariance = [100, 64, 400, 144];
const economy: BenchmarkEconomy = {
  payoffMean: [105, 52, 210, 80],
  payoffCovariance: loading.map((li, i) => loading.map((lj, j) => li * lj + (i === j ? ownVariance[i] : 0))),
  supply: [2, 5, 1, 3],
  riskFree: 0.02,
  riskAversion: 4,
  wealth: 1500,
  benchmarkedShare: 0.3,
  tilt: 1,
  benchmark: [true, false, true, false],
};

describe('benchmarkEquilibrium', () => {
  it('clears every market: direct plus benchmarked holdings equal the supply, to 1e-10', () => {
    for (const benchmarkedShare of [0, 0.3, 0.7, 1]) {
      for (const tilt of [0, 0.5, 1]) {
        const eq = benchmarkEquilibrium({ ...economy, benchmarkedShare, tilt });
        eq.directHoldings.forEach((held, i) => expect(held + eq.managerHoldings[i]).toBeCloseTo(economy.supply[i], 10));
        const benchmarkValue = eq.prices[0] * 2 + eq.prices[2] * 1;
        expect(eq.hedgeFraction).toBeCloseTo(tilt * benchmarkedShare * 1500 / benchmarkValue, 12);
        expect(eq.benchmarkWeights[0] + eq.benchmarkWeights[2]).toBeCloseTo(1, 14);
        expect(eq.benchmarkWeights[1]).toBe(0);
      }
    }
  });

  it('reduces to the CAPM of Chapter 7 when the benchmarked share is zero', () => {
    const eq = benchmarkEquilibrium({ ...economy, benchmarkedShare: 0 });
    // Prices by hand: (1 + R^f)P = m − (γ/W)Vs.
    const Vs = economy.payoffCovariance.map((row) => row.reduce((sum, v, j) => sum + v * economy.supply[j], 0));
    eq.prices.forEach((price, i) => expect(price).toBeCloseTo((economy.payoffMean[i] - 4 / 1500 * Vs[i]) / 1.02, 10));
    const value = eq.prices.reduce((sum, price, i) => sum + price * economy.supply[i], 0);
    const market = eq.prices.map((price, i) => price * economy.supply[i] / value);
    tangencyWeights(eq.excessReturns, eq.returnCovariance).forEach((weight, i) => expect(weight).toBeCloseTo(market[i], 12));
    const covariances = eq.returnCovariance.map((row) => row.reduce((sum, s, j) => sum + s * market[j], 0));
    const marketVariance = covariances.reduce((sum, c, i) => sum + c * market[i], 0);
    const marketPremium = eq.excessReturns.reduce((sum, m, i) => sum + m * market[i], 0);
    eq.excessReturns.forEach((premium, i) => expect(premium).toBeCloseTo(covariances[i] / marketVariance * marketPremium, 12));
    expect(eq.hedgeFraction).toBe(0);
  });

  it('raises the price of a benchmark asset as the benchmarked share rises', () => {
    const prices = [0, 0.25, 0.5, 0.75, 1].map((benchmarkedShare) => benchmarkEquilibrium({ ...economy, benchmarkedShare }).prices);
    for (let k = 1; k < prices.length; k++) {
      expect(prices[k][0]).toBeGreaterThan(prices[k - 1][0]);
      expect(prices[k][2]).toBeGreaterThan(prices[k - 1][2]);
    }
  });

  it('rejects a share outside [0, 1] and benchmarked money with an empty benchmark', () => {
    expect(() => benchmarkEquilibrium({ ...economy, benchmarkedShare: 1.2 })).toThrow(RangeError);
    expect(() => benchmarkEquilibrium({ ...economy, benchmark: [false, false, false, false] })).toThrow(RangeError);
  });
});

describe('priceEffectOfInclusion', () => {
  it('is zero without benchmarked money or without a tilt', () => {
    for (const change of [{ benchmarkedShare: 0 }, { tilt: 0 }]) {
      const effect = priceEffectOfInclusion({ ...benchmarkExample, ...change }, 2);
      expect(effect.priceChange).toBe(0);
      expect(effect.expectedReturnChange).toBe(0);
    }
  });

  it('pins the chapter example: inclusion raises the price 0.67% at ω_B = 0.25 and 1.32% at ω_B = 0.5', () => {
    const quarter = priceEffectOfInclusion({ ...benchmarkExample, benchmarkedShare: 0.25 }, 2);
    const half = priceEffectOfInclusion({ ...benchmarkExample, benchmarkedShare: 0.5 }, 2);
    expect(quarter.priceChange).toBeCloseTo(0.006715227992777351, 12);
    expect(quarter.expectedReturnChange).toBeCloseTo(-0.007100151398252708, 12);
    expect(half.priceChange).toBeCloseTo(0.013176169166236207, 12);
    expect(half.expectedReturnChange).toBeCloseTo(-0.013729045194046385, 12);
    expect(quarter.priceIn / quarter.priceOut - 1).toBeCloseTo(quarter.priceChange, 14);
    expect(quarter.priceOut).toBeCloseTo(benchmarkEquilibrium(benchmarkExample).prices[2], 12);
  });

  it('rejects an asset index outside the economy', () => {
    expect(() => priceEffectOfInclusion(benchmarkExample, 3)).toThrow(RangeError);
  });
});

describe('indexWeights', () => {
  it('value-weights each index by hand: caps 5, 4 on top and 3, 2, 1 below', () => {
    const { caps, weights, index, jump, jumpRatio } = indexWeights([3, 5, 1, 4, 2], 2);
    expect(caps).toEqual([5, 4, 3, 2, 1]);
    expect(index).toEqual(['top', 'top', 'bottom', 'bottom', 'bottom']);
    [5 / 9, 4 / 9, 3 / 6, 2 / 6, 1 / 6].forEach((weight, i) => expect(weights[i]).toBeCloseTo(weight, 15));
    expect(jump).toBeCloseTo(1 / 2 - 4 / 9, 15);
    expect(jumpRatio).toBeCloseTo(9 / 8, 15);
  });

  it('sums to one in each index and pins the jump at the default cut-off: about 10.7 times', () => {
    const { capByRank } = simulateIndexCutoff(57);
    const { weights, index, jump, jumpRatio } = indexWeights(capByRank, 1000);
    for (const name of ['top', 'bottom'] as const) {
      expect(weights.reduce((sum, weight, i) => sum + (index[i] === name ? weight : 0), 0)).toBeCloseTo(1, 12);
    }
    expect(weights[999]).toBeCloseTo(0.00008993411472026712, 15);
    expect(weights[1000]).toBeCloseTo(0.0009604220272443659, 15);
    expect(jump).toBeCloseTo(0.0008704879125240988, 15);
    expect(jumpRatio).toBeCloseTo(10.67917363985493, 10);
  });

  it('rejects a cut-off outside the ranks', () => {
    expect(() => indexWeights([3, 2, 1], 3)).toThrow(RangeError);
  });
});

describe('simulateIndexCutoff', () => {
  it('is reproducible, keeps the window and matches its sample share and first stage within three standard errors', () => {
    const sample = simulateIndexCutoff(57);
    expect(simulateIndexCutoff(57)).toEqual(sample);
    expect(simulateIndexCutoff(58).june).not.toEqual(sample.june);
    expect(sample.switchRank).toBe(1000);
    expect(Math.min(...sample.rank)).toBeGreaterThanOrEqual(700);
    expect(Math.max(...sample.rank)).toBeLessThanOrEqual(1300);
    const slots = 17 * 601;
    expect(Math.abs(sample.rank.length / slots - 0.31)).toBeLessThan(3 * Math.sqrt(0.31 * 0.69 / slots));
    const share = (right: boolean) => {
      const members = sample.member.filter((_, i) => (sample.rank[i] > 1000) === right);
      return { mean: members.reduce((sum, m) => sum + m, 0) / members.length, n: members.length };
    };
    const right = share(true);
    const left = share(false);
    const se = Math.sqrt(right.mean * (1 - right.mean) / right.n + left.mean * (1 - left.mean) / left.n);
    expect(Math.abs(right.mean - left.mean - 0.785)).toBeLessThan(3 * se);
  });

  it('with banding moves the switch rank to the last rank within 2.5% of total cap of the 1000th stock', () => {
    const { switchRank, capByRank } = simulateIndexCutoff(57, { banding: true });
    expect(switchRank).toBe(1361);
    const total = capByRank.reduce((sum, cap) => sum + cap, 0);
    const fromBottom = (rank: number) => capByRank.slice(rank - 1).reduce((sum, cap) => sum + cap, 0) / total;
    expect(fromBottom(switchRank)).toBeGreaterThanOrEqual(fromBottom(1000) - 0.025);
    expect(fromBottom(switchRank + 1)).toBeLessThan(fromBottom(1000) - 0.025);
  });

  it('over 500 seeds, fuzzyRD at bandwidth 100 and order 1 recovers the planted 5% and rejects no May effect about 5% of the time', () => {
    const estimates: number[] = [];
    let rejections = 0;
    for (let seed = 1; seed <= 500; seed++) {
      const { rank, member, june, may } = simulateIndexCutoff(seed);
      estimates.push(fuzzyRD(rank, june, member, 1000, 100, 1).estimate);
      if (Math.abs(fuzzyRD(rank, may, member, 1000, 100, 1).tStat) > 1.959963984540054) rejections += 1;
    }
    const mean = estimates.reduce((sum, value) => sum + value, 0) / 500;
    const sd = Math.sqrt(estimates.reduce((sum, value) => sum + (value - mean) ** 2, 0) / 499);
    expect(Math.abs(mean - indexCutoffDefaults.effect)).toBeLessThan(3 * sd / Math.sqrt(500));
    expect(rejections / 500).toBeLessThan(0.05 + 3 * Math.sqrt(0.05 * 0.95 / 500));
  });

  it('pins the RD estimates of the default seed 57 at bandwidths 50, 100, 200 and 300 for orders 1 and 2', () => {
    const { rank, member, june, may } = simulateIndexCutoff(57);
    const grid = [50, 100, 200, 300];
    const pinned = {
      1: [[0.055109425965400576, 0.025282709591480948], [0.046354261549085424, 0.018412503405107517],
        [0.051896793648707855, 0.012772289645514343], [0.05120683525439791, 0.01059457939378599]],
      2: [[0.044004053060974754, 0.034829919705969166], [0.05834249364435892, 0.026973180971154226],
        [0.04103998147655722, 0.018964230177486375], [0.04415894003266027, 0.015689245672312002]],
    } as const;
    const mayPinned = { 1: [-0.01984220179404925, -0.006058283976656032, -0.018760579920690506, -0.009409614303178515],
      2: [-0.024807855516539884, -0.01415403880381314, -0.01109432050483367, -0.019964080016897933] } as const;
    for (const order of [1, 2] as const) {
      const path = bandwidthPath(rank, june, member, 1000, grid, order);
      const placebo = bandwidthPath(rank, may, member, 1000, grid, order);
      path.forEach((point, k) => {
        expect(point.estimate).toBeCloseTo(pinned[order][k][0], 12);
        expect(point.standardError).toBeCloseTo(pinned[order][k][1], 12);
        expect(placebo[k].estimate).toBeCloseTo(mayPinned[order][k], 12);
        expect(Math.abs(placebo[k].tStat)).toBeLessThan(1.96);
      });
      expect(path.map((point) => point.nobs)).toEqual([522, 1047, 2095, 3158]);
    }
  });
});
