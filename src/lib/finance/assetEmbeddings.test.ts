import { describe, expect, it } from 'vitest';
import { matMul, transpose } from '../math/linalg';
import { pca } from '../stats/pca';
import {
  alignEmbeddings, comovementBenchmark, cosineSimilarity, fitEmbeddings, maskedHoldingBenchmark, nearestNeighbours,
  similarityMatrix, simulateHoldings, valuationBenchmark,
} from './assetEmbeddings';

const dot = (a: readonly number[], b: readonly number[]) => a.reduce((sum, v, i) => sum + v * b[i], 0);
const mean = (values: readonly number[]) => values.reduce((sum, v) => sum + v, 0) / values.length;
const maxAbsDiff = (A: readonly (readonly number[])[], B: readonly (readonly number[])[]) =>
  A.reduce((m, row, i) => row.reduce((r, v, j) => Math.max(r, Math.abs(v - B[i][j])), m), 0);
const complete = (h: readonly (readonly (number | null)[])[]) => h.map((row) => row.map((v) => v as number));
const zero = { investorPenalty: 0, assetPenalty: 0 };

// The chapter's economy: seed 1 and every default (60 investors, 40 assets in four clusters, K = 2).
const economy = simulateHoldings(1);
const fit = fitEmbeddings(economy.logHoldings, 2);
// Noise-free, and every investor holds every asset.
const clean = simulateHoldings(1, { noise: 0, fullShare: 1 });
// With noise, and every investor holds every asset.
const full = simulateHoldings(1, { fullShare: 1 });

describe('simulateHoldings', () => {
  it('gives the same economy for the same seed', () => {
    expect(simulateHoldings(1)).toEqual(economy);
  });

  it('names 40 assets in four clusters of ten and lets 20 of 60 investors hold everything', () => {
    expect(economy.assetNames.slice(0, 2)).toEqual(['Tech 1', 'Tech 2']);
    expect(economy.assetNames[39]).toBe('Health 10');
    expect(economy.cluster.filter((c) => c === 2)).toHaveLength(10);
    const counts = economy.logHoldings.map((row) => row.filter((h) => h !== null).length);
    expect(counts.filter((n) => n === 40)).toHaveLength(20);
    expect(counts.filter((n) => n === 15)).toHaveLength(40);
  });

  it('lets a partial investor hold its 15 largest latent positions', () => {
    const i = 30;
    const latent = economy.latentLogHoldings[i];
    const cutoff = [...latent].sort((a, b) => b - a)[14];
    economy.logHoldings[i].forEach((h, a) => expect(h === null).toBe(latent[a] < cutoff));
  });

  it('plants centred, whitened embeddings: (1/A)Σx_a = 0 and (1/A)Σx_ax_a\' = I to 1e-12', () => {
    const x = economy.embeddings;
    [0, 1].forEach((k) => expect(mean(x.map((r) => r[k]))).toBeCloseTo(0, 12));
    const C = matMul(transpose(x), x).map((row) => row.map((v) => v / 40));
    expect(maxAbsDiff(C, [[1, 0], [0, 1]])).toBeLessThan(1e-12);
  });

  it('obeys reduced-form demand (3) with eqs. (A5)–(A7): without noise h_ia = λ_i\'x_a + δ_i + δ_a to 1e-12', () => {
    clean.latentLogHoldings.forEach((row, i) => row.forEach((h, a) => {
      const reduced = dot(clean.investorEmbeddings[i], clean.embeddings[a]) + clean.investorEffects[i] + clean.assetEffects[a];
      expect(Math.abs(h - reduced)).toBeLessThan(1e-12);
    }));
  });

  it('makes the wealth-weighted investor embeddings sum to zero, Σ S_iλ_i = 0 (eq. A5), to 1e-12', () => {
    const total = economy.wealth.reduce((s, v) => s + v, 0);
    [0, 1].forEach((k) => expect(economy.investorEmbeddings.reduce((s, l, i) => s + (economy.wealth[i] / total) * l[k], 0)).toBeCloseTo(0, 12));
  });

  it('sets log prices p_a = δ_a + α with α = log(ΣV_i)/ζ_S (eqs. A3–A4)', () => {
    const total = economy.wealth.reduce((s, v) => s + v, 0);
    const zetaS = economy.elasticities.reduce((s, z, i) => s + (economy.wealth[i] / total) * z, 0);
    economy.logPrices.forEach((p, a) => expect(p - economy.assetEffects[a]).toBeCloseTo(Math.log(total) / zetaS, 12));
  });

  it('rejects more clusters than signed axes', () => {
    expect(() => simulateHoldings(1, { K: 1 })).toThrow(RangeError);
  });
});

