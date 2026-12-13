import { Line, Polygon, Polyline } from 'mafs';
import { useMemo, useState } from 'react';
import { arithmeticMean, sampleVariance } from '../../lib/finance/returns';
import { annualiseMean, meanStandardError } from '../../lib/stats/moments';
import { runningSum } from '../../lib/stats/precision';
import { Slider } from '../ui/controls';
import { RichText } from '../ui/Tex';
import { WidgetFrame } from '../ui/WidgetFrame';
import { useTweened } from './animation';
import { niceTicks } from './format';
import { Label, PlotFrame } from './PlotFrame';
import { useMarketExcess } from './meanSampling';

const HEIGHT = 320;
const MIN_T = 122;

const pct = (v: number, digits = 1) => `${v < 0 ? '−' : ''}${Math.abs(v * 100).toFixed(digits)}%`;
const monthYear = (iso: string) =>
  new Date(`${iso}T00:00:00Z`).toLocaleDateString('en-US', { month: 'short', year: 'numeric', timeZone: 'UTC' });
/** Decimal year at the start of the month of an ISO date: 1926-07-01 → 1926.5. */
const startOf = (iso: string) => Number(iso.slice(0, 4)) + (Number(iso.slice(5, 7)) - 1) / 12;

/**
 * Chapter 2: the running sum of the market's monthly excess returns over its last T months. The sample mean is
 * the slope of the chord from the start to the end of the path, so only the two ends matter. The fan holds the
 * slopes within two standard errors of the mean: it ends 2σ̂√T above and below the path's end.
 */
