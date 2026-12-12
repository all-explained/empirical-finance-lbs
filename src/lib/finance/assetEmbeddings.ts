// Asset embeddings learned from portfolio holdings, after Gabaix, Koijen, Richmond & Yogo (2024), "Asset Embeddings",
// NBER Working Paper 33651 (April 2025). Pages are pdf pages; the printed page number is one less.
//
// Notation (pdf p. 8): investors i = 1, …, I and assets a = 1, …, A. P_a is the price of asset a, which is also its
// market equity because shares outstanding are normalised to one; Q_ia is the number of shares investor i holds;
// H_ia = P_aQ_ia is the dollar holding and h_ia = log H_ia. An asset embedding x_a and an investor embedding λ_i are
// K-vectors.
//
// Arrays: logHoldings[i][a] is h_ia, or null where investor i does not hold asset a. embeddings[a] is x_a' (A × K);
// investorEmbeddings[i] is λ_i' (I × K). The curriculum's H ≈ UV' is the matrix of h_ia − δ_i − δ_a, with U the
// rows λ_i' and V the rows x_a'.
//
// Holdings data (13F and fund holdings) are licensed, so every economy here is seeded. Its limits: a few dozen
// investors and assets, a fixed number of dimensions K chosen by the user (the paper varies it from 4 to 128,
// pdf p. 26), holding sets that are not part of market clearing (see simulateHoldings), and zero holdings treated as
// missing, the paper's RS-L variant (pdf p. 13). Word2Vec and the transformer models (pdf pp. 13–19) are not here.
import { matMul, solve, symmetricEigen, symmetricPower, transpose, type Matrix } from '../math/linalg';
import { mulberry32, normalRng, type Rng } from '../math/rng';
import { ols } from '../stats/ols';
import { ridgeSdf } from './shrinkage';

/** Log holdings h_ia, investors in rows and assets in columns; null marks a position the investor does not hold. */
export type LogHoldings = readonly (readonly (number | null)[])[];

export interface HoldingsOptions {
  /** I, the number of investors. */
  investors?: number;
  /** A, the number of assets, split into equal contiguous clusters. */
  assets?: number;
  /** Number of embedding dimensions K. */
  K?: number;
  /** Cluster names; at most 2K, one cluster centre per signed axis. */
  clusters?: readonly string[];
  /** Standard deviation of each coordinate of an asset around its cluster centre, before whitening. */
  clusterSpread?: number;
  /** Standard deviation of each entry of the investor's demand loadings Λ_i, whose mean is zero. */
  tasteSpread?: number;
  /** Range of the uniform draws of the price elasticities ζ_i. */
  elasticity?: readonly [number, number];
  /** Standard deviation of log wealth v_i = log V_i. */
  wealthSpread?: number;
  /** Standard deviation of the idiosyncratic demand ξ_ia. */
  noise?: number;
  /** Share of investors who hold every asset; the others hold only their favourite assets. */
  fullShare?: number;
  /** Number of assets each other investor holds. */
  partialHoldings?: number;
  /** Number of observed characteristics, noisy linear proxies of x_a. */
  characteristics?: number;
  /** Standard deviation of the noise in each characteristic. */
  characteristicNoise?: number;
}

export interface HoldingsEconomy {
  /** "Tech 1", "Tech 2", …: the cluster name and the asset's number inside its cluster. */
  assetNames: string[];
  clusterNames: string[];
  /** Planted cluster of each asset, an index into clusterNames. */
  cluster: number[];
  /** A × K true asset embeddings x_a, centred and whitened: (1/A)Σ_a x_a = 0 and (1/A)Σ_a x_ax_a' = I. */
  embeddings: Matrix;
  /** I × K demand loadings Λ_i of eq. (2). */
  tastes: Matrix;
  /** Price elasticities ζ_i of eq. (1). */
  elasticities: number[];
  /** Wealth V_i; eq. (1)'s constant is κ_i = log V_i. */
  wealth: number[];
  /** I × K investor embeddings λ_i = Λ_i − (ζ_i/ζ_S)Λ_S, eq. (A5). */
  investorEmbeddings: Matrix;
  /** Investor fixed effects δ_i = κ_i + (1 − ζ_i)α, eq. (A6). */
  investorEffects: number[];
  /** Asset fixed effects δ_a = (Λ_S'x_a + ξ_Sa)/ζ_S, eq. (A7). */
  assetEffects: number[];
  /** Equilibrium log prices p_a = δ_a + α, eq. (A3). */
  logPrices: number[];
  /** I × A log holdings of eqs. (1)–(2) at the equilibrium prices, for every pair. */
  latentLogHoldings: Matrix;
  /** latentLogHoldings on the positions each investor holds, null elsewhere. */
  logHoldings: (number | null)[][];
  /** A × C characteristics: column j is g_j'x_a plus noise, for a random unit vector g_j. */
  characteristics: Matrix;
}

const dot = (a: readonly number[], b: readonly number[]) => a.reduce((sum, v, i) => sum + v * b[i], 0);
const mean = (values: readonly number[]) => values.reduce((sum, v) => sum + v, 0) / values.length;
const column = (M: readonly (readonly number[])[], k: number) => M.map((row) => row[k]);

// Population variance: the ratio in eqs. (12) and (14) compares two sets of the same size, so the divisor cancels.
const variance = (values: readonly number[]) => {
  const m = mean(values);
  return values.reduce((sum, v) => sum + (v - m) ** 2, 0) / values.length;
};

