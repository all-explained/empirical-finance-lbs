# Style Guide

This guide is the house style for every chapter. Follow it so that 66 chapters, many of them written in
different sessions, read like one course. `docs/CURRICULUM.md` says *what* each chapter covers; this guide says
*how* it is written, which symbols it uses and which colours it shows.

## 1. Voice

- **Picture first, then the formula.** Show the shape before writing it down. A formula should feel like a
  summary of something the reader has already seen.
- **Data before theory, where we can.** Most chapters can open with a real series: the dividend–price ratio
  since 1926, the returns of 25 size–value portfolios, the yield curve. Let the reader see the fact the model
  must explain.
- **One idea per section.** If a section needs two "aha" moments, split it in two.
- **Start each chapter with a question the reader actually has.** For example: *"If stocks paid 7% a year
  more than T-bills for a century, why doesn't everyone hold only stocks?"*
- **Write to one reader, as "you".** Keep sentences short. Explain a term the first time it appears, and link
  back to the chapter that introduced it.
- **Give the honest version.** Simplify, but don't say false things. When a simplification is in play, say so
  ("we treat the betas as known until Chapter 18").
- **Say what the evidence can and cannot show.** Report standard errors, the sample period and the data
  source with every estimate. Never call a pattern "significant" without the test behind it.
- **Don't skip steps in derivations.** Write out every step. Steps that are pure algebra can go in a
  collapsible `<Details>` block, but they must be there.
- **Graduate rigour comes in gradually.** Part I uses algebra and basic statistics, and builds regression,
  time series and the SDF from zero. The ●● Parts use matrix algebra and time series. The ●●●
  Parts (GMM asymptotics, dynamic equilibrium models, high-dimensional estimation) use full graduate
  notation, and always give a plain reading of each result next to it. The dots in `docs/CURRICULUM.md` set
  each Part's level.
- **Papers in our own words.** Explain a paper's idea and cite it. Never copy its text, figures or tables.

## 2. Chapter template

Every chapter is one MDX file in `src/content/chapters/NN-slug.mdx` and has these sections, in this order:

| # | Section | Purpose |
|---|---|---|
| 1 | **Hook** | A concrete question, puzzle, or surprising fact, ideally from real data. About 1–3 paragraphs. |
| 2 | **Intuition** | The picture, interactive where possible. No heavy notation yet. |
| 3 | **Formalisation** | The TeX, colour-coded to match the picture. Derivations and estimators go here. |
| 4 | **Playground** | A widget the reader can explore freely. It ends with 1–2 "try this" prompts. |
| 5 | **Check yourself** | 2–3 short `<Quiz>` questions, answered client-side. Each answer has an explanation. |
| 6 | **Recap & next up** | 3–5 bullet takeaways and a one-line teaser for the next chapter. |

Start each `##` heading with its tag, for example `## <span class="section-tag">Hook</span> A century of
returns`.

Frontmatter:

```yaml
---
title: "Returns"
part: 1
chapter: 1
difficulty: 1          # 1 = intro, 2 = intermediate, 3 = advanced
prerequisites: []
summary: "Simple, log and excess returns, and why log returns add up over time."
---
```

Length: about 1,500–3,000 words of prose. If a chapter runs longer, split it.

## 3. Notation

Use these symbols everywhere. If a chapter needs a new symbol, add it to this table in the same PR. The
**Macro** column names the KaTeX colour macro for the symbol (§4); a dash means the symbol is not coloured.
`tests/notation.test.ts` fails if a macro named here is missing from `src/lib/katexMacros.ts`.

### Returns and prices

| Symbol | Macro | Meaning |
|---|---|---|
| $R_{t+1}$, $R_{i,t+1}$ | `\Ret` | Simple (net) return from $t$ to $t+1$, of the market or of asset $i$: $R_{t+1} = (P_{t+1} + D_{t+1})/P_t - 1$ |
| $1 + R_{t+1}$ | `\Ret` | Gross return. It has no letter of its own: write $1 + R$, so a "10% return" is always $R = 0.10$ |
| $r_{t+1}$ | `\Ret` | Log return, $r_{t+1} = \log(1 + R_{t+1})$. $\log$ is always the natural log |
| $R^e_{t+1}$, $r^e_{t+1}$ | `\Ret` | Excess return over the risk-free rate, $R^e_{t+1} = R_{t+1} - R^f_t$, and its log version $r_{t+1} - r^f_t$ |
| $R^f_t$, $r^f_t$ | `\Rf` | Risk-free rate from $t$ to $t+1$. It is known at $t$, so it carries the date $t$. $r^f_t = \log(1 + R^f_t)$ |
| $R_{t \to t+k}$ | `\Ret` | Return over the $k$ periods after $t$. $k$ is a horizon in periods |
| $P_t$, $D_t$; $p_t$, $d_t$ | — | Price and dividend; their logs $p_t = \log P_t$, $d_t = \log D_t$ |
| $\mu$, $\sigma$, $\Sigma$ | — | Mean, standard deviation, and the $N \times N$ covariance matrix of returns. Other covariances carry a subscript: $\Sigma_\varepsilon$, $\Sigma_f$ |
| $w$ | — | Portfolio weights, an $N$-vector |
| $SR$ | — | Sharpe ratio $\mathbb{E}[R^e]/\sigma(R^e)$ |

### Factor models and tests