export default function DriftFan({ initialT = 1202 }: { initialT?: number }) {
  const { data, failed } = useMarketExcess();
  const [T, setT] = useState(initialT);

  const fit = useMemo(() => {
    if (!data) return null;
    const n = Math.min(T, data.excess.length);
    const x = data.excess.slice(-n);
    const dates = data.dates.slice(-n);
    const sum = runningSum(x);
    const mean = arithmeticMean(x);
    const se = meanStandardError(x);
    const x0 = startOf(dates[0]);
    return {
      n, dates, mean, se, sd: Math.sqrt(sampleVariance(x)),
      x0, x1: x0 + n / 12,
      path: sum.map((s, i) => [x0 + i / 12, s] as [number, number]),
      end: sum[n],
      // The fan's half-width at the end: T × 2 se = 2σ̂√T.
      half: n * 2 * se,
    };
  }, [data, T]);

  const lo = useTweened(fit ? Math.min(0, ...fit.path.map((p) => p[1]), fit.end - fit.half) : -1);
  const hi = useTweened(fit ? Math.max(...fit.path.map((p) => p[1]), fit.end + fit.half) * 1.08 : 9);
  const yr = [lo - (hi - lo) * 0.04, hi] as [number, number];

  const plot = fit ? (
    <PlotFrame
      x={[fit.x0, fit.x1]}
      y={yr}
      height={HEIGHT}
      xTicks={niceTicks(fit.x0, fit.x1, 6)}
      yTicks={niceTicks(yr[0], yr[1], 5)}
      formatX={(v) => String(Math.round(v))}
      formatY={(v) => `${Math.round(v * 100)}%`}
      xLabel="year"
      yLabel="sum of excess returns"
      marginLeft={56}
    >
      <Polygon
        points={[[fit.x0, 0], [fit.x1, fit.end - fit.half], [fit.x1, fit.end + fit.half]]}
        color="var(--c-model)" fillOpacity={0.12} weight={1}
      />
      <Line.Segment point1={[fit.x0, 0]} point2={[fit.x1, 0]} color="var(--text-muted)" weight={1} style="dashed" />
      <Polyline points={fit.path} color="var(--c-return)" weight={1.5} fillOpacity={0} />
      <Line.Segment point1={[fit.x0, 0]} point2={[fit.x1, fit.end]} color="var(--c-model)" weight={2.5} style="dashed" />
      <Label x={fit.x1} y={fit.end + fit.half} attach="w" attachDistance={6} size={12} color="var(--c-model)">+2 s.e.</Label>
      <Label x={fit.x1} y={fit.end - fit.half} attach="sw" attachDistance={6} size={12} color="var(--c-model)">−2 s.e.</Label>
      <Label x={fit.x0 + (fit.x1 - fit.x0) * 0.98} y={0} attach="nw" attachDistance={4} size={12} color="var(--text-muted)">zero mean</Label>
    </PlotFrame>
  ) : (
    <p style={{ padding: '1rem', margin: 0, color: 'var(--text-muted)' }}>{failed ? 'The data did not load.' : 'Loading the data…'}</p>
  );

  const range = fit ? `${monthYear(fit.dates[0])}–${monthYear(fit.dates.at(-1)!)}` : '';
  return (
    <WidgetFrame
      title="The mean is the slope of a chord"
      ariaLabel={
        fit
          ? `Running sum of the market's monthly excess returns, ${range}, ${fit.n} months. It ends at ${pct(fit.end, 0)}. A dashed chord from the start to the end has slope ${pct(annualiseMean(fit.mean))} a year, the annual mean. A shaded fan from the start holds the slopes within two standard errors, ${pct(annualiseMean(fit.mean - 2 * fit.se))} to ${pct(annualiseMean(fit.mean + 2 * fit.se))} a year; the flat line of a zero mean lies ${(fit.mean / fit.se).toFixed(1)} standard errors below the chord's slope.`
          : 'Running sum of monthly market excess returns. The data is loading.'
      }
      plotHeight={HEIGHT}
      plot={plot}
      controls={
        <Slider label="Sample: the last $T$ months" value={T} min={MIN_T} max={1202} step={12} onChange={setT}
          format={(v) => `${v.toLocaleString('en-US')} months (${(v / 12).toFixed(1)} years)`} />
      }
      readout={
        fit ? (
          <>
            <p style={{ margin: '0 0 0.5rem' }}>
              <span style={{ color: 'var(--c-return)' }}>— path: running sum</span>
              {' · '}<span style={{ color: 'var(--c-model)' }}>– – chord: slope = mean</span>
              {' · '}<span style={{ color: 'var(--c-model)' }}>▲ fan: ±2 s.e.</span>
            </p>
            <dl className="readout-grid">
              <dt>Sample</dt>
              <dd>{range}, {fit.n.toLocaleString('en-US')} months</dd>
              <dt><RichText>{'End of the path $\\sum_t R^e_t = T\\bar R^e$'}</RichText></dt>
              <dd>{pct(fit.end, 1)}</dd>
              <dt><RichText>{'Chord slope $12\\bar R^e$'}</RichText></dt>
              <dd style={{ color: 'var(--c-model)' }}>{pct(annualiseMean(fit.mean))} a year</dd>
              <dt><RichText>{'Standard error $12\\hat\\sigma/\\sqrt{T}$'}</RichText></dt>
              <dd>{pct(annualiseMean(fit.se))} a year</dd>
              <dt>Fan: slopes within ±2 s.e.</dt>
              <dd>{pct(annualiseMean(fit.mean - 2 * fit.se))} to {pct(annualiseMean(fit.mean + 2 * fit.se))} a year</dd>
              <dt><RichText>{'Fan at the end, $\\pm 2\\hat\\sigma\\sqrt{T}$'}</RichText></dt>
              <dd>±{pct(fit.half, 1)}</dd>
              <dt><RichText>{'$t = \\bar R^e / \\widehat{\\mathrm{se}}$'}</RichText></dt>
              <dd>{(fit.mean / fit.se).toFixed(1)}</dd>
            </dl>
          </>
        ) : (
          <p>{failed ? 'The data did not load.' : 'Loading the data…'}</p>
        )
      }
      caption={"Data: ff3-monthly (Kenneth French Data Library), Mkt-RF, the value-weighted US market minus the one-month T-bill. The path adds up the monthly excess returns without compounding. Its end over the number of years is 12 times the monthly mean, the slope of the chord. Fan: slopes $12(\\bar R^e \\pm 2\\,\\widehat{\\mathrm{se}})$, with $\\widehat{\\mathrm{se}} = \\hat\\sigma/\\sqrt{T}$ a month."}
    />
  );
}
