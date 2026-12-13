import { describe, expect, it } from 'vitest';
import { inlineTexHtml } from './inlineTex';

describe('inline TeX for step justifications', () => {
  it('renders math with the course macros and escapes text', () => {
    const html = inlineTexHtml('divide by $\\Ret{T}$ & keep <b>');
    expect(html).toContain('c-return');
    expect(html).toContain('&amp; keep &lt;b&gt;');
  });

  it('links equation numbers to their anchors, outside math only', () => {
    expect(inlineTexHtml('from (3.2) and (10.14)')).toBe('from <a href="#eq3.2">(3.2)</a> and <a href="#eq10.14">(10.14)</a>');
    expect(inlineTexHtml('$f(3.2)$')).not.toContain('href');
    expect(inlineTexHtml('for (a) and (2)')).toBe('for (a) and (2)');
    expect(inlineTexHtml('at (0.95) or (1.05)')).toBe('at (0.95) or (1.05)');
    expect(inlineTexHtml('title with (3.2)', false)).toBe('title with (3.2)');
  });

  it('keeps punctuation after math on the line of the math', () => {
    const html = inlineTexHtml('by $x$, then');
    expect(html).toMatch(/^by <span class="math-nobr"><span class="katex">.*<\/span>,<\/span> then$/);
    expect(inlineTexHtml('$x$')).toContain('katex');
  });

  it('keeps a literal dollar', () => {
    expect(inlineTexHtml('pay \\$5')).toBe('pay $5');
  });
});
