import { NextRequest, NextResponse } from 'next/server'
import { getProviderKey } from '@/lib/api/live/providers'
import { EQUITY_CATALOG, EQUITY_BY_SYMBOL, mapSectorName, type SectorId } from '@/lib/data/equityCatalog'
import { fetchStockPerShare } from '@/lib/server/stockPerShare'
import type { DividendState } from '@/lib/data/stockPerShare'
import type { SharesFact } from '@/lib/data/stockShares'
import { EXTERNAL_FETCH_TIMEOUT_MS } from '@/lib/server/fetchBudget'
import { fetchSecListings } from '@/lib/server/secListings'
import { LISTED_EXCHANGES, rankSearch, type LeftOutReason, type SecListing } from '@/lib/data/secListings'
import { industryForCik, sectorForCik, STOCK_SECTORS_BUILT_ON } from '@/lib/data/stockSectors'

// The equities universe for the Stock Registry.
//   GET /live-data/stock-universe            → full universe (daily-refreshed)
//   GET /live-data/stock-universe?symbol=IBM → single entry (detail-page lookup)
//   GET /live-data/stock-universe?list=sec   → every NYSE and Nasdaq common stock the SEC names
//
// With an FMP key it pulls the whole active common-stock universe from FMP's
// stock-screener (sector-tagged, sorted by market cap) and caches it for a day
// — so index changes and new listings appear automatically. Curated catalog
// entries overlay their hand-written descriptions as enrichment. Without
// a key (or on failure) it falls back to the curated catalog so the page always
// renders. `configured` tells the client whether the live universe is active.
//
// P/E and dividend yield come from each company's SEC annual report on every path
// (D167, lib/data/stockPerShare.ts): never the catalog's hand-typed figures, and
// never FMP's dividend. `?symbols=A,B` returns those stocks — curated names from
// the catalog, any other NYSE/Nasdaq listing from the SEC's list (D246) — for
// pages that need a few (portfolio income, Compare, peers).
//
// NO PRICE AND NOTHING WORKED OUT FROM ONE (D170, 2026-10-25). The route used to serve a
// reference price, a market cap and a beta per stock (the catalog's, typed 2026-07-07, or
// FMP's), and P/E and yield against that price. Netflix and ServiceNow split since, so the
// outlier scan saw P/Es of 435 and 569. Now it serves what does not move with the price: the
// SEC per-share figures and the cover-page share count (`shares`). Each page works out P/E,
// yield and market cap against a LIVE quote (stockFigures, marketCapUsd), and shows a dash
// without one. Beta is worked out on the stock's own page from a year of prices.
//
// THE WIDER LIST (T-450, D205) — the Stock Registry itself since D246 (2026-12-05). `?list=sec`
// serves every NYSE and Nasdaq common stock in the SEC's ticker-and-exchange file, keyless,
// with the same SEC figures. The curated catalog's names keep their hand-assigned sector and
// description; every other stock's sector comes from the industry code on its own SEC
// registrant record, read offline in bulk by `npm run sectors:build` (lib/data/stockSectors.ts)
// and grouped by lib/data/sicSectors.ts, with the SEC's own code title as its industry. The
// same file lets search (`?q=`), a batch (`?symbols=`) and a single lookup (`?symbol=`) find a
// stock outside the 79 with no FMP key. Which listings count is in lib/data/secListings.ts.

export const dynamic = 'force-dynamic'

export interface UniverseEntry {
  symbol: string
  name: string
  sector: SectorId
  industry: string
  /** Earnings per share for the fiscal year ending `perShareAsOf` (diluted, else basic). */
  eps: number | null
  epsBasis: 'diluted' | 'basic' | null
  /** Dividends per share for that same fiscal year, when `dividendState` is 'paid'. */
  dividendsPerShare: number | null
  dividendState: DividendState
  perShareAsOf: string | null
  /** Shares outstanding on the latest SEC cover page (D170); market cap = this × a live price. */
  shares: SharesFact | null
  /** Latest share count ÷ the count after `perShareAsOf`: outside the band, a split (stockShares.ts). */
  shareChange: number | null
  exchange: string | null
  /**
   * On the wider list only: how many of the company's tickers are on it. More than one is a
   * company with several share classes, whose SEC per-share figures may be stated for one class.
   */
  shareClasses?: number
  /** Present only for curated names. */
  description?: string
  website?: string
}

