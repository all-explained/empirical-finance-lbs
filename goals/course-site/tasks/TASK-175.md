---
id: TASK-175
title: 'Chapter 47: Entropy bounds'
milestone: M-15
state: approved
depends_on: [TASK-172]
delivery: pr
---

## Why


SC-7 and M-15. The chapter opens Part XIII. It measures the dispersion of the SDF with entropy, shows that the largest mean log excess return bounds it from below, sets this bound next to the Hansen–Jagannathan bound of Chapter 8, and shows with long bonds that most of the SDF's entropy must come from a permanent part. This chapter follows the pattern of the Part I to Part XII chapters.

## Scope


Write chapter 47 of `docs/CURRICULUM.md`, "Entropy bounds", as `src/content/chapters/47-entropy-bounds.mdx`, with its widgets. Read first: the chapter's entry in `docs/CURRICULUM.md`, all of `docs/STYLE_GUIDE.md` (with the Part XIII table of §3), `docs/DATA.md`, the finished chapters `src/content/chapters/08-euler-equation-and-sdf.mdx` (`HJBound`), `src/content/chapters/15-expected-returns-from-option-prices.mdx` (entropy in Part III), `src/content/chapters/35-equity-premium-and-risk-free-rate-puzzles.mdx` (the `power-utility` preset of `HJBound`), `src/content/chapters/39-rare-disasters-and-jump-risk.mdx`, `src/content/chapters/40-yields-forwards-and-bond-returns.mdx`, chapter 46 if it is merged, and the code named below: `src/lib/finance/entropy.ts` (from the library task), `src/lib/finance/sdf.ts`, `src/components/plots/HJBound.tsx` and `src/components/plots/seriesSample.ts` (`useSeriesData`). Check each file name with `ls src/content/chapters/` before you link it.

Readings. Open `/Users/jesusvillotamiranda/GitHub/empirical-finance-lbs/source/papers/BackusChernovZin2014.pdf` (working paper of 11 July 2011; cite the 2014 *Journal of Finance* article and name working-paper pdf pages) and `/Users/jesusvillotamiranda/GitHub/empirical-finance-lbs/source/papers/AlvarezJermann2005.pdf` (the 2005 *Econometrica* article; name journal pages; the scan cuts off the right margin of many lines: state only what you can read whole), and name the page for any number or fact you take from them; the library's doc comments list the pages. Cite readings in the short form. Explain ideas in your own words; never copy text, figures or tables, and never copy from the LBS outline. State no fact or number as taken from a reading you have not opened. A number in the prose that comes from our data is read from library output, never from a paper.

Data. `ff3-monthly`, `ff25-size-bm-monthly` and `gsw-svensson-parameters`, loaded through one hook in `src/components/plots/entropySample.ts` built on `useSeriesData`, that runs the library once and shares the result between the widgets; write no other loading code. The curriculum's data line names `gsw-zero-coupon`; the library builds the long-bond returns from the Svensson parameters, so report in the outcome which dataset the chapter uses and why.

Chapter:
- Frontmatter: `part: 13`, `chapter: 47`, `difficulty: 3`, `prerequisites: [8, 40]`, a one-sentence `summary`. Link chapters 8, 15, 35, 39 and 40, and chapter 46 if it is merged when you finish; otherwise name it by title and say so in the outcome. Every sentence about another chapter must be true of the merged site; name chapter 48, "Horizon dependence", only in "Recap & next up" by title.
- The six sections in the template order with `section-tag` headings, 1,500–3,000 words of prose, 2–3 `Quiz` questions, with every symbol in quiz strings written as KaTeX math, never as Unicode letters.
- Cover the Goals and the Key math of the chapter's curriculum entry, with no step skipped: entropy as a measure of dispersion, and why it is $\sigma^2(\log M)/2$ for a lognormal SDF but adds higher cumulants (jumps) otherwise; the entropy bound from Jensen's inequality and the pricing equation, step by step; the return that attains it ($1/M$) and why the Hansen–Jagannathan bound is attained by a different return, so neither bound is a special case of the other; the split $M = M^P M^T$ with $M^T = 1/R^{(\infty)}$, and the lower bound on the permanent part from equity and long-bond returns. Put numbers on our data: the market's mean log excess return and the largest portfolio mean against the 1% a month benchmark, and the permanent-component ratio at 25 and 29 years, set next to Alvarez & Jermann's Table I, marked as theirs. Write the curriculum's symbols in those of §3 and report each replacement. Say plainly what the bound allows and what it does not (it bounds entropy from below; it does not identify the SDF).
- Every number in the prose is read from library output on the committed data, never typed from memory. Add `tests/chapter47-numbers.test.ts` that recomputes each one, as `tests/chapter43-numbers.test.ts` does, and list each number with its test in the outcome.

