import { Line, Point } from 'mafs';
import { useMemo, useState } from 'react';
import { noiseLevels, slopeAndIntercept, slopeWeights, topWeightShare } from '../../lib/stats/leastSquares';
import { Segmented, Select } from '../ui/controls';
import { RichText } from '../ui/Tex';
import { WidgetFrame } from '../ui/WidgetFrame';
import { useTweened } from './animation';
import { extent, niceTicks } from './format';
import { Label, PlotFrame } from './PlotFrame';
import { DEFAULT_SEED, PORTFOLIO, simulatedSample, useMarketHistory, type RegressionSample } from './regressionSample';

type View = 'weights' | 'noise';
type Source = 'recent' | 'full' | 'fan' | 'even';
const HEIGHT = 320;
const SOURCE_NAMES: Record<Source, string> = {
  recent: 'big value, last 60 months',
  full: 'big value, all months since 1926',
  fan: 'simulated: fanning noise',
  even: 'simulated: even noise',
};

const pct = (v: number, digits = 0) => `${v < 0 ? '−' : ''}${Math.abs(v * 100).toFixed(digits)}%`;
const num = (v: number, digits = 2) => `${v < 0 ? '−' : ''}${Math.abs(v).toFixed(digits)}`;

/**
 * Chapter 3: which months pin the slope. "weights" draws w_t = (x_t − x̄)/S_xx, the weight of month t's error in
 * b̂ = b + Σ w_t ε_t: a straight line through the mean month. "noise" draws |ε̂_t| against |x_t − x̄| with the two
 * noise levels behind the standard errors: the plain one (classical) and the one weighted by (x_t − x̄)² (White).
 * Their ratio is the ratio of the two standard errors.
 */