// The columns of M centred and whitened: (M − mean)C^{-1/2}, with C their covariance, divisor A.
function whiten(M: Matrix): Matrix {
  const means = M[0].map((_, k) => mean(column(M, k)));
  const centred = M.map((row) => row.map((v, k) => v - means[k]));
  const C = matMul(transpose(centred), centred).map((row) => row.map((v) => v / M.length));
  return matMul(centred, symmetricPower(C, -0.5));
}

// A seeded random order of 0, …, n − 1 (Fisher–Yates).
function permutation(n: number, uniform: Rng): number[] {
  const order = Array.from({ length: n }, (_, i) => i);
  for (let i = n - 1; i > 0; i--) {
    const j = Math.floor(uniform() * (i + 1));
    [order[i], order[j]] = [order[j], order[i]];
  }
  return order;
}

/**
 * A seeded economy of the demand model of Section 2 (pdf pp. 8–10) and its equilibrium (Appendix A, pdf pp. 50–51).
 * Defaults: I = 60 investors, A = 40 assets, K = 2, four clusters of ten assets named Tech, Banks, Energy and
 * Health, clusterSpread = 0.35, tasteSpread = 1, ζ_i uniform on [0.5, 1.5], wealthSpread = 1, noise = 0.5,
 * fullShare = 1/3 (20 investors hold all 40 assets), partialHoldings = 15, and 4 characteristics with noise 1.
 * - Asset embeddings: cluster c is centred on the signed axis ±e_{c mod K}, + for the first K clusters; each asset
 *   adds clusterSpread times standard normal noise. The A × K matrix is then centred and whitened, so the planted
 *   x_a are in the normalisation that fitEmbeddings reports.
 * - Investors: Λ_i has independent N(0, tasteSpread²) entries; v_i = log V_i is N(0, wealthSpread²); κ_i = v_i.
 * - Demand (eqs. 1–2, pdf p. 8): h_ia = κ_i + (1 − ζ_i)p_a + Λ_i'x_a + ξ_ia, with ξ_ia ~ N(0, noise²).
 * - Prices (eqs. A3–A4, pdf p. 50): with wealth shares S_i = V_i/Σ_jV_j, ζ_S = Σ S_iζ_i, Λ_S = Σ S_iΛ_i and
 *   ξ_Sa = Σ S_iξ_ia, p_a = (Λ_S'x_a + ξ_Sa)/ζ_S + α and α = (1/ζ_S)(Σ_i S_i(κ_i − v_i) + log Σ_iV_i) = log(Σ_iV_i)/ζ_S.
 *   So h_ia = λ_i'x_a + δ_i + δ_a + ε_ia exactly, eq. (3) with eqs. (A5)–(A8) (pdf p. 51).
 * - Holding sets: the first round(fullShare · I) investors hold every asset. Each other investor holds the
 *   partialHoldings assets with the largest h_ia, as a fund with a narrow mandate holds its favourites.
 * Limits: prices clear the market of the latent holdings, as if every investor held every asset; the positions an
 * investor does not hold are dropped afterwards, so they do not move prices. The holding sets depend on demand, so
 * the missing positions are not missing at random, and a fit that ignores them is biased towards the favourites.
 */
export function simulateHoldings(seed: number, options: HoldingsOptions = {}): HoldingsEconomy {
  const {
    investors: I = 60, assets: A = 40, K = 2, clusters = ['Tech', 'Banks', 'Energy', 'Health'], clusterSpread = 0.35,
    tasteSpread = 1, elasticity = [0.5, 1.5], wealthSpread = 1, noise = 0.5, fullShare = 1 / 3, partialHoldings = 15,
    characteristics: C = 4, characteristicNoise = 1,
  } = options;
  if (![I, A, K, C, partialHoldings].every((n) => Number.isInteger(n) && n >= 1) || A <= K || partialHoldings > A) {
    throw new RangeError('simulateHoldings: need positive integers with A > K and partialHoldings ≤ A');
  }
  if (clusters.length < 1 || clusters.length > 2 * K || clusters.length > A) {
    throw new RangeError('simulateHoldings: need 1 to 2K clusters, and no more clusters than assets');
  }
  if (![clusterSpread, tasteSpread, wealthSpread, noise, characteristicNoise].every((s) => s >= 0)
    || !(elasticity[0] > 0 && elasticity[1] >= elasticity[0]) || !(fullShare >= 0 && fullShare <= 1)) {
    throw new RangeError('simulateHoldings: spreads must be non-negative, elasticities positive, fullShare in [0, 1]');
  }
  const normal = normalRng(seed);
  const uniform = mulberry32(seed + 1);
  const cluster = Array.from({ length: A }, (_, a) => Math.floor((a * clusters.length) / A));
  const firstOfCluster = clusters.map((_, c) => cluster.indexOf(c));
  const assetNames = cluster.map((c, a) => `${clusters[c]} ${a - firstOfCluster[c] + 1}`);
  const raw = cluster.map((c) => Array.from({ length: K }, (_, k) => {
    const centre = k === c % K ? (c < K ? 1 : -1) : 0;
    return centre + clusterSpread * normal();
  }));
  const x = whiten(raw);
  const tastes = Array.from({ length: I }, () => Array.from({ length: K }, () => tasteSpread * normal()));
  const logWealth = Array.from({ length: I }, () => wealthSpread * normal());
  const elasticities = Array.from({ length: I }, () => elasticity[0] + (elasticity[1] - elasticity[0]) * uniform());
  const xi = Array.from({ length: I }, () => Array.from({ length: A }, () => noise * normal()));

  const wealth = logWealth.map(Math.exp);
  const totalWealth = wealth.reduce((sum, v) => sum + v, 0);
  const S = wealth.map((v) => v / totalWealth);
  const zetaS = dot(S, elasticities);
  const LambdaS = Array.from({ length: K }, (_, k) => dot(S, column(tastes, k)));
  const xiS = Array.from({ length: A }, (_, a) => dot(S, column(xi, a)));
  const kappa = logWealth;
  const alpha = (dot(S, kappa.map((k, i) => k - logWealth[i])) + Math.log(totalWealth)) / zetaS;
  const assetEffects = x.map((xa, a) => (dot(LambdaS, xa) + xiS[a]) / zetaS);
  const logPrices = assetEffects.map((d) => d + alpha);
  const latentLogHoldings = tastes.map((Lambda, i) => x.map((xa, a) =>
    kappa[i] + (1 - elasticities[i]) * logPrices[a] + dot(Lambda, xa) + xi[i][a]));
  const investorEmbeddings = tastes.map((Lambda, i) => Lambda.map((l, k) => l - (elasticities[i] / zetaS) * LambdaS[k]));
  const investorEffects = kappa.map((k, i) => k + (1 - elasticities[i]) * alpha);

  const fullHolders = Math.round(fullShare * I);
  const logHoldings = latentLogHoldings.map((row, i) => {
    if (i < fullHolders) return [...row];
    const favourites = new Set(row.map((h, a) => [h, a]).sort((p, q) => q[0] - p[0]).slice(0, partialHoldings).map(([, a]) => a));
    return row.map((h, a) => (favourites.has(a) ? h : null));
  });

  const mixing = Array.from({ length: C }, () => {
    const g = Array.from({ length: K }, () => normal());
    const length = Math.hypot(...g);
    return g.map((v) => v / length);
  });
  const characteristics = x.map((xa) => mixing.map((g) => dot(g, xa) + characteristicNoise * normal()));
  return {
    assetNames, clusterNames: [...clusters], cluster, embeddings: x, tastes, elasticities, wealth, investorEmbeddings,
    investorEffects, assetEffects, logPrices, latentLogHoldings, logHoldings, characteristics,
  };
}

