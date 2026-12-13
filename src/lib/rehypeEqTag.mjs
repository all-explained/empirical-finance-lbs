/**
 * A numbered display equation (\eqtag, \tag) must never draw its number over the formula.
 * KaTeX puts the number in a <span class="tag"> that is absolutely positioned at the right of
 * the container, so a formula wider than its container runs under it. This step wraps the rest
 * of the formula in <span class="eq-body">, so CSS (src/styles/global.css) can lay out body and
 * number side by side and move the number below the body when both do not fit on one line.
 * Runs after rehype-katex on MDX math; <Step> applies wrapEqBody to its own KaTeX output.
 */

const hasClass = (node, name) =>
  node?.type === 'element' && [].concat(node.properties?.className ?? []).includes(name);

/** Wrap, in place, the body of every .katex-html that has a .tag child (the equation number). */
export function wrapEqBody(tree) {
  const visit = (node) => {
    if (!node.children) return;
    if (hasClass(node, 'katex-html') && node.children.some((c) => hasClass(c, 'tag')) && !node.children.some((c) => hasClass(c, 'eq-body'))) {
      const body = node.children.filter((c) => !hasClass(c, 'tag'));
      const tags = node.children.filter((c) => hasClass(c, 'tag'));
      node.children = [{ type: 'element', tagName: 'span', properties: { className: ['eq-body'] }, children: body }, ...tags];
      return;
    }
    node.children.forEach(visit);
  };
  visit(tree);
  return tree;
}

export default function rehypeEqTag() {
  return (tree) => wrapEqBody(tree);
}
