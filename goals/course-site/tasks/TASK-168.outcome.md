# TASK-168 outcome: link the next chapter in chapters 40, 41 and 42

## Acceptance

- [x] Each of those mentions is a working link or, for Chapter 43, italic plain text.
  Evidence: in the build, Chapter 40's Next up reads `<a href="/empirical-finance-lbs/chapters/41-testing-the-expectations-hypothesis/">Chapter 41</a>, <em>Testing the expectations hypothesis</em>`;
  Chapter 41's reads `<a href="/empirical-finance-lbs/chapters/42-level-slope-curvature-and-bond-risk-premia/">Chapter 42</a>, <em>Level, slope, curvature and bond risk premia</em>`;
  Chapter 42's prerequisite Callout reads `<a href="/empirical-finance-lbs/chapters/41-testing-the-expectations-hypothesis/">Chapter 41</a>, <em>Testing the expectations hypothesis</em>`;
  and Chapter 42's Next up reads `<em>Affine term structure models</em>` with no link. A Playwright check on
  `astro preview` clicked each of the three links in both themes at 1280px and 375px: each loaded its target with
  status 200 and the target chapter's title as `h1`. The Chapter 43 paragraph has no chapter link in any of the
  four views.
- [x] `npm test` and `npm run build` pass; screenshots and clickthrough pass for chapters 40, 41 and 42.
  Evidence: `npm ci` then `npm test`: 92 files, 1070 tests passed. `npm run build`: `astro check` reports 0 errors;
  43 pages built. `npm run screenshots -- <slug>` and `npm run clickthrough -- <slug>` each exit 0 for
  `40-yields-forwards-and-bond-returns`, `41-testing-the-expectations-hypothesis` and
  `42-level-slope-curvature-and-bond-risk-premia`. I inspected crops of the four changed passages in dark and
  light themes at desktop and phone sizes: the links and italic titles render and wrap cleanly.

## Summary

Chapters 40 and 41 now link the next chapter in Next up by number, followed by its italic title, in the form
Chapter 39 uses for Chapter 40. Chapter 42 links Chapter 41 the same way in its prerequisite Callout, and names
Chapter 43 as *Affine term structure models* in italic plain text, because that chapter is not on the site yet.
Only these four mentions changed; no other prose was touched.

Deviations: none. Verified revision: the commit that adds this file, rebased on `origin/main`. Everything ran on the
MacBook: unit tests, the static build, screenshots and clickthrough on the built site (no real data).

Proposed follow-ups:

- Chapter 42's Callout title reads "What you need from Chapters 6 and 40", but its frontmatter lists
  `prerequisites: [6, 41]` and the Callout covers Chapters 6, 40 and 41. The title and the prerequisites should
  agree. This is prose outside this task's scope.
- When Chapter 43 is on the site, turn the italic *Affine term structure models* in Chapter 42's Next up into a
  link of the same form.
