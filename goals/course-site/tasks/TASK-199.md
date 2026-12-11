---
id: TASK-199
title: 'Chapter 55: Mutual funds in equilibrium'
milestone: M-17
state: approved
depends_on: [TASK-196]
delivery: pr
---

## Why


SC-7 and M-17. The chapter opens Part XV. It explains why a skilled manager need not beat the market net of fees: investors learn skill from past returns, money flows to the fund until the expected net excess return is zero, and decreasing returns to scale use up the skill. Flows chase performance, yet returns stay unpredictable. This chapter follows the pattern of the Part I to Part XIV chapters.

## Scope


Write chapter 55 of `docs/CURRICULUM.md`, "Mutual funds in equilibrium", as `src/content/chapters/55-mutual-funds-in-equilibrium.mdx`, with its widget. Read first: the chapter's entry in `docs/CURRICULUM.md`, all of `docs/STYLE_GUIDE.md` (with the Part XIV and Part XV tables of §3), `docs/DATA.md`, the finished chapters `src/content/chapters/16-time-series-tests-and-grs.mdx` and `src/content/chapters/50-bayes-updating-and-priors.mdx`, and the code named below: `src/lib/finance/fundFlows.ts` (from the library task) and `src/lib/stats/bayes.ts`. If chapter 54, "Experience, expectations and overreaction", is merged, read its Recap & next up, which leads into this chapter. Check each file name with `ls src/content/chapters/` before you link it.

Reading. Open `/Users/jesusvillotamiranda/GitHub/empirical-finance-lbs/source/papers/BerkGreen2004.pdf` (working paper; cite the 2004 *Journal of Political Economy* article and name working-paper pdf pages) and name the page for any fact you take from it; the library's doc comments list the pages. Cite readings in the short form. Explain ideas in your own words; never copy text, figures or tables, and never copy from the LBS outline. State no fact or number as taken from a reading you have not opened. A number in the prose that comes from our simulations is read from library output, never from a paper.

Data. Seeded simulations from `fundFlows.ts` only. Mutual fund data is licensed and not supplied; say so once in the prose. Write no loading code.

Chapter:
- Frontmatter: `part: 15`, `chapter: 55`, `difficulty: 2`, `prerequisites: [50]`, a one-sentence `summary`. Link chapters 16 and 50, and chapter 54 if it is merged. Every sentence about another chapter must be true of the merged site. Name later Part XV chapters only in "Recap & next up", by title.
- The six sections in the template order with `section-tag` headings, 1,500–3,000 words of prose, 2–3 `Quiz` questions, with every symbol in quiz strings written as KaTeX math, never as Unicode letters.
- Cover the Goals and the Key math of the chapter's curriculum entry, with no step skipped: the puzzle (active funds do not beat passive ones net of fees, yet money chases past returns); the active return $\alpha + \epsilon_t$, the fee, and costs that rise faster than size; the competitive-flow condition (expected net excess return zero) and what it implies for fund size, with the quadratic-cost closed form; investors' learning about skill as the normal–normal updating of chapter 50; the flow of funds after a good or bad year and why young funds' flows react more; why returns stay unpredictable although flows chase them; why the manager, not the investor, earns the rent; and survival. Put numbers on Berk & Green's calibration (Table 1, pdf p. 28) through the library: a new fund's size against the minimum, the share of managers whose skill beats the fee (pdf pp. 30–31), the flow after a +10% and a −10% year at ages 2 and 10, and the survival rate after 5 years. The curriculum says net alpha shrinks "to zero"; in the model the expected net alpha is zero at every date and what shrinks is the share run actively and the gap between what investors could earn at a fixed size and what they get. Say this precisely and report the mismatch in the outcome. Write the curriculum's symbols in those of §3 and report each replacement. Never send the reader to "the curriculum" or "the style guide"; say in the prose what the reader needs.
- Every number in the prose is read from library output on a named seed, never typed from memory. Add `tests/chapter55-numbers.test.ts` that recomputes each one, as `tests/chapter50-numbers.test.ts` does, and list each number with its test in the outcome.

