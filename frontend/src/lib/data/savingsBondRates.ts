// US savings-bond rates and purchase rules — hand-kept (T-486, D254, 2026-12-22).
//
// Copied by hand from TreasuryDirect's own pages (cited below), the fedDecisions
// pattern: NOTHING here is fetched by software. TreasuryDirect's general site
// terms allow viewing and downloading for personal use and ask not to assume
// public domain, so the facts are copied with the Bureau cited rather than
// scraped (see the treasurydirect.gov entry in lib/server/sourceTerms.ts).
//
// Savings-bond rates reset each 1 May and 1 November. The staleness window is
// set to fire shortly BEFORE the next reset (2027-05-01), so the table is
// re-read when the Treasury announces the new rates, not after readers have
// been shown a lapsed one.
//
// Savings bonds are PURCHASE-ONLY instruments: they do not trade, have no
// market price, and every surface showing them says so.

export const SAVINGS_BOND_RATES_LAST_VERIFIED = '2026-12-22'
export const SAVINGS_BOND_RATES_STALE_AFTER_DAYS = 125 // fires 2027-04-26, before the 1 May reset

/** The issue window these rates apply to, as TreasuryDirect states it. */
export const SAVINGS_BOND_RATE_PERIOD = {
  from: '2026-11-01',
  through: '2027-04-30',
  label: 'For bonds issued November 1, 2026 to April 30, 2027',
} as const

export const I_BOND = {
  /** The composite (combined fixed + inflation) rate, percent, for the period above. */
  compositeRatePct: 5.51,
  /** The fixed component, which stays with the bond for its life. */
  fixedRatePct: 1.4,
  note: 'The composite rate combines a fixed rate, set for the life of the bond, with an inflation rate that resets every six months.',
} as const

export const EE_BOND = {
  ratePct: 2.9,
  /** The Treasury guarantees an EE bond doubles in value at this age. */
  doublingGuaranteeYears: 20,
  note: 'EE bonds earn a fixed rate, and the Treasury guarantees one doubles in value at 20 years — a one-time adjustment makes up any shortfall then.',
} as const

export const SAVINGS_BOND_RULES = {
  /** Per Social Security Number (or EIN), per calendar year, per series. */
  electronicLimitPerYearUsd: 10_000,
  minimumPurchaseUsd: 25,
  /** Paper bonds ended; savings bonds are electronic-only since this date. */
  electronicOnlySince: '2025-01-01',
  /** Both series: cashing before this age is not allowed at all. */
  minimumHoldingMonths: 12,
  /** Both series: cashing before this age forfeits the last three months' interest. */
  earlyRedemptionPenaltyBeforeYears: 5,
} as const

export const SAVINGS_BOND_SOURCES = [
  { name: 'TreasuryDirect — I bonds', url: 'https://www.treasurydirect.gov/savings-bonds/i-bonds/' },
  { name: 'TreasuryDirect — EE bonds', url: 'https://www.treasurydirect.gov/savings-bonds/ee-bonds/' },
] as const

export function savingsBondRatesAgeDays(now: Date = new Date()): number {
  const verified = new Date(`${SAVINGS_BOND_RATES_LAST_VERIFIED}T00:00:00Z`)
  return Math.floor((now.getTime() - verified.getTime()) / 86_400_000)
}

export function savingsBondRatesAreStale(now: Date = new Date()): boolean {
  return savingsBondRatesAgeDays(now) > SAVINGS_BOND_RATES_STALE_AFTER_DAYS
}

export function getSavingsBondProvenance(now: Date = new Date()): {
  source: string
  verifiedAt: string
  ageDays: number
  stale: boolean
  confidence: 'high' | 'medium' | 'low'
} {
  return {
    source: 'TreasuryDirect (Bureau of the Fiscal Service), copied by hand',
    verifiedAt: SAVINGS_BOND_RATES_LAST_VERIFIED,
    ageDays: savingsBondRatesAgeDays(now),
    stale: savingsBondRatesAreStale(now),
    confidence: 'high',
  }
}
