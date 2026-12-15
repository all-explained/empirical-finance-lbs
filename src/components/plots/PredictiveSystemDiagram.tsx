import { Diagram, type DiagramLabel } from './Diagram';

const LEFT = 52;
const MID = 196;
const RIGHT = 316;
const TOP = 40;
const BOTTOM = 156;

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
 * Chapter 12: the predictive system (12.1) as arrows from year t to year t + 1. Today's predictor passes φ times
 * itself on to next year's predictor and b times itself on to next year's return; each new value also takes a shock,
 * and the two shocks of the same year are correlated (12.2). Static: no client directive.
 */
export default function PredictiveSystemDiagram() {
  const labels: DiagramLabel[] = [
    { x: LEFT, y: TOP, tex: '\\Signal{x_t}' },
    { x: MID, y: TOP, tex: '\\Signal{x_{t+1}}' },
    { x: MID, y: BOTTOM, tex: '\\Ret{r^e_{t+1}}' },
    { x: RIGHT, y: TOP, tex: '\\Err{v_{t+1}}' },
    { x: RIGHT, y: BOTTOM, tex: '\\Err{u_{t+1}}' },
    { x: (LEFT + MID) / 2, y: TOP - 8, tex: '\\times\\phi', anchor: 'n' },
    { x: (LEFT + MID) / 2 - 4, y: (TOP + BOTTOM) / 2 + 6, tex: '\\times b', anchor: 'ne' },
    { x: RIGHT - 8, y: (TOP + BOTTOM) / 2, tex: '\\sigma_{uv}', anchor: 'w', color: 'var(--c-error)' },
    { x: LEFT, y: BOTTOM + 26, tex: '\\text{year } t', anchor: 'c', color: 'var(--text-muted)' },
    { x: MID, y: BOTTOM + 26, tex: '\\text{year } t + 1', anchor: 'c', color: 'var(--text-muted)' },
  ];
  return (
    <Diagram
      title="The predictive system, from one year to the next"
      ariaLabel="Today's predictor x at t, on the left, has two arrows: one to next year's predictor x at t plus 1, marked times phi, and one down to next year's log excess return, marked times b. On the right, the shock v at t plus 1 points into the new predictor and the shock u at t plus 1 into the return. A dashed link between the two shocks is marked sigma u v, their covariance."
      caption="Each arrow from the left is a slope of (12.1): $\phi$ carries the predictor forward, $b$ carries it into the return. The two shocks on the right arrive in the same year, and the dashed link is their covariance $\sigma_{uv}$, (12.2). The return equation has no arrow from $\Err{v}$ and the predictor equation none from $\Err{u}$: the shocks meet only through $\sigma_{uv}$."
      width={360}
      height={200}
      labels={labels}
    >
      <Arrow x1={LEFT + 22} y1={TOP} x2={MID - 30} y2={TOP} color="var(--c-signal)" />
      <Arrow x1={LEFT + 16} y1={TOP + 12} x2={MID - 32} y2={BOTTOM - 10} color="var(--text-muted)" />
      <Arrow x1={RIGHT - 22} y1={TOP} x2={MID + 34} y2={TOP} color="var(--c-error)" />
      <Arrow x1={RIGHT - 22} y1={BOTTOM} x2={MID + 34} y2={BOTTOM} color="var(--c-error)" />
      <line x1={RIGHT} y1={TOP + 14} x2={RIGHT} y2={BOTTOM - 14} style={{ stroke: 'var(--c-error)', strokeWidth: 1.5, strokeDasharray: '4 3' }} />
      <line x1={LEFT - 30} y1={BOTTOM + 12} x2={RIGHT + 30} y2={BOTTOM + 12} style={{ stroke: 'var(--axis)', strokeWidth: 1 }} />
    </Diagram>
  );
}
