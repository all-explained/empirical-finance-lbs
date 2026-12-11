---
id: TASK-193
title: 'Chapter 53: Learning in high dimensions'
milestone: M-16
state: approved
depends_on: [TASK-187]
delivery: pr
---

## Why


SC-7 and M-16. With many assets and many possible predictors, rational investors must shrink what they learn, and returns then look predictable in sample even though nobody could have exploited it in real time. The chapter builds Martin & Nagel's economy, shows the in-sample and out-of-sample $R^2$ part as $J/N$ rises, ties the Bayesian posterior to ridge and to Chapter 30's shrinkage, and runs a small version of the test on portfolios. This chapter follows the pattern of the Part I to Part XIII chapters.

## Scope


Write chapter 53 of `docs/CURRICULUM.md`, "Learning in high dimensions", as `src/content/chapters/53-learning-in-high-dimensions.mdx`, with its widget. Read first: the chapter's entry in `docs/CURRICULUM.md`, all of `docs/STYLE_GUIDE.md` (with the Part XIV table of §3), `docs/DATA.md`, the finished chapters `src/content/chapters/13-out-of-sample-predictability.mdx`, `src/content/chapters/29-multiple-testing.mdx`, `src/content/chapters/30-shrinking-the-cross-section.mdx` (`ShrinkagePath`), chapter 50 if it is merged, and the code named below: `src/lib/finance/bigDataLearning.ts` (from the library task), `src/components/plots/shrinkageSample.ts` and `src/components/plots/seriesSample.ts`. Check each file name with `ls src/content/chapters/` before you link it.

Readings. Open `/Users/jesusvillotamiranda/GitHub/empirical-finance-lbs/source/papers/MartinNagel2021.pdf` (the published 2022 *Journal of Financial Economics* article; name journal pages), and name the page for any number or fact you take from it; the library's doc comments list the pages. Cite readings in the short form (the outline and `docs/CURRICULUM.md` write 2021; `docs/READINGS.md` records the 2022 issue: follow `docs/READINGS.md`). Explain ideas in your own words; never copy text, figures or tables, and never copy from the LBS outline. State no fact or number as taken from a reading you have not opened. A number in the prose that comes from our data or simulations is read from library output, never from a paper; the paper's CRSP results are theirs and are marked so.

Data. Seeded simulations from `bigDataLearning.ts`, and `ff25-size-bm-monthly` through an existing hook that loads it (`shrinkageSample.ts` or another), or one small new hook built on `useSeriesData`; write no other loading code.

Chapter:
- Frontmatter: `part: 14`, `chapter: 53`, `difficulty: 3`, `prerequisites: [30, 50]`, a one-sentence `summary`. Link chapters 13, 29 and 30, and chapter 50 if it is merged when you finish; otherwise name it by title and say so in the outcome. Every sentence about another chapter must be true of the merged site.
- The six sections in the template order with `section-tag` headings, 1,500–3,000 words of prose, 2–3 `Quiz` questions, with every symbol in quiz strings written as KaTeX math, never as Unicode letters.
- Cover the Goals and the Key math of the chapter's curriculum entry, with no step skipped: the cash-flow model with $N$ assets and $J$ characteristics and a prior that limits how much is predictable; the posterior mean as a ridge estimator, $\hat g = (X'X + \tfrac{\sigma^2}{\tau^2} I)^{-1}X'r$ in the curriculum's form, written in §3's symbols; realised returns as under-reaction plus noise plus news, and why they are unpredictable to the investor; why an econometrician who regresses ex post finds in-sample predictability that grows with $J/N$, and why out-of-sample tests keep their meaning; risk premia from out-of-sample moments, the "Bayesian posterior for factor risk premia" of the curriculum's Key math, and the link to cross-validated ridge and Chapter 30; and the portfolio test on our data, with its limits ($N = 25$). Write the curriculum's symbols in those of §3 and report each replacement. Never send the reader to "the curriculum" or "the style guide".
- Every number in the prose is read from library output on the committed data or a named seed, never typed from memory. Add `tests/chapter53-numbers.test.ts` that recomputes each one, and list each number with its test in the outcome.

Widget (in `src/components/plots/`), computing only through `bigDataLearning.ts`:
- `BigDataLearner`: in-sample and out-of-sample $R^2$ against the number of predictors $J$ (simulated, with a `Segmented` for the portfolio data of `ff25-size-bm-monthly`), with a `Slider` for prior tightness, a `Slider` for $N$ in the simulated view, and a `Button` for a new seed. The readout names $J$ under the pointer, $J/N$, both $R^2$ values and the gap, one quantity per row. Distinguish in-sample and out-of-sample by more than colour.
It follows style guide §5: shared frames and controls, `client:visible`, colour by CSS variable, `aria-label`, keyboard use, 360px layout (break wide display math so it fits a 375px phone, and keep each readout line short enough not to wrap at 360px), `prefers-reduced-motion`. In `options={[...]}` strings, double every backslash. Use plain `<details>`, not `<Details>` (issue #83). If you animate with `useTweened`, guard against issue #120 as the power-utility view of `HJBound` does, until that issue is fixed. Readout rows name what they count.

Out of scope: other chapters (link back, do not edit them), edits to `docs/CURRICULUM.md` (report mismatches in the outcome), changes to shared code other than one new hook if needed. A symbol the chapter needs that §3 lacks goes into the Part XIV table of `docs/STYLE_GUIDE.md` §3 in this PR, with the clash it avoids (rebase first and keep every row); where the curriculum's Key math and §3 disagree, follow §3 and report the mismatch. If a library defect blocks you, report it in the outcome and stop with `Goal-Blocked` rather than patch the library. Use the colour tokens in `src/styles/theme.css` and the macros in `src/lib/katexMacros.ts`.

Where jobs run: build, tests, screenshots and click-through run on the MacBook on seeded simulations and committed files; nothing reads CRSP, option or tick data.

## Acceptance


- `npm test` and `npm run build` pass; `astro check` reports 0 errors, 0 warnings.
- `npm run screenshots -- 53-learning-in-high-dimensions` passes in both themes at desktop and phone size, and you inspected the images.
- `npm run clickthrough -- 53-learning-in-high-dimensions` passes and reports every widget of the chapter.
- The six `section-tag` headings are in template order.
- No hex colour in the chapter or its widget.
- `BigDataLearner` and the prose numbers use seeded simulations from `src/lib/math/rng.ts` and the committed `ff25-size-bm-monthly` through one hook.
- The outcome holds a voice review (one line of the chapter for each rule of `docs/STYLE_GUIDE.md` §1) and a table of every number in the prose with its test.
- The prose is 1,500–3,000 words (give the command).
- `git ls-files | grep -ciE '\.pdf$|^source/'` prints 0 (exit 1 is accepted under DEC-002).

## Verify


npm ci
npm test
npm run build
npm run screenshots -- 53-learning-in-high-dimensions
npm run clickthrough -- 53-learning-in-high-dimensions
grep -n 'section-tag' src/content/chapters/53-learning-in-high-dimensions.mdx
git diff --name-only origin/main -- 'src/components/plots/*.tsx' src/content/chapters/53-learning-in-high-dimensions.mdx | xargs grep -nE '#[0-9a-fA-F]{3,8}\b' || echo "no hex colours"
git ls-files | grep -ciE '\.pdf$|^source/'

The last command prints 0 and exits 1; that is accepted under DEC-002 when the printed count is exactly 0.
