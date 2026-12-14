import { longRunWeights } from '../../lib/finance/presentValue';
import { Diagram, type DiagramLabel } from './Diagram';

const RHO = 0.75;
const K = 5;
const X0 = 92;
const STEP = 46;
const WIDTH = 34;
const HEIGHT = 52;

/**
 * Chapter 10: why 1 + ρ + … + ρ^{k−1} = (1 − ρ^k)/(1 − ρ). The top row is the sum G, the bottom row ρG, the same
 * bars moved one place right. Every bar has a twin except the first on top (1) and the last below (ρ^k), so
 * G − ρG = 1 − ρ^k. Drawn with ρ = 0.75 and k = 5 so that the bars differ visibly. Static: no client directive.
 * Chapter 9 passes symbol="\\phi" and name="phi" for the same sum in the persistence φ.
 */
export default function GeometricSumDiagram({ symbol = '\\rho', name = 'rho' }: { symbol?: string; name?: string }) {
  const powers = longRunWeights(RHO, 1, K + 1); // ρ^0 … ρ^k
  const bar = (j: number, base: number, twin: boolean) => (
    <rect key={`${base}-${j}`} x={X0 + STEP * j - WIDTH / 2} y={base - HEIGHT * powers[j]} width={WIDTH} height={HEIGHT * powers[j]}
      style={{ fill: twin ? 'var(--text-muted)' : 'var(--c-model)', fillOpacity: twin ? 0.25 : 0.55, stroke: twin ? 'var(--text-muted)' : 'var(--c-model)', strokeWidth: 1.5 }} />
  );
  const labels: DiagramLabel[] = [
    { x: 14, y: 60, tex: 'G', anchor: 'e' },
    { x: 14, y: 150, tex: `${symbol} G`, anchor: 'e' },
    { x: X0, y: 84, tex: '1', anchor: 's', color: 'var(--c-model)' },
    { x: X0 + STEP * K, y: 169, tex: `${symbol}^{k}`, anchor: 's', color: 'var(--c-model)' },
    { x: X0 + STEP * 2, y: 47, tex: `${symbol}^2`, anchor: 'n' },
  ];
  return (
    <Diagram
      title="The geometric sum, in two rows of bars"
      ariaLabel={`Two rows of bars that shrink by a factor ${name} each step. The top row, G, has bars 1, ${name}, ${name} squared and so on up to ${name} to the k minus 1. The bottom row, ${name} times G, is the same bars moved one step right. Each bar has a twin directly below or above it, except the first bar of the top row, 1, and the last bar of the bottom row, ${name} to the k. So G minus ${name} G equals 1 minus ${name} to the k.`}
      caption={`Drawn with $${symbol} = 0.75$ and $k = 5$. Grey bars have a twin in the other row and cancel in $G - ${symbol} G$; the two coloured bars do not, so $G - ${symbol} G = 1 - ${symbol}^k$.`}
      width={360}
      height={200}
      labels={labels}
    >
      {Array.from({ length: K }, (_, j) => bar(j, 80, j > 0))}
      {Array.from({ length: K }, (_, j) => bar(j + 1, 165, j + 1 < K))}
      <line x1={X0 - 26} y1={80} x2={X0 + STEP * K + 26} y2={80} style={{ stroke: 'var(--axis)', strokeWidth: 1 }} />
      <line x1={X0 - 26} y1={165} x2={X0 + STEP * K + 26} y2={165} style={{ stroke: 'var(--axis)', strokeWidth: 1 }} />
    </Diagram>
  );
}
