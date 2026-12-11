---
id: TASK-177
title: 'Chapter 49: Dividend strips and the equity term structure'
milestone: M-15
state: approved
depends_on: [TASK-174]
delivery: pr
---

## Why


SC-7 and M-15. The index is a bundle of claims to single dividends. The chapter prices those claims, shows how options give the price of the near ones, compares expected returns on near and distant claims, and shows that the slope turns with the cycle, which a model with one priced risk cannot produce. It closes Part XIII. Strip prices are licensed exchange data, so the widget runs on seeded simulations. This chapter follows the pattern of the Part I to Part XII chapters.

## Scope


Write chapter 49 of `docs/CURRICULUM.md`, "Dividend strips and the equity term structure", as `src/content/chapters/49-dividend-strips-and-the-equity-term-structure.mdx`, with its widget. Read first: the chapter's entry in `docs/CURRICULUM.md`, all of `docs/STYLE_GUIDE.md` (with the Part XIII table of §3), `docs/DATA.md`, the finished chapters `src/content/chapters/10-campbell-shiller-decomposition.mdx`, `src/content/chapters/15-expected-returns-from-option-prices.mdx` (put–call parity and option strips), `src/content/chapters/37-internal-and-external-habits.mdx`, `src/content/chapters/38-long-run-risk.mdx`, `src/content/chapters/40-yields-forwards-and-bond-returns.mdx`, chapters 47 and 48 if they are merged, and the code named below: `src/lib/finance/dividendStrips.ts` (from the library task this task depends on), `src/components/plots/persistenceSample.ts` (`useValuation`) and `src/components/plots/seriesSample.ts`. Check each file name with `ls src/content/chapters/` before you link it.

Readings. Open `/Users/jesusvillotamiranda/GitHub/empirical-finance-lbs/source/papers/VanBinsbergenBrandtKoijen2012.pdf` (NBER working paper 16455; cite the 2012 *American Economic Review* article and name working-paper pdf pages) and `/Users/jesusvillotamiranda/GitHub/empirical-finance-lbs/source/papers/Gormsen2021.pdf` (the 2021 *Journal of Finance* article; name journal pages), and name the page for any number or fact you take from them; the library's doc comments list the pages. Cite readings in the short form. Explain ideas in your own words; never copy text, figures or tables, and never copy from the LBS outline. State no fact or number as taken from a reading you have not opened. A number in the prose that comes from our data or simulations is read from library output, never from a paper; the papers' strip returns are theirs and are marked so.

Data. Seeded simulations from `dividendStrips.ts`, and `shiller-monthly` through `useValuation` of `persistenceSample.ts` for the cycle; write no other loading code. Say in a caption that real strip prices come from licensed option and dividend-futures data that the course does not have, so the strips are simulated, as the "Data wanted later" table of `docs/CURRICULUM.md` records.

Chapter:
- Frontmatter: `part: 13`, `chapter: 49`, `difficulty: 3`, `prerequisites: [10, 40, 47]`, a one-sentence `summary`. Link chapters 10, 15, 37, 38 and 40, and chapters 47 and 48 if they are merged when you finish; otherwise name them by title and say so in the outcome. Every sentence about another chapter must be true of the merged site.
- The six sections in the template order with `section-tag` headings, 1,500–3,000 words of prose, 2–3 `Quiz` questions, with every symbol in quiz strings written as KaTeX math, never as Unicode letters.
- Cover the Goals and the Key math of the chapter's curriculum entry, with no step skipped: the index as the sum of strip prices; put–call parity and the cost-of-carry formula as two ways to price the first strips, and why derivatives on the ex-dividend index make this work; the Lucas benchmark, where every strip earns the same premium; strip returns and yields, and the slope between long and short claims; van Binsbergen, Brandt & Koijen's finding that near claims earned more than the index (Table 1, marked as theirs) against what habit and long-run-risk models imply (pdf pp. 19–21); Gormsen's countercyclical slope, why one priced risk cannot give both a negative average and a countercyclical slope, and how his two priced risks do. Write the curriculum's symbols in those of §3 and report each replacement.
- "Recap & next up" closes Part XIII: a three-line bridge that recaps what chapters 47–49 showed (each sentence true of the merged site) and one sentence that leads to Part XIV, naming chapter 50, "Bayes updating and priors", by title only.
- Every number in the prose is read from library output on the seeded simulations or the committed data, never typed from memory. Add `tests/chapter49-numbers.test.ts` that recomputes each one, as `tests/chapter43-numbers.test.ts` does, and list each number with its test in the outcome.

