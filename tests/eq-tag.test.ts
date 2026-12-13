import { fromHtml } from 'hast-util-from-html';
import { toHtml } from 'hast-util-to-html';
import katex from 'katex';
import { describe, expect, it } from 'vitest';
import { katexOptions } from '../src/lib/katexMacros';
import { wrapEqBody } from '../src/lib/rehypeEqTag.mjs';

const wrapped = (tex: string) => {
  const html = toHtml(wrapEqBody(fromHtml(katex.renderToString(tex, { ...katexOptions, displayMode: true }), { fragment: true })));
  return fromHtml(html, { fragment: true });
};
const byClass = (node: any, name: string): any[] => [
  ...([].concat(node.properties?.className ?? []).includes(name as never) ? [node] : []),
  ...(node.children ?? []).flatMap((c: any) => byClass(c, name)),
];

describe('wrapEqBody', () => {
  it('puts the formula of a numbered display in one .eq-body before the .tag', () => {
    const [html] = byClass(wrapped('a = b + c \\eqtag{3.4}'), 'katex-html');
    const classes = html.children.map((c: any) => c.properties.className.join(' '));
    expect(classes).toEqual(['eq-body', 'tag']);
    expect(byClass(html.children[0], 'base').length).toBeGreaterThan(1);
    expect(byClass(html.children[1], 'base')).toEqual([]);
    expect(toHtml(html.children[1])).toContain('id="eq3.4"');
  });

  it('leaves a display without a number and inline math unchanged', () => {
    for (const displayMode of [true, false]) {
      const html = katex.renderToString('a = b + c', { ...katexOptions, displayMode });
      expect(toHtml(wrapEqBody(fromHtml(html, { fragment: true })))).toBe(toHtml(fromHtml(html, { fragment: true })));
    }
  });

  it('wraps once when run twice', () => {
    const tree = wrapEqBody(wrapped('a = b \\eqtag{1.1}'));
    expect(byClass(tree, 'eq-body')).toHaveLength(1);
  });
});