export interface FitOptions {
  /** η_λ, the penalty on the investor embeddings in eq. (4). */
  investorPenalty?: number;
  /** η_x, the penalty on the asset embeddings in eq. (4). */
  assetPenalty?: number;
  /** 'als' fits eq. (4) over the observed cells; 'svd' is the closed form, for complete holdings and zero penalties. */
  method?: 'als' | 'svd';
  /** Seed of the random starting asset embeddings of 'als'. */
  seed?: number;
  /** 'als' stops when no fitted value δ_i + δ_a + λ_i'x_a moves by more than this. */
  tolerance?: number;
  maxIterations?: number;
}

export interface EmbeddingFit {
  /** δ̂_i; they absorb the constant, so that the δ̂_a average zero. */
  investorEffects: number[];
  /** δ̂_a, mean zero across assets. */
  assetEffects: number[];
  /** I × K estimates λ̂_i. */
  investorEmbeddings: Matrix;
  /**
   * A × K estimates x̂_a with (1/A)Σ_a x̂_ax̂_a' = I. Dimension k is ordered by Σ_i λ̂_ik², descending, and the
   * largest-magnitude entry of each column is positive.
   */
  embeddings: Matrix;
  /** Share of the variance of the observed h_ia that dimension k explains: Σ (λ̂_ik x̂_ak)² over Σ (h_ia − h̄)². */
  share: number[];
  /** Share explained by the fixed effects alone: Σ (δ̂_i + δ̂_a − h̄)² over Σ (h_ia − h̄)². */
  fixedEffectShare: number;
  /** Sweeps of 'als'; 0 for 'svd'. */
  iterations: number;
  converged: boolean;
}

// The factors of ΛX' in a common basis: X̃ = XP^{-1/2}W and Λ̃ = ΛP^{1/2}W, with P = X'X/A and W the eigenvectors
// of (ΛP^{1/2})'(ΛP^{1/2}). Then Λ̃X̃' = ΛX', X̃'X̃/A = I and Λ̃'Λ̃ = diag(values), descending.
function commonBasis(Lambda: Matrix, X: Matrix): { Lt: Matrix; Xt: Matrix; values: number[] } {
  const P = matMul(transpose(X), X).map((row) => row.map((v) => v / X.length));
  const Lw = matMul(Lambda, symmetricPower(P, 0.5));
  const { values, vectors } = symmetricEigen(matMul(transpose(Lw), Lw));
  const W = transpose(vectors);
  return { Lt: matMul(Lw, W), Xt: matMul(matMul(X, symmetricPower(P, -0.5)), W), values };
}

// Report (Λ, X) in the normalisation of EmbeddingFit, flipping the sign of each dimension so that the
// largest-magnitude entry of its x̂ column is positive.
function normalise(Lambda: Matrix, X: Matrix): { investorEmbeddings: Matrix; embeddings: Matrix } {
  const { Lt: investorEmbeddings, Xt: embeddings } = commonBasis(Lambda, X);
  for (let k = 0; k < embeddings[0].length; k++) {
    const largest = column(embeddings, k).reduce((best, v) => (Math.abs(v) > Math.abs(best) ? v : best), 0);
    if (largest < 0) {
      embeddings.forEach((row) => (row[k] = -row[k]));
      investorEmbeddings.forEach((row) => (row[k] = -row[k]));
    }
  }
  return { investorEmbeddings, embeddings };
}

