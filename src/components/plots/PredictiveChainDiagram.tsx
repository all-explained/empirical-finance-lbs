import { horizonSlopeTerms } from '../../lib/finance/predictive';
import { Diagram, type DiagramLabel } from './Diagram';

const PHI = 0.75;
const COLUMNS = 4;
const X0 = 60;
const STEP = 80;
const DP_Y = 30;
const R_Y = 106;
const BASE = 196;
const BAR_H = 64;
const BAR_W = 30;

/** A straight arrow from (x1, y1) to (x2, y2) with a small filled head, in the given colour. */
function Arrow({ x1, y1, x2, y2, color }: { x1: number; y1: number; x2: number; y2: number; color: string }) {
  const len = Math.hypot(x2 - x1, y2 - y1);
  const [ux, uy] = [(x2 - x1) / len, (y2 - y1) / len];
  const head = 7;
  const [bx, by] = [x2 - ux * head, y2 - uy * head];
  return (
    <g style={{ stroke: color, fill: color }}>
      <line x1={x1} y1={y1} x2={bx} y2={by} style={{ strokeWidth: 1.5 }} />
      <polygon points={`${x2},${y2} ${bx - uy * 4},${by + ux * 4} ${bx + uy * 4},${by - ux * 4}`} style={{ strokeWidth: 0 }} />
    </g>
  );
}

/**
 * Chapter 9: the model (9.3) as a chain. Each year dp passes φ times itself on to the next year (arrows ×φ), and each
 * year's dp sets the next year's expected return (arrows ×b1). So today's dp_t reaches the return of year t + j through
 * j − 1 links of φ and one of b1: the bars b1 φ^{j−1} of (9.4), drawn with φ = 0.75 so that they differ visibly.
 * Static: no client directive.
 */
export default function PredictiveChainDiagram() {
  const heights = horizonSlopeTerms(BAR_H, PHI, COLUMNS);
  const x = (j: number) => X0 + STEP * j;
  const labels: DiagramLabel[] = [
    ...Array.from({ length: COLUMNS }, (_, j) => ({
      x: x(j), y: DP_Y, tex: `\\Signal{dp_{${j === 0 ? 't' : `t+${j}`}}}`, anchor: 'c' as const,
    })),
    ...Array.from({ length: COLUMNS - 1 }, (_, j) => ({ x: x(j) + STEP / 2, y: DP_Y - 9, tex: '\\times\\phi', anchor: 'n' as const })),
    ...Array.from({ length: COLUMNS }, (_, j) => ({ x: x(j) + 5, y: (DP_Y + R_Y) / 2, tex: '\\times b_1', anchor: 'e' as const })),
    ...Array.from({ length: COLUMNS }, (_, j) => ({
      x: x(j), y: R_Y, tex: `\\Ret{r^e_{t+${j + 1}}}`, anchor: 'c' as const,
    })),
    ...['b_1', 'b_1\\phi', 'b_1\\phi^2', 'b_1\\phi^3'].map((tex, j) => ({
      x: x(j), y: BASE + 4, tex, anchor: 's' as const,
    })),
  ];
  return (
    <Diagram
      title="How today's ratio reaches each future year"
      ariaLabel="A chain of four log dividend-price ratios, dp at t, t plus 1, t plus 2 and t plus 3, linked left to right by arrows marked times phi. From each ratio an arrow marked times b1 points down to the next year's log excess return, r at t plus 1 to t plus 4. Below each return a bar shows how much today's ratio moves its forecast: b1, b1 phi, b1 phi squared, b1 phi cubed, each smaller than the one before."
      caption="Drawn with $\phi = 0.75$. Each year $\Signal{dp}$ passes $\phi$ times itself on to the next year, and each year's $\Signal{dp}$ sets the next year's expected return through $b_1$, (9.3). Today's $\Signal{dp_t}$ reaches year $t + j$ through $j - 1$ links of $\phi$ and one of $b_1$: the bars are $b_1\phi^{j-1}$, (9.4), and they add up to $b_k$, (9.5)."
      width={360}
      height={224}
      labels={labels}
    >
      {Array.from({ length: COLUMNS - 1 }, (_, j) => (
        <Arrow key={`h${j}`} x1={x(j) + 26} y1={DP_Y} x2={x(j + 1) - 28} y2={DP_Y} color="var(--c-signal)" />
      ))}
      {Array.from({ length: COLUMNS }, (_, j) => (
        <Arrow key={`v${j}`} x1={x(j)} y1={DP_Y + 12} x2={x(j)} y2={R_Y - 12} color="var(--text-muted)" />
      ))}
      <line x1={X0 - 34} y1={BASE} x2={x(COLUMNS - 1) + 34} y2={BASE} style={{ stroke: 'var(--axis)', strokeWidth: 1 }} />
      {heights.map((h, j) => (
        <rect key={`b${j}`} x={x(j) - BAR_W / 2} y={BASE - h} width={BAR_W} height={h}
          style={{ fill: 'var(--c-return)', fillOpacity: 0.45, stroke: 'var(--c-return)', strokeWidth: 1.5 }} />
      ))}
    </Diagram>
  );
}
