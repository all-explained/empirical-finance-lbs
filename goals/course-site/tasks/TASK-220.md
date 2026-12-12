---
id: TASK-220
title: 'Chapter 62: Subjective risk premia'
milestone: M-19
state: approved
depends_on: [TASK-214]
delivery: pr
---

## Why


SC-7 and M-19. The chapter reads survey expectations of stock returns, models beliefs that weigh recent data more (fading memory), and shows that the premium investors report barely moves while the premium that predictive regressions find swings with valuations and the cycle. This chapter follows the pattern of the Part I to Part XVI chapters.

## Scope


Write chapter 62 of `docs/CURRICULUM.md`, "Subjective risk premia", as `src/content/chapters/62-subjective-risk-premia.mdx`, with its widget. Read first: the chapter's entry in `docs/CURRICULUM.md`, all of `docs/STYLE_GUIDE.md` (with the Part XVII table of §3), `docs/DATA.md` (the `livingston-sp500-semiannual` row and note), the finished chapters `src/content/chapters/09-time-varying-expected-returns.mdx`, `src/content/chapters/10-campbell-shiller-decomposition.mdx`, `src/content/chapters/13-out-of-sample-predictability.mdx` and `src/content/chapters/54-experience-expectations-and-overreaction.mdx`, and the code named below: `src/lib/finance/subjectivePremia.ts` (from the library task), `src/lib/finance/expectations.ts`, `src/components/plots/seriesSample.ts` (`useSeriesData`) and chapter 54's `src/components/plots/ExperienceWeights.tsx`. Check each file name with `ls src/content/chapters/` before you link it.

Reading. Open `/Users/jesusvillotamiranda/GitHub/empirical-finance-lbs/source/papers/NagelXu2023.pdf` (working paper; cite the 2023 *Journal of Financial Economics* article) and name the pdf page for any fact you take from it; the library's doc comments list the pages. Nagel & Xu's 2022 "Asset Pricing with Fading Memory" is not in `source/papers/`: state no fact from it except what the 2023 paper says about it, and list it under further reading only if you name it. Cite readings in the short form. Explain ideas in your own words; never copy text, figures or tables, and never copy from the LBS outline. State no fact or number as taken from a reading you have not opened. A number in the prose that comes from our data or simulations is read from library output, never from a paper; the paper's estimates are named as theirs.

Data. `livingston-sp500-semiannual`, `shiller-monthly`, `goyal-welch-monthly`, `fred-treasury-monthly`, `fred-macro-monthly` and `fred-cay-quarterly`, loaded through the existing series hook (`useSeriesData`); write no new loading code. Say once in the prose that the survey is the Philadelphia Fed's Livingston Survey of professional forecasters, and that the paper's individual-investor and CFO series are not used here.