describe('fitEmbeddings', () => {
  it('recovers the planted embeddings without noise, after alignEmbeddings, to 1e-8 (SVD and alternating fits)', () => {
    const svd = fitEmbeddings(clean.logHoldings, 2, { ...zero, method: 'svd' });
    const als = fitEmbeddings(clean.logHoldings, 2, zero);
    expect(alignEmbeddings(svd.embeddings, clean.embeddings).maxError).toBeLessThan(1e-8);
    expect(alignEmbeddings(als.embeddings, clean.embeddings).maxError).toBeLessThan(1e-8);
    expect(als.converged).toBe(true);
    // Nothing is left for noise: fixed effects and the two dimensions explain all the variance.
    expect(svd.fixedEffectShare + svd.share[0] + svd.share[1]).toBeCloseTo(1, 10);
  });

  it('agrees with the SVD closed form to 1e-6 when nothing is missing and the penalties are zero', () => {
    const svd = fitEmbeddings(full.logHoldings, 2, { ...zero, method: 'svd' });
    const als = fitEmbeddings(full.logHoldings, 2, zero);
    expect(maxAbsDiff(als.embeddings, svd.embeddings)).toBeLessThan(1e-6);
    expect(maxAbsDiff(als.investorEmbeddings, svd.investorEmbeddings)).toBeLessThan(1e-6);
    expect(maxAbsDiff([als.investorEffects, als.assetEffects], [svd.investorEffects, svd.assetEffects])).toBeLessThan(1e-6);
  });

  it('matches PCA of the double-demeaned holdings: x̂ = √A × loadings and share = PCA share × (1 − fixed-effect share)', () => {
    const h = complete(full.logHoldings);
    const grand = mean(h.flat());
    const rows = h.map(mean);
    const cols = h[0].map((_, a) => mean(h.map((r) => r[a])));
    const reference = pca(h.map((row, i) => row.map((v, a) => v - rows[i] - cols[a] + grand)));
    const svd = fitEmbeddings(full.logHoldings, 2, { ...zero, method: 'svd' });
    [0, 1].forEach((k) => {
      expect(svd.share[k]).toBeCloseTo(reference.share[k] * (1 - svd.fixedEffectShare), 12);
      svd.embeddings.forEach((x, a) => expect(x[k]).toBeCloseTo(Math.sqrt(40) * reference.loadings[k][a], 10));
    });
  });

  it('meets the first-order conditions of eq. (4) with missing positions and zero penalties, to 1e-6', () => {
    const f = fitEmbeddings(economy.logHoldings, 2, zero);
    const residual = (i: number, a: number) => (economy.logHoldings[i][a] as number) - f.investorEffects[i] - f.assetEffects[a]
      - dot(f.investorEmbeddings[i], f.embeddings[a]);
    economy.logHoldings.forEach((row, i) => {
      const held = row.flatMap((h, a) => (h === null ? [] : [a]));
      expect(Math.abs(held.reduce((s, a) => s + residual(i, a), 0))).toBeLessThan(1e-6);
      [0, 1].forEach((k) => expect(Math.abs(held.reduce((s, a) => s + residual(i, a) * f.embeddings[a][k], 0))).toBeLessThan(1e-6));
    });
    economy.embeddings.forEach((_, a) => {
      const holders = economy.logHoldings.flatMap((row, i) => (row[a] === null ? [] : [i]));
      expect(Math.abs(holders.reduce((s, i) => s + residual(i, a), 0))).toBeLessThan(1e-6);
      [0, 1].forEach((k) => expect(Math.abs(holders.reduce((s, i) => s + residual(i, a) * f.investorEmbeddings[i][k], 0))).toBeLessThan(1e-6));
    });
  });

  it('cannot identify embeddings when all investors are identical (pdf p. 9): every share is zero to 1e-10', () => {
    const identical = simulateHoldings(1, { tasteSpread: 0, noise: 0, fullShare: 1 });
    const svd = fitEmbeddings(identical.logHoldings, 2, { ...zero, method: 'svd' });
    expect(svd.share[0]).toBeLessThan(1e-10);
    expect(svd.share[1]).toBeLessThan(1e-10);
    expect(svd.fixedEffectShare).toBeCloseTo(1, 10);
  });

  it('pins the chapter\'s fit on seed 1: the two dimensions explain 23.39% and 16.88% of the variance of h_ia', () => {
    expect(fit.converged).toBe(true);
    expect(fit.share[0]).toBeCloseTo(0.23390, 5);
    expect(fit.share[1]).toBeCloseTo(0.16883, 5);
    expect(fit.fixedEffectShare).toBeCloseTo(0.54549, 5);
    expect(alignEmbeddings(fit.embeddings, economy.embeddings).rmse).toBeCloseTo(0.10543, 5);
  });

  it('reports x̂ with (1/A)Σx̂_ax̂_a\' = I and δ̂_a averaging zero', () => {
    const C = matMul(transpose(fit.embeddings), fit.embeddings).map((row) => row.map((v) => v / 40));
    expect(maxAbsDiff(C, [[1, 0], [0, 1]])).toBeLessThan(1e-10);
    expect(mean(fit.assetEffects)).toBeCloseTo(0, 12);
  });

  it('shrinks the dimensions as the penalties of eq. (4) grow', () => {
    const shrunk = fitEmbeddings(economy.logHoldings, 2, { investorPenalty: 100, assetPenalty: 100 });
    expect(shrunk.share[0]).toBeLessThan(fit.share[0]);
    expect(shrunk.share[1]).toBeLessThan(fit.share[1]);
  });

  it("refuses 'svd' with missing positions", () => {
    expect(() => fitEmbeddings(economy.logHoldings, 2, { ...zero, method: 'svd' })).toThrow(RangeError);
  });
});

