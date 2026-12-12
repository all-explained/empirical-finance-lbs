---
id: TASK-219
title: 'Chapter 61: Demand systems'
milestone: M-19
state: approved
depends_on: [TASK-213]
delivery: pr
---

## Why


SC-7 and M-19. The chapter opens Part XVII, the frontier topics. It models each investor's portfolio as a demand curve in characteristics and price, clears the market, and shows why demand for stocks is inelastic and why that makes demand shocks move prices. This chapter follows the pattern of the Part I to Part XVI chapters.

## Scope


Write chapter 61 of `docs/CURRICULUM.md`, "Demand systems", as `src/content/chapters/61-demand-systems.mdx`, with its widget. Read first: the chapter's entry in `docs/CURRICULUM.md`, all of `docs/STYLE_GUIDE.md` (with the Part XVII table of §3), the finished chapters `src/content/chapters/07-mean-variance-and-the-capm.mdx`, `src/content/chapters/24-generalized-method-of-moments.mdx` and `src/content/chapters/57-agency-benchmarking-and-indexing.mdx`, and the code named below: `src/lib/finance/demandSystem.ts` (from the library task) and `src/lib/finance/benchmarking.ts`. If chapter 60, "CIP violations and capital regulation", is merged, read its Recap & next up, which leads into this chapter. Check each file name with `ls src/content/chapters/` before you link it.

Reading. Open `/Users/jesusvillotamiranda/GitHub/empirical-finance-lbs/source/papers/KoijenYogo2019.pdf` (working paper; cite the 2019 *Journal of Political Economy* article) and name the pdf page for any fact you take from it; the library's doc comments list the pages. Cite readings in the short form. Explain ideas in your own words; never copy text, figures or tables, and never copy from the LBS outline. State no fact or number as taken from a reading you have not opened. A number in the prose that comes from our simulations is read from library output, never from a paper; the paper's estimates are named as theirs.

Data. Simulated (seeded) only. Say once in the prose that the paper estimates the system on institutional holdings (13F) and household holdings, which are licensed, so the chapter's economy is seeded.

Chapter:
- Frontmatter: `part: 17`, `chapter: 61`, `difficulty: 3`, `prerequisites: [7, 57]`, a one-sentence `summary`. Link chapters 7, 24 and 57, and chapter 60 if it is merged (otherwise name it by title). Every sentence about another chapter must be true of the merged site. Name later Part XVII chapters only in "Recap & next up", by title.
- The six sections in the template order with `section-tag` headings, 1,500–3,000 words of prose, 2–3 `Quiz` questions, with every symbol in quiz strings written as KaTeX math, never as Unicode letters.
- Cover the Goals and the Key math of the chapter's curriculum entry, with no step skipped: why the CAPM's "everyone holds the market" breaks once investors differ and face mandates; characteristics-based demand, eq. (10), and the outside asset; the index fund as the special case with a unit coefficient on log market equity; individual and aggregate demand elasticities and why a coefficient below one makes demand slope down; market clearing as a fixed point in log prices and why it has one solution (Proposition 2, stated, not proved); why prices and latent demand are jointly endogenous, and the instrument built from other investors' investment universes; price impact (the coliquidity matrix) and what inelastic demand means for a supply shock, with the paper's fall in price impact from 0.64 to 0.22 percent named as theirs; the variance decomposition, with the seeded version computed by the library and the paper's Table 3 shares named as theirs. Write the curriculum's symbols in those of §3 and report each replacement (the curriculum's $\beta_{0,i}$, $\beta_{1,i}$ and $\epsilon_i(n)$ against §3). Never send the reader to "the curriculum" or "the style guide"; say in the prose what the reader needs.
- Every number in the prose is read from library output on a named seed, never typed from memory. Add `tests/chapter61-numbers.test.ts` that recomputes each one, as `tests/chapter59-numbers.test.ts` does, and list each number with its test in the outcome.

Widget (in `src/components/plots/`), computing only through `demandSystem.ts`:
- `DemandSystem`: three seeded investors (for example an index fund, a value investor and an elastic trader) and a few assets. Views by `Segmented`: "Demand" (each investor's demand curve for one asset against its price, and the aggregate curve) and "Shock" (a supply shock to one asset: the old and new prices of every asset and the change the aggregate elasticity alone predicts). Controls: a slider for the size of the supply shock, a slider for the elastic investor's coefficient on log market equity (re-clearing the market on each change), a `Select` for the shocked asset, and `Button`s to draw a new seed and reset. The readout names the shocked asset's price change, the aggregate elasticity, the number of solver steps and the share of the asset each investor holds, one quantity per row.
It follows style guide §5: shared frames and controls, `client:visible`, colour by CSS variable (do not let colour be the only cue between investors), `aria-label`, keyboard use, 360px layout (break wide display math so it fits a 375px phone, and keep each readout line short enough not to wrap at 360px), `prefers-reduced-motion`. In `options={[...]}` strings, double every backslash. Use plain `<details>`, not `<Details>` (issue #83). If you animate with `useTweened`, guard against issue #120 as chapter 50's `BayesUpdater` does. Readout rows name what they count. The click-through script drives controls in order and clicks disabled buttons (issue #166): keep every control mounted and enabled in every view, and order them so it reaches all of them, as chapter 50's outcome describes.

Out of scope: other chapters (link back, do not edit them), edits to `docs/CURRICULUM.md` (report mismatches in the outcome), changes to shared code. A symbol the chapter needs that §3 lacks goes into the Part XVII table of `docs/STYLE_GUIDE.md` §3 in this PR, with the clash it avoids (rebase first and keep every row); where the curriculum's Key math and §3 disagree, follow §3 and report the mismatch. If a library defect blocks you, report it in the outcome and stop with `Goal-Blocked` rather than patch the library. Use the colour tokens in `src/styles/theme.css` and the macros in `src/lib/katexMacros.ts`.

Where jobs run: build, tests, screenshots and click-through run on the MacBook on seeded simulations; nothing reads CRSP, option or tick data.

## Acceptance


- `npm test` and `npm run build` pass; `astro check` reports 0 errors, 0 warnings.
- `npm run screenshots -- 61-demand-systems` passes in both themes at desktop and phone size, and you inspected the images.
- `npm run clickthrough -- 61-demand-systems` passes and reports every widget of the chapter.
- The six `section-tag` headings are in template order.
- No hex colour in the chapter or its widget.
- `DemandSystem` and the prose numbers compute through `demandSystem.ts`, and every simulation is seeded through `src/lib/math/rng.ts`.
- The outcome holds a voice review (one line of the chapter for each rule of `docs/STYLE_GUIDE.md` §1) and a table of every number in the prose with its test.
- The prose is 1,500–3,000 words (give the command).
- `git ls-files | grep -ciE '\.pdf$|^source/'` prints 0 (exit 1 is accepted under DEC-002).

## Verify


npm ci
npm test
npm run build
npm run screenshots -- 61-demand-systems
npm run clickthrough -- 61-demand-systems
grep -n 'section-tag' src/content/chapters/61-demand-systems.mdx
git diff --name-only origin/main -- 'src/components/plots/*.tsx' src/content/chapters/61-demand-systems.mdx | xargs grep -nE '#[0-9a-fA-F]{3,8}\b' || echo "no hex colours"
git ls-files | grep -ciE '\.pdf$|^source/'

The last command prints 0 and exits 1; that is accepted under DEC-002 when the printed count is exactly 0.
