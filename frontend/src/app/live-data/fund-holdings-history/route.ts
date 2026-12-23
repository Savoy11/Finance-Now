import { NextRequest, NextResponse } from 'next/server'
import { getProviderKey } from '@/lib/api/live/providers'
import { resolveFundSeries, listNportFilings, fetchNportReport, type NportFilingRef } from '@/lib/server/nport'
import { diffHoldings, type DisclosedHolding, type HoldingsChangeRow, type HoldingsChangeSummary } from '@/lib/utils/holdingsDiff'
import { EXTERNAL_FETCH_TIMEOUT_MS } from '@/lib/server/fetchBudget'

export type { ChangeAction, HoldingsChangeRow, HoldingsChangeSummary } from '@/lib/utils/holdingsDiff'

// History of changes in a fund's underlying investments from SEC N-PORT
// disclosures. Compares two quarterly disclosure snapshots and returns the
// diff: new positions, exits, and weight increases/decreases.
//   GET /live-data/fund-holdings-history?symbol=SPY
//   GET /live-data/fund-holdings-history?symbol=SPY&current=2026-Q1&previous=2025-Q4
//
// Primary source: SEC EDGAR directly (keyless, authoritative, no rate caps).
// Fallback: the same N-PORT data via FMP when EDGAR can't resolve the fund
// and an FMP_API_KEY is configured. { configured: false } only when neither
// source is available for the ticker.

export const dynamic = 'force-dynamic'

// D-1 fix: resolve the key per-request via getProviderKey, like every other FMP
// consumer. This route used to read process.env at module scope, so a key saved
// in the Integrations UI silently did nothing here — no FMP holdings fallback,
// no sector weights — while quotes/universe/calendar accepted the same key.
const fmpKey = () => getProviderKey('fmp')

const MAX_PERIODS = 12

export interface DisclosurePeriod {
  /** e.g. "2026-Q1" — also the token accepted by ?current= / ?previous= */
  label: string
  year: number
  quarter: number
  date: string
}

export interface FundHoldingsHistoryResponse {
  ok: boolean
  configured: boolean
  symbol: string
  updatedAt: string
  periods: DisclosurePeriod[]
  current: DisclosurePeriod | null
  previous: DisclosurePeriod | null
  summary: HoldingsChangeSummary | null
  changes: HoldingsChangeRow[]
  error?: string
}

// ─── FMP fetchers ─────────────────────────────────────────────────────────────

async function fetchDisclosureDates(symbol: string): Promise<DisclosurePeriod[]> {
  const res = await fetch(
    `https://financialmodelingprep.com/stable/funds/disclosure-dates?symbol=${encodeURIComponent(symbol)}&apikey=${fmpKey()}`,
    { next: { revalidate: 21_600 }, signal: AbortSignal.timeout(EXTERNAL_FETCH_TIMEOUT_MS) }
  )
  if (!res.ok) return []
  const rows = await res.json()
  if (!Array.isArray(rows)) return []

  const seen = new Set<string>()
  const periods: DisclosurePeriod[] = []
  for (const row of rows as Array<{ date?: string; year?: number | string; quarter?: number | string }>) {
    const date = typeof row.date === 'string' ? row.date.slice(0, 10) : null
    let year = Number(row.year ?? NaN)
    let quarter = Number(row.quarter ?? NaN)
    // Derive year/quarter from the disclosure date when not reported directly.
    if ((!Number.isFinite(year) || !Number.isFinite(quarter)) && date) {
      const d = new Date(date)
      if (!Number.isNaN(d.getTime())) {
        year = d.getUTCFullYear()
        quarter = Math.floor(d.getUTCMonth() / 3) + 1
      }
    }
    if (!Number.isFinite(year) || !Number.isFinite(quarter)) continue
    const label = `${year}-Q${quarter}`
    if (seen.has(label)) continue
    seen.add(label)
    periods.push({ label, year, quarter, date: date ?? `${year}` })
  }
  periods.sort((a, b) => b.year - a.year || b.quarter - a.quarter)
  return periods.slice(0, MAX_PERIODS)
}

function normalizeName(name: string): string {
  return name.toLowerCase().replace(/[^a-z0-9]/g, '').slice(0, 40)
}

