---
id: TASK-224
title: 'Chapter 66: The zero-beta rate'
milestone: M-19
state: approved
depends_on: [TASK-218]
delivery: pr
---

## Why


SC-7 and M-19. The chapter closes the course. It estimates the return of a portfolio with zero beta to the SDF, shows that it sits far above the T-bill rate and moves more than one for one with the bill yield, and reads the gap as the convenience of safe assets. This chapter follows the pattern of the Part I to Part XVI chapters.

## Scope


Write chapter 66 of `docs/CURRICULUM.md`, "The zero-beta rate", as `src/content/chapters/66-the-zero-beta-rate.mdx`, with an optional preset of the existing `SMLPlot` widget. Read first: the chapter's entry in `docs/CURRICULUM.md`, all of `docs/STYLE_GUIDE.md` (with the Part XVII table of §3), `docs/DATA.md` (the rows the data task added), the finished chapters `src/content/chapters/07-mean-variance-and-the-capm.mdx`, `src/content/chapters/17-cross-sectional-regressions-and-fama-macbeth.mdx`, `src/content/chapters/26-gmm-for-asset-pricing-models.mdx`, `src/content/chapters/46-the-convenience-yield-of-treasuries.mdx` and `src/content/chapters/58-intermediary-asset-pricing.mdx` (whose `SMLPlot` preset must stay as it is), and the code named below: `src/lib/finance/zeroBeta.ts` (from the library task), `src/components/plots/SMLPlot.tsx` and `src/components/plots/capmSample.ts`. Check each file name with `ls src/content/chapters/` before you link it.

Reading. Open `/Users/jesusvillotamiranda/GitHub/empirical-finance-lbs/source/papers/DiTellaEtAl2024.pdf` (working paper; cite the 2026 *Journal of Political Economy* article as Di Tella et al. (2024), the key `docs/READINGS.md` keeps) and name the pdf page for any fact you take from it; the library's doc comments list the pages. Cite readings in the short form. Explain ideas in your own words; never copy text, figures or tables, and never copy from the LBS outline. State no fact or number as taken from a reading you have not opened. A number in the prose that comes from our data is read from library output, never from a paper; the paper's estimates are named as theirs.

Data. `ff25-size-beta-monthly`, `ff25-size-bm-monthly`, `ff30-industry-monthly`, `ff5-monthly`, `goyal-welch-monthly`, `fed-ebp-monthly`, `fred-unrate-monthly` and `fred-treasury-monthly`, loaded through the existing series hook (`useSeriesData`); write no new loading code. Say once in the prose that the paper's test assets are CRSP–Compustat sorts and that the chapter uses Ken French's public size and beta, size and value, and industry portfolios instead.

Chapter:
- Frontmatter: `part: 17`, `chapter: 66`, `difficulty: 3`, `prerequisites: [7, 17]`, a one-sentence `summary`. Link chapters 7, 17, 26, 46 and 58, and chapter 65 if it is merged (otherwise name it by title). Every sentence about another chapter must be true of the merged site.
- The six sections in the template order with `section-tag` headings, 1,500–3,000 words of prose, 2–3 `Quiz` questions, with every symbol in quiz strings written as KaTeX math, never as Unicode letters.
- Cover the Goals and the Key math of the chapter's curriculum entry, with no step skipped: the intercept of the security market line (chapter 7) as the return of a zero-beta portfolio, and Black's observation that it need not equal the bill rate; the unconditional estimate as the free intercept of the cross-sectional regression (chapter 17) with its standard error, and the spread over bills on our data; why a portfolio with beta one says nothing about the intercept, so test assets need a wide beta spread; the conditional zero-beta rate linear in instruments, the minimum-variance zero-beta portfolio (eq. (15)) and the exactly identified GMM (chapter 26) that estimates betas, portfolio and coefficients together; our coefficients, mean rate, spread and Sharpe ratio beside the paper's Table 1 and pdf pp. 22–24 (named as theirs); the bill-yield coefficient above one and what it says about the convenience of bills (chapter 46). Write the curriculum's symbols in those of §3 and report each replacement (the paper's $\gamma$ against §3's risk aversion). Never send the reader to "the curriculum" or "the style guide"; say in the prose what the reader needs.
- "Recap & next up" ends the course: a short recap of what Part XVII showed (each sentence true of the merged site) and one or two sentences on what the course has covered from Part I on, in place of a teaser for a next chapter.
- Every number in the prose is read from library output on a named sample, never typed from memory. Add `tests/chapter66-numbers.test.ts` that recomputes each one, as `tests/chapter59-numbers.test.ts` does, and list each number with its test in the outcome.