// Rescale each dimension of the common basis, λ̃_k/s_k and x̃_k s_k, to the s_k that minimises the penalty
// penaltyLambda·Σλ² + penaltyX·Σx² of eq. (4): s_k⁴ = penaltyLambda·values_k/(penaltyX·A). Every fitted value stays.
// Without this step the alternating regressions reach that balance only slowly, a little each sweep.
function rebalance(Lambda: Matrix, X: Matrix, penaltyLambda: number, penaltyX: number): [Matrix, Matrix] {
  const { Lt, Xt, values } = commonBasis(Lambda, X);
  if (!values.every((v) => v > 0)) return [Lambda, X];
  const s = values.map((v) => ((penaltyLambda * v) / (penaltyX * X.length)) ** 0.25);
  return [Lt.map((row) => row.map((v, k) => v / s[k])), Xt.map((row) => row.map((v, k) => v * s[k]))];
}

// Ridge regression with an unpenalised intercept: argmin Σ_r (y_r − c − z_r'b)² + penalty·b'b, solved through
// its normal equations. Returns [b, c].
function ridgeWithIntercept(rows: readonly (readonly number[])[], y: readonly number[], penalty: number): [number[], number] {
  const width = rows[0].length;
  const Z = rows.map((row) => [...row, 1]);
  const ZtZ = Array.from({ length: width + 1 }, (_, p) => Array.from({ length: width + 1 }, (__, q) =>
    Z.reduce((sum, row) => sum + row[p] * row[q], 0) + (p === q && p < width ? penalty : 0)));
  const coefficients = solve(ZtZ, Array.from({ length: width + 1 }, (_, p) => Z.reduce((sum, row, r) => sum + row[p] * y[r], 0)));
  return [coefficients.slice(0, width), coefficients[width]];
}

/**
 * The recommender-system estimate of eq. (4) (pdf p. 11): min Σ (h_ia − λ_i'x_a − δ_i − δ_a)² + (η_λ/IK)Σ_i λ_i'λ_i
 * + (η_x/AK)Σ_a x_a'x_a, the sum over the positions held. Defaults: η_λ = η_x = 1, method 'als', seed 1,
 * tolerance 1e-10, 2000 sweeps.
 * - 'als' alternates ridge regressions: each investor's h_ia − δ_a on the x_a it holds, for λ_i and δ_i; then each
 *   asset's h_ia − δ_i on the λ_i of its holders, for x_a and δ_a. Only λ and x are penalised. A position not held
 *   is missing, not a zero, as in the paper's RS-L (pdf p. 13): it drops out of every sum. Zero-filled or min-filled
 *   variants (RS-L-0, RS-L-Min, pdf pp. 12–13) would read a missing position as a neutral or a negative view instead.
 *   The start is seeded random asset embeddings, so that agreement with 'svd' is not built in.
 * - 'svd' needs every position and η_λ = η_x = 0. Then the fixed effects are the row and column means, and λ_i'x_a
 *   is the best rank-K fit of the double-demeaned matrix, from its singular value decomposition: PCA of the
 *   investor-by-asset matrix, as in a recommender system (pdf pp. 10–11).
 * Embeddings are identified only up to an orthogonal transformation: λ_iR and x_aR fit equally for any orthogonal R
 * once (1/A)Σ x_ax_a' = I, so compare them with truth through alignEmbeddings. They are identified at all only if
 * the λ_i differ across investors (pdf p. 9): with identical investors every share is zero.
 * Limits: K is fixed by the caller (the paper cross-validates η_λ and η_x by ten folds, pdf p. 13, and varies K);
 * with zero penalties and missing positions 'als' needs every investor and asset to have at least K + 1 positions.
 */
