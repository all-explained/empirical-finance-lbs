# TASK-223 outcome: Chapter 65, Does peer review help predict returns?

## Acceptance

- [x] `npm test` and `npm run build` pass; `astro check` reports 0 errors, 0 warnings.
  Evidence: `npm ci` exit 0. `npm test`: "Test Files 135 passed (135)", "Tests 1795 passed (1795)", with
  `tests/chapter65-numbers.test.ts` (12 tests) and `tests/notation.test.ts` green. `npm run build` exits 0;
  `astro check` prints "Result (373 files): 0 errors, 0 warnings" (one hint, an unused import in
  `src/lib/finance/news.ts`, which this PR does not touch).
- [x] `npm run screenshots -- 65-does-peer-review-help-predict-returns` passes in both themes at desktop and phone
  size, and I inspected the images; the same for `29-multiple-testing`. Evidence: four ✓ lines for each chapter,
  exit 0. I also captured the widget at 1280px and 375px in both themes, the CAPM view of the second copy, and the
  Formalisation sections at 375px, and read them. Fixed on the way: four display formulas were wider than a 375px
  phone (now split with `aligned`), one readout row wrapped at 375px (now two rows), and the noise slider's value
  wrapped at desktop width (shorter label). A Playwright check finds no `.katex-display` wider than its box, no
  readout row taller than one line and no horizontal overflow at 1280px, 375px or 360px in either theme.
  Chapter 29's widget shows the same readout as before (40 of 300, 28 of 30, 12 of 270, 2 missed, 30%, 13.5).
- [x] `npm run clickthrough -- 65-does-peer-review-help-predict-returns` passes and reports every widget of the
  chapter; the click-through of chapter 29 still passes. Evidence: exit 0, two ✓ lines (the preset appears twice),
  10 actions at 1280px and 10 at 360px each: segmented "Returns" options "Raw", "CAPM", "FF3 + Mom"; slider "Noise of
  mined signals σ, a year"; slider "Mean lost after the sample −Δμi/μi"; button "New seed". Chapter 29: exit 0,
  MultipleTesting 15 actions and ZooChart 6 actions at both widths.
- [x] The six `section-tag` headings are in template order. Evidence: `grep -n 'section-tag'` prints Hook (line 14),
  Intuition (31), Formalisation (75), Playground (267), Check yourself (279), Recap & next up (305).
- [x] No hex colour in the chapter or its widget. Evidence: the Verify command prints "no hex colours", and
  `grep -cE '#[0-9a-fA-F]{3,8}\b'` gives 0 for the chapter and `src/components/plots/peerReviewSample.ts`. Colours:
  published squares and line `var(--c-signal)` (solid), mined circles and line `var(--c-prob)` (dashed), shrinkage
  line `var(--c-model)` (dotted), 45-degree line `var(--text-muted)` (thin, labelled). Shape (square or circle) and
  dash pattern tell the groups apart, so colour is never the only cue.
- [x] The `MultipleTesting` preset and the prose numbers compute through `peerReview.ts`, and every simulation is
  seeded through `src/lib/math/rng.ts`. Evidence: `peerReviewSample.ts` calls `publishedDecay`, `matchToPublished`,
  `selectAndNormalise`, `impliedDecay` and `meanNoise`, and loads data with `useLoaded`, `loadSeries` and
  `loadOsapSignals`; no formula is repeated. The mined signals come from `matchToPublished`, which draws with
  `normalRng`, on seed 65 (`defaultSeed`) plus one per "New seed". The numbers test imports the same helpers.
- [x] The outcome holds a voice review and a table of every number in the prose with its test. Evidence: the
  sections "Voice review" and "Numbers in the prose" below.
- [x] The prose is 1,500–3,000 words. Evidence:
  `awk 'NR>8' src/content/chapters/65-does-peer-review-help-predict-returns.mdx | grep -v '^import ' | awk '/^\$\$/{m=!m; next} !m' | wc -w`
  prints 2858. Frontmatter, imports and display math are left out, as in earlier outcomes.
- [x] `git ls-files | grep -ciE '\.pdf$|^source/'` prints 0 and exits 1, which DEC-002 accepts.

## Summary

### What

- `src/content/chapters/65-does-peer-review-help-predict-returns.mdx`, Part XVII, chapter 65, difficulty 3,
  prerequisites [21, 29]. Sections:
  1. Hook: the question, the 132 OSAP predictors that keep 50.3 bps of 100, and the paper's mined strategies.
  2. Intuition: the scatter, the two forces behind decay, and how the paper's miner works and why it finds the same
     themes (pdf pp. 2, 7–8).
  3. Formalisation: eq. (1) as a conditional expectation and the decay $d$; the filters, retention and its
     month-clustered standard error; eq. (2) and the table of raw, CAPM and FF3 + momentum retention beside the
     paper's; the event-time path; the model of Appendix A (eqs. 3–7); shrinkage as Chapter 50's update, derived
     step by step, with the filter argument in a plain `<details>`; the decay shrinkage alone implies and the
     calibration stated openly; the paper's results by theory category, named as theirs.
  4. Playground: the preset again, with CAPM, FF3 + momentum and low-noise prompts.
  5. Check yourself: three `Quiz` questions, every symbol in KaTeX.
  6. Recap & next up: four bullets, a sentence on *Asset embeddings* (named by title, not merged) and
     Chapter 30, and *The zero-beta rate* by title.
