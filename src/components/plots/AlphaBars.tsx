import { Line, Point } from 'mafs';
import { useMemo, useState } from 'react';
import type { Model } from '../../lib/finance/factors';
import { Segmented, Select } from '../ui/controls';
import { RichText } from '../ui/Tex';
import { WidgetFrame } from '../ui/WidgetFrame';
import { useTweened } from './animation';
import { DEFAULT_START, factorTest, MODEL_FIRST_MONTH, MODEL_LABELS, STARTS, type Start } from './factorTestSample';
import { clamp, extent, niceTicks } from './format';
import { PlotFrame } from './PlotFrame';
import { useSeriesData } from './seriesSample';

const HEIGHT = 320;
const SIZE = ['small', 'ME2', 'ME3', 'ME4', 'big'];
// Portfolio j is ME(⌊j/5⌋+1)-BM(j mod 5 + 1): size groups of five, book-to-market rising inside each.
const xOf = (j: number) => Math.floor(j / 5) * 6 + (j % 5);
const X: [number, number] = [-1, 29];
const pct = (v: number, digits = 1) => `${v < 0 ? '−' : ''}${Math.abs(v * 100).toFixed(digits)}%`;
const pValue = (p: number) => (p < 0.001 ? `$p = ${p.toExponential(1).replace(/e([+-])(\d+)/, (_, s, d) => ` \\times 10^{${s === '-' ? '-' : ''}${d}}`)}$` : `$p = ${p.toFixed(3)}$`);

const DEFAULT_MODELS: readonly Model[] = ['capm', 'ff3'];
const BASE_SERIES = ['ff3-monthly', 'ff25-size-bm-monthly'] as const;
const ALL_SERIES = ['ff3-monthly', 'ff25-size-bm-monthly', 'ff5-monthly', 'mom-monthly'] as const;
const REGRESSORS: Record<Model, string> = {
  capm: 'on Mkt-RF (CAPM)',
  ff3: 'on Mkt-RF, SMB and HML (FF3)',
  carhart: 'on Mkt-RF, SMB, HML and Mom (Carhart)',
  ff5: 'on Mkt-RF, SMB, HML, RMW and CMA of ff5-monthly (FF5)',
};
const list = (items: string[]) => (items.length < 2 ? items.join('') : `${items.slice(0, -1).join(', ')} and ${items.at(-1)}`);
const datasets = (models: readonly Model[]) => list([
  'ff25-size-bm-monthly', 'ff3-monthly', ...(models.includes('ff5') ? ['ff5-monthly'] : []), ...(models.includes('carhart') ? ['mom-monthly'] : []),
]);

/**
 * The annualised alpha of each of the 25 size–B/M portfolios with its 95% confidence bar, for each model offered,
 * and the GRS test that all 25 alphas are zero. Chapter 16 offers the CAPM and FF3 (the default); Chapter 56 also
 * offers Carhart and FF5, from 1963-07. The four series load through useSeriesData; ff5-monthly and mom-monthly load
 * only when a model needs them.
 */
