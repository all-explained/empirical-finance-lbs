---
id: TASK-221
title: 'Chapter 63: Belief overreaction and the stock market'
milestone: M-19
state: approved
depends_on: [TASK-215]
delivery: pr
---

## Why


SC-7 and M-19. The chapter links the overreaction of long-term growth forecasts to two old puzzles: prices move more than dividends justify, and high valuations predict low returns. With required returns held constant, beliefs that overreact to news do both. This chapter follows the pattern of the Part I to Part XVI chapters.

## Scope


Write chapter 63 of `docs/CURRICULUM.md`, "Belief overreaction and the stock market", as `src/content/chapters/63-belief-overreaction-and-the-stock-market.mdx`, with its widget. Read first: the chapter's entry in `docs/CURRICULUM.md`, all of `docs/STYLE_GUIDE.md` (with the Part XVII table of §3), the finished chapters `src/content/chapters/10-campbell-shiller-decomposition.mdx`, `src/content/chapters/11-cash-flow-and-discount-rate-news.mdx` and `src/content/chapters/54-experience-expectations-and-overreaction.mdx`, and the code named below: `src/lib/finance/beliefOverreaction.ts` (from the library task), `src/lib/finance/presentValue.ts` and `src/lib/finance/expectations.ts`. Check each file name with `ls src/content/chapters/` before you link it.

Reading. Open `/Users/jesusvillotamiranda/GitHub/empirical-finance-lbs/source/papers/BordaloEtAl2024.pdf` (working paper; cite the 2024 *Journal of Political Economy* article) and name the pdf page for any fact you take from it; the library's doc comments list the pages. Cite readings in the short form. Explain ideas in your own words; never copy text, figures or tables, and never copy from the LBS outline. State no fact or number as taken from a reading you have not opened. A number in the prose that comes from our data or simulations is read from library output, never from a paper; the paper's estimates are named as theirs.

Data. `shiller-monthly`, loaded through the existing series hook (`useSeriesData`), and seeded simulations; write no new loading code. Say once in the prose that the paper's long-term forecasts come from analysts (I/B/E/S), which are licensed, so the chapter's forecasts are seeded.

Chapter:
- Frontmatter: `part: 17`, `chapter: 63`, `difficulty: 3`, `prerequisites: [10, 54]`, a one-sentence `summary`. Link chapters 10, 11 and 54, and chapter 62 if it is merged (otherwise name it by title). Every sentence about another chapter must be true of the merged site. Name later Part XVII chapters only in "Recap & next up", by title.
- The six sections in the template order with `section-tag` headings, 1,500–3,000 words of prose, 2–3 `Quiz` questions, with every symbol in quiz strings written as KaTeX math, never as Unicode letters.
- Cover the Goals and the Key math of the chapter's curriculum entry, with no step skipped: Shiller's excess volatility on our data (the ex-post rational price against the actual one); the Campbell–Shiller identity of chapter 10 with subjective expectations and constant required returns, and why only beliefs about growth then move the price; the model of beliefs as rational forecasts plus a persistent distortion that grows with news, and what overreaction ($\theta > 0$) and underreaction mean; the forecast-error regression on the revision and the lagged forecast (Proposition 1), and the return regression it implies (Proposition 2), with the seeded results beside the paper's Tables 2 and 5 (named as theirs); how this differs from chapter 54's diagnostic forecasters and from time-varying required returns. Write the curriculum's symbols in those of §3 and report each replacement (the paper's $\alpha$, $k$ and $g$ against §3's $\rho$, $\kappa$ and $\Delta d$). Never send the reader to "the curriculum" or "the style guide"; say in the prose what the reader needs.
- Every number in the prose is read from library output on a named seed or sample, never typed from memory. Add `tests/chapter63-numbers.test.ts` that recomputes each one, as `tests/chapter59-numbers.test.ts` does, and list each number with its test in the outcome.

Widget (in `src/components/plots/`), computing only through `beliefOverreaction.ts`:
- `OverreactionSim`: seeded fundamentals, forecasts and prices. Views by `Segmented`: "Paths" (fundamentals, the rational and the distorted long-term forecast, and the log price under each) and "Regressions" (the scatter of five-year returns on the forecast revision, with the fitted line). Controls: a slider for $\theta$ (overreaction, with zero marked as rational), a slider for the distortion's persistence $\rho$ (kept below $\mu$), and `Button`s to play (respecting `prefers-reduced-motion`) and draw a new seed. The readout names the year, the forecast error, the regression slope, its $R^2$ and the ratio of price volatility to its rational level, one quantity per row.
It follows style guide §5: shared frames and controls, `client:visible`, colour by CSS variable (do not let colour be the only cue between rational and distorted paths), `aria-label`, keyboard use, 360px layout (break wide display math so it fits a 375px phone, and keep each readout line short enough not to wrap at 360px), `prefers-reduced-motion`. In `options={[...]}` strings, double every backslash. Use plain `<details>`, not `<Details>` (issue #83). If you animate with `useTweened`, guard against issue #120 as chapter 50's `BayesUpdater` does. Readout rows name what they count. The click-through script drives controls in order and clicks disabled buttons (issue #166): keep every control mounted and enabled in every view, and order them so it reaches all of them, as chapter 50's outcome describes.

Out of scope: other chapters (link back, do not edit them), edits to `docs/CURRICULUM.md` (report mismatches in the outcome), changes to shared code. A symbol the chapter needs that §3 lacks goes into the Part XVII table of `docs/STYLE_GUIDE.md` §3 in this PR, with the clash it avoids (rebase first and keep every row); where the curriculum's Key math and §3 disagree, follow §3 and report the mismatch. If a library defect blocks you, report it in the outcome and stop with `Goal-Blocked` rather than patch the library. Use the colour tokens in `src/styles/theme.css` and the macros in `src/lib/katexMacros.ts`.

Where jobs run: build, tests, screenshots and click-through run on the MacBook on a committed aggregate series and seeded simulations; nothing reads CRSP, option or tick data.

## Acceptance


- `npm test` and `npm run build` pass; `astro check` reports 0 errors, 0 warnings.
- `npm run screenshots -- 63-belief-overreaction-and-the-stock-market` passes in both themes at desktop and phone size, and you inspected the images.
- `npm run clickthrough -- 63-belief-overreaction-and-the-stock-market` passes and reports every widget of the chapter.
- The six `section-tag` headings are in template order.
- No hex colour in the chapter or its widget.
- `OverreactionSim` and the prose numbers compute through `beliefOverreaction.ts`, and every simulation is seeded through `src/lib/math/rng.ts`.
- The outcome holds a voice review (one line of the chapter for each rule of `docs/STYLE_GUIDE.md` §1) and a table of every number in the prose with its test.
- The prose is 1,500–3,000 words (give the command).
- `git ls-files | grep -ciE '\.pdf$|^source/'` prints 0 (exit 1 is accepted under DEC-002).

## Verify


npm ci
npm test
npm run build
npm run screenshots -- 63-belief-overreaction-and-the-stock-market
npm run clickthrough -- 63-belief-overreaction-and-the-stock-market
grep -n 'section-tag' src/content/chapters/63-belief-overreaction-and-the-stock-market.mdx
git diff --name-only origin/main -- 'src/components/plots/*.tsx' src/content/chapters/63-belief-overreaction-and-the-stock-market.mdx | xargs grep -nE '#[0-9a-fA-F]{3,8}\b' || echo "no hex colours"
git ls-files | grep -ciE '\.pdf$|^source/'

The last command prints 0 and exits 1; that is accepted under DEC-002 when the printed count is exactly 0.