Widget, computing only through `zeroBeta.ts`:
- `SMLPlot` preset: add an optional prop (for example a zero-beta mode) that plots the average returns of the test assets against their market betas, with the fitted line and its free intercept, the CAPM line through the average bill rate, and the gap between the two intercepts marked. Controls in the preset: a `Segmented` for the test assets (size and beta, size and value, industries, all) and a `Segmented` for the sample period. The readout names the intercept, its standard error, the average bill rate and the spread, one quantity per row. Its default must leave chapters 7, 17 and 58 exactly as they are; run their screenshots and click-through too.
It follows style guide §5: shared frames and controls, `client:visible`, colour by CSS variable (do not let colour be the only cue between the fitted line and the CAPM line), `aria-label`, keyboard use, 360px layout (break wide display math so it fits a 375px phone, and keep each readout line short enough not to wrap at 360px), `prefers-reduced-motion`. In `options={[...]}` strings, double every backslash. Use plain `<details>`, not `<Details>` (issue #83). If you animate with `useTweened`, guard against issue #120 as chapter 50's `BayesUpdater` does. Readout rows name what they count. The click-through script drives controls in order and clicks disabled buttons (issue #166): keep every control mounted and enabled in every view, and order them so it reaches all of them, as chapter 50's outcome describes.

Out of scope: other chapters (link back, do not edit them), edits to `docs/CURRICULUM.md` (report mismatches in the outcome), changes to shared code other than the `SMLPlot` preset. A symbol the chapter needs that §3 lacks goes into the Part XVII table of `docs/STYLE_GUIDE.md` §3 in this PR, with the clash it avoids (rebase first and keep every row); where the curriculum's Key math and §3 disagree, follow §3 and report the mismatch. If a library defect blocks you, report it in the outcome and stop with `Goal-Blocked` rather than patch the library. Use the colour tokens in `src/styles/theme.css` and the macros in `src/lib/katexMacros.ts`.

Where jobs run: build, tests, screenshots and click-through run on the MacBook on committed aggregate series; nothing reads CRSP, option or tick data.

## Acceptance


- `npm test` and `npm run build` pass; `astro check` reports 0 errors, 0 warnings.
- `npm run screenshots -- 66-the-zero-beta-rate` passes in both themes at desktop and phone size, and you inspected the images; the same for `07-mean-variance-and-the-capm`, `17-cross-sectional-regressions-and-fama-macbeth` and `58-intermediary-asset-pricing`, which show `SMLPlot` unchanged.
- `npm run clickthrough -- 66-the-zero-beta-rate` passes and reports every widget of the chapter; the click-through of chapters 7, 17 and 58 still passes.
- The six `section-tag` headings are in template order.
- No hex colour in the chapter or its widget.
- The `SMLPlot` preset and the prose numbers compute through `zeroBeta.ts`.
- The outcome holds a voice review (one line of the chapter for each rule of `docs/STYLE_GUIDE.md` §1) and a table of every number in the prose with its test.
- The prose is 1,500–3,000 words (give the command).
- `git ls-files | grep -ciE '\.pdf$|^source/'` prints 0 (exit 1 is accepted under DEC-002).

## Verify


npm ci
npm test
npm run build
npm run screenshots -- 66-the-zero-beta-rate
npm run screenshots -- 07-mean-variance-and-the-capm
npm run screenshots -- 17-cross-sectional-regressions-and-fama-macbeth
npm run screenshots -- 58-intermediary-asset-pricing
npm run clickthrough -- 66-the-zero-beta-rate
npm run clickthrough -- 07-mean-variance-and-the-capm
npm run clickthrough -- 17-cross-sectional-regressions-and-fama-macbeth
npm run clickthrough -- 58-intermediary-asset-pricing
grep -n 'section-tag' src/content/chapters/66-the-zero-beta-rate.mdx
git diff --name-only origin/main -- 'src/components/plots/*.tsx' src/content/chapters/66-the-zero-beta-rate.mdx | xargs grep -nE '#[0-9a-fA-F]{3,8}\b' || echo "no hex colours"
git ls-files | grep -ciE '\.pdf$|^source/'

The last command prints 0 and exits 1; that is accepted under DEC-002 when the printed count is exactly 0.
