import {
  comovementBenchmark, fitEmbeddings, maskedHoldingBenchmark, nearestNeighbours, simulateHoldings, valuationBenchmark,
  type BenchmarkResult, type EmbeddingFit, type HoldingsEconomy, type MaskedHoldingResult,
} from '../../lib/finance/assetEmbeddings';

/** Seed of the chapter's economy: 60 investors, 40 assets in four clusters of ten, K = 2 (simulateHoldings defaults). */
export const EMBEDDING_SEED = 1;
/** Embedding dimensions: two, so the map shows every dimension the fit has. */
export const K = 2;
/** Neighbours named in the readout and joined on the map. */
export const NEIGHBOURS = 3;
/** Standard deviation of the idiosyncratic demand ξ_ia; the library's default is 0.5. */
export const DEFAULT_NOISE = 0.5;
/**
 * The noise stays above zero: with no idiosyncratic demand and identical investors every asset has the same price
 * and the same holdings, and the embeddings cannot be fitted at all.
 */
export const NOISE_RANGE = { min: 0.1, max: 1.5, step: 0.1 } as const;
/** Standard deviation of each entry of the demand loadings Λ_i: how much investors differ. The default is 1. */
export const DEFAULT_TASTE_SPREAD = 1;
export const TASTE_RANGE = { min: 0, max: 2, step: 0.25 } as const;

export interface EmbeddingView {
  economy: HoldingsEconomy;
  /** The recommender fit of eq. (4) with the library's penalties η_λ = η_x = 1. */
  fit: EmbeddingFit;
  /** The masked-holding test on the library's defaults: 20% of the partial holders, second-largest position masked. */
  masked: MaskedHoldingResult;
}

/** The economy, its fitted embeddings and the masked-holding test for one seed, noise and taste spread. */
export function embeddingView(seed: number, noise: number, tasteSpread: number): EmbeddingView {
  const economy = simulateHoldings(seed, { K, noise, tasteSpread });
  const fit = fitEmbeddings(economy.logHoldings, K);
  const masked = maskedHoldingBenchmark(economy, { K });
  return { economy, fit, masked };
}

/** The three nearest neighbours of `asset` by cosine similarity of the fitted embeddings, most similar first. */
export function neighbours(view: EmbeddingView, asset: number) {
  return nearestNeighbours(view.fit.embeddings, asset, NEIGHBOURS);
}

export interface Benchmarks {
  /** Relative valuation, eqs. (10)–(12): 20 quarters, out-of-sample R² on a random 20% of the assets. */
  valuation: BenchmarkResult;
  /** Return comovement, eqs. (13)–(14): 36 months, out-of-sample R² on a random 20% of the assets. */
  comovement: BenchmarkResult;
}

/** Both cross-sectional benchmarks of the fitted embeddings, on the library's default seeds (1 and 2). */
export function benchmarks(view: EmbeddingView): Benchmarks {
  return {
    valuation: valuationBenchmark(view.economy, view.fit.embeddings),
    comovement: comovementBenchmark(view.economy, view.fit.embeddings),
  };
}
