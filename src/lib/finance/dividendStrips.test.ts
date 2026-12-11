import { describe, expect, test } from 'vitest';
import sh from '../../data/series/shiller-monthly.json';
import type { Series } from '../data/series';
import { symmetricEigen } from '../math/linalg';
import { normalRng } from '../math/rng';
import { shillerValuation } from '../../components/plots/persistenceSample';
import { blackScholes } from './optionBound';
import {
  INDEX_TRUNCATION, gormsenDefaults, gormsenLoadings, gormsenLogSdf, gormsenModel, gormsenStrips, gormsenVariant,
  lucasDefaults, lucasStrips, seededOptionChain, shillerCycle, shortTermAsset, shortTermAssetFromFutures,
  simulateGormsen, steepener, stripFromChain, stripStrategyReturns, termPremiumRegression, yieldSpreadRegression,
  type GormsenPath,
} from './dividendStrips';

const mean = (v: readonly number[]) => v.reduce((a, b) => a + b, 0) / v.length;
const sd = (v: readonly number[]) => {
  const mu = mean(v);
  return Math.sqrt(v.reduce((a, b) => a + (b - mu) ** 2, 0) / (v.length - 1));
};
const dot = (a: readonly number[], b: readonly number[]) => a.reduce((s, v, i) => s + v * b[i], 0);
/** Monte Carlo check: |estimate − reference| within three standard errors of the estimate. */
const withinThreeSe = (draws: readonly number[], reference: number) => {
  expect(Math.abs(mean(draws) - reference)).toBeLessThan(3 * (sd(draws) / Math.sqrt(draws.length)));
};

const model = gormsenModel();
const sdX = Math.sqrt(model.gram[2][2] / (1 - model.phiX ** 2));
/** One long seeded path at the defaults: 10,000 years, used by every simulation check below. */
const longPath = simulateGormsen(49, model, 120_000, [12, 24, 48, 60]);

describe('lucasStrips', () => {
  const lucas = lucasStrips(lucasDefaults, 12_000);
  const G = lucas.growthFactor;

  test('the sum of the strips equals the closed-form price–dividend ratio G/(1 − G), to 1e-10', () => {
    // G^12000 ≈ 1e-18, so the first 12,000 strips hold all of the index to rounding.
    expect(G).toBeCloseTo(Math.exp(Math.log(0.998) - 0.0015 + 0.5 * 0.01 ** 2), 15);
    expect(Math.abs(lucas.shortTermAssets.at(-1)! / lucas.priceDividend - 1)).toBeLessThan(1e-10);
    // Eq. 9: the first k strips are worth G(1 − G^k)/(1 − G).
    for (const k of [1, 12, 120]) expect(lucas.shortTermAssets[k - 1]).toBeCloseTo((G * (1 - G ** k)) / (1 - G), 10);
    expect(lucasStrips({ ...lucasDefaults, delta: 1, gamma: 0.5 }, 3).priceDividend).toBe(Infinity);
  });

  test('each strip price matches a seeded Monte Carlo of E_t[M_{t,t+n} D_{t+n}]/D_t within three standard errors', () => {
    const { delta, gamma, muC, sigmaC } = lucasDefaults;
    const draw = normalRng(1);
    for (const n of [1, 12, 60]) {
      const draws = Array.from({ length: 20_000 }, () => {
        let growth = 0;
        for (let s = 0; s < n; s++) growth += muC + sigmaC * draw();
        return delta ** n * Math.exp(-gamma * growth) * Math.exp(growth);
      });
      withinThreeSe(draws, lucas.strips[n - 1]);
    }
  });

  test('every strip earns γσ_c²: its log return Δc − log G has E[r] − r^f + ½Var(r) = γσ_c², to 1e-15', () => {
    const { gamma, muC, sigmaC } = lucasDefaults;
    const premium = muC - Math.log(G) - lucas.riskFreeRate + 0.5 * sigmaC ** 2;
    expect(premium).toBeCloseTo(gamma * sigmaC ** 2, 15);
    expect(lucas.expectedExcessReturn).toBeCloseTo(2e-4, 15);
  });
});