export default function PlankWeights() {
  const { data, failed } = useMarketHistory();
  const [view, setView] = useState<View>('weights');
  const [source, setSource] = useState<Source>('recent');

  const sample: RegressionSample | null = useMemo(() => {
    if (source === 'fan' || source === 'even') return simulatedSample(DEFAULT_SEED, source === 'fan');
    return data ? data[source] : null;
  }, [data, source]);

  const fit = useMemo(() => {
    if (!sample) return null;
    const { slope, intercept } = slopeAndIntercept(sample.x, sample.y);
    const residuals = sample.y.map((y, t) => y - intercept - slope * sample.x[t]);
    const weights = slopeWeights(sample.x);
    const xBar = sample.x.reduce((s, v) => s + v, 0) / sample.x.length;
    return { slope, residuals, weights, xBar, noise: noiseLevels(sample.x, residuals), top: topWeightShare(weights, 0.1) };
  }, [sample]);

  const classical = useTweened(fit ? fit.noise.classical : 0);
  const white = useTweened(fit ? fit.noise.white : 0);

  const title = 'Which months pin the slope?';
  if (!sample || !fit) {
    return (
      <WidgetFrame title={title} ariaLabel="Weights of each month in the OLS slope, and the noise of each month. The data is loading." plotHeight={HEIGHT}
        plot={<p style={{ padding: '1rem', margin: 0, color: 'var(--text-muted)' }}>{failed ? 'The data did not load.' : 'Loading the data…'}</p>}
        readout={<p>{failed ? 'The data did not load.' : 'Loading the data…'}</p>} />
    );
  }

  const T = sample.x.length;
  const isData = source === 'recent' || source === 'full';
  const period = isData ? `${sample.dates[0].slice(0, 7)} to ${sample.dates.at(-1)!.slice(0, 7)}` : `seed ${DEFAULT_SEED}`;
  const small = T > 200;
  let plot;
  if (view === 'weights') {
    const [lx, hx] = extent(sample.x);
    const [lw, hw] = extent(fit.weights);
    const pad = (hw - lw) * 0.08;
    plot = (
      <PlotFrame
        x={[lx, hx]}
        y={[lw - pad, hw + pad]}
        height={HEIGHT}
        xTicks={niceTicks(lx, hx, 5)}
        yTicks={niceTicks(lw - pad, hw + pad, 5)}
        formatX={(v) => pct(v)}
        formatY={(v) => num(v, Math.abs(hw) < 1 ? 2 : 0)}
        xLabel="market excess return x, per month"
        yLabel="weight of the month's error in the slope"
        baseline={0}
        marginLeft={52}
      >
        {sample.x.map((x, t) => (
          <Line.Segment key={t} point1={[x, 0]} point2={[x, fit.weights[t]]} color="var(--c-model)" weight={small ? 1 : 2} opacity={0.75} />
        ))}
        <Point x={fit.xBar} y={0} color="var(--text)" svgCircleProps={{ r: 5, style: { fill: 'var(--bg-inset)', strokeWidth: 2.5, stroke: 'var(--text)' } }} />
        <Label x={fit.xBar} y={0} attach="se" attachDistance={8} size={12} color="var(--text)">pivot: mean month</Label>
      </PlotFrame>
    );
  } else {
    const dx = sample.x.map((x) => Math.abs(x - fit.xBar));
    const de = fit.residuals.map(Math.abs);
    const [, hx] = extent(dx);
    const [, he] = extent([...de, fit.noise.white]);
    const top = he * 1.08;
    plot = (
      <PlotFrame
        x={[0, hx * 1.02]}
        y={[0, top]}
        height={HEIGHT}
        xTicks={niceTicks(0, hx, 5)}
        yTicks={niceTicks(0, top, 5)}
        formatX={(v) => pct(v)}
        formatY={(v) => pct(v)}
        xLabel="distance of the market from its mean, |x − x̄|"
        yLabel="size of the residual, |ε̂|"
      >
        {dx.map((d, t) => <Point key={t} x={d} y={de[t]} color="var(--c-error)" opacity={0.7} svgCircleProps={{ r: small ? 2 : 3.5 }} />)}
        <Line.Segment point1={[0, classical]} point2={[hx * 1.02, classical]} color="var(--text-muted)" weight={2} style="dashed" />
        <Line.Segment point1={[0, white]} point2={[hx * 1.02, white]} color="var(--c-error)" weight={2.5} />
        <Label x={hx * 1.02} y={classical} attach={classical > white ? 'nw' : 'sw'} attachDistance={6} size={12} color="var(--text-muted)">classical: same noise every month</Label>
        <Label x={hx * 1.02} y={white} attach={classical > white ? 'sw' : 'nw'} attachDistance={6} size={12} color="var(--c-error)">White: noise weighted by (x − x̄)²</Label>
      </PlotFrame>
    );
  }

  return (
    <WidgetFrame
      title={title}
      ariaLabel={
        view === 'weights'
          ? `${T} months of ${SOURCE_NAMES[source]}: each month's weight in the slope against the market's excess return. The weights lie on a straight line through zero at the mean month; the 10% of months farthest from the mean carry ${pct(fit.top)} of the sum of squared weights.`
          : `${T} months of ${SOURCE_NAMES[source]}: the size of each residual against the distance of the market from its mean. The classical noise level is ${pct(fit.noise.classical, 2)}; the noise weighted by squared distance is ${pct(fit.noise.white, 2)}, ${num(fit.noise.ratio)} times as large, which is the ratio of the White to the classical standard error.`
      }
      plotHeight={HEIGHT}
      plot={plot}
      controls={
        <>
          <Segmented label="View" value={view} onChange={setView} options={[
            { value: 'weights', label: 'weights' },
            { value: 'noise', label: 'noise' },
          ]} />
          <Select label="Data" value={source} onChange={setSource} options={(Object.keys(SOURCE_NAMES) as Source[]).map((value) => ({ value, label: SOURCE_NAMES[value] }))} />
        </>
      }
      readout={
        view === 'weights' ? (
          <dl className="readout-grid">
            <dt><RichText>{'Slope $\\hat\\beta$'}</RichText></dt>
            <dd style={{ color: 'var(--c-model)' }}>{num(fit.slope)}</dd>
            <dt>Months</dt>
            <dd>{T}, {period}</dd>
            <dt>Share of the weight in the 10% farthest months</dt>
            <dd>{pct(fit.top)}</dd>
          </dl>
        ) : (
          <dl className="readout-grid">
            <dt><RichText>{'Classical noise $\\hat\\sigma$'}</RichText></dt>
            <dd>{pct(fit.noise.classical, 2)}</dd>
            <dt>White: weighted noise</dt>
            <dd style={{ color: 'var(--c-error)' }}>{pct(fit.noise.white, 2)}</dd>
            <dt><RichText>{'Ratio $= \\mathrm{se}_{\\text{White}}/\\mathrm{se}_{\\text{classical}}$'}</RichText></dt>
            <dd>{num(fit.noise.ratio)}</dd>
            <dt><RichText>{'$\\mathrm{se}(\\hat\\beta)$: classical, White'}</RichText></dt>
            <dd>{num(fit.noise.seClassical, 3)}, {num(fit.noise.seWhite, 3)}</dd>
          </dl>
        )
      }
      caption={
        (isData
          ? `Data: ff25-size-bm-monthly (portfolio ${PORTFOLIO}) and ff3-monthly (Mkt-RF, RF), Kenneth French Data Library, ${period}. `
          : `Simulated (seeded), as in the playground: true $\\beta = 1.2$, ${source === 'fan' ? 'noise that grows with the market move' : 'noise of the same size every month'}. `)
        + (view === 'weights'
          ? 'Weight $w_t = (x_t - \\bar x)/\\sum_s (x_s - \\bar x)^2$, so that $\\hat\\beta = \\beta + \\sum_t w_t\\varepsilon_t$; in units of one over the return.'
          : 'Classical: $\\hat\\sigma = \\sqrt{\\sum_t \\hat\\varepsilon_t^2/(T - 2)}$. White: $\\sqrt{\\sum_t (x_t - \\bar x)^2\\hat\\varepsilon_t^2 / \\sum_t (x_t - \\bar x)^2}$. Each standard error is its noise level over $\\sqrt{\\sum_t (x_t - \\bar x)^2}$.')
      }
    />
  );
}