async function fetchDisclosure(symbol: string, period: DisclosurePeriod): Promise<Map<string, DisclosedHolding>> {
  const res = await fetch(
    `https://financialmodelingprep.com/stable/funds/disclosure?symbol=${encodeURIComponent(symbol)}&year=${period.year}&quarter=${period.quarter}&apikey=${fmpKey()}`,
    { next: { revalidate: 21_600 }, signal: AbortSignal.timeout(EXTERNAL_FETCH_TIMEOUT_MS) }
  )
  const holdings = new Map<string, DisclosedHolding>()
  if (!res.ok) return holdings
  const rows = await res.json()
  if (!Array.isArray(rows)) return holdings

  interface Row {
    symbol?: string; holdingSymbol?: string; name?: string; title?: string
    cusip?: string; isin?: string; pctVal?: number | string; balance?: number | string
  }
  const parsed: Array<DisclosedHolding & { raw: number }> = []
  for (const row of rows as Row[]) {
    const weight = Number(row.pctVal ?? NaN)
    if (!Number.isFinite(weight) || weight <= 0) continue
    const ticker = (row.symbol ?? row.holdingSymbol ?? '').trim() || null
    const name = (row.name ?? row.title ?? ticker ?? 'Unknown').trim()
    // Stable identity for diffing: ticker, else security identifiers, else name.
    const key = ticker?.toUpperCase() ?? row.cusip ?? row.isin ?? normalizeName(name)
    const shares = Number(row.balance ?? NaN)
    parsed.push({
      key, symbol: ticker?.toUpperCase() ?? null, name,
      weightPct: weight, raw: weight,
      shares: Number.isFinite(shares) ? shares : null,
    })
  }

  // N-PORT pctVal is percent of net assets (0–100), but normalize defensively
  // in case a source reports fractions summing to ~1.
  const total = parsed.reduce((sum, h) => sum + h.raw, 0)
  const scale = total > 0 && total < 2 ? 100 : 1
  for (const h of parsed) {
    const existing = holdings.get(h.key)
    const weightPct = h.weightPct * scale
    if (existing) {
      // Same security disclosed in multiple lots — merge.
      existing.weightPct += weightPct
      if (existing.shares != null && h.shares != null) existing.shares += h.shares
    } else {
      holdings.set(h.key, { key: h.key, symbol: h.symbol, name: h.name, weightPct, shares: h.shares })
    }
  }
  return holdings
}

// ─── SEC EDGAR direct (primary) ───────────────────────────────────────────────

/** NPORT-P is due within 60 days of quarter end; walking the filing date back
 *  ~75 days lands inside the reporting quarter for on-time filings. The
 *  estimate is only a starting label: once a filing is read, its own repPdDate
 *  decides, and a mislabelled one is refiled or dropped (see secHistory). */
function estimatePeriod(filedAt: string): DisclosurePeriod | null {
  const filed = new Date(filedAt)
  if (Number.isNaN(filed.getTime())) return null
  const inQuarter = new Date(filed.getTime() - 75 * 86_400_000)
  const year = inQuarter.getUTCFullYear()
  const quarter = Math.floor(inQuarter.getUTCMonth() / 3) + 1
  const endMonth = quarter * 3
  const endDay = [31, 30, 30, 31][quarter - 1]
  return {
    label: `${year}-Q${quarter}`, year, quarter,
    date: `${year}-${String(endMonth).padStart(2, '0')}-${endDay}`,
  }
}

/** The quarter a report's own as-of date falls in — the real period, as
 *  opposed to estimatePeriod's guess from the filing date. */
function periodOf(asOf: string | null): DisclosurePeriod | null {
  if (!asOf) return null
  const d = new Date(asOf)
  if (Number.isNaN(d.getTime())) return null
  const year = d.getUTCFullYear()
  const quarter = Math.floor(d.getUTCMonth() / 3) + 1
  return { label: `${year}-Q${quarter}`, year, quarter, date: asOf.slice(0, 10) }
}

interface SecDisclosure {
  holdings: Map<string, DisclosedHolding>
  asOf: string | null
}

