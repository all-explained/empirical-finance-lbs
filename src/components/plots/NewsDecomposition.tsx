import { Line, Point, Polygon } from 'mafs';
import { useMemo, useState } from 'react';
import { Segmented, Slider } from '../ui/controls';
import { RichText } from '../ui/Tex';
import { WidgetFrame } from '../ui/WidgetFrame';
import { useTweened } from './animation';
import { extent, niceTicks } from './format';
import { Label, PlotFrame } from './PlotFrame';
import { usePresentValueData } from './presentValueSample';
import { NEWS_YEAR, PERIOD_OPTIONS, presentValueSample, sampleNews, type Period } from './newsSample';

type View = 'years' | 'variance';

const HEIGHT = 340;
const pct = (v: number, digits = 0) => `${v < 0 ? '−' : ''}${Math.abs(v * 100).toFixed(digits)}%`;
const num = (v: number, digits = 3) => `${v < 0 ? '−' : v > 0 ? '+' : ''}${Math.abs(v).toFixed(digits)}`;

/** Diverging stack: positive parts grow up from zero, negative parts down. */
function stack(parts: number[]): [number, number][] {
  let up = 0;
  let down = 0;
  return parts.map((v) => {
    if (v >= 0) { up += v; return [up - v, up]; }
    down += v;
    return [down - v, down];
  });
}

/**
 * Chapter 11: each year's unexpected log return from a VAR(1) in (r, dp) on
 * goyal-welch-annual, split into cash-flow news N_CF and minus discount-rate news −N_DR ("years", (11.1) and (11.6)).
 * The "variance" view splits the variance of the surprises into the three shares of (11.7), for both samples.
 */
