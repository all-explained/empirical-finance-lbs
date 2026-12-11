import { describe, expect, it } from 'vitest';
import { loadSeries } from '../data/series';
import { inverse } from '../math/linalg';
import { normalExpectation } from '../math/quadrature';
import { mulberry32, normalRng } from '../math/rng';
import { trainingPrior, type NormalInverseGamma } from '../stats/bayes';
import { ols } from '../stats/ols';
import { quantile } from '../stats/stambaugh';
import {
  anticipatedUtilityPrices, ar1Learner, fixedParameters, historicalPrior, jlmPricing, learningSample, lookAheadPrior,
  pricedLearningPremium, realisedMinusExAnte, regimeFilter, regimeMle, revisionRegression, simulateLearningEconomy,
  type Ar1Parameters, type Ar1Prior, type RegimeParameters,
} from './consumptionLearning';
import { epsteinZinTheta } from './longRunRisk';
import { annualConsumption, quarterlySample } from './consumptionPuzzle';

const [annualSeries, cay, goyalMonthly] = await Promise.all([
  loadSeries('fred-consumption-annual'), loadSeries('fred-cay-quarterly'), loadSeries('goyal-welch-monthly'),
]);
const annual = annualConsumption(annualSeries);
const sample = quarterlySample(cay, goyalMonthly);
const windows = { jlm: learningSample(sample, 'jlm'), full: learningSample(sample, 'full') };
const historical = historicalPrior(annual);
const { preferences, leverage } = jlmPricing;

const expectNear = (actual: number, expected: number, tolerance: number) =>
  expect(Math.abs(actual - expected)).toBeLessThan(tolerance);

// A seeded quarterly AR(1) path from Δc_0 = start, one normal draw per quarter.
function ar1Path(seed: number, params: Ar1Parameters, quarters: number, start: number): number[] {
  const z = normalRng(seed);
  const dc = [start];
  for (let t = 1; t < quarters; t++) dc.push(params.a + params.phi * dc[t - 1] + params.sigma * z());
  return dc;
}

// A seeded two-state path: the chain starts in state 1 and moves with mulberry32(seed); shocks from normalRng(seed + 1).
function regimePath(seed: number, params: RegimeParameters, quarters: number): { states: number[]; dc: number[] } {
  const u = mulberry32(seed);
  const z = normalRng(seed + 1);
  const states: number[] = [];
  const dc: number[] = [];
  let state = 0;
  for (let t = 0; t < quarters; t++) {
    if (t > 0 && u() > params.stay[state]) state = 1 - state;
    states.push(state);
    dc.push(params.mu[state] + params.sigma[state] * z());
  }
  return { states, dc };
}

const twoStates: RegimeParameters = { mu: [0.008, -0.004], sigma: [0.003, 0.005], stay: [0.95, 0.8] };

describe('learningSample', () => {
  it('keeps 1952-Q2 to 2009-Q1 in the JLM window and every quarter in the full one', () => {
    expect(windows.jlm.dates[0]).toBe('1952-04-01');
    expect(windows.jlm.dates.at(-1)).toBe('2009-01-01');
    expect(windows.jlm.dates).toHaveLength(228);
    expect(windows.jlm.re).toEqual(sample.re.slice(0, 228));
    expect(windows.full).toBe(sample);
    expect(windows.full.dates.at(-1)).toBe('2025-10-01');
    expect(windows.full.dates).toHaveLength(295);
  });
});

