import { frontierFunds, maxSharpeSquared, varianceTerms } from '../../lib/finance/portfolio';
import { Diagram, type DiagramLabel } from './Diagram';

/*
 * Chapter 7's static figures. Astro renders them at build time (no client directive). Every number comes from
 * src/lib/finance/portfolio.ts.
 */

const fixed = (v: number, digits = 2) => `${v < 0 ? '-' : ''}${Math.abs(v).toFixed(digits)}`;
const sum = (values: readonly number[]) => values.reduce((total, v) => total + v, 0);

/** An arrow from (x1, y1) to (x2, y2) with a filled head. */
function Arrow({ x1, y1, x2, y2, color }: { x1: number; y1: number; x2: number; y2: number; color: string }) {
  const angle = Math.atan2(y2 - y1, x2 - x1);
  const head = (a: number) => `${x2 - 9 * Math.cos(angle + a)},${y2 - 9 * Math.sin(angle + a)}`;
  return (
    <g>
      <line x1={x1} y1={y1} x2={x2 - 6 * Math.cos(angle)} y2={y2 - 6 * Math.sin(angle)} style={{ stroke: color, strokeWidth: 2 }} />
      <polygon points={`${x2},${y2} ${head(0.45)} ${head(-0.45)}`} style={{ fill: color }} />
    </g>
  );
}

/** Two uncorrelated assets with Sharpe ratios 0.3 and 0.4, used in the Sharpe-ratio triangle (7.7). */
export const TRIANGLE_SHARPES = [0.3, 0.4] as const;

/**
 * (7.7) with uncorrelated assets: Σ is diagonal, so SR²_tan is the sum of the squared Sharpe ratios. The two Sharpe
 * ratios are the legs of a right triangle and the best one is its long side.
 */
export function SharpeTriangleDiagram() {
  const [a, b] = TRIANGLE_SHARPES;
  // Excess means equal to the Sharpe ratios with unit volatilities: the same squared Sharpe ratio.
  const best = Math.sqrt(maxSharpeSquared([a, b], [[1, 0], [0, 1]]));
  const u = 500; // viewBox units per unit of Sharpe ratio
  const [x0, y0] = [120, 250];
  const [x1, y1] = [x0 + a * u, y0 - b * u];
  const labels: DiagramLabel[] = [
    { x: (x0 + x1) / 2, y: y0 + 18, tex: `SR_1 = ${a}`, color: 'var(--c-return)' },
    { x: x1 + 10, y: (y0 + y1) / 2 + 40, tex: `SR_2 = ${b}`, anchor: 'e', color: 'var(--c-return)' },
    { x: (x0 + x1) / 2 - 18, y: (y0 + y1) / 2 - 10, tex: `SR_{\\text{tan}} = ${fixed(best, 1)}`, anchor: 'w', color: 'var(--c-model)' },
  ];
  return (
    <Diagram
      title="Uncorrelated bets add up like the sides of a right triangle"
      ariaLabel={`A right triangle. The horizontal leg is the Sharpe ratio ${a} of the first asset, the vertical leg the Sharpe ratio ${b} of the second, which is uncorrelated with the first. The long side is the best Sharpe ratio of a mix, ${fixed(best, 1)}, because ${a} squared plus ${b} squared is ${fixed(best * best)}.`}
      caption={`With uncorrelated assets the squared Sharpe ratios add up, as the squared sides of a right triangle do: $${a}^2 + ${b}^2 = ${fixed(a * a)} + ${fixed(b * b)} = ${fixed(best * best)}$, so $SR_{\\text{tan}} = \\sqrt{${fixed(best * best)}} = ${fixed(best, 1)}$. The best mix beats each asset alone: each independent bet adds a new side.`}
      width={400}
      height={290}
      labels={labels}
    >
      <polygon points={`${x0},${y0} ${x1},${y0} ${x1},${y1}`} style={{ fill: 'var(--c-model)', fillOpacity: 0.08, stroke: 'none' }} />
      <line x1={x0} y1={y0} x2={x1} y2={y0} style={{ stroke: 'var(--c-return)', strokeWidth: 4 }} />
      <line x1={x1} y1={y0} x2={x1} y2={y1} style={{ stroke: 'var(--c-return)', strokeWidth: 4 }} />
      <line x1={x0} y1={y0} x2={x1} y2={y1} style={{ stroke: 'var(--c-model)', strokeWidth: 4 }} />
      <polyline points={`${x1 - 16},${y0} ${x1 - 16},${y0 - 16} ${x1},${y0 - 16}`} style={{ fill: 'none', stroke: 'var(--text-muted)', strokeWidth: 1.2 }} />
    </Diagram>
  );
}

