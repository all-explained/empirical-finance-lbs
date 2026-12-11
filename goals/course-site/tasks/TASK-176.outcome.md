# TASK-176 outcome: Chapter 48, Horizon dependence

## Acceptance

- [x] `npm test` and `npm run build` pass; `astro check` reports 0 errors, 0 warnings.
  Evidence: `npm test`: 104 files, 1231 tests passed. `npm run build`: `Result (295 files): 0 errors, 0 warnings`,
  exit 0.
- [x] `npm run screenshots -- 48-horizon-dependence` passes in both themes at desktop and phone size, and the images
  were inspected.
  Evidence: four `✓` lines (dark and light, desktop and phone), exit 0. I read crops of the full pages and
  element shots of the widget at 1280px and 360px in both themes. No overflow, no KaTeX error, and every readout line
  fits on one line at 360px.
- [x] `npm run clickthrough -- 48-horizon-dependence` passes and reports every widget of the chapter.
  Evidence: `✓ chapters/48-horizon-dependence/ · HORIZON DEPENDENCE IN THE DATA AND IN THE MODELS · 12 actions at
  1280px, 12 actions at 360px · select "Model"; slider "Persistence ϕJ"; segmented "Data sample" option "All months";
  segmented "Data sample" option "1985-11 to 2011-12"; button "Back to the preset"`, exit 0. `HorizonDependence` is the
  chapter's only widget.
- [x] The six `section-tag` headings are in template order.
  Evidence: `grep -n 'section-tag'` gives Hook (28), Intuition (39), Formalisation (63), Playground (324),
  Check yourself (336), Recap & next up (362).
- [x] No hex colour in the chapter or its widget.
  Evidence: the Verify `git diff … | xargs grep -nE '#[0-9a-fA-F]{3,8}\b' || echo "no hex colours"` prints
  `no hex colours`.
- [x] `HorizonDependence` and the prose numbers use the committed data through `horizonSample.ts` and the model presets
  of `horizonDependence.ts`.
  Evidence: the widget calls `useHorizonData` (built on `useSeriesData`) and `MODELS`, whose profiles call
  `powerUtilitySdf`, `recursiveSdf`, `ratioHabitSdf`, `differenceHabitSdf`, `campbellCochraneHorizon` and `jumpHorizon`
  on the presets. `tests/chapter48-numbers.test.ts` feeds the committed JSON files to the same `horizonView` and `MODELS`.
- [x] The outcome holds a voice review and a table of every number in the prose with its test.
  Evidence: "Voice review" and "Numbers in the prose" below.
- [x] The prose is 1,500–3,000 words.
  Evidence: 2,987 words. Command (the one of earlier chapter outcomes):
  `awk 'NR>8' src/content/chapters/48-horizon-dependence.mdx | grep -v '^import ' | awk '/^\$\$/{m=!m; next} !m' | wc -w`
- [x] `git ls-files | grep -ciE '\.pdf$|^source/'` prints 0 (exit 1 is accepted under DEC-002).
  Evidence: it prints `0` and exits 1.

## Summary

### What

- `src/content/chapters/48-horizon-dependence.mdx`: the chapter. Frontmatter `part: 13`, `chapter: 48`,
  `difficulty: 3`, `prerequisites: [37, 38, 47]`. Three `Quiz` questions. It links Chapters 4, 5, 15, 37, 38, 39, 40
  and 47. Chapter 47 merged while I worked, so it is linked. Chapter 49 is named by title only, in "Recap & next up".
- `src/components/plots/HorizonDependence.tsx`: the widget. It plots $H(n)$ from 1 to 120 months for the data (dots
  with a ±2 Newey–West band) and for the chosen model (a line), with the ±0.001 bar at 60 months. Controls: a `Select`
  for the six models, a `Slider` for that model's persistence, a `Segmented` for the data sample, and "Back to the
  preset". The readout gives the model, its entropy $I(1)$, the entropy bound, $H(60)$ for the model and the data, and
  pass or fail for each test. A two-line legend (dots for data, line for model) and the pass/fail words mean colour is
  never the only cue. No animation, so `useTweened` and issue #120 do not apply.
- `src/components/plots/horizonSample.ts`: the one loading hook, `useHorizonData`, built on `useSeriesData`, plus the
  model table `MODELS`, the slider grid `persistenceGrid` and `modelTests`.
- `tests/chapter48-numbers.test.ts`: recomputes every number in the prose.

### Dataset

The chapter uses `gsw-svensson-parameters`, not the curriculum's `gsw-zero-coupon`. $H(n)$ needs the one-month yield,
and `gsw-zero-coupon` starts at one year. The Svensson parameters give a fitted yield at every maturity. The prose
says the one-month yield is an extrapolation of a curve fitted to longer coupon bonds. The entropy bound comes from
`ff3-monthly` and `ff25-size-bm-monthly` through `entropyBoundEstimate` (preset `gsw`, from 1985-11).