async function fetchSecDisclosure(ref: NportFilingRef): Promise<SecDisclosure> {
  const report = await fetchNportReport(ref)
  const rows = report.holdings.filter((h) => h.pctVal != null && h.pctVal > 0)
  const total = rows.reduce((s, h) => s + (h.pctVal ?? 0), 0)
  const scale = total > 0 && total < 2 ? 100 : 1
  const holdings = new Map<string, DisclosedHolding>()
  for (const h of rows) {
    const key = h.ticker ?? h.cusip ?? h.isin ?? normalizeName(h.name)
    const weightPct = (h.pctVal ?? 0) * scale
    const existing = holdings.get(key)
    if (existing) {
      existing.weightPct += weightPct
      if (existing.shares != null && h.balance != null) existing.shares += h.balance
    } else {
      holdings.set(key, { key, symbol: h.ticker, name: h.name, weightPct, shares: h.balance })
    }
  }
  return { holdings, asOf: report.asOf }
}

/** Full SEC-direct history flow; null = couldn't resolve (caller falls back to FMP). */
async function secHistory(symbol: string, request: NextRequest, base: { symbol: string; updatedAt: string }) {
  const series = await resolveFundSeries(symbol)
  if (!series) return null
  const filings = await listNportFilings(series.seriesId, 12)
  if (filings.length < 2) return null

  // Newest-first filings → periods; dedupe amended filings that land on the same quarter.
  let paired: Array<{ period: DisclosurePeriod; filing: NportFilingRef }> = []
  for (const filing of filings) {
    const period = estimatePeriod(filing.filedAt)
    if (period && !paired.some((p) => p.period.label === period.label)) paired.push({ period, filing })
  }

  // The labels above are guesses from filing dates, and the filings actually
  // read carry the truth (<repPdDate>). Without the check below, an amendment
  // (NPORT-P/A) of an old quarter filed recently is presented as the current
  // quarter — IBDV's newest filing, filed 2026-09-25, amends its 2023-04-30
  // period (T-487) — so the diff would show a years-old portfolio as today's.
  // After each fetch, a filing whose real period contradicts its label is
  // refiled under its true quarter (where that label is free) or dropped, and
  // the selection is retried. A refiled filing carries its real label and so
  // cannot mismatch again; every round removes at least one mislabelled
  // filing, and the cap only bounds a pathological pile of amendments.
  const fetched = new Map<string, SecDisclosure>()
  const disclosureOf = async (ref: NportFilingRef): Promise<SecDisclosure> => {
    const have = fetched.get(ref.accession)
    if (have) return have
    const got = await fetchSecDisclosure(ref)
      .catch((): SecDisclosure => ({ holdings: new Map<string, DisclosedHolding>(), asOf: null }))
    fetched.set(ref.accession, got)
    return got
  }

  for (let round = 0; round < 4; round++) {
    if (paired.length < 2) return null
    const periods = paired.map((p) => p.period).slice(0, MAX_PERIODS)
    const current = findPeriod(periods, request.nextUrl.searchParams.get('current')) ?? periods[0]
    const previous = findPeriod(periods, request.nextUrl.searchParams.get('previous'))
      ?? periods[periods.indexOf(current) + 1]
      ?? periods[1]
    const curPair = paired.find((p) => p.period.label === current.label)!
    const prevPair = paired.find((p) => p.period.label === previous.label)!

    const [cur, prev] = await Promise.all([disclosureOf(curPair.filing), disclosureOf(prevPair.filing)])

    let mislabelled = false
    for (const pair of [curPair, prevPair]) {
      const real = periodOf(fetched.get(pair.filing.accession)?.asOf ?? null)
      if (!real || real.label === pair.period.label) continue
      mislabelled = true
      paired = paired.filter((p) => p !== pair)
      if (!paired.some((p) => p.period.label === real.label)) paired.push({ period: real, filing: pair.filing })
    }
    if (mislabelled) {
      paired.sort((a, b) => b.period.year - a.period.year || b.period.quarter - a.period.quarter)
      continue
    }

    if (cur.holdings.size === 0 || prev.holdings.size === 0) return null
    const { summary, changes } = diffHoldings(cur.holdings, prev.holdings)
    return NextResponse.json({
      ok: true, configured: true, ...base,
      periods, current, previous, summary, changes,
    } satisfies FundHoldingsHistoryResponse)
  }
  return null
}