describe('cosineSimilarity and similarityMatrix', () => {
  it('gives 1 for a vector with itself and −1 with its negative, to 1e-12', () => {
    const v = [0.3, -1.7, 2.2];
    expect(cosineSimilarity(v, v)).toBeCloseTo(1, 12);
    expect(cosineSimilarity(v, v.map((x) => -x))).toBeCloseTo(-1, 12);
  });

  it('gives 24/25 for (3, 4) and (4, 3), and 0 for orthogonal vectors', () => {
    expect(cosineSimilarity([3, 4], [4, 3])).toBeCloseTo(0.96, 15);
    expect(cosineSimilarity([1, 0], [0, 2])).toBe(0);
    expect(() => cosineSimilarity([0, 0], [1, 0])).toThrow(RangeError);
  });

  it('builds the matrix of cosines of every pair', () => {
    const s = Math.SQRT1_2;
    expect(maxAbsDiff(similarityMatrix([[1, 0], [0, 2], [1, 1]]), [[1, 0, s], [0, 1, s], [s, s, 1]])).toBeLessThan(1e-15);
  });
});

describe('nearestNeighbours', () => {
  it('orders the other assets by cosine similarity: 1/√1.01, then 0, then −1', () => {
    const near = nearestNeighbours([[1, 0], [1, 0.1], [0, 1], [-1, 0]], 0, 3);
    expect(near.map((n) => n.index)).toEqual([1, 2, 3]);
    expect(near[0].similarity).toBeCloseTo(1 / Math.sqrt(1.01), 15);
    expect(near[2].similarity).toBeCloseTo(-1, 15);
  });

  it('puts 39 of 40 nearest neighbours, and 117 of 120 among the three nearest, in the planted cluster (seed 1)', () => {
    const neighbours = economy.cluster.map((_, a) => nearestNeighbours(fit.embeddings, a, 3));
    expect(neighbours.filter((n, a) => economy.cluster[n[0].index] === economy.cluster[a])).toHaveLength(39);
    expect(neighbours.flatMap((n, a) => n.filter((m) => economy.cluster[m.index] === economy.cluster[a]))).toHaveLength(117);
  });

  it('pins the three nearest neighbours of Tech 1, Banks 1 and Energy 1 (seed 1)', () => {
    const names = (asset: string) =>
      nearestNeighbours(fit.embeddings, economy.assetNames.indexOf(asset), 3).map((n) => economy.assetNames[n.index]);
    expect(names('Tech 1')).toEqual(['Tech 5', 'Tech 2', 'Tech 6']);
    expect(names('Banks 1')).toEqual(['Banks 8', 'Banks 4', 'Banks 6']);
    expect(names('Energy 1')).toEqual(['Energy 3', 'Energy 4', 'Energy 7']);
  });
});

