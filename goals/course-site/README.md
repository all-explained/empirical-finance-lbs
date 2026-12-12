# Empirical Finance course site: scaffold and reference chapters

Goal `course-site` · format `goal/v2`. Live status is derived from GitHub and git and is
never written here: run `goal status course-site` or `goal tui`.

Build the site, curriculum, style guide and real-data pipeline for an interactive 3Blue1Brown-style course on empirical asset pricing (from zero to PhD level, following the LBS E164 topic list), and finish two polished reference chapters that later chapters copy.

## Context, scope and non-goals

Today the repo holds only a README. The model is `all-explained/options-explained` (local copy at
`~/GitHub/options-explained`): Astro + MDX + KaTeX + React/Mafs widgets + Vitest, deployed to GitHub Pages.

The course follows the topic list of the LBS PhD course E164 "Financial Economics II: Empirical Finance".
The outline PDF lives at `source/course-outline-e164-spr26.pdf` in the main checkout. `source/` is
git-ignored, so worker worktrees do not contain it: specs give absolute paths.

In scope: the site skeleton, `docs/CURRICULUM.md` (a Foundations part first, then the outline's weeks),
`docs/STYLE_GUIDE.md` with notation and colours, a reproducible pipeline for real public data, two
polished reference chapters (M-2), and then all 66 chapters of the curriculum, with their widgets and
library maths. Since 2026-10-22 the owner has widened the goal: one milestone per Part (M-3 is Part I,
M-4 is Part II, and so on up to M-19 for Part XVII). Only M-3 is detailed up front. Each later milestone
opens with a `Plan: decompose M-n` task that the orchestrator handles. Each chapter is one task and one PR.
Chapters, widgets and the maths libraries behind them go to claude opus high. Data downloads, scaffolding
and fixes go to codex gpt-6.1-sol high.

Non-goals: problem sets, exam material, and any LBS course material (slides, problem sets) other than the
topic list.

## Risks and open questions

- **No owner approval gates.** On 2026-10-23 the owner removed the "owner reads and approves" step. A Part read-through
  task is now done by the orchestrator: it checks that the chapters build, pass screenshots and click-through, and read
  well, then runs `goal done`. The owner can still send changes at any time; each change becomes a new task.

- **Missing readings.** Five readings are not in `source/papers/` (see `docs/READINGS.md`): the books Cochrane
  (2005), Campbell (2018), Campbell, Lo and MacKinlay (1997), Duffie (2001) and Singleton (2006). A chapter states
  no fact taken from a reading it does not have. It lists the reading under further reading in the short form.
- **CRSP data.** The owner supplies the CRSP daily file at `/Users/jesusvillotamiranda/Desktop/CRSP_full_fetch.csv.gz`
  (about 7 GB compressed, 112 million rows, from 1986). Workers read it from that absolute path and never
  copy it into a worktree. Only small aggregate series (portfolio or market level) may be committed, never
  security-level rows. The owner confirmed on 2026-10-22 that publishing such aggregates in the public repo is within the CRSP licence.
- **Cost.** About 64 chapter tasks and 40 to 60 library or data tasks. Expect several days of runs and one
  review per PR.
- **Copyright.** The outline PDF and the papers in `source/papers/` are private inputs. They are never
  committed. Chapters explain papers in our own words and cite them; they do not reproduce figures or tables.
- **Data downloads.** A source may block automated download or change its file layout. TASK-004 then
  blocks with the exact file the owner must download.
- **Licences of data.** Each dataset's terms go in `docs/DATA.md`. Redistributing small derived JSON is
  assumed to be fine for these public academic sources; TASK-004 flags any source where it is not.
- **Assumptions.** Site title "Empirical Finance, Explained". English. The lecturer is not named on the site.
- **Open question.** Paper PDFs: the owner supplies them per chapter (TASK-007). If this is too much work,
  a worker could try open versions (SSRN, NBER, authors' pages) first.

## Plan structure

<!-- goal:graph:start -->
```mermaid
flowchart TD
  subgraph M_1["M-1 · Site and plan"]
    DEC_001{{"DEC-001 Choose the two reference chapters"}}
    DEC_002{{"DEC-002 May delivery accept grep status 1 when the forbidden tracked-file count is zero?"}}
    TASK_001["TASK-001 Scaffold the site from the options-explained stack"]
    TASK_002["TASK-002 Write docs/CURRICULUM.md from the course outline"]
    TASK_003["TASK-003 Write the style guide, notation macros and colour tokens"]
    TASK_004["TASK-004 Build the public-data pipeline and typed loaders"]
    TASK_005["TASK-005 Sync src/data/curriculum.ts with the curriculum"]
    TASK_008["TASK-008 Download every outline paper into source/papers/ and commit docs/READINGS.md"]
  end
  subgraph M_2["M-2 · Reference chapters"]
    TASK_006["TASK-006 Plan: decompose M-2"]
    TASK_007["TASK-007 Put the reference chapters' papers in source/papers/"]
    TASK_009["TASK-009 Add the widget click-through script"]
    TASK_010["TASK-010 Library: return arithmetic"]
    TASK_011["TASK-011 Library: OLS with White and Newey–West standard errors"]
    TASK_012["TASK-012 Library: predictive regressions and AR(1) horizon slopes"]
    TASK_013["TASK-013 Reference chapter 1: Returns"]
    TASK_014["TASK-014 Reference chapter 9: Time-varying expected returns"]
    TASK_015["TASK-015 Owner reads both reference chapters and approves how they read"]
    TASK_016["TASK-016 Fix the preview port and the click-through slider label"]
    TASK_017["TASK-017 Allow Part XVII in the chapter schema"]
  end
  subgraph M_3["M-3 · Part I: Foundations"]
    TASK_018["TASK-018 Library: sample moments and Sharpe ratio"]
    TASK_019["TASK-019 Library: small linear algebra (inverse, eigen, matrix power)"]
    TASK_020["TASK-020 Library: mean–variance portfolios and beta"]
    TASK_021["TASK-021 Library: Euler equation, SDF and Hansen–Jagannathan bound"]
    TASK_022["TASK-022 Chapter 2: Expected return and risk"]
    TASK_023["TASK-023 Chapter 3: Regression and standard errors"]
    TASK_024["TASK-024 Chapter 4: Autocorrelation and Newey–West"]
    TASK_025["TASK-025 Chapter 5: Persistence: AR(1) and VAR"]
    TASK_026["TASK-026 Chapter 6: Principal components"]
    TASK_027["TASK-027 Chapter 7: Mean–variance and the CAPM"]
    TASK_028["TASK-028 Chapter 8: The Euler equation and the stochastic discount factor"]
    TASK_029["TASK-029 Owner reads Part I and approves how it reads"]
  end
  subgraph M_4["M-4 · Part II: Return predictability: the evidence"]
    TASK_030["TASK-030 Plan: decompose M-4"]
    TASK_046["TASK-046 Library: Campbell–Shiller log-linearisation and variance shares"]
    TASK_047["TASK-047 Library: VAR news decomposition and the dog test"]
    TASK_048["TASK-048 Library: Stambaugh bias and simulated test size"]
    TASK_049["TASK-049 Chapter 10: The Campbell–Shiller decomposition"]
    TASK_050["TASK-050 Chapter 11: Cash-flow and discount-rate news"]
    TASK_051["TASK-051 Chapter 12: Stambaugh bias"]
    TASK_052["TASK-052 Owner reads Part II and approves how it reads"]
  end
  subgraph M_5["M-5 · Part III: Return predictability: out of sample and beyond"]
    TASK_031["TASK-031 Plan: decompose M-5"]
    TASK_053["TASK-053 Library: out-of-sample forecasts, Clark–West and certainty-equivalent gains"]
    TASK_054["TASK-054 Data: quarterly consumption, wealth and labour income for cay"]
    TASK_055["TASK-055 Library: cointegration, dynamic OLS and cay"]
    TASK_056["TASK-056 Library: option strips, SVIX and the Martin lower bound"]
    TASK_057["TASK-057 Chapter 13: Out-of-sample predictability"]
    TASK_058["TASK-058 Chapter 14: The consumption–wealth ratio"]
    TASK_059["TASK-059 Chapter 15: Expected returns from option prices"]
    TASK_060["TASK-060 Orchestrator reads Part III and signs it off"]
    TASK_080["TASK-080 Part III fixes from the read-through"]
  end
  subgraph M_6["M-6 · Part IV: Cross-sectional tests"]
    TASK_032["TASK-032 Plan: decompose M-6"]
    TASK_061["TASK-061 Library: the F distribution, time-series factor regressions and GRS"]
    TASK_062["TASK-062 Library: two-pass regressions, Fama–MacBeth and the Shanken correction"]
    TASK_063["TASK-063 Chapter 16: Time-series tests and the GRS statistic"]
    TASK_064["TASK-064 Chapter 17: Cross-sectional regressions and Fama–MacBeth"]
    TASK_065["TASK-065 Chapter 18: Errors in variables and the Shanken correction"]
    TASK_066["TASK-066 Orchestrator reads Part IV and signs it off"]
    TASK_079["TASK-079 Part IV fixes from the read-through"]
  end
  subgraph M_7["M-7 · Part V: Factors, anomalies and conditional models"]
    TASK_033["TASK-033 Plan: decompose M-7"]
    TASK_067["TASK-067 Data: French 2×3 sorts and daily factors"]
    TASK_068["TASK-068 Data: published anomaly portfolios from Open Source Asset Pricing"]
    TASK_069["TASK-069 Library: factor models beyond FF3, 2×3 sorts, momentum and spanning tests"]
    TASK_070["TASK-070 Library: anomaly t-statistics across the factor zoo"]
    TASK_071["TASK-071 Library: conditional betas, scaled factors and the scaled CCAPM"]
    TASK_072["TASK-072 Library: rolling and short-window betas and the Lewellen–Nagel alpha bound"]
    TASK_073["TASK-073 Chapter 19: Size and value"]
    TASK_074["TASK-074 Chapter 20: Momentum"]
    TASK_075["TASK-075 Chapter 21: Anomalies and the factor zoo"]
    TASK_076["TASK-076 Chapter 22: Conditional factor models"]
    TASK_077["TASK-077 Chapter 23: Does the conditional CAPM explain anomalies?"]
    TASK_078["TASK-078 Orchestrator reads Part V and signs it off"]
    TASK_081["TASK-081 Part V notation, guide rows and Part VI bridge"]
    TASK_082["TASK-082 Part V Mom naming, t-statistics, caption and attribution"]
    TASK_083["TASK-083 Share one series-loading hook across chapter widgets"]
    TASK_084["TASK-084 Part V notation, guide rows and Part VI bridge"]
  end
  subgraph M_8["M-8 · Part VI: GMM and tests of asset pricing models"]
    TASK_034["TASK-034 Plan: decompose M-8"]
    TASK_085["TASK-085 Library: GMM estimation, the J test and the chi-square distribution"]
    TASK_086["TASK-086 Library: linear SDF models by GMM and the Hansen–Jagannathan distance"]
    TASK_087["TASK-087 Library: useless factors, the rank test and GRS-FAR confidence sets"]
    TASK_088["TASK-088 Chapter 24: The generalized method of moments"]
    TASK_089["TASK-089 Chapter 25: Efficient and feasible GMM"]
    TASK_090["TASK-090 Chapter 26: GMM for asset pricing models"]
    TASK_091["TASK-091 Chapter 27: Identification: weak and useless factors"]
    TASK_092["TASK-092 Orchestrator reads Part VI and signs it off"]
    TASK_093["TASK-093 Library: GMM estimation, the J test and the chi-square distribution"]
    TASK_094["TASK-094 Library: linear SDF models by GMM and the Hansen–Jagannathan distance"]
    TASK_095["TASK-095 Library: useless factors, the rank test and GRS-FAR confidence sets"]
    TASK_096["TASK-096 Chapter 24: The generalized method of moments"]
    TASK_097["TASK-097 Chapter 25: Efficient and feasible GMM"]
    TASK_098["TASK-098 Chapter 26: GMM for asset pricing models"]
    TASK_099["TASK-099 Chapter 27: Identification: weak and useless factors"]
    TASK_100["TASK-100 Orchestrator reads Part VI and signs it off"]
    TASK_101["TASK-101 Raise the Vitest default timeout so load does not fail tests"]
    TASK_110["TASK-110 Part VI prose and link fixes from the read-through (chapters 24, 26, 27)"]
    TASK_111["TASK-111 Part VI widget cleanup: drop identification data aliases (chapter 27)"]
  end
  subgraph M_9["M-9 · Part VII: The factor zoo and shrinkage"]
    TASK_035["TASK-035 Plan: decompose M-9"]
    TASK_102["TASK-102 Data: French 30 industry portfolios"]
    TASK_103["TASK-103 Library: random-factor fits, GLS R², traded-factor restrictions and R² confidence intervals"]
    TASK_104["TASK-104 Library: Bonferroni, Holm and Benjamini–Hochberg–Yekutieli, and seeded strategy searches"]
    TASK_105["TASK-105 Library: shrinkage SDF estimates, the elastic net and cross-validated R²"]
    TASK_106["TASK-106 Chapter 28: A skeptical look at asset pricing tests"]
    TASK_107["TASK-107 Chapter 29: Multiple testing"]
    TASK_108["TASK-108 Chapter 30: Shrinking the cross-section"]
    TASK_109["TASK-109 Orchestrator reads Part VII and signs it off"]
    TASK_121["TASK-121 Part VII fixes: chapter 28 notation, style guide rows and prose"]
    TASK_122["TASK-122 Part VII fixes: chapter 29 prose"]
    TASK_123["TASK-123 Part VII fixes: chapter 30 prose, formatter and comment"]
    TASK_124["TASK-124 Library: re-estimate assetPanel betas on the pre-2005 window (chapter 30)"]
  end
  subgraph M_10["M-10 · Part VIII: Latent factors and large cross-sections"]
    DEC_003{{"DEC-003 Add a `factors` option to simulateOmittedFactor (then resume to add the PC slider), or ship the widget without it?"}}
    TASK_036["TASK-036 Plan: decompose M-10"]
    TASK_112["TASK-112 Library: PCA factors, rotations, canonical correlations and latent-factor risk premia"]
    TASK_113["TASK-113 Library: instrumented PCA by alternating least squares, managed portfolios and the alpha test"]
    TASK_114["TASK-114 Library: characteristic portfolios from cross-sectional regressions, and factor-mimicking portfolios"]
    TASK_115["TASK-115 Library: the three-pass estimator and a seeded economy with an omitted factor"]
    TASK_116["TASK-116 Chapter 31: Latent and observable factors"]
    TASK_117["TASK-117 Chapter 32: Characteristics are covariances: IPCA"]
    TASK_118["TASK-118 Chapter 33: Characteristic-based mimicking portfolios"]
    TASK_119["TASK-119 Chapter 34: Risk premia with omitted factors"]
    TASK_120["TASK-120 Orchestrator reads Part VIII and signs it off"]
    TASK_125["TASK-125 Library: factors option for simulateOmittedFactor"]
    TASK_132["TASK-132 Part VIII notation: rename Chapter 31 matrix B to Psi"]
    TASK_133["TASK-133 Part VIII links: link chapters 30-33 and add the Part VII bridge"]
    TASK_134["TASK-134 Part VIII wording fixes in chapters 32 and 34"]
    TASK_135["TASK-135 Library: ipcaFit reuses rotateFactors and one symmetricPower"]
  end
  subgraph M_11["M-11 · Part IX: Consumption: data and the equity premium puzzle"]
    TASK_037["TASK-037 Plan: decompose M-11"]
    TASK_126["TASK-126 Data: annual real consumption and population from NIPA, 1929 on"]
    TASK_127["TASK-127 Library: consumption samples, lognormal consumption-CAPM pricing and the puzzle numbers"]
    TASK_128["TASK-128 Library: time averaging, the NIPA filter and its inverse"]
    TASK_129["TASK-129 Chapter 35: The equity premium and risk-free rate puzzles"]
    TASK_130["TASK-130 Chapter 36: Measuring consumption"]
    TASK_131["TASK-131 Orchestrator reads Part IX and signs it off"]
    TASK_150["TASK-150 Part IX sign-off fixes: bridge to Part X, chapter 36 wording, chapter 37 number, stale notes"]
  end
  subgraph M_12["M-12 · Part X: Habits, long-run risk and disasters"]
    TASK_038["TASK-038 Plan: decompose M-12"]
    TASK_136["TASK-136 Library: the Campbell–Cochrane habit model, its price–consumption ratio and Gauss–Hermite quadrature"]
    TASK_137["TASK-137 Library: Epstein–Zin pricing, the long-run risks solution, simulation and variance ratios"]
    TASK_138["TASK-138 Library: rare-disaster pricing, seeded disaster centuries and the relative entropy estimator"]
    TASK_139["TASK-139 Chapter 37: Internal and external habits"]
    TASK_140["TASK-140 Chapter 38: Long-run risk"]
    TASK_141["TASK-141 Chapter 39: Rare disasters and jump risk"]
    TASK_142["TASK-142 Orchestrator reads Part X and signs it off"]
    TASK_151["TASK-151 Part X sign-off fixes: numbers, widget label, wording, links and the Part XI bridge"]
    TASK_152["TASK-152 Part X fix: numbers in chapters 37 and 39"]
    TASK_153["TASK-153 Part X fix: HabitSimulator slider label"]
    TASK_154["TASK-154 Part X fix: wording in chapters 37 and 39"]
    TASK_155["TASK-155 Part X fix: cross-chapter links and Part XI bridge"]
    TASK_156["TASK-156 Part X fix: link chapter 40 from chapter 39 Next up"]
  end
  subgraph M_13["M-13 · Part XI: The term structure: facts"]
    TASK_039["TASK-039 Plan: decompose M-13"]
    TASK_143["TASK-143 Library: zero-coupon curves, forward and par rates, bond holding returns and the expectations-hypothesis yield"]
    TASK_144["TASK-144 Library: Campbell–Shiller and Fama–Bliss regressions by maturity and a seeded expectations-hypothesis world"]
    TASK_145["TASK-145 Library: the Cochrane–Piazzesi tent factor, its single-factor loadings and forecasts with yield principal components"]
    TASK_146["TASK-146 Chapter 40: Yields, forwards and bond returns"]
    TASK_147["TASK-147 Chapter 41: Testing the expectations hypothesis"]
    TASK_148["TASK-148 Chapter 42: Level, slope, curvature and bond risk premia"]
    TASK_149["TASK-149 Orchestrator reads Part XI and signs it off"]
    TASK_168["TASK-168 Part XI fix: link the next chapter in chapters 40, 41 and 42"]
    TASK_169["TASK-169 Part XI fix: style guide k and tp rows"]
    TASK_170["TASK-170 Part XI fix: wording in chapters 40 and 41"]
    TASK_171["TASK-171 Part XI fix: Hansen-Hodrick note, scree label and quiz math in chapter 42"]
  end
  subgraph M_14["M-14 · Part XII: Term structure models"]
    TASK_040["TASK-040 Plan: decompose M-14"]
    TASK_157["TASK-157 Data: the Svensson parameters of the GSW curve, end of month"]
    TASK_158["TASK-158 Data: FRED monthly activity and inflation, and federal debt held by the public to GDP"]
    TASK_159["TASK-159 Library: Gaussian affine term structure models, bond pricing recursions, risk-neutral yields and the term premium"]
    TASK_160["TASK-160 Library: the Adrian–Crump–Moench three-step estimator on GSW, with fitted yields and the term premium"]
    TASK_161["TASK-161 Library: spanning regressions of bond excess returns on yield components and macro variables, with the Bauer–Hamilton bootstrap"]
    TASK_162["TASK-162 Library: the corporate–Treasury spread, its regression on debt to GDP, and a demand curve for safe assets"]
    TASK_163["TASK-163 Chapter 43: Affine term structure models"]
    TASK_164["TASK-164 Chapter 44: Pricing the term structure with linear regressions"]
    TASK_165["TASK-165 Chapter 45: Spanned and unspanned factors"]
    TASK_166["TASK-166 Chapter 46: The convenience yield of Treasuries"]
    TASK_167["TASK-167 Orchestrator reads Part XII and signs it off"]
    TASK_179["TASK-179 Part XII fix: link the chain of chapters 42 to 46"]
    TASK_180["TASK-180 Part XII fix: say why two rows match in chapter 46 table"]
    TASK_181["TASK-181 Part XII fix: chapter 45 drops the reference to the curriculum"]
    TASK_182["TASK-182 Part XII fix: chapter 45 states the unit of n"]
    TASK_183["TASK-183 Part XII fix: SpanningBootstrap readout labels"]
  end
  subgraph M_15["M-15 · Part XIII: Horizons, entropy and the equity term structure"]
    TASK_041["TASK-041 Plan: decompose M-15"]
    TASK_172["TASK-172 Library: SDF entropy, the entropy bound from mean log excess returns and the Alvarez–Jermann permanent-component bound"]
    TASK_173["TASK-173 Library: entropy across horizons for loglinear SDFs, horizon dependence in the data, and the habit, long-run-risk and jump models"]
    TASK_174["TASK-174 Library: dividend strip prices and returns, put–call parity, the Lucas benchmark and Gormsen's two-factor equity term structure"]
    TASK_175["TASK-175 Chapter 47: Entropy bounds"]
    TASK_176["TASK-176 Chapter 48: Horizon dependence"]
    TASK_177["TASK-177 Chapter 49: Dividend strips and the equity term structure"]
    TASK_178["TASK-178 Orchestrator reads Part XIII and signs it off"]
  end
  subgraph M_16["M-16 · Part XIV: Learning"]
    TASK_042["TASK-042 Plan: decompose M-16"]
    TASK_184["TASK-184 Library: normal–normal updating, conjugate Bayesian regression, the Student t predictive distribution and the Kalman filter"]
    TASK_185["TASK-185 Library: portfolio choice under the predictive distribution, estimation risk across horizons, and a real-time Bayesian investor"]
    TASK_186["TASK-186 Library: learning the mean and persistence of consumption growth, a regime benchmark, and Epstein–Zin prices under learned beliefs"]
    TASK_187["TASK-187 Library: Bayesian pricing with many predictors, in-sample and out-of-sample predictability as J/N rises, and the ridge panel on portfolios"]
    TASK_188["TASK-188 Data: Survey of Professional Forecasters, individual forecasts of the 3-month bill and 10-year Treasury rates"]
    TASK_189["TASK-189 Library: experience-weighted returns, forecast-error regressions on survey data, and rational and diagnostic forecasters"]
    TASK_190["TASK-190 Chapter 50: Bayes updating and priors"]
    TASK_191["TASK-191 Chapter 51: Learning and portfolio choice"]
    TASK_192["TASK-192 Chapter 52: Learning about consumption dynamics"]
    TASK_193["TASK-193 Chapter 53: Learning in high dimensions"]
    TASK_194["TASK-194 Chapter 54: Experience, expectations and overreaction"]
    TASK_195["TASK-195 Orchestrator reads Part XIV and signs it off"]
  end
  subgraph M_17["M-17 · Part XV: Asset management"]
    TASK_043["TASK-043 Plan: decompose M-17"]
    TASK_196["TASK-196 Library: the Berk–Green fund economy, learning about skill, fund size, flows and survival"]
    TASK_197["TASK-197 Library: value added, gross and net alpha, tradable benchmarks with unequal lives, and persistence sorts on a seeded fund panel"]
    TASK_198["TASK-198 Library: benchmarked demand and prices, index weights at a size cut-off, and sharp and fuzzy regression discontinuity"]
    TASK_199["TASK-199 Chapter 55: Mutual funds in equilibrium"]
    TASK_200["TASK-200 Chapter 56: Measuring skill"]
    TASK_201["TASK-201 Chapter 57: Agency, benchmarking and indexing"]
    TASK_202["TASK-202 Orchestrator reads Part XV and signs it off"]
  end
  subgraph M_18["M-18 · Part XVI: Intermediaries and frictions"]
    TASK_044["TASK-044 Plan: decompose M-18"]
    TASK_203["TASK-203 Data: broker-dealer assets and liabilities from the Financial Accounts, and the He–Kelly–Manela capital ratio and factor"]
    TASK_204["TASK-204 Library: the He–Krishnamurthy intermediary economy, its price–dividend ODE, state-dependent risk premia and seeded capital shocks"]
    TASK_205["TASK-205 Library: the broker-dealer leverage factor, the capital ratio factor, and their two-pass tests on equity and Treasury portfolios"]
    TASK_206["TASK-206 Library: margin-constrained speculators and liquidity spirals, and the price path of a supply shock when capital moves slowly"]
    TASK_207["TASK-207 Library: covered interest parity, the cross-currency basis, the arbitrage round trip net of balance-sheet costs, and a seeded quarter-end panel"]
    TASK_208["TASK-208 Chapter 58: Intermediary asset pricing"]
    TASK_209["TASK-209 Chapter 59: Slow-moving capital and liquidity spirals"]
    TASK_210["TASK-210 Chapter 60: CIP violations and capital regulation"]
    TASK_211["TASK-211 Orchestrator reads Part XVI and signs it off"]
  end
  subgraph M_19["M-19 · Part XVII: Frontier topics"]
    TASK_045["TASK-045 Plan: decompose M-19"]
    TASK_212["TASK-212 Data: Livingston survey forecasts of the S&P 500, the 25 size and beta portfolios, the excess bond premium and the unemployment rate"]
    TASK_213["TASK-213 Library: characteristics-based demand, demand elasticities, market clearing, the investment-universe instrument and price impact on a seeded economy"]
    TASK_214["TASK-214 Library: fading-memory beliefs about dividend growth, survey-implied subjective risk premia, and the objective premia of predictive regressions"]
    TASK_215["TASK-215 Library: overreacting long-term growth forecasts, the prices they set, the forecast-error and return regressions, and excess volatility"]
    TASK_216["TASK-216 Library: asset embeddings from seeded portfolio holdings, cosine similarity, nearest neighbours and the valuation, comovement and masked-holding benchmarks"]
    TASK_217["TASK-217 Library: post-sample decay of published predictors, a seeded universe of data-mined signals, and shrinkage of in-sample means"]
    TASK_218["TASK-218 Library: the zero-beta rate, from the cross-sectional intercept to the minimum-variance zero-beta portfolio and its conditional GMM estimate"]
    TASK_219["TASK-219 Chapter 61: Demand systems"]
    TASK_220["TASK-220 Chapter 62: Subjective risk premia"]
    TASK_221["TASK-221 Chapter 63: Belief overreaction and the stock market"]
    TASK_222["TASK-222 Chapter 64: Asset embeddings"]
    TASK_223["TASK-223 Chapter 65: Does peer review help predict returns?"]
    TASK_224["TASK-224 Chapter 66: The zero-beta rate"]
    TASK_225["TASK-225 Orchestrator reads Part XVII and signs it off"]
  end
  TASK_002 --> DEC_001
  TASK_001 --> TASK_003
  TASK_001 --> TASK_004
  TASK_001 --> TASK_005
  TASK_002 --> TASK_005
  TASK_003 --> TASK_006
  TASK_004 --> TASK_006
  TASK_005 --> TASK_006
  DEC_001 --> TASK_006
  TASK_008 --> TASK_006
  DEC_001 --> TASK_007
  DEC_002 --> TASK_008
  TASK_011 --> TASK_012
  TASK_009 --> TASK_013
  TASK_010 --> TASK_013
  TASK_009 --> TASK_014
  TASK_012 --> TASK_014
  TASK_013 --> TASK_015
  TASK_014 --> TASK_015
  TASK_019 --> TASK_020
  TASK_018 --> TASK_022
  TASK_019 --> TASK_025
  TASK_019 --> TASK_026
  TASK_020 --> TASK_027
  TASK_021 --> TASK_028
  TASK_022 --> TASK_029
  TASK_023 --> TASK_029
  TASK_024 --> TASK_029
  TASK_025 --> TASK_029
  TASK_026 --> TASK_029
  TASK_027 --> TASK_029
  TASK_028 --> TASK_029
  TASK_022 --> TASK_030
  TASK_023 --> TASK_030
  TASK_030 --> TASK_031
  TASK_049 --> TASK_031
  TASK_031 --> TASK_032
  TASK_057 --> TASK_032
  TASK_032 --> TASK_033
  TASK_063 --> TASK_033
  TASK_033 --> TASK_034
  TASK_073 --> TASK_034
  TASK_034 --> TASK_035
  TASK_096 --> TASK_035
  TASK_035 --> TASK_036
  TASK_106 --> TASK_036
  TASK_036 --> TASK_037
  TASK_116 --> TASK_037
  TASK_037 --> TASK_038
  TASK_129 --> TASK_038
  TASK_038 --> TASK_039
  TASK_139 --> TASK_039
  TASK_039 --> TASK_040
  TASK_146 --> TASK_040
  TASK_040 --> TASK_041
  TASK_163 --> TASK_041
  TASK_041 --> TASK_042
  TASK_175 --> TASK_042
  TASK_042 --> TASK_043
  TASK_190 --> TASK_043
  TASK_043 --> TASK_044
  TASK_199 --> TASK_044
  TASK_044 --> TASK_045
  TASK_208 --> TASK_045
  TASK_025 --> TASK_047
  TASK_046 --> TASK_049
  TASK_046 --> TASK_050
  TASK_047 --> TASK_050
  TASK_048 --> TASK_051
  TASK_049 --> TASK_052
  TASK_050 --> TASK_052
  TASK_051 --> TASK_052
  TASK_054 --> TASK_055
  TASK_053 --> TASK_057
  TASK_055 --> TASK_058
  TASK_056 --> TASK_059
  TASK_057 --> TASK_060
  TASK_058 --> TASK_060
  TASK_059 --> TASK_060
  TASK_061 --> TASK_062
  TASK_061 --> TASK_063
  TASK_062 --> TASK_064
  TASK_062 --> TASK_065
  TASK_063 --> TASK_066
  TASK_064 --> TASK_066
  TASK_065 --> TASK_066
  TASK_067 --> TASK_069
  TASK_068 --> TASK_070
  TASK_067 --> TASK_072
  TASK_069 --> TASK_073
  TASK_069 --> TASK_074
  TASK_069 --> TASK_075
  TASK_070 --> TASK_075
  TASK_071 --> TASK_076
  TASK_072 --> TASK_077
  TASK_073 --> TASK_078
  TASK_074 --> TASK_078
  TASK_075 --> TASK_078
  TASK_076 --> TASK_078
  TASK_077 --> TASK_078
  TASK_081 --> TASK_078
  TASK_082 --> TASK_078
  TASK_083 --> TASK_078
  TASK_085 --> TASK_086
  TASK_085 --> TASK_087
  TASK_085 --> TASK_088
  TASK_085 --> TASK_089
  TASK_086 --> TASK_090
  TASK_087 --> TASK_091
  TASK_088 --> TASK_092
  TASK_089 --> TASK_092
  TASK_090 --> TASK_092
  TASK_091 --> TASK_092
  TASK_093 --> TASK_094
  TASK_093 --> TASK_095
  TASK_093 --> TASK_096
  TASK_093 --> TASK_097
  TASK_094 --> TASK_098
  TASK_095 --> TASK_099
  TASK_096 --> TASK_100
  TASK_097 --> TASK_100
  TASK_098 --> TASK_100
  TASK_099 --> TASK_100
  TASK_110 --> TASK_100
  TASK_111 --> TASK_100
  TASK_102 --> TASK_106
  TASK_103 --> TASK_106
  TASK_104 --> TASK_107
  TASK_105 --> TASK_108
  TASK_106 --> TASK_109
  TASK_107 --> TASK_109
  TASK_108 --> TASK_109
  TASK_121 --> TASK_109
  TASK_122 --> TASK_109
  TASK_124 --> TASK_109
  TASK_112 --> TASK_115
  TASK_112 --> TASK_116
  TASK_113 --> TASK_117
  TASK_114 --> TASK_118
  TASK_115 --> TASK_119
  DEC_003 --> TASK_119
  TASK_125 --> TASK_119
  TASK_116 --> TASK_120
  TASK_117 --> TASK_120
  TASK_118 --> TASK_120
  TASK_119 --> TASK_120
  TASK_123 --> TASK_124
  TASK_126 --> TASK_127
  TASK_127 --> TASK_129
  TASK_127 --> TASK_130
  TASK_128 --> TASK_130
  TASK_129 --> TASK_131
  TASK_130 --> TASK_131
  TASK_132 --> TASK_133
  TASK_133 --> TASK_134
  TASK_132 --> TASK_135
  TASK_136 --> TASK_139
  TASK_137 --> TASK_140
  TASK_138 --> TASK_141
  TASK_139 --> TASK_142
  TASK_140 --> TASK_142
  TASK_141 --> TASK_142
  TASK_151 --> TASK_142
  TASK_156 --> TASK_142
  TASK_143 --> TASK_144
  TASK_143 --> TASK_145
  TASK_143 --> TASK_146
  TASK_144 --> TASK_147
  TASK_145 --> TASK_148
  TASK_146 --> TASK_149
  TASK_147 --> TASK_149
  TASK_148 --> TASK_149
  TASK_168 --> TASK_149
  TASK_169 --> TASK_149
  TASK_170 --> TASK_149
  TASK_171 --> TASK_149
  TASK_150 --> TASK_151
  TASK_139 --> TASK_152
  TASK_140 --> TASK_152
  TASK_141 --> TASK_152
  TASK_139 --> TASK_153
  TASK_140 --> TASK_153
  TASK_141 --> TASK_153
  TASK_152 --> TASK_153
  TASK_139 --> TASK_154
  TASK_140 --> TASK_154
  TASK_141 --> TASK_154
  TASK_153 --> TASK_154
  TASK_139 --> TASK_155
  TASK_140 --> TASK_155
  TASK_141 --> TASK_155
  TASK_154 --> TASK_155
  TASK_151 --> TASK_156
  TASK_159 --> TASK_160
  TASK_157 --> TASK_160
  TASK_159 --> TASK_161
  TASK_158 --> TASK_161
  TASK_158 --> TASK_162
  TASK_159 --> TASK_163
  TASK_160 --> TASK_164
  TASK_163 --> TASK_164
  TASK_161 --> TASK_165
  TASK_162 --> TASK_166
  TASK_164 --> TASK_167
  TASK_165 --> TASK_167
  TASK_166 --> TASK_167
  TASK_179 --> TASK_167
  TASK_180 --> TASK_167
  TASK_181 --> TASK_167
  TASK_182 --> TASK_167
  TASK_183 --> TASK_167
  TASK_168 --> TASK_170
  TASK_170 --> TASK_171
  TASK_172 --> TASK_173
  TASK_172 --> TASK_175
  TASK_173 --> TASK_176
  TASK_174 --> TASK_177
  TASK_175 --> TASK_178
  TASK_176 --> TASK_178
  TASK_177 --> TASK_178
  TASK_179 --> TASK_180
  TASK_179 --> TASK_181
  TASK_181 --> TASK_182
  TASK_182 --> TASK_183
  TASK_184 --> TASK_185
  TASK_184 --> TASK_186
  TASK_184 --> TASK_187
  TASK_184 --> TASK_189
  TASK_188 --> TASK_189
  TASK_184 --> TASK_190
  TASK_185 --> TASK_191
  TASK_186 --> TASK_192
  TASK_187 --> TASK_193
  TASK_189 --> TASK_194
  TASK_190 --> TASK_195
  TASK_191 --> TASK_195
  TASK_192 --> TASK_195
  TASK_193 --> TASK_195
  TASK_194 --> TASK_195
  TASK_196 --> TASK_197
  TASK_196 --> TASK_199
  TASK_197 --> TASK_200
  TASK_198 --> TASK_201
  TASK_199 --> TASK_202
  TASK_200 --> TASK_202
  TASK_201 --> TASK_202
  TASK_203 --> TASK_205
  TASK_204 --> TASK_208
  TASK_205 --> TASK_208
  TASK_206 --> TASK_209
  TASK_207 --> TASK_210
  TASK_208 --> TASK_211
  TASK_209 --> TASK_211
  TASK_210 --> TASK_211
  TASK_212 --> TASK_214
  TASK_212 --> TASK_218
  TASK_213 --> TASK_219
  TASK_214 --> TASK_220
  TASK_215 --> TASK_221
  TASK_216 --> TASK_222
  TASK_217 --> TASK_223
  TASK_218 --> TASK_224
  TASK_219 --> TASK_225
  TASK_220 --> TASK_225
  TASK_221 --> TASK_225
  TASK_222 --> TASK_225
  TASK_223 --> TASK_225
  TASK_224 --> TASK_225
  TASK_210 --> TASK_225
  classDef draft stroke-dasharray: 4 3
  classDef cancelled opacity:0.45
  classDef decision fill:#f3e8ff,stroke:#7c3aed
  class TASK_007 cancelled
  class TASK_084 cancelled
  class TASK_085 cancelled
  class TASK_086 cancelled
  class TASK_087 cancelled
  class TASK_088 cancelled
  class TASK_089 cancelled
  class TASK_090 cancelled
  class TASK_091 cancelled
  class TASK_092 cancelled
  class TASK_153 cancelled
  class TASK_154 cancelled
  class TASK_155 cancelled
  class DEC_001 decision
  class DEC_002 decision
  class DEC_003 decision
```
<!-- goal:graph:end -->

## Worker protocol

For an agent executing exactly one task of this goal:

1. Work only on your task, in your own branch and worktree, branched from `origin/main`.
2. Read `tasks/TASK-NNN.md` (the spec), the outcomes of the tasks it depends on, and the
   accepted decisions it depends on. Never edit specs, other tasks, decisions or `goal.yaml`.
3. After your first commit, open a draft PR into `main` whose body contains the line
   `Goal-Task: course-site/TASK-NNN`. Write the body with real newlines.
   Use `gh pr create --body-file FILE` or `gh pr edit --body-file FILE`.
   If the repo has several remotes, resolve `origin` with `git remote get-url origin`.
   For a GitHub origin, use `gh pr create --repo <origin OWNER/NAME> --body-file FILE`.
   Pass the same `--repo <origin OWNER/NAME>` to every other `gh pr` command.
4. Do the work and run the spec's Verify commands.
5. Write `tasks/TASK-NNN.outcome.md` with an `## Acceptance` checklist (each item followed by
   its evidence) and a `## Summary` (what, how, deviations, verified revision, proposed
   follow-ups). Commit it in the same PR.
6. Mark the PR ready for review when the spec's Verify commands pass.
   GitHub checks never gate delivery; local Verify decides. Never merge.
7. Blocked by a missing decision, access or data? Explain it in the outcome, add the line
   `Goal-Blocked: <reason>` to the draft PR body, and stop. For a material decision, also
   write `## Decision request` in the outcome with the question, options and trade-offs,
   and your recommendation under `### Recommendation` (omit it if you have none). Add
   `Goal-Decision: <one-line question>` to the draft PR body, commit and push, then stop
   through exit (B). Refresh or `goal sync` creates a decision in the Inbox. Under
   `decide: experts`, the committee gives opinions. A copilot or orchestrator shell records
   the final call with `goal decide`; the ledger names `experts` as the decider.
   The owner can accept or reject any open decision as the human. After acceptance,
   the Resume task action in `:` resumes the task with the decision in its resume note.
