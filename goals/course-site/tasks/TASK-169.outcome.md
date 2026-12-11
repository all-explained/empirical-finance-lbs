# TASK-169 outcome: style guide k and tp rows

## Acceptance

- [x] Both rows say what is described above.
  Evidence: in `docs/STYLE_GUIDE.md` §3, Bonds block, the $\mathit{par}^{(n)}_t$ row now ends "$k$ is the number of
  coupon dates a year (Chapter 40), local to that section; elsewhere $k$ is a horizon or an index", the spec's
  sentence word for word. The row for the undated $\mathit{tp}^{(n)}$ (with $\mathit{tp}_t$) now says "Chapter 40
  introduces the undated $\mathit{tp}^{(n)}$ in the expectations hypothesis, a constant premium per maturity, before
  the seeded world of Chapter 41." Both match the chapter: `40-yields-forwards-and-bond-returns.mdx` defines $k$ in
  the par-yield section (lines 138–151) and writes the hypothesis with the constant $\mathit{tp}^{(n)}$ (line 229).
- [x] `npm test` passes (it checks the style-guide notation against the KaTeX macros) and `npm run build` passes.
  Evidence: `npm ci` exits 0; `npm test` exits 0 with 92 files and 1070 tests, including `tests/notation.test.ts`
  (4 tests); `npm run build` exits 0, `astro check` reports 0 errors and 0 warnings, and the build writes 43 pages.

## Summary

Two sentences added to two rows of the Bonds block in `docs/STYLE_GUIDE.md` §3. No new symbol, macro or colour, and
no chapter changed. The $\mathit{tp}^{(n)}$ sentence sits after the row's distinction between the constant
$\mathit{tp}^{(n)}$, the moving $\mathit{tp}_t$ and the full $\mathit{tp}^{(n)}_t$, and before the Campbell & Shiller note, so the row reads from
definition to origin to clash.

Deviations: none. Everything ran on the MacBook (docs edit, unit tests and the static build). Verified revision: the
commit that adds this file. Proposed follow-ups: none.