/** The two-asset covariance matrix of the Lagrange picture: volatilities 20% and 30%, correlation 0.2. */
export const LAGRANGE_SIGMA = [[0.04, 0.012], [0.012, 0.09]];

/**
 * Why the Lagrange recipe works, in the plane of two weights: ellipses of equal variance w'Σw, the budget line
 * w₁ + w₂ = 1, and the lowest ellipse that still touches it. At the touching point the direction in which variance
 * grows fastest, Σw, is perpendicular to the line, like the line's own normal 1 = (1, 1).
 */
export function LagrangeDiagram() {
  const { minimum } = frontierFunds([0.1, 0.2], LAGRANGE_SIGMA); // only Σ⁻¹1/A is used; the means do not matter
  const [w1, w2] = minimum.weights;
  const best = sum(varianceTerms(minimum.weights, LAGRANGE_SIGMA).flat());
  const s = 150; // viewBox units per unit of weight
  const [ox, oy] = [200, 210];
  const px = (x: number) => ox + x * s;
  const py = (y: number) => oy - y * s;
  const ellipse = (level: number) => Array.from({ length: 73 }, (_, k) => {
    const t = (k / 72) * 2 * Math.PI;
    const u = [Math.cos(t), Math.sin(t)];
    const r = Math.sqrt(level / sum(varianceTerms(u, LAGRANGE_SIGMA).flat()));
    return `${px(r * u[0])},${py(r * u[1])}`;
  }).join(' ');
  // Σw at the best point, and the normal of the budget line; both point the same way.
  const g = [LAGRANGE_SIGMA[0][0] * w1 + LAGRANGE_SIGMA[0][1] * w2, LAGRANGE_SIGMA[1][0] * w1 + LAGRANGE_SIGMA[1][1] * w2];
  const len = 70 / Math.hypot(g[0], g[1]);
  const labels: DiagramLabel[] = [
    { x: px(-0.12), y: py(1.1), tex: 'w_1 + w_2 = 1', anchor: 'w' },
    { x: px(w1) + g[0] * len + 4, y: py(w2) - g[1] * len, tex: '\\mm\\Sigma\\vv{w}', anchor: 'ne', color: 'var(--c-model)' },
    { x: px(1.32), y: py(0), tex: 'w_1', anchor: 'e' },
    { x: px(0) + 6, y: py(1.25), tex: 'w_2', anchor: 'e' },
  ];
  return (
    <Diagram
      title="The best point on a line: where a variance ellipse just touches it"
      ariaLabel={`The plane of two portfolio weights. Ellipses centred on the origin are portfolios of equal variance. The budget line w1 plus w2 equals 1 runs across. The smallest ellipse that touches the line touches it at weights ${fixed(w1)} and ${fixed(w2)}, variance ${fixed(best, 4)}. There an arrow for Sigma times w, the direction in which variance grows fastest, is perpendicular to the line, like the line's own normal (1, 1).`}
      caption={`Two assets with volatilities 20% and 30% and correlation 0.2. Each ellipse is a set of weights with the same variance $\\vv{w}'\\mm\\Sigma\\vv{w}$. Sliding along the budget line from the touching point only reaches larger ellipses, so the touching point, ${fixed(w1)} and ${fixed(w2)}, has the least variance. There the arrow $\\mm\\Sigma\\vv{w}$ is perpendicular to the line: a multiple $\\eta\\,\\vv{1}$ of the line's normal $\\vv{1} = (1, 1)$.`}
      width={440}
      height={360}
      labels={labels}
    >
      <line x1={px(-1.25)} y1={py(0)} x2={px(1.3)} y2={py(0)} style={{ stroke: 'var(--axis)', strokeWidth: 1 }} />
      <line x1={px(0)} y1={py(-0.85)} x2={px(0)} y2={py(1.2)} style={{ stroke: 'var(--axis)', strokeWidth: 1 }} />
      {[0.4, 1, 1.6].map((k) => (
        <polygon key={k} points={ellipse(k * best)} style={{ fill: 'none', stroke: 'var(--text-muted)', strokeWidth: k === 1 ? 2.2 : 1.2, strokeDasharray: k === 1 ? undefined : '5 4' }} />
      ))}
      <line x1={px(-0.1)} y1={py(1.1)} x2={px(1.1)} y2={py(-0.1)} style={{ stroke: 'var(--text)', strokeWidth: 2 }} />
      <Arrow x1={px(w1)} y1={py(w2)} x2={px(w1) + g[0] * len} y2={py(w2) - g[1] * len} color="var(--c-model)" />
      <circle cx={px(w1)} cy={py(w2)} r={6} style={{ fill: 'var(--c-model)' }} />
    </Diagram>
  );
}
