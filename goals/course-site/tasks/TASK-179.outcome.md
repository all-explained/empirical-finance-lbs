# TASK-179 outcome: Part XII fix, link the chain of chapters 42 to 46

## Acceptance

- [x] Every listed mention of an existing chapter is a working link.
  Evidence: the five places now link in the form `[Chapter NN](/empirical-finance-lbs/chapters/NN-slug/)`:
  Chapter 42's Next up links Chapter 43, Chapter 43's links Chapter 44, Chapter 44's links Chapter 45, Chapter 45's
  links Chapter 46, and Chapter 46's "Part XII in three lines" links Chapters 43, 44 and 45. In the built `dist/`,
  each of these `href`s points to a page that exists (`dist/chapters/<slug>/index.html`). Chapter 46's mention of
  Chapter 47, *Entropy bounds*, stays plain text, as the spec asks.
- [x] `npm test` and `npm run build` pass; screenshots and clickthrough pass for chapters 42 to 46.
  Evidence: `npm ci` exits 0. `npm test`: 102 files, 1,213 tests passed. `npm run build` exits 0; `astro check`
  reports "Result (289 files): 0 errors, 0 warnings, 1 hint", and 47 pages are built. `npm run screenshots -- <slug>`
  and `npm run clickthrough -- <slug>` exit 0 for each of the five chapters: 20 screenshots and 10 widgets clicked at
  1280px and 360px. I inspected the changed paragraphs in the screenshots (Chapter 42, light desktop; Chapter 46,
  dark phone): the links render in the link colour and wrap cleanly.

## Summary

What: the Next up lines of Chapters 42 to 45 named the next chapter by its title in quotes or italics. Each now
opens with `[Chapter NN](...)`, followed by the italic title, as Chapter 41's Next up does. In Chapter 46's "Part XII in
three lines", *Pricing the term structure with linear regressions* became `[Chapter 44](...)`, beside the existing
`[Chapter 43](...)` link, and *Spanned and unspanned factors* became `[Chapter 45](...)`. The bold labels of that list
already name each topic, so the list keeps chapter numbers only.

Deviations: none. No other prose changed.

Where jobs ran: everything on the MacBook (install, unit tests, static build, screenshots and clickthrough). Nothing
reads CRSP, option or tick data.

Verified revision: the commit that adds this file. Proposed follow-ups: none.
