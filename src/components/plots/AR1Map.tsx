import { Line, Point, Polyline } from 'mafs';
import { useMemo, useState } from 'react';
import { fitAR1 } from '../../lib/finance/predictive';
import { arithmeticMean } from '../../lib/finance/returns';
import { ar1Forecast, ar1Mean } from '../../lib/stats/var';
import { Segmented, Slider } from '../ui/controls';
import { RichText } from '../ui/Tex';
import { WidgetFrame } from '../ui/WidgetFrame';
import { niceTicks } from './format';
import { Label, PlotFrame, Sub } from './PlotFrame';
import { useValuation } from './persistenceSample';

export type AR1MapView = 'rule' | 'data';
const HEIGHT = 330;
const LO = -0.5;
const HI = 5.5;
/** The data view shows monthly changes within ±CHANGE_RANGE; the few larger ones are counted in the caption. */
const CHANGE_RANGE = 0.08;
export const AR1_MAP_DEFAULT = { phi: 0.75, intercept: 0.5, start: 5, steps: 6 };

const num = (v: number, digits = 2) => `${v < 0 ? '−' : ''}${Math.abs(v).toFixed(digits)}`;
const pct = (logValue: number) => `${(Math.exp(logValue) * 100).toFixed(2)}%`;

/** The part of the line y = a + b x inside the square [LO, HI]², as two end points. */
function clipLine(a: number, b: number): [[number, number], [number, number]] | null {
  const xs = [LO, HI];
  if (b !== 0) xs.push((LO - a) / b, (HI - a) / b);
  const inside = xs.filter((x) => x >= LO - 1e-9 && x <= HI + 1e-9 && a + b * x >= LO - 1e-9 && a + b * x <= HI + 1e-9);
  if (inside.length < 2) return null;
  const x0 = Math.min(...inside);
  const x1 = Math.max(...inside);
  return [[x0, a + b * x0], [x1, a + b * x1]];
}

/**
 * Chapter 5: the AR(1) as a map from this month to the next. "rule": the line E_t[x_{t+1}] = μ_x + φ x_t against
 * the 45° line; they cross at the mean μ_x/(1 − φ), and the staircase between them is the forecast many steps
 * ahead, each step keeping the share φ of the gap. "data": the OLS fit on the shiller-monthly log dividend–price
 * ratio, drawn as each month's change against its level, so the slope is φ̂ − 1 and the line crosses zero at the
 * fitted long-run level μ̂_x/(1 − φ̂).
 */
