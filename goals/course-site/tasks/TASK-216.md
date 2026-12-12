---
id: TASK-216
title: 'Library: asset embeddings from seeded portfolio holdings, cosine similarity, nearest neighbours and the valuation, comovement and masked-holding benchmarks'
milestone: M-19
state: approved
depends_on: []
delivery: pr
---

## Why


SC-7 and M-19. Chapter 64 represents assets as vectors learned from who holds them. Gabaix, Koijen, Richmond & Yogo (2024) show that, in a demand model where investors use all they know, log holdings have a factor structure whose loadings are asset embeddings, so a low-rank fit of the holdings matrix recovers them; they test the embeddings on relative valuations, return comovement and the prediction of a masked holding. The chapter's `EmbeddingMap` widget draws seeded investors and assets, the learned two-dimensional embedding and nearest neighbours. `pca.ts` has principal components, but nothing simulates holdings or measures similarity between assets. Holdings data (13F, mutual-fund holdings) are licensed and not supplied, so the library is seeded. Needs no data, so it starts at once.

## Scope


Add `src/lib/finance/assetEmbeddings.ts` and `src/lib/finance/assetEmbeddings.test.ts`. Read first: the entries of chapters 6, 30, 61 and 64 in `docs/CURRICULUM.md`, `docs/STYLE_GUIDE.md` §3 (the Returns and prices table, the Factor models and tests table, the Part VIII table, the Part XVII table if a parallel library has added it, and the Probability and statistics table), `src/lib/stats/pca.ts`, `src/lib/math/linalg.ts`, `src/lib/finance/shrinkage.ts` (ridge and cross-validation), `src/lib/finance/ipca.ts`, `src/lib/stats/ols.ts` and `src/lib/math/rng.ts`. If the demand-system library (`src/lib/finance/demandSystem.ts`) is merged, read it: chapter 64 builds on chapter 61's demand curves.

