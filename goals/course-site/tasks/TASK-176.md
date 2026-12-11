---
id: TASK-176
title: 'Chapter 48: Horizon dependence'
milestone: M-15
state: approved
depends_on: [TASK-173]
delivery: pr
---

## Why


SC-7 and M-15. Entropy per period must change little with the horizon, because the average yield curve is nearly flat next to the equity premium. The chapter measures that in our data, derives it for a loglinear SDF, and uses it to test habit, long-run-risk and jump models: each must be dispersed enough to pass the entropy bound and persistent in just the right way. This chapter follows the pattern of the Part I to Part XII chapters.

## Scope


Write chapter 48 of `docs/CURRICULUM.md`, "Horizon dependence", as `src/content/chapters/48-horizon-dependence.mdx`, with its widget. Read first: the chapter's entry in `docs/CURRICULUM.md`, all of `docs/STYLE_GUIDE.md` (with the Part XIII table of §3), `docs/DATA.md`, the finished chapters `src/content/chapters/05-persistence-ar1-and-var.mdx`, `src/content/chapters/37-internal-and-external-habits.mdx`, `src/content/chapters/38-long-run-risk.mdx`, `src/content/chapters/39-rare-disasters-and-jump-risk.mdx`, `src/content/chapters/40-yields-forwards-and-bond-returns.mdx`, chapter 47 if it is merged, and the code named below: `src/lib/finance/horizonDependence.ts` and `src/lib/finance/entropy.ts` (from the library tasks) and `src/components/plots/seriesSample.ts` (`useSeriesData`). Check each file name with `ls src/content/chapters/` before you link it.

Readings. Open `/Users/jesusvillotamiranda/GitHub/empirical-finance-lbs/source/papers/BackusChernovZin2014.pdf` (working paper of 11 July 2011; cite the 2014 *Journal of Finance* article and name working-paper pdf pages) and name the page for any number or fact you take from it; the library's doc comments list the pages of the definitions, the moving-average SDF, the models and Tables 2–4. The working paper says "time dependence"; use the curriculum's "horizon dependence" and say once, in a footnote or `<details>`, that the paper's draft uses the other name. Cite readings in the short form. Explain ideas in your own words; never copy text, figures or tables, and never copy from the LBS outline. State no fact or number as taken from a reading you have not opened. A number in the prose that comes from our data or the models is read from library output, never from a paper.

Data. `gsw-svensson-parameters` (for $H(n)$) and `ff3-monthly` with `ff25-size-bm-monthly` (for the entropy bound line), loaded through one hook in `src/components/plots/horizonSample.ts` built on `useSeriesData`; write no other loading code. The curriculum's data line names `gsw-zero-coupon`, which has no yield under one year; report in the outcome which dataset the chapter uses and why.

Chapter:
- Frontmatter: `part: 13`, `chapter: 48`, `difficulty: 3`, `prerequisites: [37, 38, 47]`, a one-sentence `summary`. Link chapters 5, 37, 38, 39 and 40, and chapter 47 if it is merged when you finish; otherwise name it by title and say so in the outcome. Every sentence about another chapter must be true of the merged site; name chapter 49, "Dividend strips and the equity term structure", only in "Recap & next up" by title.
- The six sections in the template order with `section-tag` headings, 1,500–3,000 words of prose, 2–3 `Quiz` questions, with every symbol in quiz strings written as KaTeX math, never as Unicode letters.
- Cover the Goals and the Key math of the chapter's curriculum entry, with no step skipped: multiperiod entropy and entropy per period $I(n)$; why $H(n) = -\mathbb{E}[y^{(n)} - y^{(1)}]$, from bond prices as expectations of the multiperiod SDF; $H(n)$ for a loglinear SDF and why the first coefficient sets entropy while the later ones set horizon dependence; the resulting tension (enough entropy, little horizon dependence) and how each model meets it or fails: power utility, recursive preferences with long-run risk, ratio and difference habits, Campbell–Cochrane (zero by construction: say why), and jumps (entropy from higher cumulants with little horizon dependence). Put numbers on our data at 12, 60 and 120 months for both presets, set the models' values next to Backus, Chernov & Zin's Tables 2–4, marked as theirs, and say plainly that our yields are nominal while the models price real bonds.
- Every number in the prose is read from library output on the committed data or the model presets, never typed from memory. Add `tests/chapter48-numbers.test.ts` that recomputes each one, as `tests/chapter43-numbers.test.ts` does, and list each number with its test in the outcome.

