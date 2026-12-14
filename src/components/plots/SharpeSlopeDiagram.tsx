import { Diagram, type DiagramLabel } from './Diagram';
import { MARKET } from './marketSample';

const W = 360;
const H = 230;
const VOL_MAX = 21; // percent
const MEAN_MAX = 14.5;
const X = (vol: number) => 50 + (vol / VOL_MAX) * 280;
const Y = (mean: number) => 195 - (mean / MEAN_MAX) * 175;

/**
 * Chapter 2, equations 2.11 to 2.13: the Sharpe ratio is the slope of the ray from the origin to a point
 * (volatility, mean). Annualising moves the market's point √12 times further right and 12 times higher, so the
 * slope grows by √12. The bar of two standard errors on the annual mean turns into a fan of slopes. From
 * ff3-monthly, in percent. Static.
 */
export default function SharpeSlopeDiagram() {
  const m = { vol: MARKET.sd * 100, mean: MARKET.mean * 100 };
  const a = { vol: MARKET.annVol * 100, mean: MARKET.annMean * 100 };
  const lo = a.mean - 2 * MARKET.annSe * 100;
  const hi = a.mean + 2 * MARKET.annSe * 100;
  const ray = (slope: number) => ({ x2: X(Math.min(VOL_MAX, MEAN_MAX / slope)), y2: Y(Math.min(VOL_MAX * slope, MEAN_MAX)) });
  const labels: DiagramLabel[] = [
    { x: X(0), y: Y(0) + 6, tex: '0', anchor: 's', color: 'var(--text-muted)' },
    { x: X(20), y: Y(0) + 6, tex: '20', anchor: 's', color: 'var(--text-muted)' },
    { x: X(0) - 6, y: Y(10), tex: '10', anchor: 'w', color: 'var(--text-muted)' },
    { x: X(VOL_MAX), y: Y(0) - 6, tex: '\\text{volatility, \\%}', anchor: 'nw', color: 'var(--text-muted)' },
    { x: X(0) + 6, y: Y(MEAN_MAX), tex: '\\text{mean, \\%}', anchor: 'se', color: 'var(--text-muted)' },
    { x: X(m.vol) + 2, y: Y(m.mean) + 6, tex: `\\text{a month: } ${MARKET.sr.toFixed(2)}`, anchor: 'se', color: 'var(--c-model)' },
    { x: X(a.vol) - 10, y: Y(a.mean) + 6, tex: `\\text{a year: } ${MARKET.srAnn.toFixed(2)}`, anchor: 'sw', color: 'var(--c-model)' },
    { x: X(a.vol) - 8, y: Y(hi), tex: `${(hi / a.vol).toFixed(2)}`, anchor: 'w', color: 'var(--c-model)' },
    { x: X(a.vol) - 8, y: Y(lo) + 4, tex: `${(lo / a.vol).toFixed(2)}`, anchor: 'w', color: 'var(--c-model)' },
  ];
  return (
    <Diagram
      title="The Sharpe ratio is a slope"
      ariaLabel={`Mean excess return against volatility, in percent. The market's monthly point, volatility ${m.vol.toFixed(2)} and mean ${m.mean.toFixed(2)}, lies on a ray from the origin of slope ${MARKET.sr.toFixed(2)}, the monthly Sharpe ratio. Its annual point, volatility ${a.vol.toFixed(1)} and mean ${a.mean.toFixed(1)}, lies on a steeper ray of slope ${MARKET.srAnn.toFixed(2)}. A vertical bar of two standard errors on the annual mean, ${lo.toFixed(1)} to ${hi.toFixed(1)}, spans a fan of rays with slopes ${(lo / a.vol).toFixed(2)} to ${(hi / a.vol).toFixed(2)}.`}
      caption="Data: ff3-monthly, July 1926 to August 2026. The slope of the ray from the origin to a point is its mean over its volatility, the Sharpe ratio. Annualising multiplies the mean by 12 and the volatility by $\sqrt{12}$, so the slope grows by $12/\sqrt{12} = \sqrt{12}$. The shaded fan: the slopes that the bar of two standard errors on the annual mean allows."
      width={W}
      height={H}
      labels={labels}
    >
      <polygon points={`${X(0)},${Y(0)} ${ray(hi / a.vol).x2},${ray(hi / a.vol).y2} ${X(VOL_MAX)},${Y(VOL_MAX * lo / a.vol)}`}
        style={{ fill: 'var(--c-model)', fillOpacity: 0.12 }} />
      <line x1={X(0)} y1={Y(0)} x2={X(VOL_MAX)} y2={Y(0)} style={{ stroke: 'var(--axis)', strokeWidth: 1.5 }} />
      <line x1={X(0)} y1={Y(0)} x2={X(0)} y2={Y(MEAN_MAX)} style={{ stroke: 'var(--axis)', strokeWidth: 1.5 }} />
      {[10, 20].map((v) => <line key={v} x1={X(v)} y1={Y(0)} x2={X(v)} y2={Y(0) + 4} style={{ stroke: 'var(--axis)', strokeWidth: 1 }} />)}
      <line x1={X(0) - 4} y1={Y(10)} x2={X(0)} y2={Y(10)} style={{ stroke: 'var(--axis)', strokeWidth: 1 }} />
      <line x1={X(0)} y1={Y(0)} {...ray(MARKET.sr)} style={{ stroke: 'var(--c-model)', strokeWidth: 1.2, strokeDasharray: '4 4' }} />
      <line x1={X(0)} y1={Y(0)} {...ray(MARKET.srAnn)} style={{ stroke: 'var(--c-model)', strokeWidth: 2 }} />
      <line x1={X(m.vol)} y1={Y(m.mean)} x2={X(a.vol)} y2={Y(a.mean)} style={{ stroke: 'var(--text-muted)', strokeWidth: 1, strokeDasharray: '2 3' }} />
      <line x1={X(a.vol)} y1={Y(lo)} x2={X(a.vol)} y2={Y(hi)} style={{ stroke: 'var(--c-model)', strokeWidth: 2.5 }} />
      {[lo, hi].map((v) => <line key={v} x1={X(a.vol) - 5} y1={Y(v)} x2={X(a.vol) + 5} y2={Y(v)} style={{ stroke: 'var(--c-model)', strokeWidth: 2.5 }} />)}
      <circle cx={X(m.vol)} cy={Y(m.mean)} r={4.5} style={{ fill: 'var(--bg-inset)', stroke: 'var(--c-model)', strokeWidth: 2 }} />
      <circle cx={X(a.vol)} cy={Y(a.mean)} r={5} style={{ fill: 'var(--c-model)' }} />
    </Diagram>
  );
}