- `MultipleTesting` takes an optional `preset="peer-review"`. The default renders the Chapter 29 view unchanged
  (the old body, now the inner `StrategySearch`); the preset renders `PublishedAgainstMined`.
- `src/components/plots/peerReviewSample.ts`: the data hook and the settings that the widget and the test share.
- `tests/chapter65-numbers.test.ts`: every number in the prose.

Links: Chapters 21, 29, 30 and 50, each checked with `ls src/content/chapters/`. Chapter 64 is not merged, so it is
named by title only.

### Notation

No new symbol, so `docs/STYLE_GUIDE.md` is unchanged. Every symbol is in the Part XVII table of §3 (TASK-217).
Replacements of the curriculum's symbols:

| Curriculum | Chapter (§3) | Why |
|---|---|---|
| $\hat\mu^{\text{IS}}$ | $\bar R^{\text{IS}}_i$ | A hat is a posterior mean in Part XIV; returns are simple, so capital $R$ |
| $\mu^{\text{OOS}}$ | $\bar R^{\text{PS}}_i$ | OOS labels the out-of-sample $R^2$ of Chapters 13 and 53; the paper says post-sample |
| $\sigma_e$ | $\sigma_e$ (kept) | Listed in §3 as the sampling sd of $\bar R^{\text{IS}}_i$, $\sigma/\sqrt T$ |
| $\sigma_\mu$ | $\sigma_\mu$ (kept) | Listed in §3 as the prior sd of $\mu_i$ across signals |

### Mismatches with `docs/CURRICULUM.md` (not edited)

1. Key math writes $\hat\mu^{\text{IS}}$ and $\mu^{\text{OOS}}$; the chapter follows §3, as above.
2. Data says "simulated (seeded)". As the spec asks, the published side uses `osap-ls-monthly`, `osap-signals`,
   `ff3-monthly` and `mom-monthly`; only the mined side is seeded.
3. Goals say "after publication". The paper and the chapter measure after the end of the original sample, which
   comes before publication.

### Deviations

1. The returns `Segmented` has three options, Raw, CAPM and FF3 + Mom, not two: both factor adjustments the paper
   reports, so the reader can see the 60%-against-52% ordering.
2. "The fitted line of each group" is the line through the origin whose slope is the group's mean retention, the
   paper's statistic, not an OLS slope. The caption says so.
3. The preset appears twice, in Intuition and in Playground, as Chapter 50 does with its widgets.
4. The shrinkage line uses the seeded universe's prior (`defaultPrior`) and each published predictor's $\sigma_e$ at
   the slider's volatility, through `impliedDecay`. The two sliders move only the mined side; the published squares
   are data.
5. The plot draws at most 400 of the selected mined signals (every k-th); the readout uses all of them.
6. No animation, so `useTweened` and issue #120 do not apply, and `prefers-reduced-motion` needs nothing.

### Checks with Playwright, beyond the Verify list

- Default readout: 132 predictors, 132,000 drawn, 26,946 kept, 50.3%, 51.2%, 60.7%, seed 65, as the prose says.
- "Mean lost after the sample" at 0% (Home key): mined retention 60.5%.
- CAPM on the second copy: 129 predictors, 129,000 drawn, 26,133 kept, 57.1%, 50.9%.
- Keyboard: ArrowRight moves the focused noise slider from 0.15 to 0.16.

### Where jobs ran

All on this MacBook: `npm ci`, `npm test`, `npm run build`, screenshots, click-through and the Playwright checks.
They read only committed aggregate series (`osap-ls-monthly`, `osap-signals`, `ff3-monthly`, `mom-monthly`) and
seeded simulations. Nothing reads CRSP, option or tick data, so nothing went to the cluster or the CEMFI PC.

### Verified revision

The branch `goal/course-site/task-223` on `origin/main` at 78fb227. The only change after the verified tree is this
outcome file.

### Proposed follow-ups

None.

## Voice review (`docs/STYLE_GUIDE.md` §1)

