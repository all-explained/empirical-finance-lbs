import { Diagram, type DiagramLabel } from './Diagram';

const N = 6;
const CELL = 30;
const X0 = 90;
const Y0 = 30;
const OPACITY = [0.6, 0.42, 0.3, 0.2, 0.13, 0.08];

/**
 * Chapter 4: the T × T grid of pairs (t, s) behind Var(Σ_t g_t), drawn with T = 6. Cells on one diagonal are the
 * same distance j = t − s apart; the diagonal j below the main one ends at the bottom edge, where its label Γ_j
 * sits, and the diagonal above it ends at the right edge, labelled Γ_j'. Static: no client directive.
 */
export default function LagDiagonals() {
  const cells = [];
  for (let t = 1; t <= N; t++) {
    for (let s = 1; s <= N; s++) {
      cells.push(
        <rect key={`${t}-${s}`} x={X0 + (s - 1) * CELL} y={Y0 + (t - 1) * CELL} width={CELL} height={CELL}
          style={{ fill: 'var(--c-error)', fillOpacity: OPACITY[Math.abs(t - s)], stroke: 'var(--grid)', strokeWidth: 1 }} />,
      );
    }
  }
  const labels: DiagramLabel[] = [
    { x: X0 + (N * CELL) / 2, y: Y0 - 6, tex: 's = 1, \\dots, T', anchor: 'n' },
    { x: X0 - 8, y: Y0 + (N * CELL) / 2, tex: 't', anchor: 'w' },
    // Diagonal j below the main one ends in column s = T − j of the bottom row.
    ...Array.from({ length: N }, (_, j) => ({ x: X0 + (N - j - 0.5) * CELL, y: Y0 + N * CELL + 6, tex: `\\mm\\Gamma_{${j}}`, anchor: 's' as const })),
    // Diagonal j above the main one ends in row t = T − j of the right column.
    ...Array.from({ length: N - 1 }, (_, i) => ({ x: X0 + N * CELL + 8, y: Y0 + (N - i - 1.5) * CELL, tex: `\\mm\\Gamma_{${i + 1}}'`, anchor: 'e' as const })),
  ];
  return (
    <Diagram
      title="Grouping the pairs by their distance"
      ariaLabel="A 6 by 6 grid of cells, one for each pair of rows t and s. The cells are shaded by their distance from the main diagonal. Each diagonal ends at a label: Gamma 0 for the main diagonal, Gamma j at the bottom edge for the diagonal j rows below it, and Gamma j transposed at the right edge for the diagonal j rows above it."
      caption="Drawn with $T = 6$. Each cell is one pair of rows $(t, s)$ and holds $\mathbb{E}[\vv{g}_t\vv{g}_s']$. The diagonal $j$ rows below the main one has $T - j$ cells, which add up to $T\mm\Gamma_j$; the diagonal $j$ rows above it holds their transposes and adds up to $T\mm\Gamma_j'$."
      width={360}
      height={250}
      labels={labels}
    >
      {cells}
    </Diagram>
  );
}