export default function NewsDecomposition({ view: initialView = 'years' }: { view?: View }) {
  const [view, setView] = useState<View>(initialView);
  const [period, setPeriod] = useState<Period>('1926');
  const [year, setYear] = useState(NEWS_YEAR);
  const { data, failed } = usePresentValueData();
  const news = useMemo(() => data && sampleNews(presentValueSample(data, period)), [data, period]);
  const both = useMemo(() => data && PERIOD_OPTIONS.map((o) => ({ label: o.value === '1926' ? 'returns 1927–2025' : 'returns 1873–2025', shares: sampleNews(presentValueSample(data, o.value)).shares })), [data]);

  const bars = news ? news.years.map((y, t) => ({
    year: y, total: news.unexpected[t], cf: news.cashFlow[t], dr: -news.discountRate[t],
    stack: stack([news.cashFlow[t], -news.discountRate[t]]),
  })) : [];
  const [lo, hi] = news ? extent(bars.flatMap((b) => [b.stack[0][1], b.stack[1][1]])) : [-0.5, 0.5];
  const pad = (hi - lo) * 0.05;
  const bottom = useTweened(lo - pad);
  const top = useTweened(hi + 3 * pad);
  const first = news?.years[0] ?? 1927;
  const last = news?.years.at(-1) ?? 2025;
  const selected = bars.find((b) => b.year === year) ?? bars.at(-1);

  const variancePlot = both ? (
    <PlotFrame x={[-0.02, 1.02]} y={[0.3, 2.9]} height={HEIGHT} xTicks={[0, 0.2, 0.4, 0.6, 0.8, 1]} yTicks={[]} formatX={(v) => pct(v)}
      xLabel="share of the variance of the surprises">
      {both.map((b, i) => {
        const yc = 2.2 - 1.1 * i;
        const parts = [
          { v: b.shares.cashFlow, color: 'var(--c-factor)', opacity: 0.85, name: <>Var(N<tspan fontSize="0.75em" dy="0.3em">CF</tspan><tspan dy="-0.3em">)</tspan></> },
          { v: b.shares.discountRate, color: 'var(--c-return)', opacity: 0.4, name: <>Var(N<tspan fontSize="0.75em" dy="0.3em">DR</tspan><tspan dy="-0.3em">)</tspan></> },
          { v: b.shares.covariance, color: 'var(--text)', opacity: 0.2, name: <>−2 Cov</> },
        ];
        const spans = stack(parts.map((p) => p.v));
        return (
          <g key={b.label}>
            {parts.map((p, k) => (
              <g key={k}>
                <Polygon points={[[spans[k][0], yc - 0.3], [spans[k][1], yc - 0.3], [spans[k][1], yc + 0.3], [spans[k][0], yc + 0.3]]} color={p.color} fillOpacity={p.opacity} weight={1} />
                <Label x={(spans[k][0] + spans[k][1]) / 2} y={yc} size={12} color="var(--text)">{pct(p.v, 1)}</Label>
                {/* A narrow segment puts its name under the bar, so neighbouring names never touch on a phone. */}
                <Label x={(spans[k][0] + spans[k][1]) / 2} y={Math.abs(p.v) < 0.15 ? yc - 0.3 : yc + 0.3} attach={Math.abs(p.v) < 0.15 ? 's' : 'n'} attachDistance={4} size={11} color="var(--text-muted)">{p.name}</Label>
              </g>
            ))}
            <Label x={0} y={yc - 0.3} attach="se" attachDistance={4} size={12} color="var(--text-muted)">{b.label}</Label>
          </g>
        );
      })}
    </PlotFrame>
  ) : null;

  const plot = view === 'variance' && variancePlot ? variancePlot : news && selected ? (
    <PlotFrame
      x={[first - 1, last + 1]}
      y={[bottom, top]}
      height={HEIGHT}
      xTicks={niceTicks(first, last, 5)}
      yTicks={niceTicks(bottom, top, 8)}
      formatY={(v) => pct(v)}
      xLabel="year"
      yLabel="news (log points)"
      baseline={0}
    >
      <Line.Segment point1={[selected.year, bottom]} point2={[selected.year, top]} color="var(--text-muted)" weight={1.5} style="dashed" />
      {bars.map((b) => (
        <g key={b.year}>
          <Polygon points={[[b.year - 0.4, b.stack[0][0]], [b.year + 0.4, b.stack[0][0]], [b.year + 0.4, b.stack[0][1]], [b.year - 0.4, b.stack[0][1]]]} color="var(--c-factor)" fillOpacity={0.85} weight={0} />
          <Polygon points={[[b.year - 0.4, b.stack[1][0]], [b.year + 0.4, b.stack[1][0]], [b.year + 0.4, b.stack[1][1]], [b.year - 0.4, b.stack[1][1]]]} color="var(--c-return)" fillOpacity={0.4} weight={0} />
        </g>
      ))}
      {bars.map((b) => <Point key={`u${b.year}`} x={b.year} y={b.total} color="var(--text)" svgCircleProps={{ r: b.year === selected.year ? 3.5 : 1.8 }} />)}
    </PlotFrame>
  ) : (
    <p style={{ padding: '1rem', margin: 0, color: 'var(--text-muted)' }}>{failed ? 'The data did not load.' : 'Loading the data…'}</p>
  );

  const range = `${first}–${last}`;
  return (
    <WidgetFrame
      title="Why did the market move this year?"
      ariaLabel={
        view === 'variance' && both
          ? `Two stacked bars split the variance of the unexpected returns into Var(N_CF), Var(N_DR) and minus twice their covariance: ${both.map((b) => `for ${b.label}, ${pct(b.shares.cashFlow, 1)}, ${pct(b.shares.discountRate, 1)} and ${pct(b.shares.covariance, 1)}`).join('; ')}.`
          : news && selected
          ? `Bar chart of each year's unexpected log stock return from ${range}, split into cash-flow news and minus discount-rate news. Cash-flow news has ${pct(news.shares.cashFlow)} of the variance and discount-rate news ${pct(news.shares.discountRate)}. In ${selected.year} the unexpected return was ${pct(selected.total, 1)}: ${pct(selected.cf, 1)} cash-flow news and ${pct(selected.dr, 1)} minus discount-rate news.`
          : 'Bar chart of cash-flow and discount-rate news. The data is loading.'
      }
      plotHeight={HEIGHT}
      plot={plot}
      controls={
        <>
          <Segmented label="View" value={view} onChange={setView} options={[
            { value: 'years', label: 'year by year' },
            { value: 'variance', label: 'variance shares' },
          ]} />
          <Segmented label="Sample" value={period} onChange={setPeriod} options={PERIOD_OPTIONS} />
          <Slider label="Year" value={selected?.year ?? year} min={first} max={last} onChange={setYear} />
        </>
      }
      readout={
        news && selected ? (
          <>
            <p style={{ margin: '0 0 0.5rem' }}>
              {view === 'variance' ? (
                <>
                  <span style={{ color: 'var(--c-factor)' }}>■ <RichText>{'$\\operatorname{Var}(N_{CF})$'}</RichText></span> ·{' '}
                  <span style={{ color: 'var(--c-return)' }}>▒ <RichText>{'$\\operatorname{Var}(N_{DR})$'}</RichText></span> ·{' '}
                  <span>□ <RichText>{'$-2\\operatorname{Cov}(N_{CF}, N_{DR})$'}</RichText>, as shares of the variance of the surprises</span>
                </>
              ) : (
                <>
                  <span style={{ color: 'var(--c-factor)' }}>■ solid bars: cash-flow news</span> ·{' '}
                  <span style={{ color: 'var(--c-return)' }}>▒ light bars: minus discount-rate news</span> ·{' '}
                  <span>● dot: unexpected return (their sum)</span>
                </>
              )}
            </p>
            <dl className="readout-grid">
              <dt>Unexpected return in {selected.year}</dt>
              <dd>{num(selected.total)}</dd>
              <dt><RichText>{'Cash-flow news $N_{CF}$'}</RichText></dt>
              <dd style={{ color: 'var(--c-factor)' }}>{num(selected.cf)}</dd>
              <dt><RichText>{'Minus discount-rate news $-N_{DR}$'}</RichText></dt>
              <dd style={{ color: 'var(--c-return)' }}>{num(selected.dr)}</dd>
              <dt><RichText>{'Share of variance: $N_{CF}$'}</RichText></dt>
              <dd>{pct(news.shares.cashFlow, 1)}</dd>
              <dt><RichText>{'Share of variance: $N_{DR}$'}</RichText></dt>
              <dd>{pct(news.shares.discountRate, 1)}</dd>
              <dt>Share of variance: −2 × covariance</dt>
              <dd>{pct(news.shares.covariance, 1)}</dd>
            </dl>
          </>
        ) : (
          <p>{failed ? 'The data did not load.' : 'Loading the data…'}</p>
        )
      }
      caption={`Data: goyal-welch-annual (Welch and Goyal (2008), with Amit Goyal's update), S&P index and dividends, total log returns ${range}. A VAR(1) in $\\Ret{r}$ and $\\Signal{dp}$ gives each year's unexpected return $\\Ret{r_{t+1}} - \\mathbb{E}_t \\Ret{r_{t+1}} = N_{CF} - N_{DR}$, with $\\rho$ at the sample's mean $pd$. Shares of the variance sum to 100%.`}
    />
  );
}
