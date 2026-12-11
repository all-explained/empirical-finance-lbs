---
id: TASK-192
title: 'Chapter 52: Learning about consumption dynamics'
milestone: M-16
state: approved
depends_on: [TASK-186]
delivery: pr
---

## Why


SC-7 and M-16. When investors learn the parameters of consumption growth, each revision of their beliefs about long-run growth moves prices. With recursive preferences these revisions act like long-run risk, and in the postwar sample they raised realised returns above the premium investors expected. The chapter shows the learning on our data, the link between revisions and stock returns, and the gap between realised and expected premia. This chapter follows the pattern of the Part I to Part XIII chapters.

## Scope


Write chapter 52 of `docs/CURRICULUM.md`, "Learning about consumption dynamics", as `src/content/chapters/52-learning-about-consumption-dynamics.mdx`, with its widget. Read first: the chapter's entry in `docs/CURRICULUM.md`, all of `docs/STYLE_GUIDE.md` (with the Part XIV table of §3), `docs/DATA.md`, the finished chapters `src/content/chapters/35-equity-premium-and-risk-free-rate-puzzles.mdx`, `src/content/chapters/36-measuring-consumption.mdx`, `src/content/chapters/38-long-run-risk.mdx` (`LongRunRisk`), chapter 50 if it is merged, and the code named below: `src/lib/finance/consumptionLearning.ts` (from the library task), `src/components/plots/consumptionSample.ts` (`useConsumptionData`) and `src/components/plots/longRunRiskSample.ts`. Check each file name with `ls src/content/chapters/` before you link it.

Readings. Open `/Users/jesusvillotamiranda/GitHub/empirical-finance-lbs/source/papers/JohannesLochstoerMou2016.pdf` (working paper of 9 February 2011; cite the 2016 *Journal of Finance* article and name working-paper pdf pages) and `/Users/jesusvillotamiranda/GitHub/empirical-finance-lbs/source/papers/AdamNagel2022.pdf` (NBER working paper; cite the 2023 Handbook chapter), and name the page for any number or fact you take from them; the library's doc comments list the pages. Cite readings in the short form. Explain ideas in your own words; never copy text, figures or tables, and never copy from the LBS outline. State no fact or number as taken from a reading you have not opened. A number in the prose that comes from our data or simulations is read from library output, never from a paper; JLM's numbers are theirs and are marked so.

Data. `fred-cay-quarterly`, `fred-consumption-annual` and `goyal-welch-monthly` through `useConsumptionData` of `consumptionSample.ts` (extend it there if a series is missing; write no second loader), and seeded simulations from `consumptionLearning.ts`. The curriculum's data line names `fred-consumption-quarterly`, which starts in 2007 (issue #112): report the switch in the outcome.

