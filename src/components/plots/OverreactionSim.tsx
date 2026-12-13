import { Line, Point, Polyline } from 'mafs';
import { useEffect, useMemo, useState } from 'react';
import { shillerRationalPrice } from '../../lib/finance/beliefOverreaction';
import { Button, Segmented, Slider } from '../ui/controls';
import { RichText } from '../ui/Tex';
import { WidgetFrame } from '../ui/WidgetFrame';
import { usePrefersReducedMotion } from './animation';
import { extent, niceTicks } from './format';
import {
  forecastErrorAt, HORIZON, OVERREACTION_SEED, OVERREACTION_YEARS, overreactionView, PATHS_WINDOW, PHI_EPSILON_RANGE,
  THETA_RANGE,
} from './overreactionSample';
import { Label, PlotFrame, Sub } from './PlotFrame';
import { useSeriesData } from './seriesSample';

type View = 'data' | 'paths' | 'regressions';

const HEIGHT = 340;
const PANEL = HEIGHT / 2;
/** Milliseconds per year while playing. */
const TICK = 50;
const SERIES = ['shiller-monthly'] as const;
/** The data year whose p*_t carries the label: 1960, where the dashed line runs above the price. */
const LABEL_AT = 79;

const num = (v: number, digits = 2) => `${v < 0 ? '−' : ''}${Math.abs(v).toFixed(digits)}`;
const pct = (v: number, digits = 1) => `${num(v * 100, digits)}%`;
const isZero = (v: number) => Math.abs(v) < 1e-9;
/** Slider steps of 0.1 and 0.05 can land a hair off; keep the parameters on their grid. */
const onGrid = (v: number) => Math.round(v * 100) / 100;

const pad = ([lo, hi]: [number, number], share = 0.08): [number, number] => {
  const gap = (hi - lo) * share || 0.01;
  return [lo - gap, hi + gap];
};

/**
 * Chapter 63: seeded dividend growth, the rational and the distorted long-term growth forecast LTG_t, the log
 * price–dividend ratio under each, and the regression of five-year returns on the LTG revision, all from
 * beliefOverreaction.ts (Bordalo et al. 2024). A third view sets the S&P price against Shiller's ex-post rational
 * price on shiller-monthly. θ_DE and φ_ε move the model; Play sweeps the year cursor.
 */
