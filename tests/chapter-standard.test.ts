/**
 * The chapter standard (docs/STYLE_GUIDE.md §8). Every chapter whose frontmatter says `standard: true` must pass
 * every check of scripts/lib/chapterStandard.mjs; the others are only reported (`npm run standard`). To migrate a
 * chapter, rewrite it to the standard and set `standard: true`.
 */
import { readFileSync, readdirSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { checkChapter } from '../scripts/lib/chapterStandard.mjs';

const dir = new URL('../src/content/chapters/', import.meta.url);
const chapters = readdirSync(dir).filter((f) => f.endsWith('.mdx')).sort()
  .map((file) => ({ file, result: checkChapter(readFileSync(new URL(file, dir), 'utf8')) }));

const tag = (name: string) => `## <span class="section-tag">${name}</span> Title`;
const good = `---
title: "Test"
part: 1
chapter: 7
difficulty: 1
summary: "A test."
standard: true
---

import Derivation from '../../components/ui/Derivation.astro';

${tag('Hook')}

A question.

${tag('Intuition')}

<SomeWidget client:visible title="A <b> title" />

${tag('Formalisation')}

<SymbolTable>

| Symbol | Meaning | Size or units | Colour |
|---|---|---|---|
| $\\vv{x}$ | A vector | $K \\times 1$ | none |

</SymbolTable>

### A result

$$
\\hat{\\vv\\beta} = (\\mm{X}'\\mm{X})^{-1}\\mm{X}'\\vv{y} \\eqtag{7.1}
$$

See [(7.1)](#eq7.1). The indicator $\\mathbf{1}\\{x > 0\\}$ is allowed.

<Derivation title="Where (7.1) comes from">
<Step tex="a < b" why="by (7.1), since $x > 0$" />
</Derivation>

${tag('Playground')}

<p class="try-this">Try this.</p>

${tag('Worked example')}

<WorkedExample title="One sum">
<Step tex="1 + 1 = 2" why="add" />
<Step tex="2 + 2 = 4" why="add again" />
<Step tex="4 + 4 = 8" why="and again" />
</WorkedExample>

${tag('Recap & next up')}

- Done.
`;

describe('the checker', () => {
  it('passes a chapter that follows the standard', () => {
    const result = checkChapter(good);
    expect(result).toMatchObject({ chapter: 7, standard: true });
    expect(Object.entries(result.checks).filter(([, c]) => !c.ok)).toEqual([]);
    expect(result.words.derivations).toBeGreaterThan(0);
    expect(result.words.worked).toBeGreaterThan(0);
  });

  const broken: [string, string, string][] = [
    ['no quizzes', '- Done.', '- Done.\n\n<Quiz question="?" options={["a"]} answer={0} explanation="." />'],
    ['section order', tag('Worked example'), tag('Check yourself')],
    ['worked example', '<Step tex="4 + 4 = 8" why="and again" />\n', ''],
    ['derivations', '<Step tex="a < b" why="by (7.1), since $x > 0$" />', ''],
    ['every step has a reason', 'why="add again"', 'why=" "'],
    ['symbol table', '<SymbolTable>', '<Div>'],
    ['bold by macro', '$\\vv{x}$', '$\\mathbf{x}$'],
    ['equation numbers', '\\eqtag{7.1}', '\\eqtag{7.2}'],
    ['equation numbers', '(#eq7.1)', '(#eq7.1) and \\eqtag{3.1}'],
    ['length', 'A question.', 'word '.repeat(3001)],
  ];
  it.each(broken)('fails "%s" when the chapter breaks it', (name, from, to) => {
    const result = checkChapter(good.replace(from, to));
    expect(result.checks[name].ok, name).toBe(false);
    expect(result.passes).toBe(false);
  });

  it('reads the frontmatter flag, false when absent', () => {
    expect(checkChapter(good.replace('standard: true\n', '')).standard).toBe(false);
  });
});

describe('chapters marked standard: true', () => {
  const marked = chapters.filter((c) => c.result.standard);

  it('exist', () => {
    expect(marked.length).toBeGreaterThan(0);
  });

  it.each(marked.map((c) => [c.file, c.result] as const))('%s follows the standard', (_, result) => {
    expect(Object.entries(result.checks).filter(([, c]) => !c.ok).map(([name, c]) => `${name}: ${c.detail}`)).toEqual([]);
  });
});

it('reports every chapter without failing on unmigrated ones', () => {
  expect(chapters.length).toBeGreaterThan(60);
  for (const { file, result } of chapters) expect(result.chapter, file).toBe(Number(file.slice(0, 2)));
});