Chapter:
- Frontmatter: `part: 14`, `chapter: 52`, `difficulty: 3`, `prerequisites: [38, 50]`, a one-sentence `summary`. Link chapters 35, 36 and 38, and chapter 50 if it is merged when you finish; otherwise name it by title and say so in the outcome. Every sentence about another chapter must be true of the merged site.
- The six sections in the template order with `section-tag` headings, 1,500–3,000 words of prose, 2–3 `Quiz` questions, with every symbol in quiz strings written as KaTeX math, never as Unicode letters.
- Cover the Goals and the Key math of the chapter's curriculum entry, with no step skipped: consumption growth with unknown parameters, JLM's regime model and the simpler persistent-growth model the widget learns (say plainly which one each number comes from); parameter learning against state learning, and the fixed-parameter benchmark; quarterly updating of the posterior for the mean and persistence on our data; why, with Epstein–Zin preferences and $\psi > 1$, an upward revision of long-run growth raises prices now, so revisions act like long-run risk (tie this to Chapter 38's state $x_t$); the regression of excess returns on revisions, on our data, set next to JLM's Table 1, marked as theirs; anticipated utility, why it does not price parameter uncertainty, and the gap between the realised and the ex-ante premium in our sample and in JLM's Table 3, marked as theirs; and the library's priced-learning premium as a stated derivation. Say plainly what learning explains and what it does not. Write the curriculum's symbols in those of §3 and report each replacement. Never send the reader to "the curriculum" or "the style guide".
- Every number in the prose is read from library output on the committed data or a named seed, never typed from memory. Add `tests/chapter52-numbers.test.ts` that recomputes each one, and list each number with its test in the outcome.

Widget (in `src/components/plots/`), computing only through `consumptionLearning.ts`:
- `BeliefRevision`: consumption growth over time (seeded by default, or our data by `Segmented`), the posterior mean and band for mean growth and for persistence, and a third panel with the realised minus ex-ante premium that the revisions create; a `Select` for the prior (historical, look-ahead, fixed parameters), a `Slider` for the quarter shown (with step and play `Button`s respecting `prefers-reduced-motion`) and a `Button` for a new seed. The readout names the quarter, the posterior means of mean growth and persistence, the latest revision and the cumulative realised-minus-expected return, one quantity per row.
It follows style guide §5: shared frames and controls, `client:visible`, colour by CSS variable, `aria-label`, keyboard use, 360px layout (break wide display math so it fits a 375px phone, and keep each readout line short enough not to wrap at 360px), `prefers-reduced-motion`. In `options={[...]}` strings, double every backslash. Use plain `<details>`, not `<Details>` (issue #83). If you animate with `useTweened`, guard against issue #120 as the power-utility view of `HJBound` does, until that issue is fixed. Readout rows name what they count.

Out of scope: other chapters (link back, do not edit them), edits to `docs/CURRICULUM.md` (report mismatches in the outcome), changes to shared code other than `consumptionSample.ts`'s loading. A symbol the chapter needs that §3 lacks goes into the Part XIV table of `docs/STYLE_GUIDE.md` §3 in this PR, with the clash it avoids (rebase first and keep every row); where the curriculum's Key math and §3 disagree, follow §3 and report the mismatch. If a library defect blocks you, report it in the outcome and stop with `Goal-Blocked` rather than patch the library. Use the colour tokens in `src/styles/theme.css` and the macros in `src/lib/katexMacros.ts`.

Where jobs run: build, tests, screenshots and click-through run on the MacBook on seeded simulations and committed files; nothing reads CRSP, option or tick data.

## Acceptance


- `npm test` and `npm run build` pass; `astro check` reports 0 errors, 0 warnings.
- `npm run screenshots -- 52-learning-about-consumption-dynamics` passes in both themes at desktop and phone size, and you inspected the images.
- `npm run clickthrough -- 52-learning-about-consumption-dynamics` passes and reports every widget of the chapter.
- The six `section-tag` headings are in template order.
- No hex colour in the chapter or its widget.
- `BeliefRevision` and the prose numbers use seeded simulations and the committed data through `useConsumptionData`.
- The outcome holds a voice review (one line of the chapter for each rule of `docs/STYLE_GUIDE.md` §1) and a table of every number in the prose with its test.
- The prose is 1,500–3,000 words (give the command).
- `git ls-files | grep -ciE '\.pdf$|^source/'` prints 0 (exit 1 is accepted under DEC-002).

## Verify


npm ci
npm test
npm run build
npm run screenshots -- 52-learning-about-consumption-dynamics
npm run clickthrough -- 52-learning-about-consumption-dynamics
grep -n 'section-tag' src/content/chapters/52-learning-about-consumption-dynamics.mdx
git diff --name-only origin/main -- 'src/components/plots/*.tsx' src/content/chapters/52-learning-about-consumption-dynamics.mdx | xargs grep -nE '#[0-9a-fA-F]{3,8}\b' || echo "no hex colours"
git ls-files | grep -ciE '\.pdf$|^source/'

The last command prints 0 and exits 1; that is accepted under DEC-002 when the printed count is exactly 0.