describe('the short-term asset from options and futures', () => {
  // A consistent market: index 1000, dividends worth 25 over 12 months, 4% a year riskless, 20% volatility.
  const S = 1000;
  const pv = 25;
  const r = 0.04 / 12;
  const T = 12;
  const Rf = Math.exp(r * T);

  test('put–call parity (eq. 3) and cost of carry (eq. 4) give the same price, to 1e-12', () => {
    for (const K of [800, 1000, 1200]) {
      const put = blackScholes('put', S - pv, K, 1, Rf, 0.2);
      const call = blackScholes('call', S - pv, K, 1, Rf, 0.2);
      const F = (S - pv) * Rf;
      expect(Math.abs(shortTermAsset(put, call, S, K, r, T) - pv)).toBeLessThan(1e-12);
      expect(Math.abs(shortTermAssetFromFutures(S, F, r, T) - pv)).toBeLessThan(1e-12);
    }
  });

  test('the steepener (eq. 10) prices the planted dividends of months 13 to 24, to 1e-10', () => {
    const chain = seededOptionChain(7);
    const [near, far] = chain.slices;
    const i = 6; // the at-the-money strike, the same for both legs as in the paper
    const leg = (s: typeof near) => ({ put: s.puts[i], call: s.calls[i], K: s.strikes[i], r: chain.r, T: s.T });
    expect(Math.abs(steepener(leg(near), leg(far)) - (far.plantedShortTermAsset - near.plantedShortTermAsset))).toBeLessThan(1e-10);
    expect(() => steepener(leg(far), leg(near))).toThrow(RangeError);
  });

  test('in the Lucas economy both strategy returns (eqs. 11–12) equal G^{-1}D_{t+1}/D_t − 1, to 1e-12', () => {
    const G = lucasStrips(lucasDefaults, 1).growthFactor;
    const draw = normalRng(3);
    const dividends = [1];
    for (let t = 1; t < 24; t++) dividends.push(dividends[t - 1] * Math.exp(0.0015 + 0.01 * draw()));
    const prices = dividends.map((D) => Array.from({ length: 24 }, (_, n) => G ** (n + 1) * D));
    const out = stripStrategyReturns(prices, dividends, { T: 12, T1: 12, T2: 24 });
    expect(out.shortTermAsset).toHaveLength(23);
    out.shortTermAsset.forEach((R, t) => expect(Math.abs(R - (dividends[t + 1] / dividends[t] / G - 1))).toBeLessThan(1e-12));
    out.steepener.forEach((R, t) => expect(Math.abs(R - (dividends[t + 1] / dividends[t] / G - 1))).toBeLessThan(1e-12));
  });
});

describe('seededOptionChain and stripFromChain', () => {
  test('without noise, every strike recovers the planted short-term asset, to 1e-10', () => {
    for (const seed of [1, 2]) {
      const chain = seededOptionChain(seed);
      const strips = stripFromChain(chain);
      chain.slices.forEach((slice, j) => {
        strips[j].perStrike.forEach((p) => expect(Math.abs(p - slice.plantedShortTermAsset)).toBeLessThan(1e-10));
        expect(Math.abs(strips[j].median - slice.plantedShortTermAsset)).toBeLessThan(1e-10);
      });
    }
    // The defaults: 2% a year paid monthly, growing at 4% a year and discounted at 4%, so each month is worth 1000·0.02/12.
    expect(seededOptionChain(1).slices[0].plantedShortTermAsset).toBeCloseTo(20, 10);
    expect(seededOptionChain(1).slices[1].plantedShortTermAsset).toBeCloseTo(40, 10);
  });

  test('with quote noise of 0.05 index points, the median across 13 strikes is within 0.1 of the planted price', () => {
    // Each parity price carries put noise minus call noise, standard deviation 0.05·√2 ≈ 0.071; the median of 13
    // has a standard deviation near 1.25·0.071/√13 ≈ 0.025, so 0.1 is four of them.
    for (let seed = 1; seed <= 20; seed++) {
      const chain = seededOptionChain(seed, { noise: 0.05 });
      stripFromChain(chain).forEach((s, j) => expect(Math.abs(s.median - chain.slices[j].plantedShortTermAsset)).toBeLessThan(0.1));
    }
  });
});

