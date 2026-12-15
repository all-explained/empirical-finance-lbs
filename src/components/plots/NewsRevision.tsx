import { Line, Point, Polygon, Polyline } from 'mafs';
import { useMemo, useState } from 'react';
import { Segmented, Slider } from '../ui/controls';
import { RichText } from '../ui/Tex';
import { WidgetFrame } from '../ui/WidgetFrame';
import { useTweened } from './animation';
import { extent, niceTicks } from './format';
import { Label, PlotFrame } from './PlotFrame';
import { usePresentValueData } from './presentValueSample';
import {
  NEWS_YEAR, PERIOD_OPTIONS, REVISION_HORIZON, presentValueSample, sampleNews, sampleRevisions, type Period,
} from './newsSample';

type View = 'forecasts' | 'sum';
const HEIGHT = 320;
const H = REVISION_HORIZON;
const pct = (v: number, digits = 1) => `${v < 0 ? '−' : ''}${Math.abs(v * 100).toFixed(digits)}%`;
const num = (v: number, digits = 3) => `${v < 0 ? '−' : v > 0 ? '+' : ''}${Math.abs(v).toFixed(digits)}`;

/**
 * Chapter 11: what one year of news does to the VAR's return forecasts. "forecasts" draws E_t[r_{t+1+j}] and
 * E_{t+1}[r_{t+1+j}] for the years after the news, with the gap e_1'A^j ε between them (11.4). "sum" weights each gap by
 * ρ^j and adds them up: the running total reaches the discount-rate news N_DR of (11.5).
 */
