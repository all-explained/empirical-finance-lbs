---
id: TASK-191
title: 'Chapter 51: Learning and portfolio choice'
milestone: M-16
state: approved
depends_on: [TASK-185]
delivery: pr
---

## Why


SC-7 and M-16. An investor who does not know the mean and the predictability of returns should choose a portfolio from the predictive distribution, not from point estimates. The chapter shows how estimation risk lowers the weight, more so at long horizons and in short samples, and runs a Bayesian investor in real time against the plug-in investor of Chapter 13. This chapter follows the pattern of the Part I to Part XIII chapters.

## Scope


Write chapter 51 of `docs/CURRICULUM.md`, "Learning and portfolio choice", as `src/content/chapters/51-learning-and-portfolio-choice.mdx`, with its widget and a new `OOSRace` preset. Read first: the chapter's entry in `docs/CURRICULUM.md`, all of `docs/STYLE_GUIDE.md` (with the Part XIV table of §3), `docs/DATA.md`, the finished chapters `src/content/chapters/07-mean-variance-and-the-capm.mdx`, `src/content/chapters/09-time-varying-expected-returns.mdx`, `src/content/chapters/13-out-of-sample-predictability.mdx` (`OOSRace`), chapter 50 if it is merged, and the code named below: `src/lib/finance/bayesPortfolio.ts` (from the library task), `src/lib/finance/outOfSample.ts`, `src/components/plots/OOSRace.tsx` and `src/components/plots/oosSample.ts`. Check each file name with `ls src/content/chapters/` before you link it.

Readings. Open `/Users/jesusvillotamiranda/GitHub/empirical-finance-lbs/source/papers/JohannesKortewegPolson2014.pdf` (working paper; cite the 2014 *Journal of Finance* article and name working-paper pdf pages), and name the page for any number or fact you take from it; the library's doc comments list the pages. Cite readings in the short form. Explain ideas in your own words; never copy text, figures or tables, and never copy from the LBS outline. State no fact or number as taken from a reading you have not opened. A number in the prose that comes from our data or simulations is read from library output, never from a paper; JKP's CE yields are theirs and are marked so.

Data. `goyal-welch-monthly` through the existing loading code of `oosSample.ts` (extend it there if the Bayesian run needs it; write no second loader), and seeded simulations from `bayesPortfolio.ts`.

Chapter:
- Frontmatter: `part: 14`, `chapter: 51`, `difficulty: 2`, `prerequisites: [13, 50]`, a one-sentence `summary`. Link chapters 7, 9 and 13, and chapter 50 if it is merged when you finish; otherwise name it by title and say so in the outcome. Every sentence about another chapter must be true of the merged site.
- The six sections in the template order with `section-tag` headings, 1,500–3,000 words of prose, 2–3 `Quiz` questions, with every symbol in quiz strings written as KaTeX math, never as Unicode letters.
- Cover the Goals and the Key math of the chapter's curriculum entry, with no step skipped: the predictive distribution as an average over the posterior, and why it is wider and has fatter tails than the plug-in distribution; the myopic weight under the predictive distribution against the plug-in weight; why estimation risk grows with the horizon (the unknown mean is common to every period) and shrinks with the sample; sequential updating of the predictive regression and a Bayesian investor in real time, with its CE yield and Sharpe ratio on our data against the plug-in and no-predictability investors, set next to JKP's Table 1, marked as theirs; and what JKP add that this chapter leaves out (stochastic volatility and drifting coefficients), in one paragraph, without numbers from those models unless you read them on the cited page. Write the curriculum's symbols in those of §3 and report each replacement. Never send the reader to "the curriculum" or "the style guide".
- Every number in the prose is read from library output on the committed data or a named seed, never typed from memory. Add `tests/chapter51-numbers.test.ts` that recomputes each one, and list each number with its test in the outcome.

Widgets (in `src/components/plots/`), computing only through `bayesPortfolio.ts`:
- `ParameterUncertainty`: the optimal weight with and without estimation risk against the horizon (1 to 120 months), with `Slider`s for the sample length and risk aversion and a `Segmented` for the utility (myopic mean–variance or power); the readout names the horizon under the pointer, both weights and the ratio.
- `OOSRace` preset `bayes`: the Bayesian investor of `bayesPortfolio.ts` as one more racer on the dividend yield, through a new optional prop, as chapter 35 added a preset to `HJBound`. The default view stays unchanged, and chapter 13 must render as before (run its screenshots and click-through). No other task in this Part edits `OOSRace`.
Both follow style guide §5: shared frames and controls, `client:visible`, colour by CSS variable, `aria-label`, keyboard use, 360px layout (break wide display math so it fits a 375px phone, and keep each readout line short enough not to wrap at 360px), `prefers-reduced-motion`. In `options={[...]}` strings, double every backslash. Use plain `<details>`, not `<Details>` (issue #83). If you animate with `useTweened`, guard against issue #120 as the power-utility view of `HJBound` does, until that issue is fixed. Readout rows name what they count.

Out of scope: other chapters (link back, do not edit them), edits to `docs/CURRICULUM.md` (report mismatches in the outcome), changes to shared code other than the `OOSRace` preset and its loading in `oosSample.ts`. A symbol the chapter needs that §3 lacks goes into the Part XIV table of `docs/STYLE_GUIDE.md` §3 in this PR, with the clash it avoids (rebase first and keep every row); where the curriculum's Key math and §3 disagree, follow §3 and report the mismatch. If a library defect blocks you, report it in the outcome and stop with `Goal-Blocked` rather than patch the library. Use the colour tokens in `src/styles/theme.css` and the macros in `src/lib/katexMacros.ts`.

Where jobs run: build, tests, screenshots and click-through run on the MacBook on seeded simulations and committed files; nothing reads CRSP, option or tick data.

## Acceptance


- `npm test` and `npm run build` pass; `astro check` reports 0 errors, 0 warnings.
- `npm run screenshots -- 51-learning-and-portfolio-choice` and `npm run screenshots -- 13-out-of-sample-predictability` pass in both themes at desktop and phone size, and you inspected the images.
- `npm run clickthrough` passes for `51-learning-and-portfolio-choice` and `13-out-of-sample-predictability` and reports every widget of each chapter.
- The six `section-tag` headings are in template order.
- No hex colour in the chapter or its widgets.
- `ParameterUncertainty`, the `bayes` preset of `OOSRace` and the prose numbers use seeded simulations and the committed `goyal-welch-monthly` through `oosSample.ts`; the default `OOSRace` view is unchanged.
- The outcome holds a voice review (one line of the chapter for each rule of `docs/STYLE_GUIDE.md` §1) and a table of every number in the prose with its test.
- The prose is 1,500–3,000 words (give the command).
- `git ls-files | grep -ciE '\.pdf$|^source/'` prints 0 (exit 1 is accepted under DEC-002).

## Verify


npm ci
npm test
npm run build
npm run screenshots -- 51-learning-and-portfolio-choice
npm run screenshots -- 13-out-of-sample-predictability
npm run clickthrough -- 51-learning-and-portfolio-choice
npm run clickthrough -- 13-out-of-sample-predictability
grep -n 'section-tag' src/content/chapters/51-learning-and-portfolio-choice.mdx
git diff --name-only origin/main -- 'src/components/plots/*.tsx' src/content/chapters/51-learning-and-portfolio-choice.mdx | xargs grep -nE '#[0-9a-fA-F]{3,8}\b' || echo "no hex colours"
git ls-files | grep -ciE '\.pdf$|^source/'

The last command prints 0 and exits 1; that is accepted under DEC-002 when the printed count is exactly 0.
