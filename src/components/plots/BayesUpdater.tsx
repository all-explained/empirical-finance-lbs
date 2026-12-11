import { Line, Polygon, Polyline } from 'mafs';
import { useEffect, useMemo, useState } from 'react';
import { invCdf } from '../../lib/math/normal';
import { type NormalBelief } from '../../lib/stats/bayes';
import { annualiseMean } from '../../lib/stats/moments';
import { Button, Segmented, Slider } from '../ui/controls';
import { RichText } from '../ui/Tex';
import { WidgetFrame } from '../ui/WidgetFrame';
import { usePrefersReducedMotion, useTweened } from './animation';
import {
  DEFAULT_PRIOR, DEFAULT_SEED, densityAt, FIRST_START_YEAR, LAST_START_YEAR, likelihoodOf, marketWindow,
  monthsToMatch, priorOf, SIM_MONTHS, simulatedReturns, TRUE_MEAN, TRUE_VOL, updaterPath,
} from './bayesSample';
import { niceTicks } from './format';
import { Label, PlotFrame } from './PlotFrame';
import { useMarketExcess } from './meanSampling';

type Source = 'sim' | 'ff3';
const HEIGHT = 300;
/** The mean μ on the horizontal axis, in decimal a year. */
const X: [number, number] = [-0.15, 0.3];
const GRID = Array.from({ length: 241 }, (_, i) => X[0] + ((X[1] - X[0]) * i) / 240);
/** Milliseconds per month while playing. */
const TICK = 40;
const Z = invCdf(0.975);

const pct = (v: number, digits = 1) => `${v < 0 ? '−' : ''}${Math.abs(v * 100).toFixed(digits)}%`;
const monthYear = (iso: string) =>
  new Date(`${iso}T00:00:00Z`).toLocaleDateString('en-US', { month: 'short', year: 'numeric', timeZone: 'UTC' });

/** A monthly belief about μ as a belief about the annual mean 12μ: N(12 mean, 144 variance). */
const annual = (belief: NormalBelief): NormalBelief => ({ mean: annualiseMean(belief.mean), variance: 144 * belief.variance });
/** Its density over the annual axis, per percentage point. */
const curve = (belief: NormalBelief): [number, number][] => GRID.map((x) => [x, densityAt(annual(belief), x) / 100]);
const peak = (belief: NormalBelief) => densityAt(annual(belief), annual(belief).mean) / 100;

/**
 * Chapter 50: a normal prior on the monthly mean return, returns arriving one month at a time, and the prior, the
 * likelihood and the posterior as densities over the mean, annualised. The returns are seeded (mean TRUE_MEAN,
 * volatility TRUE_VOL a month) or the market's excess returns from ff3-monthly, from a chosen start year.
 */
