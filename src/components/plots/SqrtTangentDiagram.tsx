import { Diagram, type DiagramLabel } from './Diagram';

const W = 360;
const H = 220;
const X = (v: number) => 60 + v * 125; // variance axis, σ² = 1 at x = 185
const Y = (s: number) => 185 - s * 100; // volatility axis, σ = 1 at y = 85
const DV = 0.45; // half-width of the band of variance estimates

/**
 * Chapter 2, the derivation of equation 2.10: the delta method. Near σ², the curve σ = √v is almost its tangent,
 * whose slope is 1/(2σ). So a band of width Δv in the variance estimate becomes a band of width about Δv/(2σ) in
 * the volatility estimate. Drawn with σ = 1. Static.
 */
export default function SqrtTangentDiagram() {
  const curve = Array.from({ length: 101 }, (_, i) => {
    const v = (i * 2.1) / 100;
    return `${X(v).toFixed(1)},${Y(Math.sqrt(v)).toFixed(1)}`;
  }).join(' ');
  const tan = (v: number) => 1 + (v - 1) / 2;
  const labels: DiagramLabel[] = [
    { x: X(2.1) + 4, y: Y(Math.sqrt(2.1)), tex: '\\sigma = \\sqrt{v}', anchor: 'e' },
    { x: X(0.2), y: Y(tan(0.2)) + 4, tex: '\\text{tangent, slope } \\tfrac{1}{2\\sigma}', anchor: 'se', color: 'var(--text-muted)' },
    { x: X(1), y: Y(0) + 6, tex: '\\sigma^2', anchor: 's' },
    { x: X(1 + DV) + 4, y: Y(0) + 6, tex: '\\Delta v', anchor: 's', color: 'var(--c-model)' },
    { x: X(0) - 6, y: Y(1), tex: '\\sigma', anchor: 'w' },
    { x: X(0) + 6, y: Y(tan(1 + DV)) - 4, tex: '\\Delta\\sigma \\approx \\frac{\\Delta v}{2\\sigma}', anchor: 'ne', color: 'var(--c-model)' },
    { x: X(2.1), y: Y(0) + 6, tex: 'v', anchor: 's', color: 'var(--text-muted)' },
  ];
  return (
    <Diagram
      title="A small change in the variance, through the square root"
      ariaLabel="The curve sigma equals the square root of v, rising and bending over. At the true variance it touches a straight tangent line of slope one over two sigma. A band of variance estimates of width delta v around the true variance maps, through the tangent, to a band of volatility estimates of width about delta v over two sigma."
      caption="Drawn with $\sigma = 1$. Close to $\sigma^2$ the curve and its tangent nearly agree, so an error $\Delta v$ in the variance becomes an error of about $\Delta v/(2\sigma)$ in the volatility."
      width={W}
      height={H}
      labels={labels}
    >
      <rect x={X(1 - DV)} y={Y(1.6)} width={X(1 + DV) - X(1 - DV)} height={Y(0) - Y(1.6)} style={{ fill: 'var(--c-model)', fillOpacity: 0.1 }} />
      <rect x={X(0)} y={Y(tan(1 + DV))} width={X(2.1) - X(0)} height={Y(tan(1 - DV)) - Y(tan(1 + DV))} style={{ fill: 'var(--c-model)', fillOpacity: 0.1 }} />
      <line x1={X(0)} y1={Y(0)} x2={X(2.15)} y2={Y(0)} style={{ stroke: 'var(--axis)', strokeWidth: 1.5 }} />
      <line x1={X(0)} y1={Y(0)} x2={X(0)} y2={Y(1.6)} style={{ stroke: 'var(--axis)', strokeWidth: 1.5 }} />
      <line x1={X(0.1)} y1={Y(tan(0.1))} x2={X(2.1)} y2={Y(tan(2.1))} style={{ stroke: 'var(--text-muted)', strokeWidth: 1.5, strokeDasharray: '5 4' }} />
      <polyline points={curve} style={{ fill: 'none', stroke: 'var(--text)', strokeWidth: 2 }} />
      <line x1={X(1)} y1={Y(0)} x2={X(1)} y2={Y(1)} style={{ stroke: 'var(--text-muted)', strokeWidth: 1, strokeDasharray: '2 3' }} />
      <line x1={X(0)} y1={Y(1)} x2={X(1)} y2={Y(1)} style={{ stroke: 'var(--text-muted)', strokeWidth: 1, strokeDasharray: '2 3' }} />
      <circle cx={X(1)} cy={Y(1)} r={4.5} style={{ fill: 'var(--text)' }} />
    </Diagram>
  );
}
