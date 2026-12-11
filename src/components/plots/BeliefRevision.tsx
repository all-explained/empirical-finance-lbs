import { Line, Polygon, Polyline } from 'mafs';
import { useEffect, useMemo, useState } from 'react';
import { Button, Segmented, Select, Slider } from '../ui/controls';
import { RichText } from '../ui/Tex';
import { WidgetFrame } from '../ui/WidgetFrame';
import { usePrefersReducedMotion } from './animation';
import {
  beliefPath, DEFAULT_SEED, learningInputs, SEEDED_QUARTERS, type PriorName, type Source,
} from './beliefRevisionSample';
import { useConsumptionData } from './consumptionSample';
import { extent, niceTicks } from './format';
import { PlotFrame } from './PlotFrame';

const GROWTH_HEIGHT = 210;
const PERSISTENCE_HEIGHT = 170;
const SURPRISE_HEIGHT = 170;
/** Quarterly growth axis, in decimals. The 2020 quarters (−10% and +8%) are drawn at its edges. */
const GROWTH_RANGE: [number, number] = [-0.015, 0.025];
const PERSISTENCE_RANGE: [number, number] = [-0.25, 1];
/** Milliseconds per quarter while the path plays. */
const TICK = 60;

const PRIOR_NAMES: Record<PriorName, string> = { historical: 'historical', lookAhead: 'look-ahead', fixed: 'fixed parameters' };

const signed = (v: number, digits: number) => `${v < 0 ? '−' : v > 0 ? '+' : ''}${Math.abs(v).toFixed(digits)}`;
const pct = (v: number, digits = 2) => `${v < 0 ? '−' : ''}${Math.abs(v * 100).toFixed(digits)}%`;
const num = (v: number, digits = 2) => `${v < 0 ? '−' : ''}${Math.abs(v).toFixed(digits)}`;
const clampTo = (v: number, [lo, hi]: [number, number]) => Math.min(hi, Math.max(lo, v));
/** "1987-07-01" → "1987-Q3". */
const quarterName = (date: string) => `${date.slice(0, 4)}-Q${(Number(date.slice(5, 7)) + 2) / 3}`;
const decimalYear = (date: string) => Number(date.slice(0, 4)) + (Number(date.slice(5, 7)) - 1) / 12;

/**
 * Chapter 52: an investor learns the mean and persistence of quarterly consumption growth from a prior, one quarter
 * at a time, on a seeded economy or on our data. Panels: growth with the posterior of its mean, the posterior of its
 * persistence, and the cumulative gap between the realised and the ex-ante excess return of a levered claim priced
 * with Epstein–Zin preferences under those beliefs (anticipated utility).
 */
