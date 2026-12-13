import { Line, Plot, Point, Vector } from 'mafs';
import { useMemo, useState } from 'react';
import { sampleCovariance } from '../../lib/finance/portfolio';
import { applyCovariance, directionCovariance, directionVariance, eigenWeights, twoSeriesPCA, unitDirection } from '../../lib/stats/pca';
import { Button, Segmented, Slider } from '../ui/controls';
import { RichText } from '../ui/Tex';
import { WidgetFrame } from '../ui/WidgetFrame';
import { useElementWidth, useTweened } from './animation';
import { extent, niceTicks } from './format';
import { Label, PlotFrame } from './PlotFrame';
import { PRESETS, presetPanel, seriesName, usePcaData } from './pcaSample';

type View = 'cloud' | 'coordinates';
const HEIGHT = 360;
const CURVE_HEIGHT = 210;
// PlotFrame's default margins: the cloud needs them to give both axes the same scale.
const MARGIN_X = 48 + 30;
const MARGIN_Y = 14 + 44;
/** The pair the chapter's hook and PCAExplorer's cloud open on: largest growth across, smallest value up. */
const PAIR = PRESETS.ff25.pair;
const SCALE = PRESETS.ff25.scale;
const DEG = Math.PI / 180;

const num = (v: number, digits = 1) => `${v < 0 ? '−' : ''}${Math.abs(v).toFixed(digits)}`;

/**
 * Chapter 6: spin a unit direction w = (cos θ, sin θ) through the cloud of two portfolios' monthly returns.
 * "cloud" draws each month's shadow on the line along w, the variance of the shadows w'Σw (6.1), and the arrow Σw,
 * which lines up with w only on the principal axes (6.2). The curve below is w'Σw against θ: a wave between ℓ_2 and
 * ℓ_1 (6.4, 6.5), with the variance left across the line (lost when one number is kept) as its mirror image.
 * "coordinates" redraws each month as (position along w, position across w): at θ_1 the two are uncorrelated (6.6).
 */