export default function BayesUpdater({ initialSource = 'sim', initialMonth = 120 }: { initialSource?: Source; initialMonth?: number }) {
  const [source, setSource] = useState<Source>(initialSource);
  const [startYear, setStartYear] = useState(FIRST_START_YEAR);
  const [priorMean, setPriorMean] = useState(annualiseMean(DEFAULT_PRIOR.mean));
  const [priorSd, setPriorSd] = useState(annualiseMean(DEFAULT_PRIOR.sd));
  const [seed, setSeed] = useState(DEFAULT_SEED);
  const [month, setMonth] = useState(initialMonth);
  const [playing, setPlaying] = useState(false);
  const reduced = usePrefersReducedMotion();
  const { data, failed } = useMarketExcess();

  const sample = useMemo(() => {
    if (source === 'sim') return { dates: null, returns: simulatedReturns(seed), sigma: TRUE_VOL };
    return data ? marketWindow(data, startYear) : null;
  }, [source, seed, data, startYear]);
  const prior = priorOf({ mean: priorMean / 12, sd: priorSd / 12 });
  const path = useMemo(() => (sample ? updaterPath(prior, sample.returns, sample.sigma) : null), [sample, prior.mean, prior.variance]);
  const n = sample?.returns.length ?? SIM_MONTHS;
  const t = Math.min(month, n);

  useEffect(() => { if (reduced) setPlaying(false); }, [reduced]);
  useEffect(() => {
    if (!playing) return;
    const id = setInterval(() => setMonth((m) => {
      if (m >= n) { setPlaying(false); return m; }
      return m + 1;
    }), TICK);
    return () => clearInterval(id);
  }, [playing, n]);

  const posterior: NormalBelief = path && t > 0 ? path[t - 1] : prior;
  const step = path && t > 0 ? path[t - 1] : null;
  const likelihood = sample && t > 0 ? likelihoodOf(sample.returns, t, sample.sigma) : null;
  const lastPosterior = path ? path[n - 1] : prior;
  // useTweened can dip just below its start value on its first frame (GitHub issue 120); the clamp keeps the axis positive.
  const top = Math.max(1e-3, useTweened(1.2 * Math.max(peak(prior), peak(lastPosterior))));
  const priorWeight = step ? step.priorWeight : 1;
  const lower = step ? step.lower : prior.mean - Z * Math.sqrt(prior.variance);
  const upper = step ? step.upper : prior.mean + Z * Math.sqrt(prior.variance);
  const matchMonths = sample ? monthsToMatch(prior, sample.sigma) : NaN;
  const lastDate = sample?.dates && t > 0 ? sample.dates[t - 1] : null;
  const ready = sample && path;

  const plot = ready ? (
    <PlotFrame
      x={X}
      y={[0, top]}
      height={HEIGHT}
      xTicks={niceTicks(X[0], X[1], 9)}
      yTicks={niceTicks(0, top, 4)}
      formatX={(v) => pct(v, 0)}
      formatY={(v) => v.toFixed(2)}
      xLabel="mean excess return μ, % a year"
      yLabel="density per point"
    >
      {source === 'sim' && (
        <>
          <Line.Segment point1={[annualiseMean(TRUE_MEAN), 0]} point2={[annualiseMean(TRUE_MEAN), top * 0.86]} color="var(--text-muted)" weight={1} />
          <Label x={annualiseMean(TRUE_MEAN)} y={top * 0.86} attach="n" attachDistance={4} size={12} color="var(--text-muted)">true mean</Label>
        </>
      )}
      <Polygon points={[[X[0], 0], ...curve(posterior), [X[1], 0]]} color="var(--c-model)" fillOpacity={0.18} strokeOpacity={0} />
      <Polyline points={curve(posterior)} color="var(--c-model)" weight={3} fillOpacity={0} />
      {likelihood && <Polyline points={curve(likelihood)} color="var(--c-data)" weight={1.5} fillOpacity={0} />}
      <Polyline points={curve(prior)} color="var(--c-prob)" weight={2} strokeStyle="dashed" fillOpacity={0} />
    </PlotFrame>
  ) : (
    <p style={{ padding: '1rem', margin: 0, color: 'var(--text-muted)' }}>{failed ? 'The data did not load.' : 'Loading the data…'}</p>
  );

  const stepTo = (m: number) => { setPlaying(false); setMonth(Math.max(0, Math.min(n, m))); };
  const play = () => {
    if (reduced) { stepTo(n); return; }
    if (t >= n) setMonth(0);
    setPlaying((p) => !p);
  };
  // A new seed always means new simulated returns, so on market data it also switches to them.
  const newSeed = () => { setPlaying(false); setSeed((s) => s + 1); setSource('sim'); };
  const dataLabel = source === 'sim'
    ? `simulated returns (seed ${seed})`
    : sample?.dates ? `market excess returns from ${monthYear(sample.dates[0])}` : 'market excess returns';

  return (
    <WidgetFrame
      title="A belief about the mean, one month at a time"
      ariaLabel={`Densities over the mean excess return, in percent a year, after ${t} months of ${dataLabel}. The dashed prior is centred at ${pct(priorMean)} with a standard deviation of ${pct(priorSd)}.${likelihood ? ` The likelihood is centred at the sample mean, ${pct(annualiseMean(likelihood.mean))}.` : ''} The shaded posterior is centred at ${pct(annualiseMean(posterior.mean))}, with a 95% interval from ${pct(annualiseMean(lower))} to ${pct(annualiseMean(upper))}; the prior mean still has weight ${pct(priorWeight, 0)}.`}
      plotHeight={HEIGHT}
      plot={plot}
      controls={
        <>
          <Slider label="Prior mean $\mu_0$, a year" value={priorMean} min={-0.04} max={0.14} step={0.005} onChange={setPriorMean} format={(v) => pct(v)} color="var(--c-prob)" />
          <Slider label="Prior SD $\tau_0$, a year" value={priorSd} min={0.005} max={0.12} step={0.005} onChange={setPriorSd} format={(v) => pct(v)} color="var(--c-prob)" />
          <Slider label="Months seen $t$" value={t} min={0} max={n} onChange={stepTo} format={(v) => `${v} of ${n}`} />
          <div style={{ display: 'flex', gap: '0.5rem', flexWrap: 'wrap' }}>
            <Button onClick={() => stepTo(t + 1)} disabled={t >= n}>Step ▶</Button>
            <Button onClick={play}>{reduced ? '⏭ Show all months' : playing ? '❚❚ Pause' : '▶ Play'}</Button>
            <Button onClick={newSeed}>New seed</Button>
          </div>
          <Segmented label="Data" value={source} onChange={(s) => { setPlaying(false); setSource(s); }} options={[
            { value: 'sim', label: 'Simulated' },
            { value: 'ff3', label: 'Market (ff3-monthly)' },
          ]} />
          {source === 'ff3' && (
            <Slider label="Start year" value={startYear} min={FIRST_START_YEAR} max={LAST_START_YEAR} onChange={setStartYear} />
          )}
        </>
      }
      readout={
        <>
          <p style={{ margin: '0 0 0.5rem', display: 'flex', flexWrap: 'wrap', gap: '0 1rem' }}>
            <span style={{ color: 'var(--c-prob)' }}>– – dashed: prior</span>
            <span style={{ color: 'var(--c-data)' }}>thin line: likelihood</span>
            <span style={{ color: 'var(--c-model)' }}>shaded: posterior</span>
          </p>
          <p style={{ margin: '0 0 0.5rem' }}>Means and intervals in % a year.</p>
          <dl className="readout-grid">
            <dt>Month</dt>
            <dd>{t} of {n}</dd>
            {source === 'ff3' && (
              <>
                <dt>Last month seen</dt>
                <dd>{lastDate ? monthYear(lastDate) : 'none yet'}</dd>
              </>
            )}
            <dt><RichText>{'Sample mean $\\bar r_t$'}</RichText></dt>
            <dd style={{ color: 'var(--c-data)' }}>{likelihood ? pct(annualiseMean(likelihood.mean)) : 'no data yet'}</dd>
            <dt><RichText>{'Posterior mean $\\hat\\mu_t$'}</RichText></dt>
            <dd style={{ color: 'var(--c-model)' }}>{pct(annualiseMean(posterior.mean))}</dd>
            <dt>95% interval</dt>
            <dd>{pct(annualiseMean(lower))} to {pct(annualiseMean(upper))}</dd>
            <dt>Weight on prior mean</dt>
            <dd>{pct(priorWeight)}</dd>
            <dt><RichText>{'Prior worth $\\sigma^2/\\tau_0^2$'}</RichText></dt>
            <dd>{Number.isFinite(matchMonths) ? `${Math.round(matchMonths).toLocaleString('en-US')} months` : '…'}</dd>
          </dl>
        </>
      }
      caption={source === 'sim'
        ? `Simulated (seeded): independent normal monthly excess returns with mean ${pct(TRUE_MEAN, 1)} and volatility ${pct(TRUE_VOL, 1)} a month (${pct(annualiseMean(TRUE_MEAN))} a year). The learner knows $\\sigma$. All means and intervals are annualised: 12 × the monthly value.`
        : `Data: Mkt-RF of ff3-monthly (Kenneth French Data Library)${sample?.dates ? `, ${monthYear(sample.dates[0])} to ${monthYear(sample.dates.at(-1)!)}` : ''}. The learner treats $\\sigma$ as known and sets it to the sample standard deviation of the window${sample ? `, ${pct(sample.sigma, 2)} a month` : ''}. All means and intervals are annualised: 12 × the monthly value.`}
    />
  );
}
