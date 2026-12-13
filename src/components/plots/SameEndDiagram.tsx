import { randomWalk } from '../../lib/stats/precision';
import { Diagram, type DiagramLabel } from './Diagram';

const W = 360;
const H = 200;
const DAYS = 252;
const PER_MONTH = 21;
const SEED = 3;
/** Daily mean and volatility of the style guide's default market: 6% and 16% a year (illustrative). */
const DRIFT = 0.06 / DAYS;
const SD = 0.16 / Math.sqrt(DAYS);

/**
 * Chapter 2, equation 2.6: one simulated year seen every day and every month. Both paths share the start and the
 * end, so both give the same sum, the same mean for the year: sampling more often adds points between the two ends
 * and nothing at the ends. Seeded, static.
 */
export default function SameEndDiagram() {
  const daily = randomWalk(SEED, DAYS, DRIFT, SD);
  const monthly = daily.filter((_, i) => i % PER_MONTH === 0);
  const lo = Math.min(...daily);
  const hi = Math.max(...daily);
  const X = (i: number) => 40 + (i / DAYS) * 280;
  const Y = (v: number) => 160 - ((v - lo) / (hi - lo)) * 120;
  const end = daily[DAYS];
  const labels: DiagramLabel[] = [
    { x: X(0) - 6, y: Y(0), tex: '\\text{start}', anchor: 'w', color: 'var(--text-muted)' },
    { x: X(DAYS) + 6, y: Y(end), tex: '\\text{end}', anchor: 'e', color: 'var(--text-muted)' },
    { x: X(0), y: 182, tex: '\\text{252 days or 12 months: same two ends}', anchor: 'se', color: 'var(--text-muted)' },
  ];
  return (
    <Diagram
      title="Every day or every month: the same two ends"
      ariaLabel="One simulated year of a running sum of returns. A jagged thin line moves in 252 daily steps; a thicker line with dots joins every 21st day, 12 monthly steps. Both start at the same point and end at the same point, joined by a dashed chord whose slope is the mean for the year."
      caption="Simulated (seeded): one year of daily returns with a mean of 6% and a volatility of 16% a year. Thin line: the running sum each day; dots: the same sum at each month's end. The mean is the chord's slope, so it depends only on the two ends."
      width={W}
      height={H}
      labels={labels}
    >
      <line x1={X(0)} y1={Y(0)} x2={X(DAYS)} y2={Y(end)} style={{ stroke: 'var(--c-model)', strokeWidth: 2, strokeDasharray: '6 4' }} />
      <polyline points={daily.map((v, i) => `${X(i).toFixed(1)},${Y(v).toFixed(1)}`).join(' ')}
        style={{ fill: 'none', stroke: 'var(--c-return)', strokeWidth: 1, strokeOpacity: 0.7 }} />
      <polyline points={monthly.map((v, j) => `${X(j * PER_MONTH).toFixed(1)},${Y(v).toFixed(1)}`).join(' ')}
        style={{ fill: 'none', stroke: 'var(--c-return)', strokeWidth: 2.5 }} />
      {monthly.map((v, j) => <circle key={j} cx={X(j * PER_MONTH)} cy={Y(v)} r={3} style={{ fill: 'var(--c-return)' }} />)}
    </Diagram>
  );
}