describe('gormsenModel and its variants', () => {
  test('the defaults are Table X, Panel A, and the fixed values of pdf p. 31, in monthly units', () => {
    expect(gormsenDefaults).toMatchObject({ muD: 0.0027, phiZ: 0.94, phiX: 0.85, xBar: 0.04, xD: 0.1, rf: 0.045 / 12 });
    expect(gormsenDefaults.sigmaD[0] * Math.sqrt(12)).toBeCloseTo(0.1, 15);
    expect(gormsenDefaults.sigmaZ).toEqual([-0.0018, 0.0022, 0]);
    expect(gormsenDefaults.sigmaX).toEqual([0, -0.0299, 0.1255]);
    // Footnote 23: the one-month claim earns x_d σ_{d,1}, about 3.5% a year.
    expect(12 * gormsenDefaults.xD * gormsenDefaults.sigmaD[0]).toBeCloseTo(0.0346, 4);
    expect(() => gormsenModel({ sigmaX: [0.01, 0, 0.1] })).toThrow(RangeError);
    expect(() => gormsenModel({ phiX: 0.9 })).toThrow(RangeError);
  });

  test('the variants switch off one priced shock each', () => {
    const dividendRisk = gormsenVariant(model, 'dividend-risk');
    const discountRateRisk = gormsenVariant(model, 'discount-rate-risk');
    expect([dividendRisk.xBar, ...dividendRisk.sigmaX, dividendRisk.xD]).toEqual([0, 0, 0, 0, 0.1]);
    expect([discountRateRisk.xD, discountRateRisk.xBar]).toEqual([0, 0.04]);
    expect(gormsenVariant(model, 'two-factor')).toEqual(model);
  });
});

/** E_t[f(ε_{t+1})] for ε_{t+1} ~ N(0, I_3) by 30-point Gauss–Hermite quadrature in each dimension. */
function expectNormal3(f: (eps: number[]) => number): number {
  const size = 30;
  // Golub–Welsch: the nodes are the eigenvalues of the Hermite Jacobi matrix, the weights the squared first entries.
  const jacobi = Array.from({ length: size }, (_, i) =>
    Array.from({ length: size }, (_, j) => (Math.abs(i - j) === 1 ? Math.sqrt(Math.max(i, j) / 2) : 0)));
  const { values, vectors } = symmetricEigen(jacobi);
  const nodes = values.map((v) => Math.SQRT2 * v);
  const weights = vectors.map((v) => v[0] ** 2);
  let sum = 0;
  for (let i = 0; i < size; i++) for (let j = 0; j < size; j++) for (let k = 0; k < size; k++) {
    sum += weights[i] * weights[j] * weights[k] * f([nodes[i], nodes[j], nodes[k]]);
  }
  return sum;
}

describe('gormsenLogSdf', () => {
  test('E_t[M_{t+1}] = e^{−r^f} at every price of discount-rate risk, eq. 16, to 1e-12', () => {
    for (const x of [model.xBar, model.xBar + 2 * sdX, -0.3]) {
      expect(Math.abs(expectNormal3((eps) => Math.exp(gormsenLogSdf(model, x, eps))) - Math.exp(-model.rf))).toBeLessThan(1e-12);
    }
    const dividendRisk = gormsenVariant(model, 'dividend-risk');
    expect(Math.abs(expectNormal3((eps) => Math.exp(gormsenLogSdf(dividendRisk, 0, eps))) - Math.exp(-model.rf))).toBeLessThan(1e-12);
  });
});

