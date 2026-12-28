import 'server-only'
import { parseAuctionedRecord } from '@/lib/data/treasuryAuctions'
import { dedupeOutstanding, type TreasurySecuritiesData } from '@/lib/data/treasurySecurities'
import { TA_WS_BASE } from '@/lib/server/treasuryAuctions'

// Collector for /live-data/treasury-securities (D258): every outstanding
// Treasury from the TreasuryDirect securities Web API's search endpoint
// (TA_WS, Bureau of the Fiscal Service — keyless, the same registered source
// as the auctions route; sourceTerms.ts). One request lists every auction of
// every security maturing from today on; the pure layer collapses it to one
// row per security.
//
// ⚠ The full feed runs ~6 MB (measured 2026-12-24: 899 records, 471
// securities), past Next's 2 MB data-cache entry limit, so the request is
// cache: 'no-store' and the hour of reuse lives in this module's memo. A
// failed read is never memoized — the next request retries.

export const TREASURY_SECURITIES_TTL_MS = 60 * 60 * 1000

/** The feed is ~6 MB — give the download more room than the default budget. */
export const TREASURY_SECURITIES_TIMEOUT_MS = 30_000

/**
 * No Treasury runs longer than 30 years, so maturities past now + 40 years is
 * every outstanding security with room to spare.
 */
export function outstandingUrl(now: Date): string {
  const start = now.toISOString().slice(0, 10)
  const end = `${now.getUTCFullYear() + 40}-12-31`
  return `${TA_WS_BASE}/search?format=json&startDate=${start}&endDate=${end}&dateFieldName=maturityDate`
}

const HEADERS = { 'User-Agent': 'Mozilla/5.0 (compatible; FinanceNow/1.0)', Accept: 'application/json' }

let memo: { data: TreasurySecuritiesData; at: number } | null = null

/** Test hook: forget the memoized reading. */
export function clearTreasurySecuritiesMemo(): void {
  memo = null
}

export async function collectOutstandingTreasuries(
  fetchImpl: typeof fetch = fetch,
  now: Date = new Date(),
): Promise<TreasurySecuritiesData> {
  if (memo && now.getTime() - memo.at < TREASURY_SECURITIES_TTL_MS) return memo.data

  try {
    const res = await fetchImpl(outstandingUrl(now), {
      headers: HEADERS,
      cache: 'no-store',
      signal: AbortSignal.timeout(TREASURY_SECURITIES_TIMEOUT_MS),
    })
    if (!res.ok) throw new Error(`HTTP ${res.status}`)
    const body = await res.json()
    if (!Array.isArray(body)) throw new Error('TreasuryDirect answered with no record list')

    let skipped = 0
    const parsed = []
    for (const raw of body) {
      const record = parseAuctionedRecord(raw as Record<string, unknown>)
      if (record) parsed.push(record)
      else skipped += 1
    }

    const data: TreasurySecuritiesData = {
      ok: true,
      securities: dedupeOutstanding(parsed, now),
      error: null,
      skipped,
      updatedAt: now.toISOString(),
    }
    memo = { data, at: now.getTime() }
    return data
  } catch (err) {
    return {
      ok: false,
      securities: [],
      error: err instanceof Error ? err.message : String(err),
      skipped: 0,
      updatedAt: now.toISOString(),
    }
  }
}
