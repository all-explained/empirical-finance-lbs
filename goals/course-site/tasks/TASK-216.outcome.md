# TASK-216 outcome: Library for asset embeddings from seeded portfolio holdings

## Acceptance

- [x] Every exported function has a test against a reference value, and `npm test` passes, including the KaTeX macro
  check. Evidence, on the final commit (main merged in at 330d461): `npm ci` exit 0; `npm test` exit 0, "Test Files 139
  passed (139)", "Tests 1894 passed (1894)", with `tests/notation.test.ts` (4 tests) green. An earlier run, on the
  branch rebased onto 78fb227, had one timeout in `tests/chapter32-numbers.test.ts` (39 s against its 30 s limit) at
  a load average of about 60 from other agents' jobs; that file passed alone and in every run since, and this task
  does not touch it.
  `src/lib/finance/assetEmbeddings.test.ts` has 31 tests and runs in about 1 second (issue #104 allows 30). The
  reference values, each stated in its test:
  - `simulateHoldings`: the same seed gives the same economy; 40 assets named "Tech 1" to "Health 10" in four
    clusters of ten; 20 investors hold all 40 assets and 40 hold 15; a partial investor holds its 15 largest latent
    positions; the planted x_a have mean 0 and second-moment matrix I to 1e-12; without noise, h_ia equals
    λ_i'x_a + δ_i + δ_a, eq. (3) with eqs. (A5)–(A7), to 1e-12; Σ S_iλ_i = 0 to 1e-12; and p_a − δ_a = α =
    log(Σ V_i)/ζ_S, eqs. (A3)–(A4).
  - `fitEmbeddings`: without noise and with every position held, both the SVD and the alternating fit recover the
    planted embeddings after `alignEmbeddings` to 1e-8; with noise and every position held, the alternating fit
    agrees with the SVD closed form to 1e-6 (embeddings, investor embeddings and fixed effects); the SVD route
    matches `pca` of the double-demeaned matrix (x̂ = √A × loadings to 1e-10, share = PCA share × (1 − fixed-effect
    share) to 1e-12); with positions missing and zero penalties, the fit meets the first-order conditions of eq. (4)
    for every δ_i, δ_a, λ_i and x_a to 1e-6; with identical investors both shares are below 1e-10 and the fixed
    effects explain everything to 1e-10; larger penalties shrink both shares.
  - `cosineSimilarity`: a vector with itself gives 1 and with its negative −1, to 1e-12; (3, 4) and (4, 3) give
    24/25; orthogonal vectors give 0.
  - `similarityMatrix`: the 3 × 3 matrix of (1, 0), (0, 2), (1, 1), with entries 0 and 1/√2.
  - `nearestNeighbours`: on four hand-made vectors the order is 1/√1.01, 0, −1; on seed 1, 39 of 40 nearest
    neighbours and 117 of 120 three-nearest neighbours fall in the planted cluster; the pinned neighbours of three
    named assets.
  - `alignEmbeddings`: it returns the inverse of a 30° rotation to 1e-12, undoes a reflection, and returns an
    orthogonal matrix for a noisy estimate.
  - `valuationBenchmark` and `comovementBenchmark`: true embeddings > characteristics > placebo, the placebo's
    |R²| < 0.05, and the five scores of each pinned to 1e-5.
  - `maskedHoldingBenchmark`: the top-10 share beats 10/A = 0.25, the random guess's 10/26 and the placebo; all six
    shares are pinned.
- [x] `npm run build` passes (`astro check` reports 0 errors). Evidence: exit 0 on the final commit, "Result (382 files): 0
  errors, 0 warnings, 2 hints". The hints are an unused `Matrix` import in `src/lib/finance/news.ts` (issue #88) and
  an unused `N` in `src/lib/finance/zeroBeta.ts` (TASK-218); this task touches neither file.
- [x] The outcome states the estimation method and its limits, the recovery error on the noise-free economy, and the
  benchmark scores on the default seed beside the direction of Gabaix et al.'s figures (pdf pp. 26–33), without
  numbers read off a figure. Evidence: the sections "Estimation method and its limits", "Recovery error" and
  "Benchmarks beside the paper" below. The paper's side gives only directions, as its text describes them.
- [x] `docs/STYLE_GUIDE.md` §3 Part XVII table has rows for the new symbols, and the outcome lists each with the clash
  it avoids. Evidence: while this task ran, TASK-217, TASK-215, TASK-218 and TASK-213 each added Part XVII rows, and
  `main` came to hold the heading "Part XVII: frontier topics (Chapters 61–66)" twice (one section for Chapters 63,
  65 and 66, another for Chapter 61). Merging `origin/main` (330d461), I made one section: one heading, the intro
  paragraphs of Chapters 61, 63, 64, 65 and 66 in order, and one table with the rows in chapter order. A sorted diff of
  all table rows against `origin/main` shows my 14 added and none removed, and no symbol cell appears twice in the
  table. My rows also name the near-clashes with Chapter 61 ($z(n)$, $\mathcal{H}$, $\xi_{0,i}$, $\xi_i$,
  $\Lambda^{\mathrm{ss}}_i$, $\lambda^{\mathrm{ss}}_i$, $W_i$), Chapter 63 ($\eta_t$, $b_1$, $b_2$) and Chapter 66
  ($\delta_{\mathrm{LW}}$, $b_t$, $\beta$). The section "Notation" below lists my rows.
- [x] `git status --short` shows only `src/lib/finance/assetEmbeddings.ts`, its test, `docs/STYLE_GUIDE.md` and this
  task's outcome file. Evidence: before the first commit it listed ` M docs/STYLE_GUIDE.md`,
  `?? src/lib/finance/assetEmbeddings.test.ts` and `?? src/lib/finance/assetEmbeddings.ts`. The outcome file came
  next. After the last commit it prints nothing, and `git diff --name-only origin/main...HEAD` lists exactly these
  four files.

## Summary

**What.** `src/lib/finance/assetEmbeddings.ts` and its test, after Gabaix, Koijen, Richmond & Yogo (2024), NBER
working paper 33651. All page numbers are pdf pages. Exports:
- `simulateHoldings(seed, options)`: a seeded economy of the demand model, eqs. (1)–(2) (pdf p. 8). Prices clear the
  market as in Appendix A (eqs. A3–A4, pdf p. 50), so log holdings obey reduced-form demand (3) exactly, with
  λ_i, δ_i, δ_a and ε_ia from eqs. (A5)–(A8) (pdf p. 51). The default is 60 investors and 40 assets in four clusters
  of ten (Tech, Banks, Energy, Health), K = 2, ζ_i uniform on [0.5, 1.5] and idiosyncratic demand of standard
  deviation 0.5. A third of the investors hold every asset; the others hold only their 15 favourite assets, so 42% of
  the positions are missing. Four noisy proxies of x_a serve as the "characteristics". Every default is stated in
  the doc comment.
- `fitEmbeddings(holdings, K, options)`: the recommender estimate of eq. (4) (pdf p. 11), with shares of variance
  explained.
- `cosineSimilarity`, `similarityMatrix`, `nearestNeighbours` and `alignEmbeddings` (orthogonal Procrustes).
- `valuationBenchmark` (eqs. 10–12, pdf p. 20), `comovementBenchmark` (eqs. 13–14, pdf p. 21) and
  `maskedHoldingBenchmark` (pdf pp. 21–22).
- Reused, not copied: `symmetricEigen`, `symmetricPower`, `solve`, `matMul` and `transpose` (`linalg.ts`), `ols`
  for eq. (10), `ridgeSdf` from `shrinkage.ts` for the ridge slopes (the same algebra with Σ = Z'Z/n and
  μ̄ = Z'y/n), and `mulberry32`/`normalRng`. `pca` is the independent reference in the tests. `crossValidatedR2` of
  `shrinkage.ts` scores SDFs on blocks of months, which does not fit a cross-section of assets, so the benchmarks
  have their own ten-fold loop.

**Estimation method and its limits.**
1. Alternating ridge regressions over the held positions. Each investor's h_ia − δ_a is regressed on the x_a it
   holds (for λ_i and δ_i), then each asset's h_ia − δ_i on the λ_i of its holders (for x_a and δ_a). Only λ and x
   are penalised, by η_λ/(IK) and η_x/(AK), as eq. (4) writes. The defaults are η_λ = η_x = 1, a light penalty.
2. A position not held is missing, not a zero: it drops out of every sum, as in the paper's RS-L (pdf p. 13).
   RS-L-0 and RS-L-Min (pdf pp. 12–13) would read it as a neutral or a negative view.
3. The start is seeded random asset embeddings, so agreement with the SVD is not built in.
4. After each sweep, λ and x are centred, with their means moved into the fixed effects. With both penalties
   positive, each dimension is also rescaled to the λ/x balance that minimises the penalty. Neither step changes a
   fitted value. Without them the sweeps reach that point only slowly: the default fit took about 10,000 sweeps
   instead of 32.
5. The check: with every position held and zero penalties, `method: 'svd'` takes the row and column means as fixed
   effects and the best rank-K fit of the double-demeaned matrix from the eigenvectors of M'M. That is PCA of the
   investor-by-asset matrix (pdf pp. 10–11).
6. The report is in one normalisation: (1/A)Σ x̂_ax̂_a' = I, dimensions ordered by Σ_i λ̂_ik², and the
   largest-magnitude entry of each x̂ column positive. Embeddings are identified only up to an orthogonal
   transformation, so every comparison with truth goes through `alignEmbeddings`. The planted x_a are centred and
   whitened, so they sit in the same normalisation.
7. Identification needs heterogeneous λ_i (pdf p. 9). With identical investors both shares are zero.

Limits, each also named in a code comment:
1. A small seeded universe (60 × 40).
2. K is fixed by the caller. The paper varies it from 4 to 128 (pdf p. 26) and picks η_λ, η_x by ten-fold
   cross-validation (pdf p. 13); here the penalties are fixed.
3. Prices clear the market of the latent holdings, as if everyone held everything. The positions a fund does not
   hold are dropped afterwards and do not move prices.
4. Holding sets are each fund's favourites, so missing positions are not missing at random. A fit that ignores them
   leans towards the favourites, and the masked-holding guess is easier than in data.
5. The valuations and returns of the benchmarks are drawn apart from the equilibrium prices and load only on x_a.
   So characteristics carry nothing the embeddings lack.
6. Without valuation noise, the true embeddings reach a valuation R² of 0.974, not 1. Eq. (10) estimates the slope
   on book equity in sample, so a little of b_a stays in p⊥_a.

**Recovery error.**
- Noise-free economy (seed 1, noise 0, every position held), after `alignEmbeddings`:
  - SVD: largest absolute error 3.8e-15 and RMSE 7.8e-16.
  - Alternating fit with zero penalties: largest error 7.8e-16, after 2 sweeps.
- With noise and every position held: the alternating fit differs from the SVD by at most 6.4e-15, after 8 sweeps.
- The chapter's default economy (seed 1, noise 0.5, 42% of positions missing, η_λ = η_x = 1): converged after 32
  sweeps; RMSE 0.105 and largest error 0.277 against the planted embeddings.

**Numbers the chapter can use** (seed 1, every default; pinned in the test):
- Variance of log holdings explained: the first dimension 23.39%, the second 16.88%, the fixed effects 54.55%.
- Nearest neighbours by cosine similarity:
  - Tech 1: Tech 5 (0.9978), Tech 2 (0.9976), Tech 6 (0.9971).
  - Banks 1: Banks 8 (0.9997), Banks 4 (0.9980), Banks 6 (0.9944).
  - Energy 1: Energy 3 (0.9982), Energy 4 (0.9892), Energy 7 (0.9790).
- 39 of 40 nearest neighbours fall in the planted cluster, and 117 of 120 of the three nearest.

**Benchmarks beside the paper.** Out-of-sample R² on seed 1. Each period draws its own random 80/20 split of
assets, the same for every model. One ridge penalty per model comes from ten-fold cross-validation inside the
training assets. Valuation uses 20 quarters, comovement 36 months. "Embeddings" are the x̂ fitted from the
holdings; "true" are the planted x_a. The paper's side is the direction its text gives for its figures; no number
is read off a figure.

| Benchmark | True | Embeddings | Characteristics | Both | Placebo | Gabaix et al. (direction) |
|---|---|---|---|---|---|---|
| Relative valuation, eq. (12) | 0.770 | 0.738 | 0.433 | 0.711 | 0.007 | Embeddings of four dimensions beat the four characteristics, ten dimensions do better still, and the placebo explains nothing (Figure 4, pdf p. 27). Adding the characteristics to the embeddings gains little (Figure 5, pdf p. 28) |
| Return comovement, eq. (14) | 0.295 | 0.279 | 0.130 | 0.212 | −0.008 | Characteristics are hard to beat: ten-dimensional embeddings fall short of the six characteristics (Figure 8, pdf p. 31). Embeddings plus characteristics beat characteristics alone (Figure 9, pdf p. 32). Embeddings of many more dimensions overtake the characteristics (Figure 10, pdf p. 33; text pdf p. 32) |

| Masked holding | Top 1 | Top 10 | Gabaix et al. (direction) |
|---|---|---|---|
| Embeddings (cosine to the average held x̂) | 9/12 = 0.750 | 10/12 = 0.833 | The transformer model trained on masked positions (PS-BERT) wins at every dimension; Word2Vec beats the characteristics and the recommender systems (Figures 11–12, pdf pp. 33–34; text pdf pp. 32 and 34) |
| Placebo | 0 | 4/12 = 0.333 | The paper's placebo is random standard normal embeddings (Table 1, pdf p. 25) |
| Random guess, 26 candidates | 1/26 = 0.038 | 10/26 = 0.385 | The paper's measure, eq. (16), is relative to a random guess |

Where the seeded economy agrees with the paper and where it does not:
1. Valuation agrees on the order: embeddings beat characteristics, and the placebo is near zero. Adding the
   characteristics costs a little here (0.711 against 0.738), while the paper finds a small gain. Here the
   characteristics hold nothing beyond x_a, so extra regressors only add estimation noise.
2. Comovement differs: the embeddings beat the characteristics. The returns here load only on x_a. In data, the
   characteristics come from decades of selection for comovement (pdf pp. 20 and 31). The combined model beating the
   characteristics alone agrees with the paper.
3. Masked holding: the library tests only recommender-system embeddings against a placebo and a random guess.
   Word2Vec and the transformers are out of scope, so it cannot show the paper's main result there. It shows that
   embeddings carry the information the benchmark looks for.

**Notation.** Rows added to the Part XVII table, each with the clash it avoids:
1. $i$, $a$; $I$, $A$: investor and asset indices. In Chapter 64, $i$ is an investor, not §3's asset $i$. $a$ is
   only a subscript, so it is not §3's intercept $a$, the first-pass $a_i$ or Chapter 60's fixed effect $a_i$. $I$
   is never an identity matrix there.
2. $H_{ia}$; $h_{ia}$: dollar and log holdings. Two indices, so not the rotation $H$ of Chapters 31 and 34,
   Chapter 58's $H_t$ or Chapter 61's calligraphic $\mathcal{H}$.
3. $x_a$: asset embedding. An asset index and no date, so not §3's predictor $x_t$, Part XII's state $x_t$ or
   Chapter 38's $x_t$. Chapter 61 writes Koijen & Yogo's characteristics as $z(n)$.
4. $\lambda_i$: investor embedding. Always with an investor index; §3's premia $\lambda$, $\lambda_k$ do not appear
   in Chapter 64.
5. $\Lambda_i$; $\Lambda_S$: demand loadings, eq. (2). Not Chapter 37's $\Lambda(s_t)$, Chapter 58's or Chapter 59's
   $\Lambda_t$, or Part XII's $\Lambda_0$, $\Lambda_1$.
6. $\zeta_i$; $\zeta_S$: price elasticity, eq. (1). Not §3's Shanken $\zeta$ or Chapter 53's $\zeta_{j,t}$.
7. $\nu_{ia}$: demand shifter. Two indices, so not Chapter 30's $\nu_2$, $\nu_1$, Part XIV's $\nu_0$, $\nu_T$ or
   Chapter 62's memory $\nu$.
8. $\xi_{ia}$; $\xi_{Sa}$: idiosyncratic demand. Not Chapter 46's $\xi$, Chapter 33's $\hat\xi_{t+1}$ or Chapter 53's
   penalty $\xi$.
9. $\kappa_i$: demand constant, eq. (1). Not the Campbell–Shiller $\kappa$, Chapter 59's decay rate $\kappa$ or
   Chapter 47's cumulants $\kappa_j(m_{t+1})$.
10. $V_i$, $S_i$, and the subscript $S$ for a wealth-weighted mean. Not the matrix $V$ of $UV'$, the GMM matrix $S$,
    Chapter 60's spot rate $S_t$, or Chapter 55's skill $S_i$ and value added $V_{i,t}$.
11. $\delta_i$, $\delta_a$: fixed effects of eq. (3). Always indexed, so not §3's discount factor $\delta$ or
    $\delta_{\text{HJ}}$. The row also says that the paper's $\epsilon_{ia}$ is written with §3's $\varepsilon$.
12. $\eta_\lambda$, $\eta_x$: the penalties of eq. (4). Always subscripted, so not Chapter 22's $\eta_t$, Chapter
    38's $\eta_{t+1}$ or Part XVI's $\eta_t$. Chapter 30's ridge penalty letter $\nu$ is taken by the demand shifter.
13. $U$, $V$; $UV'$: the curriculum's $H \approx UV'$. $U$'s rows are $\lambda_i'$ and $V$'s rows are $x_a'$. The
    matrix approximated is $h_{ia} - \delta_i - \delta_a$, so the chapter writes $[h_{ia} - \delta_i - \delta_a]
    \approx UV'$, never a bare $H$ (Chapter 31's rotation). Upper-case and undated, so not the shocks $u_t$, $v_t$.
14. $b_a$; $p^{\perp}_a$; $\beta$, $f_m$: the benchmarks' log book equity, valuation, slopes of eq. (11) and the
    monthly factor realisations of eq. (13), which the paper writes $\beta_m$. Written $f$, as §3's factors, because
    they are realisations. $b_a$ is indexed, so it is not an SDF loading or a predictive slope $b$.

**Deviations from the paper, all named in code comments.**
1. The masked benchmark holds out 20% of the investors, drawn from those who hold part of the universe. The paper
   holds out 10% (pdf p. 21), which here would leave six. A full holder leaves nothing to guess.
2. The masked asset is scored by cosine similarity to the average held embedding, as the spec asks (the Word2Vec
   rule, eq. 5, pdf p. 14). The paper scores recommender systems by the logit of eq. (15) (pdf p. 21). The result
   is top-1 and top-10 shares, not eq. (16).
3. One ridge penalty per model serves all periods. The paper picks one each quarter.

**Where jobs ran.** Everything ran on this MacBook: `npm ci`, `npm test` (about 3 minutes in all, this file about
1 second), `npm run build` and the exploration runs of the library on seeded data (seconds). Nothing reads CRSP,
option or tick data, and nothing went to the cluster or the CEMFI PC.

**Verified revision.** The Verify commands passed on 9e04c27, the merge of `origin/main` (330d461). Only this
outcome file changed after that.

**Proposed follow-ups.** TASK-222 (Chapter 64) can draw `EmbeddingMap` from `simulateHoldings(1)` and
`fitEmbeddings(…, 2)` and quote the numbers above. Its widget may want K and the noise as sliders; one default fit
takes tens of milliseconds.