/** log(P^{D,(n)}_t/D_t) from the loadings, eq. 18. */
const logPD = (L: ReturnType<typeof gormsenLoadings>, n: number, z: number, x: number) => L.A[n] + L.Bz[n] * z + L.Bx[n] * x;

describe('gormsenLoadings', () => {
  const L = gormsenLoadings(model, 120);

  test('B^z_n has the closed form of eq. 22, (1 − ϕ_zⁿ)/(1 − ϕ_z), to 1e-12', () => {
    for (let n = 0; n <= 120; n++) expect(Math.abs(L.Bz[n] - (1 - 0.94 ** n) / 0.06)).toBeLessThan(1e-12);
  });

  test('the recursion matches a seeded Monte Carlo of eq. 17, E_t[M_{t,t+n} D_{t+n}/D_t], within three standard errors', () => {
    // Up to six months: beyond that M_{t,t+n} is lognormal with a log-variance above 1, its sample mean is biased low
    // and its standard error unreliable, so the next test checks the one-month step of eq. 17 by quadrature instead.
    const z0 = 0.004;
    const x0 = model.xBar + sdX;
    const draw = normalRng(11);
    for (const n of [1, 3, 6]) {
      const draws = Array.from({ length: 100_000 }, () => {
        let z = z0;
        let x = x0;
        let logValue = 0;
        for (let s = 0; s < n; s++) {
          const eps = [draw(), draw(), draw()];
          logValue += gormsenLogSdf(model, x, eps) + model.muD + z + dot(model.sigmaD, eps);
          z = model.phiZ * z + dot(model.sigmaZ, eps);
          x = (1 - model.phiX) * model.xBar + model.phiX * x + dot(model.sigmaX, eps);
        }
        return Math.exp(logValue);
      });
      withinThreeSe(draws, Math.exp(logPD(L, n, z0, x0)));
    }
  });

  test('each loading satisfies the one-month step of eq. 17, P^{(n)}_t = E_t[M_{t+1}P^{(n−1)}_{t+1}], by quadrature to 1e-12', () => {
    const z = 0.004;
    const x = model.xBar + sdX;
    for (const n of [1, 2, 12, 60, 120]) {
      const next = expectNormal3((eps) => {
        const z1 = model.phiZ * z + dot(model.sigmaZ, eps);
        const x1 = (1 - model.phiX) * model.xBar + model.phiX * x + dot(model.sigmaX, eps);
        return Math.exp(gormsenLogSdf(model, x, eps) + model.muD + z + dot(model.sigmaD, eps) + logPD(L, n - 1, z1, x1));
      });
      expect(Math.abs(next / Math.exp(logPD(L, n, z, x)) - 1)).toBeLessThan(1e-12);
    }
  });

  test('at the defaults the signs are those of pdf pp. 32–33', () => {
    for (let n = 1; n <= 120; n++) {
      // A_n negative and decreasing; B^z_n positive and increasing; B^x_n negative and decreasing (B^x_1 = 0,
      // because the one-month claim's return loads only on σ_d, which is orthogonal to σ_x).
      expect(L.A[n]).toBeLessThan(Math.min(0, L.A[n - 1]));
      expect(L.Bz[n]).toBeGreaterThan(Math.max(0, L.Bz[n - 1]));
      if (n >= 2) expect(L.Bx[n]).toBeLessThan(Math.min(0, L.Bx[n - 1]));
      // Dividend-risk premium strictly decreasing (Figure 5, Panel A); discount-rate premium at x̄ positive and
      // increasing from n = 2 (Panel B).
      if (n >= 2) expect(L.dividendPremium[n]).toBeLessThan(L.dividendPremium[n - 1]);
      if (n >= 3) expect(L.discountRateExposure[n]).toBeGreaterThan(L.discountRateExposure[n - 1]);
      if (n >= 2) expect(L.discountRateExposure[n]).toBeGreaterThan(0);
    }
    expect(L.Bx[1]).toBe(0);
    // The dividend-risk premium is positive up to 53 months; past that the printed σ_{z,1} = −0.18/100 overshoots the
    // paper's positivity constraint (see gormsenDefaults), and it ends near −0.14% a year.
    expect(L.dividendPremium.findIndex((p) => p < 0)).toBe(54);
    expect(gormsenStrips(model, { z: 0, x: model.xBar }, [10_000]).dividendPremium[0]).toBeCloseTo(-0.0014, 4);
  });
});

