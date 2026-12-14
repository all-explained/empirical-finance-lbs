import { Diagram, type DiagramLabel } from './Diagram';

const K = 5;
const X0 = 96;
const CELL = 38;
const TIME_Y = 34;
const ROW_A = 52;
const ROW_B = 86;
const ROW_H = 24;

/**
 * Chapter 9: the k-year return of (9.1) as a row of k yearly cells after the date of dp_t, and the next observation of
 * the regression (9.2), one year later, which shares k − 1 of those cells. Drawn with k = 5. Static: no client
 * directive.
 */
export default function HorizonWindowsDiagram() {
  const row = (y: number, start: number) => Array.from({ length: K }, (_, i) => (
    <rect key={`${y}-${i}`} x={X0 + CELL * (start + i)} y={y} width={CELL} height={ROW_H}
      style={{ fill: 'var(--c-return)', fillOpacity: 0.3, stroke: 'var(--c-return)', strokeWidth: 1.2 }} />
  ));
  const labels: DiagramLabel[] = [
    ...Array.from({ length: K + 2 }, (_, i) => ({
      x: X0 + CELL * i, y: TIME_Y - 6, tex: i === 0 ? 't' : `t{+}${i}`, anchor: 'n' as const,
    })),
    { x: X0 - 12, y: ROW_A + ROW_H / 2, tex: '\\text{obs. } t', anchor: 'w' },
    { x: X0 - 12, y: ROW_B + ROW_H / 2, tex: '\\text{obs. } t{+}1', anchor: 'w' },
    { x: X0 + CELL * (1 + (K - 1) / 2), y: ROW_B + ROW_H + 10, tex: '\\Err{k - 1 = 4 \\text{ shared years}}', anchor: 's' },
  ];
  return (
    <Diagram
      title="A k-year return, and its neighbour"
      ariaLabel="A time line with years t to t plus 6. Observation t of the regression pairs the ratio dp at the end of year t with a row of five cells, the log excess returns of years t plus 1 to t plus 5, which add up to the five-year return. Observation t plus 1 starts one year later, with years t plus 2 to t plus 6. A dashed box marks the four years the two rows share."
      caption="Drawn with $k = 5$. Each cell is one year's log excess return; a row adds them up, (9.1). Observation $t$ of the regression (9.2) pairs $\Signal{dp_t}$, the dot at the end of year $t$, with the $k$ years after it. Observation $t + 1$ starts a year later and shares $k - 1$ of its years, the dashed box, so neighbouring errors are far from independent, (9.8)."
      width={360}
      height={140}
      labels={labels}
    >
      <line x1={X0 - 6} y1={TIME_Y} x2={X0 + CELL * (K + 1) + 6} y2={TIME_Y} style={{ stroke: 'var(--axis)', strokeWidth: 1 }} />
      {Array.from({ length: K + 2 }, (_, i) => (
        <line key={i} x1={X0 + CELL * i} y1={TIME_Y - 4} x2={X0 + CELL * i} y2={TIME_Y + 4} style={{ stroke: 'var(--axis)', strokeWidth: 1 }} />
      ))}
      <line x1={X0} y1={TIME_Y} x2={X0} y2={ROW_A} style={{ stroke: 'var(--c-signal)', strokeWidth: 1.5, strokeDasharray: '3 3' }} />
      <line x1={X0 + CELL} y1={TIME_Y} x2={X0 + CELL} y2={ROW_B} style={{ stroke: 'var(--c-signal)', strokeWidth: 1.5, strokeDasharray: '3 3' }} />
      {row(ROW_A, 0)}
      {row(ROW_B, 1)}
      <rect x={X0 + CELL - 3} y={ROW_A - 4} width={CELL * (K - 1) + 6} height={ROW_B + ROW_H - ROW_A + 8}
        style={{ fill: 'none', stroke: 'var(--c-error)', strokeWidth: 1.8, strokeDasharray: '6 4' }} />
      <circle cx={X0} cy={TIME_Y} r={5} style={{ fill: 'var(--c-signal)' }} />
      <circle cx={X0 + CELL} cy={TIME_Y} r={5} style={{ fill: 'var(--c-signal)', fillOpacity: 0.5 }} />
    </Diagram>
  );
}
