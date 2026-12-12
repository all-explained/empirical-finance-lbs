# TASK-209 outcome: Chapter 59, Slow-moving capital and liquidity spirals

## Acceptance

- [x] `npm test` and `npm run build` pass; `astro check` reports 0 errors, 0 warnings. Evidence: `npm ci` exit 0;
  `npm test` exit 0, "Test Files 130 passed (130)", "Tests 1703 passed (1703)", with `tests/chapter59-numbers.test.ts`
  (14 tests) and `tests/notation.test.ts`. `npm run build` exit 0, "Result (361 files): 0 errors, 0 warnings, 1 hint".
  The hint is the unused `Matrix` import in `src/lib/finance/news.ts` (issue #88), which this task does not touch.
- [x] `npm run screenshots -- 59-slow-moving-capital-and-liquidity-spirals` passes in both themes at desktop and phone
  size, and I inspected the images. Evidence: exit 0, with ✓ for `dark-desktop`, `dark-phone`, `light-desktop` and
  `light-phone`. I also took element shots of the three widget copies in both themes at 1280 and 375 px, of the spiral
  after η₁ = −6 and three loops, of the informed case, of `SlowCapital` at q = 0.95, and of the formalisation at
  375 px. A Playwright check at 360 and 375 px finds no horizontal overflow, no `.katex-display` wider than its box,
  no KaTeX error, no readout cell that wraps and no stray ordered list. What I fixed after looking: curves clamped to
  the plot edge drew false vertical lines, so they are now cut at the edge; the fitted envelope ran above the plot;
  the curve names sat on the axis title, so each curve is now named next to itself; the equilibrium count wrapped at
  360 px, so it is two rows; the loop series and the formula for `g_m`, `g_x` and `P_∞` were too wide for a phone, so
  they are split over lines.
- [x] `npm run clickthrough -- 59-slow-moving-capital-and-liquidity-spirals` passes and reports every widget of the
  chapter. Evidence: exit 0 and three ✓ lines. `SlowCapital`: "10 actions at 1280px, 10 actions at 360px" over the
  sliders "Inattention period k" and "Share inattentive q" and the segmented "Second path" (None, k = 8, k = 16,
  k = 32). Each `LiquiditySpiral` copy: "12 actions at 1280px, 12 actions at 360px" over the sliders "Wealth shock η₁,
  \$", "ARCH loading θ" and "Fundamental shock Δv₁", the segmented "Financiers" (Uninformed, Informed) and the button
  "Add loop 1". Every control stays mounted and enabled in every view.
- [x] The six `section-tag` headings are in template order. Evidence: `grep -n 'section-tag'` prints lines 23 Hook,
  44 Intuition, 77 Formalisation, 297 Playground, 311 Check yourself and 337 Recap & next up.
- [x] No hex colour in the chapter or its widgets. Evidence: the Verify command lists `LiquiditySpiral.tsx`,
  `SlowCapital.tsx` and the chapter and prints "no hex colours". The same grep on `liquiditySpiralSample.ts`,
  `slowCapitalSample.ts` and the numbers test finds nothing.
- [x] `LiquiditySpiral`, `SlowCapital` and the prose numbers compute through `liquiditySpirals.ts` and
  `slowCapital.ts`. Evidence: `LiquiditySpiral` computes only through `src/components/plots/liquiditySpiralSample.ts`,
  which calls `varMargin`, `speculatorDemand`, `customerDemand`, `equilibria` and `spiralDecomposition`.
  `SlowCapital` computes only through `src/components/plots/slowCapitalSample.ts`, which calls `slowCapitalPath` and
  `recoveryRate`. The numbers test calls the same helpers and functions, plus `invCdf` for Φ⁻¹(0.99).
- [x] The outcome holds a voice review and a table of every number in the prose with its test. Evidence: the sections
  "Voice review" and "Numbers in the prose" below.
- [x] The prose is 1,500–3,000 words. Evidence: 2,977 words from
  `awk 'NR>8' src/content/chapters/59-slow-moving-capital-and-liquidity-spirals.mdx | grep -v '^import ' | awk '/^\$\$/{m=!m; next} !m' | wc -w`
  (the command of TASK-199 and TASK-201; it counts quiz strings and drops display math).
- [x] `git ls-files | grep -ciE '\.pdf$|^source/'` prints 0 (exit 1 is accepted under DEC-002). Evidence: it prints
  `0` and exits 1.

## Summary

**What.** Chapter 59, `src/content/chapters/59-slow-moving-capital-and-liquidity-spirals.mdx`, with two widgets and
their helpers, a numbers test, and one style-guide row:
- `LiquiditySpiral`: Brunnermeier & Pedersen's time-1 market in the price–quantity plane. It draws the margin "star"
  (dashed edges, light fill), the speculators' demand, the customers' supply, the value $v_1$, and every equilibrium:
  a filled dot if stable, a hollow ring if unstable, so shape, not colour, tells them apart. Sliders for $\eta_1$,
  $\theta$ and $\Delta v_1$, a `Segmented` for uninformed or informed lenders, and a `Button` that adds the loops of
  the spiral one at a time in a second panel (the newest bar grows with `useTweened`, clamped as in chapter 50's
  `BayesUpdater` against issue #120; it jumps when the reader prefers reduced motion). The readout sits at the most
  liquid stable equilibrium and names, one per row: the stable and unstable counts, $P_1$, $|\Lambda_1|$, the margin,
  $x_1$, $\partial P_1/\partial\eta_1$, its direct, margin-spiral, loss-spiral and interaction parts, and the sum after
  the loops shown. A prop `initialX0` sets the speculators' old position; the Playground copy uses 2 shares so the
  loss spiral shows.
- `SlowCapital`: Duffie's price path after a surprise supply shock, drawn as the gap $P_t - P_\infty$ (solid) for the
  chosen $k$ and $q$, with the steady state as the zero line, the fitted envelope $\pm|P_1 - P_\infty|e^{-\kappa(t-1)}$
  dashed, a thin line one half-life after date 1, and a dotted second path for $k$ = 8, 16 or 32. The readout names
  the available mass, the drop $P_1 - P_0$, $P_\infty$, the gap at date 1, the overshoot and its date, $\kappa$, the
  half-life, and the second path's $\kappa$.
- `tests/chapter59-numbers.test.ts` recomputes every number in the prose (table below).
- `docs/STYLE_GUIDE.md`, Part XVI table: a row for $x^{\mathrm{cu}}_1$; $z_0$, $z_1$ (see Notation).

**How.** I read `BrunnermeierPedersen2009.pdf` (pdf pp. 1–3, 15–30) and `Duffie2010.pdf` (pdf pp. 1–5, 9–10,
13–18) with `pdftotext -layout`, and cite pdf pages throughout. Duffie's motivating examples and the CDS-basis episode
are described in my own words and named as his; the 8% and 6% deletion losses are attributed to Chen, Noronha &
Singhal (2004) as Duffie quotes them, since I did not open that paper. No figure or table is reproduced. Every model
number was read from the libraries' output, then pinned in the numbers test.

**Choices worth knowing.**
1. The readout of `LiquiditySpiral` sits at the most liquid stable equilibrium: the market stays liquid as long as
   it can, so dragging $\eta_1$ from 0 to −6 shows the jump from 120 to 86.14. The caption says so.
2. The star's edges need the speculators' wealth $W_1$, which the library does not export.
   `liquiditySpiralSample.ts` reads it off `speculatorDemand` at $P_1 = v_1$ in a probe market with uninformed
   margins (which do not depend on $v_1$), times `varMargin`. A doc comment records this.
3. `SlowCapital` plots the gap, not the level, as TASK-206's outcome advises: our gaps match Duffie's Figures 5 and 6
   in shape and timing, but the levels his Figure 5 prints are not reachable with his stated parameters. The chapter
   says so in one sentence.
4. The envelope is drawn from the date-1 gap with the fitted $\kappa$, $|P_1 - P_\infty|e^{-\kappa(t-1)}$, not with the
   fit's intercept, which `recoveryRate` does not return. The caption says so.
5. Slider ranges keep every equilibrium finite and every path fittable: $\eta_1 \in [-200, 200]$, $\theta \in [0, 0.4]$,
   $\Delta v_1 \in [-30, 10]$, $k \in [6, 40]$, $q \in [0.1, 0.95]$. A scratch sweep over the grid (informed and
   uninformed, $x_0$ = 0 and 2) found no infinite position, no missing stable equilibrium and no failed $\kappa$ fit.
   Below $k = 6$, or with $q < 0.1$, `recoveryRate` finds fewer than three peaks; with $x_0 = 5$ and informed lenders,
   a zero margin gives infinite positions. These limits are why the ranges stop where they do.

**Notation: replacements I made.** The chapter follows §3 and the Part XVI table.
- The curriculum's funding constraint $x^+m^+ + x^-m^- \le W$ is written dated, $x^+_tm^+_t + x^-_tm^-_t \le W_t$.
- Brunnermeier & Pedersen's price $p_t$ and Duffie's $S_t$ are $P_t$; Duffie's dividend $X_t$ is $D_t$; his demands
  $D_t$, $K_t$ are $x^{\mathrm{in}}_t$, $x^{\mathrm{fr}}_t$; his risk aversions $\theta$, $\phi$ are
  $\gamma_{\mathrm{in}}$, $\gamma_{\mathrm{fr}}$ (the chapter says this); his gross rate $r$ is $1 + R^f$, written out
  everywhere because §3 gives a gross return no letter of its own.
- Proposition 4's $k$ and $l$ are the loop gains $g_m$, $g_x$; the chapter states the map
  ($k = 2m^+_1/(\gamma\sigma_2^2)$, $l = k(g_m + g_x)$). The direct effect is written out as $\gamma\sigma_2^2/(2m^+_1)$,
  with no new letter.
- New row: the customer's position $x^{\mathrm{cu}}_1$ and the shocks $z_0$, $z_1$. The paper writes $y^k_1$ and
  $z^k$; $y$ is log labour income or a yield in §3, and a position is an $x$ throughout Chapter 59. The customer's
  number is a subscript on $z$, so $z_0$, $z_1$ never read as the state variable $z_t$ of Part V or the
  characteristics $z_{it}$ of Chapter 32. Customers are numbered 0 and 1, not $k$, because $k$ is Duffie's
  inattention period.
- At first use the chapter says that $x_t$ is a position, $\theta$ the ARCH loading, $\Lambda_1$ a gap (not Part XII's
  prices of risk), $\eta_1$ a dollar shock (not a ratio), $Z_1$ a number (not Chapter 32's matrix), $a$ a probability,
  $q$ a share of investors, and $\kappa$ a decay rate (not the Campbell–Shiller constant).

**Mismatches with `docs/CURRICULUM.md`** (not edited, as the spec says):
- The curriculum's `LiquiditySpiral` is "a seeded shock, rising margins, forced sales and the price path". The task
  spec asks for the price–quantity plane with the star and a loop button, which is what I built.
- The curriculum lists the data as "simulated (seeded)". Both models are closed forms and linear systems, so nothing
  is seeded; the numbers test names its inputs instead of seeds.

**Links.** Chapters 5 and 7 are linked. Chapter 58 is not merged, so the Hook names *Intermediary asset pricing* by
title ("Part XVI opens with …", which is true of the merged site, as chapter 57 already says). Chapter 60 is named only
in "Recap & next up", by title.

**Verified revision.** The commit that adds this file, on top of `011eb7c` rebased onto `origin/main` at `882c4d9`. I
ran `npm ci`, `npm test`, `npm run build`, `npm run screenshots -- 59-slow-moving-capital-and-liquidity-spirals` and
`npm run clickthrough -- 59-slow-moving-capital-and-liquidity-spirals` on the final tree.

**Where jobs ran.** Everything ran on this MacBook: `npm ci`, the tests, the build, the screenshots, the click-through
and small scratch scripts in `/tmp` (closed forms and linear systems, seconds each). Nothing reads CRSP, option or
tick data, so nothing went to the cluster or the CEMFI PC. One scratch slider sweep ran past two minutes; I stopped it
by PID and reran a smaller grid.

**Proposed follow-ups.**
- `recoveryRate` could return the fit's intercept, so a widget can draw the fitted line $Ce^{-\kappa t}$ itself.
- `liquiditySpirals.ts` could export the speculators' wealth $W_1$ at a price, so the star needs no probe market.

## Voice review

| Rule of §1 | A line of the chapter that follows it |
|---|---|
| Picture first, then the formula | The Intuition shows `SlowCapital` and `LiquiditySpiral` ("Drag the wealth shock $\eta_1$ … to −5: nothing happens. At −6 the liquid equilibrium is gone") before any formula appears in the Formalisation. |
| Data before theory, where we can | No public data exist for these models, so the Hook opens with Duffie's evidence: "deleted stocks lost about 8% on the announcement day and another 6% by the deletion date, and the loss was gone 60 days later (pdf pp. 2–3)." |
| One idea per section | Intuition: who is there to buy. Each Formalisation subsection carries one step: the funding constraint, VaR margins, supply and demand, the jump, the spirals, slow capital. |
| Start with a question the reader has | "If a price is too low and you can see that it will come back, why don't you, or anyone else, buy at once?" |
| Write to one reader, as "you" | "If you lend to the speculators, you set $m^+_1$ so that a price fall larger than the margin has probability $\pi$." |
| Give the honest version | "Our gaps match the shape and timing of his Figures 5 and 6, but not the price levels his Figure 5 prints, so the widget plots the gap $P_t - P_\infty$." |
| Say what the evidence can and cannot show | "Every number below comes from these models, not from data." |
| Don't skip steps in derivations | The VaR margin from $\pi = \Phi((\Lambda_1 - m^+_1)/\sigma_2)$, the customer's first-order condition, the differentiation of the clearing condition in $\eta_1$ line by line, and the steady state $P_\infty$ from each cohort's holding are all written out. |
| Graduate rigour comes in gradually | Part XVI is ●●●: implicit differentiation and dynamic clearing, each read in words ("a dollar lost cuts the position by $1/m^+_1$ shares, and two customers … absorb them"). |
| Papers in our own words | "In an electronic order book, new bids refill the book within seconds of a large sale (pdf pp. 3–4)." No text, figure or table is copied. |

## Numbers in the prose

All tests are in `tests/chapter59-numbers.test.ts`; the describe blocks are "Brunnermeier & Pedersen" (BP) and
"Duffie" (D). Inputs of the models (σ = 5, θ = 0.3, π = 1%, $P_0$ = 130, $Z_1$ = 40, γ = 0.025, $x_0$ = 0, 750,
$v_0$ = 140, $\Delta v_1$ = −20, $\sigma_2$ = 11; Z = 2, γ = 1, R^f = 1%, σ_D² = 0.1, q = 0.8, k = 32) are pinned in the
first test of each block. Slider settings the reader is told to choose (η₁ = −5, −6, 50; θ = 0; $x_0$ = 2; q = 0.95)
are inputs, not results.

| Number in the prose | Where | Test |
|---|---|---|
| 0.225 | Intuition, Formalisation | D: "k = 32: mass 0.225, …" |
| 6.64 (gap at date 1) | Intuition | D: "k = 32: …" |
| 0.75 at date 26 (overshoot) | Intuition, Formalisation | D: "k = 32: …" |
| κ = 0.074, half-life 9.3 | Intuition, Formalisation, quiz | D: "κ, κk and half-lives …" |
| 1.50 and κ = 0.296 at k = 8 | Intuition | D: "κ, κk and half-lives …" |
| 120, 119.64, 86.53; the market sits at 120 | Intuition, Formalisation | BP: "the three equilibria at η₁ = 0 …" |
| −5 keeps 120; at −6 the price is 86.14, 28.2% lower, after 0.8% of capital | Intuition, Recap | BP: "the jump: …" |
| Φ⁻¹(0.99) = 2.326 | Formalisation | BP: "the example: inputs, …" |
| margins 11.63, 18.61, 41.97 | Formalisation | BP: "margins at 130, 120 and 86.53, …" |
| 744.4 | Formalisation | BP: "margins at 130, 120 and 86.53, …" |
| 43.47, 17.87, $|\Lambda_1|$ = 33.47, $\phi_1$ = 1.80 | Formalisation | BP: "margins at 130, 120 and 86.53, …" |
| $\eta_1 \ge -5.57$ | Formalisation | BP: "the jump: …" |
| θ = 0.30 keeps, 0.31 loses the liquid equilibrium; 83.19 | Formalisation | BP: "the ARCH loading: …" |
| direct 0.0360 (3.6 cents), $g_m$ = 0.449, total 0.0655, 0.0522, 0.0595 | Formalisation | BP: "the spirals at 86.53: …" |
| informed: 114.89, direct 0.0739, total 0.0199, $g_m$ = −2.70 | Formalisation | BP: "informed lenders: …" |
| $P_\infty = -20$ if everyone trades every period | Formalisation | D: "everyone trading every period (q = 0) …" |
| $P_\infty = -22.80$, $P_1 = -29.44$, 1.90 of the 2 shares | Formalisation | D: "k = 32: …" |
| κ = 0.296, 0.149, 0.074; κk = 2.37, 2.38, 2.38; half-lives 2.3, 4.7, 9.3 | Formalisation, quiz | D: "κ, κk and half-lives …" |
| Playground: 81.03; 0.0545, 0.0330, 0.0161, 0.0023, 0.0030; liquid again at η₁ = 50 | Playground | BP: "playground, x₀ = 2: …" |
| Playground: margin 11.63 at every price, stays at 120 | Playground | BP: "playground, θ = 0: …" |
| Quiz: 0.036, 0.45, ≈ 0.065, ≈ 0.052 | Check yourself | BP: "quiz and recap: …" (the inputs are the rounded 0.0360 and 0.449 of "the spirals at 86.53") |
| Quiz: 18.6 (a distractor, twice the half-life) | Check yourself | D: "κ, κk and half-lives …" |
| 6 out of 750, 120 to 86.14 | Recap | BP: "the jump: …" |

Numbers quoted from the papers, not computed: Duffie's 61 deletions, December 1990 to July 2002, and 60 days, and
Chen, Noronha & Singhal's 8% and 6% as Duffie reports them (pdf pp. 2–3); Brunnermeier & Pedersen's "about 86.5"
(pdf p. 25). Page and proposition numbers are citations.