export default function OverreactionSim({ initialView = 'paths' }: { initialView?: View }) {
  const [view, setView] = useState<View>(initialView);
  const [theta, setTheta] = useState(0.9);
  const [phiEpsilon, setPhiEpsilon] = useState(0.7);
  const [seed, setSeed] = useState(OVERREACTION_SEED);
  const [cursor, setCursor] = useState(Number.POSITIVE_INFINITY);
  const [playing, setPlaying] = useState(false);
  const reduced = usePrefersReducedMotion();
  const { data, failed } = useSeriesData(SERIES);

  const model = useMemo(() => overreactionView(seed, theta, phiEpsilon), [seed, theta, phiEpsilon]);
  const shiller = useMemo(() => (data ? shillerRationalPrice(data['shiller-monthly']) : null), [data]);
  const { path, returns, volatility, points } = model;

  const n = view === 'data' ? (shiller?.years.length ?? 1) : OVERREACTION_YEARS;
  const t = Math.min(cursor, n - 1);

  useEffect(() => { if (reduced) setPlaying(false); }, [reduced]);
  useEffect(() => {
    if (!playing) return;
    const id = setInterval(() => setCursor((c) => {
      const next = Math.min(c, n - 1) + 1;
      if (next >= n - 1) { setPlaying(false); return n - 1; }
      return next;
    }), TICK);
    return () => clearInterval(id);
  }, [playing, n]);

  const pausedAt = (v: number) => { setPlaying(false); setCursor(v); };
  const play = () => {
    if (reduced) { pausedAt(n - 1); return; }
    if (!playing && t >= n - 1) setCursor(0);
    setPlaying((p) => !p);
  };
  // The sliders and a new seed change the model, so on the data view they also switch to its paths.
  const toModel = () => { if (view === 'data') setView('paths'); };
  const changeTheta = (v: number) => { setTheta(onGrid(v)); toModel(); };
  const changePhi = (v: number) => { setPhiEpsilon(onGrid(v)); toModel(); };
  const newSeed = () => { setPlaying(false); setSeed((s) => s + 1); toModel(); };
  const changeView = (v: View) => { setPlaying(false); setView(v); setCursor(Number.POSITIVE_INFINITY); };

  const lines = useMemo(() => {
    const at = (values: number[]) => values.map((v, i) => [i, v] as [number, number]);
    const pd = (prices: number[]) => prices.map((p, i) => p - path.logDividend[i]);
    return {
      growth: at(path.dividendGrowth),
      ltg: at(path.ltg),
      ltgRational: at(path.ltgRational),
      pd: at(pd(path.logPrice)),
      pdRational: at(pd(path.logPriceRational)),
    };
  }, [path]);

  // The y-ranges cover the whole path, so the axes stay still while the window scrolls.
  const growthRange = pad(extent([...path.dividendGrowth, ...path.ltg, ...path.ltgRational]));
  const pdRange = pad(extent([...lines.pd.map((p) => p[1]), ...lines.pdRational.map((p) => p[1])]));
  // The window centres on the cursor, so the reader sees what came before a year and what followed it.
  const start = Math.min(Math.max(0, t - PATHS_WINDOW / 2), OVERREACTION_YEARS - PATHS_WINDOW);
  const window: [number, number] = [start, start + PATHS_WINDOW - 1];
  const inWindow = (pts: [number, number][]) => pts.slice(start, start + PATHS_WINDOW);
  const yearTicks = niceTicks(window[0], window[1], 5);
  const cursorLine = (range: [number, number]) => (
    <Line.Segment point1={[t, range[0]]} point2={[t, range[1]]} color="var(--text-muted)" weight={1} opacity={0.7} />
  );

  const pathsPlot = (
    <>
      <PlotFrame
        x={window} y={growthRange} height={PANEL} xTicks={yearTicks}
        yTicks={niceTicks(growthRange[0], growthRange[1], 4)} formatY={(v) => num(v * 100, 0)}
        yLabel="growth, % a year" marginLeft={40}
      >
        <Polyline points={inWindow(lines.growth)} color="var(--text-muted)" weight={1} fillOpacity={0} />
        <Polyline points={inWindow(lines.ltgRational)} color="var(--c-model)" weight={2} strokeStyle="dashed" fillOpacity={0} />
        <Polyline points={inWindow(lines.ltg)} color="var(--c-signal)" weight={2.5} fillOpacity={0} />
        {cursorLine(growthRange)}
        <Point x={t} y={path.ltg[t]} color="var(--c-signal)" svgCircleProps={{ r: 4 }} />
      </PlotFrame>
      <PlotFrame
        x={window} y={pdRange} height={PANEL} xTicks={yearTicks}
        yTicks={niceTicks(pdRange[0], pdRange[1], 4)} formatY={(v) => num(v, 1)}
        xLabel="simulated year t" yLabel={<>log price − log dividend</>} marginLeft={40}
      >
        <Polyline points={inWindow(lines.pdRational)} color="var(--c-model)" weight={2} strokeStyle="dashed" fillOpacity={0} />
        <Polyline points={inWindow(lines.pd)} color="var(--c-signal)" weight={2.5} fillOpacity={0} />
        {cursorLine(pdRange)}
        <Point x={t} y={lines.pd[t][1]} color="var(--c-signal)" svgCircleProps={{ r: 4 }} />
      </PlotFrame>
    </>
  );

  const revisionRange = pad(extent(points.map((p) => p.revision)));
  const returnRange = pad(extent(points.map((p) => p.fiveYearReturn)));
  const highlighted = points.find((p) => p.t === t);
  const fitted = (x: number) => model.lineIntercept + returns.slopes[0] * x;
  const regressionsPlot = (
    <PlotFrame
      x={revisionRange} y={returnRange} height={HEIGHT}
      xTicks={niceTicks(revisionRange[0], revisionRange[1], 5)} yTicks={niceTicks(returnRange[0], returnRange[1], 5)}
      formatX={(v) => num(v * 100, 1)} formatY={(v) => num(v, 1)}
      xLabel={<>revision Δ<tspan fontStyle="italic">LTG</tspan>, points a year</>} yLabel="five-year log return" marginLeft={40}
    >
      {points.map((p) => (
        <Point key={p.t} x={p.revision} y={p.fiveYearReturn} color="var(--c-return)" opacity={0.55} svgCircleProps={{ r: 2.5 }} />
      ))}
      <Line.Segment
        point1={[revisionRange[0], fitted(revisionRange[0])]} point2={[revisionRange[1], fitted(revisionRange[1])]}
        color="var(--c-model)" weight={2.5}
      />
      {highlighted && (
        <>
          <Point x={highlighted.revision} y={highlighted.fiveYearReturn} color="var(--text)" svgCircleProps={{ r: 5, fillOpacity: 0, strokeWidth: 2 }} />
          <Label x={highlighted.revision} y={highlighted.fiveYearReturn} attach="ne" attachDistance={8} size={12}>year {t}</Label>
        </>
      )}
    </PlotFrame>
  );

  let dataPlot = <p style={{ padding: '1rem', margin: 0, color: 'var(--text-muted)' }}>{failed ? 'The data did not load.' : 'Loading the data…'}</p>;
  if (shiller) {
    const { years, logPrice, logRational } = shiller;
    const range = pad(extent([...logPrice, ...logRational]));
    const at = (values: number[]) => values.slice(0, t + 1).map((v, i) => [years[i], v] as [number, number]);
    dataPlot = (
      <PlotFrame
        x={[years[0], years[years.length - 1]]} y={range} height={HEIGHT}
        xTicks={niceTicks(years[0], years[years.length - 1], 5)} yTicks={niceTicks(range[0], range[1], 5)}
        formatY={(v) => num(v, 0)} xLabel="year" yLabel="log of the index level" marginLeft={40}
      >
        <Polyline points={at(logRational)} color="var(--c-model)" weight={2.5} strokeStyle="dashed" fillOpacity={0} />
        <Polyline points={at(logPrice)} color="var(--c-data)" weight={2} fillOpacity={0} />
        <Line.Segment point1={[years[t], range[0]]} point2={[years[t], range[1]]} color="var(--text-muted)" weight={1} opacity={0.7} />
        <Label x={years[LABEL_AT]} y={logRational[LABEL_AT]} attach="nw" attachDistance={8} size={12} color="var(--c-model)">
          <Sub base="p" sub="t" />* (dashed)
        </Label>
      </PlotFrame>
    );
  }

  const error = forecastErrorAt(path, t);
  const thetaText = isZero(theta) ? '0, rational' : num(theta, 1);
  const modelAria = view === 'paths'
    ? `Two panels showing simulated years ${window[0]} to ${window[1]} of ${OVERREACTION_YEARS}, with seed ${seed}, overreaction θ = ${thetaText} and distortion persistence φ = ${num(phiEpsilon)}; the marked year is ${t}.`
      + ' Top: dividend growth (thin grey), the rational long-term growth forecast (dashed) and the distorted one (solid), in percent a year.'
      + ` Bottom: the log price–dividend ratio under each belief. The distorted price changes ${num(volatility.ratio)} times as much as the rational one.`
    : `Scatter of ${points.length} simulated years: the five-year log return against the one-year revision of the long-term growth forecast, with seed ${seed}, θ = ${thetaText} and φ = ${num(phiEpsilon)}.`
      + ` The fitted slope is ${num(returns.slopes[0])} with a Newey–West t-statistic of ${num(returns.tStats[0])} and R² of ${pct(returns.r2)}.`;
  const dataAria = shiller
    ? `The log S&P composite index and Shiller's ex-post rational price, ${shiller.years[0]} to ${shiller.years[shiller.years.length - 1]}, shown up to ${shiller.years[t]}. The rational price is far smoother: its one-year log changes have a standard deviation of ${pct(shiller.sdRational)} against ${pct(shiller.sdPrice)} for the price.`
    : 'The S&P composite index and its ex-post rational price; the data are loading.';

  return (
    <WidgetFrame
      title="Overreacting forecasts and the prices they set"
      ariaLabel={view === 'data' ? dataAria : modelAria}
      plotHeight={HEIGHT}
      plot={view === 'data' ? dataPlot : view === 'paths' ? pathsPlot : regressionsPlot}
      controls={
        <>
          <Segmented label="View" value={view} onChange={changeView} options={[
            { value: 'data', label: 'Shiller data' },
            { value: 'paths', label: 'Paths' },
            { value: 'regressions', label: 'Regressions' },
          ]} />
          <Slider
            label="Overreaction $\theta_{\text{DE}}$" value={theta} min={THETA_RANGE.min} max={THETA_RANGE.max} step={THETA_RANGE.step}
            onChange={changeTheta} format={(v) => (isZero(v) ? '0 (rational)' : num(v, 1))} color="var(--c-signal)"
          />
          <Slider
            label="Persistence $\phi_\epsilon < \phi_d$" value={phiEpsilon} min={PHI_EPSILON_RANGE.min} max={PHI_EPSILON_RANGE.max}
            step={PHI_EPSILON_RANGE.step} onChange={changePhi} format={(v) => num(v)} color="var(--c-signal)"
          />
          <Slider label="Year" value={t} min={0} max={n - 1} onChange={pausedAt} format={(v) => (view === 'data' && shiller ? String(shiller.years[v]) : `${v} of ${n - 1}`)} />
          <div style={{ display: 'flex', gap: '0.5rem', flexWrap: 'wrap' }}>
            <Button onClick={play}>{reduced ? '⏭ Show all years' : playing ? '❚❚ Pause' : '▶ Play'}</Button>
            <Button onClick={newSeed}>New seed</Button>
          </div>
        </>
      }
      readout={view === 'data' ? (
        <>
          <p style={{ margin: '0 0 0.5rem', display: 'flex', flexWrap: 'wrap', gap: '0 1rem' }}>
            <span style={{ color: 'var(--c-data)' }}>— solid: price</span>
            <span style={{ color: 'var(--c-model)' }}>– – dashed: ex-post rational</span>
          </p>
          <dl className="readout-grid">
            <dt>Year</dt>
            <dd>{shiller ? shiller.years[t] : '…'}</dd>
            <dt><RichText>{'Log price $p_t$'}</RichText></dt>
            <dd style={{ color: 'var(--c-data)' }}>{shiller ? num(shiller.logPrice[t]) : '…'}</dd>
            <dt><RichText>{'Rational $p^*_t$'}</RichText></dt>
            <dd style={{ color: 'var(--c-model)' }}>{shiller ? num(shiller.logRational[t]) : '…'}</dd>
            <dt><RichText>{'SD of $\\Delta p_t$'}</RichText></dt>
            <dd style={{ color: 'var(--c-data)' }}>{shiller ? pct(shiller.sdPrice, 2) : '…'}</dd>
            <dt><RichText>{'SD of $\\Delta p^*_t$'}</RichText></dt>
            <dd style={{ color: 'var(--c-model)' }}>{shiller ? pct(shiller.sdRational, 2) : '…'}</dd>
            <dt>Ratio of SDs</dt>
            <dd>{shiller ? `${num(shiller.sdPrice / shiller.sdRational, 1)}×` : '…'}</dd>
          </dl>
        </>
      ) : (
        <>
          <p style={{ margin: '0 0 0.5rem', display: 'flex', flexWrap: 'wrap', gap: '0 1rem' }}>
            {view === 'paths' ? (
              <>
                <span style={{ color: 'var(--c-signal)' }}>— solid: distorted</span>
                <span style={{ color: 'var(--c-model)' }}>– – dashed: rational</span>
                <span style={{ color: 'var(--text-muted)' }}>thin: dividend growth</span>
              </>
            ) : (
              <>
                <span style={{ color: 'var(--c-return)' }}>dots: years</span>
                <span style={{ color: 'var(--c-model)' }}>line: fit at mean <RichText>{'$\\mathit{LTG}_{t-1}$'}</RichText></span>
              </>
            )}
          </p>
          <dl className="readout-grid">
            <dt>Year</dt>
            <dd>{t} of {n - 1}</dd>
            <dt>5-year error</dt>
            <dd>{error === null ? 'not yet known' : `${num(error * 100)} pts a year`}</dd>
            <dt><RichText>{'Return slope $b_1$, pts per pt'}</RichText></dt>
            <dd style={{ color: 'var(--c-model)' }}>{num(returns.slopes[0])}</dd>
            <dt>Its Newey–West t</dt>
            <dd>{num(returns.tStats[0])}</dd>
            <dt><RichText>{'Its $R^2$'}</RichText></dt>
            <dd>{pct(returns.r2)}</dd>
            <dt>Price SD ÷ rational</dt>
            <dd style={{ color: 'var(--c-signal)' }}>{num(volatility.ratio)}×</dd>
          </dl>
        </>
      )}
      caption={view === 'data'
        ? `Data: shiller-monthly (Shiller's online data), ${shiller ? `${shiller.years[0]} to ${shiller.years[shiller.years.length - 1]}` : '1881 to 2020'}: the December level of the S&P composite and the dividends paid during each year. $p^*_t$ discounts the dividends that were actually paid at 8.48% a year, from a terminal price that assumes 5.81% growth after 2020, the choices of Bordalo et al. (2024).`
        : `Simulated (seed ${seed}): ${OVERREACTION_YEARS} years of dividend growth with persistence $\\phi_d = 0.9$, news of 1% ($\\sigma_\\tau$) and 0.5% ($\\sigma_\\eta$) a year, a required return of 8.48% a year and $\\rho = 0.9774$. $\\mathit{LTG}_t$ is the mean growth believed for the next ${HORIZON} years. Paths shows ${PATHS_WINDOW} years around the marked year. The return regression also controls for $\\mathit{LTG}_{t-1}$, with Newey–West errors of ${HORIZON} lags.`}
    />
  );
}