Widgets (in `src/components/plots/`), computing only through `entropy.ts`:
- `EntropyBound`: the entropy of a lognormal SDF against $\sigma(\log M)$, with the bound from the data as a horizontal line (do not let colour be the only cue between model and data), a `Slider` for $\sigma(\log M)$, a `Segmented` for the risky asset (the market or the portfolio with the largest mean) and the date preset, a `Segmented` that adds a jump term (normal, with jumps), and a readout of the entropy, the bound and whether the SDF passes it.
- `HJBound` preset `lognormal`, placed next to `EntropyBound`: the Hansen–Jagannathan bound of the same lognormal SDF against the data's Sharpe ratio, through a new optional `preset` value as chapter 35 added `power-utility`. The default and `power-utility` views stay unchanged, and chapters 8 and 35 must render as before (run their screenshots and click-through). No other task in this Part edits `HJBound`.
Both follow style guide §5: shared frames and controls, `client:visible`, colour by CSS variable, `aria-label`, keyboard use, 360px layout (break wide display math so it fits a 375px phone, and keep each readout line short enough not to wrap at 360px), `prefers-reduced-motion`. In `options={[...]}` strings, double every backslash. Use plain `<details>`, not `<Details>` (issue #83). If you animate with `useTweened`, guard against issue #120 as the power-utility view of `HJBound` does, until that issue is fixed.

Out of scope: other chapters (link back, do not edit them), edits to `docs/CURRICULUM.md` (report mismatches in the outcome), changes to shared code other than the `HJBound` preset and the `entropySample.ts` hook. A symbol the chapter needs that §3 lacks goes into the Part XIII table of `docs/STYLE_GUIDE.md` §3 in this PR, with the clash it avoids (rebase first and keep every row); where the curriculum's Key math and §3 disagree, follow §3 and report the mismatch. If a library defect blocks you, report it in the outcome and stop with `Goal-Blocked` rather than patch the library. Use the colour tokens in `src/styles/theme.css` and the macros in `src/lib/katexMacros.ts`.

Where jobs run: build, tests, screenshots and click-through run on the MacBook on committed files; nothing reads CRSP, option or tick data.

## Acceptance


- `npm test` and `npm run build` pass; `astro check` reports 0 errors, 0 warnings.
- `npm run screenshots -- 47-entropy-bounds`, `npm run screenshots -- 08-euler-equation-and-sdf` and `npm run screenshots -- 35-equity-premium-and-risk-free-rate-puzzles` pass in both themes at desktop and phone size, and you inspected the images.
- `npm run clickthrough` passes for `47-entropy-bounds`, `08-euler-equation-and-sdf` and `35-equity-premium-and-risk-free-rate-puzzles` and reports every widget of each chapter.
- The six `section-tag` headings are in template order.
- No hex colour in the chapter or its widgets.
- `EntropyBound`, the `lognormal` preset of `HJBound` and the prose numbers use the committed data through `entropySample.ts`; the other `HJBound` views are unchanged.
- The outcome holds a voice review (one line of the chapter for each rule of `docs/STYLE_GUIDE.md` §1) and a table of every number in the prose with its test.
- The prose is 1,500–3,000 words (give the command).
- `git ls-files | grep -ciE '\.pdf$|^source/'` prints 0 (exit 1 is accepted under DEC-002).

## Verify


npm ci
npm test
npm run build
npm run screenshots -- 47-entropy-bounds
npm run screenshots -- 08-euler-equation-and-sdf
npm run screenshots -- 35-equity-premium-and-risk-free-rate-puzzles
npm run clickthrough -- 47-entropy-bounds
npm run clickthrough -- 08-euler-equation-and-sdf
npm run clickthrough -- 35-equity-premium-and-risk-free-rate-puzzles
grep -n 'section-tag' src/content/chapters/47-entropy-bounds.mdx
git diff --name-only origin/main -- 'src/components/plots/*.tsx' src/content/chapters/47-entropy-bounds.mdx | xargs grep -nE '#[0-9a-fA-F]{3,8}\b' || echo "no hex colours"
git ls-files | grep -ciE '\.pdf$|^source/'

The last command prints 0 and exits 1; that is accepted under DEC-002 when the printed count is exactly 0.
