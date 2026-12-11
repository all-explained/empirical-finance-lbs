import { Line, Point, useMovable, useTransformContext, vec } from 'mafs';
import { useMemo, useRef, useState } from 'react';
import { acmStepRegressions, type AcmStepChoice } from '../../lib/finance/acm';
import { arithmeticMean } from '../../lib/finance/returns';
import { ols } from '../../lib/stats/ols';
import { Button, Segmented, Select } from '../ui/controls';
import { RichText } from '../ui/Tex';
import { WidgetFrame } from '../ui/WidgetFrame';
import { ACM_STEPS, useAcmViews, type AcmPreset } from './acmSample';
import { useTweened } from './animation';
import { extent, niceTicks } from './format';
import { PlotFrame } from './PlotFrame';
import { DEFAULT_SEED, PORTFOLIO, simulatedSample, useMarketSample, type RegressionSample, type Source } from './regressionSample';
import { useSdfView, type SdfView } from './sdfGmmSample';

type Errors = 'classical' | 'white';
type Vec = [number, number];
const HEIGHT = 340;
const ERROR_NAMES: Record<Errors, string> = { classical: 'classical', white: 'White' };
// Chapter 3's sources; the 'gmm' preset has its own data and no source menu.
type MarketSource = Exclude<Source, 'gmm'>;
const SOURCE_NAMES: Record<MarketSource, string> = {
  data: 'real data: big value',
  even: 'simulated: even noise',
  fan: 'simulated: fanning noise',
};

const pct = (v: number, digits = 0) => `${v < 0 ? '−' : ''}${Math.abs(v * 100).toFixed(digits)}%`;
const num = (v: number, digits = 2) => (Number.isFinite(v) ? `${v < 0 ? '−' : ''}${Math.abs(v).toFixed(digits)}` : 'not available');
const month = (iso: string) => iso.slice(0, 7);

/** One observation the reader can drag, or move with the arrow keys once focused (Shift: bigger steps). */
function DragDot({ point, onMove, constrain, label }: { point: Vec; onMove: (p: Vec) => void; constrain: (p: Vec) => Vec; label: string }) {
  const ref = useRef<SVGGElement>(null);
  const [focused, setFocused] = useState(false);
  const { dragging } = useMovable({ gestureTarget: ref, onMove, point, constrain });
  const { viewTransform, userTransform } = useTransformContext();
  const [cx, cy] = vec.transform(point, vec.matrixMult(viewTransform, userTransform));
  return (
    <g ref={ref} tabIndex={0} role="button" aria-roledescription="draggable point" aria-label={label} className="mafs-movable-point"
      onFocus={() => setFocused(true)} onBlur={() => setFocused(false)}>
      {/* 44px touch target; Mafs's own stylesheet blanks fills, so set them inline. */}
      <circle cx={cx} cy={cy} r={22} style={{ fill: 'transparent' }} />
      {focused && <circle cx={cx} cy={cy} r={9} style={{ fill: 'none', stroke: 'var(--ui-accent)', strokeWidth: 2 }} />}
      <circle cx={cx} cy={cy} r={dragging || focused ? 5.5 : 4} style={{ fill: 'var(--c-data)', fillOpacity: 0.85 }} />
    </g>
  );
}

function MarketLab({ initialSource }: { initialSource: Source }) {
  const { data, failed } = useMarketSample();
  return <Lab initialSource={initialSource} data={data} failed={failed} />;
}

/** The CAPM's first-stage GMM across the 25 quarterly portfolios: x = E_T[R^e f̃], y = E_T[R^e], both ×4. */
function GmmLab() {
  const { view, failed } = useSdfView();
  const data = useMemo(() => (view ? { dates: [], x: view.marketCovariance, y: view.meanExcess } : null), [view]);
  return <Lab initialSource="gmm" data={data} failed={failed} view={view} />;
}