describe('gormsenStrips', () => {
  const maturities = Array.from({ length: 120 }, (_, i) => i + 1);
  const state = { z: 0.002, x: model.xBar + sdX };
  const out = gormsenStrips(model, state, maturities);
  const L = gormsenLoadings(model, 40_000);

  test('the index is the sum of the strips: the truncated sum plus its geometric tail equals a plain sum to 40,000 months, to 1e-9', () => {
    let sum = 0;
    for (let n = 1; n <= 40_000; n++) sum += Math.exp(logPD(L, n, state.z, state.x));
    expect(Math.abs(out.indexPriceDividend / sum - 1)).toBeLessThan(1e-9);
    expect(out.indexDividendPrice).toBeCloseTo(Math.log(12 / sum), 9);
    expect(INDEX_TRUNCATION).toBe(1200);
  });

  test('prices are eq. 18, premia eq. 25, and the two equity yields, eqs. 4 and 27, agree along a path to 1e-12', () => {
    maturities.forEach((n, i) => {
      expect(out.priceDividend[i]).toBeCloseTo(Math.exp(logPD(L, n, state.z, state.x)), 14);
      expect(out.expectedExcessReturn[i]).toBeCloseTo(out.dividendPremium[i] + out.discountRatePremium[i], 15);
      expect(out.equityYield[i]).toBeCloseTo(12 * (-logPD(L, n, state.z, state.x) / n - model.rf), 14);
    });
    // Eq. 4 on the long path: the average monthly log futures return over the claim's life less the average log
    // dividend growth, with the log futures price f^{(k)}_s = d_s + log(P^{D,(k)}_s/D_s) + k r^f and f^{(0)} = d.
    const n = 60;
    const k = longPath.maturities.indexOf(n);
    const f = (s: number, left: number) => longPath.d[s] + logPD(L, left, longPath.z[s], longPath.x[s]) + left * model.rf;
    for (const t of [0, 5_000, 50_000]) {
      let futures = 0;
      for (let i = 1; i <= n; i++) futures += f(t + i, n - i) - f(t + i - 1, n + 1 - i);
      const growth = longPath.d[t + n] - longPath.d[t];
      expect(Math.abs((12 * (futures - growth)) / n - longPath.equityYield[k][t])).toBeLessThan(1e-12);
    }
  });

  test('the premia of eq. 25 match the mean simulated one-month excess returns within three standard errors', () => {
    const draw = normalRng(5);
    const L120 = gormsenLoadings(model, 120);
    for (const x of [model.xBar, model.xBar + 2 * sdX]) {
      const premia = gormsenStrips(model, { z: 0, x }, [1, 12, 60]).expectedExcessReturn;
      const shocks = Array.from({ length: 100_000 }, () => [draw(), draw(), draw()]);
      [1, 12, 60].forEach((n, i) => {
        const excess = shocks.map((eps) => {
          const z1 = dot(model.sigmaZ, eps);
          const x1 = (1 - model.phiX) * model.xBar + model.phiX * x + dot(model.sigmaX, eps);
          const r = logPD(L120, n - 1, z1, x1) + model.muD + dot(model.sigmaD, eps) - logPD(L120, n, 0, x);
          return Math.exp(r - model.rf) - 1;
        });
        // E_t[R^{D,(n)}_{t+1}]/R^f − 1 = exp(λ) − 1, with λ the monthly premium.
        withinThreeSe(excess, Math.exp(premia[i] / 12) - 1);
      });
    }
  });

  test('the long-run premium is close to the 3% a year Gormsen imposes on the market, and one call is fast', () => {
    expect(out.longRunPremium).toBeCloseTo(0.0278, 4);
    expect(out.tailGrowth).toBeLessThan(0);
    const calls = 200;
    const start = performance.now();
    for (let i = 0; i < calls; i++) gormsenStrips(model, { z: 0, x: model.xBar + (i % 7) * 0.01 }, maturities);
    // About 0.1 ms on the test machine; a slider redraw needs well under a 16 ms frame.
    expect((performance.now() - start) / calls).toBeLessThan(2);
  });
});