### Deviations and mismatches with `docs/CURRICULUM.md`

- Data line: it names `gsw-zero-coupon` and "simulated (seeded)". The chapter uses `gsw-svensson-parameters` (see
  above). It needs no simulation: every model value is in closed form.
- Key math: it writes $I(n) = n^{-1}L_t(M_{t,t+n})$ without the mean. The chapter follows §3 of the style guide,
  $I(n) = n^{-1}\mathbb{E}[L_t(M_{t,t+n})]$.
- Widgets line: it says "disaster models". The chapter uses Backus, Chernov & Zin's Poisson–normal jump models, as
  `horizonDependence.ts` does. They are not Chapter 39's annual disasters.
- No new symbol or colour, so `docs/STYLE_GUIDE.md` is unchanged.

### Readings

Backus, Chernov & Zin (2014), opened at
`/Users/jesusvillotamiranda/GitHub/empirical-finance-lbs/source/papers/BackusChernovZin2014.pdf` (working paper).
I checked each cited pdf page against the text: pp. 4, 5, 6, 7, 8, 9, 10, 13, 14, 15, 17, 20, 21, 22, 23, 24 and
Tables 2–4 on pp. 45–47. I corrected two cites in the earlier draft. The value 5.21 comes from Table 2 (p. 45), with
the formula on p. 14. The Campbell–Cochrane entropy formula is on p. 20. A `<details>` block says the working paper
calls $H(n)$ "time dependence" and writes $\mathcal{T}(n)$.

Model gaps against the paper, as TASK-173 found them, are now explained in the prose, not by pointing to code:
Campbell–Cochrane's printed 0.0231 is twice our 0.0115 (their formula is the full variance). The i.i.d. jump 0.0051
uses the total variance of consumption growth. For the persistent jump column, $\rho_U = \delta = 0.999$ at $\psi = 1$
against Table 4's 0.997, and their $H(60) \approx 0$ needs a short rate that ignores the jump intensity.

### Voice review (`docs/STYLE_GUIDE.md` §1)

| Rule | Line of the chapter |
|---|---|
| Picture first, then the formula | The widget sits in Intuition, before any formula: "The dots are our data, with a band of two standard errors. The vertical bar at 60 months marks $\lvert H(60)\rvert \le 0.001$ …" |
| Data before theory | "Since November 1985, the portfolio of the smallest value stocks has beaten one-month bills by 0.0088 a month in log terms, with a standard error of 0.0031." |
| One idea per section | "### Why $H(n)$ is minus the mean yield spread" proves only eq. (10), in four steps; each model has its own subsection. |
| Start with a question the reader has | "So what does a nearly flat yield curve tell you about how the SDF moves over time, and which of the habit, long-run-risk and jump models of Chapters 37 to 39 survive it?" |
| Write to one reader, as "you" | "$H(n)$ is minus the mean yield spread, so you can read it off the average yield curve." |
| Give the honest version | "Second, and more important, our yields are nominal, while the models below price real bonds." |
| Say what the evidence can and cannot show | "The band of ±0.001 is a judgement, not a test statistic." The data table gives the sample, months and Newey–West standard errors. |
| Don't skip steps | "**Step 1.** Write out conditional entropy …" through "**Step 4.** Subtract. The mean of $\SDF{m}$ cancels". |
| Graduate rigour comes in gradually | After eqs. (13)–(14): "The first weight $\omega_0$ alone sets entropy. The later weights enter only through the partial sums, so they set horizon dependence." |
| Papers in our own words | "Backus, Chernov & Zin (pdf p. 21) describe the trick: the surplus moves the mean and the variance of $\SDF{m_{t+1}}$ in offsetting ways." Their table values appear only in columns marked "BCZ". |

### Numbers in the prose

Every test is in `tests/chapter48-numbers.test.ts`, under `describe('chapter 48 prose numbers')`. "Theirs" marks a
number printed by Backus, Chernov & Zin, given with its pdf page.

