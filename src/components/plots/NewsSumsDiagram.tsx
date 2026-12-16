import { longRunWeights } from '../../lib/finance/presentValue';
import { Diagram, type DiagramLabel } from './Diagram';

const RHO = 0.8;
const K = 5;
const X0 = 118;
const STEP = 46;
const WIDTH = 32;
const HEIGHT = 56;
const CF_BASE = 82;
const DR_BASE = 172;

/**
 * Chapter 11: the two news sums of (11.2) as rows of bars. Bar j is ρ^j times the change in the forecast of year
 * t+1+j (drawn with the same change every year, so the bars shrink as ρ^j). The cash-flow row starts at j = 0, this
 * year's dividend; the discount-rate row starts at j = 1, because this year's return is the surprise on the left of
 * (11.1): its slot is the dashed box. Schematic, with ρ = 0.8 so the bars differ visibly. Static: no client directive.
 */
export default function NewsSumsDiagram() {
  const powers = longRunWeights(RHO, 1, K); // ρ^0 … ρ^{K−1}
  const bar = (j: number, base: number, color: string, opacity: number) => (
    <rect key={`${base}-${j}`} x={X0 + STEP * j - WIDTH / 2} y={base - HEIGHT * powers[j]} width={WIDTH} height={HEIGHT * powers[j]}
      style={{ fill: color, fillOpacity: opacity, stroke: color, strokeWidth: 1.5 }} />
  );
  const labels: DiagramLabel[] = [
    { x: 8, y: CF_BASE - 26, tex: '\\Factor{N_{CF}}', anchor: 'e' },
    { x: 8, y: DR_BASE - 26, tex: '\\Ret{N_{DR}}', anchor: 'e' },
    { x: 8, y: DR_BASE + 16, tex: 'j', anchor: 'e', color: 'var(--text-muted)' },
    ...Array.from({ length: K }, (_, j): DiagramLabel => ({ x: X0 + STEP * j, y: DR_BASE + 16, tex: String(j), anchor: 'c', color: 'var(--text-muted)' })),
    { x: X0, y: DR_BASE - HEIGHT / 2, tex: '\\Ret{r_{t+1}}', anchor: 'c' },
    { x: X0 + STEP * 2, y: CF_BASE - HEIGHT * RHO ** 2 - 3, tex: '\\rho^2', anchor: 'n' },
  ];
  return (
    <Diagram
      title="Two discounted sums of forecast changes"
      ariaLabel="Two rows of bars that shrink by a factor rho each year ahead. The top row is cash-flow news: one bar for each year from this year on, j = 0, 1, 2 and so on, each rho to the j times the change in the dividend-growth forecast for that year. The bottom row is discount-rate news: the same for expected returns, but it starts one year later, at j = 1, because this year's return is the surprise itself; its slot at j = 0 is an empty dashed box."
      caption="Schematic, with $\rho = 0.8$ and the same change in every year's forecast. Bar $j$ is $\rho^j$ times the change in the forecast for year $t+1+j$. Cash-flow news starts with this year's dividend, $j = 0$; discount-rate news starts at $j = 1$, because this year's return is the surprise itself (dashed box)."
      width={360}
      height={196}
      labels={labels}
    >
      {Array.from({ length: K }, (_, j) => bar(j, CF_BASE, 'var(--c-factor)', 0.6))}
      {Array.from({ length: K - 1 }, (_, j) => bar(j + 1, DR_BASE, 'var(--c-return)', 0.45))}
      <rect x={X0 - WIDTH / 2} y={DR_BASE - HEIGHT} width={WIDTH} height={HEIGHT}
        style={{ fill: 'none', stroke: 'var(--text-muted)', strokeWidth: 1.5, strokeDasharray: '4 3' }} />
      <line x1={X0 - 26} y1={CF_BASE} x2={X0 + STEP * (K - 1) + 30} y2={CF_BASE} style={{ stroke: 'var(--axis)', strokeWidth: 1 }} />
      <line x1={X0 - 26} y1={DR_BASE} x2={X0 + STEP * (K - 1) + 30} y2={DR_BASE} style={{ stroke: 'var(--axis)', strokeWidth: 1 }} />
    </Diagram>
  );
}
