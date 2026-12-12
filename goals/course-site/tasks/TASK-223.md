---
id: TASK-223
title: 'Chapter 65: Does peer review help predict returns?'
milestone: M-19
state: approved
depends_on: [TASK-217]
delivery: pr
---

## Why


SC-7 and M-19. The chapter compares predictors from published papers with predictors found by data mining and measures how much of each survives after the sample that found it. Both keep about half, which says that in-sample means are inflated and that the review process adds little to the forecast. This chapter follows the pattern of the Part I to Part XVI chapters.

## Scope


Write chapter 65 of `docs/CURRICULUM.md`, "Does peer review help predict returns?", as `src/content/chapters/65-does-peer-review-help-predict-returns.mdx`, with an optional preset of the existing `MultipleTesting` widget. Read first: the chapter's entry in `docs/CURRICULUM.md`, all of `docs/STYLE_GUIDE.md` (with the Part XVII table of §3), `docs/DATA.md` (the OSAP rows), the finished chapters `src/content/chapters/21-anomalies-and-the-factor-zoo.mdx`, `src/content/chapters/29-multiple-testing.mdx`, `src/content/chapters/30-shrinking-the-cross-section.mdx` and `src/content/chapters/50-bayes-updating-and-priors.mdx`, and the code named below: `src/lib/finance/peerReview.ts` (from the library task), `src/lib/finance/zoo.ts`, `src/lib/stats/multipleTesting.ts` and `src/components/plots/MultipleTesting.tsx`. Check each file name with `ls src/content/chapters/` before you link it.

Reading. Open `/Users/jesusvillotamiranda/GitHub/empirical-finance-lbs/source/papers/ChenLopezLiraZimmermann2024.pdf` (arXiv working paper; cite it as Chen, Lopez-Lira & Zimmermann (2024)) and name the pdf page for any fact you take from it; the library's doc comments list the pages. McLean & Pontiff (2016) is not in `source/papers/`: state no fact from it beyond what this paper says. Cite readings in the short form. Explain ideas in your own words; never copy text, figures or tables, and never copy from the LBS outline. State no fact or number as taken from a reading you have not opened. A number in the prose that comes from our data or simulations is read from library output, never from a paper; the paper's estimates are named as theirs.

Data. `osap-ls-monthly`, `osap-signals`, `ff3-monthly` and `mom-monthly`, loaded through the existing series hook (`useSeriesData`) and `loadOsapSignals`; write no new loading code. Say once in the prose that the published predictors are Chen & Zimmermann's Open Source Asset Pricing data, and that the data-mined signals are seeded from the paper's model because the 29,000 mined strategies are not in the repo.

Chapter:
- Frontmatter: `part: 17`, `chapter: 65`, `difficulty: 3`, `prerequisites: [21, 29]`, a one-sentence `summary`. Link chapters 21, 29, 30 and 50, and chapter 64 if it is merged (otherwise name it by title). Every sentence about another chapter must be true of the merged site. Name later Part XVII chapters only in "Recap & next up", by title.
- The six sections in the template order with `section-tag` headings, 1,500–3,000 words of prose, 2–3 `Quiz` questions, with every symbol in quiz strings written as KaTeX math, never as Unicode letters.
- Cover the Goals and the Key math of the chapter's curriculum entry, with no step skipped: the question as a conditional expectation of post-sample performance given $t > 2$ and the predictor's origin (eq. (1)); how data mining works and why it finds the same themes; the post-sample retention of published predictors on our OSAP data (raw and factor-adjusted) beside the paper's "about 50%" and 60% against 52% (named as theirs), and the event-time path; the model of in-sample and post-sample means (Appendix A) and its two reasons for decay, noise selected by the $t$-filter and a mean that changes; shrinkage of the in-sample mean (chapter 50's normal–normal update) and the decay it alone implies; what the paper finds by theory category, named as theirs. Write the curriculum's symbols in those of §3 and report each replacement (the curriculum's $\hat\mu^{\text{IS}}$, $\mu^{\text{OOS}}$, $\sigma_e$, $\sigma_\mu$ against the Part XVII table). Never send the reader to "the curriculum" or "the style guide"; say in the prose what the reader needs.
- Every number in the prose is read from library output on a named seed or sample, never typed from memory. Add `tests/chapter65-numbers.test.ts` that recomputes each one, as `tests/chapter59-numbers.test.ts` does, and list each number with its test in the outcome.

