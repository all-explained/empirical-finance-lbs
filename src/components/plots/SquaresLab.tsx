import { Line, Point, Polygon, Polyline, useTransformContext, vec } from 'mafs';
import { useMemo, useState } from 'react';
import { crossProducts, deviationSums, lineThroughMeans, rSquaredParts, slopeAndIntercept } from '../../lib/stats/leastSquares';
import { Button, Segmented, Slider } from '../ui/controls';
import { RichText } from '../ui/Tex';
import { WidgetFrame } from '../ui/WidgetFrame';
import { extent, niceTicks } from './format';
import { Label, PlotFrame } from './PlotFrame';
import { PORTFOLIO, SQUARES_START_SLOPE, useMarketSample } from './regressionSample';

type View = 'squares' | 'rectangles' | 'r2';
const HEIGHT = 320;
const PROFILE_HEIGHT = 170;
const SLOPES: [number, number] = [0, 2.3];

const pct = (v: number, digits = 0) => `${v < 0 ? '−' : ''}${Math.abs(v * 100).toFixed(digits)}%`;
const num = (v: number, digits = 2) => `${v < 0 ? '−' : ''}${Math.abs(v).toFixed(digits)}`;
/** Sums of squared returns are tiny in decimals; show them in squared percent. */
const sq = (v: number) => Math.round(v * 1e4).toLocaleString('en-US');

/** A square standing on a residual: one side is the vertical gap e from (x, y) to the line, drawn square on screen. */
function ResidualSquare({ x, y, e, color, dashed = false }: { x: number; y: number; e: number; color: string; dashed?: boolean }) {
  const { viewTransform, userTransform } = useTransformContext();
  const m = vec.matrixMult(viewTransform, userTransform);
  const [ax, ay] = vec.transform([0, 0], m);
  const [bx, by] = vec.transform([1, 1], m);
  // Screen pixels per unit along each axis; the square's width in x units matches its height in pixels.
  const width = (Math.abs(e) * Math.abs(by - ay)) / Math.abs(bx - ax);
  // Grow the square toward the middle of the cloud, so squares at both ends stay inside the plot.
  const side = x >= 0 ? -width : width;
  return (
    <Polygon
      points={[[x, y], [x + side, y], [x + side, y - e], [x, y - e]]}
      color={color}
      weight={1}
      fillOpacity={0.12}
      strokeStyle={dashed ? 'dashed' : 'solid'}
    />
  );
}

/**
 * Chapter 3: least squares as literal squares. Each month's residual is the side of a square; the slider tilts the
 * line about the point of means, and the profile below shows the total area S(b), lowest at the OLS slope. Two more
 * views show the slope as signed rectangles over S_xx, and R² as the share of area the line removes.
 */