export default function AlphaBars({ initialModel = 'capm', initialStart = DEFAULT_START, models = DEFAULT_MODELS }: { initialModel?: Model; initialStart?: Start; models?: readonly Model[] }) {
  const [model, setModel] = useState<Model>(initialModel);
  const [start, setStart] = useState<Start>(initialStart);
  const extra = models.some((m) => m === 'carhart' || m === 'ff5');
  const { data, failed } = useSeriesData(extra ? ALL_SERIES : BASE_SERIES);
  const starts = STARTS.filter((s) => models.every((m) => s.value >= MODEL_FIRST_MONTH[m]));

  const tests = useMemo(() => {
    if (!data) return null;
    const series = {
      ff3: data['ff3-monthly'],
      ff25: data['ff25-size-bm-monthly'],
      ff5: 'ff5-monthly' in data ? data['ff5-monthly'] : undefined,
      mom: 'mom-monthly' in data ? data['mom-monthly'] : undefined,
    };
    return models.map((m) => factorTest(series, m, start));
  }, [data, start, models]);
  const index = models.indexOf(model);
  const view = tests?.[index];
  // One y range for every model, so switching shows the bars shrink or grow.
  const [lo, hi] = tests
    ? extent([...tests.flatMap((test) => test.alpha.flatMap((a, j) => [a - test.half[j], a + test.half[j]])), 0])
    : [-0.1, 0.1];
  const bottom = useTweened(lo - 0.005);
  const top = useTweened(hi + 0.02);
  // The bars move through the models in the order offered. useTweened can overshoot its start on the first frame
  // (GitHub issue 120); the clamp keeps the position inside the list.
  const position = clamp(useTweened(index), 0, models.length - 1);
  const at = (values: 'alpha' | 'half', j: number) => {
    if (!tests) return 0;
    const below = Math.floor(position);
    const above = Math.min(below + 1, models.length - 1);
    const w = position - below;
    return tests[below][values][j] + w * (tests[above][values][j] - tests[below][values][j]);
  };

  const plot = tests && view ? (
    <PlotFrame
      x={X}
      y={[bottom, top]}
      height={HEIGHT}
      xTicks={SIZE.map((_, g) => g * 6 + 2)}
      yTicks={niceTicks(bottom, top, 6)}
      formatX={(v) => SIZE[(v - 2) / 6]}
      formatY={(v) => pct(v, 0)}
      xLabel="size quintile; growth → value inside each"
      yLabel={<tspan style={{ fill: 'var(--c-error)' }}>alpha, % a year</tspan>}
      baseline={0}
      marginLeft={44}
    >
      {view.alpha.map((_, j) => {
        const a = at('alpha', j);
        const h = at('half', j);
        const excludesZero = Math.abs(view.alpha[j]) > view.half[j];
        return (
          <g key={j}>
            <Line.Segment point1={[xOf(j), a - h]} point2={[xOf(j), a + h]} color="var(--c-error)" weight={3} opacity={0.45} />
            <Point
              x={xOf(j)}
              y={a}
              color="var(--c-error)"
              svgCircleProps={{ r: 4, style: excludesZero ? undefined : { fill: 'none', stroke: 'var(--c-error)', strokeWidth: 1.5 } }}
            />
          </g>
        );
      })}
    </PlotFrame>
  ) : (
    <p style={{ padding: '1rem', margin: 0, color: 'var(--text-muted)' }}>{failed ? 'The data did not load.' : 'Loading the data…'}</p>
  );

  const g = view?.grs;
  const rejected = g ? g.pValue < 0.05 : false;
  const significant = view ? view.alpha.filter((a, j) => Math.abs(a) > view.half[j]).length : 0;
  const meanAbs = view ? view.alpha.reduce((sum, a) => sum + Math.abs(a), 0) / view.N : 0;
  const modelName = MODEL_LABELS[model];

  return (
    <WidgetFrame
      title="Twenty-five alphas and one joint test"
      ariaLabel={
        view && g
          ? `${modelName} alphas of the 25 size and book-to-market portfolios, ${view.first} to ${view.last}, in percent a year, grouped from small to big stocks with growth to value inside each group. Each dot has a 95% confidence bar. Alphas run from ${pct(Math.min(...view.alpha))} to ${pct(Math.max(...view.alpha))}; ${significant} of 25 bars exclude zero. GRS is ${g.statistic.toFixed(2)} with p-value ${g.pValue.toPrecision(2)}, so the model is ${rejected ? '' : 'not '}rejected at 5%.`
          : 'Alphas of 25 portfolios with confidence bars. The data is loading.'
      }
      plotHeight={HEIGHT}
      plot={plot}
      controls={
        <>
          <Segmented label="Model" value={model} onChange={setModel} options={models.map((m) => ({ value: m, label: MODEL_LABELS[m], color: 'var(--c-factor)' }))} />
          <Select label="Sample starts" value={start} onChange={setStart} options={starts.map((s) => ({ value: s.value, label: s.label }))} />
        </>
      }
      readout={
        view && g ? (
          <>
            <p style={{ margin: '0 0 0.5rem', color: 'var(--c-error)' }}>
              ● filled: 95% bar excludes zero · ○ hollow: bar includes zero
            </p>
            <dl className="readout-grid">
              <dt>Sample</dt>
              <dd>{view.first} to {view.last}</dd>
              <dt><RichText>{'$T$, $N$, $K$'}</RichText></dt>
              <dd>{view.T}, {view.N}, {view.K}</dd>
              <dt>GRS statistic</dt>
              <dd>{g.statistic.toFixed(2)} (5% critical value {view.critical5.toFixed(2)})</dd>
              <dt><RichText>{`p-value, $F_{${g.df1},\\,${g.df2}}$`}</RichText></dt>
              <dd className={rejected ? 'bad' : 'good'}><RichText>{`${pValue(g.pValue)}: ${rejected ? 'rejected' : 'not rejected'} at 5%`}</RichText></dd>
              <dt>Bars that exclude zero</dt>
              <dd>{significant} of {view.N}</dd>
              <dt><RichText>{'Average $|\\Err{\\hat\\alpha_i}|$'}</RichText></dt>
              <dd style={{ color: 'var(--c-error)' }}>{pct(meanAbs, 2)} a year</dd>
            </dl>
          </>
        ) : (
          <p>{failed ? 'The data did not load.' : 'Loading the data…'}</p>
        )
      }
      caption={`Data: ${datasets(models)} (Kenneth French Data Library), ${view ? `${view.first} to ${view.last}` : 'from the chosen start to 2026-08'}. Alpha = intercept of the OLS regression of each portfolio's monthly excess return ${models.map((m) => REGRESSORS[m]).join(' or ')}, ×12. Bars: ±1.96 classical standard errors, ×12. Groups run from the smallest (small) to the largest (big) size quintile; inside each, book-to-market rises from growth (left) to value (right). GRS assumes normal, independent errors.`}
    />
  );
}
