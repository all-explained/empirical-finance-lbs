import { Line, MovablePoint, Point, useTransformContext, vec } from 'mafs';
import { useMemo, useState } from 'react';
import { discoveryCounts } from '../../lib/stats/multipleTesting';
import { Button, Segmented, Slider } from '../ui/controls';
import { RichText } from '../ui/Tex';
import { WidgetFrame } from '../ui/WidgetFrame';
import { clamp, count } from './format';
import { Label, PlotFrame } from './PlotFrame';
import {
  COUNT_RANGE, DEFAULT_COUNT, DEFAULT_SEED, DEFAULT_TRUE_SHARE, MONTHS, Q, RULES, ruleLine, strategySearch,
  TRUE_SHARE_RANGE, TRUE_SHARPE, type Rule,
} from './multipleTestingSample';
import {
  DEFAULT_LOST_SHARE, DEFAULT_VOLATILITY, LOST_SHARE_RANGE, minedView, MODELS, PEER_REVIEW_SEED, published, publishedPoints,
  SHOWN_MINED, shrinkageView, usePeerReviewData, VOLATILITY_RANGE, type MeanPoint,
} from './peerReviewSample';
import { defaultPrior, type DecayModel } from '../../lib/finance/peerReview';

const HEIGHT = 300;
const X: [number, number] = [-4.5, 8.5];
const Y: [number, number] = [0, 2.45];
const LINE: [number, number] = [0.5, 6];
/** Vertical bands of the strip plot: strategies without alpha below, with a true alpha above. */
const NULL_BAND: [number, number] = [0.08, 0.92];
const TRUE_BAND: [number, number] = [1.25, 2.05];
const HANDLE_Y = (NULL_BAND[1] + TRUE_BAND[0]) / 2;
const RULE_NAMES: Record<Rule, string> = {
  single: 'single test at 5%', three: 'the bar of 3', bonferroni: 'Bonferroni at 5%', holm: 'Holm at 5%', bhy: 'BHY at 5%',
};

const pct = (v: number) => `${(v * 100).toFixed(0)}%`;
const minus = (v: number, digits: number) => `${v < 0 ? '−' : ''}${Math.abs(v).toFixed(digits)}`;

/**
 * Default (Chapter 29): a seeded search over many strategies, a few with a true alpha. Each strategy is a point at its
 * t-statistic, in the top row if its alpha is real and in the bottom row if not. A line on |t| splits
 * discoveries (filled) from the rest (hollow); the reader drags it, slides it or snaps it to a rule.
 * `preset="peer-review"` (Chapter 65): published predictors against seeded data-mined signals, each at its in-sample
 * and post-sample mean (`PublishedAgainstMined`).
 */
export default function MultipleTesting({ preset }: { preset?: 'peer-review' }) {
  return preset === 'peer-review' ? <PublishedAgainstMined /> : <StrategySearch />;
}

