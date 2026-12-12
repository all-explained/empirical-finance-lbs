import { describe, expect, it } from 'vitest';
import { loadSeries } from '../data/series';
import {
  DEFAULT_OVERREACTION_PARAMS as defaults, DEFAULT_OVERREACTION_SEED as seed, DEFAULT_OVERREACTION_YEARS as years,
  campbellShillerPrice, errorRegression, excessVolatility, impliedCoefficients, returnRegression, shillerRationalPrice,
  simulateOverreaction, type OverreactionParams,
} from './beliefOverreaction';

// Bordalo, Gennaioli, La Porta & Shleifer (2024), NBER working paper 27283; pages are pdf pages. Rates and growth are
// decimals a year; prices are logs. Paper symbols: α = ρ, k = κ, μ = φ_d, its ρ = φ_ε, θ = θ_DE.
const shiller = await loadSeries('shiller-monthly');
const withParams = (change: Partial<OverreactionParams>): OverreactionParams => ({ ...defaults, ...change });
const sd = (x: readonly number[]) => {
  const mean = x.reduce((sum, v) => sum + v, 0) / x.length;
  return Math.sqrt(x.reduce((sum, v) => sum + (v - mean) ** 2, 0) / (x.length - 1));
};

describe('campbellShillerPrice, eq. (3) (pdf p. 8)', () => {
  // meanPd = log(0.9774/0.0226) gives ρ = 0.9774, the paper's α, and κ = log(1 + e^pd) − ρ pd = 0.1079922755214890…
  const pricing = { meanPd: defaults.meanPd, requiredReturn: 0.0848 };

  it('with rational beliefs of constant growth equals the Gordon log price–dividend ratio (κ − r + g)/(1 − ρ) to 1e-10', () => {
    // (0.10799227552148905 − 0.0848 + 0.05)/0.0226 = 3.2385962620127966, for any cut H.
    for (const H of [0, 1, 10, 100]) {
      const pd = campbellShillerPrice({ growth: Array(H).fill(0.05), terminalGrowth: 0.05 }, pricing);
      expect(Math.abs(pd - 3.2385962620127966)).toBeLessThan(1e-10);
    }
  });

  it('prices at meanPd when growth is r − log(1 + e^{−pd̄}) = 6.194…%, the default mean growth', () => {
    const g = 0.061940705853917394;
    expect(campbellShillerPrice({ growth: Array(10).fill(g), terminalGrowth: g }, pricing)).toBeCloseTo(defaults.meanPd, 12);
    expect(simulateOverreaction(seed, defaults, 2).meanGrowth).toBeCloseTo(g, 15);
  });

  it('weights the belief about year s + 1 by ρ^s', () => {
    // One extra percentage point of growth believed for the third year raises p − d by 0.01 × 0.9774².
    const base = campbellShillerPrice({ growth: [0.05, 0.05, 0.05], terminalGrowth: 0.05 }, pricing);
    const bumped = campbellShillerPrice({ growth: [0.05, 0.05, 0.06], terminalGrowth: 0.05 }, pricing);
    expect(bumped - base).toBeCloseTo(0.01 * 0.9774 ** 2, 14);
  });
});

