import { Diagram, type DiagramLabel } from './Diagram';

const W = 360;
const H = 220;
const MU = 18; // px length of one month's mean
const X0 = 92;
const SIDE = 17; // px side of one month's variance square
const ROW2 = 100;

/**
 * Chapter 2, equation 2.5: why a year's mean is 12μ but its volatility only √12 σ. Top: twelve monthly means laid
 * end to end. Bottom: twelve squares of area σ², one per month, which independent months add up to a square of area
 * 12σ² and side √12 σ ≈ 3.46σ, not 12σ. Static.
 */
export default function AnnualiseDiagram() {
  const big = SIDE * Math.sqrt(12);
  const bigX = 230;
  const labels: DiagramLabel[] = [
    { x: X0 - 8, y: 36, tex: '\\text{means}', anchor: 'w' },
    { x: X0 + MU / 2, y: 46, tex: '\\mu', anchor: 's' },
    { x: X0 + 12 * MU + 6, y: 36, tex: '12\\mu', anchor: 'e' },
    { x: X0 - 8, y: ROW2 + 1.5 * SIDE, tex: '\\text{variances}', anchor: 'w' },
    { x: X0 + 2 * SIDE, y: ROW2 + 3 * SIDE + 8, tex: '12\\,\\sigma^2', anchor: 's' },
    { x: (X0 + 4 * SIDE + bigX) / 2, y: ROW2 + 1.5 * SIDE, tex: '=', anchor: 'c' },
    { x: bigX + big / 2, y: ROW2 + big + 8, tex: '\\text{side } \\sqrt{12}\\,\\sigma', anchor: 's' },
    { x: bigX + big + 8, y: ROW2 + big / 2, tex: '12\\,\\sigma^2', anchor: 'e' },
  ];
  return (
    <Diagram
      title="A year of months: means add, variances add"
      ariaLabel="Top: twelve arrows of length mu laid end to end make 12 mu, the annual mean. Bottom: twelve small squares, each of area sigma squared, in a block of three rows and four columns, have the same area as one large square of area 12 sigma squared. The large square's side, the annual volatility, is the square root of 12 times sigma, about 3.46 sigma, not 12 sigma."
      caption="Independent months: the year's mean is the sum of 12 monthly means and its variance the sum of 12 monthly variances. The volatility is the side of the variance square, so it grows with $\sqrt{12} \approx 3.46$, not with 12."
      width={W}
      height={H}
      labels={labels}
    >
      {Array.from({ length: 12 }, (_, i) => (
        <g key={i}>
          <line x1={X0 + i * MU} y1={30} x2={X0 + (i + 1) * MU - 3} y2={30} style={{ stroke: 'var(--text)', strokeWidth: 2 }} />
          <path d={`M ${X0 + (i + 1) * MU - 7} 26 L ${X0 + (i + 1) * MU - 1} 30 L ${X0 + (i + 1) * MU - 7} 34`} style={{ fill: 'none', stroke: 'var(--text)', strokeWidth: 1.5 }} />
        </g>
      ))}
      {Array.from({ length: 12 }, (_, i) => (
        <rect key={i} x={X0 + (i % 4) * SIDE} y={ROW2 + Math.floor(i / 4) * SIDE} width={SIDE} height={SIDE}
          style={{ fill: 'var(--text-muted)', fillOpacity: 0.2, stroke: 'var(--text-muted)', strokeWidth: 1 }} />
      ))}
      <rect x={bigX} y={ROW2} width={big} height={big} style={{ fill: 'var(--text-muted)', fillOpacity: 0.2, stroke: 'var(--text)', strokeWidth: 1.5 }} />
    </Diagram>
  );
}
