---
id: TASK-201
title: 'Chapter 57: Agency, benchmarking and indexing'
milestone: M-17
state: approved
depends_on: [TASK-198]
delivery: pr
---

## Why


SC-7 and M-17. The chapter shows how paying managers against a benchmark changes what they hold and pushes up the prices of benchmark stocks, and measures the price effect of index inclusion with a regression discontinuity at the Russell 1000/2000 cut-off. It closes Part XV and leads to Part XVI. This chapter follows the pattern of the Part I to Part XIV chapters.

## Scope


Write chapter 57 of `docs/CURRICULUM.md`, "Agency, benchmarking and indexing", as `src/content/chapters/57-agency-benchmarking-and-indexing.mdx`, with its widgets. Read first: the chapter's entry and the Part XVI entry of chapter 58 in `docs/CURRICULUM.md`, all of `docs/STYLE_GUIDE.md` (with the Part XV table of §3), `docs/DATA.md`, the finished chapters `src/content/chapters/03-regression-and-standard-errors.mdx`, `src/content/chapters/07-mean-variance-and-the-capm.mdx` and, if merged, `src/content/chapters/55-mutual-funds-in-equilibrium.mdx`, and the code named below: `src/lib/finance/benchmarking.ts` and `src/lib/stats/rd.ts` (from the library task) and `src/lib/finance/portfolio.ts`. Check each file name with `ls src/content/chapters/` before you link it.

Reading. Open `/Users/jesusvillotamiranda/GitHub/empirical-finance-lbs/source/papers/ChangHongLiskovich2015.pdf` (working paper; cite the 2015 *Review of Financial Studies* article and name working-paper pdf pages) and name the page for any fact you take from it; the library's doc comments list the pages. The benchmarked-demand models (Brennan 1993; Basak & Pavlova 2013) and Lee & Lemieux (2010) are not in `source/papers/`: derive the demand yourself, as the library does, and state no fact from those papers. Cite readings in the short form. Explain ideas in your own words; never copy text, figures or tables, and never copy from the LBS outline. State no fact or number as taken from a reading you have not opened. A number in the prose that comes from our simulations is read from library output, never from a paper; Chang, Hong & Liskovich's estimates are named as theirs.

Data. Seeded simulations from `benchmarking.ts` and `rd.ts` only. Russell membership data is licensed and not supplied; say so once in the prose. Write no loading code.

Chapter:
- Frontmatter: `part: 15`, `chapter: 57`, `difficulty: 2`, `prerequisites: [7, 55]`, a one-sentence `summary`. Link chapters 3 and 7, and chapter 55 if it is merged (otherwise name it by title). Every sentence about another chapter must be true of the merged site. Name chapter 56 by title unless it is merged.
- The six sections in the template order with `section-tag` headings, 1,500–3,000 words of prose, 2–3 `Quiz` questions, with every symbol in quiz strings written as KaTeX math, never as Unicode letters.
- Cover the Goals and the Key math of the chapter's curriculum entry, with no step skipped: the agency problem of delegated management and why pay is tied to a benchmark; the benchmarked manager's demand, derived from the stated objective, and its two parts; market clearing with a share of benchmarked money, and why benchmark stocks get higher prices and lower expected returns; why index inclusion is hard to measure (S&P 500 additions carry news) and why the Russell reconstitution gives a cut-off where membership changes but firms barely differ; the jump in index weights at rank 1000 and the back-of-the-envelope price effect (pdf pp. 11–15); the RD effect as the gap between the two limits at the cut-off, sharp and fuzzy, with the first stage; bandwidth as a trade-off of bias against noise; the May placebo. Set the seeded estimates beside Chang, Hong & Liskovich's (about 5% for additions and deletions; the first stage of 0.785), as theirs. Write the curriculum's symbols in those of §3 and report each replacement. Never send the reader to "the curriculum" or "the style guide"; say in the prose what the reader needs.
- "Recap & next up" ends Part XV: a short bridge that recaps what chapters 55–57 showed (each sentence true of the merged site) and one sentence that leads to Part XVI, naming chapter 58, "Intermediary asset pricing", by title only.
- Every number in the prose is read from library output on a named seed, never typed from memory. Add `tests/chapter57-numbers.test.ts` that recomputes each one, as `tests/chapter50-numbers.test.ts` does, and list each number with its test in the outcome.