describe('simulateOverreaction, eqs. (6)–(7) (pdf pp. 16–17)', () => {
  it('throws unless φ_ε < φ_d (the paper ρ < μ) and θ_DE > −1', () => {
    expect(() => simulateOverreaction(seed, withParams({ phiEpsilon: 0.9 }), 10)).toThrow(RangeError);
    expect(() => simulateOverreaction(seed, withParams({ theta: -1 }), 10)).toThrow(RangeError);
    expect(() => simulateOverreaction(seed, withParams({ phiD: 1 }), 10)).toThrow(RangeError);
    expect(() => impliedCoefficients(withParams({ phiEpsilon: 0.95 }))).toThrow(RangeError);
    expect(() => simulateOverreaction(seed, withParams({ theta: -0.99 }), 10)).not.toThrow();
  });

  it('is seeded: the same seed gives the same path, and the kept shocks do not depend on θ_DE', () => {
    expect(simulateOverreaction(seed, defaults, 50)).toEqual(simulateOverreaction(seed, defaults, 50));
    const rational = simulateOverreaction(seed, withParams({ theta: 0 }), 50);
    expect(simulateOverreaction(seed, defaults, 50).dividendGrowth).toEqual(rational.dividendGrowth);
  });

  it('with θ_DE = 0 the distortion is zero and beliefs, LTG and prices are rational', () => {
    const path = simulateOverreaction(seed, withParams({ theta: 0 }), 300);
    expect(path.distortion.every((e) => e === 0)).toBe(true);
    expect(path.ltg).toEqual(path.ltgRational);
    expect(path.logPrice).toEqual(path.logPriceRational);
  });

  it('realised returns follow eq. (9) (pdf p. 18) to 1e-5, with the τ loading (1 + ρθμ)/(1 − ρμ)', () => {
    // News is recovered from the path: τ_{t+1} = Δd_{t+1} − 𝔼_t(Δd_{t+1}) and η_{t+1} = 𝔼_{t+1}(Δd_{t+2}) − μ_d − φ_d g_{t+1}.
    // The cut of eq. (3) at H = 100 years leaves an error of order (ρφ_d)^100 ≈ 3e-6 times the belief term.
    const path = simulateOverreaction(seed, defaults, 400);
    const { distortionLoading, newsLoadings } = impliedCoefficients(defaults);
    const { phiD, requiredReturn } = defaults;
    let worst = 0;
    for (let t = 0; t + 1 < path.returns.length; t++) {
      const tau = path.dividendGrowth[t + 1] - path.rationalForecast[t];
      const eta = path.rationalForecast[t + 1] - path.meanGrowth - phiD * (path.dividendGrowth[t + 1] - path.meanGrowth);
      const predicted = requiredReturn + distortionLoading * path.distortion[t] + newsLoadings[0] * tau + newsLoadings[1] * eta;
      worst = Math.max(worst, Math.abs(path.returns[t] - predicted));
    }
    expect(worst).toBeLessThan(1e-5);
  });

  it('pins the default path the chapter draws: seed 63, 200 years', () => {
    // Reference values of this library on the default seed and parameters.
    const path = simulateOverreaction(seed, defaults, years);
    expect(path.logPrice).toHaveLength(200);
    expect(path.returns).toHaveLength(199);
    expect(path.logPrice[0]).toBeCloseTo(3.78149, 5);
    expect(path.logPrice[199]).toBeCloseTo(14.85832, 5);
  });
});