Widget, computing only through `peerReview.ts`:
- `MultipleTesting` preset: add an optional prop (for example a published-against-mined mode) that plots each signal's in-sample mean against its post-sample mean on the 100-bps scale, published predictors from OSAP and seeded data-mined signals told apart by shape as well as colour, with the 45-degree line, the fitted line of each group and the shrinkage line. Controls in the preset: a slider for the noise of the seeded signals, a slider for the change in means after the sample, a `Segmented` for raw or factor-adjusted returns, and a `Button` for a new seed. The readout names the retention of each group, the shrinkage-implied retention and the number of signals in each group, one quantity per row. Its default must leave chapter 29 exactly as it is; run its screenshots and click-through too.
It follows style guide §5: shared frames and controls, `client:visible`, colour by CSS variable (do not let colour be the only cue between published and mined signals), `aria-label`, keyboard use, 360px layout (break wide display math so it fits a 375px phone, and keep each readout line short enough not to wrap at 360px), `prefers-reduced-motion`. In `options={[...]}` strings, double every backslash. Use plain `<details>`, not `<Details>` (issue #83). If you animate with `useTweened`, guard against issue #120 as chapter 50's `BayesUpdater` does. Readout rows name what they count. The click-through script drives controls in order and clicks disabled buttons (issue #166): keep every control mounted and enabled in every view, and order them so it reaches all of them, as chapter 50's outcome describes.

Out of scope: other chapters (link back, do not edit them), edits to `docs/CURRICULUM.md` (report mismatches in the outcome), changes to shared code other than the `MultipleTesting` preset. A symbol the chapter needs that §3 lacks goes into the Part XVII table of `docs/STYLE_GUIDE.md` §3 in this PR, with the clash it avoids (rebase first and keep every row); where the curriculum's Key math and §3 disagree, follow §3 and report the mismatch. If a library defect blocks you, report it in the outcome and stop with `Goal-Blocked` rather than patch the library. Use the colour tokens in `src/styles/theme.css` and the macros in `src/lib/katexMacros.ts`.

Where jobs run: build, tests, screenshots and click-through run on the MacBook on committed aggregate series and seeded simulations; nothing reads CRSP, option or tick data.

## Acceptance


- `npm test` and `npm run build` pass; `astro check` reports 0 errors, 0 warnings.
- `npm run screenshots -- 65-does-peer-review-help-predict-returns` passes in both themes at desktop and phone size, and you inspected the images; the same for `29-multiple-testing`, which shows `MultipleTesting` unchanged.
- `npm run clickthrough -- 65-does-peer-review-help-predict-returns` passes and reports every widget of the chapter; the click-through of chapter 29 still passes.
- The six `section-tag` headings are in template order.
- No hex colour in the chapter or its widget.
- The `MultipleTesting` preset and the prose numbers compute through `peerReview.ts`, and every simulation is seeded through `src/lib/math/rng.ts`.
- The outcome holds a voice review (one line of the chapter for each rule of `docs/STYLE_GUIDE.md` §1) and a table of every number in the prose with its test.
- The prose is 1,500–3,000 words (give the command).
- `git ls-files | grep -ciE '\.pdf$|^source/'` prints 0 (exit 1 is accepted under DEC-002).

## Verify


npm ci
npm test
npm run build
npm run screenshots -- 65-does-peer-review-help-predict-returns
npm run screenshots -- 29-multiple-testing
npm run clickthrough -- 65-does-peer-review-help-predict-returns
npm run clickthrough -- 29-multiple-testing
grep -n 'section-tag' src/content/chapters/65-does-peer-review-help-predict-returns.mdx
git diff --name-only origin/main -- 'src/components/plots/*.tsx' src/content/chapters/65-does-peer-review-help-predict-returns.mdx | xargs grep -nE '#[0-9a-fA-F]{3,8}\b' || echo "no hex colours"
git ls-files | grep -ciE '\.pdf$|^source/'

The last command prints 0 and exits 1; that is accepted under DEC-002 when the printed count is exactly 0.
