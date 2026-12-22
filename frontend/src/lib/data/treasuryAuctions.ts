// Treasury auction data — pure, client-safe (T-486, D254, 2026-12-22).
//
// Parses the TreasuryDirect securities Web API's records (TA_WS, Bureau of the
// Fiscal Service — keyless, fetched by lib/server/treasuryAuctions.ts under the
// Fiscal Service Web API terms; see the treasurydirect.gov entry in
// lib/server/sourceTerms.ts). Every figure is served as the auction set it,
// never computed here, and a record the parser cannot place is skipped and
// counted, never guessed.
//
// What each kind's auction states, in its own vocabulary (the field names are
// the API's):
//   Bill        highRate (a discount rate) + investmentRate (its coupon-
//               equivalent — the figure comparable to a yield)
//   Note / Bond highYield (the stop-out yield) + interestRate (the coupon)
//   TIPS        highYield is a REAL yield (on top of CPI) — label it so
//   FRN         highDiscountMargin + spread, over the 13-week bill rate
//   CMB         a Bill whose record says cashManagementBill: 'Yes'

export const TREASURY_KINDS = ['Bill', 'Note', 'Bond', 'TIPS', 'FRN', 'CMB'] as const
export type TreasuryKind = (typeof TREASURY_KINDS)[number]

export interface TreasuryAuctionResult {
  kind: TreasuryKind
  cusip: string
  term: string
  description: string
  /** The day competitive bidding closed — the auction day. YYYY-MM-DD. */
  auctionDate: string | null
  issueDate: string | null
  maturityDate: string | null
  reopening: boolean
  /** Note/Bond/TIPS stop-out yield, percent. For TIPS this is a REAL yield. */
  highYieldPct: number | null
  /** Note/Bond/TIPS coupon, percent. */
  couponPct: number | null
  /** Bill high discount rate, percent. */
  highDiscountRatePct: number | null
  /** Bill investment rate (coupon-equivalent), percent. */
  investmentRatePct: number | null
  /** FRN high discount margin, percent. */
  discountMarginPct: number | null
  /** FRN spread over the index rate, percent. */
  spreadPct: number | null
  bidToCover: number | null
}

export interface TreasuryUpcomingAuction {
  kind: TreasuryKind
  cusip: string | null
  term: string
  description: string
  announcementDate: string | null
  /** The day competitive bidding closes. */
  auctionDate: string | null
  issueDate: string | null
  maturityDate: string | null
  offeringAmountUsd: number | null
  reopening: boolean
  /** The minimum bid the Treasury accepts (USD, 100 as published). */
  minBidUsd: number | null
}

export interface TreasuryAuctionsData {
  ok: boolean
  results: TreasuryAuctionResult[]
  /** Why the results leg is empty, in the failure's own words; null when it answered. */
  resultsError: string | null
  upcoming: TreasuryUpcomingAuction[]
  upcomingError: string | null
  /** Records either leg served that the parser could not place. */
  skipped: number
  updatedAt: string
}

type Raw = Record<string, unknown>

function str(v: unknown): string | null {
  if (typeof v !== 'string') return null
  const s = v.trim()
  return s === '' ? null : s
}

function num(v: unknown): number | null {
  const s = str(v)
  if (s === null) return null
  const n = Number(s.replace(/,/g, ''))
  return Number.isFinite(n) ? n : null
}

/** '2026-12-22T00:00:00' → '2026-12-22'; anything else null. */
function dateOnly(v: unknown): string | null {
  const s = str(v)
  if (s === null) return null
  const m = /^(\d{4}-\d{2}-\d{2})/.exec(s)
  return m ? m[1] : null
}

/**
 * The record's kind. TA_WS files TIPS and FRNs with securityType 'Note' but a
 * `type` of their own, and marks cash-management bills with a flag — so `type`
 * decides, with the CMB flag on top. Unknown kinds return null and the record
 * is skipped, never guessed.
 */
export function treasuryKindOf(raw: Raw): TreasuryKind | null {
  if (str(raw.cashManagementBill) === 'Yes') return 'CMB'
  const t = str(raw.type)
  return TREASURY_KINDS.includes(t as TreasuryKind) ? (t as TreasuryKind) : null
}

export function parseAuctionedRecord(raw: Raw): TreasuryAuctionResult | null {
  const kind = treasuryKindOf(raw)
  const cusip = str(raw.cusip)
  if (kind === null || cusip === null) return null
  return {
    kind,
    cusip,
    term: str(raw.securityTerm) ?? '',
    description: str(raw.securityDescription) ?? '',
    auctionDate: dateOnly(raw.competitiveAuctionCloseDate),
    issueDate: dateOnly(raw.issueDate),
    maturityDate: dateOnly(raw.maturityDate),
    reopening: str(raw.reopening) === 'Yes',
    highYieldPct: num(raw.highYield),
    couponPct: num(raw.interestRate),
    highDiscountRatePct: num(raw.highRate),
    investmentRatePct: num(raw.investmentRate),
    discountMarginPct: num(raw.highDiscountMargin),
    spreadPct: num(raw.spread),
    bidToCover: num(raw.bidToCoverRatio),
  }
}

export function parseUpcomingRecord(raw: Raw): TreasuryUpcomingAuction | null {
  const kind = treasuryKindOf(raw)
  if (kind === null) return null
  const description = str(raw.securityDescription) ?? ''
  const term = str(raw.securityTerm) ?? ''
  if (description === '' && term === '') return null
  return {
    kind,
    cusip: str(raw.cusip),
    term,
    description,
    announcementDate: dateOnly(raw.announcementDate),
    auctionDate: dateOnly(raw.competitiveAuctionCloseDate),
    issueDate: dateOnly(raw.issueDate),
    maturityDate: dateOnly(raw.maturityDate),
    offeringAmountUsd: num(raw.offeringAmount),
    reopening: str(raw.reopening) === 'Yes',
    minBidUsd: num(raw.minimumToBidAmount),
  }
}

/**
 * The one figure a reader can compare across kinds, named for what it is.
 * A TIPS yield is a real yield and an FRN's figure is a margin, so the label
 * travels with the number — rendering the figure without it misstates it.
 */
export function auctionYieldFigure(
  r: TreasuryAuctionResult,
): { label: string; valuePct: number } | null {
  switch (r.kind) {
    case 'Bill':
    case 'CMB':
      return r.investmentRatePct === null
        ? null
        : { label: 'Investment rate (coupon-equivalent)', valuePct: r.investmentRatePct }
    case 'Note':
    case 'Bond':
      return r.highYieldPct === null ? null : { label: 'High yield', valuePct: r.highYieldPct }
    case 'TIPS':
      return r.highYieldPct === null
        ? null
        : { label: 'High yield (real, on top of inflation)', valuePct: r.highYieldPct }
    case 'FRN':
      return r.discountMarginPct === null
        ? null
        : { label: 'High discount margin', valuePct: r.discountMarginPct }
  }
}