describe('ar1Learner', () => {
  it('gives the known-parameter forecasts exactly under the fixed prior', () => {
    const params = { a: 0.003, phi: 0.4, sigma: 0.005 };
    const dc = ar1Path(11, params, 50, 0.005);
    const steps = ar1Learner({ kind: 'fixed', params }, dc);
    steps.forEach((step, t) => {
      expect(step.expectedNext).toBe(0.003 + 0.4 * dc[t]);
      expect(step.expectedNextButOne).toBe(0.003 + 0.4 * (0.003 + 0.4 * dc[t]));
      expect(step.mean).toEqual({ mean: 0.005, lower: 0.005, upper: 0.005 });
      if (t > 0) expect(step.revision).toBeCloseTo(0.4 * (dc[t] - 0.003 - 0.4 * dc[t - 1]), 15);
    });
    expect(steps[0].revision).toBeNaN();
  });

  it('ends at OLS on the committed JLM window under a near-flat prior, to 1e-6', () => {
    const flat: Ar1Prior = { kind: 'conjugate', belief: { mean: [0, 0], precision: [[1e-10, 0], [0, 1e-10]], shape: 1.5, scale: 1e-12 } };
    const dc = windows.jlm.dc;
    const fit = ols(dc.slice(1), [dc.slice(0, -1)]);
    const last = ar1Learner(flat, dc).at(-1)!;
    expect(Math.abs(last.a - fit.coefficients[0])).toBeLessThan(1e-6);
    expect(Math.abs(last.phi - fit.coefficients[1])).toBeLessThan(1e-6);
    expect(fit.coefficients[1]).toBeCloseTo(0.39235820670029375, 12);
  });

  it('makes revisions martingale differences when the prior is the true distribution of the parameters', () => {
    // 1000 seeded economies of 30 quarters. Each draws σ_ε² = ν₀s₀²/χ²_ν₀ and b ~ N(b₀, σ_ε² V₀) from the prior, then
    // a path from Δc_0 = 0.005; the economy's mean revision has mean zero under the agent's beliefs.
    const nu = 20;
    const s2 = 2e-5;
    const prior: NormalInverseGamma = { mean: [0.002, 0.4], precision: [[1 / 0.05, 0], [0, 1 / 500]], shape: nu / 2, scale: nu * s2 / 2 };
    const z = normalRng(2024);
    const means = Array.from({ length: 1000 }, (_, e) => {
      const chi2 = Array.from({ length: nu }, () => z() ** 2).reduce((sum, value) => sum + value, 0);
      const variance = nu * s2 / chi2;
      const params = { a: 0.002 + Math.sqrt(variance * 0.05) * z(), phi: 0.4 + Math.sqrt(variance * 500) * z(), sigma: Math.sqrt(variance) };
      const revisions = ar1Learner({ kind: 'conjugate', belief: prior }, ar1Path(5000 + e, params, 30, 0.005)).slice(1).map((step) => step.revision);
      return revisions.reduce((sum, value) => sum + value, 0) / revisions.length;
    });
    const average = means.reduce((sum, value) => sum + value, 0) / means.length;
    const se = Math.sqrt(means.reduce((sum, value) => sum + (value - average) ** 2, 0) / (means.length - 1) / means.length);
    expect(Math.abs(average)).toBeLessThan(3 * se);
  });

  it('puts the delta-method interval of μ_c within 3% of its width of posterior draws (JLM window, historical prior)', () => {
    const dc = windows.jlm.dc;
    const last = ar1Learner(historical, dc).at(-1)!;
    // The final posterior, rebuilt in one batch, and 20000 seeded draws of σ_ε² and b; ν = 2·shape is an integer here.
    if (historical.kind !== 'conjugate') throw new Error('historical prior is conjugate');
    const prior = historical.belief;
    const X = dc.slice(0, -1).map((value) => [1, value]);
    const precision = prior.precision.map((row, i) => row.map((value, j) => value + X.reduce((sum, x) => sum + x[i] * x[j], 0)));
    const nu = 2 * (prior.shape + X.length / 2);
    expect(Number.isInteger(nu)).toBe(true);
    const V = inverse(precision);
    const chol = [Math.sqrt(V[0][0]), V[0][1] / Math.sqrt(V[0][0])];
    const chol11 = Math.sqrt(V[1][1] - chol[1] ** 2);
    const z = normalRng(99);
    const variance = (last.sigma ** 2) * (nu - 2); // E[σ²](ν − 2) = ν s²: the IG scale times 2
    const draws = Array.from({ length: 20000 }, () => {
      const chi2 = Array.from({ length: nu }, () => z() ** 2).reduce((sum, value) => sum + value, 0);
      const s = Math.sqrt(variance / chi2);
      const [z0, z1] = [z(), z()];
      const a = last.a + s * chol[0] * z0;
      const phi = last.phi + s * (chol[1] * z0 + chol11 * z1);
      return a / (1 - phi);
    });
    const width = last.mean.upper - last.mean.lower;
    expect(Math.abs(quantile(draws, 0.05) - last.mean.lower)).toBeLessThan(0.03 * width);
    expect(Math.abs(quantile(draws, 0.95) - last.mean.upper)).toBeLessThan(0.03 * width);
  });

  it('pins the last-quarter posteriors of μ_c and φ_c on both windows under the historical prior', () => {
    // Quarterly decimals: μ_c 0.53% [0.44%, 0.61%] and φ_c 0.43 [0.34, 0.53] at 2009-Q1; the 2020 quarters pull φ_c
    // to −0.02 [−0.12, 0.07] and double σ_ε by 2025-Q4.
    const pins = {
      jlm: {
        mean: [0.00525070681669731, 0.004403673838506159, 0.006097739794888462],
        persistence: [0.43247877733712425, 0.3383054637539602, 0.5266520909202883],
        sigma: 0.004557104024621464,
      },
      full: {
        mean: [0.004840587652402444, 0.004026295155443617, 0.005654880149361271],
        persistence: [-0.02227888113575308, -0.11572741951299205, 0.0711696572414859],
        sigma: 0.008912619999959766,
      },
    };
    for (const window of ['jlm', 'full'] as const) {
      const last = ar1Learner(historical, windows[window].dc).at(-1)!;
      const pin = pins[window];
      [last.mean.mean, last.mean.lower, last.mean.upper].forEach((value, i) => expect(value).toBeCloseTo(pin.mean[i], 12));
      [last.persistence.mean, last.persistence.lower, last.persistence.upper].forEach((value, i) => expect(value).toBeCloseTo(pin.persistence[i], 10));
      expect(last.sigma).toBeCloseTo(pin.sigma, 12);
    }
  });
});

