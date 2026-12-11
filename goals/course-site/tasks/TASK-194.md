---
id: TASK-194
title: 'Chapter 54: Experience, expectations and overreaction'
milestone: M-16
state: approved
depends_on: [TASK-189]
delivery: pr
---

## Why


SC-7 and M-16. People who lived through different markets expect different returns, and forecasters react to news in ways a rational model does not predict. The chapter weights the market's history by each cohort's experience, reads the Survey of Professional Forecasters, runs the forecast-error regression at the consensus and individual level, and explains with diagnostic expectations why the two can disagree. It closes Part XIV. This chapter follows the pattern of the Part I to Part XIII chapters.

## Scope


Write chapter 54 of `docs/CURRICULUM.md`, "Experience, expectations and overreaction", as `src/content/chapters/54-experience-expectations-and-overreaction.mdx`, with its widgets. Read first: the chapter's entry in `docs/CURRICULUM.md`, all of `docs/STYLE_GUIDE.md` (with the Part XIV table of §3), `docs/DATA.md` (with the `spf-rates-quarterly` row), the finished chapters `src/content/chapters/03-regression-and-standard-errors.mdx`, `src/content/chapters/04-autocorrelation-and-newey-west.mdx`, chapter 50 and the other Part XIV chapters if they are merged, and the code named below: `src/lib/finance/expectations.ts` (from the library task), `src/lib/data/spf.ts`, `src/components/plots/persistenceSample.ts` (`useValuation`) and `src/components/plots/seriesSample.ts`. Check each file name with `ls src/content/chapters/` before you link it.

Readings. Open `/Users/jesusvillotamiranda/GitHub/empirical-finance-lbs/source/papers/MalmendierNagel2011.pdf` (NBER working paper; cite the 2011 *Quarterly Journal of Economics* article and name working-paper pdf pages), `/Users/jesusvillotamiranda/GitHub/empirical-finance-lbs/source/papers/BordaloEtAl2020.pdf` (NBER working paper; cite the 2020 *American Economic Review* article) and `/Users/jesusvillotamiranda/GitHub/empirical-finance-lbs/source/papers/AdamNagel2022.pdf` (NBER working paper; cite the 2023 Handbook chapter), and name the page for any number or fact you take from them; the library's doc comments list the pages. Cite readings in the short form. Explain ideas in your own words; never copy text, figures or tables, and never copy from the LBS outline. State no fact or number as taken from a reading you have not opened. A number in the prose that comes from our data or simulations is read from library output, never from a paper; the papers' estimates are theirs and are marked so. Gallup/UBS and Michigan survey data are not in the course: describe them only through what Adam & Nagel report, marked as theirs.

Data. `shiller-monthly`, `fred-treasury-monthly` and `spf-rates-quarterly`, loaded through one new hook `src/components/plots/expectationsSurveySample.ts` built on `useSeriesData` and the SPF loader, that runs the library once and shares the result between the widgets (reuse `useValuation` if the experience view needs only what it returns); write no other loading code. Seeded forecasters from `expectations.ts`.