Widgets (in `src/components/plots/`), computing only through `benchmarking.ts` and `rd.ts`:
- `BenchmarkDemand`: an asset's price and expected return as the share of benchmarked money grows from 0 to 1, with sliders for that share, the tilt $c$ and the asset's benchmark weight, and a `Segmented` for "in the benchmark" or "out of it"; the readout names the share, the price, the expected return and how much of the asset the benchmarked managers hold, one quantity per row.
- `RDPlot`: seeded stocks around a size cut-off as binned means of their June return against rank, with the two local fits and the jump marked; a bandwidth slider (50 to 300 ranks), a `Segmented` for the order (linear, quadratic), a `Segmented` for the month (June, May placebo), a `Segmented` for sharp or fuzzy, and a `Button` for a new seed; the readout names the bandwidth, the number of stocks inside it, the estimate with its standard error, and the first stage when fuzzy.
Both follow style guide §5: shared frames and controls, `client:visible`, colour by CSS variable (do not let colour be the only cue between the two sides of the cut-off), `aria-label`, keyboard use, 360px layout (break wide display math so it fits a 375px phone, and keep each readout line short enough not to wrap at 360px), `prefers-reduced-motion`. In `options={[...]}` strings, double every backslash. Use plain `<details>`, not `<Details>` (issue #83). If you animate with `useTweened`, guard against issue #120 as chapter 50's `BayesUpdater` does. Readout rows name what they count. The click-through script drives controls in order and clicks disabled buttons (issue #166): keep every control mounted and enabled in every view, and order them so it reaches all of them.

Out of scope: other chapters (link back, do not edit them), edits to `docs/CURRICULUM.md` (report mismatches in the outcome), changes to shared code. A symbol the chapter needs that §3 lacks goes into the Part XV table of `docs/STYLE_GUIDE.md` §3 in this PR, with the clash it avoids (rebase first and keep every row); where the curriculum's Key math and §3 disagree, follow §3 and report the mismatch. If a library defect blocks you, report it in the outcome and stop with `Goal-Blocked` rather than patch the library. Use the colour tokens in `src/styles/theme.css` and the macros in `src/lib/katexMacros.ts`.

Where jobs run: build, tests, screenshots and click-through run on the MacBook on seeded simulations; nothing reads CRSP, option or tick data.

## Acceptance


- `npm test` and `npm run build` pass; `astro check` reports 0 errors, 0 warnings.
- `npm run screenshots -- 57-agency-benchmarking-and-indexing` passes in both themes at desktop and phone size, and you inspected the images.
- `npm run clickthrough -- 57-agency-benchmarking-and-indexing` passes and reports every widget of the chapter.
- The six `section-tag` headings are in template order.
- No hex colour in the chapter or its widgets.
- `BenchmarkDemand`, `RDPlot` and the prose numbers use seeded simulations from `src/lib/math/rng.ts` through `benchmarking.ts` and `rd.ts`.
- The outcome holds a voice review (one line of the chapter for each rule of `docs/STYLE_GUIDE.md` §1) and a table of every number in the prose with its test.
- The prose is 1,500–3,000 words (give the command).
- `git ls-files | grep -ciE '\.pdf$|^source/'` prints 0 (exit 1 is accepted under DEC-002).

## Verify


npm ci
npm test
npm run build
npm run screenshots -- 57-agency-benchmarking-and-indexing
npm run clickthrough -- 57-agency-benchmarking-and-indexing
grep -n 'section-tag' src/content/chapters/57-agency-benchmarking-and-indexing.mdx
git diff --name-only origin/main -- 'src/components/plots/*.tsx' src/content/chapters/57-agency-benchmarking-and-indexing.mdx | xargs grep -nE '#[0-9a-fA-F]{3,8}\b' || echo "no hex colours"
git ls-files | grep -ciE '\.pdf$|^source/'

The last command prints 0 and exits 1; that is accepted under DEC-002 when the printed count is exactly 0.
