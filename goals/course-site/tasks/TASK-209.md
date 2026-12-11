---
id: TASK-209
title: 'Chapter 59: Slow-moving capital and liquidity spirals'
milestone: M-18
state: approved
depends_on: [TASK-206]
delivery: pr
---

## Why


SC-7 and M-18. The chapter explains why prices recover slowly after supply shocks when capital moves slowly, and how margins tie a speculator's funding to market liquidity so that a small loss can tip the market into an illiquid equilibrium and feed a spiral. This chapter follows the pattern of the Part I to Part XV chapters.

## Scope


Write chapter 59 of `docs/CURRICULUM.md`, "Slow-moving capital and liquidity spirals", as `src/content/chapters/59-slow-moving-capital-and-liquidity-spirals.mdx`, with its widgets. Read first: the chapter's entry in `docs/CURRICULUM.md`, all of `docs/STYLE_GUIDE.md` (with the Part XVI table of §3), the finished chapters `src/content/chapters/07-mean-variance-and-the-capm.mdx` and `src/content/chapters/05-persistence-ar1-and-var.mdx`, and the code named below: `src/lib/finance/liquiditySpirals.ts` and `src/lib/finance/slowCapital.ts` (from the library task). If chapter 58 is merged, read it. Check each file name with `ls src/content/chapters/` before you link it.

Reading. Open `/Users/jesusvillotamiranda/GitHub/empirical-finance-lbs/source/papers/BrunnermeierPedersen2009.pdf` (working paper; cite the 2009 *Review of Financial Studies* article) and `/Users/jesusvillotamiranda/GitHub/empirical-finance-lbs/source/papers/Duffie2010.pdf` (the published *Journal of Finance* article) and name the pdf page for any fact you take from them; the library's doc comments list the pages. Duffie's motivating examples (index deletions, limit-order books, catastrophe insurance, pdf pp. 2–5) and the CDS-basis episode (pdf pp. 9–10) are his evidence: describe them in your own words, name them as his, and reproduce no figure. Cite readings in the short form. Explain ideas in your own words; never copy text, figures or tables, and never copy from the LBS outline. State no fact or number as taken from a reading you have not opened. A number in the prose that comes from our simulations is read from library output, never from a paper.

Data. Seeded and closed-form results from the two libraries only; write no loading code.

Chapter:
- Frontmatter: `part: 16`, `chapter: 59`, `difficulty: 3`, `prerequisites: [7]`, a one-sentence `summary`. Link chapters 5 and 7, and chapter 58 if it is merged (otherwise name it by title). Every sentence about another chapter must be true of the merged site. Name chapter 60 only in "Recap & next up", by title.
- The six sections in the template order with `section-tag` headings, 1,500–3,000 words of prose, 2–3 `Quiz` questions, with every symbol in quiz strings written as KaTeX math, never as Unicode letters.
- Cover the Goals and the Key math of the chapter's curriculum entry, with no step skipped: the funding constraint $x^+m^+ + x^-m^- \le W$ and what a margin is; value-at-risk margins, informed and uninformed, and why margins that rise with price moves destabilise; the customers' supply and the speculators' demand inside the margin budget; two stable equilibria and the jump to the illiquid one (the numerical example through the library); the margin spiral and the loss spiral as the terms of $\partial p_1/\partial\eta_1$ and as loops of a geometric series; slow-moving capital: a supply shock absorbed first by the few investors present ($1 - q + q/k$ of them), the price drop, the recovery as inattentive capital returns, the overshoot, and the gap's decay rate $\kappa$ against the arrival rate $1/k$, linked to the half-life of chapter 5. Write the curriculum's symbols in those of §3 and report each replacement. Never send the reader to "the curriculum" or "the style guide"; say in the prose what the reader needs.
- Every number in the prose is read from library output on a named seed or input, never typed from memory. Add `tests/chapter59-numbers.test.ts` that recomputes each one, as `tests/chapter55-numbers.test.ts` does, and list each number with its test in the outcome.

