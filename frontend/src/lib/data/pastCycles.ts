// ─────────────────────────────────────────────────────────────────────────────
// PAST CYCLES — hand-compiled record for the economic-cycle page (T-485, D253).
//
// THE LINE THIS FILE WALKS. The owner's ask was "help determine what types of
// investments would be best to focus on." A mapping from today's readings to
// recommended asset types is the recommendation shape D14/D26/D64 removed
// everywhere else, so what ships is the decided form (D253): what actually
// happened in NAMED past periods, every figure dated and sourced — facts about
// the past, never "best now". The remaining advice-adjacency is counsel
// question A17 (docs/LEGAL-REVIEW.md). pastCycles.test.ts bans verdict and
// instruction words from this file's copy.
//
// FIGURES. Stock moves are stored as the dated index CLOSES; the percent is
// DERIVED by stockMovePct(), never typed (CLAUDE.md: "Counts and lists in
// copy: derive them, never type them"). Yield figures are written "about"
// where the source is a daily series read to the nearest tenth. Recession
// dates are the NBER's; the 2022 episode is deliberately in the list as the
// period the NBER dated NO recession to.
//
// TO REFRESH. History does not move, but the NBER adds episodes and the
// sources can restate: compare every row against its sources before moving
// PAST_CYCLES_COMPILED_ON. Compiled 2026-12-16 in a cloud session from the
// sources each row names; figures cross-checked against published records
// that day.
// ─────────────────────────────────────────────────────────────────────────────

/** The day the WHOLE table was last compared against its sources. */
export const PAST_CYCLES_COMPILED_ON = '2026-12-16'

// History changes only when the NBER re-dates or adds an episode — a yearly
// re-read is enough.
export const PAST_CYCLES_STALE_AFTER_DAYS = 365

export const NBER_DATES_URL = 'https://www.nber.org/research/business-cycle-dating'

/** Shown above the table, verbatim — the test holds the card to rendering it. */
export const PAST_CYCLES_FRAMING =
  'What happened in named past periods, as recorded — not a forecast. Each period differed in cause and in policy, and the next one is not obliged to resemble any of them.'

export interface EpisodeStockMove {
  index: 'S&P 500'
  peak: { date: string; close: number }
  trough: { date: string; close: number }
}

export interface PastCycleEpisode {
  id: string
  name: string
  /** The NBER's recession dates, or null where the NBER dated no recession. */
  nberRecession: string | null
  /** What the Fed decided, as its releases record it. */
  fedPath: string
  stocks: EpisodeStockMove
  /** One more recorded fact from the period, with its source in `sources`. */
  note: string
  sources: Array<{ name: string; url: string }>
}

const NBER = { name: 'NBER business cycle dates', url: NBER_DATES_URL }
const FED = { name: 'Federal Reserve press releases', url: 'https://www.federalreserve.gov/newsevents/pressreleases.htm' }
const SPX = { name: 'S&P 500 index closes (S&P Dow Jones Indices)', url: 'https://www.spglobal.com/spdji/en/indices/equity/sp-500/' }
const TREASURY = { name: 'U.S. Treasury daily par yields', url: 'https://home.treasury.gov/resource-center/data-chart-center/interest-rates' }

export const PAST_CYCLE_EPISODES: readonly PastCycleEpisode[] = [
  {
    id: 'dot-com',
    name: 'The dot-com bust',
    nberRecession: 'March 2001 – November 2001',
    fedPath:
      'The Fed cut its single target rate from 6.5% to 1.75% across 2001, and to 1% by mid-2003. (It set a single rate then, not a range.)',
    stocks: {
      index: 'S&P 500',
      peak: { date: '2000-03-24', close: 1527.46 },
      trough: { date: '2002-10-09', close: 776.76 },
    },
    note: 'The stock fall long outlasted the recession: the index reached its low eleven months after the NBER dates the recession as over.',
    sources: [NBER, FED, SPX],
  },
  {
    id: 'gfc',
    name: 'The 2008 financial crisis',
    nberRecession: 'December 2007 – June 2009',
    fedPath: 'The Fed cut from 5.25% to a 0.00–0.25% range between September 2007 and December 2008.',
    stocks: {
      index: 'S&P 500',
      peak: { date: '2007-10-09', close: 1565.15 },
      trough: { date: '2009-03-09', close: 676.53 },
    },
    note: 'Treasury yields fell as stocks fell: the 10-year par yield went from about 4.7% in October 2007 to about 2.1% in December 2008.',
    sources: [NBER, FED, SPX, TREASURY],
  },
  {
    id: 'covid',
    name: 'The COVID crash',
    nberRecession: 'February 2020 – April 2020',
    fedPath: 'Two unscheduled cuts in March 2020 took the range from 1.50–1.75% to 0.00–0.25%.',
    stocks: {
      index: 'S&P 500',
      peak: { date: '2020-02-19', close: 3386.15 },
      trough: { date: '2020-03-23', close: 2237.40 },
    },
    note: 'The shortest recession the NBER has dated — two months — and it dated the end only in July 2021, fifteen months after the fact.',
    sources: [NBER, FED, SPX],
  },
  {
    id: 'inflation-2022',
    name: 'The 2022 inflation year',
    nberRecession: null,
    fedPath: 'The Fed raised from a 0.00–0.25% range to 4.25–4.50% within 2022 — seven raises in one calendar year.',
    stocks: {
      index: 'S&P 500',
      peak: { date: '2022-01-03', close: 4796.56 },
      trough: { date: '2022-10-12', close: 3577.03 },
    },
    note: 'Bond prices fell alongside stocks as the 10-year par yield rose from 1.52% at the end of 2021 to about 4.25% that October — a year when the usual stock-and-bond offset did not appear.',
    sources: [FED, SPX, TREASURY],
  },
]

/** Peak → trough change, derived from the stored closes, to one decimal place. */
export function stockMovePct(m: EpisodeStockMove): number {
  return Math.round((m.trough.close / m.peak.close - 1) * 1000) / 10
}

// ── Staleness machinery (same pattern as fomcCalendar.ts) ────────────────────

export function pastCyclesAgeDays(now: Date = new Date()): number {
  return Math.floor((now.getTime() - new Date(PAST_CYCLES_COMPILED_ON).getTime()) / 86_400_000)
}

export type PastCyclesConfidence = 'high' | 'medium' | 'low'

export interface PastCyclesProvenance {
  source: string
  sourceUrl: string
  verifiedAt: string
  ageDays: number
  stale: boolean
  confidence: PastCyclesConfidence
}

export function getPastCyclesProvenance(now: Date = new Date()): PastCyclesProvenance {
  const ageDays = pastCyclesAgeDays(now)
  const stale = ageDays > PAST_CYCLES_STALE_AFTER_DAYS
  const confidence: PastCyclesConfidence =
    ageDays <= 180 ? 'high' : ageDays <= PAST_CYCLES_STALE_AFTER_DAYS ? 'medium' : 'low'
  return {
    source: 'Hand-compiled from the sources each period names',
    sourceUrl: NBER_DATES_URL,
    verifiedAt: PAST_CYCLES_COMPILED_ON,
    ageDays,
    stale,
    confidence,
  }
}