export interface StockUniverseResponse {
  ok: boolean
  configured: boolean          // true when the live FMP universe is active
  source: 'fmp' | 'catalog' | 'sec'
  count: number
  entries: UniverseEntry[]
  /** How many entries carry an SEC earnings figure (D167). */
  peEnriched?: number
  /** False when the SEC could not be reached, so every P/E and yield is unknown. */
  secReached?: boolean
  /** The wider list only: how many of the SEC file's tickers were left out, and why. */
  leftOut?: Record<LeftOutReason, number>
  /** The wider list only: the exchanges it keeps. */
  listedOn?: readonly string[]
  /** The wider list only: the day `npm run sectors:build` last read each company's industry code. */
  sectorsBuiltOn?: string
  updatedAt: string
  error?: string
}

const MAX_UNIVERSE = 4000

interface FmpScreenerRow {
  symbol: string
  companyName: string | null
  marketCap: number | null
  sector: string | null
  industry: string | null
  beta: number | null
  price: number | null
  lastAnnualDividend: number | null
  exchangeShortName: string | null
  isEtf?: boolean
  isFund?: boolean
  isActivelyTrading?: boolean
}

const NO_PER_SHARE = {
  eps: null, epsBasis: null, dividendsPerShare: null, dividendState: 'unknown' as DividendState,
  perShareAsOf: null, shares: null, shareChange: null,
}

/**
 * Every entry's SEC per-share figures (D167) and cover-page share count (D170). Mutates in
 * place and never throws: an unreachable SEC leaves the figures unknown and the universe
 * intact. Returns how many carry an earnings figure.
 */
async function applyPerShare(entries: UniverseEntry[]): Promise<{ withEps: number; reached: boolean }> {
  const nonPayers = new Set(EQUITY_CATALOG.filter((e) => e.dividendYieldPct === null).map((e) => e.symbol))
  const { bySymbol, reached } = await fetchStockPerShare(entries.map((e) => e.symbol), nonPayers)
  let withEps = 0
  for (const entry of entries) {
    const ps = bySymbol.get(entry.symbol)
    if (!ps) continue
    entry.eps = ps.eps?.val ?? null
    entry.epsBasis = ps.eps?.basis ?? null
    entry.dividendsPerShare = ps.dps?.val ?? null
    entry.dividendState = ps.dividend
    entry.perShareAsOf = ps.asOf
    entry.shares = ps.shares
    entry.shareChange = ps.shareChange
    if (ps.eps) withEps++
  }
  return { withEps, reached }
}

function curatedEntry(symbol: string): UniverseEntry | undefined {
  const e = EQUITY_BY_SYMBOL[symbol.toUpperCase()]
  if (!e) return undefined
  return {
    symbol: e.symbol, name: e.name, sector: e.sector, industry: e.industry,
    // Filled from SEC filings by applyPerShare; the catalog's typed figures are never served.
    ...NO_PER_SHARE, exchange: null,
    description: e.description, website: e.website,
  }
}

/** The catalog, in its own order: pages sort by market cap against live prices. */
function catalogUniverse(): UniverseEntry[] {
  return EQUITY_CATALOG.map((e) => curatedEntry(e.symbol)!)
}

/**
 * A wider-list entry: the catalog's facts where it has the stock; otherwise the SEC's name
 * with the sector grouped from the company's own SEC industry code (D246) and the code's SEC
 * title as the industry. A record with no code reads 'other', stated as such on the page.
 */
