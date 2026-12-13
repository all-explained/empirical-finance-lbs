/**
 * Checks one chapter's MDX source against the chapter standard of docs/STYLE_GUIDE.md (§2, §3, §6, §8).
 * Pure text checks, no build: tests/chapter-standard.test.ts enforces them for chapters whose frontmatter says
 * `standard: true`, and `npm run standard` reports them for every chapter.
 */

export const SECTIONS = ['Hook', 'Intuition', 'Formalisation', 'Playground', 'Worked example', 'Recap & next up'];
/** Words of prose outside derivations, the worked example and the symbol table, and words in all. */
export const PROSE_WORDS = 3000;
export const TOTAL_WORDS = 4500;

const WORD = /[A-Za-z][A-Za-z'’-]*|\d[\d,.]*\d|\d/g;

function frontmatter(source) {
  const block = /^---\n([\s\S]*?)\n---/.exec(source)?.[1] ?? '';
  const field = (name) => new RegExp(`^${name}:\\s*(.+)$`, 'm').exec(block)?.[1].trim();
  return { chapter: Number(field('chapter')), standard: field('standard') === 'true' };
}

/** Index of the ">" that ends the tag opening at `from`. Attribute strings may hold "<" and ">" (TeX), so skip
 * over quoted strings and braces. */
function tagEnd(source, from) {
  let depth = 0;
  let quote = '';
  for (let i = from + 1; i < source.length; i++) {
    const ch = source[i];
    if (quote) {
      if (ch === quote) quote = '';
    } else if (ch === '"' || (ch === "'" && depth > 0)) quote = ch;
    else if (ch === '{') depth++;
    else if (ch === '}') depth--;
    else if (ch === '>' && depth === 0) return i;
  }
  return source.length - 1;
}

/** Every <Name ...>...</Name> block, or self-closing <Name ... />, with its attributes and body. */
function blocks(source, name) {
  const found = [];
  const open = new RegExp(`<${name}(?=[\\s>/])`, 'g');
  for (let m; (m = open.exec(source));) {
    const end = tagEnd(source, m.index);
    const attributes = source.slice(m.index, end + 1);
    if (attributes.endsWith('/>')) {
      found.push({ start: m.index, end: end + 1, attributes, body: '' });
      continue;
    }
    const close = source.indexOf(`</${name}>`, end);
    const stop = close < 0 ? source.length : close;
    found.push({ start: m.index, end: close < 0 ? source.length : close + name.length + 3, attributes, body: source.slice(end + 1, stop) });
  }
  return found;
}

/** Remove every self-closing component, such as <SquaresLab client:visible /> or a <MatrixShapes … />. */
function withoutSelfClosing(source) {
  let out = source;
  const starts = [...source.matchAll(/<[A-Z]/g)].map((m) => m.index).reverse();
  for (const start of starts) {
    const end = tagEnd(out, start);
    if (out.slice(start, end + 1).endsWith('/>')) out = out.slice(0, start) + out.slice(end + 1);
  }
  return out;
}

const attribute = (tag, name) => new RegExp(`\\b${name}="([^"]*)"`).exec(tag)?.[1];

function words(text) {
  const plain = text
    .replace(/\$\$[\s\S]*?\$\$/g, ' ')
    .replace(/\\\$/g, ' ')
    .replace(/\$[^$\n]*\$/g, ' ')
    .replace(/<[^>]*>/g, ' ')
    .replace(/\]\([^)]*\)/g, ' ');
  return (plain.match(WORD) ?? []).length;
}

/** Text of the why attributes of every Step in a block, plus its prose between the steps. */
function blockWords(block) {
  const reasons = blocks(block.body, 'Step').map((s) => attribute(s.attributes, 'why') ?? '').join(' ');
  const title = attribute(block.attributes, 'title') ?? '';
  let rest = block.body;
  for (const s of blocks(block.body, 'Step').reverse()) rest = rest.slice(0, s.start) + rest.slice(s.end);
  return words(`${title} ${reasons} ${rest}`);
}

function section(source, tag) {
  const start = source.indexOf(`<span class="section-tag">${tag}</span>`);
  if (start < 0) return '';
  const next = source.indexOf('<span class="section-tag">', start + 1);
  return source.slice(start, next < 0 ? source.length : next);
}

/**
 * Returns the chapter number, its `standard` flag, one entry per check ({ ok, detail }) and word counts.
 */