describe('impliedCoefficients, Propositions 1 and 2 (pdf p. 18)', () => {
  it('matches a hand-derived case: φ_d = 0.5, φ_ε = 0, θ_DE = 1, σ_τ = 1, σ_η = 0, one-year LTG and horizon', () => {
    // g_t = 0.5g_{t−1} + τ_t, ε_t = 0.5τ_t, B_t = 0.5g_t + ε_t = 0.25g_{t−1} + τ_t, so Var B = 13/12, Cov(B_t, B_{t−1}) = 7/24.
    // The error −ε_t has Cov with ΔB_t of −1/2 and with B_{t−1} of 0, so the slopes solve the 2 × 2 normal equations:
    // (−0.49760765550239…, −0.36363636363636…). Returns load −1/(1 − 0.5ρ) on ε_t, so their slopes are 1/(1 − 0.4887) times those.
    const params = withParams({ phiD: 0.5, phiEpsilon: 0, theta: 1, sigmaTau: 1, sigmaEta: 0, ltgHorizon: 1 });
    const implied = impliedCoefficients(params, 1);
    expect(implied.errorSlopes[0]).toBeCloseTo(-0.4976076555023924, 12);
    expect(implied.errorSlopes[1]).toBeCloseTo(-0.3636363636363636, 12);
    expect(implied.returnSlopes[0]).toBeCloseTo(-0.9732205270924944, 12);
    expect(implied.returnSlopes[1]).toBeCloseTo(-0.7111996159522073, 12);
  });

  it('gives the eq. (9) loadings on the defaults', () => {
    // −(1 − 0.9774 × 0.7)/(1 − 0.9774 × 0.9) = −2.6243975…; (1 + 0.9774 × 0.9 × 0.9)/(1 − 0.9774 × 0.9) = 14.8885989…;
    // 0.9774 × 1.9/(1 − 0.9774 × 0.9) = 15.4317766…
    const implied = impliedCoefficients(defaults);
    expect(implied.distortionLoading).toBeCloseTo(-2.6243975403024784, 12);
    expect(implied.newsLoadings[0]).toBeCloseTo(14.888598969586187, 11);
    expect(implied.newsLoadings[1]).toBeCloseTo(15.431776632873538, 11);
  });

  it('has b_ΔLTG < 0 exactly when θ_DE > 0, and b_LTG < 0 when θ_DE > 0 (Proposition 1, Prediction 1)', () => {
    for (const theta of [-0.8, -0.3, 0.2, 0.9, 2]) {
      const { errorSlopes, returnSlopes } = impliedCoefficients(withParams({ theta }));
      expect(Math.sign(errorSlopes[0])).toBe(-Math.sign(theta));
      expect(Math.sign(returnSlopes[0])).toBe(-Math.sign(theta));
      if (theta > 0) expect(Math.max(errorSlopes[1], returnSlopes[1])).toBeLessThan(0);
    }
    const rational = impliedCoefficients(withParams({ theta: 0 }));
    expect([...rational.errorSlopes, ...rational.returnSlopes].every((b) => Math.abs(b) < 1e-12)).toBe(true);
  });
});

describe('errorRegression and returnRegression, Table 5 (pdf pp. 19–20)', () => {
  it('with θ_DE = 0 the error slopes are zero within three standard errors on a long path', () => {
    const fit = errorRegression(simulateOverreaction(seed, withParams({ theta: 0 }), 20000));
    fit.slopes.forEach((b, j) => expect(Math.abs(b)).toBeLessThan(3 * fit.standardErrors[j]));
  });

  it('with θ_DE > 0 both revision slopes are negative and near impliedCoefficients; with θ_DE < 0 they turn positive', () => {
    for (const theta of [0.9, -0.5]) {
      const params = withParams({ theta });
      const path = simulateOverreaction(seed, params, 20000);
      const implied = impliedCoefficients(params);
      for (const [fit, population] of [[errorRegression(path), implied.errorSlopes], [returnRegression(path), implied.returnSlopes]] as const) {
        expect(Math.sign(fit.slopes[0])).toBe(-Math.sign(theta));
        expect(Math.sign(fit.slopes[0])).toBe(Math.sign(population[0]));
        // Newey–West with five lags understates the error of overlapping five-year sums a little, hence four errors.
        fit.slopes.forEach((b, j) => expect(Math.abs(b - population[j])).toBeLessThan(4 * fit.standardErrors[j]));
      }
    }
  });

  it('pins the default path: both slopes negative, as in Table 5 (−0.84, −0.22 for errors; −0.64, −0.53 for returns)', () => {
    // Reference values of this library on seed 63, 200 years; Table 5's numbers are the paper's, on 1982–2015 data.
    const path = simulateOverreaction(seed, defaults, years);
    const error = errorRegression(path);
    const ret = returnRegression(path);
    expect(error.nobs).toBe(194);
    expect(error.lags).toBe(5);
    expect(error.slopes[0]).toBeCloseTo(-0.47153, 5);
    expect(error.slopes[1]).toBeCloseTo(-0.31544, 5);
    expect(error.standardized[0]).toBeCloseTo(-0.78594, 5);
    expect(error.standardized[1]).toBeCloseTo(-0.52578, 5);
    expect(error.r2).toBeCloseTo(0.35387, 5);
    expect(ret.slopes[0]).toBeCloseTo(-4.17520, 5);
    expect(ret.slopes[1]).toBeCloseTo(-2.76655, 5);
    expect(ret.standardized[0]).toBeCloseTo(-0.40007, 5);
    expect(ret.standardized[1]).toBeCloseTo(-0.26509, 5);
    expect(ret.r2).toBeCloseTo(0.09069, 5);
    [...error.tStats, ...ret.tStats].forEach((t) => expect(t).toBeLessThan(-2));
  });
});

