import { Line, Point, Polygon, Polyline } from 'mafs';
import { useMemo, useState } from 'react';
import { fitAR1 } from '../../lib/finance/predictive';
import { ar1PhiStandardError, fitVAR1, halfLife, halfLifeApprox } from '../../lib/stats/var';
import { Segmented, Slider } from '../ui/controls';
import { RichText } from '../ui/Tex';
import { WidgetFrame } from '../ui/WidgetFrame';
import { Label, PlotFrame } from './PlotFrame';
import { useValuation } from './persistenceSample';

type Preset = 'dp' | 'default';
const HEIGHT = 300;
const PHI_LO = 0.95;
const PHI_HI = 1;
const TOP_YEARS = 40;
export const HALF_LIFE_DEFAULT = { phi: 0.98, T: 600 };

const years = (months: number) => (Number.isFinite(months) ? `${(months / 12).toFixed(1)} years` : 'never');
const curve = (f: (phi: number) => number): [number, number][] => {
  const out: [number, number][] = [];
  for (let phi = PHI_LO; phi < PHI_HI; phi += 0.00005) {
    const h = f(phi) / 12;
    if (h > TOP_YEARS) break;
    out.push([phi, h]);
  }
  return out;
};
const EXACT = curve(halfLife);
const SHORTCUT = curve(halfLifeApprox);

/**
 * Chapter 5: the half-life h = log(1/2)/log φ against φ near 1 (equation 5.9), next to the shortcut log 2/(1 − φ)
 * (5.10). With `band`, the strip φ ± 2 se, se = sqrt((1 − φ²)/(T − 1)) from (5.13), shows which half-lives a sample
 * of T months cannot rule out. The "dp" preset takes φ̂ and T from the shiller-monthly log dividend–price ratio.
 */
