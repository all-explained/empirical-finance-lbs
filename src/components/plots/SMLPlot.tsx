import { Line, Point } from 'mafs';
import { useMemo, useState } from 'react';
import { factorPanel, type FactorModel } from '../../lib/finance/timeSeriesTests';
import { annualiseMean } from '../../lib/stats/moments';
import { Segmented, Select } from '../ui/controls';
import { RichText } from '../ui/Tex';
import { WidgetFrame } from '../ui/WidgetFrame';
import { useTweened } from './animation';
import { capmSample, PERIODS, smlView, useCapmData, type Period, type Portfolio } from './capmSample';
import { twoPass } from './famaMacBethSample';
import { extent, niceTicks } from './format';
import { capitalBetaView, INTERMEDIARY_SERIES, type IntermediaryFactor } from './intermediarySample';
import { Label, PlotFrame } from './PlotFrame';
import { useSeriesData } from './seriesSample';
import { ASSET_CHOICES, ZERO_BETA_PERIODS, ZERO_BETA_SERIES, zeroBetaView, type AssetChoice, type ZeroBetaPeriod } from './zeroBetaSample';

const HEIGHT = 340;
const SIZE = ['small', 'size 2', 'size 3', 'size 4', 'big'];
const BM = ['growth', 'B/M 2', 'B/M 3', 'B/M 4', 'value'];
const describe = (name: Portfolio) => {
  const [, me, bm] = name.match(/ME(\d)-BM(\d)/)!.map(Number);
  return `${SIZE[me - 1]}, ${BM[bm - 1]}`;
};
const pct = (v: number, digits = 1) => `${v < 0 ? '−' : ''}${Math.abs(v * 100).toFixed(digits)}%`;
const num = (v: number, digits = 2) => `${v < 0 ? '−' : ''}${Math.abs(v).toFixed(digits)}`;

/**
 * Chapter 7: average excess return against CAPM beta for the 25 size–B/M portfolios,
 * with the CAPM line E[R^e_i] = β_i E[R^e_m], the fitted cross-sectional line and the alphas.
 * With `fitted` (Chapter 17): actual against fitted mean excess returns β̂_i'λ̂ from the
 * second-pass OLS regression without an intercept, for the CAPM or FF3.
 * With `capitalBeta` (Chapter 58): average excess return against the beta on a published intermediary factor,
 * quarterly 1970Q1–2012Q4, with the fitted line of intermediaryFactors.ts.
 * With `zeroBeta` (Chapter 66): average raw return against CAPM beta for a chosen set of test assets, with the fitted
 * line and its free intercept, the zero-beta rate, against the CAPM line through the average bill rate (zeroBeta.ts).
 */
export default function SMLPlot({ initialPeriod = 'post1963', fitted = false, capitalBeta = false, zeroBeta = false, initialAssets = 'size-beta' }: {
  initialPeriod?: Period; fitted?: boolean; capitalBeta?: boolean; zeroBeta?: boolean; initialAssets?: AssetChoice;
}) {
  if (zeroBeta) return <ZeroBetaPlot initialAssets={initialAssets} />;
  if (capitalBeta) return <CapitalBetaPlot />;
  return fitted ? <FittedPlot initialPeriod={initialPeriod} /> : <BetaPlot initialPeriod={initialPeriod} />;
}