describe('priors', () => {
  it('historicalPrior converts the 1930–1946 annual AR(1) to quarters', () => {
    const years = annual.dates.map((date) => Number(date.slice(0, 4)));
    const dc = annual.dc.filter((_, t) => years[t] >= 1930 && years[t] <= 1946);
    const fit = ols(dc.slice(1), [dc.slice(0, -1)]);
    const ssr = fit.residuals.reduce((sum, e) => sum + e * e, 0);
    if (historical.kind !== 'conjugate') throw new Error('historical prior is conjugate');
    const { mean, precision, shape, scale } = historical.belief;
    expect(mean[0]).toBeCloseTo(fit.coefficients[0] / 4, 15);
    expect(mean[1]).toBeCloseTo(fit.coefficients[1], 14);
    expect(shape).toBe(7);
    expect(scale).toBeCloseTo(ssr / 32, 16);
    // Cov(b_q | σ_q²) = σ_q² V_q must equal σ_A² D V_A D with σ_A² = 16 σ_q², D = diag(1/4, 1): V_q = 16 D V_A D.
    const annualPrior = trainingPrior(dc.slice(0, -1).map((value) => [1, value]), dc.slice(1));
    const Vq = inverse(precision);
    const VA = inverse(annualPrior.precision);
    expect(Vq[0][0] / VA[0][0]).toBeCloseTo(1, 12);
    expect(Vq[0][1] / (4 * VA[0][1])).toBeCloseTo(1, 12);
    expect(Vq[1][1] / (16 * VA[1][1])).toBeCloseTo(1, 12);
    // 1930–1946: annual persistence 0.56 and quarterly intercept 0.31%, so μ_q = 0.71% a quarter.
    expect(mean[1]).toBeCloseTo(0.5603747578611373, 12);
    expect(mean[0]).toBeCloseTo(0.003138836367590094, 14);
  });

  it('lookAheadPrior and fixedParameters sit at the full-sample OLS estimates', () => {
    const dc = windows.jlm.dc;
    const fit = ols(dc.slice(1), [dc.slice(0, -1)]);
    const s2 = fit.residuals.reduce((sum, e) => sum + e * e, 0) / (dc.length - 3);
    const look = lookAheadPrior(dc);
    if (look.kind !== 'conjugate') throw new Error('look-ahead prior is conjugate');
    expect(look.belief.mean[0]).toBeCloseTo(fit.coefficients[0], 14);
    expect(look.belief.mean[1]).toBeCloseTo(fit.coefficients[1], 12);
    expect(look.belief.shape).toBe(10);
    expect(look.belief.scale).toBeCloseTo(10 * s2, 16);
    expect(look.belief.precision[0][0]).toBeCloseTo(20, 12);
    const fixed = fixedParameters(dc);
    if (fixed.kind !== 'fixed') throw new Error('fixed prior is a point mass');
    expect(fixed.params.a).toBeCloseTo(fit.coefficients[0], 14);
    expect(fixed.params.phi).toBeCloseTo(fit.coefficients[1], 12);
    expect(fixed.params.sigma).toBeCloseTo(Math.sqrt(s2), 14);
  });
});

