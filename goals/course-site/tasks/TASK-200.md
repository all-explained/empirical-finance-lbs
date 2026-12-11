---
id: TASK-200
title: 'Chapter 56: Measuring skill'
milestone: M-17
state: approved
depends_on: [TASK-197]
delivery: pr
---

## Why


SC-7 and M-17. The chapter measures skill as dollar value added rather than net alpha, asks which benchmark to use (funds investors could buy at the time, or factor models), and tests whether skill persists. It reuses the `AlphaBars` widget of chapter 16 with four factor benchmarks, as the curriculum's Shared components table plans. This chapter follows the pattern of the Part I to Part XIV chapters.

## Scope


Write chapter 56 of `docs/CURRICULUM.md`, "Measuring skill", as `src/content/chapters/56-measuring-skill.mdx`, with its widgets. Read first: the chapter's entry and the Shared components table in `docs/CURRICULUM.md`, all of `docs/STYLE_GUIDE.md` (with the Part XV table of §3), `docs/DATA.md` (the `ff3-monthly`, `ff5-monthly`, `mom-monthly` and `ff25-size-bm-monthly` rows), the finished chapters `src/content/chapters/16-time-series-tests-and-grs.mdx`, `src/content/chapters/19-size-and-value.mdx`, `src/content/chapters/20-momentum.mdx` and, if merged, `src/content/chapters/55-mutual-funds-in-equilibrium.mdx`, and the code named below: `src/lib/finance/skill.ts` (from the library task), `src/lib/finance/fundFlows.ts`, `src/lib/finance/factors.ts` (`modelPanel`), `src/lib/finance/timeSeriesTests.ts`, `src/components/plots/AlphaBars.tsx`, `src/components/plots/factorTestSample.ts`, `src/components/plots/capmSample.ts` and `src/components/plots/seriesSample.ts` (`useSeriesData`). Check each file name with `ls src/content/chapters/` before you link it.

Reading. Open `/Users/jesusvillotamiranda/GitHub/empirical-finance-lbs/source/papers/BerkVanBinsbergen2015.pdf` (working paper; cite the 2015 *Journal of Financial Economics* article and name working-paper pdf pages) and name the page for any fact you take from it; the library's doc comments list the pages. You may also cite `/Users/jesusvillotamiranda/GitHub/empirical-finance-lbs/source/papers/BerkGreen2004.pdf` for the economy behind the seeded panel. Cite readings in the short form. Explain ideas in your own words; never copy text, figures or tables, and never copy from the LBS outline. State no fact or number as taken from a reading you have not opened. A number in the prose that comes from our data or simulations is read from library output, never from a paper; numbers from the paper (Tables 2 to 5) are named as theirs.

Data. Seeded panels from `skill.ts`, and `ff3-monthly`, `ff5-monthly`, `mom-monthly` and `ff25-size-bm-monthly` for the `AlphaBars` preset. Mutual fund returns and sizes (CRSP Mutual Fund Database) are licensed and not supplied; say so once in the prose. Load the four series through `useSeriesData`; write no other loading code.