export function fitEmbeddings(holdings: LogHoldings, K: number, options: FitOptions = {}): EmbeddingFit {
  const { investorPenalty = 1, assetPenalty = 1, method = 'als', seed = 1, tolerance = 1e-10, maxIterations = 2000 } = options;
  const I = holdings.length;
  const A = holdings[0]?.length ?? 0;
  if (I === 0 || A === 0 || holdings.some((row) => row.length !== A)) throw new RangeError('fitEmbeddings: holdings must be a non-empty I × A array');
  if (!Number.isInteger(K) || K < 1 || K >= Math.min(I, A)) throw new RangeError('fitEmbeddings: K must be an integer from 1 to min(I, A) − 1');
  if (!(investorPenalty >= 0 && assetPenalty >= 0)) throw new RangeError('fitEmbeddings: penalties must be non-negative');
  if (holdings.some((row) => row.some((h) => h !== null && !Number.isFinite(h)))) throw new RangeError('fitEmbeddings: holdings must be finite or null');
  const held = holdings.map((row) => row.flatMap((h, a) => (h === null ? [] : [a])));
  const holders = Array.from({ length: A }, (_, a) => holdings.flatMap((row, i) => (row[a] === null ? [] : [i])));
  if (held.some((list) => list.length < K + 1) || holders.some((list) => list.length < K + 1)) {
    throw new RangeError('fitEmbeddings: every investor and every asset needs at least K + 1 positions');
  }
  const observed = holdings.flatMap((row) => row.filter((h): h is number => h !== null));
  const grand = mean(observed);
  const total = observed.reduce((sum, h) => sum + (h - grand) ** 2, 0);
  if (!(total > 0)) throw new RangeError('fitEmbeddings: holdings must not all be equal');

  let investorEffects: number[];
  let assetEffects: number[];
  let Lambda: Matrix;
  let X: Matrix;
  let iterations = 0;
  let converged = true;
  if (method === 'svd') {
    if (observed.length !== I * A || investorPenalty !== 0 || assetPenalty !== 0) {
      throw new RangeError("fitEmbeddings: 'svd' needs every position and zero penalties");
    }
    const h = holdings as readonly (readonly number[])[];
    const rowMeans = h.map(mean);
    const columnMeans = Array.from({ length: A }, (_, a) => mean(column(h, a)));
    investorEffects = rowMeans;
    assetEffects = columnMeans.map((m) => m - grand);
    const M = h.map((row, i) => row.map((v, a) => v - rowMeans[i] - columnMeans[a] + grand));
    // The right singular vectors of M are the eigenvectors of M'M; x = V_K and λ = MV_K before normalising.
    const { vectors } = symmetricEigen(matMul(transpose(M), M));
    X = transpose(vectors.slice(0, K));
    Lambda = matMul(M, X);
  } else if (method === 'als') {
    const penaltyLambda = investorPenalty / (I * K);
    const penaltyX = assetPenalty / (A * K);
    const normal = normalRng(seed);
    X = Array.from({ length: A }, () => Array.from({ length: K }, () => normal()));
    Lambda = Array.from({ length: I }, () => new Array<number>(K).fill(0));
    investorEffects = new Array<number>(I).fill(0);
    assetEffects = new Array<number>(A).fill(0);
    let fitted = holdings.map((row) => row.map(() => 0));
    converged = false;
    while (!converged && iterations < maxIterations) {
      iterations++;
      for (let i = 0; i < I; i++) {
        const y = held[i].map((a) => (holdings[i][a] as number) - assetEffects[a]);
        [Lambda[i], investorEffects[i]] = ridgeWithIntercept(held[i].map((a) => X[a]), y, penaltyLambda);
      }
      for (let a = 0; a < A; a++) {
        const y = holders[a].map((i) => (holdings[i][a] as number) - investorEffects[i]);
        [X[a], assetEffects[a]] = ridgeWithIntercept(holders[a].map((i) => Lambda[i]), y, penaltyX);
      }
      // Centre x and λ, moving their means into the fixed effects: every fitted value stays and the penalty falls.
      // The sweeps alone would drift there slowly, since δ_i, δ_a are not penalised.
      const xMean = Array.from({ length: K }, (_, k) => mean(column(X, k)));
      investorEffects = investorEffects.map((d, i) => d + dot(Lambda[i], xMean));
      X = X.map((xa) => xa.map((v, k) => v - xMean[k]));
      const lambdaMean = Array.from({ length: K }, (_, k) => mean(column(Lambda, k)));
      assetEffects = assetEffects.map((d, a) => d + dot(lambdaMean, X[a]));
      Lambda = Lambda.map((l) => l.map((v, k) => v - lambdaMean[k]));
      if (penaltyLambda > 0 && penaltyX > 0) [Lambda, X] = rebalance(Lambda, X, penaltyLambda, penaltyX);
      const next = Lambda.map((l, i) => X.map((xa, a) => investorEffects[i] + assetEffects[a] + dot(l, xa)));
      const change = next.reduce((m, row, i) => row.reduce((r, v, a) => Math.max(r, Math.abs(v - fitted[i][a])), m), 0);
      fitted = next;
      converged = change <= tolerance;
    }
    const shift = mean(assetEffects);
    assetEffects = assetEffects.map((d) => d - shift);
    investorEffects = investorEffects.map((d) => d + shift);
  } else {
    throw new RangeError("fitEmbeddings: method must be 'als' or 'svd'");
  }
  const { investorEmbeddings, embeddings } = normalise(Lambda, X);
  const share = Array.from({ length: K }, (_, k) => held.reduce((sum, list, i) =>
    sum + list.reduce((s, a) => s + (investorEmbeddings[i][k] * embeddings[a][k]) ** 2, 0), 0) / total);
  const fixedEffectShare = held.reduce((sum, list, i) =>
    sum + list.reduce((s, a) => s + (investorEffects[i] + assetEffects[a] - grand) ** 2, 0), 0) / total;
  return { investorEffects, assetEffects, investorEmbeddings, embeddings, share, fixedEffectShare, iterations, converged };
}

/** cos θ = a'b/(‖a‖‖b‖), from −1 to 1 (pdf p. 18, where the fine-tuned transformer compares embeddings by it). */
export function cosineSimilarity(a: readonly number[], b: readonly number[]): number {
  if (a.length === 0 || a.length !== b.length) throw new RangeError('cosineSimilarity: vectors must have the same non-zero length');
  const norms = Math.hypot(...a) * Math.hypot(...b);
  if (!(norms > 0)) throw new RangeError('cosineSimilarity: vectors must not be zero');
  return Math.max(-1, Math.min(1, dot(a, b) / norms));
}

/** A × A matrix of cosineSimilarity(x_a, x_b): the inner product x_a'x_b of pdf p. 14 divided by both lengths. */
export function similarityMatrix(x: readonly (readonly number[])[]): Matrix {
  return x.map((xa) => x.map((xb) => cosineSimilarity(xa, xb)));
}