describe('regimeFilter', () => {
  it('matches a direct enumeration of all 2⁶ state paths on six quarters, to 1e-10', () => {
    const dc = [0.006, -0.002, 0.009, 0.004, -0.007, 0.01];
    const { mu, sigma, stay } = twoStates;
    const first = (1 - stay[1]) / (2 - stay[0] - stay[1]);
    const density = (x: number, j: number) => Math.exp(-0.5 * ((x - mu[j]) / sigma[j]) ** 2) / (sigma[j] * Math.sqrt(2 * Math.PI));
    let total = 0;
    let lastInOne = 0;
    for (let path = 0; path < 64; path++) {
      const states = dc.map((_, t) => (path >> t) & 1);
      let probability = states[0] === 0 ? first : 1 - first;
      states.forEach((s, t) => {
        if (t > 0) probability *= s === states[t - 1] ? stay[s] : 1 - stay[states[t - 1]];
        probability *= density(dc[t], s);
      });
      total += probability;
      if (states[5] === 0) lastInOne += probability;
    }
    const { steps, logLikelihood } = regimeFilter(twoStates, dc);
    expect(Math.abs(logLikelihood - Math.log(total))).toBeLessThan(1e-10);
    expect(steps[5].probability[0]).toBeCloseTo(lastInOne / total, 12);
    // E_t[Δc_{t+1}] from P(s_{t+1} = 1) = p π_11 + (1 − p)(1 − π_22).
    const p = steps[5].probability[0];
    const next = p * stay[0] + (1 - p) * (1 - stay[1]);
    expect(steps[5].expectedNext).toBeCloseTo(next * mu[0] + (1 - next) * mu[1], 15);
    expect(steps[5].revision).toBeCloseTo(steps[5].expectedNext - steps[4].expectedNextButOne, 16);
  });

  it('recovers the planted states of a seeded 2000-quarter path', () => {
    const { states, dc } = regimePath(3, twoStates, 2000);
    const { steps } = regimeFilter(twoStates, dc);
    const hits = steps.filter((step, t) => (step.probability[0] > 0.5 ? 0 : 1) === states[t]).length;
    // The filtered probability above ½ picks the planted state in 97.55% of quarters.
    expect(hits / 2000).toBeCloseTo(0.9755, 10);
    expect(hits / 2000).toBeGreaterThan(0.95);
  });
});

