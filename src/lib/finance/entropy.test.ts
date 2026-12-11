import { describe, expect, it } from 'vitest';
import { loadSeries, type Series } from '../data/series';
import { gaussHermite } from '../math/quadrature';
import { mulberry32, normalRng } from '../math/rng';
import { meanStandardError } from '../stats/moments';
import {
  entropyBoundEstimate, entropyFromCumulants, jumpEntropy, logExcessReturns, logRiskFree, lognormalEntropy,
  lognormalMaxSharpe, lognormalSdfCurve, longBondReturns, permanentBound, type MonthlySeries,
} from './entropy';
import { entropy } from './optionBound';
import { arithmeticMean, sampleVariance } from './returns';
import { hjBoundSharpe } from './sdf';

const [ff3, ff25, gsw] = await Promise.all([
  loadSeries('ff3-monthly'), loadSeries('ff25-size-bm-monthly'), loadSeries('gsw-svensson-parameters'),
]);
const rows = { ff3, ff25 };

/** Consecutive month-end dates from January 2000 on. */
const monthEnds = (count: number) => Array.from({ length: count }, (_, t) => {
  const date = new Date(Date.UTC(2000, t + 1, 0));
  return date.toISOString().slice(0, 10);
});

/** A GSW parameter series whose curve is flat at the given yields (decimal per year), one per month. */
function flatCurve(dates: readonly string[], yields: readonly number[]): Series<'gsw-svensson-parameters'> {
  return {
    ...gsw,
    rows: dates.map((date, t) => [date, 100 * yields[t], 0, 0, 0, 1, 1] as const),
  };
}

describe('lognormalEntropy, lognormalMaxSharpe and lognormalSdfCurve', () => {
  it('equals the entropy of a 40-node Gauss–Hermite lognormal SDF to 1e-10', () => {
    const { nodes, weights } = gaussHermite(40);
    const probabilities = weights.map((w) => w / Math.sqrt(Math.PI));
    for (const sigma of [0.05, 0.2, 0.5]) {
      // m = log 0.99 + σ√2 x_i with probability w_i/√π: a discretised N(log 0.99, σ²).
      const sdf = nodes.map((x) => 0.99 * Math.exp(sigma * Math.SQRT2 * x));
      expect(Math.abs(lognormalEntropy(sigma) - entropy(sdf, probabilities))).toBeLessThan(1e-10);
    }
  });

  it('agrees with hjBoundSharpe for the same SDF', () => {
    const sigma = 0.4;
    const mean = Math.log(0.99);
    // E[M] = e^{μ + σ²/2}, σ(M) = E[M]√(e^{σ²} − 1).
    const sdfMean = Math.exp(mean + sigma ** 2 / 2);
    const sdfStd = sdfMean * Math.sqrt(Math.expm1(sigma ** 2));
    expect(lognormalMaxSharpe(sigma)).toBeCloseTo(hjBoundSharpe(sdfMean, sdfStd), 14);
    // Reference: √(e^{0.16} − 1) = √0.1735109 = 0.4165464.
    expect(lognormalMaxSharpe(sigma)).toBeCloseTo(0.4165464, 7);
  });

  it('draws the curve point by point', () => {
    const [flat, point] = lognormalSdfCurve([0, 0.1]);
    expect(flat).toEqual({ sigma: 0, entropy: 0, maxSharpe: 0 });
    // 0.1²/2 = 0.005 and √(e^{0.01} − 1) = 0.1002505.
    expect(point.sigma).toBe(0.1);
    expect(point.entropy).toBeCloseTo(0.005, 15);
    expect(point.maxSharpe).toBeCloseTo(0.1002505, 7);
    expect(() => lognormalEntropy(-0.1)).toThrow(RangeError);
  });

  it('is attained by the return 1/M in a seeded lognormal economy, and no other return beats it (eq. 5)', () => {
    // m_t = μ + σ ε_t. A return log(1 + R_t) = a + b ε_t + c η_t prices correctly when
    // a = −μ − ((σ + b)² + c²)/2; its mean log excess return is σ²/2 − ((σ + b)² + c²)/2.
    const [mu, sigma, T] = [Math.log(0.997), 0.3, 50_000];
    const draw = normalRng(172);
    const shocks = Array.from({ length: T }, () => [draw(), draw()]);
    const logRf = -mu - sigma ** 2 / 2;
    const meanLogExcess = (b: number, c: number) => {
      const a = -mu - ((sigma + b) ** 2 + c ** 2) / 2;
      return arithmeticMean(shocks.map(([e, n]) => a + b * e + c * n - logRf));
    };
    const best = meanLogExcess(-sigma, 0);
    const se = sigma / Math.sqrt(T);
    expect(Math.abs(best - lognormalEntropy(sigma))).toBeLessThan(3 * se);
    const uniform = mulberry32(48);
    for (let i = 0; i < 20; i++) {
      const [b, c] = [2 * sigma * (uniform() - 1), 0.4 * uniform()];
      // Same shocks, so the gap is the population gap ((σ + b)² + c²)/2 up to noise far below it.
      expect(meanLogExcess(b, c)).toBeLessThanOrEqual(best + 1e-12);
    }
  });
});

