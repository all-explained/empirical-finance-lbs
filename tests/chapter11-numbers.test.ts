/**
 * Every number in the prose of chapter 11, recomputed from goyal-welch-annual through the
 * library and the widgets' sample module. If the data or the library changes, this test fails
 * before the chapter drifts.
 */
import { describe, expect, test } from 'vitest';
import gw from '../src/data/series/goyal-welch-annual.json';
import type { Series } from '../src/lib/data/series';
import { dogTailShares } from '../src/lib/finance/news';
import { longRunCoefficient } from '../src/lib/finance/presentValue';
import { ols } from '../src/lib/stats/ols';
import {
  DEFAULT_SEED, DOG_SAMPLES, NEWS_YEAR, REVISION_HORIZON, dogDraws, dogInputs, presentValueSample, sampleNews, sampleRevisions,
} from '../src/components/plots/newsSample';
import { presentValueData } from '../src/components/plots/presentValueSample';

const series = presentValueData(gw as unknown as Series<'goyal-welch-annual'>);
const post = presentValueSample(series, '1926');
const full = presentValueSample(series, '1872');
const fixed = (v: number, digits: number) => v.toFixed(digits);
const percent = (v: number, digits: number) => (v * 100).toFixed(digits);
const tails = (s: typeof post, phi: number) => dogTailShares(dogDraws(s, phi, DEFAULT_SEED), dogInputs(s).estimates, s.rho);

