import { Line, Point, Polyline } from 'mafs';
import { useMemo, useState } from 'react';
import { Segmented, Select, Slider } from '../ui/controls';
import { RichText } from '../ui/Tex';
import { WidgetFrame } from '../ui/WidgetFrame';
import { extent, niceTicks } from './format';
import { Label, PlotFrame } from './PlotFrame';
import { monthName, useValuation, valuationForecast, valuationModels, type Model } from './persistenceSample';

const PANEL_HEIGHT = 190;
const PLANE_HEIGHT = 340;
export type VARView = 'time' | 'plane';
const WINDOW = 240;
export const ORIGINS = ['2023-06-01', '1999-12-01', '1979-12-01', '1932-06-01'] as const;
type Origin = (typeof ORIGINS)[number];

const pct = (v: number, digits = 1) => `${(v * 100).toFixed(digits)}%`;
const num = (v: number, digits = 3) => v.toFixed(digits);

/**
 * Chapter 5: the log dividend–price and log earnings–price ratios from shiller-monthly,
 * stacked, with their joint VAR(1) forecast E_t[x_{t+k}] = mean + A^k (x_t − mean) from a
 * chosen month, the path that really followed, and the forecast of two separate AR(1)s.
 * "time" draws each ratio against time; "plane" draws the gap vector x̃ = x − mean as a point in the plane,
 * so each month of the forecast multiplies the point by A and the path ends at the mean, the origin.
 */
