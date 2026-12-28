// Outstanding individual Treasuries — pure, client-safe (D258, 2026-12-24).
//
// Turns the TreasuryDirect securities search feed (one record per AUCTION,
// reopenings included — fetched by lib/server/treasurySecurities.ts) into one
// row per outstanding SECURITY, for the ladder builder choosing individual
// bonds. The rules, each tested:
//   - Records group by CUSIP; a reopened bond's auctions collapse into one row.
//   - The figures shown are the LATEST COMPLETED auction's — one whose close
//     date is on or before `now` and that carries its kind's result figure
//     (auctionYieldFigure's vocabulary travels with every number). A security
//     announced but not yet auctioned keeps its row, marked, with no figure.
//   - A matured security is dropped even if the feed serves it — the collector
//     asks for maturities from today on, but an "outstanding" list must not
//     depend on the request being honoured.
// Every figure is served as the auction set it, never computed here.

import {
  auctionYieldFigure,
  type TreasuryAuctionResult,
  type TreasuryKind,
} from './treasuryAuctions'

export interface OutstandingTreasury {
  kind: TreasuryKind
  cusip: string
  term: string
  description: string
  /** The coupon, percent. Bills and FRNs carry none. */
  couponPct: number | null
  maturityDate: string
  /** The security's first issue day across the auctions the feed carries. */
  firstIssueDate: string | null
  /** How many auctions (original + reopenings) the feed carries for it. */
  auctions: number
  /**
   * The latest completed auction — its figures are what that auction set on
   * its own day, never today's market yield. Null while only announced.
   */
  lastAuction: TreasuryAuctionResult | null
}

export interface TreasurySecuritiesData {
  ok: boolean
  securities: OutstandingTreasury[]
  /** Why the list is empty, in the failure's own words; null when it answered. */
  error: string | null
  /** Records the feed served that the parser could not place. */
  skipped: number
  updatedAt: string
}

/**
 * One row per outstanding security from the feed's per-auction records.
 * Sorted soonest maturity first (the ladder question is "money back when?"),
 * CUSIP as the tie-break so the order is stable.
 */
export function dedupeOutstanding(
  records: TreasuryAuctionResult[],
  now: Date,
): OutstandingTreasury[] {
  const today = now.toISOString().slice(0, 10)
  const byCusip = new Map<string, TreasuryAuctionResult[]>()
  for (const r of records) {
    const list = byCusip.get(r.cusip)
    if (list) list.push(r)
    else byCusip.set(r.cusip, [r])
  }

  const out: OutstandingTreasury[] = []
  for (const list of byCusip.values()) {
    const maturity = list.find((r) => r.maturityDate !== null)?.maturityDate ?? null
    if (maturity === null || maturity < today) continue

    const resulted = list
      .filter(
        (r) =>
          r.auctionDate !== null && r.auctionDate <= today && auctionYieldFigure(r) !== null,
      )
      .sort((a, b) => (a.auctionDate ?? '').localeCompare(b.auctionDate ?? ''))
    const last = resulted.length > 0 ? resulted[resulted.length - 1] : null
    const named = last ?? list[0]
    const issueDates = list
      .map((r) => r.issueDate)
      .filter((d): d is string => d !== null)
      .sort()

    out.push({
      kind: named.kind,
      cusip: named.cusip,
      term: named.term,
      description: named.description,
      couponPct: list.find((r) => r.couponPct !== null)?.couponPct ?? null,
      maturityDate: maturity,
      firstIssueDate: issueDates[0] ?? null,
      auctions: list.length,
      lastAuction: last,
    })
  }

  out.sort(
    (a, b) => a.maturityDate.localeCompare(b.maturityDate) || a.cusip.localeCompare(b.cusip),
  )
  return out
}

/** Whole years until the maturity date, by calendar day, floored at 0. */
export function yearsToMaturity(maturityDate: string, now: Date): number {
  const ms = Date.parse(`${maturityDate}T00:00:00Z`) - now.getTime()
  return Math.max(0, ms / (365.25 * 86_400_000))
}