describe('regimeMle', () => {
  it('recovers seeded parameters of 1500 quarters and beats the true likelihood', () => {
    const { dc } = regimePath(5, twoStates, 1500);
    const fit = regimeMle(dc);
    expect(fit.converged).toBe(true);
    // Within about two standard errors: 0.05 and 0.03 points of quarterly growth on the means and volatilities, and
    // 0.05 on π_22, whose standard error is near √(0.8 · 0.2/300) = 0.023 with some 300 quarters in state 2.
    // The estimates: μ 0.81%, −0.38%; σ 0.30%, 0.51%; π 0.956, 0.838.
    fit.params.mu.forEach((value, j) => expectNear(value, twoStates.mu[j], 5e-4));
    fit.params.sigma.forEach((value, j) => expectNear(value, twoStates.sigma[j], 3e-4));
    fit.params.stay.forEach((value, j) => expectNear(value, twoStates.stay[j], 0.05));
    expect(fit.logLikelihood).toBeGreaterThanOrEqual(regimeFilter(twoStates, dc).logLikelihood);
  });

  it('pins the estimates on the committed JLM window and the variance split of the full window', () => {
    // 1952-Q2–2009-Q1: expansions grow 0.69% a quarter and last 1/(1 − 0.937) ≈ 16 quarters; recessions 0.11%.
    const fit = regimeMle(windows.jlm.dc);
    expect(fit.converged).toBe(true);
    [0.0069067925593911325, 0.0010625192024544487].forEach((value, j) => expectNear(fit.params.mu[j], value, 1e-7));
    [0.0034453037968265, 0.00450944701893195].forEach((value, j) => expectNear(fit.params.sigma[j], value, 1e-7));
    [0.9369677647702142, 0.8429376203506278].forEach((value, j) => expectNear(fit.params.stay[j], value, 1e-5));
    expect(fit.logLikelihood).toBeCloseTo(923.6680036995277, 7);
    // To 2025-Q4 the 2020 quarters make the second state a high-volatility one with the same mean.
    const full = regimeMle(windows.full.dc);
    expectNear(full.params.mu[0] - full.params.mu[1], 0, 1e-7);
    expect(full.params.sigma[1] / full.params.sigma[0]).toBeGreaterThan(10);
  });
});

describe('revisionRegression', () => {
  it('aligns returns, revisions and controls as a direct OLS does, for both timings', () => {
    const steps = ar1Learner(historical, windows.jlm.dc);
    const { dc, re } = windows.jlm;
    const T = dc.length;
    // Beginning: return of quarter q with the revision after Δc_{q+1}; rows q = 40, …, T − 2.
    const rows = Array.from({ length: T - 1 - 40 }, (_, k) => k + 40);
    const direct = ols(rows.map((q) => re[q]), [rows.map((q) => steps[q + 1].revision), rows.map((q) => dc[q + 1]), rows.map((q) => dc[q])],
      { errors: 'newey-west', lags: 3 });
    const fit = revisionRegression(steps, windows.jlm);
    expect(fit.coefficients).toEqual(direct.coefficients);
    expect(fit.tStat).toBe(direct.tStats[1]);
    expect(fit.nobs).toBe(T - 41);
    expect([fit.first, fit.last]).toEqual([windows.jlm.dates[40], windows.jlm.dates[T - 2]]);
    const endRows = rows.map((q) => q + 1);
    const end = ols(endRows.map((q) => re[q]), [endRows.map((q) => steps[q].revision), endRows.map((q) => dc[q]), endRows.map((q) => dc[q - 1])],
      { errors: 'newey-west', lags: 3 });
    expect(revisionRegression(steps, windows.jlm, { timing: 'end' }).coefficients).toEqual(end.coefficients);
  });

  it('pins the slopes and Newey–West t-statistics on both windows', () => {
    // [slope, t] without controls, with Δc_{t+1} and Δc_t, and (JLM window) with the regime benchmark's revision too.
    const pins = {
      jlm: {
        historical: [[11.130958782068426, 3.1627778752919187], [95.01232166773137, 1.898561288156765], [111.19244976085197, 2.1586758180369268]],
        lookAhead: [[14.440904729752171, 3.4234986724644623], [77.57318713288426, 1.9629209183295422], [62.71171555619511, 1.5070263001107609]],
      },
      full: {
        historical: [[3.804248467086068, 6.924550760768061], [-1.7566132614487473, -0.8028108213499624]],
        lookAhead: [[4.8034578762827245, 6.608617073236045], [-2.3437989697666235, -1.2246852821080658]],
      },
    };
    for (const window of ['jlm', 'full'] as const) {
      const s = windows[window];
      for (const [name, prior] of [['historical', historical], ['lookAhead', lookAheadPrior(s.dc)]] as const) {
        const steps = ar1Learner(prior, s.dc);
        const fits = [revisionRegression(steps, s, { controls: false }), revisionRegression(steps, s)];
        // The full window's benchmark has equal state means, so its revisions are rounding noise: no third column.
        if (window === 'jlm') fits.push(revisionRegression(steps, s, { benchmark: regimeFilter(regimeMle(s.dc).params, s.dc).steps }));
        fits.forEach((fit, k) => {
          const [slope, t] = pins[window][name][k];
          expect(fit.slope / slope).toBeCloseTo(1, 6);
          expect(fit.tStat / t).toBeCloseTo(1, 6);
        });
      }
    }
  });
});

