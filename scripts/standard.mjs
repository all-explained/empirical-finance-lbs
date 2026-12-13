/**
 * Report, per chapter, whether it follows the chapter standard of docs/STYLE_GUIDE.md §8.
 * Chapters with `standard: true` in their frontmatter must pass every check (tests/chapter-standard.test.ts);
 * the others are listed with what is still missing, as a checklist for the rollout.
 *
 *   npm run standard            # every chapter, one line each
 *   npm run standard -- 03 10   # only chapters whose file name contains one of these
 */
import { readFileSync, readdirSync } from 'node:fs';
import { checkChapter } from './lib/chapterStandard.mjs';

const dir = 'src/content/chapters';
const filters = process.argv.slice(2);
const files = readdirSync(dir).filter((f) => f.endsWith('.mdx') && (!filters.length || filters.some((p) => f.includes(p)))).sort();
let failing = 0;
let migrated = 0;
for (const file of files) {
  const result = checkChapter(readFileSync(`${dir}/${file}`, 'utf8'));
  const missing = Object.entries(result.checks).filter(([, c]) => !c.ok).map(([name]) => name);
  const words = `${result.words.prose} prose + ${result.words.derivations} derivations + ${result.words.worked} worked = ${result.words.total} words`;
  const mark = result.passes ? '✓' : result.standard ? '✗' : '·';
  if (result.standard) migrated++;
  if (result.standard && !result.passes) failing++;
  console.log(`${mark} ${file.replace(/\.mdx$/, '')}${result.standard ? ' [standard]' : ''} · ${words}${missing.length ? ` · missing: ${missing.join(', ')}` : ''}`);
  if (result.standard) {
    for (const [name, c] of Object.entries(result.checks)) if (!c.ok) console.log(`    ${name}: ${c.detail}`);
  }
}
console.log(`\n${migrated} of ${files.length} chapters marked standard: true; ${failing} of them fail.`);
if (failing) process.exitCode = 1;