| Symbol | Macro | Meaning |
|---|---|---|
| $f_t$, $f_{k,t}$ | `\Factor` | The $K$-vector of factors at $t$, and factor $k$. A factor never carries a maturity superscript (compare the forward rate $f^{(n)}_t$) |
| $\beta_i$, $\beta_{i,k}$ | — | Exposure (beta) of asset $i$ to the factors: a $K$-vector, and its $k$-th entry. $\beta$ is only ever a regression or factor exposure |
| $\lambda$, $\lambda_k$ | — | Risk premia (factor prices): $\mathbb{E}[R^e_i] = \beta_i'\lambda$ |
| $\alpha_i$, $\alpha$ | `\Err` | Pricing error (alpha) of asset $i$, and the $N$-vector of them. Never a significance level |
| $a_i$ | — | Intercept of asset $i$ in a first-pass time-series regression, $R^e_{i,t} = a_i + \beta_i'f_t + \varepsilon_{i,t}$, in a two-pass test (Chapters 17–18), where $\alpha_i$ is the cross-sectional pricing error. In a time-series test with traded factors (Chapter 16) the intercept is the pricing error, so it is $\alpha_i$. In predictive regressions $a$ is the intercept; context separates the two |
| $\zeta$ | — | Shanken factor $\zeta = \lambda'\Sigma_f^{-1}\lambda$, per period: the corrected variance of $\hat\lambda$ scales the residual part by $1 + \zeta$. For traded factors it is the squared highest Sharpe ratio of the factors, $SR^2_f$. Not $c$, which is log consumption, nor $\kappa$, which is a Campbell–Shiller constant |
| $\varepsilon_{i,t}$ | `\Err` | Residual or shock. $u_t$, $v_t$ name the shocks of a second equation (for example a predictor's) |
| $T$, $N$, $K$ | — | Sample size (periods), number of test assets, number of factors. Index them $t = 1, \dots, T$, $i = 1, \dots, N$, $k = 1, \dots, K$ |
| $\hat\beta$, $\bar R$ | — | A hat marks an estimate or a fitted value. A bar marks a sample mean over time, $\bar R_i = \tfrac1T \sum_t R_{i,t}$ |
| $\bar R^e_i$ | `\Data` | An observed (sample) quantity, coloured as data when a plot compares it with a model |
| $\hat\beta_i'\hat\lambda$ | `\Model` | A fitted (model-implied) quantity, coloured as model in the same plot |
| $q$ | — | Significance level or false-discovery rate of a test, as in "reject when $p \le q$". Never $\alpha$, which is the pricing error |

### The stochastic discount factor and consumption

| Symbol | Macro | Meaning |
|---|---|---|
| $M_{t+1}$, $m_{t+1}$ | `\SDF` | Stochastic discount factor and its log, $m = \log M$. Use $M$ in every model, linear ones included: $M_{t+1} = 1 - b'(f_{t+1} - \mathbb{E}f)$ |
| $b$ (SDF) | — | Loadings of a linear SDF on the factors (Part VI on). In predictive regressions $b$ is a slope; context separates the two |
| $X_{t+1}$ | — | Payoff at $t+1$: $P_t = \mathbb{E}_t[M_{t+1} X_{t+1}]$ and $\mathbb{E}_t[M_{t+1}(1 + R_{t+1})] = 1$ |
| $C_t$, $c_t$, $\Delta c_{t+1}$ | — | Consumption, its log, and log consumption growth $c_{t+1} - c_t$ |
| $\gamma$ | — | Relative risk aversion. $\gamma$ is used for nothing else: slopes on characteristics are $\hat\xi_{t+1}$ (Part VIII) |
| $\delta$ | — | Subjective time-discount factor: $M_{t+1} = \delta (C_{t+1}/C_t)^{-\gamma}$. Never $\beta$, which is a factor exposure |
| $\psi$ | — | Elasticity of intertemporal substitution (Epstein–Zin) |
| $\mathbb{E}_t[\cdot]$ | — | Expectation conditional on information at $t$. $\mathbb{E}[\cdot]$ without a subscript is unconditional |

### Predictability and the Campbell–Shiller decomposition

| Symbol | Macro | Meaning |
|---|---|---|
| $x_t$ | `\Signal` | A predictor or signal known at $t$: $r_{t+1} = a + b\,x_t + \varepsilon_{t+1}$. Use $a$, $b$ for predictive regressions so they never look like $\alpha$, $\beta$ |
| $dp_t$, $pd_t$ | `\Signal` | Log dividend–price ratio $dp_t = d_t - p_t$, and its negative, the log price–dividend ratio $pd_t = p_t - d_t$ |
| $\phi$ | — | Persistence of an AR(1) predictor: $x_{t+1} = \mu_x + \phi x_t + v_{t+1}$. $A$ is the coefficient matrix of a VAR |
| $\rho$, $\kappa$ | — | Campbell–Shiller linearisation constants: $r_{t+1} \approx \kappa + \rho\,pd_{t+1} + \Delta d_{t+1} - pd_t$, with $\rho = e^{\overline{pd}}/(1 + e^{\overline{pd}})$. Write a correlation as $\operatorname{corr}(\cdot,\cdot)$, never $\rho$ |
| $\Delta d_{t+1}$ | — | Log dividend growth $d_{t+1} - d_t$ |
| $N_{CF}$, $N_{DR}$ | — | Cash-flow and discount-rate news. $N$ with a subscript is news; $N$ alone is the number of assets |

### Part III: out-of-sample tests, $cay$ and option bounds (Chapters 13–15)

| Symbol | Macro | Meaning |
|---|---|---|
| $R^2_{OS}$ | — | Out-of-sample $R^2$ (Chapter 13): one minus the model's sum of squared forecast errors over the mean's, on the same $T_{OS}$ dates. It can be negative |
| $T_{OS}$ | — | Number of out-of-sample forecast dates |
| $\mathit{CSED}_\tau$ | — | Cumulative squared-error difference up to date $\tau$: the mean's squared errors minus the model's. At the last date it is $\mathit{SSE}_{\bar r}\,R^2_{OS}$ |
| $\mathit{cw}_t$, $\mathit{CW}$ | — | Clark–West adjusted loss difference at $t$, and the one-sided $t$-statistic on its mean |
| $\bar u$ | — | Realised mean–variance utility of a portfolio built from forecasts, $\operatorname{mean}(w_t r^e_{t+1}) - \tfrac{\gamma}{2}\operatorname{Var}(w_t r^e_{t+1})$. Here $w_t$ is a portfolio weight |
| $cay_t$ | `\Signal` | Consumption–wealth ratio (Chapter 14): $c_t - \theta_n n_t - \theta_y y_t - \text{const}$. The name keeps the letters of Lettau & Ludvigson (2001) |
| $W_t$, $w_t$ | — | Total wealth (asset wealth plus human capital) and its log, in Chapter 14 only. This $w_t$ is not a portfolio weight $w$; the chapter says so in words. $R_{w,t}$, $r_{w,t}$ are the return on total wealth |
| $n_t$ | — | Log asset wealth, the households' net worth (Chapter 14). The paper writes $a_t$; we use $n_t$ because $a$ is a predictive intercept. Not the maturity $n$, which is always a superscript in parentheses |
| $h_t$, $z_t$ | — | Log human capital, $h_t = \text{const} + y_t + z_t$, and its stationary gap $z_t$ from log labour income $y_t$ |
| $\omega$ | — | Average share of asset wealth in total wealth, $w_t \approx \omega n_t + (1 - \omega) h_t$. In Chapter 6, $\omega$ is a rotation angle |
| $\rho_w$ | — | Linearisation constant of the budget constraint, $\rho_w = 1 - e^{\overline{c - w}}$: the usual share of wealth that is not consumed. Compare the Campbell–Shiller $\rho$ |
| $\theta_n$, $\theta_y$; $\theta$ | — | Cointegrating weights on $n_t$ and $y_t$, estimated by dynamic OLS, and the single weight $\theta$ of the cointegration demo (Chapter 14). Never $\beta$, which is only an exposure. Part VI reuses $\theta$ for the GMM parameter vector |
| $\pi^*(s)$ | `\Prob` | Risk-neutral probability of state $s$ (Chapter 15), $\pi^*(s) = \pi(s)\,M(s)\,(1 + R^f_t)$. The Prob colour token colours it, as it colours $\pi(s)$ |
| $\mathbb{E}^*_t$, $\operatorname{Var}^*_t$ | — | Expectation and variance at $t$ with the risk-neutral probabilities $\pi^*$ |
| $\tau$ | — | Life of the options in years (Chapter 15). In Chapter 13, $\tau$ is the end date of $\mathit{CSED}_\tau$ |
| $F_t$ | — | Forward price of the index, $F_t = P_t(1 + R^f_t)$ |
| $K$ | — | Strike price of an option in Chapter 15, not the number of factors. The chapter says so in words |
| $\mathrm{call}_t(K)$, $\mathrm{put}_t(K)$ | — | Prices at $t$ of a call and of a put on the index with strike $K$ |
| $\mathrm{SVIX}_t$ | — | Martin's index: $\mathrm{SVIX}^2_t$ is the risk-neutral variance of $(1 + R_{t+1})/(1 + R^f_t)$, scaled to a year by $1/\tau$ |
| $\mathrm{VIX}_t$ | — | The CBOE volatility index: the same options weighted by $1/K^2$, so $\mathrm{VIX}^2_t = \tfrac{2}{\tau}L^*_t$ of the same gross return ratio |
| $L(X)$, $L_t$, $L^*_t$ | — | Entropy of a positive variable, $L(X) = \log\mathbb{E}[X] - \mathbb{E}[\log X]$, with real and with risk-neutral probabilities at $t$ |

### Part V: factors, anomalies and conditional models (Chapters 19–23)

| Symbol | Macro | Meaning |
|---|---|---|
| $\text{MKT}_t$; $R_{m,t}$, $R^e_{m,t}$ | `\Factor`; `\Ret` | Market factor, the market's excess return $\text{MKT}_t = R_{m,t} - R^f_t$. The French data call it Mkt-RF. The market's subscript is a lower-case $m$, never $M$, which is the SDF |
| $\text{SMB}_t$, $\text{HML}_t$ | `\Factor` | Size factor (small minus big) and value factor (high minus low book-to-market), long–short portfolios from the 2×3 sorts of Chapter 19. Each is already an excess return |
| $\text{RMW}_t$, $\text{CMA}_t$ | `\Factor` | Profitability factor (robust minus weak) and investment factor (conservative minus aggressive) of the five-factor model (Chapter 19) |
| $\text{WML}_t$ | `\Factor` | Momentum factor, winners minus losers (Chapter 20). Formulas write WML. The French data publish it as Mom, and the code calls the rebuilt series UMD (up minus down). All three name one factor |
| $s_{\text{S},t}$, $v_{\text{H},t}$ | — | Size part and B/M part of a 2×3 portfolio's return, $R_{\text{SH},t} = s_{\text{S},t} + v_{\text{H},t} + e_{\text{SH},t}$, in Chapter 19 only. This $v$ always carries a sort letter, so it is not a shock $v_t$ |
| $I_{B,t-1}$ | — | Bear-market indicator (Chapter 20): 1 if the market's cumulative excess return over the 24 months up to $t-1$ is negative, otherwise 0. It is known at $t-1$ |
| $z_t$ | `\Signal` | State variable of a conditional model (Chapters 22–23), known at $t$. Model coefficients move with it ($\eta_t = \eta_0 + \eta_1 z_t$), and $z_t R^e_{i,t+1}$ is a managed portfolio. A predictor $x_t$ forecasts a return; $z_t$ scales a model's coefficients or its test assets. In Chapter 14, $z_t$ is the human-capital gap |
| $\beta_{it}$, $\beta_{iq}$ | — | Conditional beta of asset $i$, known at $t$, for the return from $t$ to $t+1$: $\mathbb{E}_t[R^e_{i,t+1}] = \beta_{it}\lambda_t$. No comma between $i$ and $t$. A beta without a date is constant. $\beta_{iq}$ is the beta of asset $i$ inside a short window $q$, such as a quarter (Chapter 23); this $q$ is a window, not a significance level |
| $\lambda_t$ | — | Conditional market risk premium, $\lambda_t = \mathbb{E}_t[R^e_{m,t+1}]$, known at $t$ (Chapters 22–23). $\bar\lambda = \mathbb{E}[\lambda_t]$ is the unconditional premium |
| $\alpha^u_i$, $\beta^u_i$ | `\Err` | Unconditional alpha and beta: intercept and slope of one constant-beta regression over the whole sample, when the true model is conditional. Only the alpha takes the macro |
| $\sigma_{\beta\lambda}$ | — | Covariance of beta and the premium, $\operatorname{Cov}(\beta_t, \lambda_t)$, in the simulated world of Chapter 22. Not $c$, which is log consumption |
| $\eta_t$; $\eta_0$, $\eta_1$ | — | Intercept of a conditional linear SDF, $M_{t+1} = \eta_t + b_t f_{t+1}$, and its constant and slope on $z_t$ (Chapter 22). Not $a$, which is a predictive intercept, nor $\delta$, the time-discount factor. In Chapter 7, $\eta_1$ and $\eta_2$ are Lagrange multipliers |

### Part VI: GMM, SDF estimation and identification (Chapters 24–27)

The parameter vector $\theta$ and the statistic $J$ are in the Probability and statistics table.

| Symbol | Macro | Meaning |
|---|---|---|
| $g(x_t, \theta)$, $g_T(\theta)$ | — | Moment function at date $t$, with $\mathbb{E}[g(x_t, \theta_0)] = 0$, and its sample mean $g_T(\theta) = \tfrac1T\sum_t g(x_t, \theta)$. Not $f$, which is a factor $f_t$ |
| $\dim g$, $\dim\theta$ | — | Number of moment conditions and of parameters. $J$ has $\dim g - \dim\theta$ degrees of freedom. Not $r$ and $k$, which are a log return and a factor index, nor $L$, which counts Newey–West lags in $\hat S$ (Chapter 4) |
| $D$ | — | Jacobian $D = \partial g_T/\partial\theta'$, a $\dim g \times \dim\theta$ matrix. Not $d$, which is a log dividend $d_t$. The dividend $D_t$ always carries its date |
| $W$ | — | Weighting matrix: $\hat\theta$ minimises $g_T(\theta)'W g_T(\theta)$. Not $w$, which is portfolio weights. Total wealth $W_t$ (Chapter 14) always carries its date |
| $S$, $\hat S$ | — | Long-run covariance of the moments, $S = \sum_{j=-\infty}^{\infty}\mathbb{E}[g_t\,g_{t-j}']$, and its Newey–West estimate with $L$ lags, as in Chapter 4. Efficient GMM sets $W = \hat S^{-1}$ |
| $\mathbb{E}_T[\cdot]$ | — | Sample mean over $t = 1, \dots, T$ of a product, $\mathbb{E}_T[R^e f'] = \tfrac1T\sum_t R^e_t f_t'$. The subscript is the sample size $T$, never a date: compare $\mathbb{E}_t[\cdot]$ |
| $\tilde f_t$ | `\Factor` | Demeaned factors $\tilde f_t = f_t - \bar f$, as in $M_t = 1 - b'\tilde f_t$ and $g_T(b) = \mathbb{E}_T[R^e] - \mathbb{E}_T[R^e\tilde f']\,b$ |
| $\delta_{\text{HJ}}$ | — | Hansen–Jagannathan distance, $\delta_{\text{HJ}} = \sqrt{g_T'\,\mathbb{E}_T[RR']^{-1}g_T}$. It always keeps its subscript, so it never reads as the time-discount factor $\delta$ |
| $\lambda^{\circ}$ | — | A hypothesised value of the risk premia $\lambda$, tested by the GRS-FAR statistic and collected into a confidence set (Chapter 27). Not $\lambda_0$, which is the zero-beta rate of Chapter 17 |

### Part VII: the factor zoo and shrinkage (Chapters 28–30)

| Symbol | Macro | Meaning |
|---|---|---|
| $n$, $n_0$; $c(n)$ | — | Number of tests (strategies or signals tried), and how many of them have a true null (Chapter 29). Bonferroni rejects when $p_i \le q/n$; the expected number of false discoveries is $n_0$ times the test size; BHY's constant is $c(n) = \sum_{j=1}^{n} 1/j$, always written with its argument so it never reads as log consumption $c_t$. Not $M$, which is the SDF (Harvey, Liu & Zhu write $M$), nor $N$, which is the number of test assets. A maturity $n$ is always a superscript in parentheses, and log asset wealth $n_t$ always carries its date |
| $p_i$; $p_{(j)}$ | — | $p$-value of test $i$, and the $j$-th smallest of the $n$ $p$-values, $p_{(1)} \le \dots \le p_{(n)}$ (Chapter 29). It always carries a test index and never a date, so it never reads as a log price $p_t$; $p_{(j)}$ has its index below the line, the bond price $p^{(n)}_t$ above it. Not $\pi$, which is a state probability |
| $\nu_2$, $\nu_1$ | — | L2 and L1 penalties of the shrinkage SDF estimates (Chapter 30): the ridge estimate is $\hat b = (\Sigma + \nu_2 I)^{-1}\bar\mu$, and the elastic net minimises $(\bar\mu - \Sigma b)'\Sigma^{-1}(\bar\mu - \Sigma b) + \nu_2 b'b + \nu_1\sum_i\lvert b_i\rvert$. Kozak, Nagel & Santosh (2020) write $\gamma$, $\gamma_2$, $\gamma_1$; here $\gamma$ is risk aversion. Each $\nu$ always carries its subscript |
| $SR_{\text{prior}}$ | — | Prior scale (Chapter 30): the root expected maximum squared Sharpe ratio under the prior, $SR^2_{\text{prior}} = \mathbb{E}[\mu'\Sigma^{-1}\mu]$. It sets $\nu_2 = \operatorname{tr}\Sigma/(SR^2_{\text{prior}}\,T)$. The paper writes $\kappa$, a Campbell–Shiller constant here, and $\tau$ for $\operatorname{tr}\Sigma$, the option life here |
| $R^2_{CV}$ | — | Cross-validated cross-sectional $R^2$ (Chapter 30): the mean over folds of $1 - \lVert\bar\mu_{\text{out}} - \Sigma_{\text{out}}\hat b\rVert^2/\lVert\bar\mu_{\text{out}}\rVert^2$, with $\bar\mu_{\text{out}}$ and $\Sigma_{\text{out}}$ from the withheld fold and $\hat b$ from the others. Not $R^2_{OS}$, the forecast $R^2$ of Chapter 13 |
| $K_{CV}$ | — | Number of folds in the cross-validation, each a block of consecutive months; 3, as in the paper. Bare $K$ is the number of factors |
| $s$ | — | A share between 0 and 1, with one meaning per chapter. In Chapter 28, the noise share of each random factor, $f_{k,t} = \sqrt{1 - s}\,\text{mix}_{k,t} + \sqrt{s}\,\text{noise}_{k,t}$: the part of its variance that is noise. In Chapter 30, the $L^1$ share of the total elastic-net penalty, $\nu_1 = s(\nu_2 + \nu_1)$, so $s = 0$ is the ridge, a split that is our device, not the paper's. Not a state $s$, which only appears as the argument of $\pi(s)$ or $M(s)$, nor $s_{\text{S},t}$, which carries a sort letter |
| $c$ (prior) | — | Prior constant $c = SR^2_{\text{prior}}/\operatorname{tr}\Sigma$, so $\mu \sim N(0, c\Sigma^2)$, in the ridge derivation of Chapter 30 only; the chapter says so in words. Not log consumption $c_t$, which carries its date, nor a slope on characteristics |
| $R^2_{\text{OLS}}$, $R^2_{\text{GLS}}$ | — | Cross-sectional $R^2$ of the two-pass regression with an intercept (Chapter 28). $R^2_{\text{OLS}} = 1 - \sum_i \hat\alpha_i^2 / \sum_i (\bar R^e_i - \bar{\bar R}^e)^2$. $R^2_{\text{GLS}} = 1 - \hat\alpha'\Sigma^{-1}\hat\alpha / (\bar R^e - \mu_{\text{gmv}}\mathbf{1})'\Sigma^{-1}(\bar R^e - \mu_{\text{gmv}}\mathbf{1})$, with the GLS pricing errors. Not $R^2_{OS}$, the out-of-sample $R^2$ of Chapter 13, nor the time-series $R^2$ of a first-pass regression |
| $\mu_{\text{gmv}}$ | — | Mean excess return of the global minimum-variance portfolio, $\mu_{\text{gmv}} = \mathbf{1}'\Sigma^{-1}\bar R^e / \mathbf{1}'\Sigma^{-1}\mathbf{1}$, with $\mathbf{1}$ the $N$-vector of ones. Not $\lambda_0$, the zero-beta rate a model estimates |
| $SR^2(\lambda_0)$; $SR^2_{\text{tan}}(\lambda_0)$, $SR^2_f(\lambda_0)$ | — | Squared Sharpe ratio measured against the zero-beta rate, $(\mathbb{E}[R^e] - \lambda_0)^2/\sigma^2$, for a portfolio whose weights sum to one; the highest one among the test assets and among the factors' mimicking portfolios (Chapter 28). The GLS pricing errors leave $SR^2_{\text{tan}}(\hat\lambda_0) - SR^2_f(\hat\lambda_0)$ unexplained. Lewellen, Nagel & Shanken write $\theta^2$; not $\theta$, which is the GMM parameter vector |
| $B$ | — | The $N \times K$ matrix of betas, whose row $i$ is $\beta_i'$: $R^e_t = \mathbb{E}[R^e] + B(f_t - \mathbb{E}f) + \varepsilon_t$ and $\mathbb{E}[R^e] = B\lambda$ (Chapter 28; Chapter 27 uses the same matrix). In the proof of Chapter 29, $B_j$ is instead the event that a true null's $p$-value falls in the $j$-th band of width $q/(n\,c(n))$; it always carries the band index $j$. Not $I_{B,t-1}$, whose $B$ marks a bear market |
| $f^P_t$; $B_P$, $\lambda_P$ | `\Factor`; — | The $K$ proposed factors of Chapter 28 ($P$ for "proposed"), correlated with the returns only through the true factors $f_t$; their $N \times K$ matrix of betas, $B_P = BG$; and the premia that price the returns with those betas, $\lambda_P = G^{-1}\lambda$. Only $f^P_t$ takes the macro. The $P$ is a label, never a power and never a price $P_t$ |
| $G$ | — | The $K \times K$ matrix that maps the true betas to the proposed ones, $G = \operatorname{Cov}(f, f^{P\prime})\operatorname{Var}(f^P)^{-1}$ (Chapter 28). With one factor of each kind it is the number $\operatorname{Cov}(f, f^P)/\operatorname{Var}(f^P)$. Not $Q$, which is the matrix of eigenvectors |
| $\vartheta$ | — | Weights on the betas that define a mimicking portfolio, $w = \Sigma^{-1}\hat\beta\vartheta$, a $K$-vector (Chapter 28). Not $\theta$, the GMM parameter vector |
| $\mathbf{1}\{\cdot\}$ | — | Indicator: 1 if the event in the braces happens, otherwise 0, as in $\mathbf{1}\{n_{\text{false}} \ge 1\}$ (Chapter 29). It always carries its braces, so it never reads as the vector of ones $\mathbf{1}$ |

### Part VIII: latent factors and large cross-sections (Chapters 31–34)

Kelly, Pruitt & Su (2018) write $r_{i,t+1}$ for an excess return; here it is $R^e_{i,t+1}$, because $r$ is a log return.
Giglio & Xiu (2021) write $v_t$, $u_t$ and $\gamma$ for the latent factors, the residuals and their premia, and $\hat p$ for the
number of principal components; here they are $f_t$, $\varepsilon_t$, $\lambda$ and $K$, because $v_t$ and $u_t$ are a second
equation's shocks and $\gamma$ is risk aversion.

| Symbol | Macro | Meaning |
|---|---|---|
| $z_{it}$, $Z_t$ | — | Characteristics of firm $i$ known at $t$ (Chapter 32): a $\dim z$-vector with the constant 1 first, each other entry rank-transformed across firms every month to $[-0.5, 0.5]$. $Z_t$ is the $N \times \dim z$ matrix whose row $i$ is $z_{it}'$. No comma between $i$ and $t$, as in $\beta_{it}$. The firm index separates it from the state variable $z_t$ of Part V and the human-capital gap $z_t$ of Chapter 14, which never carry one |
| $\dim z$ | — | Number of characteristics, the constant included (Chapter 32). The paper writes $L$; here $L$ counts Newey–West lags and is the eigenvalue matrix of $\Sigma = QLQ'$. Compare $\dim g$ in Part VI |
| $\Gamma_\beta$, $\Gamma_\alpha$ | — | The $\dim z \times K$ matrix and the $\dim z$-vector that map characteristics to betas and alphas: $\beta_{it} = \Gamma_\beta'z_{it}$, $\alpha_{it} = z_{it}'\Gamma_\alpha$ (Chapter 32). Upper-case and always with its subscript, so it never reads as risk aversion $\gamma$. $\Gamma_\alpha$ is not itself a pricing error, so it takes no macro |
| $R^Z_{t+1}$ | `\Ret` | Returns on the $\dim z$ characteristic-managed portfolios, $R^Z_{t+1} = Z_t'R^e_{t+1}$ (Chapter 32): entry $l$ weights each firm's excess return by its $l$-th characteristic, with no division by $N$. The paper writes $x_{t+1}$; here $x_t$ is a predictor. The superscript $Z$ names the weights, as $e$ and $f$ do in $R^e$ and $R^f$ |
| $Z_t'Z_t$ | — | The $\dim z \times \dim z$ cross-product of the characteristics, always written out (Chapter 32). The paper writes $W_t$; here $W$ is a GMM weighting matrix and $W_t$ is total wealth (Chapter 14) |
| $\hat\varepsilon^Z_{t+1}$, $\tilde\varepsilon^Z_{t+1}$ | `\Err` | Residuals of the managed portfolios in an IPCA fit, $\hat\varepsilon^Z_{t+1} = R^Z_{t+1} - Z_t'Z_t(\hat\Gamma_\alpha + \hat\Gamma_\beta\hat f_{t+1})$, and a bootstrap draw of them: the residual vector of a month drawn at random, times a unit-variance Student $t$ (Chapter 32). The paper writes $\hat d$ and $\tilde d$; here $d_t$ is a log dividend. The superscript $Z$ marks managed portfolios, as in $R^Z_{t+1}$ |
| $W_\alpha$ | — | Statistic of the test of $\Gamma_\alpha = 0$, $W_\alpha = \hat\Gamma_\alpha'\hat\Gamma_\alpha$, with a $p$-value from a wild bootstrap of the managed-portfolio residuals (Chapter 32). It always keeps its subscript, as $\delta_{\text{HJ}}$ does, so it never reads as the weighting matrix $W$ or wealth $W_t$ |
| $R^2_{\text{total}}$, $R^2_{\text{pred}}$ | — | Total and predictive $R^2$ of an IPCA fit over all firms and months (Chapter 32): one minus the sum of squared residuals over $\sum_{i,t}(R^e_{i,t+1})^2$, a raw sum that is not demeaned. The total fit uses $z_{it}'(\hat\Gamma_\alpha + \hat\Gamma_\beta\hat f_{t+1})$, the predictive fit $z_{it}'(\hat\Gamma_\alpha + \hat\Gamma_\beta\hat\lambda)$ with $\hat\lambda$ the factor means. Not $R^2_{OS}$, $R^2_{CV}$, $R^2_{\text{OLS}}$ or $R^2_{\text{GLS}}$ |
| $H$ | — | Invertible $K \times K$ rotation of latent factors (Chapters 31 and 34): $(\beta, f_t) \to (\beta H^{-1}, H f_t)$ leaves the fit $\beta f_t$ unchanged. Giglio & Xiu (2021) use the same letter. Not $Q$, the orthonormal eigenvectors, because $H$ need not be orthogonal, nor the angle $\omega$ of Chapter 6, which turns one plane only. An upright $\text{H}$ is the high-B/M sort letter, as in $\text{HML}$ and $v_{\text{H},t}$ |
| $\mathit{cc}_k$ | — | $k$-th canonical correlation of two blocks of series (Chapter 31), $1 \ge \mathit{cc}_1 \ge \dots \ge \mathit{cc}_{\min(K_X, K_Y)} \ge 0$: the highest $\operatorname{corr}(Xw^X, Yw^Y)$ among combinations uncorrelated with the first $k - 1$ pairs. No rotation of either block changes it. Not the textbook $\rho_k$: $\rho$ is the Campbell–Shiller constant, and a correlation is never $\rho$. Italic letters, as in $\mathit{cw}_t$ |
| $w^X_k$, $w^Y_k$ | — | Canonical weights (Chapter 31): the combinations $Xw^X_k$ and $Yw^Y_k$ have unit variance and correlation $\mathit{cc}_k$. Not the textbook $a_k$, $b_k$, which here are a first-pass intercept and SDF loadings. The superscript names the block, so they never read as portfolio weights $w$, which have none, or as log wealth $w_t$ |
| $X$, $Y$; $K_X$, $K_Y$ | — | The two blocks of series that canonical correlations compare (Chapter 31), $T \times K_X$ and $T \times K_Y$, such as the first three PCs and Mkt-RF, SMB, HML. $X$ never carries a date, so it is not the payoff $X_{t+1}$. $K$ with a block subscript counts that block's series, as bare $K$ counts factors |
| $\Psi$ | — | The $K_X \times K_Y$ matrix $\Psi = \Sigma_{XX}^{-1/2}\Sigma_{XY}\Sigma_{YY}^{-1/2}$ of Chapter 31, whose $\Psi\Psi'$ has eigenvalues $\mathit{cc}_k^2$. Not $B$, the $N \times K$ matrix of betas of Chapter 28, nor the elasticity of intertemporal substitution $\psi$, which is lower-case |
| $SR_{\max}$ | — | Bound on the Sharpe ratio of every portfolio that no near-arbitrage imposes in the APT (Chapter 31): $\sum_i \alpha_i^2 \le \sigma^2_\varepsilon SR^2_{\max}$. Not $SR_{\text{tan}}$, the highest Sharpe ratio among the test assets in a sample, nor $SR_{\text{prior}}$, the prior scale of Chapter 30 |
| $\sigma^2_\varepsilon$ | — | Largest eigenvalue of the residual covariance $\Sigma_\varepsilon$ (Chapter 31), so $w'\Sigma_\varepsilon w \le \sigma^2_\varepsilon\,w'w$; an approximate factor structure keeps it bounded as $N$ grows. Not $\ell_k$, which is an eigenvalue of $\Sigma$ in PCA, and it has no bar, which would mark a sample mean |
| $\hat\xi_{t+1}$ | — | Slopes of the cross-sectional regression of $R^e_{t+1}$ on the characteristics known at $t$, $\hat\xi_{t+1} = (Z_t'Z_t)^{-1}Z_t'R^e_{t+1}$ (Chapter 33). Each entry is the return of a portfolio whose weights are a row of $(Z_t'Z_t)^{-1}Z_t'$. The curriculum writes $\hat\gamma_t$; $\gamma$ is risk aversion. Not $c$, which is log consumption, nor $g$, since Chapter 24 writes the moment at $t$ as $g_t$. Dated $t+1$, as the return is |
| $a$, $w$, $\varepsilon_t$ (mimicking) | — | Projection of a factor on the excess returns of base assets by OLS, $f_t = a + w'R^e_t + \varepsilon_t$ (Chapter 33); $w'R^e_t$ is the mimicking portfolio's return. $a$ is an intercept, as in every time-series regression here; the curriculum writes $c$, which is log consumption, the very series projected in Chapter 33. $w$ is the portfolio weights of §3; on excess returns they need not sum to one. $\varepsilon_t$ is the residual; the curriculum writes $e_t$, the residual of a 2×3 portfolio in Chapter 19 |
| $z^{\text{size}}_i$, $z^{\text{BM}}_i$ | — | Size and B/M scores of the 25 size–B/M portfolios (Chapter 33): 3 minus the size quintile and the B/M quintile minus 3, each from −2 to 2, so small and value stocks score +2. They are the entries of $z_i = (1, z^{\text{size}}_i, z^{\text{BM}}_i)'$; a portfolio keeps its quintiles, so they carry no date. The superscript names the characteristic, as the label of $w^X_k$ names a block; not the B/M sort letters of $v_{\text{H},t}$, which are subscripts |
| $w^{\text{sort}}$, $w^{\text{reg}}$ | — | Weights of the long–short sort and of the cross-sectional slope portfolio on one score (Chapter 33), both with exposure 1 to it and 0 to the others: the sort holds $\pm 1/20$ in the ten extreme portfolios, the slope portfolio a row of $(Z'Z)^{-1}Z'$. Portfolio weights $w$ of §3 with a label, never a power |
| $\chi_t$ | `\Factor` | An observed factor whose premium Chapter 34 estimates, traded (Mkt-RF) or not (a macro series), with $\chi_t = a + \beta_\chi'f_t + \varepsilon_{\chi,t}$ for the latent factors $f_t$: a time-series regression, so its intercept is $a$, where the curriculum writes $\xi$. One series: each observed factor is estimated on its own. Giglio & Xiu (2021) write $g_t$, the moment at $t$ in Chapter 24; the curriculum's $\xi$ is the slopes $\hat\xi_{t+1}$ of Chapter 33. Not the $\chi^2$ distribution, which always carries its square and degrees of freedom |
| $\beta_\chi$ | — | $K$-vector of loadings of $\chi_t$ on the latent factors (Chapter 34), the slopes of its time-series regression on them. A loading is an exposure, so it is a $\beta$; the subscript $\chi$ separates it from an asset's $\beta_i$. The paper and the curriculum write $\eta$, the intercept of a conditional SDF in Chapter 22 |
| $\varepsilon_{\chi,t}$ | `\Err` | Measurement error of $\chi_t$, uncorrelated with $f_t$ (Chapter 34): the part of the observed factor that no latent factor explains. The paper and the curriculum write $z_t$, the state variable of Chapters 22–23. Not $u_t$, a second equation's shock, which the paper uses for the returns' residuals |
| $\lambda_\chi$ | — | Risk premium of $\chi_t$, $\lambda_\chi = \beta_\chi'\lambda$ (Chapter 34): the mean excess return of a portfolio with beta 1 on $\chi_t$ and 0 on every other factor, priced as an asset's $\mathbb{E}[R^e_i] = \beta_i'\lambda$. No rotation $H$ changes it. The paper writes $\gamma_g$; $\gamma$ is risk aversion. The subscript is the letter $\chi$, never the zero-beta rate's $0$ in $\lambda_0$ |
| $\tilde\chi_t$ | `\Factor` | The observed factor minus its sample mean, $\chi_t - \bar\chi$ (Chapter 34), as $\tilde f_t$ is for the factors in Part VI |
| $s$, $c$ (omitted factor) | — | Strength of the omitted factor and the cross-sectional correlation of its loadings with those on the observed factor, in the seeded two-factor economy of Chapter 34 (the library's `strength` and `correlation`): $\beta_{i,2}$ is $s$ times a standard normal draw whose correlation with $\beta_{i,1}$ across assets is $c$, so the two-pass bias tends to $s\,c\,\lambda_2$. $s$ is not a share here, but has one meaning per chapter, as the $s$ row above says; Chapter 27 also calls a factor's strength $s$. $c$ has no date, so it never reads as log consumption $c_t$, and it is not the prior constant $c$ of Chapter 30. Not $\operatorname{corr}(\cdot,\cdot)$, which is a correlation in time; Giglio & Xiu (2021) give these no letters |

### Part IX: consumption data and the equity premium puzzle (Chapters 35–36)

| Symbol | Macro | Meaning |
|---|---|---|
| $\varphi$ | — | Weight of the NIPA filter (Chapter 36), from 0 (no filter) up to but not including 1: reported growth is $\Delta c^{\text{NIPA}}_t = (1 - \varphi)\Delta c_t + \varphi\,\Delta c^{\text{NIPA}}_{t-1}$, and unfiltering inverts it, $\Delta c_t = (\Delta c^{\text{NIPA}}_t - \varphi\,\Delta c^{\text{NIPA}}_{t-1})/(1 - \varphi)$. Kroencke (2017) writes the inverse with his parameter $\phi = 1 - \varphi$, the product of a time-averaging part and a filtering part; his recommended 0.80 (time averaging only) and 0.40 (time averaging and filtering) are $\varphi = 0.20$ and $0.60$. The curriculum writes $\phi$, which is AR(1) persistence here; the open $\varphi$ renders apart from $\phi$. It never takes an argument, so it never reads as the normal PDF $\varphi(\cdot)$ |
| $n_{\text{avg}}$ | — | Number of fine steps (such as days) averaged into one period (Chapter 36). For a random walk, growth of the period averages has first-order autocorrelation $(n_{\text{avg}}^2 - 1)/(2(2n_{\text{avg}}^2 + 1))$, which tends to $1/4$, and $(2n_{\text{avg}}^2 + 1)/(3n_{\text{avg}}^2)$ of the variance of point-to-point growth, which tends to $2/3$. Always with its label: bare $n$ is the number of tests (Chapter 29), a maturity $n$ is a superscript in parentheses, and log asset wealth $n_t$ carries its date |
| $\mu_c$, $\sigma_c$ | — | Mean and standard deviation of log consumption growth $\Delta c_{t+1}$ (Chapters 35–36), as in $r^f_t = -\log\delta + \gamma\mu_c - \tfrac12\gamma^2\sigma_c^2$ and $\sigma(M)/\mathbb{E}[M] = \sqrt{e^{\gamma^2\sigma_c^2} - 1} \approx \gamma\sigma_c$. The curriculum writes $g$ for the mean; $g$ is the GMM moment function $g(x_t, \theta)$ (Chapter 24). The curriculum's $\delta$ in that formula is a rate of time preference; here it is $-\log\delta$. The subscript $c$ separates them from $\mu$ and $\sigma$, a return's mean and standard deviation, and from the AR(1) intercept $\mu_x$ |
| $\sigma_i$, $\sigma_{ic}$ | — | Standard deviation of the log return $r_{i,t+1}$ and its covariance with consumption growth, $\sigma_{ic} = \operatorname{Cov}(r_{i,t+1}, \Delta c_{t+1})$ (Chapters 35–36), as in $\mathbb{E}[r_{i,t+1} - r^f_t] + \tfrac12\sigma_i^2 = \gamma\sigma_{ic}$. Lower-case like $\sigma_{\beta\lambda}$ (Chapter 22), so $\sigma_{ic}$ never reads as an entry of the return covariance matrix $\Sigma$. The $c$ is consumption, never an asset index |

### Part X: habits, long-run risk and disasters (Chapters 37–39)

The long-run risks model of Chapter 38 runs in months: $\Delta c_{t+1} = \mu_c + x_t + \sigma_t\eta_{t+1}$,
$x_{t+1} = \phi_x x_t + \varphi_e\sigma_t e_{t+1}$, $\sigma^2_{t+1} = \bar\sigma^2 + \phi_\sigma(\sigma^2_t - \bar\sigma^2) + \sigma_w w_{t+1}$ and
$\Delta d_{t+1} = \mu_d + \beta_{d,x}x_t + \beta_{d,\eta}\sigma_t\eta_{t+1} + \varphi_d\sigma_t u_{t+1}$. Its mean $\mu_c$ is the Part IX symbol;
Bansal, Kiku & Yaron (2012) and Beeler & Campbell (2012) write $\mu$.

| Symbol | Macro | Meaning |
|---|---|---|
| $\theta_{\text{EZ}}$ | — | Epstein–Zin exponent $\theta_{\text{EZ}} = (1 - \gamma)/(1 - 1/\psi)$ (Chapter 38), in $m_{t+1} = \theta_{\text{EZ}}\log\delta - \tfrac{\theta_{\text{EZ}}}{\psi}\Delta c_{t+1} + (\theta_{\text{EZ}} - 1)r_{c,t+1}$. It is 1 under power utility, $\gamma = 1/\psi$, and has no value at $\psi = 1$. The papers write $\theta$; here $\theta$ is the GMM parameter vector, so it always keeps its subscript |
| $x_t$ | `\Signal` | Persistent part of expected consumption growth, $\mathbb{E}_t[\Delta c_{t+1}] = \mu_c + x_t$ (Chapter 38), the papers' letter. It is a predictor in the §3 sense, one that the agent sees and the econometrician does not |
| $\sigma_t$, $\sigma^2_t$; $\bar\sigma$ | — | Conditional volatility and variance of consumption growth, and the long-run level: $\bar\sigma^2$ is the mean of $\sigma^2_t$ (Chapter 38), the papers' symbols. Here the bar marks a model parameter, not a sample mean; the chapter says so in words. Not $\sigma_c$, the unconditional standard deviation of $\Delta c_{t+1}$, with $\sigma_c^2 = \bar\sigma^2 + \operatorname{Var}(x_t)$ |
| $\sigma_w$ | — | Standard deviation of the volatility shock $w_{t+1}$ (Chapter 38), the papers' symbol. The subscript names the shock, never portfolio weights $w$ or log wealth $w_t$ |
| $\phi_x$ | — | Monthly persistence of $x_t$ (Chapter 38). The papers write $\rho$, a Campbell–Shiller constant here. $\phi$ is AR(1) persistence in §3; the subscript names the series, as in $\mu_x$ |
| $\phi_\sigma$ | — | Monthly persistence of $\sigma^2_t$ (Chapter 38). Bansal, Kiku & Yaron write $\nu$ and Beeler & Campbell $\nu_1$, the shrinkage penalties of Chapter 30 here |
| $\varphi_e$, $\varphi_d$ | — | Volatility multiples (Chapter 38): the shock to $x_{t+1}$ has standard deviation $\varphi_e\sigma_t$, the dividend's own shock $\varphi_d\sigma_t$. The papers' and the curriculum's symbols; Bansal, Kiku & Yaron write $\varphi$ for $\varphi_d$. They always carry their subscript, so they never read as the NIPA filter weight $\varphi$ (Chapter 36) or the normal PDF $\varphi(\cdot)$; the open $\varphi$ renders apart from the persistence $\phi_x$ |
| $\mu_d$ | — | Mean log dividend growth per month (Chapter 38), the papers' symbol, as $\mu_c$ is for consumption |
| $\beta_{d,x}$, $\beta_{d,\eta}$ | — | Leverage of dividend growth on $x_t$, and its loading on the consumption shock $\sigma_t\eta_{t+1}$ (Chapter 38). The papers write $\phi$, AR(1) persistence here, and $\pi$ or $\pi_d$, a state probability here. They are exposures, so they are betas, with the dividend first as in $\beta_{i,k}$ |
| $\eta_{t+1}$, $e_{t+1}$, $w_{t+1}$, $u_{t+1}$ | — | The four i.i.d. $N(0, 1)$ shocks of Chapter 38: to consumption, to $x$, to volatility and to dividends, the papers' letters. Each is dated $t+1$, so $\eta_{t+1}$ never reads as the conditional SDF intercept $\eta_t$ (Chapter 22), known at $t$, and $w_{t+1}$ never as portfolio weights $w$ or log wealth $w_t$ (Chapter 14). $e_{t+1}$ has no sort letter, unlike the residual $e_{\text{SH},t}$ of Chapter 19. $u_{t+1}$ is a second equation's shock, as in §3 |
| $\lambda_\eta$, $\lambda_e$, $\lambda_w$ | — | Prices of risk (Chapter 38): $m_{t+1} - \mathbb{E}_t m_{t+1} = -\lambda_\eta\sigma_t\eta_{t+1} - \lambda_e\sigma_t e_{t+1} - \lambda_w\sigma_w w_{t+1}$, with $\lambda_\eta = \gamma$, $\lambda_e = (1 - \theta_{\text{EZ}})\rho_c A_1\varphi_e$ and $\lambda_w = (1 - \theta_{\text{EZ}})\rho_c A_2$, the papers' symbols. A beta of 1 on shock $j$ earns $\lambda_j\sigma^2_t$ (or $\lambda_w\sigma_w^2$), so $\lambda_j$ is a price per unit of variance, not a premium per unit of beta like bare $\lambda$. Always with a shock subscript, never a factor index $k$ |
| $\beta_{m,\eta}$, $\beta_{m,e}$, $\beta_{m,w}$ | — | Loadings of the market's log return on the three priced shocks (Chapter 38): $\mathbb{E}_t[r_{m,t+1} - r^f_t] + \tfrac12\operatorname{Var}_t(r_{m,t+1}) = \beta_{m,\eta}\lambda_\eta\sigma^2_t + \beta_{m,e}\lambda_e\sigma^2_t + \beta_{m,w}\lambda_w\sigma_w^2$. The papers write $\beta_{\eta,m}$; here the asset comes first, as in $\beta_{i,k}$, and the market's subscript is a lower-case $m$ |
| $r_{c,t+1}$, $pc_t$ | `\Ret`; `\Signal` | Log return on the claim to consumption (aggregate wealth) and its log price–consumption ratio $pc_t = p_t - c_t$ (Chapter 38). Chapter 37 uses the same $pc_t$ for the claim to consumption of the habit model, over the year's consumption in annual data. Only the return takes `\Ret` and only the ratio `\Signal`. Bansal, Kiku & Yaron write $r_c$ and $z_t$, Beeler & Campbell $r_a$ and $z_t$; $z_t$ is the state variable of Part V and the human-capital gap of Chapter 14 here. $pc_t$ pairs with $pd_t$, the market's ratio |
| $A_0$, $A_1$, $A_2$; $A_{0,m}$, $A_{1,m}$, $A_{2,m}$ | — | Loadings of $pc_t$ and of $pd_t$ on $1$, $x_t$ and $\sigma^2_t$: $pc_t = A_0 + A_1x_t + A_2\sigma^2_t$ (Chapter 38), the papers' symbols. Always with a number in the subscript, so never the VAR coefficient matrix $A$ |
| $\rho_c$, $\kappa_c$; $\rho_m$, $\kappa_m$ | — | Campbell–Shiller constants of the consumption claim and of the market (Chapter 38), each at its claim's own model mean, $\rho_c = e^{\overline{pc}}/(1 + e^{\overline{pc}})$, where $\overline{pc}$ solves $\overline{pc} = A_0 + A_2\bar\sigma^2$. The papers write $\kappa_1$, $\kappa_0$ and $\kappa_{1,m}$, $\kappa_{0,m}$; they are the §3 $\rho$ and $\kappa$, so they keep those letters with a claim subscript, as $\rho_w$ does |
| $\mathit{VR}(k)$ | — | Variance ratio $\mathit{VR}(k) = \operatorname{Var}(\Delta c_{t+1} + \dots + \Delta c_{t+k})/(k\operatorname{Var}(\Delta c_t))$ (Chapter 38), 1 for white noise and above 1 when small positive autocorrelations add up. Italic letters, as in $\mathit{cw}_t$; always with its horizon |
| $\pi_D$ | `\Prob` | Chance of a disaster each year (Chapter 39), in $[0, 1)$. The curriculum writes $p$, which is a log price; a probability is $\pi$, as in $\pi(s)$. The subscript $D$ separates it from the state probability $\pi(s)$ and the weights $\pi_t$ |
| $b_D$ | — | Fraction of consumption a disaster takes (Chapter 39): $\Delta c_{t+1} = \mu_c + \sigma_c\varepsilon_{t+1} + \mathbb{I}_{D,t+1}\log(1 - b_D)$, with $\mu_c$ and $\sigma_c$ of Part IX for normal years. Its $(1 - b_D)^{-\gamma}$ is marginal utility in a disaster, so $\mathbb{E}[M] \propto 1 - \pi_D + \pi_D(1 - b_D)^{-\gamma}$. The curriculum writes $b$, the SDF loadings of Part VI and a predictive slope; it always keeps its subscript |
| $b_{D,i}$ | — | Fraction of claim $i$'s value a disaster takes (Chapter 39); $b_{D,i} = b_D$ for the claim to consumption. The premium is $\gamma\sigma_{ic}$ plus a disaster part close to $\pi_D b_{D,i}[(1 - b_D)^{-\gamma} - 1]$. The $D$ keeps it apart from an SDF loading $b$ |
| $\mathcal{D}_0$, $\mathcal{D}_i$ | — | Disaster factors of the Euler equation (Chapter 39): $\mathcal{D}_0 = 1 - \pi_D + \pi_D(1 - b_D)^{-\gamma}$, so $\mathbb{E}[M] = \delta e^{-\gamma\mu_c + \frac12\gamma^2\sigma_c^2}\mathcal{D}_0$, and $\mathcal{D}_i = 1 - \pi_D + \pi_D(1 - b_D)^{-\gamma}(1 - b_{D,i})$ for claim $i$. Calligraphic, so they never read as the loadings $A_0$, $A_1$, $A_2$ of Chapter 38 or a dividend $D_t$ |
| $\mathbb{I}_{D,t+1}$ | — | Indicator that year $t+1$ holds a disaster, 1 with probability $\pi_D$ (Chapter 39). Not $J$, which is the GMM statistic of Part VI, nor $\mathbf{1}$, the vector of ones |
| $g_t(\gamma)$ | — | The Euler moment of year $t$, $g_t(\gamma) = e^{-\gamma\Delta c_t}R^e_t$ (Chapter 39), with $R^e_t = e^{r_t} - e^{r^f_t}$ the real excess return: the moment at $t$ of Chapter 24, with $\theta = \gamma$ and $\delta$ dropped, since it scales every $g_t$ alike |
| $\pi_t$ | `\Prob` | Weight the entropy or empirical likelihood estimator gives year $t$ (Chapter 39), positive and summing to 1, against $1/T$ in a sample mean: $\sum_t \pi_t g_t(\gamma) = 0$. Julliard & Ghosh (2012) write $p_t$, which is a log price. The date $t$ separates it from $\pi(s)$ and $\pi_D$ |
| $\ell$ | — | Multiplier of the dual problem (Chapter 39): $\pi_t \propto e^{\ell g_t}$ for the entropy weights, $\pi_t = 1/(T(1 + \ell g_t))$ for the empirical likelihood weights. Julliard & Ghosh (2012) write $\lambda$, a risk premium here. Bare, so it never reads as the eigenvalue $\ell_k$, which keeps its index |
| $\mathit{KL}(\gamma)$ | — | Relative entropy of the weights from equal weights, $\mathit{KL}(\gamma) = \sum_t \pi_t\log(T\pi_t) \ge 0$, minimised over $\pi_t$ (Chapter 39); 0 only when $\pi_t = 1/T$. Julliard & Ghosh (2012) write $K(p, F)$; $K$ counts factors. Not the entropy $L(X)$ of Part III, a property of one variable. Italic letters, as in $\mathit{cc}_k$ |
| $\mathit{LR}(\gamma)$ | — | Empirical likelihood ratio statistic, $\mathit{LR}(\gamma) = -2\sum_t\log(T\pi_t)$ with the empirical likelihood weights (Chapter 39), compared with $\chi^2_1$. Julliard & Ghosh (2012) write $\mathit{elr}(\gamma)$. Not $J$, the GMM statistic |
| $X_t$ | — | Habit level of consumption (Chapter 37), below $C_t$: utility is over $C_t - X_t$. Always dated and always next to $C_t$; Chapter 37 writes no payoff as $X$ (the claim to consumption pays $C_{t+1}$), so it does not read as the payoff $X_{t+1}$ of the SDF table, nor as the undated block $X$ of Chapter 31. Upper-case, so it is not the long-run risk state $x_t$ of Chapter 38 |
| $S_t$, $s_t$ | — | Surplus consumption ratio $S_t = (C_t - X_t)/C_t$ and its log $s_t = \log S_t$ (Chapter 37), with $s_{t+1} = (1 - \phi)\bar s + \phi s_t + \Lambda(s_t)(\Delta c_{t+1} - \mu_c)$: $\phi$ is AR(1) persistence as in the predictability table, and $\mu_c$, $\sigma_c$ are the Part IX moments of consumption growth. Local curvature is written $\gamma/S_t$; Campbell & Cochrane (1999) write $\eta_t$, the conditional SDF intercept of Chapter 22. Always dated, so $S_t$ is not the GMM long-run covariance $S$, and $s_t$ is not the state $s$ of $\pi(s)$ or the share $s$ of Chapters 28–34 |
| $\bar S$, $\bar s$ | — | Steady state of the surplus ratio and of its log (Chapter 37), $\bar S = \sigma_c\sqrt{\gamma/(1 - \phi)}$ and $\bar s = \log\bar S$. A steady state, not a sample mean as in $\bar R$: Chapter 37 writes no sample mean of $S_t$ |
| $s_{\max}$, $S_{\max}$ | — | Upper bound of the log surplus ratio and the ratio itself (Chapter 37), $s_{\max} = \bar s + (1 - \bar S^2)/2$, where $\Lambda(s_t)$ reaches zero. Not $SR_{\max}$, the APT bound on Sharpe ratios of Chapter 31 |
| $\Lambda(s_t)$ | — | Sensitivity function (Chapter 37), $\Lambda(s_t) = \sqrt{1 - 2(s_t - \bar s)}/\bar S - 1$ up to $s_{\max}$ and 0 above: how much $s_{t+1}$ moves with a consumption shock. Campbell & Cochrane (1999) and the curriculum write $\lambda(s_t)$, a risk premium here. Always with its argument, so it never reads as a matrix such as $\Sigma$ or $\Gamma_\beta$ |
| $h$ | — | Weight of last period's consumption in the simple habit $X_t = hC_{t-1}$, in $[0, 1)$ (Chapter 37), where internal and external habits are compared. Undated, so it is not log human capital $h_t$ |

### Bonds and the term structure

| Symbol | Macro | Meaning |
|---|---|---|
| $n$ | — | Maturity in periods. It always appears as a superscript in parentheses |
| $P^{(n)}_t$, $p^{(n)}_t$ | — | Price of a zero-coupon bond paying 1 in $n$ periods, and its log. The superscript separates it from a stock price $p_t$ |
| $y^{(n)}_t$ | — | Log yield, $y^{(n)}_t = -p^{(n)}_t/n$. The short rate is $y^{(1)}_t = r^f_t$ |
| $f^{(n)}_t$ | — | Log forward rate, $f^{(n)}_t = p^{(n-1)}_t - p^{(n)}_t$. It always carries its maturity superscript, so it never looks like a factor $f_t$ |
| $rx^{(n)}_{t+1}$ | `\Ret` | Log excess return of holding the $n$-period bond for one period: $p^{(n-1)}_{t+1} - p^{(n)}_t - y^{(1)}_t$ |
| $r^{(n)}_{t+1}$ | `\Ret` | Log holding-period return of buying the $n$-period bond at $t$ and selling it at $t+1$: $p^{(n-1)}_{t+1} - p^{(n)}_t$, so $rx^{(n)}_{t+1} = r^{(n)}_{t+1} - y^{(1)}_t$. The maturity superscript separates it from the stock log return $r_{t+1}$ |
| $\mathit{par}^{(n)}_t$ | — | Par yield: the coupon rate per year at which an $n$-period coupon bond, priced with the zero-coupon discount factors, is worth 1. Say how often it pays (once or twice a year). It is a coupon rate, not a log yield, so it never takes the letter $y$ of $y^{(n)}_t$, and never $c$, which is log consumption $c_t$. Italic letters, as in $\mathit{tp}^{(n)}_t$. $k$ is the number of coupon dates a year (Chapter 40), local to that section; elsewhere $k$ is a horizon or an index |
| $\mathit{tp}^{(n)}_t$ | — | Term premium: $y^{(n)}_t$ minus the average short rate over the bond's life. Ex post (Chapter 40) the short rates are the realised ones, $\mathit{tp}^{(n)}_t = y^{(n)}_t - \tfrac1n\sum_{j=0}^{n-1} y^{(1)}_{t+j}$; with expected short rates it is the model term premium of Part XII. Not $c$, the constant of Campbell & Shiller (1991), which is log consumption here, nor $\lambda$, which is a factor risk premium |
| $\mathit{sp}^{(n)}_t$ | `\Signal` | Yield spread $\mathit{sp}^{(n)}_t = y^{(n)}_t - y^{(1)}_t$ (Chapter 41), the predictor of the expectations-hypothesis regressions; the yield-change regression divides it by $n - 1$. Campbell & Shiller (1991) write $S^{(n,m)}_t$ and the predicted change $s^{(n,m)}_t$; here $S$ is the GMM long-run covariance and the surplus ratio, and $s$ a state, a share or the log surplus ratio. Italic letters, as in $\mathit{tp}^{(n)}_t$ |
| $\mathit{pfs}^{(n)}_t$ | — | Perfect-foresight spread $\mathit{pfs}^{(n)}_t = \tfrac1n\sum_{j=0}^{n-1} y^{(1)}_{t+j} - y^{(1)}_t$, so $\mathit{pfs}^{(n)}_t = \mathit{sp}^{(n)}_t - \mathit{tp}^{(n)}_t$ ex post (Chapter 41). Known only at $t + n - 1$, though dated $t$ like $\mathit{tp}^{(n)}_t$. Campbell & Shiller (1991) write $S^{(n,m)*}_t$; the star marks risk-neutral quantities such as $\pi^*(s)$ here, and $S$ clashes as for $\mathit{sp}^{(n)}_t$ |
| $b_{\Delta y}$, $b_{\mathit{pfs}}$, $b_{\mathit{rx}}$, $b_{\Delta y^{(1)}}$ | — | Slopes of the four expectations-hypothesis regressions (Chapter 41), each on its own left-hand side: $y^{(n-1)}_{t+1} - y^{(n)}_t = a + b_{\Delta y}\,\mathit{sp}^{(n)}_t/(n - 1)$, $\mathit{pfs}^{(n)}_t = a + b_{\mathit{pfs}}\,\mathit{sp}^{(n)}_t$, $rx^{(n)}_{t+1} = a + b_{\mathit{rx}}(f^{(n)}_t - y^{(1)}_t)$ and $y^{(1)}_{t+n-1} - y^{(1)}_t = a + b_{\Delta y^{(1)}}(f^{(n)}_t - y^{(1)}_t)$. The hypothesis gives 1, 1, 0 and 1. They are predictive slopes, $a$ and $b$ as in the predictability table; the subscript names the left-hand side, which the SDF loadings $b$ never carry. Add the maturity as a superscript, $b^{(n)}_{\Delta y}$, when it varies. Cochrane & Piazzesi (2005) write $\beta$ for $b_{\mathit{rx}}$, a factor exposure here |
| $\mathit{tp}^{(n)}$, $\mathit{tp}_t$ | — | The two parts of the model term premium in the seeded world of Chapter 41, $y^{(n)}_t = \tfrac1n\sum_{j=0}^{n-1}\mathbb{E}_t y^{(1)}_{t+j} + \mathit{tp}^{(n)} + (1 - \tfrac1n)\mathit{tp}_t$: the constant of each maturity, with $\mathit{tp}^{(1)} = 0$, and a moving part common to all maturities. Undated, $\mathit{tp}^{(n)}$ is constant; without a superscript, $\mathit{tp}_t$ is the moving part; $\mathit{tp}^{(n)}_t$ with both stays the full term premium. Chapter 40 introduces the undated $\mathit{tp}^{(n)}$ in the expectations hypothesis, a constant premium per maturity, before the seeded world of Chapter 41. Campbell & Shiller (1991) write the constant $c$, which is log consumption here |
| $\mu_y$, $\phi_y$, $\sigma_y$ | — | Mean, monthly persistence and shock standard deviation of the one-year yield in the seeded world of Chapter 41: $y^{(1)}_{t+1} - \mu_y = \phi_y(y^{(1)}_t - \mu_y) + \sigma_y\varepsilon_{t+1}$, fitted to the data by OLS. $\phi$ is AR(1) persistence in §3; the subscript names the series, as in $\phi_x$ and $\mu_x$. $\sigma_y$ is the monthly shock's, not that of $y^{(1)}_t$, which is $\sigma_y/\sqrt{1 - \phi_y^2}$ |
| $\phi_{\mathit{tp}}$, $\sigma_{\mathit{tp}}$ | — | Monthly persistence and shock standard deviation of the moving term premium $\mathit{tp}_t$ (Chapter 41), an AR(1) independent of the short rate. The subscript names the series, as for $\phi_y$ |
| $\bar\phi^{(n)}_y$ | — | Weight of today's short rate in the $n$-year yield of the seeded world (Chapter 41): $\bar\phi^{(n)}_y = \tfrac1n\sum_{j=0}^{n-1}\phi_y^{12j}$, so $y^{(n)}_t = \mu_y + \bar\phi^{(n)}_y(y^{(1)}_t - \mu_y) + \mathit{tp}^{(n)} + (1 - \tfrac1n)\mathit{tp}_t$. The bar is the average of the powers over the bond's life, not a sample mean. Not $A_n$, the affine intercept of Part XII, nor the VAR matrix $A$ |
| $\mathbf{f}_t$ | — | Forward-rate vector with its intercept (Chapter 42), $\mathbf{f}_t = [1, y^{(1)}_t, f^{(2)}_t, \dots, f^{(5)}_t]'$. Cochrane & Piazzesi (2005) write $f_t$, which is a vector of factors here. Bold, like the only other bold symbol $\mathbf{1}$ |
| $rx^{\text{avg}}_{t+1}$ | `\Ret` | Average excess return across maturities (Chapter 42), $rx^{\text{avg}}_{t+1} = \tfrac14\sum_{n=2}^{5} rx^{(n)}_{t+1}$. The paper writes $\overline{rx}_{t+1}$; here a bar is a sample mean over time |
| $\vartheta$ | — | Weights of the return-forecasting factor (Chapter 42), the 6-vector in $rx^{\text{avg}}_{t+1} = \vartheta'\mathbf{f}_t + \varepsilon_{t+1}$, shaped like a tent in Cochrane & Piazzesi (2005). They write $\gamma$, which is risk aversion here. In Chapter 28, $\vartheta$ weights the betas of a mimicking portfolio |
| $\mathit{cp}_t$ | `\Signal` | Return-forecasting factor (Chapter 42), $\mathit{cp}_t = \vartheta'\mathbf{f}_t$, a predictor known at $t$. The paper writes $\gamma'f_t$. Italic letters, as in $\mathit{cw}_t$, so it never reads as log consumption $c$ times a log price $p$ |
| $b^{(n)}$ | — | Loading of $rx^{(n)}_{t+1}$ on the factor (Chapter 42), $rx^{(n)}_{t+1} = b^{(n)}\mathit{cp}_t + \varepsilon^{(n)}_{t+1}$; the four loadings average to 1. The paper writes $b_n$. The maturity superscript keeps it apart from the SDF loadings $b$ and a predictive slope $b$; it never carries a subscript, so it never reads as an expectations-hypothesis slope such as $b^{(n)}_{\mathit{rx}}$ |
| $x_t$ (Part XII) | `\Signal` | State of an affine term structure model (Chapters 43–46): the $K$-vector of pricing factors known at $t$, with the VAR $x_{t+1} = \mu_x + \Phi x_t + v_{t+1}$, $v_{t+1} \sim N(0, \Sigma_v)$. It is the vector form of the predictor $x_t$ and its AR(1) in the predictability table; Chapter 38's $x_t$ is a different reuse. Adrian, Crump & Moench (2013) write $X_t$, which is a payoff here |
| $\mu_x$ (Part XII) | — | Intercept of the state's VAR, a $K$-vector, as $\mu_x$ is the intercept of the predictor's AR(1). The paper writes $\mu$, the mean return here |
| $\Phi$ | — | $K \times K$ VAR matrix of the state (Part XII), the same object as the VAR matrix $A$ of Chapter 5 and `fitVAR1`, in the papers' letter, because $A$ would clash with $A_n$. Never written with an argument, so it never reads as the normal CDF $\Phi(\cdot)$ |
| $\Sigma_v$, $\Sigma_v^{1/2}$ | — | Covariance matrix of the state shocks $v_{t+1}$ (Part XII), and any invertible root with $\Sigma_v^{1/2}\Sigma_v^{1/2\prime} = \Sigma_v$, such as the Cholesky factor, so $v_{t+1} = \Sigma_v^{1/2}\varepsilon_{t+1}$ with $\varepsilon_{t+1} \sim N(0, I)$. The paper writes $\Sigma$, and the curriculum's Key math writes $\Sigma$ for the root; $\Sigma$ alone is the covariance of returns here, and $S$ is the GMM long-run covariance |
| $\Lambda_0$, $\Lambda_1$ | — | Prices of risk of an affine model (Part XII), a $K$-vector and a $K \times K$ matrix: the SDF is $m_{t+1} = -y^{(1)}_t - \tfrac12(\Lambda_0 + \Lambda_1x_t)'\Sigma_v^{-1}(\Lambda_0 + \Lambda_1x_t) - (\Lambda_0 + \Lambda_1x_t)'\Sigma_v^{-1}v_{t+1}$, and they enter bond prices only through $\mu_x - \Lambda_0$ and $\Phi - \Lambda_1$. Prices per unit of the standard shock $\varepsilon_{t+1}$ are $(\Sigma_v^{1/2})^{-1}\Lambda_0$ and $(\Sigma_v^{1/2})^{-1}\Lambda_1$, the curriculum's $\lambda_0$, $\lambda_1$. The paper writes $\lambda_0$, $\lambda_1$; here $\lambda$ is a factor risk premium, $\lambda_t$ the conditional premium of Chapters 22–23 and $\lambda_0$ the zero-beta rate of Chapter 17. Always subscripted 0 or 1, so never the sensitivity function $\Lambda(s_t)$, which carries its argument |
| $A_n$, $B_n$ | — | Intercept and $K$-vector of state loadings of the log bond price (Part XII), $p^{(n)}_t = A_n + B_n'x_t$, with $A_0 = 0$, $B_0 = 0$ and $A_n = A_{n-1} + B_{n-1}'(\mu_x - \Lambda_0) + \tfrac12(B_{n-1}'\Sigma_v B_{n-1} + \sigma^2_{\mathit{pe}}) + A_1$, $B_n' = B_{n-1}'(\Phi - \Lambda_1) + B_1'$ for $n \ge 2$. The short rate is $y^{(1)}_t = -A_1 - B_1'x_t$, so the paper's $\delta_0 = -A_1$ and $\delta_1 = -B_1$ take no letter: $\delta$ is the time-discount factor here. The paper's letters; $B_n$ always carries its maturity subscript, so it never reads as the $N \times K$ beta matrix $B$, and it is the bond's exposure to the state shocks (the paper's $\beta^{(n)} = B_n$) |
| $A^{\mathrm{RF}}_n$, $B^{\mathrm{RF}}_n$ | — | Risk-neutral loadings (Part XII): the same recursion with $\Lambda_0 = 0$ and $\Lambda_1 = 0$. The risk-neutral yield $-(A^{\mathrm{RF}}_n + B^{\mathrm{RF}\prime}_n x_t)/n$ is the average expected short rate over the bond's life less a small Jensen term, and the model term premium is $\mathit{tp}^{(n)}_t = y^{(n)}_t + (A^{\mathrm{RF}}_n + B^{\mathrm{RF}\prime}_n x_t)/n$. The paper's letters. Not a superscript $\mathbb{Q}$, because they use the real-world dynamics, nor a star, which marks the paper's $N \times K^2$ matrix $B^\star$ of Chapter 44 |
| $\mathit{pe}^{(n)}_{t+1}$, $\sigma^2_{\mathit{pe}}$ | — | Return pricing error of the $n$-period bond (Part XII), the part of $rx^{(n)}_{t+1}$ orthogonal to the state shocks, i.i.d. with variance $\sigma^2_{\mathit{pe}}$ at every maturity; $\tfrac12\sigma^2_{\mathit{pe}}$ enters $A_n$ from $n = 2$ on. The paper writes $e^{(n-1)}_{t+1}$ and $\sigma^2$; here $e_{t+1}$ is a residual of a $2 \times 3$ portfolio (Chapter 19), $\sigma^2_\varepsilon$ the largest residual eigenvalue of Chapter 31, and $\sigma$ a standard deviation. Italic letters, as in $\mathit{tp}^{(n)}_t$ |
| $\beta^{(n)}$, $\beta$ (Part XII) | — | Exposure of $rx^{(n)}_{t+1}$ to the state shocks $v_{t+1}$ (Chapter 44), a $K$-vector: the slope on $\hat v_{t+1}$ in step 2 of Adrian, Crump & Moench (2013), $rx^{(n)}_{t+1} = a^{(n)} + \beta^{(n)\prime}\hat v_{t+1} + \xi^{(n)\prime}x_t + \mathit{pe}^{(n)}_{t+1}$. Without a superscript, $\beta$ is the $K \times N$ matrix $[\beta^{(n_1)} \cdots \beta^{(n_N)}]$ of the stacked formulas. A factor exposure, so a $\beta$; the superscript is the maturity at purchase, as in $rx^{(n)}_{t+1}$, and separates it from an asset's $\beta_i$. The model gives $\beta^{(n)} = B_{n-1}$. The paper labels the return by the maturity at $t + 1$ and writes $\beta^{(n-1)}$, so its $\beta^{(n)} = B_n$ is $\beta^{(n+1)}$ here. The matrix is $\beta$ and not the $N \times K$ beta matrix $B$, which would read as the price loadings $B_n$. Not $b^{(n)}$, the loading on $\mathit{cp}_t$ of Chapter 42 |
| $a^{(n)}$, $\xi^{(n)}$ | — | Intercept and $K$-vector of slopes on $x_t$ in step 2 of Chapter 44, with $a^{(n)} = \beta^{(n)\prime}\Lambda_0 - \tfrac12(\beta^{(n)\prime}\Sigma_v\beta^{(n)} + \sigma^2_{\mathit{pe}})$ and $\xi^{(n)\prime} = \beta^{(n)\prime}\Lambda_1$; step 3 regresses them on $\beta$ across maturities. $a$ is an intercept, as in every time-series regression here. The paper writes $a$ and $c$: here $c$ is log consumption, $b$ an SDF loading or a predictive slope, and $\kappa$ a Campbell–Shiller constant |
| $rx_{t+1}$, $\mathit{pe}_{t+1}$; $a$, $\xi$ (Chapter 44) | `\Ret`; — | Stacked forms in Chapter 44, as $\beta$ stacks $\beta^{(n)}$: the $N$-vectors of the excess returns $rx^{(n)}_{t+1}$ and return pricing errors $\mathit{pe}^{(n)}_{t+1}$ of the $N$ bonds in month $t+1$, the $N$-vector of step 2's intercepts $a^{(n)}$, and the $K \times N$ matrix $[\xi^{(n_1)} \cdots \xi^{(n_N)}]$ of its slopes on $x_t$. Only $rx_{t+1}$ takes the macro. The curriculum writes $e_{t+1}$ for $\mathit{pe}_{t+1}$, a $2 \times 3$ residual here (Chapter 19). Without a maturity superscript, $rx_{t+1}$ is always this vector, never one bond's return. The matrix $\xi$ carries no date, so it never reads as the characteristic slopes $\hat\xi_{t+1}$ of Chapter 33, and the demand shifter $\xi$ of Chapter 46 is never hatted |
| $B^\star$ | — | The $N \times K^2$ matrix of Chapter 44 whose row $i$ is $\operatorname{vec}(\beta^{(n_i)}\beta^{(n_i)\prime})'$, so entry $i$ of $B^\star\operatorname{vec}(\Sigma_v)$ is the convexity term $\beta^{(n_i)\prime}\Sigma_v\beta^{(n_i)}$. The paper's letter. Written with `\star` ($\star$), not the asterisk of risk-neutral quantities such as $\pi^*(s)$; the star also separates it from the beta matrix $B$ and the price loadings $B_n$ |
| $\mathbf{1}_N$, $\mathbf{1}_T$ | — | Vectors of ones of length $N$ (maturities) and $T$ (months) in the stacked formulas of Chapter 44, such as $\hat\Lambda_0 = (\hat\beta\hat\beta')^{-1}\hat\beta(\hat a + \tfrac12(\hat B^\star\operatorname{vec}(\hat\Sigma_v) + \hat\sigma^2_{\mathit{pe}}\mathbf{1}_N))$. The vector of ones $\mathbf{1}$ of §3, with its length as a subscript. The paper writes $\iota_N$ and $\iota_T$; one symbol for the vector of ones keeps $\iota$ free |
| $\mathcal{A}$, $\mathcal{B}$, $Q$ (Part XII) | — | The yields at $N$ maturities stacked into $y_t = \mathcal{A} + \mathcal{B}x_t$ (Chapter 45): entry $n$ of $\mathcal{A}$ is $-A_n/n$ and row $n$ of the $N \times K$ matrix $\mathcal{B}$ is $-B_n'/n$. With $Q$ an $N \times K$ matrix of yield weights, such as the first $K$ principal-component loadings $q_k$, the state is $x_t = (Q'\mathcal{B})^{-1}Q'(y_t - \mathcal{A})$ when $Q'\mathcal{B}$ is invertible. The curriculum writes $A$, $B$ and $W$: here $A$ is the VAR matrix of Chapter 5, $B$ the beta matrix and $W$ the GMM weighting matrix. Script letters, like $\mathcal{D}$ |
| $\mathit{PC}_t$, $\mathit{PC}_{k,t}$ | `\Signal` | The first three principal components of yield levels (Chapter 45), $\mathit{PC}_t = Q'(y_t - \bar y)$ with $Q$ the eigenvectors $q_1$, $q_2$, $q_3$ of the yields' covariance: level, slope and curvature. Bauer & Hamilton (2018) write $x_{1t}$; here $x_t$ is a predictor and the affine state. The curriculum writes $PC_t$. Italic letters, as in $\mathit{tp}^{(n)}_t$, so it never reads as a product of $P$ and $C$ |
| $\mathit{mac}_t$; $\mathit{gro}_t$, $\mathit{infl}_t$ | `\Signal` | Macro predictors of bond returns (Chapter 45), $\mathit{mac}_t = [\mathit{gro}_t, \mathit{infl}_t]'$: growth, the three-month mean of the Chicago Fed National Activity Index, and realised twelve-month CPI inflation, $\log \mathit{CPI}_t - \log \mathit{CPI}_{t-12}$. In the seeded world $\mathit{mac}_t$ is one AR(1) with persistence $\phi_{\mathit{mac}}$; the subscript names the series, as in $\phi_y$. The curriculum writes $z_t$, the state variable of Chapters 22–23 and the human-capital gap of Chapter 14; Bauer & Hamilton write $x_{2t}$, with $\mathit{GRO}$ and $\mathit{INF}$. Italic letters, as in $\mathit{tp}^{(n)}_t$ |
| $b_{\mathit{PC}}$, $b_{\mathit{mac}}$ | — | Slopes of the spanning regression (Chapter 45), a 3- and a 2-vector: $rx^{(n)}_{t+1} = a + b_{\mathit{PC}}'\mathit{PC}_t + b_{\mathit{mac}}'\mathit{mac}_t + \varepsilon_{t+1}$, with the spanning null $b_{\mathit{mac}} = 0$. The curriculum writes $b_1$, $b_2$, which read as the horizon slopes $b_k$ of Chapter 12; Bauer & Hamilton write $\beta_1$, $\beta_2$, exposures here. The subscript names the predictors, as the subscript of $b_{\mathit{rx}}$ names a left-hand side, and the SDF loadings $b$ never carry one. Add the maturity as a superscript, $b^{(n)}_{\mathit{mac}}$, when it varies. In Chapter 45, $rx^{\text{avg}}_{t+1}$ averages $n$ = 2 to 10 years, as Bauer & Hamilton's |
| $R^2_{\mathit{PC}}$, $R^2_{\mathit{PC},\mathit{mac}}$; $\Delta R^2$, $\Delta R^2_{\text{adj}}$ | — | $R^2$ of the spanning regression without and with $\mathit{mac}_t$, and the gain $\Delta R^2 = R^2_{\mathit{PC},\mathit{mac}} - R^2_{\mathit{PC}}$ (Chapter 45); $\Delta R^2_{\text{adj}}$ is the gain in adjusted $R^2$. Bauer & Hamilton write $\bar R^2_1$ and $\bar R^2_2$ for the adjusted ones; here a bar is a sample mean, and a number in the subscript would read as a horizon. Undated, so $\Delta$ is the change between two regressions, not a first difference such as $\Delta c_{t+1}$ |
| $\widetilde{\mathit{PC}}_t$, $\widetilde{\mathit{mac}}_t$, $\widetilde{rx}^{(n)}_{t+1}$; $\Delta\tilde R^2_i$ | — | One bootstrap sample under the spanning null (Chapter 45): the components and macro predictors from their fitted VAR(1)s, with the residuals of one month drawn jointly; the returns from yields rebuilt from $\widetilde{\mathit{PC}}_t$ alone; and the $R^2$ gain in sample $i$. Bauer & Hamilton write a star, as in $x^*_{1\tau}$; here a star marks risk-neutral quantities such as $\pi^*(s)$. The tilde marks a bootstrap draw, as in $\tilde\varepsilon^Z_{t+1}$ of Chapter 32 |
| $\mathit{cs}_t$ | — | Corporate–Treasury spread (Chapter 46): the Aaa corporate bond yield minus the long Treasury yield, the curriculum's $y^{\text{other}}_t - y^{\text{Treas}}_t$. Krishnamurthy & Vissing-Jorgensen (2012) write $S_t$; here $S$ is the GMM long-run covariance and the surplus ratio, and $\mathit{sp}^{(n)}_t$ the Treasury yield spread of Chapter 41, which always carries its maturity. Italic letters, as in $\mathit{tp}^{(n)}_t$ |
| $\mathit{dg}_t$ | — | Debt-to-GDP ratio (Chapter 46): federal debt held by the public at face value over GDP, as a ratio (0.37, not 37). Regressions use $\log\mathit{dg}_t$. The paper writes $\Theta^T_t/\text{GDP}_t$; here $\theta$ is a GMM parameter vector and $d_t$ the log dividend. Italic letters, as in $\mathit{tp}^{(n)}_t$ |
| $b_{\mathit{cs}}$ | — | Semi-elasticity of the spread to debt (Chapter 46), $\mathit{cs}_t = a + b_{\mathit{cs}}\log\mathit{dg}_t + \varepsilon_t$, possibly with default controls, and $b_{\mathit{cs}} < 0$. A slope named by its left-hand side, as $b_{\Delta y}$; $a$ is its intercept, as in the predictability table. The paper writes $B$ and the curriculum $b$; here $B$ is the beta matrix, $B_n$ the affine loadings, and $b$ alone the SDF loadings |
| $\mathit{cy}(\mathit{dg})$ | — | Convenience yield of Treasuries (Chapter 46) at the debt ratio $\mathit{dg}$: the spread minus its limit as debt grows without bound, $\mathit{cy}(\mathit{dg}) = \mathit{cs} - \mathit{cs}_\infty$. Positive, and it falls to 0 as $\mathit{dg}$ grows. The paper writes $v_0(\cdot)$; here $v_{t+1}$ is the shock to the state of Part XII. Italic letters, as in $\mathit{tp}^{(n)}_t$ |
| $\mathit{cs}_\infty$, $\mathit{cy}_0$, $b_{\mathit{cy}}$ | — | Parameters of the exponential demand curve (Chapter 46), $\mathit{cs}_t = \mathit{cs}_\infty + \mathit{cy}_0\,e^{b_{\mathit{cy}}\mathit{dg}_t} + \varepsilon_t$ with $b_{\mathit{cy}} < 0$: the spread's limit (default, risk premium and tax), the convenience yield at zero debt, and the slope of $\log\mathit{cy}$ on $\mathit{dg}$, named by its left-hand side as $b_{\mathit{cs}}$. The paper writes $b_0$, $b_1$, $b_2$; here $b$ without a subscript is an SDF loading or a predictive slope |
| $\xi$ | — | Strength of the demand for safe assets (Chapter 46), a demand shifter: the spread at $\mathit{dg}$ with shifter $\xi$ equals the spread at $\mathit{dg}/\xi$ with $\xi = 1$, so $\xi > 1$, a flight to safety, raises the spread at a given supply. The paper writes $X_t$, which is a payoff here. Never hatted or dated, so it never reads as the characteristic slopes $\hat\xi_{t+1}$ of Chapter 33 |
| $y^{\text{Aaa}}_t$ | — | Log yield of a Moody's Aaa corporate bond (Chapter 46), so $\mathit{cs}_t = y^{\text{Aaa}}_t - y^{(n)}_t$ with a Treasury of the same maturity. The superscript is a rating in upright letters; a maturity is always a number in parentheses. The curriculum writes $y^{\text{other}}_t$ and $y^{\text{Treas}}_t$; here a Treasury yield is $y^{(n)}_t$ |
| $\text{loss}_{t+1}$ | — | Fraction of a corporate bond's promised payment lost to default at $t+1$ (Chapter 46), so the bond pays $1 - \text{loss}_{t+1}$. A word, not a letter: $L$ counts Newey–West lags and is the entropy $L(X)$, and $D_t$ is a dividend. Krishnamurthy & Vissing-Jorgensen (2012) write $D^C_{t+\tau}$, with the opposite sign |

### Part XIII: entropy, horizons and dividend strips (Chapters 47–49)

Backus, Chernov & Zin (2014) write $m$ for the SDF $M_{t+1}$, $r$ for the gross return $1 + R_{t+1}$ and $r^1$ for
$1 + R^f_t$; here $m$ is $\log M$ and $r$ a log return, so Chapters 47–49 translate their symbols. The entropy
$L(X)$ of Part III always keeps its argument, so it never reads as the lag count $L$ or the eigenvalue matrix $L$.

| Symbol | Macro | Meaning |
|---|---|---|
| $M^{\mathrm{P}}_{t+1}$, $M^{\mathrm{T}}_{t+1}$ | `\SDF` | Permanent and transitory parts of the SDF (Chapter 47), $M_{t+1} = M^{\mathrm{P}}_{t+1}M^{\mathrm{T}}_{t+1}$, each the one-period growth of its part: $\mathbb{E}_t[M^{\mathrm{P}}_{t+1}] = 1$, a martingale's growth, and $M^{\mathrm{T}}_{t+1} = 1/(1 + R^{(\infty)}_{t+1})$. Alvarez & Jermann (2005) write $M^P$ and $M^T$. Upright labels, so $\mathrm{T}$ never reads as the sample size $T$ and $\mathrm{P}$ never as a price $P_t$ |
| $R^{(\infty)}_{t+1}$, $r^{(\infty)}_{t+1}$ | `\Ret` | Net and log return from $t$ to $t+1$ on the zero-coupon bond of infinite maturity (Chapter 47), the limit of $r^{(n)}_{t+1}$ as $n$ grows; in the data a 25- or 29-year bond stands in. Alvarez & Jermann (2005) write the gross return $R_{t+1,\infty}$; here the maturity is a superscript in parentheses, as in $r^{(n)}_{t+1}$, so $\infty$ never reads as a date |
| $\kappa_j(m_{t+1})$ | — | $j$-th cumulant of the log SDF (Chapter 47): $\kappa_1$ is the mean and $\kappa_2$ the variance, and $L(M_{t+1}) = \sum_{j \ge 2}\kappa_j(m_{t+1})/j!$, so a normal $m$ leaves only $\kappa_2/2$. Backus, Chernov & Zin (2014) write $\kappa_j(\log m)$. Always indexed, so it never reads as the Campbell–Shiller constant $\kappa$ |
| $k(s)$ | — | Cumulant-generating function of the log SDF (Chapter 47), $k(s) = \log\mathbb{E}[e^{s\,m_{t+1}}] = \sum_{j \ge 1}\kappa_j(m_{t+1})\,s^j/j!$, so $\log\mathbb{E}[M_{t+1}] = k(1)$. Backus, Chernov & Zin (2014) write the conditional $k_t(s)$. Always written with its argument; the argument $s$ is a real number, never a state $s$ of $\pi(s)$ or a share $s$, and $k$ is never an index |
| $\sigma_{\mathrm{N}}$ | — | Standard deviation of the normal part of log consumption growth in the jump model (Chapter 47), so $\sigma_c^2 = \sigma_{\mathrm{N}}^2 + \pi_{\mathrm{J}}(\mu_{\mathrm{J}}^2 + \sigma_{\mathrm{J}}^2)$. Backus, Chernov & Zin (2014) write $v^{1/2}$; $v_{t+1}$ is the state shock of Part XII. Upright, so it never reads as the number of assets $N$ |
| $\pi_{\mathrm{J}}$, $\mu_{\mathrm{J}}$, $\sigma_{\mathrm{J}}$ | — | Jumps in log consumption growth (Chapter 47): the mean number of jumps a month, a Poisson intensity, and the mean and standard deviation of one normal jump. The SDF's entropy is $\tfrac12\gamma^2\sigma_{\mathrm{N}}^2 + \pi_{\mathrm{J}}(e^{-\gamma\mu_{\mathrm{J}} + \frac12\gamma^2\sigma_{\mathrm{J}}^2} - 1 + \gamma\mu_{\mathrm{J}})$. Backus, Chernov & Zin (2014) write $h$, $\theta$ and $\delta$; here $h$ is the habit weight, $\theta$ the GMM parameter vector and $\delta$ the time-discount factor. Upright $\mathrm{J}$, so it never reads as the statistic $J$; compare $\pi_D$ of Chapter 39 |
| $\Delta c^{\mathrm{J}}_{t+1}$ | — | Jump part of log consumption growth in the jump model (Chapter 47): the sum of a Poisson number of normal jumps, so that $\Delta c_{t+1}$ is a normal part with standard deviation $\sigma_{\mathrm{N}}$ plus $\Delta c^{\mathrm{J}}_{t+1}$. Not $z$, which is an instrument or a characteristic |
| $M_{t,t+n}$ | `\SDF` | Multiperiod SDF (Chapter 48), $M_{t,t+n} = M_{t+1}M_{t+2}\cdots M_{t+n}$, so the $n$-period bond price is $\mathbb{E}_t[M_{t,t+n}]$. Backus, Chernov & Zin (2014) write $m_{t,t+n}$; here $m$ is a log. The two dates in the subscript keep it apart from the one-period $M_{t+1}$ |
| $I(n)$, $H(n)$ | — | Entropy per period and horizon dependence (Chapter 48): $I(n) = n^{-1}\mathbb{E}[L_t(M_{t,t+n})]$ and $H(n) = I(n) - I(1) = -\mathbb{E}[y^{(n)}_t - y^{(1)}_t]$, in months. The working paper of Backus, Chernov & Zin writes $\mathcal{T}(n)$ and calls it "time dependence"; the published article writes $H(n)$. Always with the horizon as argument, so $I(n)$ never reads as the identity matrix $I$ or the indicator $I_{B,t-1}$, and $H(n)$ never as the rotation $H$ of Chapters 31 and 34 |
| $\omega_j$, $\Omega_j$; $\bar m$ | — | Weights of the log SDF as a moving average (Chapter 48), $m_t = \bar m + \sum_{j \ge 0}\omega_j\varepsilon_{t-j}$, and their partial sums $\Omega_j = \omega_0 + \dots + \omega_j$: entropy is $\omega_0^2/2$ and $H(n) = n^{-1}\sum_{j=1}^{n}(\Omega_{j-1}^2 - \Omega_0^2)/2$. The bar on $\bar m$ marks a model constant, as on $\bar\sigma$. Backus, Chernov & Zin (2014) write $a_j$, $A_j$ and $\log m$; here $a$ is a regression intercept ($a_i$, $a^{(n)}$), $A_n$ the affine bond intercept of Part XII, $A_0$, $A_1$, $A_2$ the loadings of Chapter 38 and $A$ the VAR matrix. Always indexed by the lag $j$, so $\omega_j$ never reads as the wealth share $\omega$ of Chapter 14 or the angle $\omega$ of Chapter 6. Their ratio $\theta = a_1/a_0$ is written $\omega_1/\omega_0$, since $\theta$ is the GMM parameter vector |
| $\varepsilon_t$ (Chapter 48) | — | The i.i.d. $N(0, 1)$ shock of the moving-average SDF and of consumption growth. Backus, Chernov & Zin (2014) write $w_t$; here $w$ is portfolio weights, $w_t$ log wealth and $w_{t+1}$ the volatility shock of Chapter 38 |
| (none) | — | Backus, Chernov & Zin (2014) write moving averages with the lag operator $B$, as $a(B)w_t$. Chapter 48 writes the sums $\sum_j\omega_j\varepsilon_{t-j}$ instead: $B$ is the beta matrix and $B_n$ the bond loadings, and $L$ is the lag count, the entropy $L(X)$ and the eigenvalue matrix |
| $\gamma$, $\psi$, $\delta$ (Chapter 48) | — | Backus, Chernov & Zin's preference parameters in §3's symbols: their $\alpha = 1 - \gamma$ (risk aversion), $\rho = 1 - 1/\psi$ (intertemporal substitution; $\rho = 1 - \gamma$ under power utility and in the habit models) and $\beta = \delta$. Here $\rho$ is the Campbell–Shiller constant, $\alpha$ a pricing error and $\beta$ only an exposure |
| $\sigma_{\mathrm{N}}$ (Chapter 48) | — | Standard deviation of the normal shock to monthly log consumption growth in every model of Chapter 48, as in Chapter 47's jump model: Backus, Chernov & Zin (2014) write $v^{1/2}$, and $v_{t+1}$ is the state shock of Part XII. In the long-run risks model it is $\bar\sigma$ of Chapter 38, and with i.i.d. growth and no jumps it is $\sigma_c$. Their surplus ratio $s$ of the linearised difference habit is $\bar S$ of Chapter 37 |
| $\omega_{c,j}$, $\omega_{X,j}$ | — | Weights of log consumption growth and of the log habit (Chapter 48): $\Delta c_t = \mu_c + \sigma_{\mathrm{N}}\sum_j\omega_{c,j}\varepsilon_{t-j}$ with $\omega_{c,0} = 1$, and $\log X_{t+1} = \text{const} + \sum_j\omega_{X,j}c_{t-j}$ with $\omega_{X,j} = (1 - \phi_X)\phi_X^j$. Backus, Chernov & Zin (2014) write $\gamma_j$ and $\chi_j$; here $\gamma$ is risk aversion, $\chi_t$ the observed factor of Chapter 34 and $\chi^2$ a distribution. The series goes first in the subscript, as in $\beta_{d,x}$ |
| $\phi_x$, $\phi_X$, $\phi_s$, $\phi_{\mathrm{J}}$ | — | Monthly persistences of Chapter 48, each named by its series: $\phi_x$ of expected consumption growth, the same $\phi_x$ as Chapter 38 (Backus, Chernov & Zin write $\phi_g$); $\phi_X$ of the log habit $\log X_t$ (they write $\phi_x$, which is Chapter 38's here); $\phi_s$ of the log surplus ratio, the $\phi$ of Chapter 37 (they write $\phi_s$); $\phi_{\mathrm{J}}$ of the jump intensity $\pi_{\mathrm{J},t}$ (they write $\phi_h$; $h$ is the habit weight) |
| $\pi_{\mathrm{J},t}$, $\omega_{\mathrm{J},0}$, $\varepsilon_{\mathrm{J},t}$ | — | Moving jump intensity (Chapter 48), $\pi_{\mathrm{J},t} = \pi_{\mathrm{J}} + \omega_{\mathrm{J},0}\sum_{j \ge 0}\phi_{\mathrm{J}}^j\varepsilon_{\mathrm{J},t-j}$, with its shock scale and its own i.i.d. $N(0, 1)$ shock. Backus, Chernov & Zin (2014) write $h_t$, $\eta_0$ and $w_{ht}$; here $h$ is the habit weight and $\eta_{t+1}$ the consumption shock of Chapter 38. Dated, so $\pi_{\mathrm{J},t}$ is not the mean intensity $\pi_{\mathrm{J}}$ |
| $\rho_U$ | — | Loglinearisation constant of scaled utility $U_t/C_t$ in the recursive models of Chapter 48, in $(0, 1)$ and close to $\delta$: $\rho_U = \delta e^{(1 - 1/\psi)K}$, with $K$ the mean log certainty equivalent of next period's growth of utility, and $\rho_U = \delta$ exactly at $\psi = 1$. The Campbell–Shiller $\rho$ of the value function, as $\rho_c$ is of the consumption claim. Backus, Chernov & Zin (2014) write $b_1$; here $b$ is an SDF loading or a slope and $b_D$ a disaster size |
| $P^{D,(n)}_t$, $R^{D,(n)}_{t+1}$ | —, `\Ret` | Price at $t$ of the dividend strip, the claim to the single dividend $D_{t+n}$ (Chapter 49), with $P^{D,(0)}_t = D_t$ and the index $P_t = \sum_{n \ge 1} P^{D,(n)}_t$; and its net return from $t$ to $t+1$, $P^{D,(n-1)}_{t+1}/P^{D,(n)}_t - 1$, or over a year, $R^{D,(n)}_{t\to t+12}$. Maturities are months. The curriculum writes $P^{(n)}_t$ and Gormsen (2021) $P^n_t$; here $P^{(n)}_t$ is a zero-coupon bond, so the $D$ marks a claim to a dividend |
| $P^{D,(1:n)}_t$ | — | The short-term asset (Chapter 49): the claim to the dividends of the next $n$ months, $\sum_{j \le n} P^{D,(j)}_t = S_t + \mathrm{put}_t(K) - \mathrm{call}_t(K) - Ke^{-r^f n}$ by put–call parity, with $r^f$ the riskless log rate per month, and $P^{D,(n_1+1:n_2)}_t$ the dividends of months $n_1 + 1$ to $n_2$, the dividend steepener. van Binsbergen, Brandt & Koijen (2012) write $P_{t,T}$ and the strike $X$; here a subscript pair would read as two dates, $X_{t+1}$ is a payoff and the strike is $K$, as in Chapter 15 |
| $\mathit{ey}^{(n)}_t$, $\mathit{ys}^{(n,m)}_t$ | — | Equity yield of the $n$-month strip (Chapter 49), $\mathit{ey}^{(n)}_t = (d_t - f^{D,(n)}_t)/n$ with the log futures price $f^{D,(n)}_t = \log P^{D,(n)}_t + n\,r^f$, so $\mathit{ey}^{(n)}_t = -\tfrac1n\log(P^{D,(n)}_t/D_t) - r^f$, per month and quoted a year as 12 times that; and the equity yield spread $\mathit{ys}^{(n,m)}_t = \mathit{ey}^{(n)}_t - \mathit{ey}^{(m)}_t$ for $n > m$. The curriculum writes $e^{(n)}_t$ and Gormsen (2021) $e^n_t$ and $s^{n,m}_t$; here $e_{t+1}$ is a residual or a shock, $s$ a state or a share, and $\mathit{sp}^{(n)}_t$ the Treasury spread. Italic letters, as in $\mathit{tp}^{(n)}_t$ |
| $z^D_t$, $\phi^D_z$, $\mu_d$ | `\Signal`, —, — | Gormsen's model (Chapter 49): expected log dividend growth less its mean, $\Delta d_{t+1} = \mu_d + z^D_t + \boldsymbol{\sigma}_d\boldsymbol{\varepsilon}_{t+1}$ with $z^D_{t+1} = \phi^D_z z^D_t + \boldsymbol{\sigma}_z\boldsymbol{\varepsilon}_{t+1}$, monthly. Gormsen (2021) writes $z_t$, $\varphi_z$ and $\mu_g$; here $z_t$ is the conditional state of Chapters 22–23, $\varphi$ the NIPA filter weight of Chapter 36 and $\phi$ the persistence of an AR(1), and $g$ the GMM moment, so the mean keeps the $\mu_d$ of Chapter 38. The $D$ marks the dividend-strip model, as in $P^{D,(n)}_t$, and keeps $\phi^D_z$ apart from Chapter 38's $\phi_x$ |
| $x^D_t$, $\bar x^D$, $\phi^D_x$; $x^D_d$ | `\Signal`, —, —; — | Prices of risk in Gormsen's model (Chapter 49): $x^D_t$ prices the discount-rate shock and moves, $x^D_{t+1} = (1 - \phi^D_x)\bar x^D + \phi^D_x x^D_t + \boldsymbol{\sigma}_x\boldsymbol{\varepsilon}_{t+1}$, high in bad times; $x^D_d$ prices the dividend shock and is fixed. The SDF is $m_{t+1} = -r^f - \tfrac12((x^D_d)^2 + (x^D_t)^2) - x^D_d\boldsymbol{\sigma}_d\boldsymbol{\varepsilon}_{t+1}/\lVert\boldsymbol{\sigma}_d\rVert + x^D_t\boldsymbol{\sigma}_x\boldsymbol{\varepsilon}_{t+1}/\lVert\boldsymbol{\sigma}_x\rVert$. Gormsen (2021) writes $x_t$, $\bar x$, $\varphi_x$ and $x_d$; here $x_t$ is a predictor, Chapter 38's long-run risk and the Part XII bond state. The bar is a long-run mean, as in $\bar\sigma$ of Chapter 38 |
| $\boldsymbol{\sigma}_d$, $\boldsymbol{\sigma}_z$, $\boldsymbol{\sigma}_x$; $\boldsymbol{\varepsilon}_{t+1}$; $\boldsymbol{\sigma}^{D,(n)}$ | —; `\Err`; — | Gormsen's model (Chapter 49): row vectors of loadings of $\Delta d_{t+1}$, $z^D_{t+1}$ and $x^D_{t+1}$ on the 3-vector $\boldsymbol{\varepsilon}_{t+1}$ of independent $N(0, 1)$ shocks, with $\boldsymbol{\sigma}_d\boldsymbol{\sigma}_x' = 0$; and $\boldsymbol{\sigma}^{D,(n)} = \boldsymbol{\sigma}_d + B^{D,z}_{n-1}\boldsymbol{\sigma}_z + B^{D,x}_{n-1}\boldsymbol{\sigma}_x$, the loadings of the $n$-month strip's one-month log return. Gormsen (2021) writes $\sigma_d$, $\sigma_z$, $\sigma_x$, $\varepsilon_{t+1}$ and $V^{n-1}$; here $\sigma$ is a standard deviation and $\varepsilon_{t+1}$ a scalar residual, so the vectors are bold, and $V$ is a variance |
| $A^D_n$, $B^{D,z}_n$, $B^{D,x}_n$; $\Delta A^D_\infty$ | — | Loadings of Gormsen's strip prices (Chapter 49), $\log(P^{D,(n)}_t/D_t) = A^D_n + B^{D,z}_n z^D_t + B^{D,x}_n x^D_t$, from $A^D_0 = B^{D,z}_0 = B^{D,x}_0 = 0$; and $\Delta A^D_\infty = \lim_n (A^D_n - A^D_{n-1})$, the change of a far strip's log price per month of maturity, so the index is finite when $\Delta A^D_\infty < 0$. Gormsen (2021) writes $A_n$, $B^z_n$, $B^x_n$; here those are the bond loadings of Part XII |
| $\lambda^{D,(n)}_d$, $\lambda^{D,(n)}_{x,t}$ | — | The two premia of the $n$-month strip (Chapter 49), $\mathbb{E}_t[r^{D,(n)}_{t+1}] - r^f + \tfrac12\mathrm{Var}_t(r^{D,(n)}_{t+1}) = \lambda^{D,(n)}_d + \lambda^{D,(n)}_{x,t}$, with $r^{D,(n)}_{t+1} = \log(1 + R^{D,(n)}_{t+1})$: for dividend risk, $x^D_d\boldsymbol{\sigma}^{D,(n)}\boldsymbol{\sigma}_d'/\lVert\boldsymbol{\sigma}_d\rVert$, constant, and for discount-rate risk, $-x^D_t\boldsymbol{\sigma}^{D,(n)}\boldsymbol{\sigma}_x'/\lVert\boldsymbol{\sigma}_x\rVert$, moving with $x^D_t$. Gormsen (2021) writes $\lambda_d$ and $\lambda_{x,t}$; here $\lambda_k$ is a factor risk premium and $\lambda_t$ the conditional market premium, so the strip's superscript stays |
| $b_{\Delta R}$, $b_{\mathit{ys}}$, $b_{\Delta\mathit{ey}}$ | — | Slopes of Gormsen's three regressions (Chapter 49), each named by its left-hand side as $b_{\Delta y}$ of Chapter 41: $R^{D,(n)}_{t\to t+12} - R^{D,(m)}_{t\to t+12} = a + b_{\Delta R}\,dp_t + \varepsilon_{t+12}$, positive for a countercyclical term premium; $\mathit{ys}^{(n,m)}_t = a + b_{\mathit{ys}}\,dp_t + \varepsilon_t$, negative for a procyclical spread; and $\mathit{ey}^{(n-m)}_{t+m} - \mathit{ey}^{(n)}_t = a + b_{\Delta\mathit{ey}}\,\mathit{ys}^{(n,m)}_t\,m/(n - m) + \varepsilon_{t+m}$, the yield share, 1 under the expectations hypothesis. Gormsen (2021) writes $\beta^{n,m}_1$, $\varphi^{n,m}_1$ and $\gamma^{n,m}_1$; here $\beta$ is an exposure, $\varphi$ the NIPA filter weight and $\gamma$ risk aversion |
| $G$; $S_t$ (Chapter 49) | — | Growth factor of a strip in the Lucas benchmark (Chapter 49), $G = \delta\,\mathbb{E}[e^{(1-\gamma)\Delta c_{t+1}}]$, so $P^{D,(n)}_t/D_t = G^n$ and $P_t/D_t = G/(1 - G)$; van Binsbergen, Brandt & Koijen (2012) write the sum out in full. It stands only as $G$ or $G^n$ next to strip prices, so it never reads as the matrix $G$ of Chapter 28. And the index level $S_t$ in put–call parity, equal to the index price $P_t$: the letter of the options literature and of the curriculum. Chapter 49 says so where it first uses it; the surplus ratio $S_t$ of Chapter 37 does not appear there |

### Part XIV: learning (Chapters 50–54)

A belief about a parameter is a distribution. Its prior carries the subscript $0$ and its posterior after $T$ months
the subscript $T$, or $t$ after $t$ months, and every quantity is monthly. The library is `src/lib/stats/bayes.ts`.

| Symbol | Macro | Meaning |
|---|---|---|
| $\mu_0$, $\tau_0$ | — | Prior mean and prior standard deviation of a mean return $\mu$ (Chapter 50), $\mu \sim N(\mu_0, \tau_0^2)$, the curriculum's symbols. $\tau$ always carries a subscript here, so it never reads as the life $\tau$ of an option (Chapter 15) or the end date $\tau$ of $\mathit{CSED}_\tau$ (Chapter 13). Adam & Nagel (2023) give no symbol for the prior |
| $\hat\mu_T$, $\tau_T$ | — | Posterior mean and standard deviation of $\mu$ after $T$ months of returns with known $\sigma$ (Chapter 50): $1/\tau_T^2 = 1/\tau_0^2 + T/\sigma^2$ and $\hat\mu_T = \tau_T^2(\mu_0/\tau_0^2 + T\bar r/\sigma^2)$, with $\hat\mu_t$ and $\tau_t$ after $t$ months. The hat marks the posterior mean, so it never reads as $\mu_t$, the drifting mean at date $t$ |
| $\mu_t$, $\bar\mu$, $\phi$; $u_t$, $\sigma_u$ | — | A hidden mean that drifts (Chapter 50; Chapter 54 calls its state $y_t$): $\mu_t = \bar\mu + \phi(\mu_{t-1} - \bar\mu) + u_t$ with $u_t \sim N(0, \sigma_u^2)$, seen through returns $r_t = \mu_t + \varepsilon_t$, $\varepsilon_t \sim N(0, \sigma^2)$; $\phi = 1$ is a random walk. Bordalo et al. (2020) write $x_t$, $\rho$, $s_t$ and $\sigma_\epsilon^2$ for the state, its persistence, the signal and the noise variance; here $x_t$ is a predictor, $\rho$ the Campbell–Shiller constant and $\phi$ the AR(1) persistence of §3, and the bar is a long-run mean, as in $\bar\sigma$ of Chapter 38 |
| $\hat\mu_{t\mid t-1}$, $V_{t\mid t-1}$; $\hat\mu_{t\mid t}$, $V_{t\mid t}$ | — | Kalman filter of the hidden mean (Chapter 50): its prior mean and variance before the return of month $t$, and its posterior after it, $\hat\mu_{t\mid t} = \hat\mu_{t\mid t-1} + \mathcal{K}_t(r_t - \hat\mu_{t\mid t-1})$ and $V_{t\mid t} = (1 - \mathcal{K}_t)V_{t\mid t-1}$. The curriculum writes $P_{t\mid t-1}$; here $P_t$ is a price and $\Sigma$ the covariance of returns, so the variance is $V$, as in Chapter 49. Bordalo et al. (2020) write $x_{t\mid t-1}$ and $x_{t\mid t}$ |
| $\mathcal{K}_t$, $\mathcal{K}$ | — | Kalman gain $\mathcal{K}_t = V_{t\mid t-1}/(V_{t\mid t-1} + \sigma^2)$ (Chapter 50), the weight of the newest return, and its steady state $\mathcal{K} = \bar V/(\bar V + \sigma^2)$; with $\phi = 1$ the steady-state filter weights the return $j$ months back by $\mathcal{K}(1 - \mathcal{K})^j$. The curriculum writes $K_t$; here $K$ is the number of factors and the strike of Chapter 15, so the gain is calligraphic, as $\mathcal{A}$ and $\mathcal{B}$ of Chapter 45 |
| $\bar V$ | — | Steady-state prior variance of the filter, $\lim V_{t\mid t-1}$ (Chapters 50 and 54): the positive root of $\bar V^2 + [(1 - \phi^2)\sigma^2 - \sigma_u^2]\bar V - \sigma^2\sigma_u^2 = 0$, and the posterior variance settles at $\mathcal{K}\sigma^2$. Bordalo et al. (2020) write $\Sigma$, their eq. (9); here $\Sigma$ is the covariance of returns |
| $p(\cdot)$, $p(\cdot \mid \cdot)$ | — | A density, and a density given data or parameters (Chapters 50–51): Bayes' rule $p(\mu \mid \text{data}) \propto p(\text{data} \mid \mu)\,p(\mu)$. Always written with its parentheses, so it never reads as the log price $p_t$ or the log bond price $p^{(n)}_t$; the probability of a state stays $\pi(s)$ |
| $\boldsymbol{b}$, $\boldsymbol{b}_0$, $\boldsymbol{b}_T$; $V_0$, $V_T$ | — | Coefficient vector of a Bayesian regression $y = X\boldsymbol{b} + e$, $e \sim N(0, \sigma^2 I)$, with one row of $X$ per month (Chapters 51–53), and its prior and posterior: $\boldsymbol{b} \mid \sigma^2 \sim N(\boldsymbol{b}_0, \sigma^2V_0)$, so $V_T^{-1} = V_0^{-1} + X'X$ and $\boldsymbol{b}_T = V_T(V_0^{-1}\boldsymbol{b}_0 + X'y)$. Bold, so it never reads as a single slope $b$ or an SDF loading $b$; $\beta$ is only an exposure. $V_0$ and $V_T$ carry no bar and no $\mid$, so they never read as $\bar V$ or $V_{t\mid t}$ |
| $\nu_0$, $\nu_T$; $s_0^2$, $s_T^2$ | — | Degrees of freedom and scale of the prior and posterior of the noise variance (Chapters 51–53): $\sigma^2 \sim \mathrm{IG}(\nu_0/2, \nu_0s_0^2/2)$, with $\nu_T = \nu_0 + T$ and $\nu_Ts_T^2 = \nu_0s_0^2 + (y - X\boldsymbol{b}_T)'(y - X\boldsymbol{b}_T) + (\boldsymbol{b}_T - \boldsymbol{b}_0)'V_0^{-1}(\boldsymbol{b}_T - \boldsymbol{b}_0)$. The library stores the two inverse-gamma parameters, shape $\nu/2$ and scale $\nu s^2/2$. $\nu$ carries $0$, $T$ or nothing, never $1$ or $2$, so it never reads as the penalties $\nu_1$, $\nu_2$ of Chapter 30; $s^2$ is always squared and subscripted, so it never reads as a share $s$ or a state $s$ |
| $t_\nu(\cdot, \cdot)$; $\mathrm{IG}(\cdot, \cdot)$ | — | Student t distribution with $\nu$ degrees of freedom, whose arguments are the location and the squared scale (Chapter 51), and the inverse-gamma distribution, whose arguments are the shape and the scale. The predictive return is $y_{T+1} \sim t_{\nu_T}(x'\boldsymbol{b}_T, s_T^2(1 + x'V_Tx))$, fatter-tailed and wider than the plug-in $N(x'\boldsymbol{b}_T, s_T^2)$; the coefficients alone are $t_{\nu_T}(\boldsymbol{b}_T, s_T^2V_T)$. Always written with $\nu$ and its arguments, so $t$ never reads as a date or a $t$-statistic |
| $w_t$ | — | Weight on the stock market, the rest in one-month T-bills, chosen at $t$ for month $t+1$ (Chapter 51), capped at $-2 \le w_t \le 3$ as in Johannes, Korteweg & Polson (2014). They write $\omega$; here $\omega$ is the asset-wealth share of Chapter 14 and a rotation angle in Chapter 6, so the weight keeps the $w$ of §3. The library is `src/lib/finance/bayesPortfolio.ts` |
| $a$, $b$; $\boldsymbol{b} = (a, b)'$ | — | Intercept and slope of the predictive regression $r_{t+1} = a + b\,x_t + \sigma\varepsilon_{t+1}$ with $x_t = dp_t$ (Chapter 51), stacked in the Bayesian coefficient vector. Johannes, Korteweg & Polson write $\alpha$, $\beta$ (their eq. 1); here $\alpha$ is a pricing error and $\beta$ an exposure, and Part III already writes the predictive regression with $a$, $b$ |
| $k$; $r^e_{t \to t+k}$ | — | Investment horizon in months (Chapter 51), and the cumulative log excess return over it. With i.i.d. returns ($X = \mathbf{1}$), $r^e_{t \to t+k} \sim t_{\nu_T}(k\boldsymbol{b}_T, s_T^2k(1 + kV_T))$: the unknown mean is common to all $k$ months, so the variance per month rises with $k$, while the plug-in $N(k\boldsymbol{b}_T, ks_T^2)$ keeps $s_T^2$. Johannes, Korteweg & Polson write $T$; here $T$ is the sample size, and $k$ is the horizon of $R_{t \to t+k}$ in §3 |
| $(\boldsymbol{b}, \sigma^2)$ | — | The unknown parameters, always written out (Chapter 51): $p(r_{t+1} \mid \text{data}) = \int p(r_{t+1} \mid \boldsymbol{b}, \sigma^2)\,p(\boldsymbol{b}, \sigma^2 \mid \text{data})\,d\boldsymbol{b}\,d\sigma^2$. Johannes, Korteweg & Polson and the curriculum write $\theta$; here $\theta$ is the GMM parameter vector of Part VI and the cointegrating weight of Chapter 14 |
| $W_{t+k}$ | — | Wealth at $t+k$ per dollar invested at $t$ (Chapter 51), $W_{t+k} = e^{k r^f_t}(1 + w_t(e^{r^e_{t \to t+k}} - 1))$, the symbol of Johannes, Korteweg & Polson (eq. 9). It always carries its date, so it never reads as the GMM weighting matrix $W$; total wealth $W_t$ belongs to Chapter 14 only |
| $U(W)$ | — | Power utility of terminal wealth, $U(W) = W^{1-\gamma}/(1-\gamma)$, and $\log W$ at $\gamma = 1$ (Chapter 51), the symbol of Johannes, Korteweg & Polson (eq. 10). Always written with its argument, so it never reads as the value $U_t$ of Chapter 48; $\bar u$ is the realised mean–variance utility of Chapter 13 |
| $\gamma$ | — | Relative risk aversion of the investor (Chapter 51), $\gamma = 4$ in Table 1 of Johannes, Korteweg & Polson. Their $\gamma$ is the $\gamma$ of §3, so nothing changes |
| $\mathit{CE}$ | — | Certainty-equivalent yield (Chapter 51): the riskless return, in % a year, with the same realised utility as a strategy, $12\,(\operatorname{mean}((1 + R_{t+1})^{1-\gamma})^{1/(1-\gamma)} - 1)$ for the strategy's monthly return $1 + R_{t+1} = 1 + R^f_t + w_tR^e_{t+1}$, the definition of Johannes, Korteweg & Polson (Table 1), or $12\,(\bar R^f + \bar u)$ with mean–variance utility. Chapter 13's certainty-equivalent gain is a difference of two such mean–variance yields. Italic, as $\mathit{CSED}$, so it never reads as a product; not $K$, the log certainty equivalent of Chapter 48 |
| $\lambda_{\text{MN}}$ | — | Shape of the experience weights (Chapter 54): $0$ weighs every year since birth equally, $1$ makes the weights fall linearly with the lag, and Malmendier & Nagel (2011) estimate $1.466$. They write $\lambda$, here a risk premium; the subscript follows $\theta_{\text{EZ}}$ |
| $\omega_{it}(k)$, $\text{age}_{it}$ | — | Weight that person $i$, aged $\text{age}_{it}$ in year $t$, puts on the return of $k$ years before (Chapter 54): $\omega_{it}(k) = (\text{age}_{it} - k)^{\lambda_{\text{MN}}}/\sum_{j=1}^{\text{age}_{it}-1}(\text{age}_{it} - j)^{\lambda_{\text{MN}}}$ for $k = 1, \dots, \text{age}_{it} - 1$. Malmendier & Nagel (2011) write $w_{it}(k, \lambda) = ((\text{age}_{it} - k)/\text{age}_{it})^\lambda$ before normalising, the same weights; here $w$ is a portfolio weight. The curriculum's $w_t(k) \propto (t - k)^\lambda$ is this weight only when $t$ is the age. Always with its argument $(k)$, so it never reads as $\omega_j$ of Chapter 48 or the share $\omega$ of Chapter 14 |
| $\bar R^\omega_{it}$ | — | Experienced return of person $i$ in year $t$ (Chapter 54): $\bar R^\omega_{it} = \sum_k \omega_{it}(k)R_{t-k}$, the weighted mean of the annual real returns since birth, the current year excluded. Malmendier & Nagel (2011) write $A_{it}(\lambda)$; here $A_n$ is a bond-price intercept. The bar marks a mean over time, as in $\bar R_i$, and the superscript names its weights |
| $y_t$; $\hat y_{t+h\mid t}$, $\hat y^i_{t+h\mid t}$ | — | The variable forecast in Chapter 54, a rate in percent, and the consensus forecast and forecaster $i$'s forecast of it, made in quarter $t$ for quarter $t + h$. Bordalo et al. (2020) write $x_t$ and $x_{t+h\mid t}$, the curriculum $F_t x_{t+h}$; here $x_t$ is a predictor and $F_t$ a forward price. The hat and the conditioning date after $\mid$ follow $\hat\mu_{t\mid t-1}$ of the Kalman filter. A bond yield always carries its maturity, $y^{(n)}_t$ |
| $\mathit{FR}_{t,h}$, $\mathit{FR}^i_{t,h}$ | — | Forecast revision of the consensus and of forecaster $i$ (Chapter 54): $\mathit{FR}_{t,h} = \hat y_{t+h\mid t} - \hat y_{t+h\mid t-1}$. Bordalo et al.'s (2020) name, in italic letters as $\mathit{cw}_t$, so it never reads as a forward price $F$ times a return $R$ |
| $a^p$, $b^p$; $e_{t,t+h}$ | — | The CG regression (Chapter 54): $y_{t+h} - \hat y_{t+h\mid t} = a + b\,\mathit{FR}_{t,h} + e_{t,t+h}$ on consensus forecasts, with the intercept $a$ and slope $b$ of every regression here (§3, Chapter 51), and $a^p$, $b^p$ on individual forecasts pooled over forecasters; $b > 0$ is under-reaction and $b < 0$ over-reaction. The curriculum writes $a$, $b$, $e$. Bordalo et al. (2020) write $\beta_0$, $\beta_1$, $\beta^p_1$ and $\epsilon_{t,t+h}$; here $\beta$ is only an exposure. The $p$ marks pooling, never a power; $e_{t,t+h}$ always carries both dates, so it never reads as the residual vector $e$ of a Bayesian regression |
| $\theta_{\text{DE}}$ | — | Diagnostic parameter (Chapter 54): forecaster $i$'s diagnostic nowcast is $\hat y^{i,\text{DE}}_{t\mid t} = \hat y^i_{t\mid t} + \theta_{\text{DE}}(\hat y^i_{t\mid t} - \hat y^i_{t\mid t-1})$, so it moves $1 + \theta_{\text{DE}}$ times as far as the Kalman filter on news; $0$ is rational. Bordalo et al. (2020) write $\theta$, here the GMM parameter vector; the subscript follows $\theta_{\text{EZ}}$ |
| $\phi$, $u_t$, $\sigma_u$; $\tilde y^i_t$, $\varepsilon^i_t$, $\sigma_\varepsilon$ | — | The forecasting model of Chapter 54: $y_t = \phi y_{t-1} + u_t$, $u_t \sim N(0, \sigma_u^2)$, and forecaster $i$'s private signal $\tilde y^i_t = y_t + \varepsilon^i_t$, $\varepsilon^i_t \sim N(0, \sigma_\varepsilon^2)$, filtered with the steady-state gain $\mathcal{K} = \bar V/(\bar V + \sigma_\varepsilon^2)$. $\phi$, $u_t$ and $\sigma_u$ are those of the hidden mean $\mu_t$. Bordalo et al. (2020) write $\rho$, here the Campbell–Shiller constant; $s^i_t$, here $s$ is a state of the world; and $\Sigma$ for $\bar V$, here the covariance of returns. Their $\sigma_u$ and $\sigma_\epsilon$ stay, $\sigma_\varepsilon$ always with its subscript, so it never reads as a return volatility $\sigma$. The tilde marks a noisy copy of $y_t$ |

### Probability and statistics

| Symbol | Macro | Meaning |
|---|---|---|
| $\mathbb{P}$, $\mathbb{Q}$ | — | Real-world and risk-neutral probability measures |
| $\pi(s)$ | `\Prob` | Probability of state $s$. Use $\pi$, not $p$, which is a log price |
| $\Phi(\cdot)$, $\varphi(\cdot)$ | — | Standard normal CDF and PDF, always written with their argument. $N$ is a count, never the normal CDF |
| $\ell_k$ | — | $k$-th eigenvalue in principal components. Not $\lambda_k$, which is a risk premium |
| $Q$, $q_k$; $L$ | — | Eigendecomposition $\Sigma = QLQ'$ (Chapters 6 and 30): the orthonormal eigenvectors $q_k$ are the columns of $Q$, and $L$ is the diagonal matrix of the eigenvalues $\ell_k$. This $L$ always stands next to $Q$, so it never reads as the lag count $L$ of $\hat S$ or the entropy $L(X)$ |
| $\theta$, $\theta_0$, $\hat\theta$ | — | Parameter vector of a GMM estimator (Part VI), its true value and its estimate, with moments $g_T(\theta)$ and statistic $J = T\,g_T(\hat\theta)'\hat S^{-1}g_T(\hat\theta)$, compared with $\chi^2_{\dim g - \dim\theta}$ |
| $\operatorname{Var}$, $\operatorname{Cov}$, $\operatorname{corr}$ | — | Variance, covariance and correlation |

Conventions:
- Time runs in periods $t$. Monthly data is the default. Report means and volatilities annualised, in percent:
  multiply a monthly mean by 12 and a monthly volatility by $\sqrt{12}$. Say so in every readout.
- A random variable dated $t+1$ is not known at $t$. A quantity dated $t$, like $R^f_t$ or $x_t$, is known at
  $t$.
- Vectors are columns. $'$ is the transpose. $\mathbf{1}$ is a vector of ones.
- A symbol may be reused inside one chapter only if this table lists the reuse and the chapter says so in
  words where it first appears.

## 4. Colour semantics

Each quantity keeps the same colour in plots, in TeX, and in prose highlights. These are the **only** semantic
colours. For anything else, use the neutral palette. Every colour reaches at least 4.5:1 contrast against both
the page and the plot background in its theme.

| Role | Examples | Token | Macro | Dark theme | Light theme |
|---|---|---|---|---|---|
| Return | $R$, $r$, $R^e$, $rx^{(n)}$ | `--c-return` | `\Ret` | `#58C4DD` | `#1A6D8C` |
| Risk-free rate | $R^f$, $r^f$ | `--c-rf` | `\Rf` | `#FF862F` | `#A5500F` |
| Factor | $f_t$, $f_{k,t}$ | `--c-factor` | `\Factor` | `#B189C6` | `#7A4E94` |
| Stochastic discount factor | $M$, $m$ | `--c-sdf` | `\SDF` | `#F4D345` | `#7F6608` |
| Predictor / signal | $x_t$, $dp_t$ | `--c-signal` | `\Signal` | `#5CD0B3` | `#17705C` |
| Data (observed) | $\bar R^e_i$, a sample moment | `--c-data` | `\Data` | `#7C9BFF` | `#2F55C8` |
| Model (fitted) | $\hat\beta_i'\hat\lambda$, a fitted line | `--c-model` | `\Model` | `#F27BC4` | `#B02D7E` |
| Error / residual | $\alpha$, $\varepsilon$ | `--c-error` | `\Err` | `#FC6255` | `#C0392B` |
| Probability / density | $\pi(s)$, a density | `--c-prob` | `\Prob` | `#D7D7D7` (filled at 25% opacity) | `#555555` |

Data and model form a pair. Use them when the point of a plot is the fit, as in "average returns against
model-predicted returns": observed points in `--c-data`, the fitted line or points in `--c-model`, and the gaps
between them in `--c-error`. When a plot shows one kind of quantity, colour it by what it is (a return is
`--c-return`), not by where it came from.

Interface colours are for chrome only (links, focus rings, buttons, callouts, quiz feedback). They never mark
a quantity in a plot or formula:

| Token | Use | Value |
|---|---|---|
| `--ui-accent` | Links, focus rings, active controls | same as `--c-return` |
| `--ui-highlight` | Eyebrows, Part numerals, key callouts | same as `--c-sdf` |
| `--ui-good` | Right answers, gains in readouts (`.good`) | `#83C167` / `#36702A` |
| `--ui-bad` | Wrong answers, losses in readouts (`.bad`) | same as `--c-error` |

Always pair `.good` and `.bad` with a sign or a word ("+2.1%", "rejected") so colour is never the only cue.

Neutral palette: background `#0F1117` (dark) / `#FAFAF7` (light), text `#E8E6E3` / `#1A1A1A`, axes in the text colour
at 45–50% opacity and grid lines at 8–10%. All tokens live in `src/styles/theme.css`, and Mafs's named
colours map onto the semantic ones there.

In TeX, use the KaTeX macros from `src/lib/katexMacros.ts`. Don't use raw `\color{}`:

```tex
\Ret{R^e_{i,t+1}}, \Rf{R^f_t}, \Factor{f_t}, \SDF{M_{t+1}}, \Signal{dp_t}, \Data{\bar R^e_i}, \Model{\hat\beta_i'\hat\lambda}, \Err{\alpha_i}, \Prob{\pi(s)}
```

Colour a term only where it helps the reader match the formula to a plot. A formula where every symbol is
coloured is just as hard to read as one with no colour at all.

## 5. Widgets

- **Every widget works without explanation.** Label the axes with units, and show the current value next to
  every slider.
- **Real data where it exists.** A widget that shows a historical fact loads the JSON built by the data
  pipeline through its typed loader, never a hand-copied number. Its caption names the dataset ID from
  `docs/DATA.md` and the sample period.
- **Simulated widgets start at the default example**, unless the chapter's point needs something else:
  monthly data; a market excess return with mean 0.5% (6% a year) and volatility 4.5% (about 16% a year);
  $R^f = 0.25\%$ (3% a year); $T = 600$ months, $N = 25$ test assets, $K = 3$ factors; $\gamma = 5$ and
  $\delta = 0.99$ a year; an AR(1) predictor with $\phi = 0.98$ a month.
- **Widgets compute; they don't hard-code answers.** All math (estimators, test statistics, model moments)
  comes from `src/lib/`, which is unit-tested. Never re-implement a formula inside a component.
- **Sliders have sensible ranges:** $T \in [60, 1200]$ months; $N \in [2, 100]$; $K \in [1, 6]$;
  $\gamma \in [0, 50]$; $\delta \in [0.9, 1]$; $\phi \in [0, 0.999]$; correlations in $[-0.99, 0.99]$.
- **Randomness is seeded.** Simulations use `src/lib/math/rng.ts`, take a seed and offer a "re-roll" button,
  so a figure the text describes looks the same on every load.
- **Motion has a purpose.** Animate a transition only when the change between states is the thing to learn,
  like a sampling distribution narrowing as $T$ grows. Respect `prefers-reduced-motion`.
- **Build on the shared parts.** Use `PlotFrame` (axes at the plot edges, `Label` for text) and `WidgetFrame`
  (title, plot, controls, readout, caption), the shared `Slider`, `Segmented`, `Select` and `Button` controls,
  and `useTweened` from `animation.ts`. Colour with the CSS variables in §4, never with hex codes.
- **Accessibility:** colour is never the only cue (also use line style, marker shape or a label), widgets work
  by keyboard, each figure has an `aria-label` that summarises what it shows, and touch targets are at least
  44px.
- **Phone layout:** every widget works at 360px width. Stack the controls below the plot instead of beside it.
- **Performance:** load widgets with `client:visible`, and lazy-load heavy libraries only in the chapters that
  use them.

### Writing widgets into a chapter

```mdx
import SamplingErrorMean from '../../components/plots/SamplingErrorMean';
import Callout from '../../components/ui/Callout.astro';
import { Quiz, NumericQuiz } from '../../components/ui/Quiz';

<SamplingErrorMean client:visible initialT={600} title="How precise is the equity premium?" />

<p class="try-this"><strong>Try this:</strong> cut the sample to 10 years...</p>

<Callout type="key">The one idea to remember.</Callout>
```

- Put a short "Try this" prompt after each widget, telling the reader what to do with it.
- In MDX, write a literal dollar sign as `\$`, because `$…$` is math. Never write `\$` inside math.

## 6. Quizzes

- Mostly multiple choice. Use a numeric answer with a tolerance when computing something is the point.
- Each question tests one idea from the chapter. Avoid trick questions.
- Every answer, right or wrong, shows a 1–3 sentence explanation.

## 7. References

End each chapter with a short **Further reading** list of the papers and book chapters it builds on, in the
short form used by `docs/CURRICULUM.md` (for example Campbell (2018), Ch. 1; Cochrane (2005), Ch. 12; Fama and
MacBeth (1973)). Cite every paper whose result the chapter shows.