Chapter:
- Frontmatter: `part: 17`, `chapter: 62`, `difficulty: 3`, `prerequisites: [10, 54]`, a one-sentence `summary`. Link chapters 9, 10, 13 and 54, and chapter 61 if it is merged (otherwise name it by title). Every sentence about another chapter must be true of the merged site. Name later Part XVII chapters only in "Recap & next up", by title.
- The six sections in the template order with `section-tag` headings, 1,500–3,000 words of prose, 2–3 `Quiz` questions, with every symbol in quiz strings written as KaTeX math, never as Unicode letters.
- Cover the Goals and the Key math of the chapter's curriculum entry, with no step skipped: what a survey of expected returns measures and how the Livingston forecasts become an expected return (price growth plus the dividend yield times expected dividend growth) and a premium over the one-year yield; the objective premium as the fitted value of a predictive regression (chapter 9) and its standardised slopes; the gap between the two, with our slopes beside the paper's Tables 3 and 4 (each named as theirs); fading memory as an exponentially weighted mean of past dividend growth, its memory $1/(1 - \nu)$ and half-life, and the EXPD predictor built from it; why forecasts made in real time, with fading memory, are far less cyclical than in-sample fitted values, through the ratio of slopes (the paper's 0.16, 0.46 and about 0.25 named as theirs, ours from the library). Write the curriculum's symbols in those of §3 and report each replacement. Never send the reader to "the curriculum" or "the style guide"; say in the prose what the reader needs.
- Every number in the prose is read from library output on a named sample, never typed from memory. Add `tests/chapter62-numbers.test.ts` that recomputes each one, as `tests/chapter59-numbers.test.ts` does, and list each number with its test in the outcome.

Widget (in `src/components/plots/`), computing only through `subjectivePremia.ts`:
- `FadingMemory`: belief paths on Shiller's real dividend growth. Views by `Segmented`: "Beliefs" (realised growth and the fading-memory belief for the chosen $\nu$, with the weights on past years drawn as bars) and "Premia" (the Livingston subjective premium against the objective premium fitted from D/P, in sample and in real time with the chosen memory). Controls: a slider for $\nu$ (with the paper's 0.982 a quarter marked), a `Select` for the predictor of the objective premium, and a `Button` to reset. The readout names the date under the cursor or at the end, the belief, the half-life in years, the subjective and objective premia and the ratio of their slopes, one quantity per row.
It follows style guide §5: shared frames and controls, `client:visible`, colour by CSS variable (do not let colour be the only cue between the subjective and objective premia), `aria-label`, keyboard use, 360px layout (break wide display math so it fits a 375px phone, and keep each readout line short enough not to wrap at 360px), `prefers-reduced-motion`. In `options={[...]}` strings, double every backslash. Use plain `<details>`, not `<Details>` (issue #83). If you animate with `useTweened`, guard against issue #120 as chapter 50's `BayesUpdater` does. Readout rows name what they count. The click-through script drives controls in order and clicks disabled buttons (issue #166): keep every control mounted and enabled in every view, and order them so it reaches all of them, as chapter 50's outcome describes.

Out of scope: other chapters (link back, do not edit them), edits to `docs/CURRICULUM.md` (report mismatches in the outcome), changes to shared code. A symbol the chapter needs that §3 lacks goes into the Part XVII table of `docs/STYLE_GUIDE.md` §3 in this PR, with the clash it avoids (rebase first and keep every row); where the curriculum's Key math and §3 disagree, follow §3 and report the mismatch. If a library defect blocks you, report it in the outcome and stop with `Goal-Blocked` rather than patch the library. Use the colour tokens in `src/styles/theme.css` and the macros in `src/lib/katexMacros.ts`.

Where jobs run: build, tests, screenshots and click-through run on the MacBook on committed aggregate series; nothing reads CRSP, option or tick data.

## Acceptance


- `npm test` and `npm run build` pass; `astro check` reports 0 errors, 0 warnings.
- `npm run screenshots -- 62-subjective-risk-premia` passes in both themes at desktop and phone size, and you inspected the images.
- `npm run clickthrough -- 62-subjective-risk-premia` passes and reports every widget of the chapter.
- The six `section-tag` headings are in template order.
- No hex colour in the chapter or its widget.
- `FadingMemory` and the prose numbers compute through `subjectivePremia.ts`.
- The outcome holds a voice review (one line of the chapter for each rule of `docs/STYLE_GUIDE.md` §1) and a table of every number in the prose with its test.
- The prose is 1,500–3,000 words (give the command).
- `git ls-files | grep -ciE '\.pdf$|^source/'` prints 0 (exit 1 is accepted under DEC-002).

## Verify


npm ci
npm test
npm run build
npm run screenshots -- 62-subjective-risk-premia
npm run clickthrough -- 62-subjective-risk-premia
grep -n 'section-tag' src/content/chapters/62-subjective-risk-premia.mdx
git diff --name-only origin/main -- 'src/components/plots/*.tsx' src/content/chapters/62-subjective-risk-premia.mdx | xargs grep -nE '#[0-9a-fA-F]{3,8}\b' || echo "no hex colours"
git ls-files | grep -ciE '\.pdf$|^source/'

The last command prints 0 and exits 1; that is accepted under DEC-002 when the printed count is exactly 0.
