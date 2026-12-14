import { pdf } from '../../lib/math/normal';
import { Diagram, type DiagramLabel } from './Diagram';
import { MARKET } from './marketSample';

const W = 360;
const H = 210;
const LO = -5; // % a year at the left edge
const HI = 14;
const AXIS = 160;
const BELL = 80; // px height of the bell's peak

const px = (v: number) => 20 + ((v - LO) / (HI - LO)) * (W - 40);

/**
 * Chapter 2, equation 2.4: the t-statistic as a distance measured in standard errors. The bell is where the sample
 * mean would land if the true mean were zero, N(0, se²); the market's mean sits t = 4.5 standard errors to its
 * right. Above it, the band of two standard errors on each side. Annual percent, from ff3-monthly. Static.
 */
export default function MeanRuler() {
  const m = MARKET.annMean * 100;
  const s = MARKET.annSe * 100;
  const t = MARKET.mean / MARKET.se;
  const bell = Array.from({ length: 121 }, (_, i) => {
    const v = -3.2 * s + (i * 6.4 * s) / 120;
    return `${px(v).toFixed(1)},${(AXIS - (BELL * pdf(v / s)) / pdf(0)).toFixed(1)}`;
  });
  const ticks = Array.from({ length: Math.floor(HI / s) + 3 }, (_, k) => k - 2).map((k) => k * s).filter((v) => v > LO && v < HI);
  const band = { lo: m - 2 * s, hi: m + 2 * s, y: 70 };
  const labels: DiagramLabel[] = [
    ...ticks.filter((v) => Math.round(v / s) >= 0).map((v) => ({ x: px(v), y: AXIS + 8, tex: String(Math.round(v / s)), anchor: 's' as const, color: 'var(--text-muted)' })),
    { x: px(HI) - 2, y: AXIS + 30, tex: '\\text{standard errors from } 0', anchor: 'sw', color: 'var(--text-muted)' },
    { x: px(0), y: AXIS - BELL - 6, tex: '\\text{if } \\mu = 0', anchor: 'n' },
    { x: px(m), y: band.y + 10, tex: `12\\bar R^e = ${m.toFixed(1)}\\%`, anchor: 's', color: 'var(--c-model)' },
    { x: px(band.lo), y: band.y - 8, tex: `${band.lo.toFixed(1)}\\%`, anchor: 'n', color: 'var(--c-model)' },
    { x: px(band.hi), y: band.y - 8, tex: `${band.hi.toFixed(1)}\\%`, anchor: 'n', color: 'var(--c-model)' },
    { x: (px(0) + px(m)) / 2 + 8, y: AXIS - 30, tex: `t = ${t.toFixed(1)}`, anchor: 'n' },
  ];
  return (
    <Diagram
      title="The t-statistic is a distance in standard errors"
      ariaLabel={`A number line in percent a year, marked every standard error, ${s.toFixed(2)} points, from zero. A bell centred on zero shows where the sample mean would land if the true mean were zero. The market's annual mean, ${m.toFixed(1)}%, sits ${t.toFixed(1)} standard errors to the right of zero, far beyond the bell. Above it, a bracket marks two standard errors on each side, from ${band.lo.toFixed(1)}% to ${band.hi.toFixed(1)}%.`}
      caption={`Data: ff3-monthly, July 1926 to August 2026, in percent a year. The bell is the normal with mean 0 and standard deviation one standard error, $${s.toFixed(2)}\\%$: where $12\\bar R^e$ would land if the true mean were zero. Grey ticks: one standard error apart.`}
      width={W}
      height={H}
      labels={labels}
    >
      <polygon points={`${px(-3.2 * s)},${AXIS} ${bell.join(' ')} ${px(3.2 * s)},${AXIS}`}
        style={{ fill: 'var(--c-prob)', fillOpacity: 0.25, stroke: 'var(--c-prob)', strokeWidth: 1.5 }} />
      <line x1={px(LO)} y1={AXIS} x2={px(HI)} y2={AXIS} style={{ stroke: 'var(--axis)', strokeWidth: 1.5 }} />
      {ticks.map((v) => (
        <line key={v} x1={px(v)} y1={AXIS - 5} x2={px(v)} y2={AXIS + 5} style={{ stroke: 'var(--text-muted)', strokeWidth: Math.abs(v) < 1e-9 ? 2.5 : 1 }} />
      ))}
      {/* steps of one standard error from 0 to the estimate */}
      {ticks.filter((v) => v >= 0 && v < m).map((v) => (
        <path key={`arc${v}`} d={`M ${px(v)} ${AXIS - 6} Q ${(px(v) + px(Math.min(v + s, m))) / 2} ${AXIS - 22} ${px(Math.min(v + s, m))} ${AXIS - 6}`}
          style={{ fill: 'none', stroke: 'var(--text)', strokeWidth: 1, strokeDasharray: '3 3' }} />
      ))}
      <circle cx={px(m)} cy={AXIS} r={5} style={{ fill: 'var(--c-model)' }} />
      <line x1={px(band.lo)} y1={band.y} x2={px(band.hi)} y2={band.y} style={{ stroke: 'var(--c-model)', strokeWidth: 2.5 }} />
      {[band.lo, band.hi].map((v) => (
        <line key={v} x1={px(v)} y1={band.y - 7} x2={px(v)} y2={band.y + 7} style={{ stroke: 'var(--c-model)', strokeWidth: 2.5 }} />
      ))}
      <line x1={px(m)} y1={band.y + 36} x2={px(m)} y2={AXIS - 6} style={{ stroke: 'var(--c-model)', strokeWidth: 1, strokeDasharray: '2 3' }} />
    </Diagram>
  );
}
