# TASK-183 outcome: SpanningBootstrap readout labels

## Acceptance

- [x] The two rows exist and no file names the old label.
  Evidence: `SpanningBootstrap.tsx` now has the rows "Null samples" (the count) and "Seed". `grep -rn "Samples, seed"`
  finds no hit in `SpanningBootstrap.tsx`, in any test or in any chapter. The same label remains in four other widgets
  (`OmittedFactorBias`, `StambaughBias`, `ConfidenceSet`, `ShankenCorrection`); the spec limits the change to
  SpanningBootstrap.
- [x] `npm test` and `npm run build` pass; screenshots and clickthrough pass for chapter 45.
  Evidence: `npm ci`, `npm test` (104 files, 1228 tests), `npm run build` (49 pages),
  `npm run screenshots -- 45-spanned-and-unspanned-factors` (four images, both themes, desktop and phone) and
  `npm run clickthrough -- 45-spanned-and-unspanned-factors` (7 actions at 1280px, 7 at 360px) all exit 0.

All jobs ran on the MacBook (small work; no real data).