export default function DirectionSpin() {
  const { data, failed } = usePcaData();
  const [view, setView] = useState<View>('cloud');
  const [degrees, setDegrees] = useState(0);
  const shown = useTweened(degrees, 350);
  const [ref, width] = useElementWidth<HTMLDivElement>();

  const pair = useMemo(() => {
    if (!data) return null;
    const panel = presetPanel('ff25', data.ff25, data.gsw);
    const points = panel.X.map((row) => [row[PAIR[0]] * SCALE, row[PAIR[1]] * SCALE] as [number, number]);
    const covariance = sampleCovariance(points);
    const closed = twoSeriesPCA(covariance);
    const mean = [0, 1].map((j) => points.reduce((s, p) => s + p[j], 0) / points.length) as [number, number];
    const loadings = [unitDirection(closed.angle), unitDirection(closed.angle + Math.PI / 2)];
    return { panel, points, covariance, closed, mean, loadings };
  }, [data]);

  const title = 'Spin a direction through the cloud';
  if (!pair) {
    return (
      <WidgetFrame title={title} ariaLabel="A cloud of monthly returns of two portfolios with a direction that can be turned. The data is loading." plotHeight={HEIGHT + CURVE_HEIGHT}
        // The same <div ref> as below, so that useElementWidth measures it from the first render on.
        plot={<div ref={ref}><p style={{ padding: '1rem', margin: 0, color: 'var(--text-muted)' }}>{failed ? 'The data did not load.' : 'Loading the data…'}</p></div>}
        readout={<p>{failed ? 'The data did not load.' : 'Loading the data…'}</p>} />
    );
  }

  const { panel, points, covariance, closed, mean, loadings } = pair;
  const [l1, l2] = closed.values;
  const total = l1 + l2;
  const topDegrees = closed.angle / DEG;
  const theta = shown * DEG;
  const w = unitDirection(theta);
  const across = unitDirection(theta + Math.PI / 2);
  const along = directionVariance(covariance, w);
  const sigmaW = applyCovariance(covariance, w);
  const c = eigenWeights(loadings, w);
  // Angle between w and Σw, in [0°, 90°]: Σw points along w only on the principal axes.
  const gap = Math.acos(Math.min(1, Math.abs(w[0] * sigmaW[0] + w[1] * sigmaW[1]) / Math.hypot(...sigmaW))) / DEG;
  const coords = points.map(([px, py]) => {
    const d = [px - mean[0], py - mean[1]];
    return [w[0] * d[0] + w[1] * d[1], across[0] * d[0] + across[1] * d[1]] as [number, number];
  });
  const coordCov = sampleCovariance(coords);
  const coordCorr = directionCovariance(covariance, w, across) / Math.sqrt(along * directionVariance(covariance, across));
  const nameX = seriesName('ff25', panel, PAIR[0]);
  const nameY = seriesName('ff25', panel, PAIR[1]);

  let top = <div />;
  if (width > 0) {
    const shownPoints = view === 'cloud' ? points : coords;
    const [xLo, xHi] = view === 'cloud' ? extent(shownPoints.map(([px]) => px)) : [-1, 1].map((s) => s * Math.max(...coords.map(([a, b]) => Math.hypot(a, b))));
    const [yLo, yHi] = view === 'cloud' ? extent(shownPoints.map(([, py]) => py)) : [xLo, xHi];
    const wPx = Math.max(width - MARGIN_X, 1);
    const hPx = HEIGHT - MARGIN_Y;
    // One data unit is the same number of pixels across and up, so right angles look right.
    const unit = Math.max((1.06 * (xHi - xLo)) / wPx, (1.12 * (yHi - yLo)) / hPx);
    const [mx, my] = [(xLo + xHi) / 2, (yLo + yHi) / 2];
    const x: [number, number] = [mx - (wPx * unit) / 2, mx + (wPx * unit) / 2];
    const y: [number, number] = [my - (hPx * unit) / 2, my + (hPx * unit) / 2];
    const reach = 2.4 * Math.sqrt(l1);
    if (view === 'cloud') {
      const [cx, cy] = mean;
      // The part of the line through the mean along w that lies inside the data box, so it never crosses the axis labels.
      const reachIn = (c0: number, d: number, [lo, hi]: [number, number]) => (Math.abs(d) < 1e-12 ? [-Infinity, Infinity] : [(lo - c0) / d, (hi - c0) / d].sort((p, q) => p - q));
      const [ax, bx] = reachIn(cx, w[0], x);
      const [ay, by] = reachIn(cy, w[1], y);
      const [tLo, tHi] = [Math.max(ax, ay), Math.min(bx, by)];
      const wTip: [number, number] = [cx + reach * w[0], cy + reach * w[1]];
      const sTip: [number, number] = [cx + (reach * sigmaW[0]) / l1, cy + (reach * sigmaW[1]) / l1];
      top = (
        <PlotFrame
          x={x} y={y} height={HEIGHT}
          xTicks={niceTicks(x[0], x[1], 6)} yTicks={niceTicks(y[0], y[1], 5)}
          formatX={(v) => num(v, 0)} formatY={(v) => num(v, 0)}
          xLabel={`${nameX}, % a month`} yLabel={`${nameY}, % a month`}
        >
          {points.map(([px, py], i) => {
            const s = w[0] * (px - cx) + w[1] * (py - cy);
            return <Line.Segment key={`e${i}`} point1={[px, py]} point2={[cx + s * w[0], cy + s * w[1]]} color="var(--c-error)" weight={1} opacity={0.25} />;
          })}
          {points.map(([px, py], i) => <Point key={`p${i}`} x={px} y={py} color="var(--c-data)" opacity={0.55} svgCircleProps={{ r: 2.2 }} />)}
          <Line.Segment point1={[cx + tLo * w[0], cy + tLo * w[1]]} point2={[cx + tHi * w[0], cy + tHi * w[1]]} color="var(--text)" weight={1.5} opacity={0.6} />
          {points.map(([px, py], i) => {
            const s = w[0] * (px - cx) + w[1] * (py - cy);
            return <Point key={`s${i}`} x={cx + s * w[0]} y={cy + s * w[1]} color="var(--c-factor)" opacity={0.5} svgCircleProps={{ r: 1.8 }} />;
          })}
          <Vector tail={[cx, cy]} tip={sTip} color="var(--text-muted)" weight={2.5} style="dashed" />
          <Vector tail={[cx, cy]} tip={wTip} color="var(--text)" weight={3} />
          <Label x={wTip[0]} y={wTip[1]} attach="se" attachDistance={6} size={13}>w</Label>
          <Label x={sTip[0]} y={sTip[1]} attach="nw" attachDistance={6} size={13} color="var(--text-muted)">Σw</Label>
        </PlotFrame>
      );
    } else {
      top = (
        <PlotFrame
          x={x} y={y} height={HEIGHT}
          xTicks={niceTicks(x[0], x[1], 6)} yTicks={niceTicks(y[0], y[1], 5)}
          formatX={(v) => num(v, 0)} formatY={(v) => num(v, 0)}
          xLabel="position along w, %" yLabel="position across w, %"
          baseline={0}
        >
          <Line.Segment point1={[0, y[0]]} point2={[0, y[1]]} color="var(--axis)" weight={1} />
          {coords.map(([a, b], i) => <Point key={`q${i}`} x={a} y={b} color="var(--c-data)" opacity={0.55} svgCircleProps={{ r: 2.2 }} />)}
        </PlotFrame>
      );
    }
  }

  const vMax = Math.ceil((1.08 * total) / 20) * 20;
  const lostColor = 'var(--c-error)';
  const curve = (
    <PlotFrame
      x={[0, 180]} y={[0, vMax]} height={CURVE_HEIGHT}
      xTicks={[0, 30, 60, 90, 120, 150, 180]} yTicks={niceTicks(0, vMax, 4)}
      formatX={(v) => `${v}°`} formatY={(v) => num(v, 0)}
      xLabel="angle θ of the direction w" yLabel="variance, %²"
    >
      <Line.Segment point1={[0, l1]} point2={[180, l1]} color="var(--text-muted)" weight={1} style="dashed" />
      <Line.Segment point1={[0, l2]} point2={[180, l2]} color="var(--text-muted)" weight={1} style="dashed" />
      <Plot.OfX y={(d) => total - directionVariance(covariance, unitDirection(d * DEG))} color={lostColor} weight={1.5} style="dashed" />
      <Plot.OfX y={(d) => directionVariance(covariance, unitDirection(d * DEG))} color="var(--c-factor)" weight={2.5} />
      <Line.Segment point1={[shown, 0]} point2={[shown, vMax]} color="var(--text)" weight={1} opacity={0.5} />
      <Point x={shown} y={total - along} color={lostColor} svgCircleProps={{ r: 4 }} />
      <Point x={shown} y={along} color="var(--c-factor)" svgCircleProps={{ r: 5 }} />
      <Label x={topDegrees} y={l1} attach="n" attachDistance={6} size={12} color="var(--text-muted)">{`ℓ̂₁ = ${num(l1)}`}</Label>
      <Label x={topDegrees} y={l2} attach="s" attachDistance={6} size={12} color="var(--text-muted)">{`ℓ̂₂ = ${num(l2)}`}</Label>
    </PlotFrame>
  );

  const ariaLabel = view === 'cloud'
    ? `Scatter of ${points.length} months, ${nameX} across and ${nameY} up, in percent a month. A line through the mean points at ${num(shown, 0)} degrees; each month's shadow on it is marked, and thin lines join the months to their shadows. The shadows have variance ${num(along)} squared percent. A dashed arrow shows Sigma times w, ${num(gap, 0)} degrees away from w. Below, the variance along the line against the angle: a wave from ${num(l2)} at ${num((topDegrees + 90) % 180, 0)} degrees to ${num(l1)} at ${num(topDegrees, 0)} degrees, and the variance across the line as its mirror image.`
    : `The same ${points.length} months redrawn as position along the direction at ${num(shown, 0)} degrees, across, and position at a right angle to it, up. Their correlation is ${num(coordCorr, 2)}. Below, the variance along the line against the angle.`;

  return (
    <WidgetFrame
      title={title}
      ariaLabel={ariaLabel}
      plotHeight={HEIGHT + CURVE_HEIGHT}
      plot={<div ref={ref}>{top}{curve}</div>}
      controls={
        <>
          <Segmented label="Show" value={view} onChange={setView} options={[{ value: 'cloud', label: 'cloud' }, { value: 'coordinates', label: 'coordinates' }]} />
          <Slider label="Angle $\theta$ of the direction $\vv{w}$" value={degrees} min={0} max={180} step={1} onChange={setDegrees} format={(v) => `${v}°`} />
          <Button onClick={() => setDegrees(Math.round(topDegrees))}>Go to the top of the wave</Button>
        </>
      }
      readout={
        <>
          <p style={{ margin: '0 0 0.5rem' }}>
            {view === 'cloud'
              ? <><span style={{ color: 'var(--c-data)' }}>● months</span> · <span style={{ color: 'var(--c-factor)' }}>● shadows on the line</span> · <span style={{ color: 'var(--c-error)' }}>thin lines: distance across</span> · <span style={{ color: 'var(--text-muted)' }}>– – arrow: Σw</span></>
              : <><span style={{ color: 'var(--c-data)' }}>● months, in the coordinates of w</span></>}
            <br />
            <span style={{ color: 'var(--c-factor)' }}>solid curve: variance along w</span> · <span style={{ color: lostColor }}>– – dashed curve: variance across w</span>
          </p>
          <dl className="readout-grid">
            <dt><RichText>{'Direction $\\vv{w} = (\\cos\\theta, \\sin\\theta)$'}</RichText></dt>
            <dd>θ = {num(shown, 0)}°, w = ({num(w[0], 2)}, {num(w[1], 2)})</dd>
            <dt><RichText>{'Along $\\vv{w}$: $\\vv{w}\'\\hat{\\mm\\Sigma}\\vv{w}$'}</RichText></dt>
            <dd style={{ color: 'var(--c-factor)' }}>{num(along)} %², {num((100 * along) / total)}% of the total {num(total)}</dd>
            <dt><RichText>{'Mix of axes: $c_1^2$, $c_2^2$'}</RichText></dt>
            <dd>{num(c[0] ** 2, 2)}, {num(c[1] ** 2, 2)}; <RichText>{'$\\hat\\ell_1 c_1^2 + \\hat\\ell_2 c_2^2$'}</RichText> = {num(l1 * c[0] ** 2 + l2 * c[1] ** 2)}</dd>
            {view === 'cloud' ? (
              <>
                <dt><RichText>{'Angle between $\\vv{w}$ and $\\hat{\\mm\\Sigma}\\vv{w}$'}</RichText></dt>
                <dd>{num(gap, 0)}°{gap < 0.5 ? ': w is a principal axis' : ''}</dd>
              </>
            ) : (
              <>
                <dt>Variance of the positions along, across</dt>
                <dd>{num(coordCov[0][0])}, {num(coordCov[1][1])} %²</dd>
                <dt>Correlation of along and across</dt>
                <dd>{num(coordCorr, 2)}{Math.abs(coordCorr) < 0.005 ? ': uncorrelated' : ''}</dd>
              </>
            )}
            <dt>Across w: lost if you keep one number</dt>
            <dd style={{ color: lostColor }}>{num(total - along)} %²</dd>
          </dl>
        </>
      }
      caption={`Data: ff25-size-bm-monthly (Kenneth French Data Library), value-weighted monthly returns of ${nameX} and ${nameY}, ${panel.dates[0].slice(0, 7)} to ${panel.dates.at(-1)!.slice(0, 7)}, in percent. $\\hat{\\mm\\Sigma}$ is their sample covariance matrix. The arrow $\\hat{\\mm\\Sigma}\\vv{w}$ is drawn shrunk by $\\hat\\ell_1$. Along plus across always adds up to the total variance, ${num(total)} %².`}
    />
  );
}