describe('entropyFromCumulants and jumpEntropy', () => {
  // m = μ + N(0, v) + a Poisson(h) number of N(θ, δ²) jumps, scaled like Table 4 column 2 at γ = 5.
  const [mu, v, h, theta, delta] = [-0.01, 0.0005, 0.05, 1.5, 0.75];

  it('equals the directly summed entropy of a Poisson mixture of normals to 1e-12', () => {
    // Direct: log E[e^m] − E[m], summing over the number of jumps j with weights e^{−h}h^j/j!.
    let weight = Math.exp(-h);
    let meanM = 0;
    for (let j = 0; j < 40; j++) {
      meanM += weight * Math.exp(mu + j * theta + (v + j * delta ** 2) / 2);
      weight *= h / (j + 1);
    }
    const direct = Math.log(meanM) - (mu + h * theta);
    // Cumulants: κ_1 = μ + hθ, κ_2 = v + h E[Y²] and κ_j = h E[Y^j] for j ≥ 3, Y ~ N(θ, δ²), with the raw moments
    // E[Y^j] = θ E[Y^{j−1}] + (j − 1)δ² E[Y^{j−2}].
    const raw = [1, theta];
    for (let j = 2; j <= 60; j++) raw.push(theta * raw[j - 1] + (j - 1) * delta ** 2 * raw[j - 2]);
    const kappas = raw.slice(1).map((moment, i) => h * moment + (i === 0 ? mu : i === 1 ? v : 0));
    expect(Math.abs(entropyFromCumulants(kappas) - direct)).toBeLessThan(1e-12);
    // Normal m: only κ_2/2 remains.
    expect(entropyFromCumulants([mu, 0.09, 0, 0])).toBe(lognormalEntropy(0.3));
  });

  it('splits into a normal and a jump term that match the cumulant sum', () => {
    const params = { gamma: 2, sigmaN: 0.02, jumpIntensity: 0.1, jumpMean: -0.1, jumpSd: 0.05 };
    const result = jumpEntropy(params);
    // m = −γΔc: the jump sizes become N(γ·0.1, γ²·0.05²).
    const [t, d] = [0.2, 0.1];
    const raw = [1, t];
    for (let j = 2; j <= 30; j++) raw.push(t * raw[j - 1] + (j - 1) * d ** 2 * raw[j - 2]);
    const jumpKappas = raw.slice(1).map((moment) => params.jumpIntensity * moment);
    expect(result.normal).toBeCloseTo(0.0008, 15);
    expect(result.jump).toBeCloseTo(entropyFromCumulants(jumpKappas), 14);
    expect(result.total).toBe(result.normal + result.jump);
  });

  it("reproduces Table 4's entropies of Backus, Chernov and Zin (pdf p. 47)", () => {
    // Column 1: power utility, γ = 1 − ρ = 5, σ_N = 0.0135, no jump: 0.0023.
    const column1 = jumpEntropy({ gamma: 5, sigmaN: 0.0135, jumpIntensity: 0, jumpMean: 0, jumpSd: 0 });
    expect(column1.total.toFixed(4)).toBe('0.0023');
    // Column 2 adds jumps with π_J = 0.01/12, μ_J = −0.3, σ_J = 0.15 and σ_N = 0.0094, keeping Var(Δc) = 0.0135².
    const jumps = { gamma: 5, jumpIntensity: 0.01 / 12, jumpMean: -0.3, jumpSd: 0.15 };
    const sigmaN = Math.sqrt(0.0135 ** 2 - jumps.jumpIntensity * (0.3 ** 2 + 0.15 ** 2));
    expect(sigmaN.toFixed(4)).toBe('0.0094');
    const column2 = jumpEntropy({ ...jumps, sigmaN });
    expect(column2.jump.toFixed(4)).toBe('0.0029');
    // With the printed parameters the entropy is 0.0040, not the printed 0.0051 …
    expect(column2.total.toFixed(4)).toBe('0.0040');
    // … which is the jump term plus the normal term at the total variance 0.0135², i.e. column 1's normal term.
    expect((column2.jump + column1.normal).toFixed(4)).toBe('0.0051');
  });
});