/**
 * Chapter 3: a scatter of one excess return on the market's, with the OLS line, its residuals, and
 * lines at the slope ± 2 standard errors, classical or White. Every dot can be dragged.
 * Real data (ff25-size-bm-monthly with ff3-monthly) or a seeded simulation with even or fanning noise.
 * Chapter 26 ('gmm'): mean excess returns on covariances with the market, fitted through the origin.
 * Chapter 44 ('acm-var', 'acm-returns', 'acm-cross-section'): one regression of each step of the Adrian–Crump–Moench
 * estimator, see AcmLab.
 */
export default function RegressionLab({ initialSource = 'data' }: { initialSource?: Source | AcmPreset }) {
  if (initialSource in ACM_STEPS) return <AcmLab preset={initialSource as AcmPreset} />;
  return initialSource === 'gmm' ? <GmmLab /> : <MarketLab initialSource={initialSource as Source} />;
}

function Lab({ initialSource, data, failed, view = null }: { initialSource: Source; data: RegressionSample | null; failed: boolean; view?: SdfView | null }) {
  const [source, setSource] = useState<Source>(initialSource);
  const [seed, setSeed] = useState(DEFAULT_SEED);
  const [errors, setErrors] = useState<Errors>('classical');
  const isGmm = source === 'gmm';

  const base: RegressionSample | null = useMemo(
    () => (source === 'data' || source === 'gmm' ? data : simulatedSample(seed, source === 'fan')),
    [source, seed, data],
  );
  // Dragged positions belong to one sample; a new sample (or Reset) starts from its own points.
  const [moved, setMoved] = useState<{ base: RegressionSample | null; points: Vec[] }>({ base: null, points: [] });
  const points: Vec[] = base ? (moved.base === base ? moved.points : base.x.map((x, t) => [x, base.y[t]])) : [];

  // The axes stay put while the reader drags, so a moved dot is visibly moved.
  const box = useMemo(() => {
    if (!base) return null;
    // The first-stage line runs through the origin, so that view keeps the origin in sight.
    const [xLo, xHi] = extent(isGmm ? [0, ...base.x] : base.x);
    const [yLo, yHi] = extent(isGmm ? [0, ...base.y] : base.y);
    const px = (xHi - xLo) * 0.1;
    const py = (yHi - yLo) * 0.1;
    return { x0: xLo - px, x1: xHi + px, y0: yLo - py, y1: yHi + 2 * py };
  }, [base, isGmm]);

  const fit = useMemo(() => {
    if (points.length < 3) return null;
    const x = points.map((p) => p[0]);
    const y = points.map((p) => p[1]);
    try {
      return { ...ols(y, [x], { errors, intercept: !isGmm }), xBar: arithmeticMean(x) };
    } catch {
      return null; // every dot dragged onto one vertical line: no slope exists
    }
  }, [points, errors, isGmm]);

  // Only the market view draws the ± 2 se band.
  const se = useTweened(fit && !isGmm ? fit.standardErrors[1] : 0);

  const title = isGmm ? 'First-stage GMM is a regression through the origin' : 'How much does a stock move with the market?';
  if (!base || !box) {
    return (
      <WidgetFrame title={title} ariaLabel={isGmm ? "Scatter of 25 portfolios' mean excess returns against their covariances with the market. The data is loading." : "Scatter of a portfolio's excess return against the market's. The data is loading."} plotHeight={HEIGHT}
        plot={<p style={{ padding: '1rem', margin: 0, color: 'var(--text-muted)' }}>{failed ? 'The data did not load.' : 'Loading the data…'}</p>}
        readout={<p>{failed ? 'The data did not load.' : 'Loading the data…'}</p>} />
    );
  }

  const { x0, x1, y0, y1 } = box;
  const constrain = ([x, y]: Vec): Vec => [Math.min(Math.max(x, x0), x1), Math.min(Math.max(y, y0), y1)];
  const move = (i: number) => (p: Vec) => setMoved({ base, points: points.map((q, j) => (j === i ? p : q)) });
  const a = isGmm ? 0 : fit?.coefficients[0] ?? NaN;
  const b = fit?.coefficients[isGmm ? 0 : 1] ?? NaN;
  // The dashed lines pivot on the point of means, which the OLS line always passes through.
  const line = (x: number, slope = b) => (fit ? a + b * fit.xBar + slope * (x - fit.xBar) : 0);
  // Endpoints of a line clipped to the plot box, so steep dashed lines stay off the tick labels.
  const ends = (slope = b): [Vec, Vec] => {
    const pivot = line(fit ? fit.xBar : 0);
    const xAt = (y: number) => (fit ? fit.xBar : 0) + (y - pivot) / slope;
    const clip = (x: number): Vec => {
      const y = line(x, slope);
      return y < y0 ? [xAt(y0), y0] : y > y1 ? [xAt(y1), y1] : [x, y];
    };
    return [clip(x0), clip(x1)];
  };
  const isData = source === 'data';
  const period = isData ? `${month(base.dates[0])} to ${month(base.dates.at(-1)!)}` : '';
  const yName = isData ? `${PORTFOLIO} excess return` : 'stock excess return';
  // GMM standard errors come from the library and hold only for the data as loaded, not for dragged dots.
  const dragged = moved.base === base;
  const firstStage = view?.fits.capm.firstStage;
  const meanAbsError = fit ? arithmeticMean(fit.residuals.map(Math.abs)) : NaN;
  const dotLabel = (i: number, [x, y]: Vec) => (isGmm
    ? `${view?.names[i]}: covariance with the market ${x.toFixed(4)}, mean excess return ${pct(y, 1)} a year. Arrow keys move it.`
    : `${isData ? month(base.dates[i]) : `Month ${i + 1}`}: market ${pct(x, 1)}, ${yName} ${pct(y, 1)}. Arrow keys move it.`);

  const plot = (
    <PlotFrame
      x={[x0, x1]}
      y={[y0, y1]}
      height={HEIGHT}
      xTicks={niceTicks(x0, x1, 5)}
      yTicks={niceTicks(y0, y1, 6)}
      formatX={(v) => (isGmm ? num(v, 2) : pct(v))}
      formatY={(v) => pct(v)}
      xLabel={isGmm ? 'covariance with the market, a year' : 'market excess return, per month'}
      yLabel={isGmm ? 'mean excess return, a year' : `${yName}, per month`}
      baseline={y0 < 0 && y1 > 0 ? 0 : undefined}
    >
      {fit && points.map(([x, y], i) => (
        <Line.Segment key={`e${i}`} point1={[x, y]} point2={[x, line(x)]} color="var(--c-error)" weight={1} opacity={0.5} />
      ))}
      {fit && !isGmm && [b - 2 * se, b + 2 * se].map((slope, i) => (
        <Line.Segment key={`band${i}`} point1={ends(slope)[0]} point2={ends(slope)[1]} color="var(--c-model)" weight={1.5} opacity={0.7} style="dashed" />
      ))}
      {fit && <Line.Segment point1={ends()[0]} point2={ends()[1]} color="var(--c-model)" weight={2.5} />}
      {points.map((p, i) => (
        <DragDot key={i} point={p} onMove={move(i)} constrain={constrain} label={dotLabel(i, p)} />
      ))}
    </PlotFrame>
  );

  const name = isData ? `${PORTFOLIO} from ${period}` : `the simulation with seed ${seed}`;
  const span = view ? `${view.first} to ${view.last}` : '';
  return (
    <WidgetFrame
      title={title}
      ariaLabel={
        isGmm
          ? `Scatter of the 25 size and book-to-market portfolios, ${span}: each portfolio's covariance with the market across, its mean excess return in percent a year up. The line through the origin has slope ${num(b)}, the first-stage GMM estimate of b; thin vertical lines show the pricing errors, ${pct(meanAbsError, 2)} a year on average. Every dot can be focused and moved with the arrow keys.`
          : fit
          ? `Scatter of ${points.length} months from ${name}: the market excess return across, the ${yName} up. The fitted line has slope ${num(b)} with a ${ERROR_NAMES[errors]} standard error of ${num(fit.standardErrors[1])}; dashed lines show the slope plus and minus two standard errors. R-squared is ${pct(fit.r2, 1)}. Thin vertical lines show the residuals. Every dot can be focused and moved with the arrow keys.`
          : `Scatter of ${points.length} months from ${name}. No line fits: every dot has the same market return.`
      }
      plotHeight={HEIGHT}
      plot={plot}
      controls={isGmm ? <Button onClick={() => setMoved({ base: null, points: [] })}>Reset dragged dots</Button> : (
        <>
          <Segmented label="Standard errors" value={errors} onChange={setErrors} options={[
            { value: 'classical', label: 'classical' },
            { value: 'white', label: 'White' },
          ]} />
          <Select label="Data" value={source} onChange={setSource} options={(Object.keys(SOURCE_NAMES) as MarketSource[]).map((value) => ({ value, label: SOURCE_NAMES[value] }))} />
          <Button onClick={() => setMoved({ base: null, points: [] })}>Reset dragged dots</Button>
          <Button onClick={() => { if (isData) setSource('fan'); setSeed((s) => s + 1); }}>Re-roll simulation</Button>
        </>
      )}
      readout={
        isGmm && fit ? (
          <>
            <p style={{ margin: '0 0 0.5rem' }}>
              <span style={{ color: 'var(--c-data)' }}>● dots: portfolios</span> ·{' '}
              <span style={{ color: 'var(--c-model)' }}>line: first-stage fit through the origin</span> ·{' '}
              <span style={{ color: 'var(--c-error)' }}>thin lines: pricing errors</span>
            </p>
            <dl className="readout-grid">
              <dt><RichText>{'SDF loading $\\hat b$ (slope)'}</RichText></dt>
              <dd style={{ color: 'var(--c-model)' }}>{num(b)}{firstStage && !dragged ? ` (se ${num(firstStage.bSE[0])})` : ''}</dd>
              <dt><RichText>{'Premium $\\hat\\lambda = \\hat\\Sigma_f \\hat b$'}</RichText></dt>
              <dd>{view ? pct(view.marketVariance * b, 1) : ''} a year{firstStage && !dragged ? ` (se ${pct(4 * firstStage.lambdaSE[0], 1)})` : ''}</dd>
              <dt><RichText>{'Mean $|\\Err{\\hat\\alpha_i}|$'}</RichText></dt>
              <dd style={{ color: 'var(--c-error)' }}>{pct(meanAbsError, 2)} a year</dd>
              <dt>Portfolios, quarters</dt>
              <dd>{fit.nobs}, {view?.quarters} ({span})</dd>
            </dl>
            {dragged && <p style={{ margin: '0.5rem 0 0' }}>Dots moved: the standard errors are hidden, because they describe the data as loaded.</p>}
          </>
        ) : fit ? (
          <>
            <p style={{ margin: '0 0 0.5rem' }}>
              <span style={{ color: 'var(--c-data)' }}>● dots: months</span> ·{' '}
              <span style={{ color: 'var(--c-model)' }}>thick line: OLS fit</span> ·{' '}
              <span style={{ color: 'var(--c-model)' }}>dashed: slope ± 2 se</span> ·{' '}
              <span style={{ color: 'var(--c-error)' }}>thin lines: residuals</span>
            </p>
            <dl className="readout-grid">
              <dt><RichText>{'Intercept $\\hat a$'}</RichText></dt>
              <dd>{pct(a, 2)} a month</dd>
              <dt><RichText>{'Slope (beta) $\\hat\\beta$'}</RichText></dt>
              <dd style={{ color: 'var(--c-model)' }}>{num(b)}</dd>
              <dt><RichText>{`Standard error of $\\hat\\beta$ (${ERROR_NAMES[errors]})`}</RichText></dt>
              <dd>{num(fit.standardErrors[1], 3)}</dd>
              <dt><RichText>{'$t$-statistic for $\\beta = 0$'}</RichText></dt>
              <dd>{num(fit.tStats[1])}</dd>
              <dt><RichText>{'$R^2$'}</RichText></dt>
              <dd>{pct(fit.r2, 1)}</dd>
              <dt>Months</dt>
              <dd>{fit.nobs}{isData ? `, ${period}` : `, seed ${seed}`}</dd>
            </dl>
          </>
        ) : (
          <p>No line fits: every dot has the same market return. Press "Reset dragged dots".</p>
        )
      }
      caption={
        isGmm
          ? `Data: ff25-size-bm-monthly and ff3-monthly (Kenneth French Data Library), compounded into quarters, and fred-cay-quarterly, which sets the quarter grid; ${span}, ${view?.quarters} quarters. Across: $\\mathbb{E}_T[R^e\\tilde f]$, the covariance (divisor $T$) of each portfolio's quarterly excess return with Mkt-RF, ×4. Up: the mean quarterly excess return, ×4. Slope: first-stage GMM $\\hat b$ of $M = 1 - b\\tilde f$. $\\hat\\lambda = \\hat\\Sigma_f\\hat b$, with $\\hat\\Sigma_f$ the market's variance (divisor $T$) ×4. Standard errors: GMM sandwich with no lags, treating the factor's mean and variance as known. Drag a dot, or focus it and use the arrow keys.`
          : isData
          ? `Data: ff25-size-bm-monthly (portfolio ${PORTFOLIO}: the largest fifth of US stocks by size, highest fifth by book-to-market) and ff3-monthly (Mkt-RF, RF), Kenneth French Data Library, ${period}. Excess return = portfolio return − RF. Returns in percent per month. Drag a dot, or focus it and use the arrow keys.`
          : `Simulated (seeded): ${points.length} months of a market excess return with mean 0.5% and volatility 4.5% a month, and a stock with true $\\beta = 1.2$ and noise of 4% a month on average. ${source === 'fan' ? 'Here the noise is small in calm months and large when the market moves a lot.' : 'Here the noise has the same size every month.'} Both cases use the same random draws. Re-roll for a new seed.`
      }
    />
  );
}

