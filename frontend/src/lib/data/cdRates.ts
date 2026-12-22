// FDIC national average CD rates — hand-kept (T-486, D254, 2026-12-22).
//
// Copied by hand from the FDIC's monthly "National Rates and Rate Caps"
// publication, which it posts every third Monday from prior-month-end data.
// NOTHING here is fetched by software: the publication is an HTML table with
// no machine-readable form, and its figures are the FDIC's own calculation
// over licensed inputs — its source line is reproduced verbatim below and
// every surface showing a figure carries it (a condition on the fdic.gov
// entry in lib/server/sourceTerms.ts; counsel question in brief A18).
//
// These are NATIONAL AVERAGES across banks (the FDIC averages the $10,000 and
// $100,000 product tiers), not offers: actual bank and brokered CD rates
// usually sit well above them. The ladder planner says so and takes a typed
// rate from the user's own bank or broker in their place.

export const CD_RATES_AS_OF = '2026-12-21' // the publication's own as-of date
export const CD_RATES_STALE_AFTER_DAYS = 45 // a monthly publication; fires if one is missed

export const CD_RATES_URL = 'https://www.fdic.gov/national-rates-and-rate-caps'

/** Reproduced verbatim from the publication — shown beside every figure. */
export const CD_RATES_SOURCE_LINE =
  'Source: S&P Capital IQ Pro; SNL Financial Data. Calculations: FDIC.'

export interface CdNationalRate {
  months: number
  /** The FDIC's national average deposit rate for the term, percent. */
  nationalDepositRatePct: number
}

export const CD_NATIONAL_RATES: readonly CdNationalRate[] = [
  { months: 1, nationalDepositRatePct: 0.23 },
  { months: 3, nationalDepositRatePct: 1.13 },
  { months: 6, nationalDepositRatePct: 1.4 },
  { months: 12, nationalDepositRatePct: 1.84 },
  { months: 24, nationalDepositRatePct: 1.64 },
  { months: 36, nationalDepositRatePct: 1.47 },
  { months: 48, nationalDepositRatePct: 1.39 },
  { months: 60, nationalDepositRatePct: 1.49 },
] as const

/**
 * The published average for an exact term, or null. Never interpolated: a
 * figure between two published averages would be this app's invention wearing
 * the FDIC's name.
 */
export function cdNationalRateForMonths(months: number): CdNationalRate | null {
  return CD_NATIONAL_RATES.find((r) => r.months === months) ?? null
}

export function cdRatesAgeDays(now: Date = new Date()): number {
  const asOf = new Date(`${CD_RATES_AS_OF}T00:00:00Z`)
  return Math.floor((now.getTime() - asOf.getTime()) / 86_400_000)
}

export function cdRatesAreStale(now: Date = new Date()): boolean {
  return cdRatesAgeDays(now) > CD_RATES_STALE_AFTER_DAYS
}

export function getCdRatesProvenance(now: Date = new Date()): {
  source: string
  verifiedAt: string
  ageDays: number
  stale: boolean
  confidence: 'high' | 'medium' | 'low'
} {
  return {
    source: 'FDIC National Rates and Rate Caps (monthly), copied by hand',
    verifiedAt: CD_RATES_AS_OF,
    ageDays: cdRatesAgeDays(now),
    stale: cdRatesAreStale(now),
    confidence: 'high',
  }
}
