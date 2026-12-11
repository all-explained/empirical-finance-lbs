# TASK-166 outcome: Chapter 46, the convenience yield of Treasuries

## Acceptance

Verified revision: `dab3fb4` (the chapter commit, rebased on `origin/main` `41cdba2`). The outcome commit adds only
this file. Every check ran on the MacBook: the chapter reads only the committed `goyal-welch-annual`,
`fred-debt-gdp-annual` and `fred-treasury-monthly` files in `src/data/series/`, and each check took seconds to minutes.

- [x] `npm test` and `npm run build` pass; `astro check` reports 0 errors, 0 warnings.
  Evidence: `npm ci` exit 0; `npm test` exit 0, `Test Files 97 passed (97)`, `Tests 1139 passed (1139)`, including
  `tests/notation.test.ts` and the new `tests/chapter46-numbers.test.ts` (6 tests). `npm run build` exit 0,
  `0 errors`, `0 warnings`, `1 hint`, `45 page(s) built`. The hint is the unused `Matrix` import in
  `src/lib/finance/news.ts`, outside this task and already reported as #88.
- [x] `npm run screenshots -- 46-the-convenience-yield-of-treasuries` passes in both themes at desktop and phone size,
  and I inspected the images.
  Evidence: exit 0 with `✓` for `dark-desktop`, `dark-phone`, `light-desktop` and `light-phone` (no console error,
  KaTeX error or horizontal overflow). I read the pages in crops from top to bottom. The first pass showed three
  phone defects, now fixed: the "supply" label met the y-axis label (it now sits at the foot of the line), two
  display equations were wider than 375px (both now break into lines), and the five-column table ran off the
  screen, with the uppercase header turning $b_{\mathit{cs}}$ into "B_CS" (now three columns, with words in the
  header). I also captured the widget at 360px in both themes in four more states (exponential; exponential with
  $\xi = 2$; 1939–2025 exponential, at bound; 1939–2025 log with supply at 110%). Each plot is legible, no readout
  line wraps, and the readouts match the prose: 0.64 points and −1.07 bp at the opening; 0.26 points of convenience
  in the exponential form; 0.75 points with $\xi = 2$; "−0.10, at bound" and "none: fit at bound" on 1939–2025.
- [x] `npm run clickthrough -- 46-the-convenience-yield-of-treasuries` passes and reports every widget of the chapter.
  Evidence: exit 0. `THE DEMAND CURVE FOR TREASURIES · 10 actions at 1280px, 10 actions at 360px`: segmented "Years"
  (1939–2005, 1939–2025); segmented "Form of demand" (log, exponential); sliders "Supply dg" and "Safety demand ξ".
- [x] The six `section-tag` headings are in template order.
  Evidence: `grep -n 'section-tag'` prints lines 20 Hook, 34 Intuition, 64 Formalisation, 249 Playground,
  265 Check yourself, 291 Recap & next up.