export default function VARForecast({ view: initialView = 'time' }: { view?: VARView }) {
  const { data, failed } = useValuation();
  const [viewMode, setViewMode] = useState<VARView>(initialView);
  const [origin, setOrigin] = useState<Origin>(ORIGINS[0]);
  const [model, setModel] = useState<Model>('var');
  const [k, setK] = useState(120);
  const models = useMemo(() => data && valuationModels(data), [data]);

  const view = useMemo(() => {
    if (!data || !models) return null;
    const t = data.dates.indexOf(origin);
    const start = Math.max(0, t - WINDOW);
    const end = Math.min(data.dates.length - 1, t + WINDOW);
    const step = 1 / 12;
    const forecast = Array.from({ length: k + 1 }, (_, j) => valuationForecast(models, data, t, j, model));
    const mean = model === 'var' ? models.var.mean : [models.dp.mean[0], models.ep.mean[0]];
    return { t, start, end, forecast, mean, x0: data.years[t] - WINDOW * step, x1: data.years[t] + WINDOW * step, step };
  }, [data, models, origin, k, model]);

  const panel = (i: 0 | 1, name: string) => {
    if (!data || !view) return null;
    const series = i === 0 ? data.dp : data.ep;
    const history = series.slice(view.start, view.t + 1).map((v, j) => [data.years[view.start + j], Math.exp(v)] as [number, number]);
    const after = series.slice(view.t, view.end + 1).map((v, j) => [data.years[view.t + j], Math.exp(v)] as [number, number]);
    const forecast = view.forecast.map((z, j) => [data.years[view.t] + j * view.step, Math.exp(z[i])] as [number, number]);
    const level = Math.exp(view.mean[i]);
    const [lo, hi] = extent([...history, ...after, ...forecast].map(([, v]) => v).concat(level));
    const pad = (hi - lo) * 0.1;
    const yLo = Math.max(0, lo - pad);
    const yHi = hi + 2 * pad;
    const xTicks = niceTicks(view.x0, view.x1, 4).filter((x) => x >= view.x0 && x <= view.x1);
    return (
      <PlotFrame
        x={[view.x0, view.x1]}
        y={[yLo, yHi]}
        height={PANEL_HEIGHT}
        xTicks={xTicks}
        yTicks={niceTicks(yLo, yHi, 5)}
        formatY={(v) => pct(v, 0)}
        xLabel="year"
        yLabel={name}
      >
        <Line.Segment point1={[view.x0, level]} point2={[view.x1, level]} color="var(--c-model)" weight={1} opacity={0.5} />
        <Line.Segment point1={[data.years[view.t], yLo]} point2={[data.years[view.t], yHi]} color="var(--text-muted)" weight={1} opacity={0.4} />
        <Polyline points={after} color="var(--c-data)" weight={1.5} fillOpacity={0} strokeOpacity={0.35} />
        <Polyline points={history} color="var(--c-data)" weight={2} fillOpacity={0} />
        <Polyline points={forecast} color="var(--c-model)" weight={2.5} strokeStyle="dashed" fillOpacity={0} />
        <Point x={forecast.at(-1)![0]} y={forecast.at(-1)![1]} color="var(--c-model)" />
      </PlotFrame>
    );
  };

  const plane = () => {
    if (!data || !view) return null;
    const gap = (z: readonly number[]) => [z[0] - view.mean[0], z[1] - view.mean[1]] as [number, number];
    const forecast = view.forecast.map(gap);
    const last = Math.min(view.t + k, data.dates.length - 1);
    const actual = data.dp.slice(view.t, last + 1).map((v, j) => gap([v, data.ep[view.t + j]]));
    const all = [...forecast, ...actual, [0, 0] as [number, number]];
    const [xLo, xHi] = extent(all.map(([x]) => x));
    const [yLo, yHi] = extent(all.map(([, y]) => y));
    const px = (xHi - xLo) * 0.12 || 0.1;
    const py = (yHi - yLo) * 0.12 || 0.1;
    const yearly = forecast.filter((_, j) => j > 0 && j % 12 === 0);
    return (
      <PlotFrame
        x={[xLo - px, xHi + px]}
        y={[yLo - py, yHi + 2 * py]}
        height={PLANE_HEIGHT}
        xTicks={niceTicks(xLo - px, xHi + px, 5).filter((v) => v >= xLo - px && v <= xHi + px)}
        yTicks={niceTicks(yLo - py, yHi + 2 * py, 5)}
        formatX={(v) => num(v, 1)}
        formatY={(v) => num(v, 1)}
        xLabel="gap of log D/P"
        yLabel="gap of log E/P"
      >
        <Line.Segment point1={[xLo - px, 0]} point2={[xHi + px, 0]} color="var(--text-muted)" weight={1} opacity={0.5} />
        <Line.Segment point1={[0, yLo - py]} point2={[0, yHi + 2 * py]} color="var(--text-muted)" weight={1} opacity={0.5} />
        <Label x={0} y={0} attach="ne" attachDistance={6} size={12} color="var(--text-muted)">long-run level</Label>
        <Polyline points={actual} color="var(--c-data)" weight={1.5} fillOpacity={0} strokeOpacity={0.45} />
        <Polyline points={forecast} color="var(--c-model)" weight={2.5} strokeStyle="dashed" fillOpacity={0} />
        {yearly.map(([x, y], j) => <Point key={j} x={x} y={y} color="var(--c-model)" svgCircleProps={{ r: 3.5 }} />)}
        <Point x={forecast[0][0]} y={forecast[0][1]} color="var(--c-data)" svgCircleProps={{ r: 5.5 }} />
        <Label x={forecast[0][0]} y={forecast[0][1]} attach="s" attachDistance={9} size={12} color="var(--c-data)">{monthName(origin)}</Label>
      </PlotFrame>
    );
  };

  const end = view?.forecast.at(-1);
  const plot = data && view ? (
    viewMode === 'plane' ? plane() : (
      <>
        {panel(0, 'dividend–price ratio D/P')}
        {panel(1, 'earnings–price ratio E/P')}
      </>
    )
  ) : (
    <p style={{ padding: '1rem', margin: 0, color: 'var(--text-muted)' }}>{failed ? 'The data did not load.' : 'Loading the data…'}</p>
  );
  const modelName = model === 'var' ? 'joint VAR(1)' : 'two separate AR(1)s';

  return (
    <WidgetFrame
      title={viewMode === 'plane' ? 'The forecast as a path towards the long-run level' : 'Forecasting two ratios together'}
      ariaLabel={
        data && view && end && viewMode === 'plane'
          ? `The gap of the log dividend–price ratio from its long-run level across, and the gap of the log earnings–price ratio up. A dashed ${modelName} forecast path starts at ${monthName(origin)}, at (${num(data.dp[view.t] - view.mean[0], 2)}, ${num(data.ep[view.t] - view.mean[1], 2)}), with a dot every 12 months, and after ${k} months reaches (${num(end[0] - view.mean[0], 2)}, ${num(end[1] - view.mean[1], 2)}) on its way to the origin. A faint line shows the path that really followed.`
          : data && view && end
          ? `Two stacked panels: the dividend–price ratio and the earnings–price ratio from shiller-monthly, 20 years either side of ${monthName(origin)}. A dashed ${modelName} forecast starts at ${pct(Math.exp(data.dp[view.t]))} and ${pct(Math.exp(data.ep[view.t]))} and reaches ${pct(Math.exp(end[0]))} and ${pct(Math.exp(end[1]))} after ${k} months. A faint line shows what really happened.`
          : 'Two stacked panels of valuation ratios and their forecast. The data is loading.'
      }
      plotHeight={viewMode === 'plane' ? PLANE_HEIGHT : 2 * PANEL_HEIGHT}
      plot={plot}
      controls={
        <>
          <Segmented label="View" value={viewMode} onChange={setViewMode} options={[
            { value: 'time', label: 'over time' },
            { value: 'plane', label: 'as a path' },
          ]} />
          <Select label="Forecast from" value={origin} onChange={setOrigin} options={ORIGINS.map((d) => ({ value: d, label: monthName(d) }))} />
          <Segmented label="Model" value={model} onChange={setModel} options={[
            { value: 'var', label: 'VAR(1)' },
            { value: 'ar', label: 'two AR(1)s' },
          ]} />
          <Slider label="Horizon $k$ (months)" value={k} min={1} max={WINDOW} step={1} onChange={setK} />
        </>
      }
      readout={
        data && view && end && models ? (
          <>
            <p style={{ margin: '0 0 0.5rem' }}>
              <span style={{ color: 'var(--c-data)' }}>— solid line: data</span> ·{' '}
              <span style={{ color: 'var(--c-model)' }}>– – dashed line: {modelName} forecast</span>
            </p>
            <dl className="readout-grid">
              <dt>D/P now and in {k} months</dt>
              <dd>{pct(Math.exp(data.dp[view.t]), 2)} → <span style={{ color: 'var(--c-model)' }}>{pct(Math.exp(end[0]), 2)}</span></dd>
              <dt>E/P now and in {k} months</dt>
              <dd>{pct(Math.exp(data.ep[view.t]), 2)} → <span style={{ color: 'var(--c-model)' }}>{pct(Math.exp(end[1]), 2)}</span></dd>
              <dt>Long-run level (D/P, E/P)</dt>
              <dd>{pct(Math.exp(view.mean[0]), 2)}, {pct(Math.exp(view.mean[1]), 2)}</dd>
              {model === 'var' ? (
                <>
                  <dt><RichText>{'VAR matrix $\\hat{\\mm{A}}$'}</RichText></dt>
                  <dd><RichText>{`$\\begin{pmatrix} ${num(models.var.A[0][0])} & ${num(models.var.A[0][1])} \\\\ ${num(models.var.A[1][0])} & ${num(models.var.A[1][1])} \\end{pmatrix}$`}</RichText></dd>
                </>
              ) : (
                <>
                  <dt><RichText>{'AR(1) $\\hat\\phi$ (D/P, E/P)'}</RichText></dt>
                  <dd>{num(models.dp.A[0][0], 4)}, {num(models.ep.A[0][0], 4)}</dd>
                </>
              )}
            </dl>
          </>
        ) : (
          <p>{failed ? 'The data did not load.' : 'Loading the data…'}</p>
        )
      }
      caption={
        data
          ? viewMode === 'plane'
            ? `Data: shiller-monthly (Shiller (2015), updated online data), ${data.dates[0].slice(0, 7)} to ${data.dates.at(-1)!.slice(0, 7)}. Each point is the gap vector $\\tilde{\\vv{x}}_t$: the log ratios $\\Signal{dp_t}$ and $\\Signal{ep_t}$ minus the model's long-run levels, so the origin is the long-run level. Each month the forecast multiplies the point by $\\hat{\\mm{A}}$; dots mark every 12 months. Fitted on the full sample (in-sample). Faint line: the path that really followed.`
            : `Data: shiller-monthly (Shiller (2015), updated online data), ${data.dates[0].slice(0, 7)} to ${data.dates.at(-1)!.slice(0, 7)}. Monthly log ratios $\\Signal{dp_t}$ and $\\Signal{ep_t}$, plotted as percentages. The VAR(1) and the AR(1)s are fitted by OLS on the full sample, so a forecast from an early month uses later data (in-sample). Thin flat line: the long-run level the forecast returns to. Faint line after the vertical mark: what really happened.`
          : 'Data: shiller-monthly.'
      }
    />
  );
}