describe('simulateGormsen', () => {
  test('a seed gives one path, the states have their stationary moments, and returns follow from prices', () => {
    const short = simulateGormsen(3, model, 600);
    expect(simulateGormsen(3, model, 600)).toEqual(short);
    expect(short.z).toHaveLength(601);
    expect(short.marketExcess).toHaveLength(589);
    expect(Math.abs(mean(longPath.x) - model.xBar)).toBeLessThan(0.02);
    expect(Math.abs(sd(longPath.x) / sdX - 1)).toBeLessThan(0.03);
    // The 24-month strip bought at t is the 12-month strip a year later.
    const L = gormsenLoadings(model, 24);
    const t = 1_000;
    const later = logPD(L, 12, longPath.z[t + 12], longPath.x[t + 12]);
    const gross = Math.exp(later + longPath.d[t + 12] - longPath.d[t] - logPD(L, 24, longPath.z[t], longPath.x[t]));
    expect(longPath.stripExcess[1][t]).toBeCloseTo(gross - Math.exp(12 * model.rf), 12);
  });
});

/** A hand-built path whose return spread and yields are exact linear functions of dp_t. */
function plantedPath(): GormsenPath {
  const months = 120;
  const dp = Array.from({ length: months + 1 }, (_, t) => -3.5 + 0.2 * Math.sin(0.37 * t));
  const short = dp.map((_, t) => 0.05 * Math.cos(0.11 * t));
  const spread = dp.map((v) => -0.02 - 0.05 * (v + 3.5));
  const ey12 = dp.map((_, t) => 0.03 + 0.01 * Math.sin(0.3 * t));
  for (let t = 12; t <= months; t++) ey12[t] = ey12[t - 12] + 1.7 * spread[t - 12] + 0.001; // ey12_{t+12} − ey24_t = 0.001 + 0.7 ys_t
  const nan = dp.map(() => NaN);
  return {
    maturities: [12, 24], z: nan, x: nan, d: nan, dp, logPriceDividend: [nan, nan],
    equityYield: [ey12, ey12.map((y, t) => y + spread[t])],
    stripExcess: [short.slice(0, months - 11), short.slice(0, months - 11).map((r, t) => r + 0.1 + 0.5 * dp[t])],
    marketExcess: nan.slice(0, months - 11),
  };
}

