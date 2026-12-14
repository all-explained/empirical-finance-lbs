/**
 * Every number in chapter 8, recomputed from ff3-monthly and the seeded simulation through the library: the hook,
 * the widget presets the "Try this" prompts quote, the numbers in the derivations and each line of the worked example
 * (both against the data and as the printed arithmetic). If the data or the library changes, this test fails before
 * the chapter drifts.
 */
import { describe, expect, test } from 'vitest';
import ff3 from '../src/data/series/ff3-monthly.json';
import type { Series } from '../src/lib/data/series';
import { arithmeticMean, excessReturn, ff3MarketReturns, sampleVariance, simpleReturn } from '../src/lib/finance/returns';
import { crraSdfMoments } from '../src/lib/finance/consumptionPuzzle';
import {
  betaPricing, covarianceTerms, crraSdf, eulerSides, hjBoundSharpe, hjRegion, investorSdf, optimalHolding, price, priceSplit,
  riskFreeRate, riskPremiumFromCovariance, savingConsumption,
} from '../src/lib/finance/sdf';
import { annualiseMean, annualiseVolatility } from '../src/lib/stats/moments';
import {
  CONSUMPTION, crraMoments, DEFAULT_SEED, DEFAULT_STATES, marketSharpe, PAYOFFS, POWER_CURVE, probabilities, SAVER, SAVER_START,
  twoStateAsset,
} from '../src/components/plots/sdfSamples';

const series = ff3 as unknown as Series<'ff3-monthly'>;
const fixed = (v: number, digits: number) => v.toFixed(digits);
const percent = (v: number, digits: number) => (v * 100).toFixed(digits);
const full = marketSharpe(series, '1926-07-01');
const { market, rf } = ff3MarketReturns(series);
const excess = market.map((m, t) => m - rf[t]);

const pi = probabilities(DEFAULT_STATES);
const sdf = DEFAULT_STATES.sdf;
const rfWidget = riskFreeRate(sdf, pi);
function priced(payoff: readonly number[]) {
  const p = price(payoff, sdf, pi);
  const meanPayoff = price(payoff, [1, 1], pi);
  const re = payoff.map((x) => excessReturn(simpleReturn(p, x), rfWidget));
  return { p, meanPayoff, expectedReturn: simpleReturn(p, meanPayoff), premium: riskPremiumFromCovariance(sdf, re, pi), ...betaPricing(sdf, re, pi) };
}
const lowestGamma = (seed: number) => {
  let gamma = 0;
  while (crraMoments(gamma, seed).maxSharpe < full.sharpe) gamma++;
  return gamma;
};

