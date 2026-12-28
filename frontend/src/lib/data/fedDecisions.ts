// ─────────────────────────────────────────────────────────────────────────────
// FED RATE DECISIONS — hand-maintained from the Federal Reserve Board's own
// press releases (T-485, D253).
//
// WHY IT EXISTS. The economic-cycle page breaks the cycle down by what was
// DECIDED — and the app had the Fed's meeting DATES (lib/data/fomcCalendar.ts)
// but not one of its decisions. This table is the monetary half of "supported
// by monetary and fiscal decisions": every scheduled-meeting outcome since
// 2022, each row the target range the statement set.
//
// WHY A TABLE AND NOT A FETCH. Same reasoning as fomcCalendar.ts: the Board
// publishes each decision as a press release (HTML/PDF), with no feed or API,
// about eight times a year. A decision, once made, never changes — only NEW
// rows arrive, on days fomcCalendar.ts already names. A dated table with a
// review clock fails loudly; a scraper breaks quietly.
//
// TERMS. The Board's website policy (read 2026-10-03 for fomcCalendar.ts):
// Board material is in the public domain; cite the Board as the source. Every
// surface showing these rows names the Board. Registry: lib/server/sourceTerms.ts.
//
// WHAT IS AND IS NOT LISTED. Every SCHEDULED meeting's outcome from 2022-01-26
// onward — holds included, because a hold is a decision — plus the two
// unscheduled March 2020 cuts as the anchor the 2022 rows start from. The
// 2020–21 scheduled meetings all held 0.00–0.25% and are not listed row by
// row; the anchor note says so. Votes are not recorded, except where a
// statement's dissent is the story (October 2026).
//
// TO REFRESH. After each FOMC statement (fomcCalendar.ts has the dates), add
// one row from the Board's press release. Move FED_DECISIONS_LAST_VERIFIED
// only after comparing the WHOLE table against the Board's releases — never
// for appending one row (CLAUDE.md, "Data Files Reference").
//
// ⚠ Compiled 2026-12-16 in a cloud session: 2022–2024 rows from the Board's
// releases as published; 2025 rows checked against fomcCalendar.ts's verified
// meeting dates; 2026 rows from the Board's statements of 2026-06-17,
// 2026-09-16, 2026-10-28 and 2026-12-09 as reported. The owner re-verifies
// against federalreserve.gov before the clock below fires.
// ─────────────────────────────────────────────────────────────────────────────

export const FED_DECISIONS_SOURCE_URL =
  'https://www.federalreserve.gov/newsevents/pressreleases.htm'

/** The day the WHOLE table was last compared against the Board's press releases. */
export const FED_DECISIONS_LAST_VERIFIED = '2026-12-16'

// Quarterly, same as the FOMC calendar: a quarter holds two meetings, so a
// missed row cannot be older than the window.
export const FED_DECISIONS_STALE_AFTER_DAYS = 90

export type FedAction = 'raise' | 'cut' | 'hold'

export interface FedDecision {
  /** The statement day — the meeting's final day (ISO date). */
  date: string
  action: FedAction
  /** Federal funds target range AFTER the decision, in percent. */
  lowerPct: number
  upperPct: number
  /** Only where the statement itself is the story (unscheduled meeting, a named dissent). */
  note?: string
}

/** In date order. See the header for what is and is not listed. */
export const FED_DECISIONS: readonly FedDecision[] = [
  // 2020 — the anchor. Two unscheduled meetings in March 2020; every scheduled
  // meeting from then through January 2022 held 0.00–0.25% and is not listed.
  { date: '2020-03-03', action: 'cut', lowerPct: 1.0, upperPct: 1.25, note: 'Unscheduled meeting during the COVID crash.' },
  { date: '2020-03-15', action: 'cut', lowerPct: 0.0, upperPct: 0.25, note: 'Unscheduled meeting during the COVID crash. Held through March 2022.' },
  // 2022
  { date: '2022-01-26', action: 'hold', lowerPct: 0.0, upperPct: 0.25 },
  { date: '2022-03-16', action: 'raise', lowerPct: 0.25, upperPct: 0.5 },
  { date: '2022-05-04', action: 'raise', lowerPct: 0.75, upperPct: 1.0 },
  { date: '2022-06-15', action: 'raise', lowerPct: 1.5, upperPct: 1.75 },
  { date: '2022-07-27', action: 'raise', lowerPct: 2.25, upperPct: 2.5 },
  { date: '2022-09-21', action: 'raise', lowerPct: 3.0, upperPct: 3.25 },
  { date: '2022-11-02', action: 'raise', lowerPct: 3.75, upperPct: 4.0 },
  { date: '2022-12-14', action: 'raise', lowerPct: 4.25, upperPct: 4.5 },
  // 2023
  { date: '2023-02-01', action: 'raise', lowerPct: 4.5, upperPct: 4.75 },
  { date: '2023-03-22', action: 'raise', lowerPct: 4.75, upperPct: 5.0 },
  { date: '2023-05-03', action: 'raise', lowerPct: 5.0, upperPct: 5.25 },
  { date: '2023-06-14', action: 'hold', lowerPct: 5.0, upperPct: 5.25 },
  { date: '2023-07-26', action: 'raise', lowerPct: 5.25, upperPct: 5.5 },
  { date: '2023-09-20', action: 'hold', lowerPct: 5.25, upperPct: 5.5 },
  { date: '2023-11-01', action: 'hold', lowerPct: 5.25, upperPct: 5.5 },
  { date: '2023-12-13', action: 'hold', lowerPct: 5.25, upperPct: 5.5 },
  // 2024
  { date: '2024-01-31', action: 'hold', lowerPct: 5.25, upperPct: 5.5 },
  { date: '2024-03-20', action: 'hold', lowerPct: 5.25, upperPct: 5.5 },
  { date: '2024-05-01', action: 'hold', lowerPct: 5.25, upperPct: 5.5 },
  { date: '2024-06-12', action: 'hold', lowerPct: 5.25, upperPct: 5.5 },
  { date: '2024-07-31', action: 'hold', lowerPct: 5.25, upperPct: 5.5 },
  { date: '2024-09-18', action: 'cut', lowerPct: 4.75, upperPct: 5.0, note: 'A half-point cut; the other moves in this table are quarter-point.' },
  { date: '2024-11-07', action: 'cut', lowerPct: 4.5, upperPct: 4.75 },
  { date: '2024-12-18', action: 'cut', lowerPct: 4.25, upperPct: 4.5 },
  // 2025
  { date: '2025-01-29', action: 'hold', lowerPct: 4.25, upperPct: 4.5 },
  { date: '2025-03-19', action: 'hold', lowerPct: 4.25, upperPct: 4.5 },
  { date: '2025-05-07', action: 'hold', lowerPct: 4.25, upperPct: 4.5 },
  { date: '2025-06-18', action: 'hold', lowerPct: 4.25, upperPct: 4.5 },
  { date: '2025-07-30', action: 'hold', lowerPct: 4.25, upperPct: 4.5 },
  { date: '2025-09-17', action: 'cut', lowerPct: 4.0, upperPct: 4.25 },
  { date: '2025-10-29', action: 'cut', lowerPct: 3.75, upperPct: 4.0 },
  { date: '2025-12-10', action: 'cut', lowerPct: 3.5, upperPct: 3.75 },
  // 2026
  { date: '2026-01-28', action: 'hold', lowerPct: 3.5, upperPct: 3.75 },
  { date: '2026-03-18', action: 'hold', lowerPct: 3.5, upperPct: 3.75 },
  { date: '2026-04-29', action: 'hold', lowerPct: 3.5, upperPct: 3.75 },
  { date: '2026-06-17', action: 'hold', lowerPct: 3.5, upperPct: 3.75 },
  { date: '2026-07-29', action: 'hold', lowerPct: 3.5, upperPct: 3.75 },
  { date: '2026-09-16', action: 'raise', lowerPct: 3.75, upperPct: 4.0 },
  { date: '2026-10-28', action: 'hold', lowerPct: 3.75, upperPct: 4.0, note: 'Two of twelve voters preferred a quarter-point raise.' },
  { date: '2026-12-09', action: 'raise', lowerPct: 4.0, upperPct: 4.25 },
]

