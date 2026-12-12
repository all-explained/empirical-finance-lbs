---
id: TASK-222
title: 'Chapter 64: Asset embeddings'
milestone: M-19
state: approved
depends_on: [TASK-216]
delivery: pr
---

## Why


SC-7 and M-19. The chapter represents assets as vectors learned from who holds them, the way language models learn words from the sentences they appear in, and tests the vectors on valuations, comovement and the prediction of a hidden holding. This chapter follows the pattern of the Part I to Part XVI chapters.

## Scope


Write chapter 64 of `docs/CURRICULUM.md`, "Asset embeddings", as `src/content/chapters/64-asset-embeddings.mdx`, with its widget. Read first: the chapter's entry in `docs/CURRICULUM.md`, all of `docs/STYLE_GUIDE.md` (with the Part XVII table of §3), the finished chapters `src/content/chapters/06-principal-components.mdx`, `src/content/chapters/30-shrinking-the-cross-section.mdx` and `src/content/chapters/31-latent-and-observable-factors.mdx`, and the code named below: `src/lib/finance/assetEmbeddings.ts` (from the library task) and `src/lib/stats/pca.ts`. If chapter 61, "Demand systems", is merged, read it: this chapter builds on its demand curves. Check each file name with `ls src/content/chapters/` before you link it.

Reading. Open `/Users/jesusvillotamiranda/GitHub/empirical-finance-lbs/source/papers/GabaixEtAl2024.pdf` (NBER working paper; cite it as Gabaix, Koijen, Richmond & Yogo (2024)) and name the pdf page for any fact you take from it; the library's doc comments list the pages. The paper reports its results in figures: describe their direction and read no number off a figure. Cite readings in the short form. Explain ideas in your own words; never copy text, figures or tables, and never copy from the LBS outline. State no fact or number as taken from a reading you have not opened. A number in the prose that comes from our simulations is read from library output, never from a paper.

Data. Simulated (seeded) only. Say once in the prose that the paper uses holdings of US funds and institutions, which are licensed, so the chapter's investors and assets are seeded.

Chapter:
- Frontmatter: `part: 17`, `chapter: 64`, `difficulty: 3`, `prerequisites: [6, 61]`, a one-sentence `summary`. Link chapters 6, 30 and 31, and chapter 61 if it is merged (otherwise name it by title). Every sentence about another chapter must be true of the merged site. Name later Part XVII chapters only in "Recap & next up", by title.
- The six sections in the template order with `section-tag` headings, 1,500–3,000 words of prose, 2–3 `Quiz` questions, with every symbol in quiz strings written as KaTeX math, never as Unicode letters.
- Cover the Goals and the Key math of the chapter's curriculum entry, with no step skipped: the analogy (words in documents, assets in portfolios); why, in a demand model where investors use everything they know, log holdings have a factor structure whose asset loadings are embeddings (eqs. (1)–(3)), and why investors who differ are what identifies them; the low-rank fit of the holdings matrix with fixed effects and penalties (eq. (4)) and its link to principal components (chapter 6); why embeddings are identified only up to a rotation; cosine similarity and nearest neighbours; embeddings as characteristics in a valuation and a comovement regression with an out-of-sample $R^2$, and the masked-holding test, each on the seeded economy, with the paper's findings described by direction only; Word2Vec and transformer models named in one paragraph as what the paper adds, without detail. Write the curriculum's symbols in those of §3 and report each replacement (the curriculum's $H \approx UV'$ against the paper's $\lambda_i$ and $x_a$). Never send the reader to "the curriculum" or "the style guide"; say in the prose what the reader needs.
- Every number in the prose is read from library output on a named seed, never typed from memory. Add `tests/chapter64-numbers.test.ts` that recomputes each one, as `tests/chapter59-numbers.test.ts` does, and list each number with its test in the outcome.

Widget (in `src/components/plots/`), computing only through `assetEmbeddings.ts`:
- `EmbeddingMap`: seeded investors and assets. Views by `Segmented`: "Map" (the learned two-dimensional embedding of the assets, with the chosen asset's nearest neighbours joined to it, and the planted clusters marked by shape as well as colour) and "Fit" (the share of holdings variance explained by each dimension, and the three benchmark scores of embeddings, characteristics and the placebo). Controls: a `Select` for the asset, a slider for the noise in holdings, a slider for how much investors differ, and a `Button` to draw a new seed. The readout names the asset, its three nearest neighbours with their cosine similarities, the variance explained by two dimensions and the masked-holding hit rate, one quantity per row.
It follows style guide §5: shared frames and controls, `client:visible`, colour by CSS variable (do not let colour be the only cue between clusters), `aria-label`, keyboard use, 360px layout (break wide display math so it fits a 375px phone, and keep each readout line short enough not to wrap at 360px), `prefers-reduced-motion`. In `options={[...]}` strings, double every backslash. Use plain `<details>`, not `<Details>` (issue #83). If you animate with `useTweened`, guard against issue #120 as chapter 50's `BayesUpdater` does. Readout rows name what they count. The click-through script drives controls in order and clicks disabled buttons (issue #166): keep every control mounted and enabled in every view, and order them so it reaches all of them, as chapter 50's outcome describes.

Out of scope: other chapters (link back, do not edit them), edits to `docs/CURRICULUM.md` (report mismatches in the outcome), changes to shared code. A symbol the chapter needs that §3 lacks goes into the Part XVII table of `docs/STYLE_GUIDE.md` §3 in this PR, with the clash it avoids (rebase first and keep every row); where the curriculum's Key math and §3 disagree, follow §3 and report the mismatch. If a library defect blocks you, report it in the outcome and stop with `Goal-Blocked` rather than patch the library. Use the colour tokens in `src/styles/theme.css` and the macros in `src/lib/katexMacros.ts`.

Where jobs run: build, tests, screenshots and click-through run on the MacBook on seeded simulations; nothing reads CRSP, option or tick data.

## Acceptance


- `npm test` and `npm run build` pass; `astro check` reports 0 errors, 0 warnings.
- `npm run screenshots -- 64-asset-embeddings` passes in both themes at desktop and phone size, and you inspected the images.
- `npm run clickthrough -- 64-asset-embeddings` passes and reports every widget of the chapter.
- The six `section-tag` headings are in template order.
- No hex colour in the chapter or its widget.
- `EmbeddingMap` and the prose numbers compute through `assetEmbeddings.ts`, and every simulation is seeded through `src/lib/math/rng.ts`.
- The outcome holds a voice review (one line of the chapter for each rule of `docs/STYLE_GUIDE.md` §1) and a table of every number in the prose with its test.
- The prose is 1,500–3,000 words (give the command).
- `git ls-files | grep -ciE '\.pdf$|^source/'` prints 0 (exit 1 is accepted under DEC-002).

## Verify


npm ci
npm test
npm run build
npm run screenshots -- 64-asset-embeddings
npm run clickthrough -- 64-asset-embeddings
grep -n 'section-tag' src/content/chapters/64-asset-embeddings.mdx
git diff --name-only origin/main -- 'src/components/plots/*.tsx' src/content/chapters/64-asset-embeddings.mdx | xargs grep -nE '#[0-9a-fA-F]{3,8}\b' || echo "no hex colours"
git ls-files | grep -ciE '\.pdf$|^source/'

The last command prints 0 and exits 1; that is accepted under DEC-002 when the printed count is exactly 0.