describe('logRiskFree and logExcessReturns', () => {
  it('turns percent net returns into monthly log returns', () => {
    // 1926-07: Mkt-RF 2.89, RF 0.22, ME1-BM1 3.7806 (percent).
    expect(ff3.rows[0]).toEqual(['1926-07-01', 2.89, -2.42, -2.75, 0.22]);
    expect(logRiskFree(ff3).values[0]).toBeCloseTo(Math.log(1.0022), 15);
    expect(logExcessReturns(rows, 'Mkt').values[0]).toBeCloseTo(Math.log(1.0311) - Math.log(1.0022), 15);
    expect(logExcessReturns(rows, 'ME1-BM1').values[0]).toBeCloseTo(Math.log(1.037806) - Math.log(1.0022), 15);
    expect(logExcessReturns(rows, 'ME5-BM5').dates).toEqual(ff3.rows.map(([date]) => date));
  });
});

describe('entropyBoundEstimate', () => {
  it('matches meanStandardError with zero lags, up to the (T − 1)/T of the variance', () => {
    const estimate = entropyBoundEstimate(rows, { preset: 'gsw', lags: 0 });
    const market = logExcessReturns(rows, 'Mkt').values.slice(-estimate.months);
    const T = market.length;
    expect(estimate.market.se).toBeCloseTo(meanStandardError(market) * Math.sqrt((T - 1) / T), 14);
  });

  it('pins the market and the largest portfolio on both presets', () => {
    const all = entropyBoundEstimate(rows, { preset: 'all' });
    expect([all.start, all.end, all.months, all.lags]).toEqual(['1926-07-01', '2026-08-01', 1202, 6]);
    expect(all.market.value).toBeCloseTo(0.0055319, 7);
    expect(all.market.se).toBeCloseTo(0.0015953, 7);
    expect(all.largest.name).toBe('ME1-BM5');
    expect(all.largest.value).toBeCloseTo(0.0097190, 7);
    expect(all.largest.se).toBeCloseTo(0.0026396, 7);

    const recent = entropyBoundEstimate(rows, { preset: 'gsw' });
    expect([recent.start, recent.end, recent.months, recent.lags]).toEqual(['1985-11-01', '2026-08-01', 490, 5]);
    expect(recent.market.value).toBeCloseTo(0.0067060, 7);
    expect(recent.market.se).toBeCloseTo(0.0020416, 7);
    expect(recent.largest.name).toBe('ME1-BM5');
    expect(recent.largest.value).toBeCloseTo(0.0087656, 7);
    // Both stay under Backus, Chernov and Zin's 1% a month benchmark (pdf p. 4).
    expect(Math.max(all.largest.value, recent.largest.value)).toBeLessThan(0.01);
  });
});

describe('longBondReturns', () => {
  it('is the yield per month on a flat curve that never moves', () => {
    const dates = monthEnds(4);
    const bond = longBondReturns(flatCurve(dates, [0.06, 0.06, 0.06, 0.06]), 120);
    expect(bond.dates).toEqual(dates.slice(1));
    bond.r.forEach((r) => expect(r).toBeCloseTo(0.005, 15));
    bond.y.forEach((y) => expect(y).toBeCloseTo(0.005, 15));
    expect(bond.skipped).toBe(0);
  });

  it('loses the price change when the flat curve moves: −((n − 1)/12)Δy', () => {
    const bond = longBondReturns(flatCurve(monthEnds(2), [0.05, 0.06]), 13);
    // p^(12)_{t+1} − p^(13)_t = −1 × 0.06 + (13/12) × 0.05.
    expect(bond.r[0]).toBeCloseTo(-0.06 + (13 / 12) * 0.05, 15);
  });

  it('skips the 23 month pairs that touch the twelve missing GSW months', () => {
    const bond = longBondReturns(gsw, 300);
    expect(bond.skipped).toBe(23);
    expect([bond.dates.length, bond.dates[0], bond.dates.at(-1)]).toEqual([467, '1985-12-31', '2026-09-30']);
    expect(bond.dates).not.toContain('1991-04-30');
    expect(bond.dates).not.toContain('1993-06-30');
  });
});