function BetaPlot({ initialPeriod }: { initialPeriod: Period }) {
  const [period, setPeriod] = useState<Period>(initialPeriod);
  const [pick, setPick] = useState<Portfolio>('ME1-BM1');
  const { data, failed } = useCapmData();

  const view = useMemo(() => {
    if (!data) return null;
    const s = capmSample(data.ff3, data.ff25, PERIODS[period].start);
    return { ...smlView(s), names: s.names, first: s.dates[0].slice(0, 7), last: s.dates.at(-1)!.slice(0, 7), months: s.dates.length };
  }, [data, period]);

  const [bLo, bHi] = view ? extent(view.beta) : [0.8, 1.6];
  const [mLo, mHi] = view ? extent([...view.meanExcess, ...view.beta.map((b) => b * view.premium), 0]) : [0, 0.16];
  const x0 = Math.floor(bLo * 10) / 10 - 0.05;
  const x1 = Math.ceil(bHi * 10) / 10 + 0.05;
  const bottom = useTweened(mLo - 0.01);
  // Headroom keeps the axis title clear of the highest dot.
  const top = useTweened(mHi + 0.03);
  const j = view ? view.names.indexOf(pick) : -1;
  const capm = (b: number) => (view ? b * view.premium : 0);
  const fitted = (b: number) => (view ? view.fit.intercept + view.fit.slope * b : 0);
  const sg = view ? view.names.indexOf('ME1-BM1') : -1;
  const sv = view ? view.names.indexOf('ME1-BM5') : -1;

  const plot = view ? (
    <PlotFrame
      x={[x0, x1]}
      y={[bottom, top]}
      height={HEIGHT}
      xTicks={niceTicks(x0, x1, 5)}
      yTicks={niceTicks(bottom, top, 6)}
      formatX={(v) => num(v, 1)}
      formatY={(v) => pct(v, 0)}
      xLabel="CAPM beta β"
      yLabel={<tspan style={{ fill: 'var(--c-data)' }}>average excess return, % a year</tspan>}
      baseline={bottom < 0 && top > 0 ? 0 : undefined}
      marginLeft={44}
    >
      {view.beta.map((b, i) => (
        <Line.Segment key={`a${i}`} point1={[b, view.meanExcess[i]]} point2={[b, capm(b)]} color="var(--c-error)" weight={1.5} opacity={0.6} />
      ))}
      <Line.Segment point1={[x0, capm(x0)]} point2={[x1, capm(x1)]} color="var(--c-model)" weight={2.5} />
      <Line.Segment point1={[x0, fitted(x0)]} point2={[x1, fitted(x1)]} color="var(--c-model)" weight={2} style="dashed" opacity={0.8} />
      {view.beta.map((b, i) => (
        <Point key={`p${i}`} x={b} y={view.meanExcess[i]} color="var(--c-data)" opacity={0.9} svgCircleProps={{ r: 4 }} />
      ))}
      <Point x={view.beta[j]} y={view.meanExcess[j]} color="var(--c-data)" svgCircleProps={{ r: 9, style: { fill: 'none', stroke: 'var(--c-data)', strokeWidth: 2 } }} />
      <Label x={view.beta[sg]} y={view.meanExcess[sg]} attach="w" attachDistance={10} size={12} color="var(--text-muted)">small growth</Label>
      <Label x={view.beta[sv]} y={view.meanExcess[sv]} attach="n" attachDistance={10} size={12} color="var(--text-muted)">small value</Label>
    </PlotFrame>
  ) : (
    <p style={{ padding: '1rem', margin: 0, color: 'var(--text-muted)' }}>{failed ? 'The data did not load.' : 'Loading the data…'}</p>
  );

  return (
    <WidgetFrame
      title="Does beta line up with average returns?"
      ariaLabel={
        view
          ? `Scatter of the 25 size and book-to-market portfolios, ${view.first} to ${view.last}: CAPM beta from ${num(Math.min(...view.beta))} to ${num(Math.max(...view.beta))} across, average excess return from ${pct(Math.min(...view.meanExcess))} to ${pct(Math.max(...view.meanExcess))} a year up. The solid CAPM line has slope ${pct(view.premium)} per unit of beta and passes through zero. The dashed fitted line has slope ${pct(view.fit.slope)} and intercept ${pct(view.fit.intercept)}. Vertical lines from each dot to the CAPM line are the alphas, from ${pct(Math.min(...view.alpha))} to ${pct(Math.max(...view.alpha))} a year.`
          : 'Scatter of average excess return against beta for 25 portfolios. The data is loading.'
      }
      plotHeight={HEIGHT}
      plot={plot}
      controls={
        <>
          <Segmented label="Sample" value={period} onChange={setPeriod} options={[
            { value: 'post1963', label: PERIODS.post1963.label },
            { value: 'full', label: PERIODS.full.label },
          ]} />
          <Select label="Ringed portfolio" value={pick} onChange={setPick} options={(view?.names ?? ['ME1-BM1' as Portfolio]).map((name) => ({ value: name, label: `${name}: ${describe(name)}` }))} />
        </>
      }
      readout={
        view ? (
          <>
          <p style={{ margin: '0 0 0.5rem' }}>
            <span style={{ color: 'var(--c-data)' }}>● dots: data</span> ·{' '}
            <span style={{ color: 'var(--c-model)' }}>solid line: CAPM · – – dashed: fitted line</span> ·{' '}
            <span style={{ color: 'var(--c-error)' }}>thin lines: alphas</span>
          </p>
          <dl className="readout-grid">
            <dt><RichText>{'CAPM slope $\\mathbb{E}[R^e_m]$'}</RichText></dt>
            <dd style={{ color: 'var(--c-model)' }}>{pct(view.premium)} a year</dd>
            <dt>Fitted line</dt>
            <dd style={{ color: 'var(--c-model)' }}>{pct(view.fit.intercept)} {view.fit.slope < 0 ? '−' : '+'} {pct(Math.abs(view.fit.slope))} × β</dd>
            <dt>Ringed: {pick}</dt>
            <dd>{describe(pick)}</dd>
            <dt><RichText>{'Its beta $\\hat\\beta_i$'}</RichText></dt>
            <dd>{num(view.beta[j])}</dd>
            <dt><RichText>{'Its average $\\Data{\\bar R^e_i}$ (± 1 s.e.)'}</RichText></dt>
            <dd style={{ color: 'var(--c-data)' }}>{pct(view.meanExcess[j])} ± {pct(view.meanSE[j])}</dd>
            <dt>CAPM prediction</dt>
            <dd style={{ color: 'var(--c-model)' }}>{pct(capm(view.beta[j]))}</dd>
            <dt><RichText>{'Alpha $\\Err{\\hat\\alpha_i}$ ($t$-stat)'}</RichText></dt>
            <dd style={{ color: 'var(--c-error)' }}>{pct(view.alpha[j])} (t = {num(view.alphaT[j])})</dd>
            <dt>Months</dt>
            <dd>{view.months}</dd>
          </dl>
          </>
        ) : (
          <p>{failed ? 'The data did not load.' : 'Loading the data…'}</p>
        )
      }
      caption={`Data: ff25-size-bm-monthly and ff3-monthly (Kenneth French Data Library), ${view ? `${view.first} to ${view.last}` : PERIODS[period].label}. Excess return = portfolio return − RF. Beta and alpha: OLS of each portfolio's monthly excess return on Mkt-RF. Means and alphas ×12 to annualise; classical standard errors. This picture is not a formal test: Chapters 16 and 17 test the CAPM properly.`}
    />
  );
}