function secEntry(l: SecListing): UniverseEntry {
  const curated = curatedEntry(l.symbol)
  return curated
    ? { ...curated, exchange: l.exchange, shareClasses: l.shareClasses }
    : {
        symbol: l.symbol, name: l.name,
        sector: sectorForCik(l.cik), industry: industryForCik(l.cik) ?? '—',
        ...NO_PER_SHARE, exchange: l.exchange, shareClasses: l.shareClasses,
      }
}

/**
 * The SEC's list in its own order, with every catalog stock on it: one the file left out (or
 * lists elsewhere) is added at the end, so the curated 79 are never missing from the wider list.
 */
function withCatalogInPlace(listings: readonly SecListing[]): UniverseEntry[] {
  const entries = listings.map(secEntry)
  const have = new Set(entries.map((e) => e.symbol))
  for (const e of EQUITY_CATALOG) if (!have.has(e.symbol.toUpperCase())) entries.push(curatedEntry(e.symbol)!)
  return entries
}

/** The catalog first, then the rest of the SEC's list: search shows a curated match before others. */
function withCatalogFirst(listings: readonly SecListing[]): UniverseEntry[] {
  const catalog = catalogUniverse()
  const have = new Set(catalog.map((e) => e.symbol))
  return [...catalog, ...listings.filter((l) => !have.has(l.symbol)).map(secEntry)]
}

/**
 * Convert one FMP screener row to a UniverseEntry, enriched with curated data. FMP's market cap
 * only screens out shells and orders the list; neither it, its price nor its beta is served.
 */
function toEntry(row: FmpScreenerRow): (UniverseEntry & { fmpCap: number }) | null {
  const symbol = row.symbol?.toUpperCase()
  if (!symbol || row.marketCap == null || row.marketCap <= 0) return null
  const curated = EQUITY_BY_SYMBOL[symbol]
  return {
    fmpCap: row.marketCap,
    symbol,
    name: curated?.name ?? row.companyName ?? symbol,
    sector: curated?.sector ?? mapSectorName(row.sector),
    industry: curated?.industry ?? row.industry ?? '—',
    ...NO_PER_SHARE,   // from SEC filings, by applyPerShare (D167, D170)
    exchange: row.exchangeShortName ?? null,
    description: curated?.description,
    website: curated?.website,
  }
}

async function fetchFmpUniverse(key: string): Promise<UniverseEntry[]> {
  // Active common stocks (no ETFs/funds), largest first. NOTE: FMP's screener /
  // constituent-list endpoints are PAID (402 on the free tier); this only
  // returns a broad universe on a paid plan. Free keys fall back to the curated
  // catalog. Exchanges/countries are left open so a paid plan's international
  // coverage flows through.
  const url =
    'https://financialmodelingprep.com/stable/company-screener' +
    `?limit=${MAX_UNIVERSE}&isEtf=false&isFund=false&isActivelyTrading=true&apikey=${key}`
  const res = await fetch(url, { headers: { Accept: 'application/json' }, next: { revalidate: 86_400 }, signal: AbortSignal.timeout(EXTERNAL_FETCH_TIMEOUT_MS) })
  if (!res.ok) throw new Error(`FMP screener ${res.status}${res.status === 402 ? ' (paid endpoint — the broad universe needs an FMP paid plan)' : ''}`)
  const rows = await res.json() as FmpScreenerRow[]
  if (!Array.isArray(rows) || rows.length === 0) throw new Error('FMP screener returned no rows')

  const seen = new Set<string>()
  const ranked: Array<UniverseEntry & { fmpCap: number }> = []
  for (const row of rows) {
    if (row.isEtf || row.isFund) continue
    const entry = toEntry(row)
    if (!entry || seen.has(entry.symbol)) continue
    seen.add(entry.symbol)
    ranked.push(entry)
  }
  ranked.sort((a, b) => b.fmpCap - a.fmpCap)
  const entries: UniverseEntry[] = ranked.map(({ fmpCap: _cap, ...e }) => e)
  // Ensure curated names are always present even if the screener omitted them.
  for (const e of EQUITY_CATALOG) {
    if (!seen.has(e.symbol.toUpperCase())) { entries.push(curatedEntry(e.symbol)!); seen.add(e.symbol.toUpperCase()) }
  }
  return entries
}