/** The k other assets most similar to `asset` by cosine similarity, most similar first. */
export function nearestNeighbours(x: readonly (readonly number[])[], asset: number, k: number): { index: number; similarity: number }[] {
  if (!Number.isInteger(asset) || asset < 0 || asset >= x.length) throw new RangeError('nearestNeighbours: asset must index a row of x');
  if (!Number.isInteger(k) || k < 1 || k >= x.length) throw new RangeError('nearestNeighbours: k must be an integer from 1 to A − 1');
  return x.flatMap((xb, index) => (index === asset ? [] : [{ index, similarity: cosineSimilarity(x[asset], xb) }]))
    .sort((p, q) => q.similarity - p.similarity)
    .slice(0, k);
}

export interface Alignment {
  /** K × K orthogonal R (a rotation, or a rotation and a reflection) minimising ‖estimate·R − truth‖. */
  rotation: Matrix;
  /** estimate · R. */
  aligned: Matrix;
  /** Root mean square of aligned − truth over all A·K entries. */
  rmse: number;
  /** Largest absolute entry of aligned − truth. */
  maxError: number;
}

/**
 * Orthogonal Procrustes: the R with R'R = I that brings the estimated embeddings closest to the planted ones,
 * R = C(C'C)^{-1/2} with C = estimate'·truth, the orthogonal factor of C's polar decomposition. Embeddings are
 * identified only up to such an R (see fitEmbeddings), so they can be compared with truth only after it.
 * Needs C'C positive definite: estimate and truth must each span K dimensions.
 */
export function alignEmbeddings(estimate: readonly (readonly number[])[], truth: readonly (readonly number[])[]): Alignment {
  if (estimate.length !== truth.length || estimate.length === 0 || estimate[0].length !== truth[0].length) {
    throw new RangeError('alignEmbeddings: estimate and truth must both be A × K');
  }
  const C = matMul(transpose(estimate), truth);
  const rotation = matMul(C, symmetricPower(matMul(transpose(C), C), -0.5));
  const aligned = matMul(estimate, rotation);
  const errors = aligned.flatMap((row, a) => row.map((v, k) => v - truth[a][k]));
  return {
    rotation, aligned,
    rmse: Math.sqrt(mean(errors.map((e) => e * e))),
    maxError: errors.reduce((m, e) => Math.max(m, Math.abs(e)), 0),
  };
}

/** The representations of assets that the valuation and comovement benchmarks compare (Table 1, pdf p. 25). */
export type BenchmarkModel = 'true' | 'embeddings' | 'characteristics' | 'combined' | 'placebo';

export interface BenchmarkOptions {
  seed?: number;
  /** Share of assets held out for the out-of-sample test. */
  testShare?: number;
  /** Folds of the cross-validation of the ridge penalty, inside the training assets. */
  folds?: number;
}

export interface BenchmarkResult {
  /** Out-of-sample R², eq. (12) or (14), of each model. */
  r2: Record<BenchmarkModel, number>;
  /** Ridge penalty that ten-fold cross-validation chose for each model, on standardised regressors. */
  penalty: Record<BenchmarkModel, number>;
}

// Ridge penalties tried by cross-validation: 10^-3 to 10^3, four a decade, on standardised regressors.
const penaltyGrid = Array.from({ length: 25 }, (_, j) => 10 ** (-3 + 0.25 * j));

// Fit on the rows `fit` of Z and y and predict the rows `predict`: regressors standardised with the fitting rows'
// means and standard deviations, an unpenalised intercept, and b̂ = (Z'Z/n + νI)⁻¹Z'y/n. That is the algebra of
// ridgeSdf with Σ = Z'Z/n and μ̄ = Z'y/n.
function ridgePredict(Z: readonly (readonly number[])[], y: readonly number[], fit: readonly number[], predict: readonly number[], penalty: number): number[] {
  const width = Z[0].length;
  const means = Array.from({ length: width }, (_, j) => mean(fit.map((r) => Z[r][j])));
  const sds = means.map((m, j) => Math.sqrt(mean(fit.map((r) => (Z[r][j] - m) ** 2))));
  if (sds.some((s) => !(s > 0))) throw new RangeError('benchmark: a regressor is constant across the training assets');
  const standard = (r: number) => Z[r].map((v, j) => (v - means[j]) / sds[j]);
  const rows = fit.map(standard);
  const yMean = mean(fit.map((r) => y[r]));
  const n = fit.length;
  const Sigma = Array.from({ length: width }, (_, p) => Array.from({ length: width }, (__, q) => rows.reduce((s, row) => s + row[p] * row[q], 0) / n));
  const mu = Array.from({ length: width }, (_, p) => rows.reduce((s, row, k) => s + row[p] * (y[fit[k]] - yMean), 0) / n);
  const b = ridgeSdf(mu, Sigma, penalty);
  return predict.map((r) => yMean + dot(b, standard(r)));
}

interface Split { train: number[]; test: number[] }

// One penalty per model: the one with the smallest squared error on the held-out folds of each period's training
// assets, summed over all periods. The paper picks one per quarter (pdf pp. 20–21); here the periods share it.
function crossValidatedPenalty(Z: Matrix, outcomes: readonly (readonly number[])[], splits: readonly Split[], folds: number): number {
  const blocks = splits.map(({ train }) => Array.from({ length: folds }, (_, f) =>
    train.slice(Math.floor((f * train.length) / folds), Math.floor(((f + 1) * train.length) / folds))));
  let best = { penalty: penaltyGrid[0], loss: Infinity };
  for (const penalty of penaltyGrid) {
    let loss = 0;
    outcomes.forEach((y, t) => {
      for (const block of blocks[t]) {
        const rest = splits[t].train.filter((r) => !block.includes(r));
        loss += ridgePredict(Z, y, rest, block, penalty).reduce((s, v, k) => s + (y[block[k]] - v) ** 2, 0);
      }
    });
    if (loss < best.loss) best = { penalty, loss };
  }
  return best.penalty;
}