function FittedPlot({ initialPeriod }: { initialPeriod: Period }) {
  const [period, setPeriod] = useState<Period>(initialPeriod);
  const [model, setModel] = useState<FactorModel>('capm');
  const [pick, setPick] = useState<Portfolio>('ME1-BM1');
  const { data, failed } = useCapmData();

  const view = useMemo(() => {
    if (!data) return null;
    const panel = factorPanel(data.ff3, data.ff25, { start: PERIODS[period].start, model });
    const fit = twoPass(panel, { intercept: false, weighting: 'ols' });
    return {
      names: panel.names,
      factorNames: panel.factorNames,
      fitted: fit.fitted.map((v) => annualiseMean(v)),
      actual: fit.meanExcess.map((v) => annualiseMean(v)),
      alpha: fit.alpha.map((v) => annualiseMean(v)),
      lambda: fit.lambda.map((v) => annualiseMean(v)),
      r2: fit.r2,
      first: panel.dates[0].slice(0, 7),
      last: panel.dates.at(-1)!.slice(0, 7),
      months: panel.dates.length,
    };
  }, [data, period, model]);

  const [lo, hi] = view ? extent([...view.fitted, ...view.actual, 0]) : [0, 0.16];
  const low = useTweened(lo - 0.01);
  // Headroom keeps the axis title clear of the highest dot.
  const high = useTweened(hi + 0.03);
  const j = view ? view.names.indexOf(pick) : -1;
  const sg = view ? view.names.indexOf('ME1-BM1') : -1;
  const sv = view ? view.names.indexOf('ME1-BM5') : -1;
  const label = model === 'ff3' ? 'FF3' : 'CAPM';

  const plot = view ? (
    <PlotFrame
      x={[low, high]}
      y={[low, high]}
      height={HEIGHT}
      xTicks={niceTicks(low, high, 5)}
      yTicks={niceTicks(low, high, 6)}
      formatX={(v) => pct(v, 0)}
      formatY={(v) => pct(v, 0)}
      xLabel={<tspan style={{ fill: 'var(--c-model)' }}>{`fitted β̂ᵢ′λ̂, ${label}, % a year`}</tspan>}
      yLabel={<tspan style={{ fill: 'var(--c-data)' }}>average excess return, % a year</tspan>}
      baseline={low < 0 && high > 0 ? 0 : undefined}
      marginLeft={44}
    >
      {view.fitted.map((f, i) => (
        <Line.Segment key={`a${i}`} point1={[f, view.actual[i]]} point2={[f, f]} color="var(--c-error)" weight={1.5} opacity={0.6} />
      ))}
      <Line.Segment point1={[low, low]} point2={[high, high]} color="var(--c-model)" weight={2.5} />
      {view.fitted.map((f, i) => (
        <Point key={`p${i}`} x={f} y={view.actual[i]} color="var(--c-data)" opacity={0.9} svgCircleProps={{ r: 4 }} />
      ))}
      <Point x={view.fitted[j]} y={view.actual[j]} color="var(--c-data)" svgCircleProps={{ r: 9, style: { fill: 'none', stroke: 'var(--c-data)', strokeWidth: 2 } }} />
      <Label x={view.fitted[sg]} y={view.actual[sg]} attach="e" attachDistance={10} size={12} color="var(--text-muted)">small growth</Label>
      <Label x={view.fitted[sv]} y={view.actual[sv]} attach="n" attachDistance={10} size={12} color="var(--text-muted)">small value</Label>
    </PlotFrame>
  ) : (
    <p style={{ padding: '1rem', margin: 0, color: 'var(--text-muted)' }}>{failed ? 'The data did not load.' : 'Loading the data…'}</p>
  );

  return (
    <WidgetFrame
      title="Does the model fit average returns?"
      ariaLabel={
        view
          ? `Scatter of the 25 size and book-to-market portfolios, ${view.first} to ${view.last}: ${label} fitted mean excess return from ${pct(Math.min(...view.fitted))} to ${pct(Math.max(...view.fitted))} a year across, actual average excess return from ${pct(Math.min(...view.actual))} to ${pct(Math.max(...view.actual))} up. The solid 45-degree line is a perfect fit. Vertical lines from each dot to it are the pricing errors, from ${pct(Math.min(...view.alpha))} to ${pct(Math.max(...view.alpha))} a year. The cross-sectional R squared is ${num(view.r2)}.`
          : 'Scatter of actual against fitted average excess returns for 25 portfolios. The data is loading.'
      }
      plotHeight={HEIGHT}
      plot={plot}
      controls={
        <>
          <Segmented label="Model" value={model} onChange={setModel} options={[
            { value: 'capm', label: 'CAPM' },
            { value: 'ff3', label: 'Fama–French 3' },
          ]} />
          <Segmented label="Sample" value={period} onChange={setPeriod} options={[
            { value: 'post1963', label: PERIODS.post1963.label },
            { value: 'full', label: PERIODS.full.label },
          ]} />
          <Select label="Ringed portfolio" value={pick} onChange={setPick} options={(view?.names ?? ['ME1-BM1' as Portfolio]).map((name) => ({ value: name, label: `${name}: ${describe(name)}` }))} />
        </>
      }
      readout={
        view ? (
          <>
          <p style={{ margin: '0 0 0.5rem' }}>
            <span style={{ color: 'var(--c-data)' }}>● dots: data</span> ·{' '}
            <span style={{ color: 'var(--c-model)' }}>solid line: fitted = actual</span> ·{' '}
            <span style={{ color: 'var(--c-error)' }}>thin lines: pricing errors</span>
          </p>
          <dl className="readout-grid">
            <dt><RichText>{'Premia $\\hat\\lambda$'}</RichText></dt>
            <dd style={{ color: 'var(--c-model)' }}>{view.factorNames.map((f, k) => `${f} ${pct(view.lambda[k])}`).join(', ')} a year</dd>
            <dt>Cross-sectional R²</dt>
            <dd>{num(view.r2)}</dd>
            <dt>Ringed: {pick}</dt>
            <dd>{describe(pick)}</dd>
            <dt><RichText>{'Fitted $\\Model{\\hat\\beta_i\'\\hat\\lambda}$'}</RichText></dt>
            <dd style={{ color: 'var(--c-model)' }}>{pct(view.fitted[j])}</dd>
            <dt><RichText>{'Actual $\\Data{\\bar R^e_i}$'}</RichText></dt>
            <dd style={{ color: 'var(--c-data)' }}>{pct(view.actual[j])}</dd>
            <dt><RichText>{'Pricing error $\\Err{\\hat\\alpha_i}$'}</RichText></dt>
            <dd style={{ color: 'var(--c-error)' }}>{pct(view.alpha[j])}</dd>
            <dt>Months</dt>
            <dd>{view.months}</dd>
          </dl>
          </>
        ) : (
          <p>{failed ? 'The data did not load.' : 'Loading the data…'}</p>
        )
      }
      caption={`Data: ff25-size-bm-monthly and ff3-monthly (Kenneth French Data Library), ${view ? `${view.first} to ${view.last}` : PERIODS[period].label}. First pass: OLS of each portfolio's monthly excess return on ${model === 'ff3' ? 'Mkt-RF, SMB and HML' : 'Mkt-RF'}. Second pass: OLS of the 25 mean excess returns on the betas, with no intercept. Means ×12 to annualise. R² = 1 − Σα̂² / Σ(R̄ − mean R̄)², so it can be negative. It has no standard error here and is not a test.`}
    />
  );
}

