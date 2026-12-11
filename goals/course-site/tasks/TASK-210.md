---
id: TASK-210
title: 'Chapter 60: CIP violations and capital regulation'
milestone: M-18
state: approved
depends_on: [TASK-207]
delivery: pr
---

## Why


SC-7 and M-18. The chapter measures deviations from covered interest parity, explains why they persist after 2008 and spike at quarter ends through the balance-sheet cost of arbitrage, and closes Part XVI. This chapter follows the pattern of the Part I to Part XV chapters.

## Scope


Write chapter 60 of `docs/CURRICULUM.md`, "CIP violations and capital regulation", as `src/content/chapters/60-cip-violations-and-capital-regulation.mdx`, with its widget. Read first: the chapter's entry and the entry of chapter 61 in `docs/CURRICULUM.md`, all of `docs/STYLE_GUIDE.md` (with the Part XVI table of §3), the finished chapter `src/content/chapters/40-yields-forwards-and-bond-returns.mdx` and, if merged, chapters 58 and 59, and the code named below: `src/lib/finance/cip.ts` (from the library task) and `src/lib/finance/bonds.ts`. Check each file name with `ls src/content/chapters/` before you link it.

Reading. Open `/Users/jesusvillotamiranda/GitHub/empirical-finance-lbs/source/papers/DuTepperVerdelhan2018.pdf` (working paper; cite the 2018 *Journal of Finance* article) and name the pdf page for any fact you take from it; the library's doc comments list the pages. Cite readings in the short form. Explain ideas in your own words; never copy text, figures or tables, and never copy from the LBS outline. State no fact or number as taken from a reading you have not opened. A number in the prose that comes from our simulations is read from library output, never from a paper; Du, Tepper & Verdelhan's estimates are named as theirs.

Data. Seeded simulations from `cip.ts` only. FX spot, forward and interbank rates are licensed and not supplied; say so once in the prose. Write no loading code.

Chapter:
- Frontmatter: `part: 16`, `chapter: 60`, `difficulty: 3`, `prerequisites: [40, 59]`, a one-sentence `summary`. Link chapter 40, and chapters 58 and 59 if they are merged (otherwise name them by title). Every sentence about another chapter must be true of the merged site.
- The six sections in the template order with `section-tag` headings, 1,500–3,000 words of prose, 2–3 `Quiz` questions, with every symbol in quiz strings written as KaTeX math, never as Unicode letters.
- Cover the Goals and the Key math of the chapter's curriculum entry, with no step skipped: covered interest parity as a no-arbitrage condition and the quote convention; the forward premium and the cross-currency basis, exact and in logs (the curriculum's form equals eq. (4) once $\rho = \tfrac1n(f - s)$); the round trip and its cash flows for a negative basis; why the textbook Libor basis was near zero before 2007 and not after (Table 1, as theirs); the balance-sheet cost of the trade (the leverage-ratio arithmetic of pdf p. 27, the risk-weighted charge of pdf p. 29) and the profit net of it; why contracts that cross a quarter end carry a larger basis, and the quarter-end regression on the seeded panel beside the paper's results, as theirs; the link to chapter 59's limits to arbitrage. Write the curriculum's symbols in those of §3 and report each replacement. Never send the reader to "the curriculum" or "the style guide"; say in the prose what the reader needs.
- "Recap & next up" ends Part XVI: a short bridge that recaps what chapters 58–60 showed (each sentence true of the merged site) and one sentence that leads to Part XVII, naming chapter 61, "Demand systems", by title only.
- Every number in the prose is read from library output on a named seed or input, never typed from memory. Add `tests/chapter60-numbers.test.ts` that recomputes each one, as `tests/chapter55-numbers.test.ts` does, and list each number with its test in the outcome.

Widget (in `src/components/plots/`), computing only through `cip.ts`:
- `CIPArbitrage`: the round trip through the spot and forward markets as four labelled cash-flow arrows at dates 0 and $n$, in dollars and in the foreign currency, with the profit per dollar of notional; sliders for the dollar rate, the foreign rate, the basis and the balance-sheet cost (as a leverage ratio times a required return on equity), a `Segmented` for the tenor (one week, one month, three months) and a `Select` for a trade date near a quarter end, which says whether the contract crosses it. The readout names the forward premium, the basis, the gross profit, the balance-sheet cost and the net profit, one quantity per row, and says whether a bank would trade.
It follows style guide §5: shared frames and controls, `client:visible`, colour by CSS variable (do not let colour be the only cue between inflows and outflows), `aria-label`, keyboard use, 360px layout (break wide display math so it fits a 375px phone, and keep each readout line short enough not to wrap at 360px), `prefers-reduced-motion`. In `options={[...]}` strings, double every backslash. Use plain `<details>`, not `<Details>` (issue #83). If you animate with `useTweened`, guard against issue #120 as chapter 50's `BayesUpdater` does. Readout rows name what they count. The click-through script drives controls in order and clicks disabled buttons (issue #166): keep every control mounted and enabled, and order them so it reaches all of them.

Out of scope: other chapters (link back, do not edit them), edits to `docs/CURRICULUM.md` (report mismatches in the outcome), changes to shared code. A symbol the chapter needs that §3 lacks goes into the Part XVI table of `docs/STYLE_GUIDE.md` §3 in this PR, with the clash it avoids (rebase first and keep every row); where the curriculum's Key math and §3 disagree, follow §3 and report the mismatch. If a library defect blocks you, report it in the outcome and stop with `Goal-Blocked` rather than patch the library. Use the colour tokens in `src/styles/theme.css` and the macros in `src/lib/katexMacros.ts`.

Where jobs run: build, tests, screenshots and click-through run on the MacBook on seeded simulations; nothing reads CRSP, option or tick data.

## Acceptance


- `npm test` and `npm run build` pass; `astro check` reports 0 errors, 0 warnings.
- `npm run screenshots -- 60-cip-violations-and-capital-regulation` passes in both themes at desktop and phone size, and you inspected the images.
- `npm run clickthrough -- 60-cip-violations-and-capital-regulation` passes and reports every widget of the chapter.
- The six `section-tag` headings are in template order.
- No hex colour in the chapter or its widget.
- `CIPArbitrage` and the prose numbers compute through `cip.ts`, and the panel is seeded through `src/lib/math/rng.ts`.
- The outcome holds a voice review (one line of the chapter for each rule of `docs/STYLE_GUIDE.md` §1) and a table of every number in the prose with its test.
- The prose is 1,500–3,000 words (give the command).
- `git ls-files | grep -ciE '\.pdf$|^source/'` prints 0 (exit 1 is accepted under DEC-002).

## Verify


npm ci
npm test
npm run build
npm run screenshots -- 60-cip-violations-and-capital-regulation
npm run clickthrough -- 60-cip-violations-and-capital-regulation
grep -n 'section-tag' src/content/chapters/60-cip-violations-and-capital-regulation.mdx
git diff --name-only origin/main -- 'src/components/plots/*.tsx' src/content/chapters/60-cip-violations-and-capital-regulation.mdx | xargs grep -nE '#[0-9a-fA-F]{3,8}\b' || echo "no hex colours"
git ls-files | grep -ciE '\.pdf$|^source/'

The last command prints 0 and exits 1; that is accepted under DEC-002 when the printed count is exactly 0.