const COMPONENTS = ['0', '1', '2', '3', '4'] as const;
type Component = (typeof COMPONENTS)[number];
const ACM_TITLES: Record<AcmPreset, string> = {
  'acm-var': 'Step 1: how persistent is each component?',
  'acm-returns': 'Step 2: how much does a bond move with each shock?',
  'acm-cross-section': 'Step 3: prices of risk from a regression across maturities',
};

/** Digits that tell neighbouring ticks apart. */
const tickDigits = (ticks: number[]) => (ticks.length > 1 ? Math.max(0, Math.ceil(-Math.log10(ticks[1] - ticks[0]) - 1e-9)) : 2);
const maturityName = (n: number) => (n % 12 === 0 ? `${n / 12} ${n === 12 ? 'year' : 'years'}` : `${n} months`);

/**
 * Chapter 44: one regression of a step of the Adrian–Crump–Moench estimator on the paper's sample, from
 * acmStepRegressions, with its fitted line (solid) and a line with the full estimate's slope (dashed). Step 1: a
 * principal component on its own lag. Step 2: a bond's excess return on one state shock. Step 3: across the 12
 * maturities, the slopes on one component against the exposures to its shock.
 */
function AcmLab({ preset }: { preset: AcmPreset }) {
  const step = ACM_STEPS[preset];
  const { views, failed } = useAcmViews();
  const [component, setComponent] = useState<Component>('0');
  const [maturity, setMaturity] = useState('120');
  const k = Number(component);
  const n = Number(maturity);
  const view = views?.paper ?? null;

  const regression = useMemo(() => {
    if (!view) return null;
    const choice: AcmStepChoice = step === 2 ? { step, maturity: n, component: k } : { step, component: k };
    return acmStepRegressions(view.inputs, view.estimate, choice);
  }, [view, step, n, k]);

  const title = ACM_TITLES[preset];
  if (!view || !regression) {
    const note = failed ? 'The data did not load.' : 'Loading the data…';
    return (
      <WidgetFrame title={title} ariaLabel={`One regression of the Adrian–Crump–Moench estimator. ${note}`} plotHeight={HEIGHT}
        plot={<p style={{ padding: '1rem', margin: 0, color: 'var(--text-muted)' }}>{note}</p>} readout={<p>{note}</p>} />
    );
  }

  const { x, y, labels, intercept, slope, full } = regression;
  const throughOrigin = step !== 2;
  const [xLo, xHi] = extent(throughOrigin ? [0, ...x] : x);
  const [yLo, yHi] = extent(throughOrigin ? [0, ...y] : y);
  const [px, py] = [(xHi - xLo) * 0.08, (yHi - yLo) * 0.08];
  const [x0, x1, y0, y1] = [xLo - px, xHi + px, yLo - py, yHi + py];
  // Both lines pass through the point the fit pivots on: the origin, or the point of means when there is a constant.
  const pivot: Vec = throughOrigin ? [0, 0] : [arithmeticMean(x), arithmeticMean(y)];
  const ends = (b: number): [Vec, Vec] => {
    const at = (u: number): Vec => [u, pivot[1] + b * (u - pivot[0])];
    const xAt = (v: number) => pivot[0] + (v - pivot[1]) / b;
    const clip = ([u, v]: Vec): Vec => (v < y0 ? [xAt(y0), y0] : v > y1 ? [xAt(y1), y1] : [u, v]);
    return [clip(at(x0)), clip(at(x1))];
  };
  const xTicks = niceTicks(x0, x1, 5);
  const yTicks = niceTicks(y0, y1, 6);
  const formatX = (v: number) => num(v, tickDigits(xTicks));
  const formatY = step === 2 ? (v: number) => pct(v, Math.max(0, tickDigits(yTicks) - 2)) : (v: number) => num(v, tickDigits(yTicks));
  // Step 3's slopes need five decimals: widen the left margin to the longest tick label, about 7px a character at 12px.
  const marginLeft = Math.max(48, 14 + 7 * Math.max(...yTicks.map((v) => formatY(v).length)));

  const { inputs, estimate, fit } = view;
  const pc = `PC${k + 1}`;
  const first = month(labels[0]);
  const last = month(labels.at(-1)!);
  const exposure = fit.exposures.find((e) => e.n === n);
  const axis = {
    1: { x: `${pc} in month t`, y: `${pc} in month t + 1`, dots: 'months' },
    2: { x: `shock to ${pc}, month t + 1`, y: `${maturityName(n)} excess return, a month`, dots: 'months' },
    3: { x: `exposure to the ${pc} shock`, y: `slope on ${pc}`, dots: 'maturities' },
  }[step];
  const fullName = { 1: `the full VAR's coefficient`, 2: 'the full regression\'s exposure', 3: 'the full price of risk' }[step];
  const pointLabel = (i: number) => (step === 3 ? `${maturityName(Number(labels[i]))}: exposure ${num(x[i], 4)}, slope ${num(y[i], 5)}` : '');

  const plot = (
    <PlotFrame x={[x0, x1]} y={[y0, y1]} height={HEIGHT} xTicks={xTicks} yTicks={yTicks} formatX={formatX} formatY={formatY}
      xLabel={axis.x} yLabel={axis.y} baseline={y0 < 0 && y1 > 0 ? 0 : undefined} marginLeft={marginLeft}>
      {x.map((u, i) => (
        <Point key={i} x={u} y={y[i]} color="var(--c-data)" opacity={step === 3 ? 0.9 : 0.55} svgCircleProps={{ r: step === 3 ? 5 : 2.5 }} />
      ))}
      <Line.Segment point1={ends(full)[0]} point2={ends(full)[1]} color="var(--c-model)" weight={1.5} opacity={0.8} style="dashed" />
      <Line.Segment point1={ends(slope)[0]} point2={ends(slope)[1]} color="var(--c-model)" weight={2.5} />
    </PlotFrame>
  );

  const controls = (
    <>
      <Segmented label="Principal component" value={component} onChange={setComponent}
        options={COMPONENTS.map((c) => ({ value: c, label: `PC${Number(c) + 1}` }))} />
      {step === 2 && (
        <Select label="Bond maturity" value={maturity} onChange={setMaturity}
          options={inputs.returnMonths.map((m) => ({ value: String(m), label: maturityName(m) }))} />
      )}
    </>
  );

  const readout = (
    <>
      <p style={{ margin: '0 0 0.5rem' }}>
        <span style={{ color: 'var(--c-data)', display: 'block' }}>● dots: {axis.dots}</span>
        <span style={{ color: 'var(--c-model)', display: 'block' }}>— solid: {pc} alone</span>
        <span style={{ color: 'var(--c-model)', display: 'block' }}>– – dashed: full estimate</span>
      </p>
      <dl className="readout-grid">
        {step === 2 && (
          <>
            <dt><RichText>{'Intercept $\\hat a$'}</RichText></dt>
            <dd>{pct(intercept, 2)} a month</dd>
          </>
        )}
        <dt>Slope, {pc} alone</dt>
        <dd style={{ color: 'var(--c-model)' }}>{num(slope, step === 3 ? 4 : 3)}</dd>
        {step === 1 && <dt><RichText>{`Full VAR $\\hat\\Phi_{${k + 1}${k + 1}}$`}</RichText></dt>}
        {step === 2 && <dt><RichText>{`Full $\\hat\\beta^{(${n})}_{${k + 1}}$`}</RichText></dt>}
        {step === 3 && <dt><RichText>{`Full $(\\hat\\Lambda_1)_{${k + 1}${k + 1}}$`}</RichText></dt>}
        <dd style={{ color: 'var(--c-model)' }}>{num(full, step === 3 ? 4 : 3)}</dd>
        {step === 2 && exposure && (
          <>
            <dt>Standard error</dt>
            <dd>{num(exposure.se[k], 5)}</dd>
            <dt><RichText>{`Recursion $(B_{${n - 1}})_{${k + 1}}$`}</RichText></dt>
            <dd>{num(exposure.B[k], 3)}</dd>
          </>
        )}
        <dt>{step === 3 ? 'Maturities' : 'Months'}</dt>
        <dd>{x.length}</dd>
      </dl>
    </>
  );

  const span = `${month(inputs.dates[0])} to ${month(inputs.dates.at(-1)!)}`;
  const what = {
    1: `${pc} in month t + 1 against ${pc} in month t, ${x.length} pairs of months from ${first} to ${last}.`,
    2: `the ${maturityName(n)} bond's excess return in month t + 1 against the estimated shock to ${pc} in that month, ${x.length} months from ${first} to ${last}.`,
    3: `the ${x.length} return maturities, 6 months to 10 years: each bond's slope on ${pc} in step 2 against its exposure to the ${pc} shock. ${x.map((_, i) => pointLabel(i)).join('; ')}.`,
  }[step];
  const caption = `Data: gsw-svensson-parameters (Federal Reserve; Gürkaynak, Sack and Wright, 2007), the paper's sample ${span}:`
    + ` ${inputs.dates.length} months, ${estimate.pairs.length} of them followed by the next month. State: the first five principal components`
    + ' of the yields at 3 to 120 months, each scaled to variance 1. '
    + {
      1: 'Fit: OLS of the component on its own lag with no constant, because the components have mean zero. The full VAR also uses the other four lags.',
      2: 'Excess return: the log return of buying the bond and selling it a month later, less the one-month yield, in % a month. Shock: the residual of step 1. Fit: OLS with a constant. The full regression also uses the other four shocks and the five components in month t.',
      3: 'Exposure: step 2\'s slope on the shock. Slope: step 2\'s slope on the component in month t. Fit: OLS through the origin, as in step 3. The full regression uses all five exposures at once.',
    }[step];

  return (
    <WidgetFrame
      title={title}
      ariaLabel={`Scatter of ${what} The solid line, from ${pc} alone, has slope ${num(slope, 4)}; the dashed line has ${fullName}, ${num(full, 4)}.`}
      plotHeight={HEIGHT}
      plot={plot}
      controls={controls}
      readout={readout}
      caption={caption}
    />
  );
}