describe('excessVolatility, Table 1 (pdf p. 10)', () => {
  it('prices under distorted beliefs are more volatile than under rational ones, and the ratio rises with θ_DE', () => {
    const ratios = [0, 0.5, 0.9, 1.5].map((theta) => excessVolatility(simulateOverreaction(seed, withParams({ theta }), 2000)).ratio);
    expect(ratios[0]).toBe(1);
    ratios.slice(1).forEach((ratio, j) => expect(ratio).toBeGreaterThan(ratios[j]));
  });

  it('pins the default path: constant-growth volatility is the volatility of Δd', () => {
    // Reference values of this library on seed 63, 200 years; Table 1 reports 14.8% for the S&P 500, 1982–2020.
    const path = simulateOverreaction(seed, defaults, years);
    const vol = excessVolatility(path);
    expect(vol.constantGrowth).toBeCloseTo(sd(path.dividendGrowth.slice(1)), 14);
    expect(vol.distorted).toBeCloseTo(0.18544, 5);
    expect(vol.rational).toBeCloseTo(0.10066, 5);
    expect(vol.ratio).toBeCloseTo(1.84217, 5);
  });
});

describe('shillerRationalPrice, footnote 8 (pdf p. 9), on shiller-monthly', () => {
  it('runs eq. (1) backwards from the Gordon terminal price, as the footnote’s sum does', () => {
    const fit = shillerRationalPrice(shiller);
    const T = fit.years.length - 1;
    // p*_T = log(D_T/(r − g)), and p*_0 = d_0 + Σ_{s<T} ρ^s(Δd_{s+1} + κ − r) + ρ^T(p*_T − d_T).
    expect(fit.logRational[T] - fit.logDividend[T]).toBeCloseTo(-Math.log(0.0848 - 0.0581), 14);
    let sum = 0;
    for (let s = 0; s < T; s++) sum += fit.rho ** s * (fit.logDividend[s + 1] - fit.logDividend[s] + fit.kappa - 0.0848);
    expect(fit.logRational[0]).toBeCloseTo(fit.logDividend[0] + sum + fit.rho ** T * (fit.logRational[T] - fit.logDividend[T]), 9);
    expect(() => shillerRationalPrice(shiller, { discountRate: 0.05, terminalGrowth: 0.05 })).toThrow(RangeError);
  });

  it('pins 1881–2020: the rational price is far less volatile than the price (Table 1: 14.8% and 0.7%, 1982–2020)', () => {
    // The committed file starts in 1881; the paper's Table 1 numbers are theirs, on its sample and method.
    const fit = shillerRationalPrice(shiller);
    expect([fit.years[0], fit.years.at(-1), fit.years.length]).toEqual([1881, 2020, 140]);
    expect(fit.meanPd).toBeCloseTo(3.27743, 5);
    expect(fit.sdPrice).toBeCloseTo(0.18004, 5);
    expect(fit.sdRational).toBeCloseTo(0.01512, 5);
    expect(fit.sdRational).toBeLessThan(fit.sdPrice / 10);
  });

  it('pins the paper’s window, December 1982 to December 2020', () => {
    const fit = shillerRationalPrice(shiller, { start: 1982 });
    expect([fit.years[0], fit.years.length]).toEqual([1982, 39]);
    expect(fit.rho).toBeCloseTo(0.97841, 5);
    expect(fit.sdPrice).toBeCloseTo(0.15710, 5);
    expect(fit.sdRational).toBeCloseTo(0.00284, 5);
  });
});
