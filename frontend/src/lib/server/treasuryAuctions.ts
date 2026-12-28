import 'server-only'
import {
  parseAuctionedRecord,
  parseUpcomingRecord,
  type TreasuryAuctionResult,
  type TreasuryAuctionsData,
  type TreasuryUpcomingAuction,
} from '@/lib/data/treasuryAuctions'
import { EXTERNAL_FETCH_TIMEOUT_MS } from '@/lib/server/fetchBudget'

// Collector for /live-data/treasury-auctions (T-486, D254): recent auction
// results and upcoming auctions from the TreasuryDirect securities Web API
// (TA_WS, Bureau of the Fiscal Service — keyless). The Fiscal Service Web API
// terms ask that the source be named and allow access to be limited, so the
// route caches and every surface cites the Fiscal Service; the full reading is
// the treasurydirect.gov entry in lib/server/sourceTerms.ts (seeded,
// 2026-12-22). The savings-bond rates are deliberately NOT fetched here — they
// are page text under the site's general terms, hand-kept in
// lib/data/savingsBondRates.ts.

export const TA_WS_BASE = 'https://www.treasurydirect.gov/TA_WS/securities'
export const TREASURY_AUCTIONS_REVALIDATE_SECONDS = 3600

/**
 * 45 days reaches the latest auction of every regular kind — bills run weekly,
 * notes, bonds, TIPS and FRNs monthly to quarterly — in one typeless request.
 */
export const AUCTIONED_DAYS = 45

export function auctionedUrl(days: number = AUCTIONED_DAYS): string {
  return `${TA_WS_BASE}/auctioned?format=json&days=${days}`
}

export function upcomingUrl(): string {
  return `${TA_WS_BASE}/upcoming?format=json`
}

const HEADERS = { 'User-Agent': 'Mozilla/5.0 (compatible; FinanceNow/1.0)', Accept: 'application/json' }

async function fetchRecords(url: string, fetchImpl: typeof fetch): Promise<unknown[]> {
  const res = await fetchImpl(url, {
    headers: HEADERS,
    next: { revalidate: TREASURY_AUCTIONS_REVALIDATE_SECONDS },
    signal: AbortSignal.timeout(EXTERNAL_FETCH_TIMEOUT_MS),
  })
  if (!res.ok) throw new Error(`HTTP ${res.status}`)
  const body = await res.json()
  if (!Array.isArray(body)) throw new Error('TreasuryDirect answered with no record list')
  return body
}

function reasonOf(r: PromiseRejectedResult): string {
  return r.reason instanceof Error ? r.reason.message : String(r.reason)
}

export async function collectTreasuryAuctions(
  fetchImpl: typeof fetch = fetch,
  now: Date = new Date(),
): Promise<TreasuryAuctionsData> {
  // The two legs are independent: a refused results read never takes the
  // upcoming calendar down, and the reverse (house rule on multi-fetch).
  const [auctioned, upcoming] = await Promise.allSettled([
    fetchRecords(auctionedUrl(), fetchImpl),
    fetchRecords(upcomingUrl(), fetchImpl),
  ])

  let skipped = 0
  const results: TreasuryAuctionResult[] = []
  if (auctioned.status === 'fulfilled') {
    for (const raw of auctioned.value) {
      const parsed = parseAuctionedRecord(raw as Record<string, unknown>)
      if (parsed) results.push(parsed)
      else skipped += 1
    }
    // Newest auction first; a record with no date sorts last.
    results.sort((a, b) => (b.auctionDate ?? '').localeCompare(a.auctionDate ?? ''))
  }

  const upcomingParsed: TreasuryUpcomingAuction[] = []
  if (upcoming.status === 'fulfilled') {
    for (const raw of upcoming.value) {
      const parsed = parseUpcomingRecord(raw as Record<string, unknown>)
      if (parsed) upcomingParsed.push(parsed)
      else skipped += 1
    }
    // Soonest auction first; a record with no date sorts last.
    upcomingParsed.sort((a, b) => (a.auctionDate ?? '9999').localeCompare(b.auctionDate ?? '9999'))
  }

  return {
    ok: auctioned.status === 'fulfilled' || upcoming.status === 'fulfilled',
    results,
    resultsError: auctioned.status === 'rejected' ? reasonOf(auctioned) : null,
    upcoming: upcomingParsed,
    upcomingError: upcoming.status === 'rejected' ? reasonOf(upcoming) : null,
    skipped,
    updatedAt: now.toISOString(),
  }
}