// ─── Route ────────────────────────────────────────────────────────────────────

function findPeriod(periods: DisclosurePeriod[], token: string | null): DisclosurePeriod | undefined {
  if (!token) return undefined
  return periods.find((p) => p.label.toLowerCase() === token.trim().toLowerCase())
}

export async function GET(request: NextRequest) {
  const symbol = request.nextUrl.searchParams.get('symbol')?.trim().toUpperCase()
  if (!symbol) {
    return NextResponse.json({ ok: false, error: 'Pass ?symbol=SPY' }, { status: 400 })
  }
  const base = { symbol, updatedAt: new Date().toISOString() }
  // Optional explicit source (?source=sec|fmp); default tries SEC then FMP.
  const forcedParam = request.nextUrl.searchParams.get('source')
  const forced = forcedParam === 'sec' || forcedParam === 'fmp' ? forcedParam : null

  // SEC EDGAR direct — keyless and authoritative. Falls through on any failure
  // unless the user explicitly picked a source.
  if (forced !== 'fmp') {
    try {
      const secResponse = await secHistory(symbol, request, base)
      if (secResponse) return secResponse
    } catch { /* fall through */ }
    if (forced === 'sec') {
      return NextResponse.json({
        ok: true, configured: true, ...base,
        periods: [], current: null, previous: null, summary: null, changes: [],
        error: `SEC EDGAR could not provide a disclosure history for ${symbol}. Switch back to Auto to allow fallbacks.`,
      } satisfies FundHoldingsHistoryResponse)
    }
  }

  if (!fmpKey()) {
    return NextResponse.json({
      ok: false, configured: false, ...base,
      periods: [], current: null, previous: null, summary: null, changes: [],
      error: 'No SEC N-PORT disclosure series found for this ticker, and no FMP key is configured as a fallback. Add one on the Integrations page (or set FMP_API_KEY).',
    } satisfies FundHoldingsHistoryResponse)
  }

  try {
    const periods = await fetchDisclosureDates(symbol)
    if (periods.length < 2) {
      return NextResponse.json({
        ok: true, configured: true, ...base,
        periods, current: periods[0] ?? null, previous: null, summary: null, changes: [],
        error: periods.length === 0
          ? 'No SEC disclosure history found for this fund.'
          : 'Only one disclosure period available — nothing to compare yet.',
      } satisfies FundHoldingsHistoryResponse)
    }

    const current = findPeriod(periods, request.nextUrl.searchParams.get('current')) ?? periods[0]
    const previous = findPeriod(periods, request.nextUrl.searchParams.get('previous'))
      ?? periods[periods.indexOf(current) + 1]
      ?? periods[1]

    const [curRes, prevRes] = await Promise.allSettled([
      fetchDisclosure(symbol, current),
      fetchDisclosure(symbol, previous),
    ])
    const curHoldings = curRes.status === 'fulfilled' ? curRes.value : new Map<string, DisclosedHolding>()
    const prevHoldings = prevRes.status === 'fulfilled' ? prevRes.value : new Map<string, DisclosedHolding>()

    if (curHoldings.size === 0 || prevHoldings.size === 0) {
      return NextResponse.json({
        ok: true, configured: true, ...base,
        periods, current, previous, summary: null, changes: [],
        error: 'Disclosure data unavailable for one of the selected periods.',
      } satisfies FundHoldingsHistoryResponse)
    }

    const { summary, changes } = diffHoldings(curHoldings, prevHoldings)
    return NextResponse.json({
      ok: true, configured: true, ...base,
      periods, current, previous, summary, changes,
    } satisfies FundHoldingsHistoryResponse)
  } catch (e) {
    return NextResponse.json({
      ok: false, configured: true, ...base,
      periods: [], current: null, previous: null, summary: null, changes: [],
      error: e instanceof Error ? e.message : 'Failed to load disclosure history',
    } satisfies FundHoldingsHistoryResponse)
  }
}