describe('anticipatedUtilityPrices', () => {
  it('equals the closed-form i.i.d. Epstein–Zin ratios and riskless rate, to 1e-10', () => {
    const { delta, gamma, psi } = preferences;
    const [mu, sigma] = [0.005, 0.0045];
    const beliefs = [0.004, 0.007].map((dc) => ({ dc, a: mu, phi: 0, sigma }));
    const prices = anticipatedUtilityPrices(beliefs, preferences, leverage);
    const theta = epsteinZinTheta(gamma, psi);
    // PC/(1 + PC) = G = δ exp((1 − 1/ψ)μ + ½(1 − γ)(1 − 1/ψ)σ²); m = θ log δ − (θ − 1) log G − γ Δc.
    const logG = Math.log(delta) + (1 - 1 / psi) * mu + 0.5 * (1 - gamma) * (1 - 1 / psi) * sigma ** 2;
    const m0 = theta * Math.log(delta) - (theta - 1) * logG;
    const logH = m0 - gamma * mu + mu + 0.5 * (leverage - gamma) ** 2 * sigma ** 2;
    expect(prices.pc[0]).toBeCloseTo(logG - Math.log(-Math.expm1(logG)), 10);
    expect(prices.pd[1]).toBeCloseTo(logH - Math.log(-Math.expm1(logH)), 10);
    expect(prices.riskFree[0]).toBeCloseTo(-(m0 - gamma * mu + 0.5 * gamma ** 2 * sigma ** 2), 12);
  });

  it('matches a numerical solution of the AR(1) pricing equations at φ_c = 0.4', () => {
    // Exact: pc(x) = log δ + θ⁻¹ log E[exp((1 − γ)Δc' + θ log(1 + e^{pc(x')}))] and
    // pd(x) = log E[exp(m(x, x') + Δd' + log(1 + e^{pd(x')}))], with Δc' = μ + x + σz, x' = φ(x + σz),
    // Δd' = μ + β_{d,c}(x + σz), m = θ log δ − (θ/ψ)Δc' + (θ − 1) r_c. Solved on a grid of x by iteration from the
    // log-linear solution, with 20-node Gauss–Hermite quadrature and linear interpolation.
    const { delta, gamma, psi } = preferences;
    const theta = epsteinZinTheta(gamma, psi);
    const params = { a: 0.003, phi: 0.4, sigma: 0.0045 };
    const mu = params.a / (1 - params.phi);
    const sdX = params.phi * params.sigma / Math.sqrt(1 - params.phi ** 2);
    const grid = Array.from({ length: 41 }, (_, i) => -8 * sdX + (16 * sdX * i) / 40);
    const linear = (x: number) => {
      const prices = anticipatedUtilityPrices([{ dc: mu + x / params.phi, ...params }, { dc: mu, ...params }], preferences, leverage);
      return { pc: prices.pc[0], pd: prices.pd[0] };
    };
    const interpolate = (values: number[], x: number) => {
      const position = Math.min(Math.max((x - grid[0]) / (grid[1] - grid[0]), 0), 39.999999);
      const i = Math.floor(position);
      return values[i] + (position - i) * (values[i + 1] - values[i]);
    };
    let pc = grid.map((x) => linear(x).pc);
    for (let iteration = 0; iteration < 3000; iteration++) {
      pc = grid.map((x) => Math.log(delta) + Math.log(normalExpectation((z) => Math.exp((1 - gamma) * (mu + x + params.sigma * z)
        + theta * Math.log1p(Math.exp(interpolate(pc, params.phi * (x + params.sigma * z)))) - theta * 5), 20)) / theta + 5);
    }
    let pd = grid.map((x) => linear(x).pd);
    for (let iteration = 0; iteration < 3000; iteration++) {
      pd = grid.map((x, i) => Math.log(normalExpectation((z) => {
        const shock = x + params.sigma * z;
        const next = params.phi * shock;
        const rc = Math.log1p(Math.exp(interpolate(pc, next))) - pc[i] + mu + shock;
        const m = theta * Math.log(delta) - (theta / psi) * (mu + shock) + (theta - 1) * rc;
        return Math.exp(m + mu + leverage * shock + Math.log1p(Math.exp(interpolate(pd, next))));
      }, 20)));
    }
    // At x = 0 the linearisation errs by 6e-7 in pc and 8e-5 in pd (the levered claim moves more); slopes agree to 1e-5.
    const span = grid[24] - grid[16];
    expectNear(pc[20], linear(0).pc, 1e-5);
    expectNear(pd[20], linear(0).pd, 2e-4);
    expect((pc[24] - pc[16]) / (linear(grid[24]).pc - linear(grid[16]).pc)).toBeCloseTo(1, 5);
    expect((pd[24] - pd[16]) / (linear(grid[24]).pd - linear(grid[16]).pd)).toBeCloseTo(1, 5);
    expect((linear(grid[24]).pc - linear(grid[16]).pc) / span).toBeCloseTo(0.5539257383875708, 10);
  });

  it('makes the ex-post mean equal the ex-ante premium at fixed beliefs, within three standard errors', () => {
    const truth = { a: 0.003, phi: 0.4, sigma: 0.0045 };
    const path = simulateLearningEconomy(17, { truth, prior: { kind: 'fixed', params: truth }, preferences, leverage }, 40000);
    const { excess, exAnte } = path.prices;
    const average = excess.reduce((sum, value) => sum + value, 0) / excess.length;
    const sd = Math.sqrt(excess.reduce((sum, value) => sum + (value - average) ** 2, 0) / (excess.length - 1));
    expect(Math.abs(average - exAnte[0])).toBeLessThan(3 * sd / Math.sqrt(excess.length));
  });

  it('pins the realised and ex-ante premia on both windows after JLM’s 40-quarter burn-in', () => {
    // [realised, ex ante], annual decimals: learning ends with a realised premium below the ex-ante one here.
    const pins = {
      jlm: {
        historical: [0.005982257365526631, 0.010028791384128988],
        lookAhead: [0.000625282876607456, 0.0062632492375000745],
        fixed: [0.007974935638459482, 0.006203674861359511],
      },
      full: {
        historical: [0.0012203082350083938, 0.010057580920582433],
        lookAhead: [-0.00303664654370222, 0.006856135192705695],
        fixed: [0.009833028408241058, 0.009778099644524328],
      },
    };
    for (const window of ['jlm', 'full'] as const) {
      const dc = windows[window].dc;
      for (const [name, prior] of [['historical', historical], ['lookAhead', lookAheadPrior(dc)], ['fixed', fixedParameters(dc)]] as const) {
        const { means } = anticipatedUtilityPrices(ar1Learner(prior, dc).slice(40), preferences, leverage);
        expect(means.realised).toBeCloseTo(pins[window][name][0], 12);
        expect(means.exAnte).toBeCloseTo(pins[window][name][1], 12);
      }
    }
  });
});

