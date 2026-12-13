import { readFileSync, readdirSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { parts } from '../src/data/curriculum';
import { courseNavGroups } from '../src/lib/pane';

// Published chapters, as the content collection sees them: number -> id (the file name without .mdx).
const published = new Map(
  readdirSync(new URL('../src/content/chapters/', import.meta.url))
    .filter((name) => name.endsWith('.mdx'))
    .map((name) => [Number(name.slice(0, 2)), name.replace(/\.mdx$/, '')]),
);

describe('courseNavGroups', () => {
  const groups = courseNavGroups(parts, published, 20);

  it('lists every chapter once, grouped by Part in curriculum order', () => {
    expect(groups.map((g) => g.roman)).toEqual(parts.map((p) => p.roman));
    for (const [i, group] of groups.entries()) {
      expect(group.title).toBe(parts[i].title);
      expect(group.chapters.map((ch) => ch.number)).toEqual(parts[i].chapters.map((ch) => ch.number));
    }
    const numbers = groups.flatMap((g) => g.chapters.map((ch) => ch.number));
    const planned = parts.flatMap((p) => p.chapters.map((ch) => ch.number));
    expect(numbers).toEqual(planned);
    expect(new Set(numbers).size).toBe(numbers.length);
  });

  it('marks only the current chapter and opens only its Part', () => {
    const current = groups.flatMap((g) => g.chapters).filter((ch) => ch.current);
    expect(current.map((ch) => ch.number)).toEqual([20]);
    expect(groups.filter((g) => g.open).map((g) => g.roman)).toEqual(['V']);
  });

  it('links published chapters and leaves the rest unlinked', () => {
    const some = new Map([[1, '01-returns']]);
    const chapters = courseNavGroups(parts, some).flatMap((g) => g.chapters);
    expect(chapters.find((ch) => ch.number === 1)?.id).toBe('01-returns');
    expect(chapters.filter((ch) => ch.id).length).toBe(1);
  });

  it('keeps every Part closed and nothing marked off a chapter page', () => {
    const home = courseNavGroups(parts, published);
    expect(home.some((g) => g.open)).toBe(false);
    expect(home.flatMap((g) => g.chapters).some((ch) => ch.current)).toBe(false);
  });
});

// The pane builds its list from `parts`; this guards against a second hard-coded copy.
it('builds the course pane from the curriculum, not from a copy', () => {
  const source = readFileSync(new URL('../src/components/layout/CourseNav.astro', import.meta.url), 'utf8');
  expect(source).toContain("from '../../data/curriculum'");
  expect(source).toContain('courseNavGroups(');
  for (const part of parts) expect(source).not.toContain(part.title);
});