export default function BeliefRevision() {
  const { data, failed } = useConsumptionData({ monthly: true });
  const [source, setSource] = useState<Source>('seeded');
  const [prior, setPrior] = useState<PriorName>('historical');
  const [seed, setSeed] = useState(DEFAULT_SEED);
  // Infinity shows the last quarter, whatever the path's length.
  const [quarter, setQuarter] = useState(Infinity);
  const [playing, setPlaying] = useState(false);
  const reduced = usePrefersReducedMotion();

  const inputs = useMemo(() => (data ? learningInputs(data) : null), [data]);
  const path = useMemo(() => (inputs ? beliefPath(inputs, source, prior, seed) : null), [inputs, source, prior, seed]);
  const T = path ? path.dc.length : SEEDED_QUARTERS;
  const t = Math.min(quarter, T - 1);

  useEffect(() => { if (reduced) setPlaying(false); }, [reduced]);
  useEffect(() => {
    if (!playing) return;
    const id = setInterval(() => setQuarter((q) => {
      if (q + 1 >= T - 1) setPlaying(false);
      return Math.min(q + 1, T - 1);
    }), TICK);
    return () => clearInterval(id);
  }, [playing, T]);

  const stepTo = (q: number) => { setPlaying(false); setQuarter(Math.max(0, Math.min(T - 1, q))); };
  const onPlay = () => {
    if (playing) { setPlaying(false); return; }
    // With reduced motion there is no animation: Play shows the whole path at once.
    if (reduced) { setQuarter(T - 1); return; }
    if (t >= T - 1) setQuarter(0);
    setPlaying(true);
  };
  const onSource = (next: Source) => { setPlaying(false); setSource(next); setQuarter(Infinity); };
  // A new seed always shows a seeded economy, so from our data it switches back to one.
  const onNewSeed = () => {
    if (source !== 'seeded') onSource('seeded');
    setSeed((s) => s + 1);
  };

  const xs = path ? (path.dates ? path.dates.map(decimalYear) : path.dc.map((_, s) => s)) : [0, T - 1];
  const [x0, x1] = [xs[0], xs[xs.length - 1]];
  const xTicks = niceTicks(x0, x1, 6).filter((v) => v >= x0 && v <= x1);
  const xLabel = path?.dates ? 'year' : 'quarter';
  const upTo = <V,>(values: V[]) => values.slice(0, t + 1);
  const line = (values: number[], range?: [number, number]) =>
    upTo(values).map((v, s) => [xs[s], range ? clampTo(v, range) : v] as [number, number]);
  const band = (lower: number[], upper: number[], range: [number, number]) =>
    [...line(upper, range), ...line(lower, range).reverse()];

  const [surpriseLo, surpriseHi] = path ? extent(path.surprise) : [0, 0];
  const surpriseRange: [number, number] = [
    Math.floor(Math.min(0, surpriseLo) * 10) / 10 - 0.05, Math.ceil(Math.max(0, surpriseHi) * 10) / 10 + 0.05,
  ];
  const truth = source === 'seeded' && inputs ? inputs.truth : null;
  const truthMean = truth ? truth.a / (1 - truth.phi) : 0;

  const step = path?.beliefs[t];
  const label = path ? (path.dates ? quarterName(path.dates[t]) : `${t + 1} of ${T}`) : '';
  const latestRevision = step && t > 0 ? step.revision : NaN;
  const surprise = path ? path.surprise[t] : 0;

  const plot = path && step ? (
    <>
      <PlotFrame
        x={[x0, x1]}
        y={GROWTH_RANGE}
        height={GROWTH_HEIGHT}
        xTicks={xTicks}
        yTicks={niceTicks(GROWTH_RANGE[0], GROWTH_RANGE[1], 4)}
        formatY={(v) => pct(v, 1)}
        xLabel={xLabel}
        yLabel="growth, % a quarter"
        baseline={0}
      >
        {truth && <Line.Segment point1={[x0, truthMean]} point2={[x1, truthMean]} color="var(--text-muted)" weight={1.5} style="dashed" />}
        <Polyline points={line(path.dc, GROWTH_RANGE)} color="var(--c-data)" weight={1} strokeOpacity={0.6} fillOpacity={0} />
        <Polygon points={band(path.beliefs.map((b) => b.mean.lower), path.beliefs.map((b) => b.mean.upper), GROWTH_RANGE)} color="var(--c-model)" fillOpacity={0.2} strokeOpacity={0} />
        <Polyline points={line(path.beliefs.map((b) => b.mean.mean), GROWTH_RANGE)} color="var(--c-model)" weight={2.5} fillOpacity={0} />
      </PlotFrame>
      <PlotFrame
        x={[x0, x1]}
        y={PERSISTENCE_RANGE}
        height={PERSISTENCE_HEIGHT}
        xTicks={xTicks}
        yTicks={[0, 0.5, 1]}
        formatY={(v) => num(v, 1)}
        xLabel={xLabel}
        yLabel="persistence"
        baseline={0}
      >
        {truth && <Line.Segment point1={[x0, truth.phi]} point2={[x1, truth.phi]} color="var(--text-muted)" weight={1.5} style="dashed" />}
        <Polygon points={band(path.beliefs.map((b) => b.persistence.lower), path.beliefs.map((b) => b.persistence.upper), PERSISTENCE_RANGE)} color="var(--c-model)" fillOpacity={0.2} strokeOpacity={0} />
        <Polyline points={line(path.beliefs.map((b) => b.persistence.mean), PERSISTENCE_RANGE)} color="var(--c-model)" weight={2.5} fillOpacity={0} />
      </PlotFrame>
      <PlotFrame
        x={[x0, x1]}
        y={surpriseRange}
        height={SURPRISE_HEIGHT}
        xTicks={xTicks}
        yTicks={niceTicks(surpriseRange[0], surpriseRange[1], 4)}
        formatY={(v) => pct(v, 0)}
        xLabel={xLabel}
        yLabel="realised − expected, sum"
        baseline={0}
      >
        <Polyline points={line(path.surprise)} color="var(--c-return)" weight={2.5} fillOpacity={0} />
      </PlotFrame>
    </>
  ) : (
    <p style={{ padding: '1rem', margin: 0, color: 'var(--text-muted)' }}>{failed ? 'The data did not load.' : 'Loading the data…'}</p>
  );

  const where = source === 'seeded' ? `a seeded economy, seed ${seed}` : 'our quarterly data';
  return (
    <WidgetFrame
      title="Learning consumption growth, one quarter at a time"
      ariaLabel={
        path && step
          ? `Three panels for ${where}, with the ${PRIOR_NAMES[prior]} prior, up to quarter ${label}.`
            + ` Top: quarterly consumption growth with the posterior mean of mean growth, now ${pct(step.mean.mean)} a quarter, and its 90% band${truth ? `, against the true ${pct(truthMean)} dashed` : ''}.`
            + ` Middle: the posterior mean of persistence, now ${num(step.persistence.mean)}, with its 90% band${truth ? `, against the true ${num(truth.phi)} dashed` : ''}.`
            + ` Bottom: the realised minus the expected excess return of a levered claim, summed since the first quarter: ${signed(surprise * 100, 1)}%.`
          : 'Learning consumption growth. The data is loading.'
      }
      plotHeight={GROWTH_HEIGHT + PERSISTENCE_HEIGHT + SURPRISE_HEIGHT}
      plot={plot}
      controls={
        <>
          <Segmented label="Growth" value={source} onChange={onSource} options={[
            { value: 'seeded', label: 'Seeded' },
            { value: 'data', label: 'Our data' },
          ]} />
          <Select label="Prior" value={prior} onChange={setPrior} options={[
            { value: 'historical', label: 'Historical (1930–1946)' },
            { value: 'lookAhead', label: 'Look-ahead' },
            { value: 'fixed', label: 'Fixed parameters' },
          ]} />
          <Slider label="Quarter shown" value={t} min={0} max={T - 1} onChange={stepTo} format={() => label} />
          <div style={{ display: 'flex', gap: '0.5rem', flexWrap: 'wrap' }}>
            <Button onClick={() => stepTo(t - 1)} disabled={t === 0}>◀ Back</Button>
            <Button onClick={onPlay}>{playing ? '❚❚ Pause' : '▶ Play'}</Button>
            <Button onClick={() => stepTo(t + 1)} disabled={t >= T - 1}>Step ▶</Button>
            <Button onClick={onNewSeed}>New seed</Button>
          </div>
        </>
      }
      readout={
        path && step ? (
          <>
            <p style={{ margin: '0 0 0.5rem' }}>
              <span style={{ color: 'var(--c-data)' }}>— thin: growth</span> ·{' '}
              <span style={{ color: 'var(--c-model)' }}>— thick: posterior, 90% band</span>
              {truth && <> · <span style={{ color: 'var(--text-muted)' }}>– – truth</span></>} ·{' '}
              <span style={{ color: 'var(--c-return)' }}>— bottom: surprise</span>
            </p>
            <dl className="readout-grid">
              <dt>Quarter</dt>
              <dd>{label}</dd>
              <dt><RichText>{'Mean growth $\\hat\\mu_{c,t}$'}</RichText></dt>
              <dd style={{ color: 'var(--c-model)' }}>{pct(step.mean.mean)} a qtr</dd>
              <dt><RichText>{'Persistence $\\hat\\phi_{c,t}$'}</RichText></dt>
              <dd style={{ color: 'var(--c-model)' }}>{num(step.persistence.mean)}</dd>
              <dt>Revision of expected growth</dt>
              <dd>{Number.isNaN(latestRevision) ? 'none yet' : `${signed(latestRevision * 100, 3)} pts`}</dd>
              <dt>Realised − expected return, summed</dt>
              <dd style={{ color: 'var(--c-return)' }}>{signed(surprise * 100, 1)}% in all</dd>
            </dl>
          </>
        ) : (
          <p>{failed ? 'The data did not load.' : 'Loading the data…'}</p>
        )
      }
      caption={
        'An investor learns the quarterly AR(1) $\\Delta c_{t+1} = a + \\phi_c\\Delta c_t + \\sigma_\\varepsilon\\varepsilon_{t+1}$ by Bayes\' rule. '
        + 'Mean growth is $\\mu_c = a/(1 - \\phi_c)$, shown as the ratio of the posterior means with a delta-method band. '
        + `Seeded: ${SEEDED_QUARTERS} quarters from the true AR(1) fitted to our growth of 1952-Q2 to 2009-Q1. `
        + `Data: real consumption per person from fred-cay-quarterly, ${path?.dates ? `${quarterName(path.dates[0])} to ${quarterName(path.dates.at(-1)!)}` : '1952-Q2 on'}; growth beyond the top panel's axis (2020) is drawn at its edge. `
        + 'Historical prior: trained on fred-consumption-annual, 1930 to 1946. Look-ahead and fixed priors: centred on the whole path being learned. '
        + 'Revisions are the change in expected growth one quarter ahead, in percentage points. '
        + 'Bottom: the claim to consumption levered 4.5 times, priced with Epstein–Zin preferences ($\\gamma = 10$, $\\psi = 1.5$, $\\delta = 0.998^3$) at each quarter\'s posterior means; its realised log excess return minus the one expected that quarter, summed from the first quarter.'
      }
    />
  );
}