describe('pricedLearningPremium', () => {
  const base = { ...preferences, mean: 0.005, sigma: 0.0045 };
  it('tends to the i.i.d. premium γσ² as the posterior variance goes to zero', () => {
    const limit = pricedLearningPremium({ ...base, posteriorVariance: 1e-14 });
    expect(limit.premium / limit.iidPremium).toBeCloseTo(1, 4);
    const exact = pricedLearningPremium({ ...base, posteriorVariance: 0 });
    expect(exact.premium).toBeCloseTo(10 * 0.0045 ** 2, 16);
  });

  it('multiplies the premium seventeenfold with forty quarters of data, and rises with the posterior variance', () => {
    // τ² = σ²/40, so 𝒦 = 1/41; with ρ_c = 0.99543, λ_u = 10 + 9⅓ ρ_c 𝒦/(1 − ρ_c) = 59.6 and β_c = 2.77.
    const forty = pricedLearningPremium({ ...base, posteriorVariance: 0.0045 ** 2 / 40 });
    expect(forty.gain).toBeCloseTo(1 / 41, 15);
    expect(forty.rho).toBeCloseTo(0.9954319500714649, 12);
    expect(forty.priceOfRisk).toBeCloseTo(10 + (10 - 1 / 1.5) * forty.rho * forty.gain / (1 - forty.rho), 10);
    expect(forty.priceOfRisk).toBeCloseTo(59.605936599490576, 7);
    expect(forty.loading).toBeCloseTo(2.771640592838949, 9);
    expect(forty.premium).toBeCloseTo(0.00342906188311574, 12);
    const premia = [0, 1 / 160, 1 / 40, 1 / 10].map((share) => pricedLearningPremium({ ...base, posteriorVariance: 0.0045 ** 2 * share }).premium);
    premia.slice(1).forEach((premium, i) => expect(premium).toBeGreaterThan(premia[i]));
  });
});