Chapter:
- Frontmatter: `part: 15`, `chapter: 56`, `difficulty: 2`, `prerequisites: [16, 55]`, a one-sentence `summary`. Link chapters 3, 16, 19 and 20, and chapter 55 if it is merged (otherwise name it by title). Every sentence about another chapter must be true of the merged site. Name later Part XV chapters only in "Recap & next up", by title.
- The six sections in the template order with `section-tag` headings, 1,500–3,000 words of prose, 2–3 `Quiz` questions, with every symbol in quiz strings written as KaTeX math, never as Unicode letters.
- Cover the Goals and the Key math of the chapter's curriculum entry, with no step skipped: why net alpha measures what investors get and not the manager's skill, and why gross alpha measures a return and not a value; value added $V_{it} = q_{i,t-1}(R^g_{it} - R^B_{it})$ (in §3's symbols) as fees plus the investors' share; skill as its expectation, ex ante and ex post; the benchmark as the closest mix of index funds that investors could buy at the time, against factor models whose portfolios were not tradable when the funds ran (Table 2's alphas of the factor portfolios against index funds, as theirs); the persistence test: sort on the skill ratio, measure value added out of sample, and why value added persists while net alpha does not. Put numbers on the seeded Berk–Green panel through the library (mean value added, the share of funds below zero, top-decile value added at 3, 5 and 10 years) and set Berk & van Binsbergen's Tables 3 to 5 beside them, as theirs. Write the curriculum's symbols in those of §3 and report each replacement. Never send the reader to "the curriculum" or "the style guide"; say in the prose what the reader needs.
- Every number in the prose is read from library output on the committed data or a named seed, never typed from memory. Add `tests/chapter56-numbers.test.ts` that recomputes each one, as `tests/chapter50-numbers.test.ts` does, and list each number with its test in the outcome.

Widgets (in `src/components/plots/`), computing only through `skill.ts`, `fundFlows.ts`, `factors.ts` and `timeSeriesTests.ts`:
- `ValueAdded`: views by `Segmented`. "Two funds": two seeded funds with the same alpha and different sizes (a size slider for the larger one), their monthly value added and its running mean, gross and net alpha side by side; the readout names each fund's net alpha, gross alpha and value added in \$ millions a month, one quantity per row. "Persistence": the seeded panel sorted into deciles on the skill ratio, the out-of-sample value added per decile with two-standard-error bars, a `Select` or slider for the measurement horizon (3 to 10 years), and a `Segmented` that sorts on net alpha instead; the readout names the horizon, the top-decile value added and the share of months the top decile beats the bottom one.
- `AlphaBars` preset: add an optional prop that lists the models to offer, with the default exactly today's CAPM and Fama–French 3, so chapter 16 renders and behaves as before. Chapter 56 offers CAPM, Fama–French 3, Carhart (FF3 plus momentum) and Fama–French 5 from 1963-07, built with `modelPanel`; it treats the 25 size–value portfolios as mechanical style funds with no skill, so the alpha a model leaves is the benchmark's, not the manager's. Keep one component: no copy of `AlphaBars`, no second hook for the same series. Run chapter 16's screenshots and click-through, and show they pass.
Both follow style guide §5: shared frames and controls, `client:visible`, colour by CSS variable (do not let colour be the only cue between gross, net and value added), `aria-label`, keyboard use, 360px layout (break wide display math so it fits a 375px phone, and keep each readout line short enough not to wrap at 360px), `prefers-reduced-motion`. In `options={[...]}` strings, double every backslash. Use plain `<details>`, not `<Details>` (issue #83). If you animate with `useTweened`, guard against issue #120 as `AlphaBars` and chapter 50's `BayesUpdater` do. Readout rows name what they count. The click-through script drives controls in order and clicks disabled buttons (issue #166): keep every control mounted and enabled in every view, and order them so it reaches all of them.

Out of scope: other chapters (link back, do not edit them), edits to `docs/CURRICULUM.md` (report mismatches in the outcome), changes to shared code other than the `AlphaBars` prop and the hook it needs. A symbol the chapter needs that §3 lacks goes into the Part XV table of `docs/STYLE_GUIDE.md` §3 in this PR, with the clash it avoids (rebase first and keep every row); where the curriculum's Key math and §3 disagree, follow §3 and report the mismatch. If a library defect blocks you, report it in the outcome and stop with `Goal-Blocked` rather than patch the library. Use the colour tokens in `src/styles/theme.css` and the macros in `src/lib/katexMacros.ts`.

Where jobs run: build, tests, screenshots and click-through run on the MacBook on seeded simulations and committed files; nothing reads CRSP, option or tick data.

## Acceptance


- `npm test` and `npm run build` pass; `astro check` reports 0 errors, 0 warnings.
- `npm run screenshots -- 56-measuring-skill` and `npm run screenshots -- 16-time-series-tests-and-grs` pass in both themes at desktop and phone size, and you inspected the images.
- `npm run clickthrough -- 56-measuring-skill` and `npm run clickthrough -- 16-time-series-tests-and-grs` pass and report every widget of each chapter.
- The six `section-tag` headings are in template order.
- No hex colour in the chapter or its widgets.
- `ValueAdded` and the prose numbers use seeded panels from `src/lib/math/rng.ts` through `skill.ts`; `AlphaBars` uses the committed French series through `useSeriesData`, and chapter 16's two `AlphaBars` copies are unchanged.
- The outcome holds a voice review (one line of the chapter for each rule of `docs/STYLE_GUIDE.md` §1) and a table of every number in the prose with its test.
- The prose is 1,500–3,000 words (give the command).
- `git ls-files | grep -ciE '\.pdf$|^source/'` prints 0 (exit 1 is accepted under DEC-002).

## Verify


npm ci
npm test
npm run build
npm run screenshots -- 56-measuring-skill
npm run screenshots -- 16-time-series-tests-and-grs
npm run clickthrough -- 56-measuring-skill
npm run clickthrough -- 16-time-series-tests-and-grs
grep -n 'section-tag' src/content/chapters/56-measuring-skill.mdx
git diff --name-only origin/main -- 'src/components/plots/*.tsx' src/content/chapters/56-measuring-skill.mdx | xargs grep -nE '#[0-9a-fA-F]{3,8}\b' || echo "no hex colours"
git ls-files | grep -ciE '\.pdf$|^source/'

The last command prints 0 and exits 1; that is accepted under DEC-002 when the printed count is exactly 0.