describe('permanentBound', () => {
  it('returns 1 when the long bond earns the short rate every month and the short rate is constant', () => {
    const dates = monthEnds(60);
    const draw = normalRng(7);
    const equity: MonthlySeries = { dates, values: dates.map(() => 0.006 + 0.04 * draw()) };
    const shortRate: MonthlySeries = { dates, values: dates.map(() => 0.004) };
    const curve = flatCurve(dates, dates.map(() => 0.048));
    for (const termPremium of ['holding', 'yield'] as const) {
      const [bound] = permanentBound(equity, curve, shortRate, { termPremium, maturitiesMonths: [300], lags: 3 });
      expect(bound.termPremium.value).toBeCloseTo(0, 15);
      expect(bound.riskFreeEntropy.value).toBeCloseTo(0, 14);
      expect(bound.ratio.value).toBeCloseTo(1, 12);
    }
  });

  it("is E[rx]/(E[rx] + L(1/(1 + R^f))) when the long bond's yield is next month's short rate", () => {
    const dates = monthEnds(60);
    const draw = normalRng(8);
    const rf = dates.map(() => 0.004 + 0.002 * draw());
    const equity: MonthlySeries = { dates, values: dates.map(() => 0.006 + 0.04 * draw()) };
    // A flat curve at month end t − 1 of 12 r^f_t: bought then, the bond yields r^f_t per month, the T-bill rate of
    // the month of its return, so the term premium from yields is zero.
    const curve = flatCurve(dates, rf.map((_, t) => 12 * rf[Math.min(t + 1, rf.length - 1)]));
    const [bound] = permanentBound(equity, curve, { dates, values: rf }, { termPremium: 'yield', maturitiesMonths: [300] });
    const kept = rf.slice(1);
    const c = Math.log(arithmeticMean(kept.map((r) => Math.exp(-r)))) + arithmeticMean(kept);
    const a = arithmeticMean(equity.values.slice(1));
    expect(bound.months).toBe(59);
    expect(bound.termPremium.value).toBeCloseTo(0, 15);
    expect(bound.riskFreeEntropy.value).toBeCloseTo(c, 15);
    expect(bound.ratio.value).toBeCloseTo(a / (a + c), 12);
  });

  it('has a delta-method standard error within 10% of a seeded simulation', () => {
    // iid world, zero lags: equity rx ~ N(0.01, 0.02²), r^f ~ N(0.003, 0.001²), flat yields per month
    // ~ N(0.004, 0.0005²), term premium from yields. Population ratio (0.01 − 0.001)/(0.01 + ½·0.001²) ≈ 0.9.
    const [T, replications] = [480, 800];
    const dates = monthEnds(T + 1);
    const draw = normalRng(2005);
    const ratios: number[] = [];
    const ses: number[] = [];
    for (let k = 0; k < replications; k++) {
      const equity: MonthlySeries = { dates, values: dates.map(() => 0.01 + 0.02 * draw()) };
      const shortRate: MonthlySeries = { dates, values: dates.map(() => 0.003 + 0.001 * draw()) };
      const curve = flatCurve(dates, dates.map(() => 12 * (0.004 + 0.0005 * draw())));
      const [bound] = permanentBound(equity, curve, shortRate, { termPremium: 'yield', maturitiesMonths: [24], lags: 0 });
      ratios.push(bound.ratio.value);
      ses.push(bound.ratio.se);
    }
    const simulated = Math.sqrt(sampleVariance(ratios));
    expect(Math.abs(arithmeticMean(ses) / simulated - 1)).toBeLessThan(0.1);
  });

  it('pins the ratio bound at 25 and 29 years from holding returns and from yields', () => {
    const equity = logExcessReturns(rows, 'Mkt');
    const shortRate = logRiskFree(ff3);
    const holding = permanentBound(equity, gsw, shortRate, { termPremium: 'holding' });
    const yields = permanentBound(equity, gsw, shortRate, { termPremium: 'yield' });
    for (const bound of [...holding, ...yields]) {
      expect([bound.start, bound.end, bound.months, bound.skipped]).toEqual(['1985-12-31', '2026-08-31', 466, 23]);
      expect(bound.equityPremium.value).toBeCloseTo(0.0069329, 7);
      expect(bound.riskFreeEntropy.value).toBeCloseTo(2.0571e-6, 10);
    }
    expect(holding.map((b) => b.maturityMonths)).toEqual([300, 348]);
    expect(holding[0].termPremium.value).toBeCloseTo(0.0039961, 7);
    expect(holding[0].ratio.value).toBeCloseTo(0.4235, 4);
    expect(holding[0].ratio.se).toBeCloseTo(0.3511, 4);
    expect(holding[1].ratio.value).toBeCloseTo(0.3947, 4);
    expect(holding[1].probNegative).toBeCloseTo(0.1958, 4);
    expect(yields[0].termPremium.value).toBeCloseTo(0.0018203, 7);
    expect(yields[0].ratio.value).toBeCloseTo(0.7372, 4);
    expect(yields[0].ratio.se).toBeCloseTo(0.0833, 4);
    expect(yields[1].ratio.value).toBeCloseTo(0.7389, 4);
    expect(yields[1].probNegative).toBeCloseTo(0.0049, 4);
  });
});