export async function GET(req: NextRequest) {
  const symbolParam = req.nextUrl.searchParams.get('symbol')?.trim().toUpperCase()
  const q = req.nextUrl.searchParams.get('q')?.trim().toLowerCase()
  const key = getProviderKey('fmp')

  // Search mode: the ten best matches over symbol+name of the whole universe (rankSearch).
  // With an FMP key that is the full screener list (day-cached — this filters
  // cached data, it does not re-download); keyless, or with FMP down, it is every
  // NYSE and Nasdaq stock the SEC names, the curated catalog first (T-450).
  if (q && !symbolParam) {
    let pool: UniverseEntry[] | null = null
    let source: 'fmp' | 'catalog' | 'sec' = 'catalog'
    if (key) {
      try { pool = await fetchFmpUniverse(key); source = 'fmp' }
      catch { /* the SEC's list below */ }
    }
    if (!pool) {
      // Keyless, or FMP down: every NYSE and Nasdaq stock the SEC names, the catalog first.
      const sec = await fetchSecListings()
      pool = sec.reached ? withCatalogFirst(sec.listings) : catalogUniverse()
      if (sec.reached) source = 'sec'
    }
    const entries = rankSearch(pool, q, 10)
    const { reached } = await applyPerShare(entries)
    return NextResponse.json({ ok: true, configured: !!key, source, count: entries.length, entries, secReached: reached, updatedAt: new Date().toISOString() } satisfies StockUniverseResponse)
  }

  // A few named stocks (portfolio income, Compare, peers): catalog facts for curated names, and
  // since D246 any other NYSE/Nasdaq listing resolves through the SEC's list — so a portfolio
  // holding outside the 79 gets its SEC figures too. A symbol neither knows is left out, as before.
  const symbolsParam = req.nextUrl.searchParams.get('symbols')
  if (symbolsParam && !symbolParam) {
    const wanted = [...new Set(symbolsParam.split(',').map((x) => x.trim().toUpperCase()).filter(Boolean))].slice(0, 100)
    const entries = wanted.map((s) => curatedEntry(s)).filter((e): e is UniverseEntry => !!e)
    if (entries.length < wanted.length) {
      const have = new Set(entries.map((e) => e.symbol))
      const sec = await fetchSecListings()
      if (sec.reached) {
        const bySymbol = new Map(sec.listings.map((l) => [l.symbol, l]))
        for (const s of wanted) {
          const listing = !have.has(s) && bySymbol.get(s)
          if (listing) entries.push(secEntry(listing))
        }
      }
    }
    const { reached } = await applyPerShare(entries)
    return NextResponse.json({ ok: true, configured: !!key, source: 'catalog', count: entries.length, entries, secReached: reached, updatedAt: new Date().toISOString() } satisfies StockUniverseResponse)
  }

  // Single-symbol lookup (detail page). Try curated first, then FMP profile.
  if (symbolParam) {
    const curated = curatedEntry(symbolParam)
    if (curated) {
      const { reached } = await applyPerShare([curated])
      return NextResponse.json({ ok: true, configured: !!key, source: 'catalog', count: 1, entries: [curated], secReached: reached, updatedAt: new Date().toISOString() } satisfies StockUniverseResponse)
    }
    if (key) {
      try {
        // FMP /stable profile — works on the free tier (single symbol).
        const res = await fetch(`https://financialmodelingprep.com/stable/profile?symbol=${encodeURIComponent(symbolParam)}&apikey=${key}`, {
          headers: { Accept: 'application/json' }, next: { revalidate: 86_400 }, signal: AbortSignal.timeout(EXTERNAL_FETCH_TIMEOUT_MS),
        })
        if (res.ok) {
          const rows = await res.json() as Array<{ symbol: string; companyName: string; sector: string; industry: string; marketCap: number; price: number; beta: number; lastDividend: number; exchange: string; website: string }>
          const p = rows[0]
          if (p) {
            const entry: UniverseEntry = {
              symbol: p.symbol.toUpperCase(), name: p.companyName ?? p.symbol,
              sector: mapSectorName(p.sector), industry: p.industry ?? '—',
              ...NO_PER_SHARE,
              exchange: p.exchange ?? null, website: p.website || undefined,
            }
            const { reached } = await applyPerShare([entry])
            return NextResponse.json({ ok: true, configured: true, source: 'fmp', count: 1, entries: [entry], secReached: reached, updatedAt: new Date().toISOString() } satisfies StockUniverseResponse)
          }
        }
      } catch { /* fall through to the SEC's list */ }
    }
    // Any NYSE or Nasdaq stock the SEC names resolves with no FMP key (T-450): its name and
    // exchange from the SEC's list, its SEC figures as for every stock, and no sector.
    const sec = await fetchSecListings()
    const listing = sec.listings.find((l) => l.symbol === symbolParam)
    if (listing) {
      const entry = secEntry(listing)
      const { reached } = await applyPerShare([entry])
      return NextResponse.json({ ok: true, configured: !!key, source: 'sec', count: 1, entries: [entry], secReached: reached, updatedAt: new Date().toISOString() } satisfies StockUniverseResponse)
    }
    return NextResponse.json({ ok: false, configured: !!key, source: 'catalog', count: 0, entries: [], updatedAt: new Date().toISOString(), error: `Unknown symbol ${symbolParam}` }, { status: 404 })
  }

  // The wider list (T-450): every NYSE and Nasdaq common stock the SEC names.
  if (req.nextUrl.searchParams.get('list') === 'sec') {
    const sec = await fetchSecListings()
    if (!sec.reached) {
      return NextResponse.json({
        ok: false, configured: !!key, source: 'sec', count: 0, entries: [], listedOn: LISTED_EXCHANGES,
        updatedAt: new Date().toISOString(), error: sec.error ?? 'The SEC’s list could not be read',
      } satisfies StockUniverseResponse, { status: 502 })
    }
    const entries = withCatalogInPlace(sec.listings)
    const { withEps, reached } = await applyPerShare(entries)
    return NextResponse.json({
      ok: true, configured: !!key, source: 'sec', count: entries.length, entries, peEnriched: withEps, secReached: reached,
      leftOut: sec.leftOut, listedOn: LISTED_EXCHANGES, sectorsBuiltOn: STOCK_SECTORS_BUILT_ON, updatedAt: new Date().toISOString(),
    } satisfies StockUniverseResponse)
  }

  // Full universe.
  if (!key) {
    const entries = catalogUniverse()
    const { withEps, reached } = await applyPerShare(entries)
    return NextResponse.json({ ok: true, configured: false, source: 'catalog', count: entries.length, entries, peEnriched: withEps, secReached: reached, updatedAt: new Date().toISOString() } satisfies StockUniverseResponse)
  }
  try {
    const entries = await fetchFmpUniverse(key)
    // applyPerShare never throws: a SEC hiccup costs the P/E and yield columns, not the universe.
    const { withEps, reached } = await applyPerShare(entries)
    return NextResponse.json({ ok: true, configured: true, source: 'fmp', count: entries.length, entries, peEnriched: withEps, secReached: reached, updatedAt: new Date().toISOString() } satisfies StockUniverseResponse)
  } catch (e) {
    const entries = catalogUniverse()
    const { withEps, reached } = await applyPerShare(entries)
    return NextResponse.json({
      ok: true, configured: false, source: 'catalog', count: entries.length, entries, peEnriched: withEps, secReached: reached,
      updatedAt: new Date().toISOString(), error: e instanceof Error ? e.message : 'FMP universe unavailable',
    } satisfies StockUniverseResponse)
  }
}
