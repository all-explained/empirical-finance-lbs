---
id: TASK-190
title: 'Chapter 50: Bayes updating and priors'
milestone: M-16
state: approved
depends_on: [TASK-184]
delivery: pr
---

## Why


SC-7 and M-16. The chapter opens Part XIV. It updates a belief about the mean return with Bayes' rule, shows how long it takes the data to overrule a prior, asks how to choose and defend a prior, and tracks a mean that moves with the Kalman filter, whose steady state is an exponentially weighted average. This chapter follows the pattern of the Part I to Part XIII chapters.

## Scope


Write chapter 50 of `docs/CURRICULUM.md`, "Bayes updating and priors", as `src/content/chapters/50-bayes-updating-and-priors.mdx`, with its widgets. Read first: the chapter's entry in `docs/CURRICULUM.md`, all of `docs/STYLE_GUIDE.md` (with the Part XIV table of §3), `docs/DATA.md`, the finished chapters `src/content/chapters/02-expected-return-and-risk.mdx` (`SamplingErrorMean`), `src/content/chapters/05-persistence-ar1-and-var.mdx`, `src/content/chapters/13-out-of-sample-predictability.mdx` and `src/content/chapters/49-dividend-strips-and-the-equity-term-structure.mdx` (its bridge to Part XIV), and the code named below: `src/lib/stats/bayes.ts` (from the library task), `src/components/plots/seriesSample.ts` (`useSeriesData`) and `src/components/plots/capmSample.ts` (`useCapmData`, which already loads `ff3-monthly`). Check each file name with `ls src/content/chapters/` before you link it.

Readings. Open `/Users/jesusvillotamiranda/GitHub/empirical-finance-lbs/source/papers/JohannesKortewegPolson2014.pdf` (working paper; cite the 2014 *Journal of Finance* article and name working-paper pdf pages) and `/Users/jesusvillotamiranda/GitHub/empirical-finance-lbs/source/papers/AdamNagel2022.pdf` (NBER working paper; cite the 2023 Handbook chapter and name working-paper pdf pages), and name the page for any fact you take from them; the library's doc comments list the pages. Cite readings in the short form. Explain ideas in your own words; never copy text, figures or tables, and never copy from the LBS outline. State no fact or number as taken from a reading you have not opened. A number in the prose that comes from our data or simulations is read from library output, never from a paper.

Data. Seeded simulations from `bayes.ts`, and `ff3-monthly` for the equity premium. Load `ff3-monthly` through an existing hook if one returns the market excess return; otherwise add one small hook `src/components/plots/bayesSample.ts` built on `useSeriesData`; write no other loading code.

Chapter:
- Frontmatter: `part: 14`, `chapter: 50`, `difficulty: 2`, `prerequisites: [2]`, a one-sentence `summary`. Link chapters 2, 5, 13 and 49. Every sentence about another chapter must be true of the merged site. Name later Part XIV chapters only in "Recap & next up", by title.
- The six sections in the template order with `section-tag` headings, 1,500–3,000 words of prose, 2–3 `Quiz` questions, with every symbol in quiz strings written as KaTeX math, never as Unicode letters.
- Cover the Goals and the Key math of the chapter's curriculum entry, with no step skipped: Bayes' rule for a normal mean with known variance, derived by completing the square; the posterior mean as a precision-weighted average and the posterior variance; how many months of data it takes to match a prior's precision, with the equity premium as the example (put numbers on `ff3-monthly`: the sample mean, its standard error, and the posterior under two stated priors); how to choose and defend a prior (a training sample, as JKP do; economic limits on the size of the premium) and what a prior cannot do; the Kalman filter for a hidden mean that moves, its gain $K_t$ and its steady state, and why a random-walk mean turns the posterior mean into an exponentially weighted average (Adam & Nagel, pdf p. 30). Write the curriculum's symbols in those of §3 and report each replacement. Never send the reader to "the curriculum" or "the style guide"; say in the prose what the reader needs.
- Every number in the prose is read from library output on the committed data or a named seed, never typed from memory. Add `tests/chapter50-numbers.test.ts` that recomputes each one, as `tests/chapter49-numbers.test.ts` does, and list each number with its test in the outcome.