// Out-of-sample R², 1 − (1/T)Σ_t Var(y_t − ŷ_t)/Var(y_t) over the test assets: eqs. (12) and (14). Each period draws
// its own random split, the same for every model, as the paper splits the firms anew each quarter (pdf pp. 20–21).
function ridgeBenchmark(regressors: Record<BenchmarkModel, Matrix>, outcomes: readonly (readonly number[])[], seed: number, testShare: number, folds: number): BenchmarkResult {
  const A = outcomes[0].length;
  const nTest = Math.round(testShare * A);
  if (!Number.isInteger(folds) || folds < 2 || nTest < 2 || A - nTest < 2 * folds) {
    throw new RangeError('benchmark: need at least 2 test assets, folds ≥ 2 and two training assets per fold');
  }
  const uniform = mulberry32(seed);
  const splits = outcomes.map(() => {
    const order = permutation(A, uniform);
    return { test: order.slice(0, nTest), train: order.slice(nTest) };
  });
  const r2 = {} as Record<BenchmarkModel, number>;
  const penalty = {} as Record<BenchmarkModel, number>;
  for (const model of Object.keys(regressors) as BenchmarkModel[]) {
    const Z = regressors[model];
    penalty[model] = crossValidatedPenalty(Z, outcomes, splits, folds);
    r2[model] = 1 - mean(outcomes.map((y, t) => {
      const { train, test } = splits[t];
      const predicted = ridgePredict(Z, y, train, test, penalty[model]);
      return variance(test.map((r, k) => y[r] - predicted[k])) / variance(test.map((r) => y[r]));
    }));
  }
  return { r2, penalty };
}

// The five regressor sets; the placebo is K standard normal draws per asset (Table 1, pdf p. 25).
function regressorSets(economy: HoldingsEconomy, embeddings: readonly (readonly number[])[], normal: Rng): Record<BenchmarkModel, Matrix> {
  if (embeddings.length !== economy.embeddings.length) throw new RangeError('benchmark: embeddings must have one row per asset');
  const K = economy.embeddings[0].length;
  return {
    true: economy.embeddings,
    embeddings: embeddings.map((row) => [...row]),
    characteristics: economy.characteristics,
    combined: embeddings.map((row, a) => [...row, ...economy.characteristics[a]]),
    placebo: economy.embeddings.map(() => Array.from({ length: K }, () => normal())),
  };
}

/**
 * The relative valuation benchmark, eqs. (10)–(12) (pdf p. 20), on seeded valuations that load on the true
 * embeddings. Defaults: seed 1, 20 quarters, noise 0.5, testShare 0.2, 10 folds.
 * Each quarter t draws log book equity b_at ~ N(0, 1) and log market equity p_at = b_at + β'x_a + noise·u_at, with
 * β a random unit vector drawn once (eq. 11's slopes), so β'x_a has variance 1 across assets, and u_at ~ N(0, 1). Eq. (10) regresses
 * p_at on b_at across all assets by OLS; its residual p⊥_at is the valuation. Eq. (11) regresses p⊥_at on each
 * model's regressors by ridge on a random 80% of the assets, with the penalty from ten-fold cross-validation;
 * eq. (12) averages the out-of-sample R² on the other 20% over the quarters. `embeddings` are the estimated x̂_a, usually fitEmbeddings(…).embeddings.
 * Limits: the valuations are drawn apart from the economy's equilibrium prices (eq. A3), though both load on x_a,
 * and only through x_a, so characteristics carry nothing the embeddings lack.
 */
export function valuationBenchmark(
  economy: HoldingsEconomy, embeddings: readonly (readonly number[])[],
  { seed = 1, quarters = 20, noise = 0.5, testShare = 0.2, folds = 10 }: BenchmarkOptions & { quarters?: number; noise?: number } = {},
): BenchmarkResult {
  if (!Number.isInteger(quarters) || quarters < 1 || !(noise >= 0)) throw new RangeError('valuationBenchmark: quarters ≥ 1 and noise ≥ 0');
  const normal = normalRng(seed);
  const x = economy.embeddings;
  const direction = x[0].map(() => normal());
  const beta = direction.map((v) => v / Math.hypot(...direction));
  const valuations = Array.from({ length: quarters }, () => {
    const b = x.map(() => normal());
    const p = x.map((xa, a) => b[a] + dot(beta, xa) + noise * normal());
    return ols(p, [b]).residuals;
  });
  return ridgeBenchmark(regressorSets(economy, embeddings, normal), valuations, seed, testShare, folds);
}

/**
 * The return comovement benchmark, eqs. (13)–(14) (pdf p. 21), on seeded monthly returns that load on the true
 * embeddings. Defaults: seed 2, 36 months, factorVolatility 0.03, noise 0.06, testShare 0.2, 10 folds.
 * Month m draws a common return g_m ~ N(0.01, 0.04²), factor realisations f_m ~ N(0, factorVolatility²·I) (the paper's β_m) and
 * returns r_am = g_m + f_m'x_a + noise·e_am, decimals a month. Eq. (13) regresses r_am on each model's regressors by
 * ridge on a random 80% of the assets, its intercept δ_m taking g_m; eq. (14) averages the out-of-sample R² on the
 * other 20% over the months.
 * Limits: the embeddings do not change over the months (the paper uses those of the quarter before, pdf pp. 20–21), and
 * returns load only on x_a, so characteristics carry nothing the embeddings lack.
 */