describe('chapter 11 prose numbers', () => {
  test('samples', () => {
    expect([post.years[1], post.years.at(-1), post.years.length - 1]).toEqual([1927, 2025, 99]); // returns 1927–2025
    expect([full.years[0], full.years[1]]).toEqual([1872, 1873]);
    expect(fixed(post.rho, 3)).toBe('0.969');
  });

  test('hook and intuition: news in 2008 and 1996–1999', () => {
    expect(percent(1 - Math.exp(post.r[post.years.indexOf(2008)]), 1)).toBe('36.6');
    const news = sampleNews(post);
    const at = (y: number) => news.years.indexOf(y);
    expect([news.unexpected[at(2008)], news.cashFlow[at(2008)], -news.discountRate[at(2008)]].map((v) => fixed(v, 3)))
      .toEqual(['-0.523', '-0.271', '-0.251']);
    const sum = (f: (t: number) => number) => [1996, 1997, 1998, 1999].reduce((s, y) => s + f(at(y)), 0);
    expect(fixed(sum((t) => news.unexpected[t]), 2)).toBe('0.62');
    expect(fixed(sum((t) => -news.discountRate[t]), 2)).toBe('0.55');
    expect(fixed(sum((t) => news.cashFlow[t]), 2)).toBe('0.07');
  });

  test('variance shares and news weights', () => {
    const news = sampleNews(post);
    expect([news.shares.cashFlow, news.shares.discountRate, news.shares.covariance].map((v) => percent(v, 1)))
      .toEqual(['39.2', '39.8', '21.0']);
    expect(news.weights.discountRate.map((v) => fixed(v, 2))).toEqual(['0.28', '0.78']);
    const old = sampleNews(full).shares;
    expect([old.cashFlow, old.discountRate, old.covariance].map((v) => percent(v, 1))).toEqual(['64.5', '9.8', '25.8']);
  });

  test('three slopes and the identity', () => {
    const { estimates: e } = dogInputs(post);
    const x = [post.dp.slice(0, -1)];
    const [r, d, p] = [post.r, post.dd, post.dp].map((y) => ols(y.slice(1), x));
    expect([fixed(e.br, 3), fixed(r.standardErrors[1], 3), fixed(r.tStats[1], 2)]).toEqual(['0.046', '0.038', '1.21']);
    expect([fixed(e.bd, 3), fixed(d.standardErrors[1], 3), fixed(d.tStats[1], 2)]).toEqual(['-0.059', '0.022', '-2.75']);
    expect([fixed(e.phi, 3), fixed(p.standardErrors[1], 3), e.nobs]).toEqual(['0.924', '0.043', 99]);
    expect(Math.abs(e.gap)).toBeLessThan(0.0002);
    expect(fixed(post.rho * e.phi - 1, 3)).toBe('-0.105'); // b_d under the null
    expect(fixed(dogInputs(full).estimates.bd, 3)).toBe('-0.088');
  });

  test('dog test: seeded tail shares', () => {
    const { estimates: e } = dogInputs(post);
    expect([DEFAULT_SEED, DOG_SAMPLES]).toEqual([1, 2000]);
    const atData = tails(post, e.phi);
    expect([percent(atData.br, 1), atData.bd * DOG_SAMPLES, percent(atData.bd, 1), percent(atData.longRun, 1)])
      .toEqual(['34.1', 15, '0.8', '14.6']);
    expect(fixed(longRunCoefficient(e.br, post.rho, e.phi), 2)).toBe('0.44');
    expect(percent(tails(post, 0.95).bd, 1)).toBe('7.4');
    expect([fixed(post.rho * 0.99 - 1, 3), percent(tails(post, 0.99).bd, 1)]).toEqual(['-0.041', '73.6']);
    expect(percent(tails(full, dogInputs(full).estimates.phi).bd, 1)).toBe('4.2');
  });

  test('VAR figure, the rows of (11.5) and (11.6), and the revision widget', () => {
    const { fit, weights } = sampleNews(post);
    expect(fit.intercept.map((v) => fixed(v, 3))).toEqual(['0.268', '-0.219']);
    expect(fit.A.flat().map((v) => fixed(v, 3))).toEqual(['0.061', '0.051', '0.268', '0.948']);
    expect(weights.cashFlow.map((v) => fixed(v, 2))).toEqual(['1.28', '0.78']);
    expect(NEWS_YEAR).toBe(2008);
    expect(REVISION_HORIZON).toBe(40);
    const rev = sampleRevisions(post, NEWS_YEAR);
    expect([rev.revision[0], rev.revision[1], rev.revision[2], rev.revision[10]].map((v) => fixed(v, 3)))
      .toEqual(['-0.523', '-0.006', '0.017', '0.014']);
    expect(fixed(rev.cumulative[REVISION_HORIZON], 2)).toBe('0.23');
    const shock2008 = rev.after[0] - rev.before[0];
    expect(fixed(shock2008, 3)).toBe('-0.523');
  });

  test('three slopes widget and the null slope (11.10)', () => {
    const { estimates: e } = dogInputs(post);
    expect([fixed(post.rho * e.phi, 3), fixed(1 - post.rho * e.phi, 3)]).toEqual(['0.895', '0.105']);
    expect([fixed(post.rho, 6), fixed(e.phi, 6)]).toEqual(['0.968914', '0.923883']);
    // The arithmetic as printed in the toggle.
    expect([fixed(0.968914 * 0.923883, 6), fixed(0.895163 - 1, 6)]).toEqual(['0.895163', '-0.104837']);
    expect(fixed(post.rho * e.phi - 1, 6)).toBe('-0.104837');
  });

  test('worked example: the 2008 news by hand', () => {
    const { fit } = sampleNews(post);
    const at = (y: number) => post.years.indexOf(y);
    // Inputs, as printed.
    expect(fixed(post.rho, 6)).toBe('0.968914');
    expect(fit.intercept.map((v) => fixed(v, 6))).toEqual(['0.267820', '-0.218718']);
    expect(fit.A.flat().map((v) => fixed(v, 6))).toEqual(['0.061011', '0.051213', '0.268161', '0.948256']);
    expect([post.r[at(2007)], post.dp[at(2007)], post.r[at(2008)], post.dp[at(2008)]].map((v) => fixed(v, 6)))
      .toEqual(['0.053394', '-3.969311', '-0.454955', '-3.460068']);
    expect(percent(Math.exp(-0.454955) - 1, 1)).toBe('-36.6');
    // The arithmetic as printed, line by line.
    expect([fixed(0.061011 * 0.053394, 6), fixed(0.051213 * -3.969311, 6), fixed(0.267820 + 0.003258 - 0.203280, 6)])
      .toEqual(['0.003258', '-0.203280', '0.067798']);
    expect([fixed(0.268161 * 0.053394, 6), fixed(0.948256 * -3.969311, 6), fixed(-0.218718 + 0.014318 - 3.763923, 6)])
      .toEqual(['0.014318', '-3.763923', '-3.968323']);
    expect([fixed(-0.454955 - 0.067798, 6), fixed(-3.460068 + 3.968323, 6)]).toEqual(['-0.522753', '0.508255']);
    expect([0.061011, 0.051213, 0.268161, 0.948256].map((a) => fixed(0.968914 * a, 6)))
      .toEqual(['0.059114', '0.049621', '0.259825', '0.918779']);
    expect([fixed(1 - 0.059114, 6), fixed(1 - 0.918779, 6)]).toEqual(['0.940886', '0.081221']);
    expect([fixed(0.940886 * 0.081221, 6), fixed(0.049621 * 0.259825, 6), fixed(0.076420 - 0.012893, 6)])
      .toEqual(['0.076420', '0.012893', '0.063527']);
    expect([fixed(0.059114 * 0.081221, 6), fixed(0.049621 * 0.259825, 6), fixed(0.004801 + 0.012893, 6)])
      .toEqual(['0.004801', '0.012893', '0.017694']);
    expect([fixed(0.059114 * 0.049621, 6), fixed(0.049621 * 0.940886, 6), fixed(0.002933 + 0.046688, 6)])
      .toEqual(['0.002933', '0.046688', '0.049621']);
    expect([fixed(0.017694 / 0.063527, 6), fixed(0.049621 / 0.063527, 6)]).toEqual(['0.278527', '0.781101']);
    expect([fixed(0.278527 * -0.522753, 6), fixed(0.781101 * 0.508255, 6), fixed(-0.145601 + 0.396998, 6)])
      .toEqual(['-0.145601', '0.396998', '0.251397']);
    expect([fixed(-0.522753 + 0.251397, 6), fixed(-0.271356 - 0.251397, 6)]).toEqual(['-0.271356', '-0.522753']);
    // Against the library's full-precision values.
    const news = sampleNews(post);
    const t = news.years.indexOf(2008);
    expect(news.weights.discountRate.map((v) => fixed(v, 4))).toEqual(['0.2785', '0.7811']);
    expect([news.unexpected[t], news.discountRate[t], news.cashFlow[t]].map((v) => fixed(v, 4))).toEqual(['-0.5228', '0.2514', '-0.2714']);
    expect([fixed(-0.271356, 3), fixed(-0.251397, 3), fixed(-0.522753, 3)]).toEqual(['-0.271', '-0.251', '-0.523']);
  });
});