Widgets (in `src/components/plots/`), computing only through `bayes.ts`:
- `BayesUpdater`: a prior on the monthly mean (sliders for its mean and standard deviation), seeded returns arriving one month at a time (`Button` to step and to play, respecting `prefers-reduced-motion`, and a `Button` for a new seed), and the prior, likelihood and posterior densities as curves; a `Segmented` that swaps the seeded data for `ff3-monthly` from a chosen start year. The readout names the month, the posterior mean and its 95% interval (annualised, in percent, as §3 asks), and the weight still on the prior, one quantity per row.
- `KalmanTracker`: a seeded hidden mean (random walk or AR(1), by `Segmented`), noisy observations, and the filter's estimate with its band; sliders for the signal-to-noise ratio; the readout names the current gain and the steady-state gain, and a small inset or second view shows the exponential weights on past observations.
Both follow style guide §5: shared frames and controls, `client:visible`, colour by CSS variable (do not let colour be the only cue between prior, likelihood and posterior), `aria-label`, keyboard use, 360px layout (break wide display math so it fits a 375px phone, and keep each readout line short enough not to wrap at 360px), `prefers-reduced-motion`. In `options={[...]}` strings, double every backslash. Use plain `<details>`, not `<Details>` (issue #83). If you animate with `useTweened`, guard against issue #120 as the power-utility view of `HJBound` does, until that issue is fixed. Readout rows name what they count.

Out of scope: other chapters (link back, do not edit them), edits to `docs/CURRICULUM.md` (report mismatches in the outcome), changes to shared code other than the new hook. A symbol the chapter needs that §3 lacks goes into the Part XIV table of `docs/STYLE_GUIDE.md` §3 in this PR, with the clash it avoids (rebase first and keep every row); where the curriculum's Key math and §3 disagree, follow §3 and report the mismatch. If a library defect blocks you, report it in the outcome and stop with `Goal-Blocked` rather than patch the library. Use the colour tokens in `src/styles/theme.css` and the macros in `src/lib/katexMacros.ts`.

Where jobs run: build, tests, screenshots and click-through run on the MacBook on seeded simulations and committed files; nothing reads CRSP, option or tick data.

## Acceptance


- `npm test` and `npm run build` pass; `astro check` reports 0 errors, 0 warnings.
- `npm run screenshots -- 50-bayes-updating-and-priors` passes in both themes at desktop and phone size, and you inspected the images.
- `npm run clickthrough -- 50-bayes-updating-and-priors` passes and reports every widget of the chapter.
- The six `section-tag` headings are in template order.
- No hex colour in the chapter or its widgets.
- `BayesUpdater`, `KalmanTracker` and the prose numbers use seeded simulations from `src/lib/math/rng.ts` and the committed `ff3-monthly` through one hook.
- The outcome holds a voice review (one line of the chapter for each rule of `docs/STYLE_GUIDE.md` §1) and a table of every number in the prose with its test.
- The prose is 1,500–3,000 words (give the command).
- `git ls-files | grep -ciE '\.pdf$|^source/'` prints 0 (exit 1 is accepted under DEC-002).

## Verify


npm ci
npm test
npm run build
npm run screenshots -- 50-bayes-updating-and-priors
npm run clickthrough -- 50-bayes-updating-and-priors
grep -n 'section-tag' src/content/chapters/50-bayes-updating-and-priors.mdx
git diff --name-only origin/main -- 'src/components/plots/*.tsx' src/content/chapters/50-bayes-updating-and-priors.mdx | xargs grep -nE '#[0-9a-fA-F]{3,8}\b' || echo "no hex colours"
git ls-files | grep -ciE '\.pdf$|^source/'

The last command prints 0 and exits 1; that is accepted under DEC-002 when the printed count is exactly 0.