function StrategySearch() {
  const [n, setN] = useState(DEFAULT_COUNT);
  const [share, setShare] = useState(DEFAULT_TRUE_SHARE);
  const [seed, setSeed] = useState(DEFAULT_SEED);
  const [rule, setRule] = useState<Rule | 'free'>('single');
  const [free, setFree] = useState(1.96);

  const search = useMemo(() => strategySearch(seed, n, share), [seed, n, share]);
  const line = useMemo(() => (rule === 'free' ? free : ruleLine(search.t, rule)), [rule, free, search]);
  const counts = discoveryCounts(search.t, search.isTrue, line);
  const trueCount = search.isTrue.filter(Boolean).length;
  const nullCount = n - trueCount;
  const discoveries = counts.trueDiscoveries + counts.falseDiscoveries;
  const setLineValue = (v: number) => {
    setFree(clamp(Math.round(v * 100) / 100, ...LINE));
    setRule('free');
  };
  const shownLine = clamp(line, X[0], X[1]);

  const plot = (
    <PlotFrame
      x={X}
      y={Y}
      height={HEIGHT}
      xTicks={[-4, -2, 0, 2, 4, 6, 8]}
      yTicks={[]}
      formatX={(v) => minus(v, 0)}
      xLabel={<tspan style={{ fill: 'var(--c-signal)' }}>t-statistic of the strategy's mean return</tspan>}
      marginLeft={14}
    >
      <Line.Segment point1={[-shownLine, 0]} point2={[-shownLine, TRUE_BAND[1]]} color="var(--text)" weight={1.5} style="dashed" />
      <Line.Segment point1={[shownLine, 0]} point2={[shownLine, TRUE_BAND[1] + 0.2]} color="var(--text)" weight={2} />
      {search.t.map((t, i) => {
        const real = search.isTrue[i];
        const [lo, hi] = real ? TRUE_BAND : NULL_BAND;
        const color = real ? 'var(--c-signal)' : 'var(--c-prob)';
        return (
          <Point
            key={i}
            x={clamp(t, X[0] + 0.1, X[1] - 0.1)}
            y={lo + search.jitter[i] * (hi - lo)}
            color={color}
            svgCircleProps={{ r: 2.6, style: Math.abs(t) > line ? { fillOpacity: 0.8 } : { fill: 'none', stroke: color, strokeWidth: 1.2 } }}
          />
        );
      })}
      <Label x={X[0] + 0.15} y={TRUE_BAND[1] + 0.05} attach="ne" attachDistance={2} size={12} color="var(--c-signal)">{`true alpha: ${trueCount}`}</Label>
      <Label x={X[0] + 0.15} y={NULL_BAND[1] + 0.05} attach="ne" attachDistance={2} size={12} color="var(--text-muted)">{`no alpha: ${nullCount}`}</Label>
      <Label x={shownLine} y={Y[1] - 0.06} attach="e" attachDistance={4} size={12} color="var(--text)">{`|t| = ${line.toFixed(2)}`}</Label>
      <MovablePoint point={[shownLine, HANDLE_Y]} constrain={([x]) => [clamp(x, ...LINE), HANDLE_Y]} onMove={([x]) => setLineValue(x)} color="var(--text)" />
    </PlotFrame>
  );

  const lineName = rule === 'free' ? 'a line you set' : RULE_NAMES[rule];
  return (
    <WidgetFrame
      title="A search over many strategies, and where to draw the line"
      ariaLabel={`A strip plot of the t-statistics of ${n} simulated strategies: ${trueCount} with a true alpha in the top row, and ${nullCount} without alpha in the bottom row. A vertical line at |t| = ${line.toFixed(2)}, ${lineName}, gives ${discoveries} discoveries: ${counts.trueDiscoveries} true and ${counts.falseDiscoveries} false, with ${counts.misses} true strategies missed. The false discovery proportion is ${pct(counts.falseDiscoveryProportion)}.`}
      plotHeight={HEIGHT}
      plot={plot}
      controls={
        <>
          <Slider label="Line $|t|$" value={line} min={LINE[0]} max={LINE[1]} step={0.01} onChange={setLineValue} format={(v) => v.toFixed(2)} color="var(--text)" />
          <Segmented<Rule | 'free'> label="Snap the line to a rule" value={rule} onChange={setRule} options={RULES} />
          <Slider label="Strategies tried $n$" value={n} min={COUNT_RANGE[0]} max={COUNT_RANGE[1]} step={10} onChange={setN} format={count} />
          <Slider label="Share with a true alpha" value={share} min={TRUE_SHARE_RANGE[0]} max={TRUE_SHARE_RANGE[1]} step={0.01} onChange={setShare} format={pct} color="var(--c-signal)" />
          <Button onClick={() => setSeed((s) => s + 1)}>New seed</Button>
        </>
      }
      readout={
        <>
          <p style={{ margin: '0 0 0.5rem' }}>
            ● filled: a discovery, |t| above the line · ○ hollow: not a discovery.{' '}
            <span style={{ color: 'var(--c-signal)' }}>Top row: true alpha</span> · bottom row: no alpha.
          </p>
          <dl className="readout-grid">
            <dt>Line</dt>
            <dd><RichText>{`$|t| = ${line.toFixed(2)}$`}</RichText></dd>
            <dt>Discoveries</dt>
            <dd>{discoveries} of {n}</dd>
            <dt>True: filled, top</dt>
            <dd>{counts.trueDiscoveries} of {trueCount}</dd>
            <dt>False: filled, bottom</dt>
            <dd>{counts.falseDiscoveries} of {nullCount}</dd>
            <dt>Missed: hollow, top</dt>
            <dd>{counts.misses}</dd>
            <dt>False share (FDP)</dt>
            <dd>{discoveries ? pct(counts.falseDiscoveryProportion) : '0% (no discoveries)'}</dd>
            <dt>Expected false</dt>
            <dd>{counts.expectedFalseDiscoveries.toFixed(1)}</dd>
            <dt>Seed</dt>
            <dd>{seed}</dd>
          </dl>
        </>
      }
      caption={`Simulated (seeded): $n$ strategies with ${MONTHS} months of independent normal returns and a volatility of 15% a year. The strategies with a true alpha have a Sharpe ratio of ${TRUE_SHARPE} a year; the others have a mean of zero. $t = \\bar R/(s/\\sqrt T)$, $p_i = 2\\Phi(-|t_i|)$, the expected false count is $n_0 \\times 2\\Phi(-|t|)$ at the line, and Bonferroni, Holm and BHY run at $q = ${Q * 100}\\%$. Points beyond the axis sit at its edge.`}
    />
  );
}

// ---------------------------------------------------------------------------------------------------------------
// Chapter 65: published predictors against data-mined signals.

const PR_HEIGHT = 340;
/** In-sample mean across, post-sample mean up, both in bps per month. */
const PR_X: [number, number] = [0, 250];
const PR_Y: [number, number] = [-100, 250];
const MODEL_NAMES: Record<DecayModel, string> = { raw: 'raw returns', capm: 'CAPM abnormal returns', 'ff3-mom': 'FF3 + momentum abnormal returns' };

const pct1 = (v: number) => `${minus(v * 100, 1)}%`;

function usePixels() {
  const { viewTransform, userTransform } = useTransformContext();
  const matrix = vec.matrixMult(viewTransform, userTransform);
  return (x: number, y: number) => vec.transform([clamp(x, ...PR_X), clamp(y, ...PR_Y)], matrix);
}

/** Published predictors as squares, so shape as well as colour sets them apart from the mined circles. */
function Squares({ points }: { points: MeanPoint[] }) {
  const toPixels = usePixels();
  return (
    <g>
      {points.map((p, i) => {
        const [cx, cy] = toPixels(p.inSample, p.postSample);
        return <rect key={i} x={cx - 3.5} y={cy - 3.5} width={7} height={7} style={{ fill: 'var(--c-signal)', fillOpacity: 0.85, stroke: 'var(--bg)', strokeWidth: 0.8 }} />;
      })}
    </g>
  );
}

/** The line y = slope × x from the origin to the edge of the plot, with its own dash pattern. */
function Ray({ slope, color, width, dash }: { slope: number; color: string; width: number; dash?: string }) {
  const toPixels = usePixels();
  const end = slope > 0 ? Math.min(PR_X[1], PR_Y[1] / slope) : slope < 0 ? Math.min(PR_X[1], PR_Y[0] / slope) : PR_X[1];
  const [x1, y1] = toPixels(0, 0);
  const [x2, y2] = toPixels(end, slope * end);
  return <line x1={x1} y1={y1} x2={x2} y2={y2} style={{ stroke: color, strokeWidth: width, strokeDasharray: dash, strokeLinecap: 'round' }} />;
}

/**
 * Each published OSAP predictor (square) and a sample of the selected seeded data-mined signals (circle) at its
 * in-sample and post-sample mean, with the 45-degree line, each group's retention line and the line shrinkage alone
 * implies. Everything is computed in peerReviewSample.ts through peerReview.ts.
 */
function PublishedAgainstMined() {
  const [model, setModel] = useState<DecayModel>('raw');
  const [volatility, setVolatility] = useState(DEFAULT_VOLATILITY);
  const [lostShare, setLostShare] = useState(DEFAULT_LOST_SHARE);
  const [seed, setSeed] = useState(PEER_REVIEW_SEED);
  const { data, failed } = usePeerReviewData();

  const decay = useMemo(() => (data ? published(data, model) : null), [data, model]);
  const points = useMemo(() => (decay ? publishedPoints(decay) : []), [decay]);
  const mined = useMemo(() => (decay ? minedView(decay, seed, volatility, lostShare) : null), [decay, seed, volatility, lostShare]);
  const shrinkage = useMemo(() => (decay ? shrinkageView(decay, volatility) : null), [decay, volatility]);

  const ticks = [0, 50, 100, 150, 200, 250];
  const plot = decay && mined && shrinkage ? (
    <PlotFrame
      x={PR_X}
      y={PR_Y}
      height={PR_HEIGHT}
      xTicks={ticks}
      yTicks={[-100, -50, ...ticks]}
      formatX={(v) => minus(v, 0)}
      formatY={(v) => minus(v, 0)}
      xLabel="in-sample mean, bps a month"
      yLabel="post-sample mean, bps a month"
      baseline={0}
    >
      {mined.points.map((p, i) => (
        <Point key={i} x={clamp(p.inSample, ...PR_X)} y={clamp(p.postSample, ...PR_Y)} color="var(--c-prob)" svgCircleProps={{ r: 2.4, style: { fillOpacity: 0.45 } }} />
      ))}
      <Squares points={points} />
      <Ray slope={1} color="var(--text-muted)" width={1.2} />
      <Ray slope={shrinkage.retention} color="var(--c-model)" width={2.5} dash="2 5" />
      <Ray slope={mined.retention} color="var(--c-prob)" width={2.5} dash="9 6" />
      <Ray slope={decay.meanRetention} color="var(--c-signal)" width={2.5} />
      <Label x={205} y={215} attach="w" attachDistance={10} size={12} color="var(--text-muted)">45°: no decay</Label>
    </PlotFrame>
  ) : (
    <p style={{ padding: '1rem', margin: 0, color: 'var(--text-muted)' }}>{failed ? 'The data did not load.' : 'Loading the data…'}</p>
  );

  return (
    <WidgetFrame
      title="Published predictors against data-mined signals"
      ariaLabel={decay && mined && shrinkage
        ? `A scatter of mean returns in bps a month, in sample across and after the sample up, on ${MODEL_NAMES[model]}. Squares: ${decay.predictors.length} published predictors with in-sample t above 2, whose solid line through the origin has slope ${pct1(decay.meanRetention)}, their mean retention. Circles: a sample of the ${count(mined.selected)} seeded data-mined signals with |t| above 2, out of ${count(mined.drawn)}, whose dashed line has slope ${pct1(mined.retention)}. A dotted line at ${pct1(shrinkage.retention)} is what shrinkage of the in-sample mean alone implies, and a thin 45-degree line is no decay.`
        : 'A scatter of in-sample against post-sample mean returns of published and data-mined signals, still loading.'}
      plotHeight={PR_HEIGHT}
      plot={plot}
      controls={
        <>
          <Segmented<DecayModel> label="Returns" value={model} onChange={setModel} options={MODELS} />
          <Slider label="Noise of mined signals $\sigma$, a year" value={volatility} min={VOLATILITY_RANGE[0]} max={VOLATILITY_RANGE[1]} step={0.01} onChange={setVolatility} format={(v) => `${(v * 100).toFixed(0)}%`} color="var(--c-prob)" />
          <Slider label="Mean lost after the sample $-\Delta\mu_i/\mu_i$" value={lostShare} min={LOST_SHARE_RANGE[0]} max={LOST_SHARE_RANGE[1]} step={0.01} onChange={setLostShare} format={pct} color="var(--c-prob)" />
          <Button onClick={() => setSeed((s) => s + 1)}>New seed</Button>
        </>
      }
      readout={
        <>
          <p style={{ margin: '0 0 0.5rem' }}>
            <span style={{ color: 'var(--c-signal)' }}>■ published, solid line</span> · ● mined, dashed line ·{' '}
            <span style={{ color: 'var(--c-model)' }}>dotted: shrinkage alone</span>. Retention: post-sample mean per
            100 bps in sample.
          </p>
          {decay && mined && shrinkage ? (
            <dl className="readout-grid">
              <dt>■ Published kept</dt>
              <dd>{decay.predictors.length} predictors</dd>
              <dt>● Mined drawn</dt>
              <dd>{count(mined.drawn)} signals</dd>
              <dt>● Mined kept, |t| &gt; 2</dt>
              <dd>{count(mined.selected)} signals</dd>
              <dt>■ Published retention</dt>
              <dd>{pct1(decay.meanRetention)}</dd>
              <dt>● Mined retention</dt>
              <dd>{pct1(mined.retention)}</dd>
              <dt>Retention, shrinkage alone</dt>
              <dd>{pct1(shrinkage.retention)}</dd>
              <dt>Seed</dt>
              <dd>{seed}</dd>
            </dl>
          ) : (
            <p style={{ margin: 0 }}>{failed ? 'The data did not load.' : 'Loading the data…'}</p>
          )}
        </>
      }
      caption={`Published: Chen & Zimmermann's Open Source Asset Pricing predictors (osap-ls-monthly and osap-signals, October 2025 release, 1963–2024), each in its original paper's construction, at most two per paper, with nine or more post-sample years and in-sample $t > 2$; abnormal returns subtract the betas on ff3-monthly and mom-monthly estimated in each period. Mined: seeded from the model of Chen, Lopez-Lira & Zimmermann (2024, Appendix A), 1,000 signals with each published predictor's sample lengths, kept if $|t| > 2$ and signed so the in-sample mean is positive; a sample of at most ${SHOWN_MINED} is drawn. The noise slider sets their volatility, so $\\sigma_e = \\sigma/\\sqrt T$, and the other slider their $\\Delta\\mu_i$. Each group's line has its mean retention as slope; the dotted line uses $\\sigma_\\mu = ${(1e4 * defaultPrior.sd).toFixed(0)}$ bps and each predictor's $\\sigma_e$. Points beyond the axes sit at the edge.`}
    />
  );
}