| Number(s) | Where | Test |
|---|---|---|
| Bound 0.0088 (s.e. 0.0031), ME1-BM5, from 1985-11; five-year spread 0.00074, 0.89% a year; ratio 11.8 | Callout, Hook, Recap | `hook: the entropy bound against the five-year spread` |
| Band ±0.001 at 60 months; power utility $H(60) = 0.0304$, 30 times the band, entropy 0.0026, fails both | Intuition | `intuition: power utility at its preset against the band` |
| Table: 479 and 306 months; 36 lags; $H(12)$, $H(60)$, $H(120)$ with s.e. on both samples; −0.000998; 0.89% and 1.20% a year; both samples outside ±0.001 at 120 | Our data | `formalisation: H(n) in the data on both samples` |
| 1.2% a year (theirs, p. 4) | Our data | — (quoted from the paper) |
| Vasicek: $\phi = 0.85$, 2% a year, 0.001, $\omega_0 = 0.1950$ (theirs 0.1953, p. 10), $\omega_1 = -8.78\times10^{-4}$, ratio −0.0045, entropy 0.0190, $H(60) = -0.0010$ | details block | `formalisation: the Vasicek SDF` |
| $\sqrt{2 \times 0.0088} = 0.1324$; share 0.057 (about 6%) | The tension | `formalisation: the tension` |
| Power: $\gamma = 10$, $\sigma_{\mathrm{N}} = 0.0072$, $\omega_{c,1} = 0.1246$, $\phi_x = 0.975$; entropy 0.0026; $\gamma \ge 18.4$; lag 119, 5.74 times; $H(60) = 0.0304$ | Power utility | `formalisation: power utility and long-run risk` |
| Long-run risk: $\psi = 1.5$, $\rho_U = 0.9954$, $\omega_c(\rho_U) = 5.21$ (Table 2 prints 5.2054, checked to 0.005), entropy 0.0629, ratio 0.1246 to 0.0017, $H(60) = 0.0041$, four times the band, −5.0% a year (theirs −5%, p. 15) | Long-run risk | `formalisation: power utility and long-run risk` |
| Ratio habit: 0.0135, 10, 0.75, entropy 0.0091 above the bound, −0.2250, −0.0086, 8.6 times; difference habit: $\bar S = 0.5$, ×4, 0.0365, −0.0258; Campbell–Cochrane: $\gamma = 2$, $\phi_s = 0.9885$, 0.0115 $= \gamma(1-\phi_s)/2$, $H = 0$ at every grid persistence, passes both; 0.0231 = twice ours | Habits, preset table | `formalisation: habits` |
| i.i.d. jump: 5, 0.0094, 0.01/12, −0.3, 0.15; 0.0011 + 0.0029 = 0.0040, below the bound; $H = 0$; 0.0051 at $\sigma_{\mathrm{N}} = 0.0135$. Persistent jump: 0.9934, $\psi = 1$, entropy 0.8380, $H(60) = 0.2366$, $\rho_U = \delta = 0.999$, 0.997 gives 0.5193 (to 0.002), band only for $\phi_{\mathrm{J}} \le 0.719$, bound only from 0.901, none passes both | Jumps, preset table | `formalisation: jumps` |
| Above 0.5 and $H(60)$ near zero (theirs, p. 24) | Jumps | — (quoted from the paper) |
| Our columns of the preset table | Preset table | `formalisation: our presets in the table next to Tables 2–4` |
| BCZ columns: 0.0026/0.0305, 0.0631/0.0042, 0.0091/−0.0086, 0.0365/−0.0258, 0.0231/0, 0.0051/0, 0.5193/−0.0002 | Preset table | — (theirs, pp. 45–47) |
| Long-run risk passes both from 0.865 to 0.917, on the slider 0.87 to 0.91; jumps at $\phi_{\mathrm{J}} = 0$: entropy 0.0040, line almost on zero | Playground | `playground: the windows the sliders show` |
| Quiz 2: $\omega_0 = 0.2$ gives $I(1) = 0.02$, $H(60) = 0$ | Check yourself | `quiz: an i.i.d. log SDF` |
| Recap: $H(60) = -0.00074$, bound 0.0088; 4.1 to 25.8 times the band | Recap | `hook: …`, `formalisation: power utility and long-run risk`, `formalisation: habits` |

Quiz 1's 0.0012 is a made-up number for the question, not data.

### Verified revision and where jobs ran

Rebased on `origin/main` at `d4b8682`. On the branch head, `npm ci`, `npm test`, `npm run build`,
`npm run screenshots -- 48-horizon-dependence`, `npm run clickthrough -- 48-horizon-dependence` and the grep checks of
Verify all pass. Every run was on the MacBook, on committed JSON files and closed-form models, seconds to about a
minute each. Nothing ran on the cluster or the CEMFI PC, and nothing read CRSP, option or tick data.

The worktree held an uncommitted draft from an earlier worker. I kept it, checked each page cite against the paper,
fixed two cites, explained the model gaps in prose, cut the prose under 3,000 words, split two readout lines that
wrapped at 360px, linked Chapter 47 once it merged, and re-ran every check from scratch.

### Proposed follow-ups

- `docs/CURRICULUM.md`, chapter 48: change the data line to `gsw-svensson-parameters`, `ff3-monthly`,
  `ff25-size-bm-monthly`; add the mean to $I(n)$; say "jump" rather than "disaster" models.