export default function HalfLifeCurve({ band = true }: { band?: boolean }) {
  const { data, failed } = useValuation();
  const [preset, setPreset] = useState<Preset>('dp');
  const [phiMoved, setPhi] = useState<number | null>(null);
  const [yearsMoved, setYears] = useState<number | null>(null);
  const dp = useMemo(() => data && { phi: fitAR1(data.dp).phi, T: data.dp.length, se: fitVAR1([data.dp]).standardErrors[0][0] }, [data]);

  const base = preset === 'dp' ? dp : HALF_LIFE_DEFAULT;
  const title = band ? 'Which half-lives the data allow' : 'The half-life climbs without limit as persistence nears 1';
  if (!base) {
    const msg = failed ? 'The data did not load.' : 'Loading the data…';
    return <WidgetFrame title={title} ariaLabel="The half-life against phi. The data is loading." plotHeight={HEIGHT}
      plot={<p style={{ padding: '1rem', margin: 0, color: 'var(--text-muted)' }}>{msg}</p>} readout={<p>{msg}</p>} />;
  }
  const phi = phiMoved ?? base.phi;
  const T = yearsMoved !== null ? Math.round(yearsMoved * 12) : base.T;
  const h = halfLife(phi);
  const hApprox = halfLifeApprox(phi);
  const se = ar1PhiStandardError(phi, T);
  const lo = phi - 2 * se;
  const hi = phi + 2 * se;
  const hLo = lo > 0 ? halfLife(lo) : 0;
  const hHi = hi < 1 ? halfLife(hi) : Infinity;
  const relative = se / (1 - phi);
  const showDpSe = preset === 'dp' && dp && phiMoved === null && yearsMoved === null;
  const yOf = (months: number) => Math.min(months / 12, TOP_YEARS);
  const stripLo = Math.max(lo, PHI_LO);
  const stripHi = Math.min(hi, PHI_HI);

  const onPreset = (value: Preset) => {
    setPreset(value);
    setPhi(null);
    setYears(null);
  };

  const plot = (
    <PlotFrame x={[PHI_LO, PHI_HI]} y={[0, TOP_YEARS]} height={HEIGHT} xTicks={[0.95, 0.96, 0.97, 0.98, 0.99, 1]} yTicks={[0, 10, 20, 30, 40]}
      formatX={(v) => v.toFixed(2)} xLabel="persistence φ (monthly)" yLabel="half-life (years)">
      {band && stripHi > stripLo && (
        <Polygon points={[[stripLo, 0], [stripHi, 0], [stripHi, TOP_YEARS], [stripLo, TOP_YEARS]]} color="var(--c-model)" weight={0} fillOpacity={0.14} />
      )}
      <Line.Segment point1={[1, 0]} point2={[1, TOP_YEARS]} color="var(--text-muted)" weight={1.5} style="dashed" />
      <Polyline points={SHORTCUT} color="var(--text-muted)" weight={2} strokeStyle="dashed" fillOpacity={0} />
      <Polyline points={EXACT} color="var(--text)" weight={2.5} fillOpacity={0} />
      {band && (
        <>
          <Line.Segment point1={[PHI_LO, yOf(hLo)]} point2={[Math.max(lo, PHI_LO), yOf(hLo)]} color="var(--c-model)" weight={1.5} style="dashed" />
          <Label x={PHI_LO} y={yOf(hLo)} attach="ne" attachDistance={5} size={12} color="var(--c-model)">{years(hLo)}</Label>
          <Label x={stripHi} y={TOP_YEARS} attach="sw" attachDistance={6} size={12} color="var(--c-model)">{Number.isFinite(hHi) ? years(hHi) : 'to never'}</Label>
        </>
      )}
      {h / 12 <= TOP_YEARS && <Point x={phi} y={h / 12} color="var(--c-model)" svgCircleProps={{ r: 5.5 }} />}
      <Label x={0.951} y={TOP_YEARS * 0.55} attach="e" attachDistance={0} size={12} color="var(--text)">exact (solid) and shortcut (dashed) almost coincide</Label>
    </PlotFrame>
  );

  return (
    <WidgetFrame
      title={title}
      ariaLabel={`The half-life in years rises with phi and has no limit at phi = 1; a dashed shortcut curve log 2/(1 − phi) lies just above it. At phi = ${phi.toFixed(4)} the half-life is ${years(h)}.`
        + (band ? ` With ${T} months, two standard errors of ${se.toFixed(4)} each side span phi from ${lo.toFixed(4)} to ${hi.toFixed(4)}, half-lives from ${years(hLo)} to ${years(hHi)}.` : '')}
      plotHeight={HEIGHT}
      plot={plot}
      controls={
        <>
          <Segmented label="Preset" value={preset} onChange={onPreset} options={[
            { value: 'dp', label: 'shiller-monthly dp' },
            { value: 'default', label: 'default example' },
          ]} />
          <Slider label="Persistence $\phi$" value={phi} min={PHI_LO} max={0.999} step={0.0001} onChange={setPhi} format={(v) => v.toFixed(4)} color="var(--c-model)" />
          {band && <Slider label="Sample length (years)" value={T / 12} min={10} max={300} step={0.5} onChange={setYears} format={(v) => v.toFixed(1)} />}
        </>
      }
      readout={
        <dl className="readout-grid">
          <dt><RichText>{'Half-life $\\log(1/2)/\\log\\phi$'}</RichText></dt>
          <dd style={{ color: 'var(--c-model)' }}>{h.toFixed(1)} months ({years(h)})</dd>
          <dt><RichText>{'Shortcut $\\log 2/(1 - \\phi)$'}</RichText></dt>
          <dd>{hApprox.toFixed(1)} months ({years(hApprox)})</dd>
          {band && (
            <>
              <dt><RichText>{`Standard error $\\sqrt{(1 - \\phi^2)/(T - 1)}$, $T = ${T}$`}</RichText></dt>
              <dd>{se.toFixed(4)}</dd>
              <dt><RichText>{'Band $\\phi \\pm 2\\,\\mathrm{se}$'}</RichText></dt>
              <dd>{lo.toFixed(4)} to {hi.toFixed(4)}</dd>
              <dt>Half-lives in the band</dt>
              <dd style={{ color: 'var(--c-model)' }}>{years(hLo)} to {years(hHi)}</dd>
              <dt><RichText>{'Half-lives the sample holds, $T/h$'}</RichText></dt>
              <dd>{(T / h).toFixed(1)}</dd>
              <dt><RichText>{'Relative error $\\mathrm{se}/(1 - \\phi)$'}</RichText></dt>
              <dd>{relative.toFixed(2)}</dd>
              {showDpSe && (
                <>
                  <dt>The regression's own standard error</dt>
                  <dd>{dp.se.toFixed(4)}: half-lives {years(halfLife(dp.phi - 2 * dp.se))} to {dp.phi + 2 * dp.se < 1 ? years(halfLife(dp.phi + 2 * dp.se)) : 'never'}</dd>
                </>
              )}
            </>
          )}
        </dl>
      }
      caption={band
        ? `No data in the curve; the preset copies $\\hat\\phi$ and $T$ of the shiller-monthly log dividend–price ratio${data ? `, ${data.dates[0].slice(0, 7)} to ${data.dates.at(-1)!.slice(0, 7)}` : ''}. Monthly persistence. Shaded: $\\phi \\pm 2$ standard errors from (5.13); the dashed line at $\\phi = 1$ marks where the half-life becomes infinite. Half-lives above 40 years are off the chart.`
        : 'Monthly persistence; no data in the curve. Solid: the exact half-life (5.9). Dashed: the shortcut (5.10), which runs so close above it that the two lines almost coincide (the readout gives both). The vertical dashed line is $\\phi = 1$, where the half-life is infinite. Half-lives above 40 years are off the chart.'}
    />
  );
}