const quarter = (date: string) => `${date.slice(0, 4)}Q${Math.floor((Number(date.slice(5, 7)) - 1) / 3) + 1}`;
const FACTOR_LABEL: Record<IntermediaryFactor, string> = { capital: 'capital ratio factor', aem: 'leverage factor' };

function CapitalBetaPlot() {
  const [factor, setFactor] = useState<IntermediaryFactor>('capital');
  const [withMarket, setWithMarket] = useState<'market' | 'alone'>('market');
  const [pick, setPick] = useState<Portfolio>('ME1-BM1');
  const { data, failed } = useSeriesData(INTERMEDIARY_SERIES);

  const view = useMemo(() => (data ? capitalBetaView(data, factor, withMarket === 'market') : null), [data, factor, withMarket]);

  const [bLo, bHi] = view ? extent(view.beta) : [-0.2, 0.3];
  const pad = 0.08 * (bHi - bLo);
  const x0 = bLo - pad;
  const x1 = bHi + pad;
  const line = (b: number) => (view ? view.intercept + view.slope * b : 0);
  const [mLo, mHi] = view ? extent([...view.y, line(x0), line(x1), 0]) : [0, 0.16];
  // useTweened can dip just below its start value on its first frame (GitHub issue 120); the axis is padded anyway.
  const bottom = useTweened(mLo - 0.01);
  // Headroom keeps the axis title clear of the highest dot.
  const top = useTweened(mHi + 0.03);
  const j = view ? view.names.indexOf(pick) : -1;
  const sg = view ? view.names.indexOf('ME1-BM1') : -1;
  const sv = view ? view.names.indexOf('ME1-BM5') : -1;
  const yName = withMarket === 'market' ? 'average excess return less market part' : 'average excess return';
  const { test } = view ?? {};

  const plot = view ? (
    <PlotFrame
      x={[x0, x1]}
      y={[bottom, top]}
      height={HEIGHT}
      xTicks={niceTicks(x0, x1, 5)}
      yTicks={niceTicks(bottom, top, 6)}
      formatX={(v) => num(v, 2)}
      formatY={(v) => pct(v, 0)}
      xLabel={<tspan style={{ fill: 'var(--c-factor)' }}>{`beta on the ${FACTOR_LABEL[factor]}`}</tspan>}
      yLabel={<tspan style={{ fill: 'var(--c-data)' }}>{`${yName}, % a year`}</tspan>}
      baseline={bottom < 0 && top > 0 ? 0 : undefined}
      marginLeft={44}
    >
      {view.beta.map((b, i) => (
        <Line.Segment key={`a${i}`} point1={[b, view.y[i]]} point2={[b, line(b)]} color="var(--c-error)" weight={1.5} opacity={0.6} />
      ))}
      <Line.Segment point1={[x0, line(x0)]} point2={[x1, line(x1)]} color="var(--c-model)" weight={2.5} />
      {view.beta.map((b, i) => (
        <Point key={`p${i}`} x={b} y={view.y[i]} color="var(--c-data)" opacity={0.9} svgCircleProps={{ r: 4 }} />
      ))}
      <Point x={view.beta[j]} y={view.y[j]} color="var(--c-data)" svgCircleProps={{ r: 9, style: { fill: 'none', stroke: 'var(--c-data)', strokeWidth: 2 } }} />
      <Label x={view.beta[sg]} y={view.y[sg]} attach={view.beta[sg] > (x0 + x1) / 2 ? 'w' : 'e'} attachDistance={12} size={12} color="var(--text-muted)">small growth</Label>
      <Label x={view.beta[sv]} y={view.y[sv]} attach="n" attachDistance={10} size={12} color="var(--text-muted)">small value</Label>
    </PlotFrame>
  ) : (
    <p style={{ padding: '1rem', margin: 0, color: 'var(--text-muted)' }}>{failed ? 'The data did not load.' : 'Loading the data…'}</p>
  );

  return (
    <WidgetFrame
      title="Does the intermediary beta line up with average returns?"
      ariaLabel={
        view && test
          ? `Scatter of the 25 size and book-to-market portfolios, ${quarter(view.first)} to ${quarter(view.last)}, quarterly: beta on the ${FACTOR_LABEL[factor]} from ${num(Math.min(...view.beta))} to ${num(Math.max(...view.beta))} across, ${yName} from ${pct(Math.min(...view.y))} to ${pct(Math.max(...view.y))} a year up. The fitted line has intercept ${pct(view.intercept)} and slope ${pct(view.slope)} a year per unit of beta${withMarket === 'market' ? ', with the market in both passes' : ''}. Vertical lines from each dot to it are the pricing errors. The cross-sectional R squared is ${num(test.r2)}.`
          : 'Scatter of average excess return against the beta on an intermediary factor for 25 portfolios. The data is loading.'
      }
      plotHeight={HEIGHT}
      plot={plot}
      controls={
        <>
          <Segmented label="Factor" value={factor} onChange={setFactor} options={[
            { value: 'capital', label: 'Capital ratio (HKM)' },
            { value: 'aem', label: 'Leverage (AEM)' },
          ]} />
          <Segmented label="Second factor" value={withMarket} onChange={setWithMarket} options={[
            { value: 'market', label: 'With the market' },
            { value: 'alone', label: 'Factor alone' },
          ]} />
          <Select label="Ringed portfolio" value={pick} onChange={setPick} options={(view?.names ?? ['ME1-BM1']).map((name) => ({ value: name as Portfolio, label: `${name}: ${describe(name as Portfolio)}` }))} />
        </>
      }
      readout={
        view && test ? (
          <>
          <p style={{ margin: '0 0 0.5rem' }}>
            <span style={{ color: 'var(--c-data)' }}>● dots: data</span> ·{' '}
            <span style={{ color: 'var(--c-model)' }}>line: fitted</span> ·{' '}
            <span style={{ color: 'var(--c-error)' }}>thin lines: pricing errors</span>
          </p>
          <dl className="readout-grid">
            <dt><RichText>{factor === 'capital' ? 'Price of risk $\\hat\\lambda_\\eta$' : 'Price of risk $\\hat\\lambda_{\\mathit{Lev}}$'}</RichText></dt>
            <dd style={{ color: 'var(--c-model)' }}>{pct(view.slope)} a year</dd>
            <dt>Its t (FM)</dt>
            <dd>{num(test.factor.tFM)}</dd>
            <dt>Its t (Shanken)</dt>
            <dd>{num(test.factor.tShanken)}</dd>
            <dt><RichText>{'Intercept $\\hat\\lambda_0$'}</RichText></dt>
            <dd style={{ color: 'var(--c-model)' }}>{pct(view.intercept)} a year</dd>
            <dt>Cross-sectional R²</dt>
            <dd>{num(test.r2)}</dd>
            <dt>R², 95% interval</dt>
            <dd>{num(test.r2Interval!.lower)} to {num(test.r2Interval!.upper)}</dd>
            <dt>Ringed: {pick}</dt>
            <dd>{describe(pick)}</dd>
            <dt><RichText>{'Its beta $\\hat\\beta_i$'}</RichText></dt>
            <dd>{num(view.beta[j])}</dd>
            <dt><RichText>{'Its average $\\Data{\\bar R^e_i}$'}</RichText></dt>
            <dd style={{ color: 'var(--c-data)' }}>{pct(view.meanExcess[j])} a year</dd>
            {withMarket === 'market' && (
              <>
                <dt>Its dot, average less market part</dt>
                <dd style={{ color: 'var(--c-data)' }}>{pct(view.y[j])} a year</dd>
              </>
            )}
            <dt><RichText>{'Pricing error $\\Err{\\hat\\alpha_i}$'}</RichText></dt>
            <dd style={{ color: 'var(--c-error)' }}>{pct(view.alpha[j])} a year</dd>
            <dt>Quarters</dt>
            <dd>{test.T}</dd>
          </dl>
          </>
        ) : (
          <p>{failed ? 'The data did not load.' : 'Loading the data…'}</p>
        )
      }
      caption={`Data: ff25-size-bm-monthly and ff3-monthly (Kenneth French Data Library), compounded to quarters, and the published factors in hkm-capital-quarterly (He, Kelly & Manela's posted series; the leverage factor is Adrian, Etula & Muir's), 1970Q1–2012Q4. First pass: OLS of each portfolio's quarterly excess return on the factor${withMarket === 'market' ? ' and the market' : ''}. Second pass: Fama–MacBeth with an intercept.${withMarket === 'market' ? " The market part of each average, its market beta times the market's price of risk, is taken off so that the line is the fit." : ''} Means and prices ×4 to annualise. The R² interval resamples quarters 100 times (seed 1), as in Chapter 28.`}
    />
  );
}

