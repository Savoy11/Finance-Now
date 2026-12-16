// Economic indicators for the cycle page (T-485, D253) — the PURE half.
//
// Parsing and arithmetic only, so every rule here is testable without a
// network: the BLS response envelope, the BEA NIPA table, and the one figure
// this app computes itself — the 12-month percent change in the CPI index.
// The fetches live in lib/server/economicIndicators.ts.

/** One reading: a month ('2026-11') or a quarter ('2026Q3'), and its value. */
export interface IndicatorPoint {
  period: string
  value: number
}

export interface IndicatorSeries {
  ok: boolean
  /** Why there is no reading, when ok is false — shown to the reader, never guessed around. */
  reason: string | null
  latest: IndicatorPoint | null
  previous: IndicatorPoint | null
  /** Oldest → newest, bounded for the page's small charts. */
  points: IndicatorPoint[]
}

export interface EconomicIndicators {
  ok: boolean
  /** 12-month percent change in the CPI-U index (all items, not seasonally adjusted) — computed here. */
  inflation: IndicatorSeries
  /** Unemployment rate, seasonally adjusted, as the BLS publishes it. */
  unemployment: IndicatorSeries
  /** Real GDP, percent change from the preceding quarter at an annual rate, as the BEA publishes it. */
  gdpGrowth: IndicatorSeries & { configured: boolean }
  /** When the BLS series were retrieved — BLS asks API users to cite this date. */
  retrievedAt: string
  updatedAt: string
}

/**
 * The BEA API Terms of Service (read 2026-12-16) require this notice,
 * verbatim, "prominently within the application". The cycle page renders it
 * wherever BEA figures show; economicIndicators.test.ts holds it to the
 * document's wording.
 */
export const BEA_NOTICE =
  'This product uses the Bureau of Economic Analysis (BEA) Data API but is not endorsed or certified by BEA.'

/**
 * The BLS API Terms of Service (read 2026-12-16) ask users to cite the date
 * data was retrieved and to state this. Rendered beside the BLS figures with
 * the retrieval date.
 */
export const BLS_RETRIEVAL_NOTE =
  'BLS.gov cannot vouch for the data or analyses derived from these data after the data have been retrieved from BLS.gov.'

/**
 * The two BLS series the collector asks for. CPI uses the NOT seasonally
 * adjusted index because the BLS's own headline "12-month percent change" is
 * computed from unadjusted data; the unemployment rate is the seasonally
 * adjusted headline rate.
 */
export const BLS_SERIES = {
  cpi: 'CUUR0000SA0',
  unemployment: 'LNS14000000',
} as const

/** How many points the response carries per series — about two years of months. */
export const INDICATOR_MAX_POINTS = 25

// ── BLS ──────────────────────────────────────────────────────────────────────

export interface BlsParsed {
  /** 'REQUEST_SUCCEEDED' on a good answer; anything else is a refusal. */
  status: string
  /** The API's own messages — a refusal's message names the reason (quota, bad series). */
  messages: string[]
  /** Series id → points sorted oldest → newest. Monthly periods as 'YYYY-MM'. */
  series: Map<string, IndicatorPoint[]>
}

/**
 * Read a BLS Public Data API response (v1 and v2 share the envelope). Monthly
 * periods are 'M01'…'M12'; 'M13' is the annual average and is skipped — folded
 * into a monthly series it would double-count a year.
 */
export function parseBlsResponse(json: unknown): BlsParsed {
  const root = (json ?? {}) as {
    status?: unknown
    message?: unknown
    Results?: { series?: unknown }
  }
  const status = typeof root.status === 'string' ? root.status : 'NO_STATUS'
  const messages = Array.isArray(root.message)
    ? root.message.filter((m): m is string => typeof m === 'string')
    : []
  const series = new Map<string, IndicatorPoint[]>()
  const list = Array.isArray(root.Results?.series) ? root.Results.series : []
  for (const s of list as Array<{ seriesID?: unknown; data?: unknown }>) {
    if (typeof s.seriesID !== 'string') continue
    const points: IndicatorPoint[] = []
    const data = Array.isArray(s.data) ? s.data : []
    for (const d of data as Array<{ year?: unknown; period?: unknown; value?: unknown }>) {
      if (typeof d.year !== 'string' || typeof d.period !== 'string') continue
      const m = /^M(\d{2})$/.exec(d.period)
      if (!m || m[1] === '13') continue
      const value = Number(d.value)
      if (!Number.isFinite(value)) continue
      points.push({ period: `${d.year}-${m[1]}`, value })
    }
    points.sort((a, b) => (a.period < b.period ? -1 : a.period > b.period ? 1 : 0))
    series.set(s.seriesID, points)
  }
  return { status, messages, series }
}

