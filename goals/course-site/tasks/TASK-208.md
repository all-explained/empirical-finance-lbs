---
id: TASK-208
title: 'Chapter 58: Intermediary asset pricing'
milestone: M-18
state: approved
depends_on: [TASK-204, TASK-205]
delivery: pr
---

## Why


SC-7 and M-18. The chapter opens Part XVI. It prices assets with the marginal value of wealth of financial intermediaries rather than households: in He & Krishnamurthy's economy risk premia rise steeply once intermediaries' capital is scarce, and in the data the broker-dealer leverage factor and the primary-dealer capital ratio factor price the cross-section. This chapter follows the pattern of the Part I to Part XV chapters.

## Scope


Write chapter 58 of `docs/CURRICULUM.md`, "Intermediary asset pricing", as `src/content/chapters/58-intermediary-asset-pricing.mdx`, with its widget and an `SMLPlot` preset. Read first: the chapter's entry in `docs/CURRICULUM.md`, all of `docs/STYLE_GUIDE.md` (with the Part XVI table of §3), `docs/DATA.md` (the three rows the data task added), the finished chapters `src/content/chapters/07-mean-variance-and-the-capm.mdx`, `src/content/chapters/17-cross-sectional-regressions-and-fama-macbeth.mdx`, `src/content/chapters/26-gmm-for-asset-pricing-models.mdx` and `src/content/chapters/37-internal-and-external-habits.mdx`, and the code named below: `src/lib/finance/intermediaryModel.ts` and `src/lib/finance/intermediaryFactors.ts` (from the library tasks), `src/components/plots/SMLPlot.tsx` and `src/components/plots/capmSample.ts`. If chapter 57, "Agency, benchmarking and indexing", is merged, read its Recap & next up, which leads into this chapter. Check each file name with `ls src/content/chapters/` before you link it.

Reading. Open `/Users/jesusvillotamiranda/GitHub/empirical-finance-lbs/source/papers/HeKrishnamurthy2013.pdf` (working paper; cite the 2013 *American Economic Review* article), `/Users/jesusvillotamiranda/GitHub/empirical-finance-lbs/source/papers/AdrianEtulaMuir2014.pdf` (staff report; cite the 2014 *Journal of Finance* article) and `/Users/jesusvillotamiranda/GitHub/empirical-finance-lbs/source/papers/HeKellyManela2018.pdf` (working paper; cite the 2017 *Journal of Financial Economics* article) and name the pdf page for any fact you take from them; the libraries' doc comments list the pages. Cite readings in the short form. Explain ideas in your own words; never copy text, figures or tables, and never copy from the LBS outline. State no fact or number as taken from a reading you have not opened. A number in the prose that comes from our data or simulations is read from library output, never from a paper; the papers' estimates are named as theirs.

Data. `ff25-size-bm-monthly`, `ff3-monthly`, `gsw-svensson-parameters`, `fred-broker-dealer-quarterly`, `hkm-capital-quarterly` and `hkm-capital-monthly`, loaded through the existing series hook (`useSeriesData`); write no new loading code. Say once in the prose that the capital ratio comes from He, Kelly & Manela's posted series, used for non-commercial teaching, and that today's Financial Accounts differ from the vintage Adrian, Etula & Muir used.

Chapter:
- Frontmatter: `part: 16`, `chapter: 58`, `difficulty: 3`, `prerequisites: [17, 26]`, a one-sentence `summary`. Link chapters 7, 17, 26 and 37, and chapter 57 if it is merged (otherwise name it by title). Every sentence about another chapter must be true of the merged site. Name later Part XVI chapters only in "Recap & next up", by title.
- The six sections in the template order with `section-tag` headings, 1,500–3,000 words of prose, 2–3 `Quiz` questions, with every symbol in quiz strings written as KaTeX math, never as Unicode letters.
- Cover the Goals and the Key math of the chapter's curriculum entry, with no step skipped: why a household SDF fails in markets that intermediaries dominate; He & Krishnamurthy's economy (households invest only through intermediaries, the equity constraint $H_t \le m w_t$, the specialist as the marginal investor) and why the premium is flat when capital is plentiful and rises steeply once the constraint binds, with the approximation $\gamma(\alpha^I)^2\sigma_R^2$ as the intuition; the cut-off share and Table 3's region averages through the library; an SDF linear in an intermediary factor and the two-pass test of chapter 17; Adrian, Etula & Muir's leverage factor and He, Kelly & Manela's capital ratio factor, how each is built, and why their signs disagree (pro-cyclical book leverage of broker-dealers against counter-cyclical market leverage of their holding companies, HKM pdf p. 6); the test results on the 25 portfolios and on Treasury portfolios beside the papers' (each named as theirs), with the $R^2$ interval of chapter 28 and why a non-traded factor's price of risk looks large (AEM pdf p. 20). He, Kelly & Manela test seven asset classes; say that only equities and Treasuries are tested here and why (the other test portfolios include licensed data). Write the curriculum's symbols in those of §3 and report each replacement (the curriculum's $m_{t+1} = a - b\,\Delta\log\text{Lev}_{t+1}$ against §3's $M_{t+1}$). Never send the reader to "the curriculum" or "the style guide"; say in the prose what the reader needs.
- Every number in the prose is read from library output on a named seed or sample, never typed from memory. Add `tests/chapter58-numbers.test.ts` that recomputes each one, as `tests/chapter55-numbers.test.ts` does, and list each number with its test in the outcome.