describe('chapter 8 prose numbers', () => {
  test('hook: the market excess return in ff3-monthly', () => {
    expect([full.start, full.end, full.months]).toEqual(['1926-07-01', '2026-08-01', 1202]);
    expect(percent(annualiseMean(arithmeticMean(excess)), 1)).toBe('8.3');
    expect(percent(annualiseVolatility(Math.sqrt(sampleVariance(excess))), 1)).toBe('18.4');
    expect(fixed(full.sharpe, 2)).toBe('0.45');
    expect(percent(full.sharpe, 0)).toBe('45'); // σ(M) at least 45% of its mean
  });

  test('intuition: the two-state widget', () => {
    expect([pi, sdf]).toEqual([[0.5, 0.5], [1.1, 0.8]]);
    const [stock, bond, insurance] = [PAYOFFS.stock, PAYOFFS.bond, PAYOFFS.insurance].map(priced);
    expect([stock, bond, insurance].map((a) => fixed(a.meanPayoff, 2))).toEqual(['1.05', '1.05', '1.05']);
    expect([fixed(stock.p, 3), fixed(bond.p, 3), fixed(insurance.p, 3)]).toEqual(['0.960', '0.998', '1.035']);
    expect([fixed(price([1, 1], sdf, pi), 2), percent(rfWidget, 1)]).toEqual(['0.95', '5.3']);
    expect(percent(bond.expectedReturn, 1)).toBe('5.3');
    expect([PAYOFFS.stock, PAYOFFS.insurance]).toEqual([[0.8, 1.3], [1.3, 0.8]]);
    expect([percent(stock.expectedReturn, 1), percent(stock.premium, 1)]).toEqual(['9.4', '4.1']);
    expect([percent(insurance.expectedReturn, 1), percent(insurance.premium, 1)]).toEqual(['1.4', '-3.8']);
    // The covariance premium equals E[R] − R^f, computed directly.
    expect(stock.premium).toBeCloseTo(stock.expectedReturn - rfWidget, 12);
  });

  test('formalisation: power utility and the beta form', () => {
    expect(fixed(crraSdf(0.99, 5, 1.02), 2)).toBe('0.90');
    expect(fixed(crraSdf(0.99, 5, 0.98), 2)).toBe('1.10');
    const stock = priced(PAYOFFS.stock);
    expect([fixed(stock.beta, 2), fixed(stock.lambda, 3), percent(stock.beta * stock.lambda, 1)]).toEqual(['-1.74', '-0.024', '4.1']);
  });

  test('playground: the seeded power-utility SDF', () => {
    expect([CONSUMPTION.delta, CONSUMPTION.draws, CONSUMPTION.growthMean, CONSUMPTION.growthVol, DEFAULT_SEED]).toEqual([0.99, 2000, 0.02, 0.02, 1]);
    expect(fixed(crraMoments(5, DEFAULT_SEED).maxSharpe, 2)).toBe('0.10');
    expect(lowestGamma(DEFAULT_SEED)).toBe(22);
    expect(lowestGamma(DEFAULT_SEED)).toBeGreaterThan(20); // "a risk aversion above 20"
    expect(percent(crraMoments(22, DEFAULT_SEED).riskFree, 1)).toBe('41.5');
    expect([1, 2, 3, 4, 5].map(lowestGamma)).toEqual([22, 22, 23, 23, 22]);
    // "far above any rate in the data": the highest monthly T-bill rate, annualised.
    expect(annualiseMean(Math.max(...rf))).toBeLessThan(0.2);
  });

  test('playground: limits of the estimated Sharpe ratio', () => {
    expect(fixed(full.standardError, 2)).toBe('0.10');
    expect(fixed(Math.sqrt(12 / full.months), 2)).toBe('0.10');
    expect([fixed(full.sharpe - 2 * full.standardError, 2), fixed(full.sharpe + 2 * full.standardError, 2)]).toEqual(['0.25', '0.65']);
    const since1963 = marketSharpe(series, '1963-07-01');
    const since2000 = marketSharpe(series, '2000-01-01');
    expect([fixed(since1963.sharpe, 2), fixed(since2000.sharpe, 2)]).toEqual(['0.47', '0.48']);
    expect([fixed(since1963.standardError, 2), fixed(since2000.standardError, 2)]).toEqual(['0.13', '0.19']);
    const meanRf = annualiseMean(arithmeticMean(rf));
    expect([percent(meanRf, 1), fixed(1 + meanRf, 3), fixed(1 / (1 + meanRf), 2)]).toEqual(['3.2', '1.032', '0.97']);
    expect(fixed(hjRegion([1 / (1 + meanRf)], full.sharpe)[0], 2)).toBe('0.44');
  });

  test('the saver widget (8.1)–(8.5)', () => {
    expect([SAVER.incomeToday, SAVER.incomeNext, SAVER.price, SAVER.payoff, SAVER.gamma, SAVER.delta, SAVER_START])
      .toEqual([1.5, [0.5, 0.5], 0.96, PAYOFFS.stock, 5, 0.99, 0]);
    const start = eulerSides(SAVER, SAVER_START);
    expect([fixed(start.cost, 3), fixed(start.benefit, 1)]).toEqual(['0.126', '33.3']);
    const best = optimalHolding(SAVER);
    expect(fixed(best, 3)).toBe('0.514');
    const m = investorSdf(SAVER, best);
    expect(m.map((v) => fixed(v, 2))).toEqual(['1.63', '0.47']);
    expect(fixed(price(SAVER.payoff, m, SAVER.probabilities), 3)).toBe('0.960');
    const c = savingConsumption(SAVER, best);
    expect(c.today).toBeGreaterThan(0);
    // Away from the best holding, the saver's own SDF misprices the stock.
    expect(Math.abs(price(SAVER.payoff, investorSdf(SAVER, 0.3), SAVER.probabilities) - 0.96)).toBeGreaterThan(0.01);
  });

  test('state prices (8.6), the risk-free rate (8.9) and their figure', () => {
    const q = DEFAULT_STATES.sdf.map((m, s) => pi[s] * m);
    expect(q.map((v) => fixed(v, 2))).toEqual(['0.55', '0.40']);
    expect([fixed(0.55 * 0.8, 2), fixed(0.4 * 1.3, 2), fixed(0.44 + 0.52, 2)]).toEqual(['0.44', '0.52', '0.96']);
    expect(fixed(price(PAYOFFS.stock, sdf, pi), 2)).toBe('0.96');
    expect(fixed((0.55 * 0.8 + 0.4 * 1.3) / 0.96, 10)).toBe(fixed(1, 10));
    expect([fixed(0.55 + 0.4, 2), fixed(1 / 0.95, 6)]).toEqual(['0.95', '1.052632']);
  });

  test('power utility (8.7), its derivation and the curve widget', () => {
    expect([POWER_CURVE.delta, POWER_CURVE.gamma, POWER_CURVE.growth]).toEqual([0.99, 5, [0.98, 1.02]]);
    expect([fixed(1.02 ** 5, 5), fixed(0.99 / 1.10408, 5), fixed(crraSdf(0.99, 5, 1.02), 5)]).toEqual(['1.10408', '0.89667', '0.89667']);
    expect([fixed(0.98 ** 5, 5), fixed(0.99 / 0.90392, 5), fixed(crraSdf(0.99, 5, 0.98), 5)]).toEqual(['0.90392', '1.09523', '1.09523']);
    expect([fixed(crraSdf(0.99, 5, 1.02), 2), fixed(crraSdf(0.99, 5, 0.98), 2)]).toEqual(['0.90', '1.10']);
    expect([crraSdf(0.99, 0, 0.98), crraSdf(0.99, 0, 1.02)]).toEqual([0.99, 0.99]);
    expect([fixed(crraSdf(0.99, 20, 0.98), 2), fixed(crraSdf(0.99, 20, 1.02), 2)]).toEqual(['1.48', '0.67']);
  });

  test('the split (8.10), the covariance view (8.11)–(8.13) and the beta view (8.14)', () => {
    const split = priceSplit(PAYOFFS.stock, sdf, pi);
    expect([fixed(split.discounted, 4), fixed(split.covariance, 4)]).toEqual(['0.9975', '-0.0375']);
    expect([fixed(0.95 * 1.05, 4), fixed(0.5 * 0.15 * -0.25 + 0.5 * -0.15 * 0.25, 4), fixed(0.9975 - 0.0375, 2)]).toEqual(['0.9975', '-0.0375', '0.96']);
    expect(fixed(priceSplit(PAYOFFS.insurance, sdf, pi).covariance, 4)).toBe('0.0375');
    expect(priceSplit(PAYOFFS.bond, sdf, pi).covariance).toBeCloseTo(0, 14);
    const [stock, bond, insurance] = [PAYOFFS.stock, PAYOFFS.bond, PAYOFFS.insurance].map((x) => twoStateAsset(x, sdf, pi));
    expect(stock.terms.map((t) => fixed(t, 4))).toEqual(['-0.0195', '-0.0195']);
    expect(insurance.terms.map((t) => fixed(t, 4))).toEqual(['0.0181', '0.0181']);
    expect(bond.terms.every((t) => Math.abs(t) < 1e-12)).toBe(true);
    expect(Math.abs(price(stock.re, sdf, pi))).toBeLessThan(1e-12); // (8.11)
    // The chain of the (8.12) derivation, printed.
    expect([0.8 / 0.96, 1.3 / 0.96].map((v) => fixed(v, 10))).toEqual([fixed(5 / 6, 10), fixed(65 / 48, 10)]);
    expect([fixed((65 / 48 - 5 / 6) / 2, 10), fixed(25 / 96, 6)]).toEqual([fixed(25 / 96, 10), '0.260417']);
    expect(stock.dRe.map((d) => fixed(d, 6))).toEqual(['-0.260417', '0.260417']);
    expect([fixed(-0.15 * 25 / 96, 7), fixed(-3.75 / 96, 7)]).toEqual(['-0.0390625', '-0.0390625']);
    expect(fixed(stock.terms[0] + stock.terms[1], 7)).toBe('-0.0390625');
    expect([fixed(1.052632 * 0.0390625, 6), fixed(stock.premium, 6), fixed(stock.meanRe, 6)]).toEqual(['0.041118', '0.041118', '0.041118']);
    // (8.13): the stock's Sharpe ratio meets the two-state bound.
    expect([fixed((0.0390625 / 0.95) / (25 / 96), 6), fixed(3.75 / 23.75, 6), fixed(0.15 / 0.95, 6)]).toEqual(['0.157895', '0.157895', '0.157895']);
    expect(fixed(stock.meanRe / stock.sdRe, 3)).toBe('0.158');
    expect(fixed(hjBoundSharpe(0.95, 0.15), 3)).toBe('0.158');
    // (8.14)
    expect([fixed(-0.0390625 / 0.0225, 6), fixed(-0.0225 / 0.95, 6), fixed(1.736111 * 0.023684, 6)]).toEqual(['-1.736111', '-0.023684', '0.041118']);
    expect(fixed(covarianceTerms(sdf, sdf, pi).terms.reduce((a, b) => a + b, 0), 4)).toBe('0.0225');
    // A flat SDF prices nothing as risky: no beta, a flat line, no premium.
    const flat = twoStateAsset(PAYOFFS.stock, [1, 1], pi);
    expect([Number.isNaN(flat.beta), flat.lambda, Math.abs(flat.premium) < 1e-12]).toEqual([true, 0, true]);
  });

  test('worked example: from the Sharpe ratio to γ = 22', () => {
    // Against the data.
    const sum = (v: number[]) => v.reduce((a, b) => a + b, 0);
    expect([fixed(sum(excess), 4), fixed(arithmeticMean(excess), 8)]).toEqual(['8.3614', '0.00695624']);
    expect(fixed(Math.sqrt(sampleVariance(excess)), 8)).toBe('0.05301571');
    expect(fixed(full.sharpe, 6)).toBe('0.454528');
    expect([fixed(sum(rf), 4), fixed(arithmeticMean(rf), 8), fixed(12 * arithmeticMean(rf), 7)]).toEqual(['3.2480', '0.00270216', '0.0324260']);
    // As printed.
    expect(fixed(8.3614 / 1202, 8)).toBe('0.00695624');
    expect(fixed(0.00695624 / 0.05301571, 7)).toBe('0.1312109');
    expect([fixed(Math.sqrt(12), 6), fixed(0.1312109 * 3.464102, 6)]).toEqual(['3.464102', '0.454528']);
    expect([fixed(3.248 / 1202, 8), fixed(12 * 0.00270216, 7)]).toEqual(['0.00270216', '0.0324259']);
    expect(fixed(1 / 1.0324259, 7)).toBe('0.9685925');
    expect(fixed(0.9685925 * 0.454528, 6)).toBe('0.440252');
    expect([fixed(0.454528 ** 2, 6), fixed(Math.log(1.206596), 6)]).toEqual(['0.206596', '0.187803']);
    expect([fixed(Math.sqrt(0.187803), 6), fixed(0.433362 / 0.02, 2)]).toEqual(['0.433362', '21.67']);
    expect([fixed(22 * 0.02, 2), fixed(0.5 * 22 ** 2 * 0.02 ** 2, 4), fixed(0.44 - 0.0968, 4)]).toEqual(['0.44', '0.0968', '0.3432']);
    expect([fixed(Math.exp(0.3432), 6), fixed(1.409451 / 0.99, 6)]).toEqual(['1.409451', '1.423688']);
    // Against the library: the exact lognormal moments of (8.15).
    const { growthMean, growthVol, delta } = CONSUMPTION;
    const lowestExact = [20, 21, 22, 23].find((g) => crraSdfMoments(delta, g, growthMean, growthVol).ratio >= full.sharpe);
    expect(lowestExact).toBe(22);
    expect(lowestGamma(DEFAULT_SEED)).toBe(22);
    expect(percent(1 / crraSdfMoments(delta, 22, growthMean, growthVol).mean - 1, 1)).toBe('42.4');
    expect(fixed(crraSdfMoments(delta, 22, growthMean, growthVol).ratio, 4)).toBe(fixed(Math.sqrt(Math.expm1((22 * 0.02) ** 2)), 4));
    // What the numbers mean: 0.97, 0.44, 3.2%.
    expect([fixed(0.9685925, 2), fixed(0.440252, 2), percent(12 * arithmeticMean(rf), 1)]).toEqual(['0.97', '0.44', '3.2']);
  });
});