/** 'YYYY-MM-DD' for comparisons against row dates, from the clock's UTC day. */
function isoDay(now: Date): string {
  return now.toISOString().slice(0, 10)
}

/** The newest decision on or before `now` — the target range in force that day. */
export function currentFedDecision(now: Date = new Date()): FedDecision {
  const day = isoDay(now)
  let current = FED_DECISIONS[0]
  for (const d of FED_DECISIONS) {
    if (d.date <= day) current = d
  }
  return current
}

/** The newest `limit` decisions on or before `now`, newest first. */
export function recentFedDecisions(limit: number, now: Date = new Date()): FedDecision[] {
  const day = isoDay(now)
  return FED_DECISIONS.filter((d) => d.date <= day).slice(-limit).reverse()
}

/** "4.00–4.25%" — both bounds to two places, as the Board writes them. */
export function fedRangeLabel(d: Pick<FedDecision, 'lowerPct' | 'upperPct'>): string {
  return `${d.lowerPct.toFixed(2)}–${d.upperPct.toFixed(2)}%`
}

/**
 * The range as a step series for charting: one point per decision on or before
 * `now`, so a step chart draws the path the Board actually set.
 */
export function fedTargetRangeSeries(now: Date = new Date()): Array<{
  date: string
  lowerPct: number
  upperPct: number
  /** Midpoint, for a single-line chart. */
  midPct: number
}> {
  const day = isoDay(now)
  return FED_DECISIONS.filter((d) => d.date <= day).map((d) => ({
    date: d.date,
    lowerPct: d.lowerPct,
    upperPct: d.upperPct,
    midPct: (d.lowerPct + d.upperPct) / 2,
  }))
}

// ── Staleness machinery (same pattern as fomcCalendar.ts) ────────────────────

export function fedDecisionsAgeDays(now: Date = new Date()): number {
  return Math.floor((now.getTime() - new Date(FED_DECISIONS_LAST_VERIFIED).getTime()) / 86_400_000)
}

export function fedDecisionsAreStale(now: Date = new Date()): boolean {
  return fedDecisionsAgeDays(now) > FED_DECISIONS_STALE_AFTER_DAYS
}

export type FedDecisionsConfidence = 'high' | 'medium' | 'low'

export interface FedDecisionsProvenance {
  source: string
  sourceUrl: string
  verifiedAt: string
  ageDays: number
  stale: boolean
  confidence: FedDecisionsConfidence
  /** The newest decision date the table holds. */
  through: string
}

export function getFedDecisionsProvenance(now: Date = new Date()): FedDecisionsProvenance {
  const ageDays = fedDecisionsAgeDays(now)
  const stale = ageDays > FED_DECISIONS_STALE_AFTER_DAYS
  const confidence: FedDecisionsConfidence =
    ageDays <= 45 ? 'high' : ageDays <= FED_DECISIONS_STALE_AFTER_DAYS ? 'medium' : 'low'
  return {
    source: 'Federal Reserve Board — FOMC statements (copied by hand)',
    sourceUrl: FED_DECISIONS_SOURCE_URL,
    verifiedAt: FED_DECISIONS_LAST_VERIFIED,
    ageDays,
    stale,
    confidence,
    through: FED_DECISIONS[FED_DECISIONS.length - 1].date,
  }
}