Widgets (in `src/components/plots/`), computing only through the two libraries:
- `IntermediaryModel`: the He–Krishnamurthy economy. Views by `Segmented`: "Premium" (the risk premium and the Sharpe ratio against the capital share $w/P$, with the cut-off marked and the approximation drawn dashed) and "Shock" (a seeded path after a loss to intermediary equity: the capital share, the premium and the constrained region over time). Controls: a slider for the size of the equity loss, a slider for the multiplier $m$ (re-solving the model; keep it fast enough, or precompute a grid in the library and say so), `Button`s to play (respecting `prefers-reduced-motion`) and draw a new seed. The readout names the capital share, whether the constraint binds, the premium and the Sharpe ratio, one quantity per row.
- `SMLPlot` preset: add an optional prop (for example a capital-ratio beta mode) that plots average excess returns of the 25 portfolios against their betas on the capital ratio factor, with the fitted line from `intermediaryFactors.ts`. Its default must leave chapters 7 and 17 exactly as they are; run their screenshots and click-through too.
Both follow style guide §5: shared frames and controls, `client:visible`, colour by CSS variable (do not let colour be the only cue between the constrained and unconstrained regions), `aria-label`, keyboard use, 360px layout (break wide display math so it fits a 375px phone, and keep each readout line short enough not to wrap at 360px), `prefers-reduced-motion`. In `options={[...]}` strings, double every backslash. Use plain `<details>`, not `<Details>` (issue #83). If you animate with `useTweened`, guard against issue #120 as chapter 50's `BayesUpdater` does. Readout rows name what they count. The click-through script drives controls in order and clicks disabled buttons (issue #166): keep every control mounted and enabled in every view, and order them so it reaches all of them, as chapter 50's outcome describes.

Out of scope: other chapters (link back, do not edit them), edits to `docs/CURRICULUM.md` (report mismatches in the outcome), changes to shared code other than the `SMLPlot` preset. A symbol the chapter needs that §3 lacks goes into the Part XVI table of `docs/STYLE_GUIDE.md` §3 in this PR, with the clash it avoids (rebase first and keep every row); where the curriculum's Key math and §3 disagree, follow §3 and report the mismatch. If a library defect blocks you, report it in the outcome and stop with `Goal-Blocked` rather than patch the library. Use the colour tokens in `src/styles/theme.css` and the macros in `src/lib/katexMacros.ts`.

Where jobs run: build, tests, screenshots and click-through run on the MacBook on committed aggregate series and seeded simulations; nothing reads CRSP, option or tick data.

## Acceptance


- `npm test` and `npm run build` pass; `astro check` reports 0 errors, 0 warnings.
- `npm run screenshots -- 58-intermediary-asset-pricing` passes in both themes at desktop and phone size, and you inspected the images; the same for `07-mean-variance-and-the-capm` and `17-cross-sectional-regressions-and-fama-macbeth`, which show `SMLPlot` unchanged.
- `npm run clickthrough -- 58-intermediary-asset-pricing` passes and reports every widget of the chapter; the click-through of chapters 7 and 17 still passes.
- The six `section-tag` headings are in template order.
- No hex colour in the chapter or its widgets.
- `IntermediaryModel`, the `SMLPlot` preset and the prose numbers compute through `intermediaryModel.ts` and `intermediaryFactors.ts`, and every simulation is seeded through `src/lib/math/rng.ts`.
- The outcome holds a voice review (one line of the chapter for each rule of `docs/STYLE_GUIDE.md` §1) and a table of every number in the prose with its test.
- The prose is 1,500–3,000 words (give the command).
- `git ls-files | grep -ciE '\.pdf$|^source/'` prints 0 (exit 1 is accepted under DEC-002).

## Verify


npm ci
npm test
npm run build
npm run screenshots -- 58-intermediary-asset-pricing
npm run screenshots -- 07-mean-variance-and-the-capm
npm run screenshots -- 17-cross-sectional-regressions-and-fama-macbeth
npm run clickthrough -- 58-intermediary-asset-pricing
npm run clickthrough -- 07-mean-variance-and-the-capm
npm run clickthrough -- 17-cross-sectional-regressions-and-fama-macbeth
grep -n 'section-tag' src/content/chapters/58-intermediary-asset-pricing.mdx
git diff --name-only origin/main -- 'src/components/plots/*.tsx' src/content/chapters/58-intermediary-asset-pricing.mdx | xargs grep -nE '#[0-9a-fA-F]{3,8}\b' || echo "no hex colours"
git ls-files | grep -ciE '\.pdf$|^source/'

The last command prints 0 and exits 1; that is accepted under DEC-002 when the printed count is exactly 0.
