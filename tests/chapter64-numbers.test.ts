/**
 * Every number in the prose of chapter 64, recomputed through assetEmbeddings.ts, directly or through the widget's
 * helpers in embeddingSample.ts. The economy is simulateHoldings on seed 1 with the library's defaults (seeds 2 and 3
 * where the prose names them); the benchmarks run on their default seeds. Page, equation, figure and chapter numbers,
 * and the paper's sample (2005 to 2022), are citations and are not recomputed here.
 */
import { describe, expect, test } from 'vitest';
import { alignEmbeddings, cosineSimilarity } from '../src/lib/finance/assetEmbeddings';
import {
  benchmarks, DEFAULT_NOISE, DEFAULT_TASTE_SPREAD, EMBEDDING_SEED, embeddingView, K, neighbours, NOISE_RANGE,
  TASTE_RANGE, type EmbeddingView,
} from '../src/components/plots/embeddingSample';

const f = (v: number, digits = 1) => v.toFixed(digits);
const pct = (v: number) => f(v * 100);
const view = embeddingView(EMBEDDING_SEED, DEFAULT_NOISE, DEFAULT_TASTE_SPREAD);
const { economy, fit, masked } = view;
const x = fit.embeddings;
const index = (name: string) => economy.assetNames.indexOf(name);
const names = (v: EmbeddingView, asset: number) => neighbours(v, asset).map((n) => v.economy.assetNames[n.index]);
const sameGroup = (v: EmbeddingView) =>
  v.economy.cluster.filter((c, a) => v.economy.cluster[neighbours(v, a)[0].index] === c).length;
const hits = (v: EmbeddingView) => v.masked.ranks.filter((r) => r === 1).length;
const twoDimensions = (v: EmbeddingView) => v.fit.share[0] + v.fit.share[1];

describe('chapter 64 prose numbers: the economy, seed 1', () => {
  test('defaults: seed 1, K = 2, 60 funds, 40 stocks in four groups of ten; noise 0.5 and taste spread 1', () => {
    expect([EMBEDDING_SEED, K, DEFAULT_NOISE, DEFAULT_TASTE_SPREAD]).toEqual([1, 2, 0.5, 1]);
    expect([economy.logHoldings.length, economy.assetNames.length]).toEqual([60, 40]);
    expect(economy.clusterNames).toEqual(['Tech', 'Banks', 'Energy', 'Health']);
    expect(economy.clusterNames.map((_, c) => economy.cluster.filter((k) => k === c).length)).toEqual([10, 10, 10, 10]);
  });

  test('20 funds hold every stock, 40 hold 15; 1,400 of 2,400 positions are held', () => {
    const held = economy.logHoldings.map((row) => row.filter((h) => h !== null).length);
    expect(held.filter((n) => n === 40).length).toBe(20);
    expect(held.filter((n) => n === 15).length).toBe(40);
    expect([held.reduce((s, n) => s + n, 0), 60 * 40]).toEqual([1400, 2400]);
  });

  test('slider ranges reach the settings of "Try this": taste 0 and 2, noise 1.5', () => {
    expect([TASTE_RANGE.min, TASTE_RANGE.max, NOISE_RANGE.max]).toEqual([0, 2, 1.5]);
  });
});

describe('chapter 64 prose numbers: similarity', () => {
  test('Tech 1: nearest Tech 5, Tech 2, Tech 6; cosine with Tech 5 is 0.998', () => {
    expect(names(view, index('Tech 1'))).toEqual(['Tech 5', 'Tech 2', 'Tech 6']);
    expect(f(neighbours(view, index('Tech 1'))[0].similarity, 3)).toBe('0.998');
  });

  test('Banks 1 and Energy 1 have neighbours from their own group; 39 of 40 nearest neighbours share the group', () => {
    expect(names(view, index('Banks 1')).every((n) => n.startsWith('Banks'))).toBe(true);
    expect(names(view, index('Energy 1')).every((n) => n.startsWith('Energy'))).toBe(true);
    expect(sameGroup(view)).toBe(39);
  });

  test('Tech 1 against Energy 1: −0.967; against Banks 1: 0.166', () => {
    expect(f(cosineSimilarity(x[index('Tech 1')], x[index('Energy 1')]), 3)).toBe('-0.967');
    expect(f(cosineSimilarity(x[index('Tech 1')], x[index('Banks 1')]), 3)).toBe('0.166');
  });

  test('quiz: (3, 4) and (4, 3) have cosine similarity 24/25 = 0.96', () => {
    expect(cosineSimilarity([3, 4], [4, 3])).toBeCloseTo(0.96, 12);
  });
});