export function comovementBenchmark(
  economy: HoldingsEconomy, embeddings: readonly (readonly number[])[],
  { seed = 2, months = 36, factorVolatility = 0.03, noise = 0.06, testShare = 0.2, folds = 10 }:
    BenchmarkOptions & { months?: number; factorVolatility?: number; noise?: number } = {},
): BenchmarkResult {
  if (!Number.isInteger(months) || months < 1 || !(factorVolatility >= 0 && noise >= 0)) {
    throw new RangeError('comovementBenchmark: months ≥ 1, and volatilities non-negative');
  }
  const normal = normalRng(seed);
  const x = economy.embeddings;
  const returns = Array.from({ length: months }, () => {
    const g = 0.01 + 0.04 * normal();
    const f = x[0].map(() => factorVolatility * normal());
    return x.map((xa) => g + dot(f, xa) + noise * normal());
  });
  return ridgeBenchmark(regressorSets(economy, embeddings, normal), returns, seed, testShare, folds);
}

export interface MaskedHoldingResult {
  /** Test investors: a random share of the investors who hold part of the universe. */
  testInvestors: number[];
  /** Rank of the masked asset among each test investor's candidates by cosine similarity; 1 is first. */
  ranks: number[];
  /** Share of test investors whose masked asset ranks first, and in the first ten. */
  top1: number;
  top10: number;
  /** The same with placebo embeddings, K standard normal draws per asset. */
  placeboTop1: number;
  placeboTop10: number;
  /** Expected shares of a random guess: the mean over test investors of min(1, k/n_i), n_i candidates. */
  randomTop1: number;
  randomTop10: number;
}

/**
 * The masked-holding benchmark (pdf pp. 21–22). Defaults: seed 3, testShare 0.2 of the investors (the paper holds
 * out 10%, which here would leave six), K and penalties as in fitEmbeddings.
 * The test investors are drawn from those who hold part of the universe: a full holder leaves no asset to guess.
 * fitEmbeddings runs on the other investors only. For each test investor, the second-largest position b_i(2) is
 * masked; the candidates are the masked asset and every asset the investor does not hold, and each is scored by the
 * cosine similarity of x̂_a to the average x̂ of the assets still held, A_i(2). Scoring by similarity to an average
 * embedding is the Word2Vec rule (eq. 5, pdf p. 14); the paper scores its recommender systems by the logit of
 * λ_i'x_a + δ_a instead (eq. 15, pdf p. 21). The result is the share in the top 1 and top 10, not the paper's
 * likelihood measure (eq. 16, pdf p. 22).
 * Limits: the investor's holding set is its favourite assets (see simulateHoldings), which makes the guess easier than
 * in data, where mandates and trading costs also shape what is held.
 */
export function maskedHoldingBenchmark(
  economy: HoldingsEconomy,
  { seed = 3, testShare = 0.2, K = economy.embeddings[0].length, ...fit }: { seed?: number; testShare?: number; K?: number } & FitOptions = {},
): MaskedHoldingResult {
  const holdings = economy.logHoldings;
  const partial = holdings.flatMap((row, i) => (row.some((h) => h === null) ? [i] : []));
  const nTest = Math.round(testShare * holdings.length);
  if (nTest < 1 || nTest > partial.length) throw new RangeError('maskedHoldingBenchmark: need 1 to (number of partial holders) test investors');
  const uniform = mulberry32(seed);
  const testInvestors = permutation(partial.length, uniform).slice(0, nTest).map((j) => partial[j]).sort((p, q) => p - q);
  const training = holdings.filter((_, i) => !testInvestors.includes(i));
  const { embeddings } = fitEmbeddings(training, K, { seed, ...fit });
  const normal = normalRng(seed);
  const placebo = embeddings.map(() => Array.from({ length: K }, () => normal()));

  const rankOf = (x: Matrix, i: number) => {
    const row = holdings[i];
    const order = row.flatMap((h, a) => (h === null ? [] : [a])).sort((p, q) => (row[q] as number) - (row[p] as number));
    const masked = order[1];
    const kept = order.filter((a) => a !== masked);
    const average = x[0].map((_, k) => mean(kept.map((a) => x[a][k])));
    const candidates = row.flatMap((h, a) => (h === null || a === masked ? [a] : []));
    const score = cosineSimilarity(x[masked], average);
    return { rank: 1 + candidates.filter((a) => cosineSimilarity(x[a], average) > score).length, candidates: candidates.length };
  };
  const results = testInvestors.map((i) => ({ fitted: rankOf(embeddings, i), placebo: rankOf(placebo, i) }));
  const shareWithin = (ranks: number[], k: number) => ranks.filter((r) => r <= k).length / ranks.length;
  const ranks = results.map((r) => r.fitted.rank);
  const placeboRanks = results.map((r) => r.placebo.rank);
  const sizes = results.map((r) => r.fitted.candidates);
  return {
    testInvestors, ranks,
    top1: shareWithin(ranks, 1), top10: shareWithin(ranks, 10),
    placeboTop1: shareWithin(placeboRanks, 1), placeboTop10: shareWithin(placeboRanks, 10),
    randomTop1: mean(sizes.map((n) => Math.min(1, 1 / n))), randomTop10: mean(sizes.map((n) => Math.min(1, 10 / n))),
  };
}