Widget (in `src/components/plots/`), computing only through `dividendStrips.ts`:
- `DividendStrips`: a stack of strip prices (maturities 1 to 120 months, grouped by year) that sums to the index price–dividend ratio; a second view with the term structure of expected strip returns, split into the dividend-risk and discount-rate-risk premia; a `Select` for the model (Lucas, Gormsen, dividend risk only, discount-rate risk only); a cycle `Slider` that moves the price of discount-rate risk, with the readout naming the implied index $d_t - p_t$ and its percentile in Shiller's history; and a third view, chosen with a `Segmented`, that recovers the first strips from a seeded option chain by put–call parity, with a `Button` for new quote noise. The readout names the maturity under the pointer or the focused bar, its price share of the index, its expected return and the long-minus-short slope.
It follows style guide §5: shared frames and controls, `client:visible`, colour by CSS variable, `aria-label`, keyboard use, 360px layout (break wide display math so it fits a 375px phone, and keep each readout line short enough not to wrap at 360px), `prefers-reduced-motion`. In `options={[...]}` strings, double every backslash. Use plain `<details>`, not `<Details>` (issue #83). If you animate with `useTweened`, guard against issue #120 as the power-utility view of `HJBound` does, until that issue is fixed.

Out of scope: other chapters (link back, do not edit them), edits to `docs/CURRICULUM.md` (report mismatches in the outcome), changes to shared code. A symbol the chapter needs that §3 lacks goes into the Part XIII table of `docs/STYLE_GUIDE.md` §3 in this PR, with the clash it avoids (rebase first and keep every row); where the curriculum's Key math and §3 disagree, follow §3 and report the mismatch. If a library defect blocks you, report it in the outcome and stop with `Goal-Blocked` rather than patch the library. Use the colour tokens in `src/styles/theme.css` and the macros in `src/lib/katexMacros.ts`.

Where jobs run: build, tests, screenshots and click-through run on the MacBook on seeded simulations and committed files; nothing reads CRSP, option or tick data.

## Acceptance


- `npm test` and `npm run build` pass; `astro check` reports 0 errors, 0 warnings.
- `npm run screenshots -- 49-dividend-strips-and-the-equity-term-structure` passes in both themes at desktop and phone size, and you inspected the images.
- `npm run clickthrough -- 49-dividend-strips-and-the-equity-term-structure` passes and reports every widget of the chapter.
- The six `section-tag` headings are in template order.
- No hex colour in the chapter or its widget.
- `DividendStrips` and the prose numbers use seeded simulations from `src/lib/math/rng.ts` and the committed `shiller-monthly` through `useValuation`.
- "Recap & next up" holds the Part XIII bridge and names chapter 50 by title only.
- The outcome holds a voice review (one line of the chapter for each rule of `docs/STYLE_GUIDE.md` §1) and a table of every number in the prose with its test.
- The prose is 1,500–3,000 words (give the command).
- `git ls-files | grep -ciE '\.pdf$|^source/'` prints 0 (exit 1 is accepted under DEC-002).

## Verify


npm ci
npm test
npm run build
npm run screenshots -- 49-dividend-strips-and-the-equity-term-structure
npm run clickthrough -- 49-dividend-strips-and-the-equity-term-structure
grep -n 'section-tag' src/content/chapters/49-dividend-strips-and-the-equity-term-structure.mdx
git diff --name-only origin/main -- 'src/components/plots/*.tsx' src/content/chapters/49-dividend-strips-and-the-equity-term-structure.mdx | xargs grep -nE '#[0-9a-fA-F]{3,8}\b' || echo "no hex colours"
git ls-files | grep -ciE '\.pdf$|^source/'

The last command prints 0 and exits 1; that is accepted under DEC-002 when the printed count is exactly 0.
