# TASK-199 outcome: Chapter 55, Mutual funds in equilibrium

## Acceptance

- [x] `npm test` and `npm run build` pass; `astro check` reports 0 errors, 0 warnings. Evidence: `npm ci` exit 0;
  `npm test`: "Test Files 120 passed (120)", "Tests 1523 passed (1523)", with `tests/chapter55-numbers.test.ts`
  (7 tests) and `tests/notation.test.ts`. `npm run build`: exit 0, "Result (335 files): 0 errors, 0 warnings". Its one
  hint is the unused `Matrix` import in `src/lib/finance/news.ts` (issue #88), which this task does not touch.
- [x] `npm run screenshots -- 55-mutual-funds-in-equilibrium` passes in both themes at desktop and phone size, and I
  inspected the images. Evidence: exit 0, with ✓ for `dark-desktop`, `dark-phone`, `light-desktop` and `light-phone`.
  I looked at crops of the four full pages and at element shots of both widgets in both themes at 1280 and 375 px.
  What I fixed after looking: the size bars' legend said "dark"/"light", which is reversed in the dark theme. It now
  says "filled" (run actively) and "outlined" (indexed). I also thinned the size axis ticks and moved the age labels
  of curves cut at the top to the right of the cut. No display formula is wider than its box at 375 px (a Playwright
  check over every `.katex-display`).
- [x] `npm run clickthrough -- 55-mutual-funds-in-equilibrium` passes and reports every widget of the chapter.
  Evidence: exit 0 and two ✓ lines, one per copy of `BerkGreen`, each with "14 actions at 1280px, 14 actions at
  360px". The controls driven are: the segmented "View" options "One fund" and "Flows"; the sliders "True skill α",
  "Fee f" and "Prior SD τ0"; and the buttons "Step a year ▶" ("↺ Year 0" in the copy that opens on year 30),
  "▶ Play" and "New seed".
- [x] The six `section-tag` headings are in template order. Evidence: `grep -n 'section-tag'` prints lines 20 Hook,
  38 Intuition, 72 Formalisation, 271 Playground, 289 Check yourself and 315 Recap & next up.
- [x] No hex colour in the chapter or its widget. Evidence: the Verify command lists `BerkGreen.tsx` and the chapter
  and prints "no hex colours". I also ran the grep on `berkGreenSample.ts`, with no match.
- [x] `BerkGreen` and the prose numbers use seeded simulations from `src/lib/math/rng.ts` through `fundFlows.ts`.
  Evidence: the widget computes only through `berkGreenSample.ts`, which calls `simulateFund`, `activeAmount`,
  `activeShare`, `netAlphaAtFixedSize`, `newMoneyFlow`, `survivalCurve` and `expectedFlowByAge` of `fundFlows.ts`.
  `simulateFund` draws with `normalRng` from `rng.ts`. The numbers test calls the same functions, on seeds 1 and 5.
- [x] The outcome holds a voice review and a table of every number in the prose with its test. Evidence: the
  sections "Voice review" and "Numbers in the prose" below.
- [x] The prose is 1,500–3,000 words. Evidence: 2,849 words from
  `awk 'NR>8' src/content/chapters/55-mutual-funds-in-equilibrium.mdx | grep -v '^import ' | awk '/^\$\$/{m=!m; next} !m' | wc -w`.
- [x] `git ls-files | grep -ciE '\.pdf$|^source/'` prints 0 (exit 1 is accepted under DEC-002). Evidence: it prints
  `0` and exits 1.

## Summary

**What.** Chapter 55, `src/content/chapters/55-mutual-funds-in-equilibrium.mdx`, opens Part XV. It covers the puzzle,
the active return $R^{\mathrm{act}}_t = \alpha + \varepsilon_t$, the fee and quadratic costs on the active dollars,
the competitive condition $\mathbb{E}_t[R^n_{t+1} - R^B_{t+1}] = 0$ and the closed form $q_t = \hat\alpha_t^2/(4a_Cf)$
(derived from the manager's problem in four lines), learning as Chapter 50's normal–normal update, the flow after a
good or bad year (derived from the closed form), why young funds react more, why net returns stay unpredictable, why
the manager earns the rent, and survival. The widget is `src/components/plots/BerkGreen.tsx`, with pure helpers in
`src/components/plots/berkGreenSample.ts`, as chapter 50 has `bayesSample.ts`. `tests/chapter55-numbers.test.ts`
recomputes every number.

**The widget.** "One fund" shows three panels over 30 years: the true $\alpha$ (dashed, `--c-error`) and the belief
$\hat\alpha_t$ with its 95% band (solid, `--c-model`), with the exit belief as a grey dashed line; the size, split
into filled (active) and outlined (indexed) bars; and the yearly net returns (dots), their running mean (solid) and
the frozen-size expected net return $w^{\mathrm{act}}(q_{t-1})\alpha - c(q_{t-1})$ (dashed). Line style and labels
separate truth from belief, so colour is never the only cue. "Flows" draws $\mathbb{E}[\mathit{NM}_t \mid R^n_t]$ for
ages 2, 5, 10 and 20 from `expectedFlowByAge`, with four line styles and labels, plus the seeded fund's own years as
dots. The readout has one quantity per row: year, belief, size in \$ millions, share active, mean net return so far
and whether the fund is open or "closed in year k". Controls: the view, sliders for the true skill, the fee and
$\tau_0$, and buttons to step a year, play and draw a new seed.

**Checks with Playwright, beyond the Verify list.**
- At default settings the readout shows the prose numbers: year 10 gives 8.2%, \$37.5 million, 37%, +1.1%, "open".
  After "▶ Play" (which reads "❚❚ Pause" while it runs), year 30 gives 10.8%, \$65.0 million, 28%, +1.3%.
- Four clicks on "New seed" reach seed 5: "closed in year 3", belief 2.5%, share active "none (closed)".
- Under `prefers-reduced-motion` the button reads "⏭ Show all years" and jumps to year 30 with no animation.
- An arrow key moves the focused skill slider from 0.100 to 0.105.
- At 360 px no readout row wraps, and the page logs no console error.

**Deviations and choices.**
1. The gain. The chapter writes the weight of each new return as $\mathcal{K}_t$, Chapter 50's Kalman gain, which
   for a mean that never moves is $1/(\sigma^2/\tau_0^2 + t)$, the same number as Berk & Green's
   $\omega/(\gamma + t\omega)$. It needs no new row in §3. The library's comments call it $k$.
2. Every control stays mounted and enabled in both views, and the buttons come last, so the click-through reaches
   all of them (issue #166). At the last year "Step a year ▶" becomes "↺ Year 0" instead of being disabled.
3. The flows view computes its survival curve on 201 belief points instead of the library's default 401: a quarter of
   the time in the browser, and a change of about 1e-3 in the flows, which the plot cannot show. The prose numbers use
   the default grid. A comment on `WIDGET_GRID` names this limit.
4. No `useTweened`: the size axis spans the whole path from the start, so it does not jump while the years play, and
   no transition needs a tween. Play advances a year every 600 ms.
5. One number sits close to a rounding edge: the age-2 flow after −10% is −0.364492 on the default grid and
   −0.364488 on 1,201 points, so the chapter prints −36.4%.

**Curriculum mismatches** (`docs/CURRICULUM.md` is not edited).
1. "Net alpha shrinking to zero". In the model the expected net return given investors' information is zero at every
   date, from the first year on. What shrinks is the share run actively and the gap
   $w^{\mathrm{act}}(q_t)(\alpha - \hat\alpha_t)$ between what investors could earn at a frozen size if they knew
   $\alpha$ and the zero they expect. The chapter says so in "What does not shrink to zero", and the widget draws the
   gap as the dashed line of its bottom panel (1.6% in year 1, −0.2% in year 30 on seed 1).
2. Symbols replaced, following §3: the curriculum's $\mathbb{E}_t[R_{t+1} - R^B_{t+1}] = 0$ "net of fees" is
   $\mathbb{E}_t[R^n_{t+1} - R^B_{t+1}] = 0$; its "costs $C(q_t)$" are $C(q^{\mathrm{act}}_t) = a_C(q^{\mathrm{act}}_t)^2$,
   since costs fall on the active dollars only (pdf p. 10); "Bayesian learning about skill $\alpha$" is written with
   $\alpha_0$, $\tau_0$, $\hat\alpha_t$, $\tau_t$ and the gain $\mathcal{K}_t$. The curriculum's $R^G$ does not appear
   in this chapter.

**Library defect, reported, not blocking.** The doc comments of `fundFlows.ts` give printed pages, not pdf pages,
for eqs. (33)–(50) and Figure 1 (for example eq. (43) on "pdf p. 21", which is pdf p. 23). The chapter cites the pdf
pages I read. Issue: https://github.com/all-explained/empirical-finance-lbs/issues/205.

**Reading.** I opened `BerkGreen2004.pdf` (NBER working paper 9275) at pdf pp. 2–5, 10–14, 15–16 and 17–32. The
chapter names the pdf page of each fact it takes: the literature summary (p. 3), the model (pp. 10–11), Proposition 1
and $q^{\min}$ (p. 15), the rent (pp. 5 and 16), learning (pp. 17–18), survival (pp. 18–20), the closed form (p. 22),
the flows (pp. 23–24), Figure 1 (p. 26), the costs that make a fund index some money (p. 27), Table 1 (p. 28),
Figure 2 (p. 29) and the 80% share and \$5 million (pp. 30–31). It cites Berk & Green (2004) in the short form.

**Verified revision.** `e4201bf` (branch `goal/course-site/task-199`, rebased onto `origin/main` at `2cfb108`). Every
Verify command ran on it. The only later change is this file.

**Where jobs ran.** All on this MacBook: `npm ci`, `npm test`, `npm run build`, screenshots, click-through and the
Playwright checks. They use seeded simulations only. Nothing reads CRSP, option or tick data, so nothing went to the
cluster or the CEMFI PC.

**Proposed follow-ups.** Fix the page numbers of issue #205 in `fundFlows.ts` (comments only).

## Numbers in the prose

Every test is in `tests/chapter55-numbers.test.ts`. "Seed 1, α = 10%" is `fundYears(1, bgParams(), 0.1)`. Table 1
values are the paper's, checked as the library's values.

| Number in the prose | Where | Test |
|---|---|---|
| $f$ = 1.5%, $\sigma$ = 20%, prior $N(6.5\%, (6\%)^2)$, $\alpha^{\min}$ = 3% | Formalisation, calibration | the calibration |
| \$5 million minimum size; $q^{\mathrm{c}}$ = $q^{\min}$ | calibration; flows | the calibration |
| $a_C$ = 0.003; $\mathit{FC}$ = 0.075, \$75,000 | calibration | the calibration |
| $q_0$ = 23.5, \$23.5 million; 4.7 times the minimum; 46% run actively | calibration | the calibration |
| prior worth 11.1 years ($\sigma^2/\tau_0^2$ = 0.04/0.0036); 11 years | learning | the calibration |
| Year 10: belief 8.2%, \$37.5 million, 37% active, mean net +1.1% | Intuition, Try this | the seeded fund, seed 1 |
| Year 30: belief 10.8%, \$65.0 million, 28% active | Intuition, Try this | the seeded fund, seed 1 |
| Frozen-size gap 1.6% in year 1, −0.2% in year 30 | Intuition, Try this | the seeded fund, seed 1 |
| Widget opens after 10 of 30 years; true skill 10% | Intuition | the seeded fund, seed 1 |
| $\mathcal{K}_3$ = 0.071, $\mathcal{K}_{11}$ = 0.045 (also in quiz 2) | flows | the flow after ±10% |
| +10%: 42.8% at age 2, 22.4% at age 10 (also in the Recap and Playground) | flows | the flow after ±10% |
| −10%: −36.4% at age 2, −19.6% at age 10 | flows | the flow after ±10% |
| A fund that stays open loses 31.7% at age 2 | flows | the flow after ±10% |
| Known 10% skill: \$55.6 million, 30% active, \$0.83 million fees, \$0.075 million fixed cost | rent | skilled manager |
| Value added equals fees | rent, quiz 3 | skilled manager (to 1e-12) |
| 97.9% survive one year, 79.4% five years (also in the Recap) | survival | survival |
| 79.8% of managers beat the fee (also in the Recap) | survival | survival |
| Fee 3%: 19.9% | Playground | playground: fee and priors |
| $\tau_0$ = 3%: 4.5% and 99.99% survive; $\tau_0$ = 12%: 138.7% and 48.8% | Playground | playground: fee and priors |
| Seed 5: belief 6.5%, 5.4%, 3.8%, 2.5%, closes in year 3 | Playground | seed 5 |

Numbers that are not computed: "30 years" is the widget's `YEARS`, checked in the seed-1 test, and "ages 2, 5, 10
and 20" are the ages of the paper's Figure 1, the widget's `FLOW_AGES`. The paper's "about 80%" and "near 80%" five-year survival in its
Figure 2 are marked as theirs. Page and equation numbers are citations.

## Voice review (`docs/STYLE_GUIDE.md` §1)

| Rule | Line of the chapter |
|---|---|
| Picture first, then the formula | The Intuition tells the story of a manager whose "edge does not scale" and shows the seeded fund before any formula: "Her skill is still there, but it now shows up in the fund's size, not in its return." |
| Data before theory, where we can | No data can be shown, and the Hook says why: "Mutual fund data are licensed, and this site does not have them. So every number in this chapter comes from their model, run on fixed seeds." The Hook opens instead with the two facts of the literature, as Berk & Green summarise them (pdf p. 3). |
| One idea per section | Each `###` of the Formalisation has one step: the returns, competitive flows, the manager's choice, learning, the flow after a year, unpredictability, the rent, survival. |
| Start with a question the reader has | "If the manager is skilled, why are her investors not rich?" |
| Write to one reader, as "you" | "This copy opens on the flows of all funds by age"; "drag the fee up to 3%"; "Switch to 'One fund' at any time." Terms are explained where they appear: "$R^n$ is the **net return**, what investors actually see." |
| Give the honest version | "**What does not shrink to zero.** It is tempting to say that a skilled fund's net alpha shrinks to zero as it grows. In the model that is not quite right." |
| Say what the evidence can and cannot show | "Average net returns near zero are not evidence against skill. In this model they are what skill and competition produce together." The Try this also says "Closing is a verdict on beliefs, not on skill." |
| Don't skip steps in derivations | The closed form is derived from the manager's problem: the participation bound on $q_t$, its derivative in $q^{\mathrm{act}}$, then substitution; the flow formula from $q_t/q_{t-1} = (\hat\alpha_t/\hat\alpha_{t-1})^2$ and $\hat\alpha_t/\hat\alpha_{t-1} = 1 + \mathcal{K}_tR^n_t/(2f)$, squared. |
| Graduate rigour comes in gradually | Part XV is ●●, and the chapter uses only algebra, one derivative and the normal update of Chapter 50, each with a plain reading: "A belief pins down a size." |
| Papers in our own words | "Berk & Green's reading (pdf pp. 5 and 16): skill is scarce, money is not." Every fact taken from the paper names its pdf page; no text, figure or table is copied, and the Flows view recomputes Figure 1 from the library. |