describe('simulateLearningEconomy and realisedMinusExAnte', () => {
  it('is seeded, starts at the true mean, and runs the learner and the prices on its path', () => {
    const truth = { a: 0.003, phi: 0.4, sigma: 0.0045 };
    const prior = lookAheadPrior(ar1Path(1, truth, 200, 0.005));
    const path = simulateLearningEconomy(8, { truth, prior, preferences, leverage }, 120);
    expect(path.dc[0]).toBeCloseTo(0.005, 15);
    expect(path.dc).toEqual(ar1Path(8, truth, 120, 0.005));
    expect(path.beliefs).toEqual(ar1Learner(prior, path.dc));
    expect(path.prices).toEqual(anticipatedUtilityPrices(path.beliefs, preferences, leverage));
    expect(realisedMinusExAnte(path)).toBe(path.prices.means.realised - path.prices.means.exAnte);
  });

  it('gives a realised premium above the ex-ante one when the prior is pessimistic about mean growth', () => {
    // The agent starts at μ_c = 0.17% a quarter against a true 0.5% and revises up for 30 years: 4.3 points a year.
    const truth = { a: 0.003, phi: 0.4, sigma: 0.0045 };
    const pessimist: Ar1Prior = { kind: 'conjugate', belief: { mean: [0.001, 0.4], precision: [[1e5, 0], [0, 100]], shape: 10, scale: 10 * 0.0045 ** 2 } };
    expect(realisedMinusExAnte(simulateLearningEconomy(8, { truth, prior: pessimist, preferences, leverage }, 120))).toBeCloseTo(0.04319018386505902, 12);
  });
});