Widget (in `src/components/plots/`), computing only through `horizonDependence.ts` and `entropy.ts`:
- `HorizonDependence`: $H(n)$ from 1 to 120 months for the data (points with Newey–West bands) and for the chosen model (a line), with the ±0.001 band at 60 months; a `Select` for the model (power utility, long-run risk, ratio habit, difference habit, Campbell–Cochrane, jumps); a `Slider` for that model's persistence; and a small second panel or readout with the model's one-period entropy against the entropy bound from `entropy.ts`. The readout names the model, its entropy, $H(60)$, and whether it passes each test. Do not let colour be the only cue between data and model.
It follows style guide §5: shared frames and controls, `client:visible`, colour by CSS variable, `aria-label`, keyboard use, 360px layout (break wide display math so it fits a 375px phone, and keep each readout line short enough not to wrap at 360px), `prefers-reduced-motion`. In `options={[...]}` strings, double every backslash. Use plain `<details>`, not `<Details>` (issue #83). If you animate with `useTweened`, guard against issue #120 as the power-utility view of `HJBound` does, until that issue is fixed.

Out of scope: other chapters (link back, do not edit them), edits to `docs/CURRICULUM.md` (report mismatches in the outcome), changes to shared code other than the `horizonSample.ts` hook. A symbol the chapter needs that §3 lacks goes into the Part XIII table of `docs/STYLE_GUIDE.md` §3 in this PR, with the clash it avoids (rebase first and keep every row); where the curriculum's Key math and §3 disagree, follow §3 and report the mismatch. If a library defect blocks you, report it in the outcome and stop with `Goal-Blocked` rather than patch the library. Use the colour tokens in `src/styles/theme.css` and the macros in `src/lib/katexMacros.ts`.

Where jobs run: build, tests, screenshots and click-through run on the MacBook on committed files and closed-form models; nothing reads CRSP, option or tick data.

## Acceptance


- `npm test` and `npm run build` pass; `astro check` reports 0 errors, 0 warnings.
- `npm run screenshots -- 48-horizon-dependence` passes in both themes at desktop and phone size, and you inspected the images.
- `npm run clickthrough -- 48-horizon-dependence` passes and reports every widget of the chapter.
- The six `section-tag` headings are in template order.
- No hex colour in the chapter or its widget.
- `HorizonDependence` and the prose numbers use the committed data through `horizonSample.ts` and the model presets of `horizonDependence.ts`.
- The outcome holds a voice review (one line of the chapter for each rule of `docs/STYLE_GUIDE.md` §1) and a table of every number in the prose with its test.
- The prose is 1,500–3,000 words (give the command).
- `git ls-files | grep -ciE '\.pdf$|^source/'` prints 0 (exit 1 is accepted under DEC-002).

## Verify


npm ci
npm test
npm run build
npm run screenshots -- 48-horizon-dependence
npm run clickthrough -- 48-horizon-dependence
grep -n 'section-tag' src/content/chapters/48-horizon-dependence.mdx
git diff --name-only origin/main -- 'src/components/plots/*.tsx' src/content/chapters/48-horizon-dependence.mdx | xargs grep -nE '#[0-9a-fA-F]{3,8}\b' || echo "no hex colours"
git ls-files | grep -ciE '\.pdf$|^source/'

The last command prints 0 and exits 1; that is accepted under DEC-002 when the printed count is exactly 0.