Chapter:
- Frontmatter: `part: 14`, `chapter: 54`, `difficulty: 2`, `prerequisites: [3, 50]`, a one-sentence `summary`. Link chapters 3 and 4, and chapters 50 to 53 where they are merged when you finish; otherwise name them by title and say so in the outcome. Every sentence about another chapter must be true of the merged site.
- The six sections in the template order with `section-tag` headings, 1,500–3,000 words of prose, 2–3 `Quiz` questions, with every symbol in quiz strings written as KaTeX math, never as Unicode letters.
- Cover the Goals and the Key math of the chapter's curriculum entry, with no step skipped: experience weights in Malmendier & Nagel's form (report the curriculum's simpler form as a mismatch in the outcome), what $\lambda$ does, and the experienced returns of cohorts born in different years on Shiller's data at the paper's $\lambda$; what survey data on expectations show (Adam & Nagel, marked as theirs); the forecast-error regression, why rational forecasts give a zero slope, and why a negative slope means over-reaction; the SPF results for the 3-month and 10-year rates on our data, consensus against individual, set next to Bordalo et al.'s Table 3, marked as theirs; diagnostic expectations, the Kalman filter with the factor $1 + \theta$, and why noisy private signals let the consensus under-react while each forecaster over-reacts. Write the curriculum's symbols in those of §3 and report each replacement. Never send the reader to "the curriculum" or "the style guide".
- "Recap & next up" closes Part XIV: a three-line bridge that recaps what chapters 50–54 showed (each sentence true of the merged site) and one sentence that leads to Part XV, naming chapter 55, "Mutual funds in equilibrium", by title only.
- Every number in the prose is read from library output on the committed data or a named seed, never typed from memory. Add `tests/chapter54-numbers.test.ts` that recomputes each one, and list each number with its test in the outcome.

Widgets (in `src/components/plots/`), computing only through `expectations.ts`:
- `ExperienceWeights`: the weighting curve for a chosen $\lambda$ (`Slider`, from −0.5 to 3) and age, and, in a second view, the experienced real return of cohorts born in different years in a chosen year (`Slider` for the year), on Shiller's history. The readout names $\lambda$, the cohort under the pointer, its experienced return and the weight on the latest year.
- `ForecastErrorRegression`: a scatter of forecast errors on revisions with the fitted line, with a `Segmented` between seeded forecasters (sliders for $\theta$ and the signal noise; a `Button` for a new seed) and the SPF data (a `Segmented` for the 3-month and 10-year rate), and a `Segmented` between consensus and individual. The readout names the slope, its standard error and the number of observations, and says "over-reaction" or "under-reaction" only when the slope is significant at 5%, one quantity per row.
Both follow style guide §5: shared frames and controls, `client:visible`, colour by CSS variable, `aria-label`, keyboard use, 360px layout (break wide display math so it fits a 375px phone, and keep each readout line short enough not to wrap at 360px), `prefers-reduced-motion`. In `options={[...]}` strings, double every backslash. Use plain `<details>`, not `<Details>` (issue #83). If you animate with `useTweened`, guard against issue #120 as the power-utility view of `HJBound` does, until that issue is fixed. Readout rows name what they count.

Out of scope: other chapters (link back, do not edit them), edits to `docs/CURRICULUM.md` (report mismatches in the outcome), changes to shared code other than the new hook. A symbol the chapter needs that §3 lacks goes into the Part XIV table of `docs/STYLE_GUIDE.md` §3 in this PR, with the clash it avoids (rebase first and keep every row); where the curriculum's Key math and §3 disagree, follow §3 and report the mismatch. If a library defect blocks you, report it in the outcome and stop with `Goal-Blocked` rather than patch the library. Use the colour tokens in `src/styles/theme.css` and the macros in `src/lib/katexMacros.ts`.

Where jobs run: build, tests, screenshots and click-through run on the MacBook on seeded simulations and committed files; nothing reads CRSP, option or tick data.

## Acceptance


- `npm test` and `npm run build` pass; `astro check` reports 0 errors, 0 warnings.
- `npm run screenshots -- 54-experience-expectations-and-overreaction` passes in both themes at desktop and phone size, and you inspected the images.
- `npm run clickthrough -- 54-experience-expectations-and-overreaction` passes and reports every widget of the chapter.
- The six `section-tag` headings are in template order.
- No hex colour in the chapter or its widgets.
- `ExperienceWeights`, `ForecastErrorRegression` and the prose numbers use seeded simulations and the committed `shiller-monthly`, `fred-treasury-monthly` and `spf-rates-quarterly` through one hook.
- "Recap & next up" holds the Part XIV bridge and names chapter 55 by title only.
- The outcome holds a voice review (one line of the chapter for each rule of `docs/STYLE_GUIDE.md` §1) and a table of every number in the prose with its test.
- The prose is 1,500–3,000 words (give the command).
- `git ls-files | grep -ciE '\.pdf$|^source/'` prints 0 (exit 1 is accepted under DEC-002).

## Verify


npm ci
npm test
npm run build
npm run screenshots -- 54-experience-expectations-and-overreaction
npm run clickthrough -- 54-experience-expectations-and-overreaction
grep -n 'section-tag' src/content/chapters/54-experience-expectations-and-overreaction.mdx
git diff --name-only origin/main -- 'src/components/plots/*.tsx' src/content/chapters/54-experience-expectations-and-overreaction.mdx | xargs grep -nE '#[0-9a-fA-F]{3,8}\b' || echo "no hex colours"
git ls-files | grep -ciE '\.pdf$|^source/'

The last command prints 0 and exits 1; that is accepted under DEC-002 when the printed count is exactly 0.