Widget (in `src/components/plots/`), computing only through `fundFlows.ts`:
- `BerkGreen`: a seeded fund whose skill investors learn. Views by `Segmented`: "One fund" (years on the x-axis: the true $\alpha$, the posterior mean with its band, the fund's size, and the share run actively; the net return each year, with its running mean near zero, against what investors would earn if the size were frozen) and "Flows" (the percentage flow against last year's return for ages 2, 5, 10 and 20, as Figure 1 of the paper shows, from `expectedFlowByAge`). Controls: a slider for the manager's true skill, sliders or a `Select` for the fee and the prior's standard deviation, `Button`s to step a year, play (respecting `prefers-reduced-motion`) and draw a new seed. The readout names the year, the posterior mean, the size in \$ millions, the share active and the average net return so far, one quantity per row, and says when the fund closes.
It follows style guide §5: shared frames and controls, `client:visible`, colour by CSS variable (do not let colour be the only cue between true skill and the belief), `aria-label`, keyboard use, 360px layout (break wide display math so it fits a 375px phone, and keep each readout line short enough not to wrap at 360px), `prefers-reduced-motion`. In `options={[...]}` strings, double every backslash. Use plain `<details>`, not `<Details>` (issue #83). If you animate with `useTweened`, guard against issue #120 as chapter 50's `BayesUpdater` does. Readout rows name what they count. The click-through script drives controls in order and clicks disabled buttons (issue #166): keep every control mounted and enabled in every view, and order them so it reaches all of them, as chapter 50's outcome describes.

Out of scope: other chapters (link back, do not edit them), edits to `docs/CURRICULUM.md` (report mismatches in the outcome), changes to shared code. A symbol the chapter needs that §3 lacks goes into the Part XV table of `docs/STYLE_GUIDE.md` §3 in this PR, with the clash it avoids (rebase first and keep every row); where the curriculum's Key math and §3 disagree, follow §3 and report the mismatch. If a library defect blocks you, report it in the outcome and stop with `Goal-Blocked` rather than patch the library. Use the colour tokens in `src/styles/theme.css` and the macros in `src/lib/katexMacros.ts`.

Where jobs run: build, tests, screenshots and click-through run on the MacBook on seeded simulations; nothing reads CRSP, option or tick data.

## Acceptance


- `npm test` and `npm run build` pass; `astro check` reports 0 errors, 0 warnings.
- `npm run screenshots -- 55-mutual-funds-in-equilibrium` passes in both themes at desktop and phone size, and you inspected the images.
- `npm run clickthrough -- 55-mutual-funds-in-equilibrium` passes and reports every widget of the chapter.
- The six `section-tag` headings are in template order.
- No hex colour in the chapter or its widget.
- `BerkGreen` and the prose numbers use seeded simulations from `src/lib/math/rng.ts` through `fundFlows.ts`.
- The outcome holds a voice review (one line of the chapter for each rule of `docs/STYLE_GUIDE.md` §1) and a table of every number in the prose with its test.
- The prose is 1,500–3,000 words (give the command).
- `git ls-files | grep -ciE '\.pdf$|^source/'` prints 0 (exit 1 is accepted under DEC-002).

## Verify


npm ci
npm test
npm run build
npm run screenshots -- 55-mutual-funds-in-equilibrium
npm run clickthrough -- 55-mutual-funds-in-equilibrium
grep -n 'section-tag' src/content/chapters/55-mutual-funds-in-equilibrium.mdx
git diff --name-only origin/main -- 'src/components/plots/*.tsx' src/content/chapters/55-mutual-funds-in-equilibrium.mdx | xargs grep -nE '#[0-9a-fA-F]{3,8}\b' || echo "no hex colours"
git ls-files | grep -ciE '\.pdf$|^source/'

The last command prints 0 and exits 1; that is accepted under DEC-002 when the printed count is exactly 0.