describe('alignEmbeddings', () => {
  const truth = [[1, 0.2], [-0.5, 1.1], [0.3, -0.8], [-0.8, -0.5]];

  it('undoes a 30° rotation and a reflection exactly', () => {
    const [c, s] = [Math.cos(Math.PI / 6), Math.sin(Math.PI / 6)];
    const rotated = matMul(truth, [[c, s], [-s, c]]);
    const result = alignEmbeddings(rotated, truth);
    expect(maxAbsDiff(result.rotation, [[c, -s], [s, c]])).toBeLessThan(1e-12);
    expect(result.maxError).toBeLessThan(1e-12);
    expect(alignEmbeddings(truth.map(([a, b]) => [b, a]), truth).maxError).toBeLessThan(1e-12);
  });

  it('returns an orthogonal rotation and the root mean square error of a noisy estimate', () => {
    const noisy = truth.map(([a, b]) => [a + 0.1, b]);
    const { rotation, rmse } = alignEmbeddings(noisy, truth);
    expect(maxAbsDiff(matMul(transpose(rotation), rotation), [[1, 0], [0, 1]])).toBeLessThan(1e-12);
    expect(rmse).toBeGreaterThan(0);
    expect(rmse).toBeLessThan(0.1 / Math.sqrt(2));
  });
});

describe('valuationBenchmark', () => {
  const result = valuationBenchmark(economy, fit.embeddings);

  it('ranks true embeddings above noisy characteristics above the placebo, whose R² is near zero', () => {
    expect(result.r2.true).toBeGreaterThan(result.r2.characteristics);
    expect(result.r2.characteristics).toBeGreaterThan(result.r2.placebo);
    expect(Math.abs(result.r2.placebo)).toBeLessThan(0.05);
  });

  it('pins the out-of-sample R² of eq. (12) on seed 1', () => {
    expect(result.r2.true).toBeCloseTo(0.77014, 5);
    expect(result.r2.embeddings).toBeCloseTo(0.73780, 5);
    expect(result.r2.characteristics).toBeCloseTo(0.43263, 5);
    expect(result.r2.combined).toBeCloseTo(0.71078, 5);
    expect(result.r2.placebo).toBeCloseTo(0.00668, 5);
  });
});

describe('comovementBenchmark', () => {
  const result = comovementBenchmark(economy, fit.embeddings);

  it('ranks true embeddings above noisy characteristics above the placebo, whose R² is near zero', () => {
    expect(result.r2.true).toBeGreaterThan(result.r2.characteristics);
    expect(result.r2.characteristics).toBeGreaterThan(result.r2.placebo);
    expect(Math.abs(result.r2.placebo)).toBeLessThan(0.05);
  });

  it('pins the out-of-sample R² of eq. (14) on seed 1', () => {
    expect(result.r2.true).toBeCloseTo(0.29524, 5);
    expect(result.r2.embeddings).toBeCloseTo(0.27924, 5);
    expect(result.r2.characteristics).toBeCloseTo(0.13028, 5);
    expect(result.r2.combined).toBeCloseTo(0.21229, 5);
    expect(result.r2.placebo).toBeCloseTo(-0.00831, 5);
  });
});

describe('maskedHoldingBenchmark', () => {
  const result = maskedHoldingBenchmark(economy);

  it('tests 12 partial investors and beats the 10/A of a random guess and the placebo in the top 10', () => {
    expect(result.testInvestors).toHaveLength(12);
    expect(result.testInvestors.every((i) => economy.logHoldings[i].includes(null))).toBe(true);
    expect(result.top10).toBeGreaterThan(10 / 40);
    expect(result.top10).toBeGreaterThan(result.randomTop10);
    expect(result.top10).toBeGreaterThan(result.placeboTop10);
  });

  it('pins the shares on seed 1: 9 of 12 first and 10 of 12 in the top 10; 26 candidates each, so a guess gets 1/26 and 10/26', () => {
    expect(result.top1).toBeCloseTo(9 / 12, 15);
    expect(result.top10).toBeCloseTo(10 / 12, 15);
    expect(result.placeboTop1).toBe(0);
    expect(result.placeboTop10).toBeCloseTo(4 / 12, 15);
    expect(result.randomTop1).toBeCloseTo(1 / 26, 15);
    expect(result.randomTop10).toBeCloseTo(10 / 26, 15);
  });
});