describe('chapter 64 prose numbers: the fit', () => {
  test('dimension 1 explains 23.4%, dimension 2 16.9%, together 40.3%; fixed effects 54.5%', () => {
    expect(fit.converged).toBe(true);
    expect([pct(fit.share[0]), pct(fit.share[1]), pct(twoDimensions(view)), pct(fit.fixedEffectShare)])
      .toEqual(['23.4', '16.9', '40.3', '54.5']);
  });

  test('after the best rotation the fit misses the planted embeddings by 0.105; fitted dimension 1 maps onto planted 2 with weight 0.968', () => {
    const { rmse, rotation } = alignEmbeddings(x, economy.embeddings);
    expect(f(rmse, 3)).toBe('0.105');
    expect(f(rotation[0][1], 3)).toBe('0.968');
    expect(Math.abs(rotation[0][1])).toBeGreaterThan(Math.abs(rotation[0][0]));
  });
});

describe('chapter 64 prose numbers: the three tests', () => {
  const { valuation, comovement } = benchmarks(view);

  test('valuation over 20 quarters: embeddings 0.738, characteristics 0.433, placebo 0.007, planted 0.770, both 0.711', () => {
    const r = valuation.r2;
    expect([r.embeddings, r.characteristics, r.placebo, r.true, r.combined].map((v) => f(v, 3)))
      .toEqual(['0.738', '0.433', '0.007', '0.770', '0.711']);
  });

  test('comovement over 36 months: embeddings 0.279, characteristics 0.130, placebo −0.008', () => {
    const r = comovement.r2;
    expect([r.embeddings, r.characteristics, r.placebo].map((v) => f(v, 3))).toEqual(['0.279', '0.130', '-0.008']);
  });

  test('masked holding: 12 test funds with 26 candidates (the hidden stock and 25 not held); 9 first, 10 in the top ten', () => {
    expect(masked.testInvestors.length).toBe(12);
    masked.testInvestors.forEach((i) => expect(economy.logHoldings[i].filter((h) => h === null).length).toBe(25));
    expect([hits(view), masked.ranks.filter((r) => r <= 10).length]).toEqual([9, 10]);
  });

  test('placebo: first for none, top ten for 4 of 12; a random guess is first with probability 1/26, about 3.8%', () => {
    expect([masked.placeboTop1 * 12, masked.placeboTop10 * 12].map((v) => Math.round(v))).toEqual([0, 4]);
    expect(masked.randomTop1).toBeCloseTo(1 / 26, 12);
    expect(pct(masked.randomTop1)).toBe('3.8');
  });

  test('seeds 2 and 3: the hit rate is 8 and 5 of 12', () => {
    const [two, three] = [2, 3].map((seed) => embeddingView(seed, DEFAULT_NOISE, DEFAULT_TASTE_SPREAD));
    expect([hits(two), hits(three)]).toEqual([8, 5]);
    expect([two.masked.ranks.length, three.masked.ranks.length]).toEqual([12, 12]);
  });
});

describe('chapter 64 prose numbers: playground', () => {
  test('identical investors (taste spread 0): 1.5% in two dimensions, 1 of 12, 9 of 40 nearest neighbours in the group', () => {
    const v = embeddingView(EMBEDDING_SEED, DEFAULT_NOISE, 0);
    expect([pct(twoDimensions(v)), hits(v), sameGroup(v)]).toEqual(['1.5', 1, 9]);
  });

  test('taste spread 2: 74.6%, 9 of 12, all 40', () => {
    const v = embeddingView(EMBEDDING_SEED, DEFAULT_NOISE, 2);
    expect([pct(twoDimensions(v)), hits(v), sameGroup(v)]).toEqual(['74.6', 9, 40]);
  });

  test('noise 1.5: 26.5% and 2 of 12', () => {
    const v = embeddingView(EMBEDDING_SEED, 1.5, DEFAULT_TASTE_SPREAD);
    expect([pct(twoDimensions(v)), hits(v)]).toEqual(['26.5', 2]);
  });
});
