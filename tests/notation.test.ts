import katex from 'katex';
import { describe, expect, it } from 'vitest';
import guide from '../docs/STYLE_GUIDE.md?raw';
import { colourMacros, katexMacros, katexOptions, typographyMacros } from '../src/lib/katexMacros';

/** Macros named in the "Macro" column (the second) of the §3 notation tables. */
function notationMacros(): Set<string> {
  const section = guide.slice(guide.indexOf('## 3. Notation'), guide.indexOf('## 4. Colour'));
  const names = new Set<string>();
  for (const line of section.split('\n')) {
    if (!line.startsWith('|')) continue;
    for (const m of (line.split('|')[2] ?? '').matchAll(/\\[A-Za-z]+/g)) names.add(m[0]);
  }
  return names;
}

const render = (tex: string) => katex.renderToString(tex, { ...katexOptions, displayMode: true, throwOnError: true });

describe('notation table vs KaTeX macros', () => {
  const named = notationMacros();

  it('finds macros in the notation table', () => {
    expect(named.size).toBeGreaterThan(0);
  });

  it('every macro the notation table names is defined', () => {
    expect([...named].filter((m) => !(m in katexMacros))).toEqual([]);
  });

  it('every defined macro appears in the notation table', () => {
    expect(Object.keys(katexMacros).filter((m) => !named.has(m))).toEqual([]);
  });

  it('every colour macro renders with its colour class', () => {
    for (const [name, body] of Object.entries(colourMacros)) {
      const cls = body.match(/\\htmlClass\{([\w-]+)\}/)?.[1];
      expect(cls, name).toBeDefined();
      expect(render(`${name}{x}`)).toContain(cls);
    }
  });
});

describe('typography macros', () => {
  it('sets vectors and matrices in bold, Latin and Greek alike', () => {
    for (const tex of ['\\vv{x}', '\\vv{\\beta}', '\\mm{X}', '\\mm{\\Sigma}']) expect(render(tex)).toMatch(/boldsymbol|mathbf/);
    expect(render('x')).not.toMatch(/boldsymbol|mathbf/);
  });

  it('composes bold with colour, the colour outside', () => {
    const html = render('\\Ret{\\vv{R}^e_t}');
    expect(html).toContain('c-return');
    expect(html).toContain('boldsymbol');
  });

  it('writes a dimension under a symbol in the muted dims class', () => {
    expect(render('\\dims{\\mm{X}}{T \\times K}')).toContain('dims');
  });

  it('numbers an equation and gives it an anchor', () => {
    const html = render('a = b \\eqtag{3.4}');
    expect(html).toContain('id="eq3.4"');
    expect(html).toContain('class="tag"');
  });

  it('draws a labelled brace above or below', () => {
    expect(render('\\Ret{\\undernote{r_{t+1}}{log return}}')).toContain('log return');
    expect(render('\\overnote{\\rho^k}{weight}')).toContain('weight');
  });

  it('keeps the two macro families apart', () => {
    expect(Object.keys(typographyMacros).filter((m) => m in colourMacros)).toEqual([]);
    expect(Object.values(typographyMacros).some((body) => /\\htmlClass\{c-/.test(body))).toBe(false);
  });
});
