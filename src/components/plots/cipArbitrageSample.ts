/**
 * Chapter 60 helpers for CIPArbitrage and tests/chapter60-numbers.test.ts. Every number comes from cip.ts: the
 * forward from cipForward, the forward premium from forwardPremium, the basis from basis, the four legs and the profit
 * from roundTrip, the dates from contractDates and crossesQuarterEnd, and the cost from balanceSheetCost and
 * netArbitrageProfit. Rates are decimals a year with annual compounding; the spot and forward are in foreign currency
 * per dollar.
 */
import {
  balanceSheetCost, basis, cipForward, contractDates, crossesQuarterEnd, DEFAULT_QUOTES, forwardPremium, netArbitrageProfit,
  roundTrip, TENOR_YEARS,
  type Basis, type BalanceSheetCost, type ContractDates, type ForwardPremium, type RoundTrip, type Tenor,
} from '../../lib/finance/cip';

/** The spot rate of the widget, the library's default quote: 100 units of foreign currency per dollar. */
export const SPOT = DEFAULT_QUOTES.spot as number;

/** Trade dates around the quarter end of 30 June 2016, chosen so each tenor has dates that cross and dates that do not. */
export const TRADE_DATES: readonly string[] = ['2016-05-27', '2016-05-31', '2016-06-21', '2016-06-22', '2016-06-28', '2016-06-29'];

export interface CipInputs {
  /** y^USD, the dollar rate, a decimal a year. */
  yUsd: number;
  /** y, the foreign rate, a decimal a year. */
  yFx: number;
  /** x, the exact basis of eq. (3), in basis points a year. */
  basisBp: number;
  /** LR, capital per dollar of balance sheet. */
  leverageRatio: number;
  /** ROE, the required return on that capital, a decimal a year. */
  roe: number;
  tenor: Tenor;
  /** An ISO trade date from TRADE_DATES. */
  tradeDate: string;
}

const defaultQuotes = DEFAULT_QUOTES as { spot: number; forward: number; yUsd: number; yFx: number };

/**
 * The widget opens at the library's default three-month quotes, with the basis rounded to a whole basis point, and at
 * the leverage-ratio arithmetic of pdf p. 27 (3% of capital, 10% a year on it).
 */
export const CIP_DEFAULTS: CipInputs = {
  yUsd: defaultQuotes.yUsd,
  yFx: defaultQuotes.yFx,
  basisBp: Math.round(basis(defaultQuotes.spot, defaultQuotes.forward, defaultQuotes.yUsd, defaultQuotes.yFx, TENOR_YEARS['3m']).exact * 1e4),
  leverageRatio: 0.03,
  roe: 0.1,
  tenor: '3m',
  tradeDate: '2016-05-31',
};

export interface CipView {
  /** Horizon in years. */
  n: number;
  /** F_{t,t+n}, the forward that gives the chosen basis, foreign currency per dollar. */
  forward: number;
  premium: ForwardPremium;
  basis: Basis;
  trip: RoundTrip;
  dates: ContractDates;
  /** Does the contract sit on the balance sheet at the end of its settlement quarter. */
  crosses: boolean;
  /** Last calendar day of the settlement quarter, ISO. */
  quarterEnd: string;
  /** Where the quarter end falls between settlement (0) and maturity (1); null when the contract does not cross. */
  quarterEndAt: number | null;
  cost: BalanceSheetCost;
  /** The basis the bank needs for this contract, a year: LR × ROE if it crosses the quarter end, 0 if not. */
  charged: number;
  /** Gross annual profit minus the charge, a decimal a year. */
  net: number;
  /** A bank trades when the net profit is positive at the readout's precision of 0.1 basis points. */
  trades: boolean;
}

const DAY_MS = 86_400_000;
const dayNumber = (iso: string) => Date.parse(`${iso}T00:00:00Z`) / DAY_MS;

function lastDayOfQuarter(iso: string): string {
  const year = Number(iso.slice(0, 4));
  const quarterEndMonth = Math.ceil(Number(iso.slice(5, 7)) / 3) * 3;
  return new Date(Date.UTC(year, quarterEndMonth, 0)).toISOString().slice(0, 10);
}

/**
 * Everything CIPArbitrage shows. The forward is eq. (3) solved for F: F = S((1 + y + x)/(1 + y^USD))^n, which is
 * cipForward at the foreign rate y + x. The bank in the widget reports its leverage ratio on the last day of each
 * quarter, as European banks have since 2015 (pdf p. 28). Shortcut, with its limit: a contract on the balance sheet
 * that day pays the full annual cost LR × ROE, as a trade held all year would, and one gone by then pays nothing. A real
 * bank's cost depends on how its regulator averages the balance sheet and on everything else it must show that day.
 */
export function cipView(inputs: CipInputs): CipView {
  const { yUsd, yFx, basisBp, leverageRatio, roe, tenor, tradeDate } = inputs;
  const n = TENOR_YEARS[tenor];
  const forward = cipForward(SPOT, yUsd, yFx + basisBp / 1e4, n);
  const trip = roundTrip(1, { spot: SPOT, forward, yUsd, yFx }, n);
  const dates = contractDates(tradeDate, tenor);
  const crosses = crossesQuarterEnd(tradeDate, tenor);
  const quarterEnd = lastDayOfQuarter(dates.settlement);
  const span = dayNumber(dates.maturity) - dayNumber(dates.settlement);
  const cost = balanceSheetCost({ leverageRatio, roe });
  const charged = crosses ? cost.requiredBasis : 0;
  const net = netArbitrageProfit(trip, { requiredBasis: charged });
  return {
    n,
    forward,
    premium: forwardPremium(SPOT, forward, n),
    basis: basis(SPOT, forward, yUsd, yFx, n),
    trip,
    dates,
    crosses,
    quarterEnd,
    quarterEndAt: crosses ? (dayNumber(quarterEnd) - dayNumber(dates.settlement)) / span : null,
    cost,
    charged,
    net,
    trades: net * 1e4 >= 0.05,
  };
}