- [x] No hex colour in the chapter or its widget.
  Evidence: the spec's `git diff --name-only origin/main -- 'src/components/plots/*.tsx' … | xargs grep -nE
  '#[0-9a-fA-F]{3,8}\b' || echo "no hex colours"` prints `no hex colours`.
- [x] `ConvenienceDemand` and the prose numbers use the committed `goyal-welch-annual` and `fred-debt-gdp-annual`
  through `convenienceSample.ts`.
  Evidence: `ConvenienceDemand` loads its data only through `useConvenienceViews()` of `convenienceSample.ts`, which
  calls `useSeriesData` once for `goyal-welch-annual`, `fred-debt-gdp-annual` and `fred-treasury-monthly`; it
  computes only through `convenience.ts` (`convenienceSample`, `convenienceRegression`, `exponentialDemand`,
  `demandCurve`, `equilibriumSpread`). `tests/chapter46-numbers.test.ts` builds the same views with
  `convenienceView` and `fittedDemand` from the committed JSON files.
- [x] "Recap & next up" holds the Part XII bridge and names chapter 47 by title only.
  Evidence: "Part XII in three lines" (affine models, linking Chapter 43; spanning; convenience), then "**Next up:**
  Part XIII … starting with *Entropy bounds*." Chapter 47 is named by title, with no number or link.
- [x] The outcome holds a voice review and a table of every number in the prose with its test.
  Evidence: the two sections below.
- [x] The prose is 1,500–3,000 words (give the command).
  Evidence: 2,766 words. Command (the one of earlier chapter outcomes):
  `awk 'NR>8' src/content/chapters/46-the-convenience-yield-of-treasuries.mdx | grep -v '^import ' | awk '/^\$\$/{m=!m; next} !m' | wc -w`
- [x] `git ls-files | grep -ciE '\.pdf$|^source/'` prints 0 (exit 1 is accepted under DEC-002).
  Evidence: it prints `0` and exits 1.

## Voice review (`docs/STYLE_GUIDE.md` §1)

| Rule | Line of the chapter |
|---|---|
| Picture first, then the formula | The Intuition shows `ConvenienceDemand` ("Each dot is one year: the Aaa–Treasury spread against debt to GDP. The solid line is the demand curve fitted to those dots.") before the Formalisation splits the spread. |
| Data before theory | The Hook opens on our data: "In 1974, federal debt held by the public was 22% of GDP, and the Aaa–Treasury spread was 1.29 points. In 1946, after the war, debt was 106% of GDP, and the spread was only 0.49 points." |
| One idea per section | Each `###` carries one step: "The three parts", "Why only the convenience part moves with supply", "The regression and its slope", "The exponential form and the equilibrium", "After 2005: the curve disappears", "What this means for the "risk-free" rate". |
| A question the reader has | "Why would investors accept a lower yield from the Treasury, and why does that discount shrink when the Treasury borrows more?" |
| Write to "you", short sentences, link back | "You can sell it in minutes in any amount, pledge it as collateral, and hold it without asking anyone how risky it is." The prose links Chapters 3, 4, 8, 35, 40 and 43. |
| The honest version | "Keep the algebra short with one-year bonds; Krishnamurthy & Vissing-Jorgensen do the same for any maturity and get the same three parts" and "One limit: our spread measures the convenience of long bonds, and bills need not carry the same." |
| What the evidence can and cannot show | "Our slope has their sign but half their size, and with the default control its $t$-statistic falls below 1.96." and "It and `docs/DATA.md` support three reasons, and our data cannot rank them." |
| No skipped steps | The spread is built in steps: the Aaa price as an expectation, split into product plus covariance, minus the log with $\log(1-z) \approx -z$; then the Treasury's first-order condition $1 = \mathbb{E}_t[M_{t+1}]/P^{(1)}_t + \mathit{cy}$, its yield, and the difference. |
| Graduate rigour, with a plain reading | "$b_{\mathit{cs}}$ is a **semi-elasticity** … The slope is per *percentage* change, so the same extra point of debt matters less when debt is already high." |
| Papers in our own words | "Krishnamurthy & Vissing-Jorgensen (2012, working paper, pdf p. 3) group the reasons into three motives". Their Table I and Table VII numbers appear only as "Theirs", with pdf pages; no text, figure or table is copied. |

## Numbers in the prose

Every number from our data is recomputed in `tests/chapter46-numbers.test.ts` (6 tests, all pass) through
`convenience.ts` and the hook's helpers `convenienceView` and `fittedDemand` of `convenienceSample.ts`, on the
committed series files.

| Number in the prose | Where | Test |
|---|---|---|
| 87 years, 1939–2025; spread positive every year, mean 0.72 points, minimum 0.11 (1959) | Hook | `hook: the spread in every year, 1974 and 1946` |
| 1974: debt 22% of GDP, spread 1.29; 1946: 106%, 0.49; "almost five times" | Hook | `hook: …` |
| Widget at 37%, 1939–2005: log spread 0.64, −1.07 bp per point; exponential $\mathit{cy}$ 0.26 | Intuition (Try this), Formalisation | `intuition and playground: the widget at 37% of GDP on the paper years` |
| $\xi = 2$: log spread 0.92, rise 0.28 $= -b_{\mathit{cs}}\log 2$; exponential $\mathit{cy}$ 0.75 | Playground (Try this), Quiz 3 | `intuition and playground: …` |
| $\log(0.38/0.37) = 0.0267$; Quiz 1: $-0.40 \times 0.0267 = -0.0107$ | Formalisation, Quiz 1 | `formalisation: the semi-elasticity and Table I on the paper years` |
| 67 years, 1939–2005; slopes −0.40 ($t$ −3.60, $R^2$ 0.20), −0.24 (−1.88, 0.30) with Baa–Aaa, −0.24 (−1.88, 0.30) with Baa–Aaa and slope | Formalisation table, Recap | `formalisation: the semi-elasticity and Table I …` |
| Correlation with Aaa minus the December 20-year yield 0.79 over 23 years | Formalisation | `formalisation: the semi-elasticity and Table I …` |
| Exponential fit: $\mathit{cs}_\infty$ 0.35 ($t$ 4.04), $\mathit{cy}_0$ 2.16 (1.43), $b_{\mathit{cy}}$ −5.76 (−1.98), $R^2$ 0.24; $\mathit{cy}(0.37) = 0.26$ | Formalisation, Recap | `formalisation: the exponential fit and the convenience yield` |
| 2005 debt ratio 35%, $\mathit{cy}$ there 0.28 points | Formalisation (risk-free rate) | `formalisation: the exponential fit …` |
| 1939–2025: slope +0.04 ($t$ 0.34, $R^2$ 0.00), +0.25 ($t$ 2.11) with Baa–Aaa; 2006–2025 (20 years): +0.02 ($t$ 0.05) | Formalisation, Playground | `formalisation: after 2005` |
| 1939–2025 exponential fit at its bound: $b_{\mathit{cy}}$ −0.10, $\mathit{cy}_0$ −1.69 | Formalisation | `formalisation: after 2005` |
| Debt 35% (2007) and 98% (2020); spread 2.02 (2008, the widest year) and 1.33 (2020) | Formalisation | `formalisation: after 2005` |
| `lty` 0.02 points below the December 20-year yield until 2017, 0.39 from 2019; equal to the December 10-year yield from 2019 | Formalisation | `formalisation: lty against the December 10- and 20-year yields` |

The paper's numbers are marked as theirs and read from the working paper: Table I, Panel A, columns (1)–(3), −0.78
(7.33), −0.75 (6.28), −0.80 (6.06), $R^2$ 0.52, 0.53, 0.55, 81 years, 1925–2005 (pdf p. 45); Table VII, column (1),
0.06, 2.48, −3.19, $R^2$ 0.55 (pdf p. 51), so $\mathit{cy}(0.37) = 2.48\,e^{-3.19 \times 0.37} = 0.76$; the 72 basis
points and 1.7 to 3.6 basis points (pdf p. 3; p. 30). The other numbers are settings, not data: 37% and 38% of GDP,
$\xi = 2$, 1.96, the paper's years and equation numbers.

## Summary

**What.** `src/content/chapters/46-the-convenience-yield-of-treasuries.mdx` (six template sections, 2,766 words,
three `Quiz` questions); the widget `src/components/plots/ConvenienceDemand.tsx`; the loading hook
`src/components/plots/convenienceSample.ts` (`useConvenienceViews`, built on `useSeriesData`, plus the helpers
`convenienceView` and `fittedDemand` that the numbers test shares); `tests/chapter46-numbers.test.ts`; and two rows in
the "Bonds and the term structure" table of `docs/STYLE_GUIDE.md` §3.

**How.**
- The Formalisation prices the Aaa bond with the SDF of Chapter 8 and splits its yield into the riskless rate,
  expected default and a risk premium; it prices the Treasury with a first-order condition that includes the
  convenience services, and subtracts. It explains why only the convenience part depends on $\mathit{dg}_t$, reads
  $b_{\mathit{cs}}$ as a semi-elasticity, sets our Table I next to theirs, fits the exponential form, writes the
  equilibrium with the shifter $\xi$, reports that the relation disappears after 2005 with three reasons, and ends on
  what the convenience yield means for the "risk-free" rate.
- `ConvenienceDemand` draws the yearly points (filled to 2005, rings after, so colour is not the only cue), the fitted
  demand curve (solid), the unshifted fit (dotted) when $\xi$ moves, the vertical supply (dashed), and in the
  exponential form the limit $\mathit{cs}_\infty$ (dashed horizontal) with the convenience yield as a bar. Controls:
  `Segmented` for the years and the form, `Slider` for supply and for $\xi$. The readout gives the slope, the
  equilibrium spread, the convenience yield, the change for one more point of debt and the check against the
  20-year yield. It does not animate, so the issue #120 guard is not needed. The caption says that `lty`'s source
  changes, as `docs/DATA.md` states.
- Reading: Krishnamurthy & Vissing-Jorgensen (2012), opened as the working paper of February 2008 at
  `source/papers/KrishnamurthyVissingJorgensen2012.pdf` with `pdftotext`: Figure 1 (p. 2), the three motives and the
  72 and 1.7–3.6 basis points (p. 3), the model, eqs. 1–4 (pp. 6–9), eq. 5 and the data (pp. 10–11), the controls
  (pp. 12–13), the exponential form (pp. 27–28, 30), the risk-free rate and state taxes (pp. 34–35), Table I (p. 45)
  and Table VII (p. 51).

**Notation.** Two symbols that §3 lacked are added to the "Bonds and the term structure" table, each with the clash
it avoids: $y^{\text{Aaa}}_t$ (a rating in upright letters; a maturity is always a number in parentheses) and
$\text{loss}_{t+1}$ ($L$ is taken by Newey–West lags and entropy, $D_t$ by dividends).

**Deviations and mismatches with `docs/CURRICULUM.md`** (not edited, as the spec says):
- The Key math writes $y^{\text{other}}_t - y^{\text{Treas}}_t = a + b\log(\text{Debt}_t/\text{GDP}_t)$; the chapter
  follows §3: $\mathit{cs}_t = a + b_{\mathit{cs}}\log\mathit{dg}_t$, with $y^{\text{Aaa}}_t$ and $y^{(n)}_t$.
- The Data line lists "simulated (seeded)". The chapter uses no simulation: the widget fits the real yearly data, and
  a seeded sample would add nothing the 87 real years do not show.
- Chapters 44 and 45 are not merged at this revision, so the Part XII bridge names them by title only and links
  Chapter 43, which is merged. When they merge, the bridge can link them.

**Proposed follow-ups.** None required. The weaker post-2005 relation is reported as a result, not a defect.