export function checkChapter(source) {
  const meta = frontmatter(source);
  const body = source.replace(/^---\n[\s\S]*?\n---/, '');
  /** @type {Record<string, { ok: boolean, detail: string }>} */
  const checks = {};
  const check = (name, ok, detail = '') => { checks[name] = { ok, detail: ok ? '' : detail }; };

  const quizzes = (body.match(/<(?:Numeric)?Quiz\b/g) ?? []).length;
  check('no quizzes', quizzes === 0 && !/components\/ui\/Quiz/.test(body), `${quizzes} <Quiz> or <NumericQuiz>`);

  const tags = [...body.matchAll(/^## <span class="section-tag">([^<]+)<\/span>/gm)].map((m) => m[1]);
  check('section order', tags.join('|') === SECTIONS.join('|'), `found: ${tags.join(', ') || 'none'}`);

  const worked = blocks(section(body, 'Worked example'), 'WorkedExample');
  const workedSteps = worked.reduce((n, w) => n + blocks(w.body, 'Step').length, 0);
  check('worked example', worked.length === 1 && workedSteps >= 3, `${worked.length} <WorkedExample> with ${workedSteps} steps`);

  const derivations = blocks(body, 'Derivation');
  const empty = derivations.filter((d) => blocks(d.body, 'Step').length === 0).length;
  check('derivations', derivations.length > 0 && empty === 0, `${derivations.length} <Derivation>, ${empty} without steps`);

  const steps = blocks(body, 'Step');
  const unexplained = steps.filter((s) => !(attribute(s.attributes, 'why') ?? '').trim()).length;
  check('every step has a reason', unexplained === 0, `${unexplained} <Step> without why`);

  const formalisation = section(body, 'Formalisation');
  const firstTable = formalisation.indexOf('<SymbolTable>');
  const firstMath = formalisation.search(/\$\$|^### /m);
  check('symbol table', firstTable >= 0 && (firstMath < 0 || firstTable < firstMath), 'no <SymbolTable> before the first display or subsection of the Formalisation');

  const handBold = (body.match(/\\(?:mathbf|boldsymbol)\{(?!1\}\\\{)/g) ?? []).length;
  check('bold by macro', handBold === 0, `${handBold} \\mathbf or \\boldsymbol typed by hand; use \\vv or \\mm`);

  const defined = [...body.matchAll(/\\eqtag\{([^}]+)\}/g)].map((m) => m[1]);
  const duplicates = defined.filter((tag, i) => defined.indexOf(tag) !== i);
  const foreign = defined.filter((tag) => !tag.startsWith(`${meta.chapter}.`));
  const links = [...body.matchAll(/\]\(#eq([^)]+)\)/g)].map((m) => m[1]);
  const reasonRefs = steps.flatMap((s) => [...(attribute(s.attributes, 'why') ?? '').replace(/\$[^$]*\$/g, '')
    .matchAll(/\(([1-9]\d?\.[1-9]\d?)\)/g)].map((m) => m[1]));
  const missing = [...new Set([...links, ...reasonRefs])].filter((tag) => !defined.includes(tag));
  check('equation numbers', duplicates.length === 0 && foreign.length === 0 && missing.length === 0,
    [duplicates.length && `duplicate ${duplicates.join(', ')}`, foreign.length && `not chapter ${meta.chapter}: ${foreign.join(', ')}`,
      missing.length && `referenced but never tagged: ${missing.join(', ')}`].filter(Boolean).join('; '));

  let prose = body.replace(/^import .*$/gm, '');
  const removed = [...blocks(prose, 'Derivation'), ...blocks(prose, 'WorkedExample'), ...blocks(prose, 'SymbolTable')]
    .sort((p, q) => q.start - p.start);
  for (const b of removed) prose = prose.slice(0, b.start) + prose.slice(b.end);
  prose = withoutSelfClosing(prose);
  const count = {
    prose: words(prose),
    derivations: derivations.reduce((n, d) => n + blockWords(d), 0),
    worked: worked.reduce((n, w) => n + blockWords(w), 0),
  };
  count.total = count.prose + count.derivations + count.worked;
  check('length', count.prose <= PROSE_WORDS && count.total <= TOTAL_WORDS,
    `${count.prose} words of prose (at most ${PROSE_WORDS}) and ${count.total} in all (at most ${TOTAL_WORDS}): split the chapter`);

  return { ...meta, checks, words: count, passes: Object.values(checks).every((c) => c.ok) };
}
