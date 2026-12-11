# TASK-181 outcome: chapter 45 drops the reference to the curriculum

## Acceptance

- [x] The word "curriculum" no longer appears in that sentence.
  Evidence: the sentence now reads "Other texts write $W$, $A$ and $B$ for $Q$, $\mathcal{A}$ and $\mathcal{B}$; we avoid
  those letters because $W$ is the GMM weighting matrix, $A$ the VAR matrix of Chapter 5 and $B$ a beta matrix."
  `grep -ci curriculum` on the chapter file prints 0.
- [x] `npm test` and `npm run build` pass; screenshots and clickthrough pass for chapter 45.
  Evidence: `npm ci`, `npm test` (`Tests 1220 passed (1220)`), `npm run build` (0 errors),
  `npm run screenshots -- 45-spanned-and-unspanned-factors` (four images, both themes, desktop and phone) and
  `npm run clickthrough -- 45-spanned-and-unspanned-factors` (7 actions at 1280px, 7 at 360px) all exit 0.

All jobs ran on the MacBook (small work; no real data).