Reading. Open `/Users/jesusvillotamiranda/GitHub/empirical-finance-lbs/source/papers/GabaixEtAl2024.pdf` (NBER working paper 33651, April 2025; cite it as Gabaix, Koijen, Richmond & Yogo (2024), the outline's year, as `docs/READINGS.md` explains; printed page = pdf page − 1) with `pdftotext -layout` and cite pdf pages, never printed pages (issue #205), in doc comments: notation and the holdings $H_{ia} = P_aQ_{ia}$, pdf p. 8; asset demand, eqs. (1)–(2), pdf p. 8; reduced-form demand, eq. (3), the investor and asset fixed effects, and identification from heterogeneous investors, pdf p. 9; recommender systems as PCA of the investor-by-asset matrix, pdf pp. 10–11; the regularised objective, eq. (4), pdf p. 11, and its reading, pdf p. 12; similarity as the inner product and cosine similarity, pdf pp. 14 and 18; the three benchmarks: relative valuation, eqs. (10)–(12), pdf p. 20, return comovement, eqs. (13)–(14), pdf p. 21, and the masked second-largest holding, pdf pp. 21–22. The paper reports its results only in figures (pdf pp. 26–33): name their direction (embeddings of a few dimensions beat the four characteristics in valuation; characteristics stay hard to beat in comovement; the transformer models win the masked-holding benchmark) and read no number off a figure. Word2Vec and the transformer models (pdf pp. 13–19) are out of scope.

Functions.
- `simulateHoldings(seed, options)`: $I$ investors and $A$ assets with true $K$-dimensional asset embeddings, investor loadings, wealth and price elasticities, and log holdings from eqs. (1)–(3) with idiosyncratic noise; some investors hold only part of the universe. State every default in a doc comment and keep the default small enough for the widget (for example 60 investors and 40 assets in a few named clusters).
- `fitEmbeddings(holdings, K, options)`: the recommender estimate of eq. (4): investor and asset fixed effects, investor embeddings $\lambda_i$ and asset embeddings $x_a$, by alternating ridge regressions over the observed cells (missing holdings are not zeros; say how they are treated), and the closed form through the singular value decomposition of the double-demeaned matrix when nothing is missing and the penalties are zero, as a check; the share of variance explained by each dimension.
- `cosineSimilarity(a, b)`, `similarityMatrix(x)`, `nearestNeighbours(x, asset, k)`; `alignEmbeddings(estimate, truth)`: the orthogonal rotation (Procrustes) that best maps the estimate onto the planted embeddings, since embeddings are identified only up to rotation; say so in the doc comment.
- `valuationBenchmark(...)` and `comovementBenchmark(...)`: eqs. (10)–(14) on seeded valuations and returns that load on the true embeddings, with an 80/20 split and a ridge penalty chosen by ten-fold cross-validation (reuse the ridge and cross-validation of `shrinkage.ts` where they fit), comparing embeddings, noisy "characteristics" (a few observed proxies of the true embeddings) and both together, and a placebo embedding of random vectors.
- `maskedHoldingBenchmark(...)`: hide each test investor's second-largest position and rank the candidates by cosine similarity to the investor's average held embedding; report the share predicted in the top 1 and top 10, and the placebo's.
Reuse `pca`, `symmetricEigen`, `solve`, `ols` and the RNG helpers; do not copy them. Name every shortcut's limit in a code comment (for example the small seeded universe, the fixed number of dimensions and the treatment of zero holdings).

Notation. Add rows to the Part XVII table of §3 (create it after the Part XVI table if no Part XVII library has added it yet; rebase before you finish and keep every row), each with the clash it avoids and the paper's symbol: the asset index $a$ (§3's intercept $a$, $a_i$), holdings $H_{ia}$ and log holdings $h_{ia}$ (the demand-system library's $H$ matrix, if added), the asset embedding $x_a$ (§3's predictor $x_t$; chapter 61's characteristics), the investor embedding $\lambda_i$ (§3's premia $\lambda$), the elasticity $\zeta_i$ (§3's Shanken $\zeta$), the demand shifter $\nu_{ia}$ (chapter 62's $\nu$), $\Lambda_i$, $\xi_{ia}$, the fixed effects $\delta_i$, $\delta_a$ (§3's discount factor $\delta$), the penalties $\eta_\lambda$, $\eta_x$, and the curriculum's $H \approx UV'$ (say how $U$ and $V$ map to $\lambda$ and $x$). Keep the KaTeX macro check in `npm test` green.

Tests against reference values, each stated in the test: `cosineSimilarity` of a vector with itself is 1 and with its negative −1 to 1e-12; `fitEmbeddings` with no noise and nothing missing recovers the planted embeddings after `alignEmbeddings` to 1e-8, its alternating fit agrees with the SVD closed form to 1e-6, and with all investors identical (no heterogeneity in $\lambda_i$) the embeddings are not identified, as pdf p. 9 says (the explained variance of the second dimension is zero to 1e-10); on the default seed nearest neighbours fall in the asset's planted cluster for a stated share of assets; the benchmarks rank true embeddings above noisy characteristics above the placebo, and the placebo's out-of-sample $R^2$ is near zero; the masked-holding top-10 share beats the $10/A$ of a random guess. Keep each test file under 30 seconds (issue #104). Pin the values the chapter will use: the variance explained by the first two dimensions, the nearest neighbours of three named assets, and the three benchmarks' scores on the default seed. Out of scope: chapters, widgets, real holdings, text embeddings, Word2Vec and transformer models, and edits to files other than those named.

Where jobs run: unit tests on seeded panels, seconds, on the MacBook. Nothing reads CRSP, option or tick data; nothing goes to the cluster or the CEMFI PC.

## Acceptance


- Every exported function has a test against a reference value, and `npm test` passes, including the KaTeX macro check.
- `npm run build` passes (`astro check` reports 0 errors).
- The outcome states the estimation method and its limits, the recovery error on the noise-free economy, and the benchmark scores on the default seed beside the direction of Gabaix et al.'s figures (pdf pp. 26–33), without numbers read off a figure.
- `docs/STYLE_GUIDE.md` §3 Part XVII table has rows for the new symbols, and the outcome lists each with the clash it avoids.
- `git status --short` shows only `src/lib/finance/assetEmbeddings.ts`, its test, `docs/STYLE_GUIDE.md` and this task's outcome file.

## Verify


npm ci
npm test
npm run build
git status --short