Widgets (in `src/components/plots/`), computing only through the two libraries:
- `LiquiditySpiral`: the speculators' demand inside the margin "star" and the customers' supply in the price–quantity plane, with every equilibrium marked stable or unstable; sliders for the speculators' wealth shock $\eta_1$, the margin sensitivity $\theta$ and the fundamental shock $\Delta v_1$, a `Segmented` for informed or uninformed financiers, and a `Button` that steps the spiral one loop at a time (respecting `prefers-reduced-motion`). The readout names the equilibrium price, the illiquidity $|\Lambda_1|$, the margin, the speculators' position and, at an illiquid equilibrium, the direct, margin and loss parts of $\partial p_1/\partial\eta_1$, one quantity per row.
- `SlowCapital`: the price path after a surprise supply shock for a chosen inattention period $k$ (slider) and share of inattentive investors $q$ (slider), with the steady state marked and the fitted $e^{-\kappa t}$ envelope dashed, and a `Segmented` to compare two values of $k$ on one plot. The readout names the available mass, the date-1 drop, the overshoot, $\kappa$ and the half-life, one quantity per row.
Both follow style guide §5: shared frames and controls, `client:visible`, colour by CSS variable (do not let colour be the only cue between stable and unstable equilibria or between the two paths), `aria-label`, keyboard use, 360px layout (break wide display math so it fits a 375px phone, and keep each readout line short enough not to wrap at 360px), `prefers-reduced-motion`. In `options={[...]}` strings, double every backslash. Use plain `<details>`, not `<Details>` (issue #83). If you animate with `useTweened`, guard against issue #120 as chapter 50's `BayesUpdater` does. Readout rows name what they count. The click-through script drives controls in order and clicks disabled buttons (issue #166): keep every control mounted and enabled in every view, and order them so it reaches all of them.

Out of scope: other chapters (link back, do not edit them), edits to `docs/CURRICULUM.md` (report mismatches in the outcome), changes to shared code. A symbol the chapter needs that §3 lacks goes into the Part XVI table of `docs/STYLE_GUIDE.md` §3 in this PR, with the clash it avoids (rebase first and keep every row); where the curriculum's Key math and §3 disagree, follow §3 and report the mismatch. If a library defect blocks you, report it in the outcome and stop with `Goal-Blocked` rather than patch the library. Use the colour tokens in `src/styles/theme.css` and the macros in `src/lib/katexMacros.ts`.

Where jobs run: build, tests, screenshots and click-through run on the MacBook on closed forms and seeded simulations; nothing reads CRSP, option or tick data.

## Acceptance


- `npm test` and `npm run build` pass; `astro check` reports 0 errors, 0 warnings.
- `npm run screenshots -- 59-slow-moving-capital-and-liquidity-spirals` passes in both themes at desktop and phone size, and you inspected the images.
- `npm run clickthrough -- 59-slow-moving-capital-and-liquidity-spirals` passes and reports every widget of the chapter.
- The six `section-tag` headings are in template order.
- No hex colour in the chapter or its widgets.
- `LiquiditySpiral`, `SlowCapital` and the prose numbers compute through `liquiditySpirals.ts` and `slowCapital.ts`.
- The outcome holds a voice review (one line of the chapter for each rule of `docs/STYLE_GUIDE.md` §1) and a table of every number in the prose with its test.
- The prose is 1,500–3,000 words (give the command).
- `git ls-files | grep -ciE '\.pdf$|^source/'` prints 0 (exit 1 is accepted under DEC-002).

## Verify


npm ci
npm test
npm run build
npm run screenshots -- 59-slow-moving-capital-and-liquidity-spirals
npm run clickthrough -- 59-slow-moving-capital-and-liquidity-spirals
grep -n 'section-tag' src/content/chapters/59-slow-moving-capital-and-liquidity-spirals.mdx
git diff --name-only origin/main -- 'src/components/plots/*.tsx' src/content/chapters/59-slow-moving-capital-and-liquidity-spirals.mdx | xargs grep -nE '#[0-9a-fA-F]{3,8}\b' || echo "no hex colours"
git ls-files | grep -ciE '\.pdf$|^source/'

The last command prints 0 and exits 1; that is accepted under DEC-002 when the printed count is exactly 0.