| Rule | Line of the chapter |
|---|---|
| Picture first, then the formula | Intuition shows the scatter and its three lines ("The dotted line is what the next section derives: the retention you would expect from luck alone") before Formalisation writes the shrinkage formula. |
| Data before theory, where we can | The Hook opens on OSAP: "After the sample, the average predictor earns 50.3 bps, with a standard error of 7.0 bps. Half the mean is gone." |
| One idea per section | Intuition: "Two clouds and a 45-degree line". Playground: "Pull the two forces apart". Each Formalisation subsection makes one point, for example "Shrinkage: Chapter 50's update, across signals". |
| Start with a question the reader actually has | "How much of its in-sample mean should you expect to earn after the sample ends?" |
| Write to one reader, as "you" | "You hold a trading signal with an in-sample $t$-statistic above 2." |
| Give the honest version | "So the mined line near 51% checks the calibration; it is not a finding. The finding is on the published side: 50.3% on our data, which nothing was tuned to." |
| Say what the evidence can and cannot show | The table gives retention, standard errors clustered by month, counts, `osap-ls-monthly` from January 1963 to December 2024; "These are their results, which our data cannot reproduce, because our files do not record the categories." |
| Don't skip steps in derivations | The posterior mean goes from precision weights to the curriculum's form in four displayed steps, and the reason the filter drops out is in a `<details>` block. |
| Graduate rigour comes in gradually | A ●●● chapter with conditional expectations and a normal–normal update, each with a plain reading: "The estimate is pulled toward the average signal $\bar\mu$." |
| Papers in our own words | Chen, Lopez-Lira & Zimmermann's eq. (1), miner (pdf p. 7), themes (p. 2), filters (pp. 12–13), Appendix A (p. 28) and Table 4 (p. 19) are retold and cited by pdf page; McLean & Pontiff (2016) only as the paper describes them (pp. 5, 29). No text, figure or table is copied. |

## Numbers in the prose

All tests are in `tests/chapter65-numbers.test.ts`. Seed 65 is `PEER_REVIEW_SEED` (`defaultSeed`). Data: committed
`osap-ls-monthly` (1963-01 to 2024-12) and `osap-signals`, with `ff3-monthly` and `mom-monthly`. Numbers quoted from
the paper (29,000; about 50%; 242; 29,315; about half; 1963–1980; 212; 60% and 52%; 56, 60 and 68 bps; 173;
20%, 61%, 20%; 14.5%; 65, 55, 43; 9, 4, 5; 31, 17, 21) are citations with pdf pages, not recomputed. In the quiz,
80 bps and $\sigma_\mu = \sigma_e$ are a made-up example (retention 1/2).

| Number in the prose | Where | Test |
|---|---|---|
| 165 predictors; 132 kept; 50.3 bps of 100; s.e. 7.0 bps | Hook, Recap | `hook: 165 predictors, 132 kept, 50.3 bps of 100 after the sample, s.e. 7.0 bps` |
| 1,000 signals per predictor; 132,000 drawn; 26,946 kept; 51.2%; shrinkage 60.7% | Intuition, try this | `widget default: 1,000 per predictor, 26,946 of 132,000 kept, 51.2%; shrinkage alone 60.7%` |
| No change in means: 60.5%; noise 30% a year: 23.8% | Intuition, try this | `try this: no change in means gives 60.5%; noise at 30% a year gives 23.8%` |
| Nine years; 3, 24 and 6 dropped; 132 left; 576 months | Formalisation | `filters: 3 short, 24 per paper, 6 below t = 2, 576 months; nine years is 108 months` |
| Raw 50.3% (7.0) 132; CAPM 57.1% (5.4) 129; FF3 + momentum 60.8% (4.4) 117 | Table, Playground, Recap | `table: raw 50.3% (7.0), CAPM 57.1% (5.4), FF3 + momentum 60.8% (4.4); kept 132, 129, 117` |
| Each gap within two standard errors | Below the table | `every gap to the paper (56, 60 and 68 bps) is within two of our standard errors` |
| January 1963 to December 2024 | Formalisation | `sample: January 1963 to December 2024` |
| 98.6 bps before month 0; 112 at month 0; 67 at month 60; 48 at month 120 | Event-time path | `event time: 98.6 bps on average before month 0, 112 at month 0, 67 at month 60, 48 at month 120` |
| $\sigma_\mu$ = 29 bps; 15% a year; 336 months; $\sigma_e$ = 23.6 bps; 60.2%; 60 bps to 36 bps | Shrinkage | `shrinkage at 336 months: sigma_mu 29 bps, sigma_e 23.6 bps at 15% a year, retention 60.2%, 60 bps to 36` |
| Implied retention 60.7%, decay 39.3%; measured 49.7%; 10.4 points | Shrinkage, quiz 3, Recap | `implied decay 39.3% against measured 49.7%, so 10.4 points for the change in means` and the widget-default test |
| 6,000 of 29,000; universe of 29,000 keeps 20.8%; 15.2%; 51 bps | Calibration | `calibration: 6,000 of 29,000; the universe of 29,000 keeps 20.8%; lost share 15.2%; 51 bps` |
| CAPM mined 50.9%; noise 5% a year: dotted line 92.5% | Playground, try this | `playground: CAPM mined 50.9%; noise at 5% a year puts the shrinkage line at 92.5%` |