export default function NewsRevision({ view: initialView = 'forecasts' }: { view?: View }) {
  const [view, setView] = useState<View>(initialView);
  const [period, setPeriod] = useState<Period>('1926');
  const [year, setYear] = useState(NEWS_YEAR);
  const { data, failed } = usePresentValueData();
  const sample = useMemo(() => data && presentValueSample(data, period), [data, period]);
  const news = useMemo(() => sample && sampleNews(sample), [sample]);
  const first = news?.years[0] ?? 1927;
  const last = news?.years.at(-1) ?? 2025;
  const y = Math.min(Math.max(year, first), last);
  const rev = useMemo(() => sample && sampleRevisions(sample, y), [sample, y]);
  const nDR = news ? news.discountRate[news.years.indexOf(y)] : 0;

  const js = Array.from({ length: H }, (_, k) => k + 1);
  const [lo, hi] = rev
    ? view === 'forecasts'
      ? extent([...js.flatMap((j) => [rev.before[j], rev.after[j]]), rev.fit.mean[0]])
      : extent([0, nDR, ...js.flatMap((j) => [rev.weighted[j], rev.cumulative[j]])])
    : [-0.1, 0.1];
  const pad = (hi - lo) * 0.08 || 0.01;
  const bottom = useTweened(lo - pad);
  const top = useTweened(hi + 2 * pad);

  const title = 'How a year of news moves the return forecasts';
  const plot = rev && news ? (
    <PlotFrame
      x={[0, H + 1]}
      y={[bottom, top]}
      height={HEIGHT}
      xTicks={niceTicks(0, H, 8)}
      yTicks={niceTicks(bottom, top, 6)}
      formatY={(v) => (view === 'forecasts' ? pct(v, Math.abs(top - bottom) < 0.08 ? 1 : 0) : num(v, 2))}
      xLabel={<>years after the news, j</>}
      yLabel={view === 'forecasts' ? 'expected log return' : 'ρʲ × revision'}
      marginLeft={48}
      baseline={view === 'sum' ? 0 : undefined}
    >
      {view === 'forecasts' ? (
        <>
          <Line.Segment point1={[0, rev.fit.mean[0]]} point2={[H + 1, rev.fit.mean[0]]} color="var(--text-muted)" weight={1} style="dashed" />
          <Label x={H + 1} y={rev.fit.mean[0]} attach="nw" attachDistance={5} size={12} color="var(--text-muted)">long-run mean</Label>
          {js.map((j) => (
            <Line.Segment key={j} point1={[j, rev.before[j]]} point2={[j, rev.after[j]]} color="var(--c-return)" weight={3} opacity={0.45} />
          ))}
          <Polyline points={js.map((j) => [j, rev.before[j]] as [number, number])} color="var(--text)" weight={1.5} strokeStyle="dashed" fillOpacity={0} />
          <Polyline points={js.map((j) => [j, rev.after[j]] as [number, number])} color="var(--c-return)" weight={2.5} fillOpacity={0} />
          {js.map((j) => <Point key={`b${j}`} x={j} y={rev.before[j]} color="var(--text)" svgCircleProps={{ r: 2 }} />)}
          {js.map((j) => <Point key={`a${j}`} x={j} y={rev.after[j]} color="var(--c-return)" svgCircleProps={{ r: 2.5 }} />)}
        </>
      ) : (
        <>
          {js.map((j) => (
            <Polygon key={j} points={[[j - 0.38, 0], [j + 0.38, 0], [j + 0.38, rev.weighted[j]], [j - 0.38, rev.weighted[j]]]} color="var(--c-return)" fillOpacity={0.6} weight={0} />
          ))}
          <Polyline points={js.map((j) => [j, rev.cumulative[j]] as [number, number])} color="var(--text)" weight={2} fillOpacity={0} />
          <Line.Segment point1={[0, nDR]} point2={[H + 1, nDR]} color="var(--c-return)" weight={1.5} style="dashed" />
          <Label x={H + 1} y={nDR} attach={nDR >= 0 ? 'nw' : 'sw'} attachDistance={5} size={12} color="var(--c-return)">N<tspan fontSize="0.75em" dy="0.3em">DR</tspan><tspan dy="-0.3em"> from (11.5)</tspan></Label>
          <Label x={H * 0.45} y={rev.cumulative[Math.round(H * 0.45)]} attach={nDR >= 0 ? 'se' : 'ne'} attachDistance={6} size={12} color="var(--text)">running total</Label>
        </>
      )}
    </PlotFrame>
  ) : (
    <p style={{ padding: '1rem', margin: 0, color: 'var(--text-muted)' }}>{failed ? 'The data did not load.' : 'Loading the data…'}</p>
  );

  const range = `${first}–${last}`;
  return (
    <WidgetFrame
      title={title}
      ariaLabel={
        rev && news
          ? view === 'forecasts'
            ? `Two paths of expected log returns for the ${H} years after ${y}, from a VAR(1) on returns ${range}: the forecast made a year before the news (dashed) and the one made after it (solid). The gap one year ahead is ${pct(rev.revision[1])} and ten years ahead ${pct(rev.revision[10])}; both paths return to the long-run mean of ${pct(rev.fit.mean[0])}.`
            : `Bars of each year's revision of the expected return after ${y}, times rho to the power j, and their running total, which reaches ${num(rev.cumulative[H])} after ${H} years. The discount-rate news from the closed form is ${num(nDR)}.`
          : 'Expected returns before and after one year of news. The data is loading.'
      }
      plotHeight={HEIGHT}
      plot={plot}
      controls={
        <>
          <Segmented label="View" value={view} onChange={setView} options={[
            { value: 'forecasts', label: 'two forecasts' },
            { value: 'sum', label: 'weighted sum' },
          ]} />
          <Segmented label="Sample" value={period} onChange={setPeriod} options={PERIOD_OPTIONS} />
          <Slider label="Year of the news" value={y} min={first} max={last} onChange={setYear} />
        </>
      }
      readout={
        rev && news ? (
          <>
            <p style={{ margin: '0 0 0.5rem' }}>
              {view === 'forecasts' ? (
                <>
                  <span>– – dashed: forecast at the end of {y - 1}</span> ·{' '}
                  <span style={{ color: 'var(--c-return)' }}>— solid: forecast at the end of {y}</span> ·{' '}
                  <span style={{ color: 'var(--c-return)' }}>▮ gap: the revision</span>
                </>
              ) : (
                <>
                  <span style={{ color: 'var(--c-return)' }}>■ bars: ρʲ × revision</span> ·{' '}
                  <span>— running total</span> ·{' '}
                  <span style={{ color: 'var(--c-return)' }}>– – <RichText>{'$N_{DR}$'}</RichText></span>
                </>
              )}
            </p>
            <dl className="readout-grid">
              <dt>Surprise in {y}, j = 0</dt>
              <dd>{num(rev.revision[0])}</dd>
              <dt>Revision 1 year ahead, j = 1</dt>
              <dd style={{ color: 'var(--c-return)' }}>{num(rev.revision[1])}</dd>
              <dt>Revision 10 years ahead, j = 10</dt>
              <dd style={{ color: 'var(--c-return)' }}>{num(rev.revision[10])}</dd>
              <dt>Running total after {H} years</dt>
              <dd>{num(rev.cumulative[H])}</dd>
              <dt><RichText>{'$N_{DR}$ from (11.5)'}</RichText></dt>
              <dd style={{ color: 'var(--c-return)' }}>{num(nDR)}</dd>
            </dl>
          </>
        ) : (
          <p>{failed ? 'The data did not load.' : 'Loading the data…'}</p>
        )
      }
      caption={`Data: goyal-welch-annual, total log returns ${range}. A VAR(1) in $\\Ret{r}$ and $\\Signal{dp}$ forecasts the return $j$ years after the news, before ($\\mathbb{E}_t$) and after ($\\mathbb{E}_{t+1}$) it, with $\\rho$ at the sample's mean $pd$. The gaps are $\\vv{e}_1'\\mm{A}^j\\Err{\\vv\\varepsilon_{t+1}}$; weighted by $\\rho^j$ they add up to $N_{DR}$.`}
    />
  );
}