/** '2026-11' → '2025-11': the same month a year earlier. */
function periodYearBefore(period: string): string {
  return `${Number(period.slice(0, 4)) - 1}${period.slice(4)}`
}

/**
 * The 12-month percent change of a monthly index series, to one decimal place —
 * the convention the BLS's own headline figure uses. A month without the same
 * month a year earlier in the data simply has no reading.
 */
export function yearOverYearPct(points: IndicatorPoint[]): IndicatorPoint[] {
  const byPeriod = new Map(points.map((p) => [p.period, p.value]))
  const out: IndicatorPoint[] = []
  for (const p of points) {
    const prior = byPeriod.get(periodYearBefore(p.period))
    if (prior === undefined || prior <= 0) continue
    out.push({ period: p.period, value: Math.round((p.value / prior - 1) * 1000) / 10 })
  }
  return out
}

// ── BEA ──────────────────────────────────────────────────────────────────────

/**
 * Read a BEA NIPA T10101 response ("Percent Change From Preceding Period in
 * Real Gross Domestic Product", seasonally adjusted annual rates). Line 1 is
 * real GDP itself; the other lines are its components and are not read.
 */
export function parseBeaGdp(json: unknown): { error: string | null; points: IndicatorPoint[] } {
  const root = (json ?? {}) as {
    BEAAPI?: { Results?: { Error?: { APIErrorDescription?: unknown }; Data?: unknown } }
  }
  const results = root.BEAAPI?.Results
  const apiError = results?.Error?.APIErrorDescription
  if (typeof apiError === 'string' && apiError) return { error: apiError, points: [] }
  const points: IndicatorPoint[] = []
  const rows = Array.isArray(results?.Data) ? results.Data : []
  for (const row of rows as Array<{ LineNumber?: unknown; TimePeriod?: unknown; DataValue?: unknown }>) {
    if (row.LineNumber !== '1') continue
    if (typeof row.TimePeriod !== 'string' || !/^\d{4}Q[1-4]$/.test(row.TimePeriod)) continue
    const value = Number(String(row.DataValue ?? '').replace(/,/g, ''))
    if (!Number.isFinite(value)) continue
    points.push({ period: row.TimePeriod, value })
  }
  points.sort((a, b) => (a.period < b.period ? -1 : a.period > b.period ? 1 : 0))
  // A quarter can appear once per estimate vintage; the response is one vintage,
  // but dedupe defensively, keeping the last occurrence.
  const byPeriod = new Map(points.map((p) => [p.period, p]))
  return { error: null, points: [...byPeriod.values()] }
}

// ── Series assembly ──────────────────────────────────────────────────────────

export function indicatorSeries(points: IndicatorPoint[], reason?: string): IndicatorSeries {
  if (points.length === 0) {
    return { ok: false, reason: reason ?? 'No readings in the answer.', latest: null, previous: null, points: [] }
  }
  const bounded = points.slice(-INDICATOR_MAX_POINTS)
  return {
    ok: true,
    reason: null,
    latest: bounded[bounded.length - 1],
    previous: bounded.length > 1 ? bounded[bounded.length - 2] : null,
    points: bounded,
  }
}

export function emptySeries(reason: string): IndicatorSeries {
  return { ok: false, reason, latest: null, previous: null, points: [] }
}

/** '2026-11' → 'November 2026'; '2026Q3' → 'Q3 2026'. For labels beside a reading. */
export function indicatorPeriodLabel(period: string): string {
  const q = /^(\d{4})Q([1-4])$/.exec(period)
  if (q) return `Q${q[2]} ${q[1]}`
  const m = /^(\d{4})-(\d{2})$/.exec(period)
  if (!m) return period
  const months = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December']
  const month = months[Number(m[2]) - 1]
  return month ? `${month} ${m[1]}` : period
}
