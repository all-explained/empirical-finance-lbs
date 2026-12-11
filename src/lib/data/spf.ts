/** SPF variables: the three-month bill and the ten-year Treasury bond rate. */
export type SpfVariable = 'TBILL' | 'TBOND';

/**
 * One forecaster's answer in survey quarter t:
 * [quarter (ISO date of its first day), forecaster ID, industry code or null, h0..h4].
 * h0..h4 forecast the quarterly average rate, in percent, for quarters t to t+4; null if missing.
 */
export type SpfRow = readonly [
  quarter: string,
  id: number,
  industry: number | null,
  h0: number | null,
  h1: number | null,
  h2: number | null,
  h3: number | null,
  h4: number | null,
];

export interface SpfRates {
  readonly id: 'spf-rates-quarterly';
  readonly title: string;
  readonly source: string;
  readonly url: string;
  readonly citation: string;
  readonly retrieved: string;
  readonly frequency: 'quarterly';
  readonly columns: readonly { readonly name: string; readonly unit: string; readonly description: string }[];
  /** Rows are sorted by (quarter, id); that pair is unique within a variable. */
  readonly variables: Readonly<Record<SpfVariable, { readonly description: string; readonly rows: readonly SpfRow[] }>>;
}

/** Loaded separately because rows repeat a date across forecasters, which `loadSeries` forbids. */
export async function loadSpfRates(): Promise<SpfRates> {
  return (await import('../../data/series/spf-rates-quarterly.json')).default as unknown as SpfRates;
}