export default function SquaresLab() {
  const { data, failed } = useMarketSample();
  const [view, setView] = useState<View>('squares');
  const [slope, setSlope] = useState(SQUARES_START_SLOPE);

  const fit = useMemo(() => {
    if (!data) return null;
    const sums = deviationSums(data.x, data.y);
    const ols = slopeAndIntercept(data.x, data.y);
    const profile = Array.from({ length: 47 }, (_, i) => {
      const b = SLOPES[0] + (i * (SLOPES[1] - SLOPES[0])) / 46;
      return [b, lineThroughMeans(data.x, data.y, b).sse] as [number, number];
    });
    return { sums, ols, profile, products: crossProducts(data.x, data.y), r2: rSquaredParts(data.x, data.y) };
  }, [data]);

  const title = 'Least squares, drawn as squares';
  if (!data || !fit) {
    return (
      <WidgetFrame title={title} ariaLabel="Scatter of a portfolio's excess return against the market's, with squares on the residuals. The data is loading." plotHeight={HEIGHT + PROFILE_HEIGHT}
        plot={<p style={{ padding: '1rem', margin: 0, color: 'var(--text-muted)' }}>{failed ? 'The data did not load.' : 'Loading the data…'}</p>}
        readout={<p>{failed ? 'The data did not load.' : 'Loading the data…'}</p>} />
    );
  }

  const { xBar, yBar, sxx, sxy } = fit.sums;
  const b = view === 'r2' ? fit.ols.slope : slope;
  const line = lineThroughMeans(data.x, data.y, b);
  const [lx, hx] = extent(data.x);
  const [ly, hy] = extent(data.y);
  const x0 = Math.floor((lx - 0.01) * 50) / 50;
  const x1 = Math.ceil((hx + 0.01) * 50) / 50;
  const y0 = Math.floor((ly - 0.02) * 50) / 50;
  const y1 = Math.ceil((hy + 0.02) * 50) / 50;
  const clipY = (v: number) => Math.min(Math.max(v, y0), y1);
  const at = (x: number, a: number, s: number) => a + s * x;
  const positive = fit.products.filter((p) => p > 0).reduce((s, p) => s + p, 0);
  const negative = fit.products.filter((p) => p < 0).reduce((s, p) => s + p, 0);
  const minSse = fit.r2.sse;
  const period = `${data.dates[0].slice(0, 7)} to ${data.dates.at(-1)!.slice(0, 7)}`;

  const scatter = (
    <PlotFrame
      x={[x0, x1]}
      y={[y0, y1]}
      height={HEIGHT}
      xTicks={niceTicks(x0, x1, 5)}
      yTicks={niceTicks(y0, y1, 6)}
      formatX={(v) => pct(v)}
      formatY={(v) => pct(v)}
      xLabel="market excess return, per month"
      yLabel={`${PORTFOLIO} excess return, per month`}
    >
      {view === 'squares' && data.x.map((x, t) => (
        <ResidualSquare key={t} x={x} y={data.y[t]} e={line.residuals[t]} color="var(--c-error)" />
      ))}
      {view === 'r2' && data.x.map((x, t) => (
        <ResidualSquare key={`m${t}`} x={x} y={data.y[t]} e={data.y[t] - yBar} color="var(--text-muted)" dashed />
      ))}
      {view === 'r2' && data.x.map((x, t) => (
        <ResidualSquare key={`e${t}`} x={x} y={data.y[t]} e={line.residuals[t]} color="var(--c-error)" />
      ))}
      {view === 'rectangles' && data.x.map((x, t) => {
        const y = data.y[t];
        const up = fit.products[t] > 0;
        return (
          <Polygon key={t} points={[[xBar, yBar], [x, yBar], [x, y], [xBar, y]]}
            color={up ? 'var(--c-data)' : 'var(--text-muted)'} weight={1} fillOpacity={up ? 0.14 : 0.08} strokeStyle={up ? 'solid' : 'dashed'} />
        );
      })}
      {view === 'rectangles' && (
        <>
          <Line.Segment point1={[xBar, y0]} point2={[xBar, y1]} color="var(--text-muted)" weight={1} style="dashed" />
          <Line.Segment point1={[x0, yBar]} point2={[x1, yBar]} color="var(--text-muted)" weight={1} style="dashed" />
        </>
      )}
      {view === 'r2' && <Line.Segment point1={[x0, yBar]} point2={[x1, yBar]} color="var(--text-muted)" weight={1.5} style="dashed" />}
      {view !== 'rectangles' && (
        <Line.Segment point1={[x0, clipY(at(x0, line.a, b))]} point2={[x1, clipY(at(x1, line.a, b))]} color="var(--c-model)" weight={2.5} />
      )}
      {data.x.map((x, t) => <Point key={`p${t}`} x={x} y={data.y[t]} color="var(--c-data)" svgCircleProps={{ r: 3.5 }} />)}
      <Point x={xBar} y={yBar} color="var(--text)" svgCircleProps={{ r: 5.5, style: { fill: 'var(--bg-inset)', strokeWidth: 2.5, stroke: 'var(--text)' } }} />
      <Label x={xBar} y={yBar} attach="nw" attachDistance={9} size={12} color="var(--text)">point of means</Label>
    </PlotFrame>
  );

  const [, maxProfile] = extent(fit.profile.map(([, s]) => s));
  const top = Math.ceil((maxProfile * 1e4) / 500) * 500 / 1e4;
  const profile = view === 'squares' ? (
    <PlotFrame
      x={SLOPES}
      y={[0, top]}
      height={PROFILE_HEIGHT}
      xTicks={niceTicks(SLOPES[0], SLOPES[1], 6)}
      yTicks={niceTicks(0, top, 3)}
      formatX={(v) => num(v, 1)}
      formatY={(v) => sq(v)}
      xLabel="slope b"
      yLabel="S(b), total area in %²"
    >
      <Polyline points={fit.profile} color="var(--c-error)" weight={2} fillOpacity={0} />
      <Line.Segment point1={[fit.ols.slope, 0]} point2={[fit.ols.slope, top]} color="var(--c-model)" weight={1.5} style="dashed" />
      <Point x={b} y={line.sse} color="var(--c-error)" svgCircleProps={{ r: 6 }} />
    </PlotFrame>
  ) : null;

  return (
    <WidgetFrame
      title={title}
      ariaLabel={
        view === 'squares'
          ? `Scatter of the 60 months from ${period}, with a line of slope ${num(b)} through the point of means. A square stands on each residual; their total area is ${sq(line.sse)} squared percent. Below, the total area as a function of the slope is a U shape, lowest at the OLS slope ${num(fit.ols.slope)}, where it is ${sq(minSse)}.`
          : view === 'rectangles'
          ? `The same 60 months, each joined to the point of means by a rectangle. Rectangles up and to the right or down and to the left count positive; they sum to ${sq(positive)}. The others count negative and sum to ${sq(-negative)}. The net, ${sq(sxy)}, divided by ${sq(sxx)} gives the slope ${num(fit.ols.slope)}.`
          : `The same 60 months with two sets of squares: dashed squares to the flat line at the mean return, total ${sq(fit.r2.sst)}, and solid squares to the OLS line, total ${sq(fit.r2.sse)}. The line removes ${pct(fit.r2.r2, 1)} of the area: that is R squared.`
      }
      plotHeight={view === 'squares' ? HEIGHT + PROFILE_HEIGHT : HEIGHT}
      plot={<>{scatter}{profile}</>}
      controls={
        <>
          <Segmented label="View" value={view} onChange={setView} options={[
            { value: 'squares', label: 'squared residuals' },
            { value: 'rectangles', label: 'rectangles' },
            { value: 'r2', label: 'R²' },
          ]} />
          {view === 'squares' && (
            <>
              <Slider label="Slope $b$" value={slope} min={SLOPES[0]} max={SLOPES[1]} step={0.01} onChange={setSlope} format={(v) => num(v)} color="var(--c-model)" />
              <Button onClick={() => setSlope(fit.ols.slope)}>Go to the lowest point</Button>
            </>
          )}
        </>
      }
      readout={
        view === 'squares' ? (
          <dl className="readout-grid">
            <dt><RichText>{'Line: $a = \\bar y - b\\,\\bar x$'}</RichText></dt>
            <dd style={{ color: 'var(--c-model)' }}>{pct(line.a, 2)} + {num(b)} × market</dd>
            <dt><RichText>{'Total area $S(b)$'}</RichText></dt>
            <dd style={{ color: 'var(--c-error)' }}>{sq(line.sse)} %²</dd>
            <dt>Lowest possible area</dt>
            <dd>{sq(minSse)} %², at <RichText>{`$\\hat\\beta = ${num(fit.ols.slope)}$`}</RichText></dd>
            <dt>Extra area at this slope</dt>
            <dd>{line.sse - minSse < 5e-9 ? 'none: this is the OLS line' : `+${pct((line.sse - minSse) / minSse)}`}</dd>
          </dl>
        ) : view === 'rectangles' ? (
          <dl className="readout-grid">
            <dt>Positive rectangles</dt>
            <dd style={{ color: 'var(--c-data)' }}>+{sq(positive)} %²</dd>
            <dt>Negative rectangles</dt>
            <dd>−{sq(-negative)} %²</dd>
            <dt><RichText>{'Net: $S_{xy}$'}</RichText></dt>
            <dd>{sq(sxy)} %²</dd>
            <dt><RichText>{'$S_{xx} = \\sum_t (x_t - \\bar x)^2$'}</RichText></dt>
            <dd>{sq(sxx)} %²</dd>
            <dt><RichText>{'Slope $S_{xy}/S_{xx}$'}</RichText></dt>
            <dd style={{ color: 'var(--c-model)' }}>{num(sxy / sxx)}</dd>
          </dl>
        ) : (
          <dl className="readout-grid">
            <dt>Area to the mean (dashed)</dt>
            <dd>{sq(fit.r2.sst)} %²</dd>
            <dt>Area to the line (solid)</dt>
            <dd style={{ color: 'var(--c-error)' }}>{sq(fit.r2.sse)} %²</dd>
            <dt><RichText>{'$R^2 = 1 - \\text{solid}/\\text{dashed}$'}</RichText></dt>
            <dd>{pct(fit.r2.r2, 1)}</dd>
          </dl>
        )
      }
      caption={`Data: ff25-size-bm-monthly (portfolio ${PORTFOLIO}, big value stocks) and ff3-monthly (Mkt-RF, RF), Kenneth French Data Library, ${period}, 60 months. Each line goes through the point of means $(\\bar x, \\bar y)$, so $a = \\bar y - b\\,\\bar x$. Squares are drawn square on screen; areas are in squared percent, $\\%^2$. ${view === 'r2' ? 'The R² view uses the OLS slope.' : ''}`}
    />
  );
}
