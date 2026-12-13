import katex from 'katex';
import { katexOptions } from '../../lib/katexMacros';
import { splitMath } from './Tex';

const escapeHtml = (text: string) => text.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

/**
 * HTML for a short line of text with inline math, rendered at build time: "multiply by $T$, as in (3.2)".
 * `$…$` is math and `\$` a literal dollar, as in RichText. An equation number in parentheses, such as (3.2),
 * becomes a link to the equation that \eqtag{3.2} anchors on the same page. Only chapter.number with no leading
 * zero matches, so (0.95) or (1.05) stay plain text. Titles pass `links = false`: a link inside a toggle's
 * summary would steal the click that opens it.
 */
export function inlineTexHtml(source: string, links = true): string {
  const parts = splitMath(source);
  let html = '';
  parts.forEach((part, i) => {
    if (part.math) return;
    let text = part.text;
    const previous = parts[i - 1];
    // Keep punctuation right after math on the same line as the math, as rehypeMathPunctuation does in prose.
    const punctuation = previous?.math ? /^[,.;:!?)]+/.exec(text)?.[0] ?? '' : '';
    if (previous?.math) {
      html += `<span class="math-nobr">${katex.renderToString(previous.text, katexOptions)}${punctuation}</span>`;
      text = text.slice(punctuation.length);
    }
    const escaped = escapeHtml(text);
    html += links ? escaped.replace(/\(([1-9]\d?\.[1-9]\d?)\)/g, '<a href="#eq$1">($1)</a>') : escaped;
  });
  const last = parts.at(-1);
  if (last?.math) html += katex.renderToString(last.text, katexOptions);
  return html;
}