function ZeroBetaPlot({ initialAssets }: { initialAssets: AssetChoice }) {
  const [assets, setAssets] = useState<AssetChoice>(initialAssets);
  const [period, setPeriod] = useState<ZeroBetaPeriod>('paper');
  const { data, failed } = useSeriesData(ZERO_BETA_SERIES);

  const view = useMemo(() => (data ? zeroBetaView(data, assets, period) : null), [data, assets, period]);

  // The axis starts left of β = 0, where the two lines meet the vertical axis of the CAPM.
  const x0 = -0.1;
  const x1 = view ? Math.ceil(Math.max(...view.beta) * 10) / 10 + 0.05 : 1.6;
  const fitted = (b: number) => (view ? view.zeroBeta + view.slope * b : 0);
  const capm = (b: number) => (view ? view.riskFree + (view.market - view.riskFree) * b : 0);
  const [mLo, mHi] = view ? extent([...view.meanReturn, fitted(x0), fitted(x1), capm(x0), capm(x1)]) : [0, 0.2];
  // useTweened can dip just below its start value on its first frame (GitHub issue 120); the axis is padded anyway.
  const bottom = useTweened(Math.min(0, mLo - 0.01));
  // Headroom keeps the axis title clear of the highest dot.
  const top = useTweened(mHi + 0.03);
  const choice = ASSET_CHOICES[assets].label.toLowerCase();

  const plot = view ? (
    <PlotFrame
      x={[x0, x1]}
      y={[bottom, top]}
      height={HEIGHT}
      xTicks={niceTicks(0, x1, 5)}
      yTicks={niceTicks(bottom, top, 6)}
      formatX={(v) => num(v, 1)}
      formatY={(v) => pct(v, 0)}
      xLabel="CAPM beta β"
      yLabel={<tspan style={{ fill: 'var(--c-data)' }}>average return, % a year</tspan>}
      marginLeft={44}
    >
      <Line.Segment point1={[x0, capm(x0)]} point2={[x1, capm(x1)]} color="var(--c-rf)" weight={2} style="dashed" />
      <Line.Segment point1={[x0, fitted(x0)]} point2={[x1, fitted(x1)]} color="var(--c-model)" weight={2.5} />
      {view.beta.map((b, i) => (
        <Point key={`p${i}`} x={b} y={view.meanReturn[i]} color="var(--c-data)" opacity={0.9} svgCircleProps={{ r: 4 }} />
      ))}
      <Line.Segment point1={[0, view.riskFree]} point2={[0, view.zeroBeta]} color="var(--c-error)" weight={4} />
      <Point x={0} y={view.zeroBeta} color="var(--c-model)" svgCircleProps={{ r: 6 }} />
      <Point x={0} y={view.riskFree} color="var(--c-rf)" svgCircleProps={{ r: 6, style: { fill: 'var(--bg-inset)', stroke: 'var(--c-rf)', strokeWidth: 2.5 } }} />
      <Label x={0} y={view.zeroBeta} attach="ne" attachDistance={12} size={12} color="var(--c-model)">zero-beta rate</Label>
      <Label x={0} y={view.riskFree} attach="se" attachDistance={12} size={12} color="var(--c-rf)">bill rate</Label>
      <Label x={0} y={(view.zeroBeta + view.riskFree) / 2} attach="e" attachDistance={8} size={12} color="var(--c-error)">spread</Label>
    </PlotFrame>
  ) : (
    <p style={{ padding: '1rem', margin: 0, color: 'var(--text-muted)' }}>{failed ? 'The data did not load.' : 'Loading the data…'}</p>
  );

  return (
    <WidgetFrame
      title="Where does the line meet zero beta?"
      ariaLabel={
        view
          ? `Scatter of the ${view.names.length} ${choice} portfolios, ${view.first} to ${view.last}: CAPM beta from ${num(Math.min(...view.beta))} to ${num(Math.max(...view.beta))} across, average return from ${pct(Math.min(...view.meanReturn))} to ${pct(Math.max(...view.meanReturn))} a year up. The solid fitted line meets zero beta at the zero-beta rate, ${pct(view.zeroBeta)} a year, with a standard error of ${pct(view.shankenSE)}. The dashed CAPM line meets it at the average bill rate, ${pct(view.riskFree)}, and rises to the average market return, ${pct(view.market)}, at a beta of one. The bar between the two intercepts is the spread, ${pct(view.spread)} a year.`
          : 'Scatter of average return against CAPM beta for a set of test portfolios. The data is loading.'
      }
      plotHeight={HEIGHT}
      plot={plot}
      controls={
        <>
          <Segmented label="Test assets" value={assets} onChange={setAssets} options={
            (Object.keys(ASSET_CHOICES) as AssetChoice[]).map((value) => ({ value, label: ASSET_CHOICES[value].label }))
          } />
          <Segmented label="Sample" value={period} onChange={setPeriod} options={
            (Object.keys(ZERO_BETA_PERIODS) as ZeroBetaPeriod[]).map((value) => ({ value, label: ZERO_BETA_PERIODS[value].label }))
          } />
        </>
      }
      readout={
        view ? (
          <>
          <p style={{ margin: '0 0 0.5rem' }}>
            <span style={{ color: 'var(--c-data)' }}>● dots: portfolios</span> ·{' '}
            <span style={{ color: 'var(--c-model)' }}>solid line: fitted</span> ·{' '}
            <span style={{ color: 'var(--c-rf)' }}>– – dashed: CAPM</span> ·{' '}
            <span style={{ color: 'var(--c-error)' }}>bar: spread</span>
          </p>
          <dl className="readout-grid">
            <dt><RichText>{'Zero-beta rate $\\hat R^0$'}</RichText></dt>
            <dd style={{ color: 'var(--c-model)' }}>{pct(view.zeroBeta)} a year</dd>
            <dt>Its s.e. (Shanken)</dt>
            <dd>{pct(view.shankenSE)} a year</dd>
            <dt><RichText>{'Average bill rate $\\bar R^f$'}</RichText></dt>
            <dd style={{ color: 'var(--c-rf)' }}>{pct(view.riskFree)} a year</dd>
            <dt><RichText>{'Spread $\\hat R^0 - \\bar R^f$'}</RichText></dt>
            <dd style={{ color: 'var(--c-error)' }}>{pct(view.spread)} a year</dd>
            <dt>Spread over its s.e.</dt>
            <dd>t = {num(view.spread / view.shankenSE)}</dd>
            <dt><RichText>{'Slope $\\hat\\lambda_m$ per unit of beta'}</RichText></dt>
            <dd style={{ color: 'var(--c-model)' }}>{pct(view.slope)} a year</dd>
            <dt>Lowest beta</dt>
            <dd>{num(Math.min(...view.beta))}</dd>
            <dt>Highest beta</dt>
            <dd>{num(Math.max(...view.beta))}</dd>
            <dt>Portfolios</dt>
            <dd>{view.names.length}</dd>
            <dt>Months</dt>
            <dd>{view.months}</dd>
          </dl>
          </>
        ) : (
          <p>{failed ? 'The data did not load.' : 'Loading the data…'}</p>
        )
      }
      caption={`Data: ff25-size-beta-monthly, ff25-size-bm-monthly, ff30-industry-monthly and ff5-monthly (Kenneth French Data Library), ${view ? `${view.first} to ${view.last}` : ZERO_BETA_PERIODS[period].label}; the panel also checks goyal-welch-monthly, fed-ebp-monthly and fred-unrate-monthly for the instruments of the conditional estimate. Beta: OLS of each portfolio's monthly excess return on Mkt-RF. Fitted line: OLS of the average raw returns on the betas, with a free intercept. CAPM line: through the average bill rate RF at beta zero and the average market return at beta one. Shanken standard error, as in Chapter 18. Means ×12 to annualise.`}
    />
  );
}