export default function AR1Map({ view: initialView = 'rule' }: { view?: AR1MapView }) {
  const [view, setView] = useState<AR1MapView>(initialView);
  const [phi, setPhi] = useState(AR1_MAP_DEFAULT.phi);
  const [intercept, setIntercept] = useState(AR1_MAP_DEFAULT.intercept);
  const [start, setStart] = useState(AR1_MAP_DEFAULT.start);
  const [steps, setSteps] = useState(AR1_MAP_DEFAULT.steps);
  const { data, failed } = useValuation();

  const fit = useMemo(() => {
    if (!data) return null;
    const ar = fitAR1(data.dp);
    const pairs = data.dp.slice(0, -1).map((x, t) => [x, data.dp[t + 1] - x] as [number, number]);
    const shown = pairs.filter(([, dx]) => Math.abs(dx) <= CHANGE_RANGE);
    return {
      ...ar, pairs: shown, hidden: pairs.length - shown.length, n: pairs.length,
      level: ar1Mean(ar.intercept, ar.phi), sampleMean: arithmeticMean(data.dp),
      lo: Math.min(...data.dp), hi: Math.max(...data.dp), first: data.dates[0].slice(0, 4), last: data.dates.at(-1)!.slice(0, 4),
    };
  }, [data]);

  const mean = ar1Mean(intercept, phi);
  const path = Array.from({ length: steps + 1 }, (_, j) => ar1Forecast(start, mean, phi, j));
  const stairs: [number, number][] = [[path[0], path[0]]];
  for (let j = 0; j < steps; j++) stairs.push([path[j], path[j + 1]], [path[j + 1], path[j + 1]]);
  const rule = clipLine(intercept, phi);
  const ticks = niceTicks(LO, HI, 6).filter((t) => t >= LO && t <= HI);

  const rulePlot = (
    <PlotFrame x={[LO, HI]} y={[LO, HI]} height={HEIGHT} xTicks={ticks} yTicks={ticks} formatX={(v) => num(v, 0)} formatY={(v) => num(v, 0)}
      xLabel={<>this month <Sub base="x" sub="t" /></>} yLabel={<>next month <Sub base="x" sub="t+1" /></>}>
      <Line.Segment point1={[0, LO]} point2={[0, HI]} color="var(--text-muted)" weight={1} opacity={0.35} />
      <Line.Segment point1={[LO, LO]} point2={[HI, HI]} color="var(--text-muted)" weight={1.5} style="dashed" />
      <Label x={1.3} y={1.3} attach="se" attachDistance={8} size={12} color="var(--text-muted)"><Sub base="x" sub="t+1" />= <Sub base="x" sub="t" /></Label>
      {rule && <Line.Segment point1={rule[0]} point2={rule[1]} color="var(--text)" weight={2.5} />}
      <Polyline points={stairs} color="var(--c-signal)" weight={2} fillOpacity={0} />
      {path.slice(1).map((v, j) => (
        <Point key={j} x={path[j]} y={v} color="var(--c-signal)" svgCircleProps={{ r: 4 }} />
      ))}
      <Point x={start} y={start} color="var(--c-signal)" svgCircleProps={{ r: 5.5, style: { fill: 'var(--bg-inset)', strokeWidth: 2.5, stroke: 'var(--c-signal)' } }} />
      <Label x={start} y={start} attach={start > mean ? 'se' : 'nw'} attachDistance={9} size={12} color="var(--c-signal)">today</Label>
      <Point x={0} y={intercept} color="var(--text)" svgCircleProps={{ r: 4 }} />
      <Label x={0} y={intercept} attach="nw" attachDistance={7} size={12} color="var(--text)"><Sub base="μ" sub="x" /></Label>
      {mean <= HI && (
        <>
          <Point x={mean} y={mean} color="var(--text)" svgCircleProps={{ r: 5.5, style: { fill: 'var(--bg-inset)', strokeWidth: 2.5, stroke: 'var(--text)' } }} />
          <Label x={mean} y={mean} attach={start > mean ? 'nw' : 'se'} attachDistance={10} size={12} color="var(--text)">mean E[x]</Label>
        </>
      )}
    </PlotFrame>
  );

  let dataPlot = <p style={{ padding: '1rem', margin: 0, color: 'var(--text-muted)' }}>{failed ? 'The data did not load.' : 'Loading the data…'}</p>;
  if (fit) {
    const x0 = Math.floor(fit.lo * 4) / 4;
    const x1 = Math.ceil(fit.hi * 4) / 4;
    const slope = fit.phi - 1;
    dataPlot = (
      <PlotFrame x={[x0, x1]} y={[-CHANGE_RANGE, CHANGE_RANGE]} height={HEIGHT} xTicks={niceTicks(x0, x1, 6).filter((t) => t >= x0 && t <= x1)}
        yTicks={niceTicks(-CHANGE_RANGE, CHANGE_RANGE, 4)} formatX={(v) => num(v, 1)} formatY={(v) => num(v, 2)} baseline={0}
        xLabel="log D/P this month" yLabel="change to next month">
        {fit.pairs.map(([x, dx], i) => (
          <Point key={i} x={x} y={dx} color="var(--c-data)" opacity={0.45} svgCircleProps={{ r: 1.8 }} />
        ))}
        <Line.Segment point1={[x0, fit.intercept + slope * x0]} point2={[x1, fit.intercept + slope * x1]} color="var(--c-model)" weight={3} />
        <Point x={fit.sampleMean} y={0} color="var(--c-data)" svgCircleProps={{ r: 6, style: { fill: 'var(--bg-inset)', strokeWidth: 2.5, stroke: 'var(--c-data)' } }} />
        <Label x={fit.sampleMean} y={0} attach="ne" attachDistance={9} size={12} color="var(--c-data)">sample mean</Label>
        <Point x={fit.level} y={0} color="var(--c-model)" svgCircleProps={{ r: 6 }} />
        <Label x={fit.level} y={0} attach="sw" attachDistance={9} size={12} color="var(--c-model)">fitted level</Label>
      </PlotFrame>
    );
  }

  const ruleAria = `The line next month = ${num(intercept)} + ${num(phi)} times this month, and the 45 degree line. They cross at the mean ${num(mean)}. `
    + `A staircase from today's value ${num(start, 1)} steps ${steps} times between the two lines towards the mean; after ${steps} steps the expected gap is ${num(path[steps] - mean)}.`;
  const dataAria = fit
    ? `Each month's change in the log dividend–price ratio from ${fit.first} to ${fit.last} against its level. The OLS line has slope ${num(fit.phi - 1, 4)}, almost flat, and crosses zero at the fitted level ${num(fit.level)}, left of the sample mean ${num(fit.sampleMean)}.`
    : 'Monthly changes of the log dividend–price ratio against its level. The data is loading.';

  return (
    <WidgetFrame
      title={view === 'rule' ? 'The AR(1) as a map from this month to the next' : 'The AR(1) fitted to the dividend–price ratio'}
      ariaLabel={view === 'rule' ? ruleAria : dataAria}
      plotHeight={HEIGHT}
      plot={view === 'rule' ? rulePlot : dataPlot}
      controls={
        <>
          <Segmented label="View" value={view} onChange={setView} options={[
            { value: 'rule', label: 'the rule' },
            { value: 'data', label: 'the data' },
          ]} />
          {view === 'rule' && (
            <>
              <Slider label="Persistence $\phi$" value={phi} min={0} max={0.9} step={0.01} onChange={setPhi} format={(v) => v.toFixed(2)} />
              <Slider label="Intercept $\mu_x$" value={intercept} min={0} max={0.5} step={0.05} onChange={setIntercept} format={(v) => v.toFixed(2)} />
              <Slider label="Today $x_t$" value={start} min={LO} max={HI} step={0.1} onChange={setStart} format={(v) => num(v, 1)} color="var(--c-signal)" />
              <Slider label="Steps ahead $k$" value={steps} min={1} max={12} step={1} onChange={setSteps} />
            </>
          )}
        </>
      }
      readout={
        view === 'rule' ? (
          <dl className="readout-grid">
            <dt><RichText>{'Mean $\\mathbb{E}[x] = \\mu_x/(1 - \\phi)$'}</RichText></dt>
            <dd>{num(mean)}</dd>
            <dt><RichText>{'Gap today $\\tilde x_t = x_t - \\mathbb{E}[x]$'}</RichText></dt>
            <dd style={{ color: 'var(--c-signal)' }}>{num(start - mean)}</dd>
            <dt><RichText>{`Expected gap after $k = ${steps}$: $\\phi^k\\tilde x_t$`}</RichText></dt>
            <dd style={{ color: 'var(--c-signal)' }}>{num(phi ** steps, 3)} × {num(start - mean)} = {num(path[steps] - mean)}</dd>
            <dt><RichText>{'Forecast $\\mathbb{E}_t[x_{t+k}]$'}</RichText></dt>
            <dd style={{ color: 'var(--c-signal)' }}>{num(path[steps])}</dd>
          </dl>
        ) : fit ? (
          <>
            <p style={{ margin: '0 0 0.5rem' }}>
              <span style={{ color: 'var(--c-data)' }}>● months</span> ·{' '}
              <span style={{ color: 'var(--c-model)' }}>— OLS line, slope <RichText>{'$\\hat\\phi - 1$'}</RichText></span>
            </p>
            <dl className="readout-grid">
              <dt><RichText>{'$\\hat\\phi$; pull back each month $1 - \\hat\\phi$'}</RichText></dt>
              <dd style={{ color: 'var(--c-model)' }}>{fit.phi.toFixed(4)}; {(1 - fit.phi).toFixed(4)}</dd>
              <dt><RichText>{'Shock size $\\hat\\sigma_\\varepsilon$'}</RichText></dt>
              <dd>{fit.residualStd.toFixed(3)}</dd>
              <dt><RichText>{'Fitted level $\\hat\\mu_x/(1 - \\hat\\phi)$'}</RichText></dt>
              <dd style={{ color: 'var(--c-model)' }}>{num(fit.level, 3)} (D/P {pct(fit.level)})</dd>
              <dt><RichText>{'Sample mean $\\bar x$'}</RichText></dt>
              <dd style={{ color: 'var(--c-data)' }}>{num(fit.sampleMean, 3)} (D/P {pct(fit.sampleMean)})</dd>
            </dl>
          </>
        ) : (
          <p>{failed ? 'The data did not load.' : 'Loading the data…'}</p>
        )
      }
      caption={
        view === 'rule'
          ? 'A made-up AR(1) without shocks, to show the rule. Solid line: the expected next value $\\mu_x + \\phi x_t$. Dashed line: next month equals this month. The staircase goes up or down to the solid line (the forecast one month on), then across to the dashed line (that forecast becomes the new "today"), $k$ times.'
          : fit
            ? `Data: shiller-monthly (Shiller (2015), updated online data), ${fit.first} to ${fit.last}, ${fit.n} pairs of consecutive months. Subtracting $x_t$ from both sides of the AR(1) turns its slope $\\hat\\phi$ into $\\hat\\phi - 1$; the fit is the same OLS fit. ${fit.hidden} months with a change larger than ${CHANGE_RANGE} lie off the chart; the line uses them all.`
            : 'Data: shiller-monthly.'
      }
    />
  );
}
