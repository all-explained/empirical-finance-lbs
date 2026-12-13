import { Diagram, type DiagramLabel } from './Diagram';

const N = 7;
const L = 2;
const CELL = 28;
const X0 = 70;
const Y0 = 14;

const box = (first: number, dashed: boolean) => (
  <rect key={`b${first}`} x={X0 + (first - 1) * CELL} y={Y0 + (first - 1) * CELL} width={(L + 1) * CELL} height={(L + 1) * CELL}
    style={{ fill: 'none', stroke: 'var(--c-model)', strokeWidth: 2.5, strokeDasharray: dashed ? '6 4' : undefined }} />
);

/**
 * Chapter 4: why the Bartlett weights keep the Newey–West variance positive, drawn with L = 2 and T = 7. The square
 * of a sum of L + 1 neighbours, G_t G_t', fills an (L + 1) × (L + 1) block on the diagonal of the grid of pairs; one
 * block per t slides down the diagonal. Each cell shows how many blocks cover it: L + 1 − j for a cell j rows off the
 * diagonal, which is (L + 1) times the Bartlett weight. Values outside the sample count as zero, so the edges are
 * covered as often as the middle. Static: no client directive.
 */
export default function SlidingBlocks() {
  const cells = [];
  const labels: DiagramLabel[] = [];
  for (let t = 1; t <= N; t++) {
    for (let s = 1; s <= N; s++) {
      const count = Math.max(L + 1 - Math.abs(t - s), 0);
      const x = X0 + (s - 1) * CELL;
      const y = Y0 + (t - 1) * CELL;
      cells.push(
        <rect key={`${t}-${s}`} x={x} y={y} width={CELL} height={CELL}
          style={{ fill: 'var(--c-model)', fillOpacity: 0.16 * count, stroke: 'var(--grid)', strokeWidth: 1 }} />,
      );
      if (count > 0) labels.push({ x: x + CELL / 2, y: y + CELL / 2, tex: String(count) });
    }
  }
  labels.push(
    { x: X0 + N * CELL + 10, y: Y0 + 2.5 * CELL, tex: '\\vv{G}_4\\vv{G}_4\'', anchor: 'e', color: 'var(--c-model)' },
    { x: X0 + N * CELL + 10, y: Y0 + 4.5 * CELL, tex: '\\vv{G}_5\\vv{G}_5\'', anchor: 'e', color: 'var(--c-model)' },
  );
  return (
    <Diagram
      title="Blocks sliding down the diagonal"
      ariaLabel="A 7 by 7 grid of pairs of rows. Two 3 by 3 blocks on the diagonal are outlined, one solid covering rows 2 to 4 and one dashed covering rows 3 to 5. Each cell shows how many such blocks cover it: 3 on the diagonal, 2 one step off it, 1 two steps off it, and none beyond."
      caption="Drawn with $L = 2$. The solid block is $\vv{G}_4\vv{G}_4'$, with $\vv{G}_4 = \hat{\vv{g}}_4 + \hat{\vv{g}}_3 + \hat{\vv{g}}_2$; the dashed one is $\vv{G}_5\vv{G}_5'$, one step further down. With one block for every $t$, a cell $j$ rows off the diagonal is covered $L + 1 - j$ times, which is $(L + 1)\,w_j$."
      width={360}
      height={225}
      labels={labels}
    >
      {cells}
      {box(2, false)}
      {box(3, true)}
    </Diagram>
  );
}
