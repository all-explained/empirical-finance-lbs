import { describe, expect, it } from 'vitest';
import { loadSpfRates, type SpfRow, type SpfVariable } from './spf';

// Raw cells transcribed by hand from SPFmicrodata.xlsx (retrieved 2026-12-11). Sheet row numbers count the header as row 1.
// Columns E to J hold TBILL1..TBILL6 (TBOND1..TBOND6); TBILL1 is the previous quarter and is not kept, so h0..h4 are F to J.
const references: Record<SpfVariable, readonly SpfRow[]> = {
  TBILL: [
    // Row 2688: 1981 Q3, ID 4, INDUSTRY #N/A, F..J = 14.6, 11.0, 10.0, 8.2, 7.7.
    ['1981-07-01', 4, null, 14.6, 11, 10, 8.2, 7.7],
    // Row 2695: 1981 Q3, ID 21, INDUSTRY #N/A, F..J = 15.0, 15.5, 15.4, 15.0, #N/A.
    ['1981-07-01', 21, null, 15, 15.5, 15.4, 15, null],
    // Row 6454: 2008 Q4, ID 420, INDUSTRY 2, F..J = 0.7, 0.75, 0.75, 1.1, 1.3.
    ['2008-10-01', 420, 2, 0.7, 0.75, 0.75, 1.1, 1.3],
    // Row 9313: 2026 Q4, ID 608, INDUSTRY 2, F..J = 4.05, 4.1, 4.1, 4.1, 4.1.
    ['2026-10-01', 608, 2, 4.05, 4.1, 4.1, 4.1, 4.1],
  ],
  TBOND: [
    // Row 3853: 1992 Q1, ID 20, INDUSTRY 2, F..J = 7.35, 7.35, 7.36, 7.37, 7.4.
    ['1992-01-01', 20, 2, 7.35, 7.35, 7.36, 7.37, 7.4],
    // Row 6454: 2008 Q4, ID 420, INDUSTRY 2, F..J = 3.7, 3.6, 3.9, 4.0, 4.1.
    ['2008-10-01', 420, 2, 3.7, 3.6, 3.9, 4, 4.1],
    // Row 9313: 2026 Q4, ID 608, INDUSTRY 2, F..J = 5.0, 5.0, 4.95, 4.9, 4.85.
    ['2026-10-01', 608, 2, 5, 5, 4.95, 4.9, 4.85],
  ],
};

describe('SPF individual rate forecasts', () => {
  it('has the documented schema', async () => {
    const doc = await loadSpfRates();
    expect(doc.id).toBe('spf-rates-quarterly');
    expect(doc.frequency).toBe('quarterly');
    expect(doc.retrieved).toMatch(/^\d{4}-\d{2}-\d{2}$/);
    expect(doc.url).toMatch(/^https:\/\/www\.philadelphiafed\.org\//);
    for (const field of ['title', 'source', 'citation'] as const) expect(doc[field].length).toBeGreaterThan(0);
    expect(doc.columns.map(({ name }) => name)).toEqual(['quarter', 'id', 'industry', 'h0', 'h1', 'h2', 'h3', 'h4']);
    expect(Object.keys(doc.variables)).toEqual(['TBILL', 'TBOND']);
  });

  for (const variable of ['TBILL', 'TBOND'] as const) {
    describe(variable, () => {
      it('has typed rows sorted by unique (quarter, ID) pairs', async () => {
        const { rows } = (await loadSpfRates()).variables[variable];
        expect(rows.length).toBeGreaterThan(5000);
        const keys = rows.map(([quarter, id]) => `${quarter}/${String(id).padStart(4, '0')}`);
        expect(keys).toEqual([...new Set(keys)].sort());
        for (const [quarter, id, industry, ...forecasts] of rows) {
          expect(quarter).toMatch(/^\d{4}-(01|04|07|10)-01$/);
          expect(Number.isInteger(id)).toBe(true);
          expect(industry === null || [1, 2, 3].includes(industry)).toBe(true);
          expect(forecasts).toHaveLength(5);
          expect(forecasts.some((value) => value !== null)).toBe(true);
          for (const value of forecasts) {
            if (value !== null) {
              expect(value).toBeGreaterThanOrEqual(-1);
              expect(value).toBeLessThanOrEqual(25);
            }
          }
        }
      });

      it.each(references[variable])('matches raw cell row %s / ID %s', async (quarter, id, ...expected) => {
        const { rows } = (await loadSpfRates()).variables[variable];
        const row = rows.find((candidate) => candidate[0] === quarter && candidate[1] === id);
        expect(row?.slice(2)).toEqual(expected);
      });
    });
  }

  it('starts each variable in its first survey quarter', async () => {
    const { TBILL, TBOND } = (await loadSpfRates()).variables;
    expect(TBILL.rows[0]?.[0]).toBe('1981-07-01');
    expect(TBOND.rows[0]?.[0]).toBe('1992-01-01');
  });
});