describe('termPremiumRegression', () => {
  test('recovers a planted intercept and slope to 1e-12, with good- and bad-times averages split at the top quintile', () => {
    const path = plantedPath();
    const fit = termPremiumRegression(path, 24, 12);
    expect(fit.intercept).toBeCloseTo(0.1, 12);
    expect(fit.slope).toBeCloseTo(0.5, 12);
    const dp = path.dp.slice(0, 109);
    const top = [...dp].sort((a, b) => b - a).slice(0, 109 - Math.floor(0.8 * 109));
    expect(fit.badTimes).toBeCloseTo(0.1 + 0.5 * mean(top), 12);
    expect(fit.mean).toBeCloseTo(0.1 + 0.5 * mean(dp), 12);
  });

  test('on the long path the average term premium is negative and countercyclical, inside Table X, Panel B', () => {
    const market = termPremiumRegression(longPath, 'market', 24);
    // Gormsen's simulated E[R^mkt − R^2] is 0.00 [−0.013; 0.013] and β^{Mkt,2}_1 is 0.29 [0.15; 0.45].
    expect(market.mean).toBeGreaterThan(-0.013);
    expect(market.mean).toBeLessThan(0.013);
    expect(market.slope).toBeGreaterThan(0.15);
    expect(market.slope).toBeLessThan(0.45);
    const strips = termPremiumRegression(longPath, 60, 12);
    expect(strips.mean).toBeLessThan(0);
    expect(strips.slope).toBeGreaterThan(5 * strips.slopeStandardError);
    expect(strips.badTimes).toBeGreaterThan(strips.goodTimes);
  });

  test('the variants reproduce their rows of Table I: dividend risk alone has no cycle, discount-rate risk alone slopes up', () => {
    const dividendRisk = gormsenVariant(model, 'dividend-risk');
    const flat = gormsenStrips(dividendRisk, { z: 0, x: 0 }, [1, 12, 60, 120]);
    expect(flat.discountRatePremium.every((p) => p === 0)).toBe(true);
    expect(flat.expectedExcessReturn[3]).toBeLessThan(flat.expectedExcessReturn[0]);
    const noCycle = termPremiumRegression(simulateGormsen(49, dividendRisk, 120_000), 60, 12);
    expect(Math.abs(noCycle.slope)).toBeLessThan(3 * noCycle.slopeStandardError);
    const discountRateRisk = gormsenVariant(model, 'discount-rate-risk');
    const up = gormsenStrips(discountRateRisk, { z: 0, x: model.xBar }, [1, 12, 60, 120]).expectedExcessReturn;
    expect(up[0]).toBe(0);
    expect(up[3]).toBeGreaterThan(up[2]);
    const cycle = termPremiumRegression(simulateGormsen(49, discountRateRisk, 120_000), 60, 12);
    expect(cycle.mean).toBeGreaterThan(0);
    expect(cycle.slope).toBeGreaterThan(5 * cycle.slopeStandardError);
  });
});

describe('yieldSpreadRegression', () => {
  test('recovers a planted cyclicality and yield share to 1e-12', () => {
    const fit = yieldSpreadRegression(plantedPath(), 24, 12);
    expect(fit.cyclicality).toBeCloseTo(-0.05, 12);
    expect(fit.yieldShare).toBeCloseTo(0.7, 12);
  });

  test('on the long path the yield spread is procyclical and the yield share is inside Table X, Panel B', () => {
    const fit = yieldSpreadRegression(longPath, 60, 12);
    // Gormsen's simulated γ^{5,1}_1 is 1.10 [0.58; 1.76] and φ^{5,1}_1 is −0.15 [−0.18; −0.11].
    expect(fit.yieldShare).toBeGreaterThan(0.58);
    expect(fit.yieldShare).toBeLessThan(1.76);
    expect(fit.cyclicality).toBeLessThan(0);
  });
});

describe('shillerCycle', () => {
  const valuation = shillerValuation(sh as unknown as Series<'shiller-monthly'>);
  const cycle = shillerCycle(valuation, model);

  test('pinned percentiles of the model index deviation within shiller-monthly, 1881-01 to 2023-06', () => {
    // The model's index yields 1.1% a year at x̄ (d − p = −4.4718), against 3.8% for Shiller (the exponential of the
    // mean d − p); the slider ranks deviations from each centre, so ±3 standard deviations of x span the 21st to the
    // 70th percentile.
    expect(valuation.dp).toHaveLength(1710);
    expect(cycle.x[30]).toBeCloseTo(model.xBar, 15);
    expect(cycle.dp[30]).toBeCloseTo(-4.471764, 6);
    expect(Math.exp(mean(valuation.dp))).toBeCloseTo(0.0376, 4);
    expect([cycle.percentile[0], cycle.percentile[30], cycle.percentile[60]].map((p) => Number(p.toFixed(2)))).toEqual([21.46, 42.11, 69.82]);
    cycle.dp.slice(1).forEach((v, i) => expect(v).toBeGreaterThan(cycle.dp[i]));
    cycle.percentile.slice(1).forEach((p, i) => expect(p).toBeGreaterThanOrEqual(cycle.percentile[i]));
  });
});
