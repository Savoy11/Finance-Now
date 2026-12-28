import { describe, expect, it } from 'vitest'
import fixture from './fixtures/treasuryAuctions-2026-12-22.json'
import {
  auctionYieldFigure,
  parseAuctionedRecord,
  parseUpcomingRecord,
  treasuryKindOf,
  type TreasuryAuctionResult,
} from '@/lib/data/treasuryAuctions'
import { collectTreasuryAuctions } from '@/lib/server/treasuryAuctions'
import {
  CD_NATIONAL_RATES,
  CD_RATES_AS_OF,
  CD_RATES_SOURCE_LINE,
  CD_RATES_STALE_AFTER_DAYS,
  cdNationalRateForMonths,
  getCdRatesProvenance,
} from '@/lib/data/cdRates'
import {
  EE_BOND,
  getSavingsBondProvenance,
  I_BOND,
  SAVINGS_BOND_RATE_PERIOD,
  SAVINGS_BOND_RATES_LAST_VERIFIED,
  SAVINGS_BOND_RATES_STALE_AFTER_DAYS,
  SAVINGS_BOND_RULES,
} from '@/lib/data/savingsBondRates'

type Raw = Record<string, unknown>
const auctioned = fixture.auctioned as Raw[]
const upcoming = fixture.upcoming as Raw[]

function recordOfKind(kind: string): Raw {
  const r = auctioned.find((rec) => rec.type === kind)
  if (!r) throw new Error(`fixture has no ${kind} record`)
  return r
}

describe('parseAuctionedRecord (dated real-feed fixture, 2026-12-22)', () => {
  it('reads a Bill: discount rate and coupon-equivalent, no yield', () => {
    const bill = parseAuctionedRecord(recordOfKind('Bill'))!
    expect(bill.kind).toBe('Bill')
    expect(bill.highDiscountRatePct).toBe(4.22)
    expect(bill.investmentRatePct).toBe(4.3)
    expect(bill.highYieldPct).toBeNull() // the feed sends '' here — never 0
    expect(bill.auctionDate).toBe('2026-12-22')
    expect(bill.maturityDate).toBe('2027-02-04')
  })

  it('reads a Note: stop-out yield, coupon and bid-to-cover', () => {
    const note = parseAuctionedRecord(recordOfKind('Note'))!
    expect(note.kind).toBe('Note')
    expect(note.highYieldPct).toBe(4.977)
    expect(note.couponPct).toBe(5)
    expect(note.bidToCover).toBe(2.64)
    expect(note.auctionDate).toBe('2026-12-08')
    expect(note.reopening).toBe(true)
  })

  it('files TIPS and FRN by their own type, not securityType "Note"', () => {
    const tips = parseAuctionedRecord(recordOfKind('TIPS'))!
    expect(tips.kind).toBe('TIPS')
    expect(tips.highYieldPct).toBe(2.903)
    const frn = parseAuctionedRecord(recordOfKind('FRN'))!
    expect(frn.kind).toBe('FRN')
    expect(frn.discountMarginPct).toBe(0.05)
    expect(frn.spreadPct).toBe(0.038)
  })

  it('files a cash-management bill as CMB whatever its type says', () => {
    const cmb = parseAuctionedRecord({ ...recordOfKind('Bill'), cashManagementBill: 'Yes' })!
    expect(cmb.kind).toBe('CMB')
  })

  it('skips a record with an unknown kind or no CUSIP rather than guessing', () => {
    expect(parseAuctionedRecord({ ...recordOfKind('Bill'), type: 'Consol' })).toBeNull()
    expect(parseAuctionedRecord({ ...recordOfKind('Bill'), cusip: '' })).toBeNull()
    expect(treasuryKindOf({ type: 'Consol' })).toBeNull()
  })
})

describe('auctionYieldFigure', () => {
  const by = (kind: string) => parseAuctionedRecord(recordOfKind(kind))!

  it('names each figure for what it is', () => {
    expect(auctionYieldFigure(by('Bill'))).toEqual({
      label: 'Investment rate (coupon-equivalent)',
      valuePct: 4.3,
    })
    expect(auctionYieldFigure(by('Note'))!.label).toBe('High yield')
    expect(auctionYieldFigure(by('TIPS'))!.label).toContain('real')
    expect(auctionYieldFigure(by('FRN'))!.label).toContain('margin')
  })

  it('returns null, never 0, when the figure is absent', () => {
    const r: TreasuryAuctionResult = { ...by('Note'), highYieldPct: null }
    expect(auctionYieldFigure(r)).toBeNull()
  })
})

describe('parseUpcomingRecord', () => {
  it('reads the calendar fields and the Treasury minimum bid', () => {
    const first = parseUpcomingRecord(upcoming[0])!
    expect(first.auctionDate).toMatch(/^\d{4}-\d{2}-\d{2}$/)
    expect(first.minBidUsd).toBe(100)
    expect(typeof first.offeringAmountUsd).toBe('number')
  })

  it('keeps every fixture record or counts it, never half-parses', () => {
    for (const raw of upcoming) {
      const parsed = parseUpcomingRecord(raw)
      expect(parsed === null || parsed.kind.length > 0).toBe(true)
    }
  })
})

describe('collectTreasuryAuctions', () => {
  const okResponse = (body: unknown) =>
    ({ ok: true, json: async () => body }) as unknown as Response

  it('serves both legs and sorts results newest-auction-first', async () => {
    const fetchImpl = (async (url: RequestInfo | URL) =>
      String(url).includes('/auctioned')
        ? okResponse(auctioned)
        : okResponse(upcoming)) as typeof fetch
    const data = await collectTreasuryAuctions(fetchImpl, new Date('2026-12-22T12:00:00Z'))
    expect(data.ok).toBe(true)
    expect(data.results.length).toBeGreaterThanOrEqual(4)
    const dates = data.results.map((r) => r.auctionDate ?? '')
    expect([...dates].sort().reverse()).toEqual(dates)
    expect(data.resultsError).toBeNull()
    expect(data.upcomingError).toBeNull()
  })

  it('keeps one leg standing when the other fails, with the failure in its own words', async () => {
    const fetchImpl = (async (url: RequestInfo | URL) => {
      if (String(url).includes('/auctioned')) throw new Error('HTTP 503')
      return okResponse(upcoming)
    }) as typeof fetch
    const data = await collectTreasuryAuctions(fetchImpl)
    expect(data.ok).toBe(true)
    expect(data.results).toEqual([])
    expect(data.resultsError).toBe('HTTP 503')
    expect(data.upcoming.length).toBeGreaterThan(0)
  })

  it('treats a non-list answer as that leg failing, and counts skipped records', async () => {
    const fetchImpl = (async (url: RequestInfo | URL) =>
      String(url).includes('/auctioned')
        ? okResponse({ error: 'nope' })
        : okResponse([...upcoming, { type: 'Consol' }])) as typeof fetch
    const data = await collectTreasuryAuctions(fetchImpl)
    expect(data.resultsError).toContain('no record list')
    expect(data.skipped).toBeGreaterThanOrEqual(1)
  })
})

describe('savings-bond rates (hand-kept, verified 2026-12-22)', () => {
  it('carries the published figures for the stated period', () => {
    expect(I_BOND.compositeRatePct).toBe(5.51)
    expect(I_BOND.fixedRatePct).toBe(1.4)
    expect(EE_BOND.ratePct).toBe(2.9)
    expect(SAVINGS_BOND_RATE_PERIOD.from).toBe('2026-11-01')
    expect(SAVINGS_BOND_RULES.electronicLimitPerYearUsd).toBe(10_000)
    expect(SAVINGS_BOND_RULES.minimumPurchaseUsd).toBe(25)
    expect(SAVINGS_BOND_RULES.minimumHoldingMonths).toBe(12)
    expect(SAVINGS_BOND_RULES.earlyRedemptionPenaltyBeforeYears).toBe(5)
  })

  it('goes stale BEFORE the next 1 May rate reset, never after', () => {
    const verified = new Date(`${SAVINGS_BOND_RATES_LAST_VERIFIED}T00:00:00Z`)
    const fires = new Date(verified.getTime() + SAVINGS_BOND_RATES_STALE_AFTER_DAYS * 86_400_000)
    const periodEnds = new Date(`${SAVINGS_BOND_RATE_PERIOD.through}T00:00:00Z`)
    expect(fires.getTime()).toBeLessThanOrEqual(periodEnds.getTime())
  })

  it('reports provenance with an injectable clock', () => {
    const fresh = getSavingsBondProvenance(new Date('2026-12-23T00:00:00Z'))
    expect(fresh.stale).toBe(false)
    expect(fresh.ageDays).toBe(1)
    const lapsed = getSavingsBondProvenance(new Date('2027-05-02T00:00:00Z'))
    expect(lapsed.stale).toBe(true)
  })
})

describe('FDIC CD national rates (hand-kept, publication of 2026-12-21)', () => {
  it('serves only published terms — never an interpolated figure', () => {
    expect(cdNationalRateForMonths(12)?.nationalDepositRatePct).toBe(1.84)
    expect(cdNationalRateForMonths(60)?.nationalDepositRatePct).toBe(1.49)
    expect(cdNationalRateForMonths(13)).toBeNull()
    expect(cdNationalRateForMonths(0)).toBeNull()
  })

  it('covers the eight published terms, dated by the publication itself', () => {
    expect(CD_NATIONAL_RATES.map((r) => r.months)).toEqual([1, 3, 6, 12, 24, 36, 48, 60])
    expect(CD_RATES_AS_OF).toBe('2026-12-21')
  })

  it('carries the FDIC source line verbatim — a terms condition', () => {
    expect(CD_RATES_SOURCE_LINE).toBe(
      'Source: S&P Capital IQ Pro; SNL Financial Data. Calculations: FDIC.',
    )
  })

  it('goes stale when a monthly publication is missed', () => {
    expect(getCdRatesProvenance(new Date('2027-01-10T00:00:00Z')).stale).toBe(false)
    const past = new Date(
      new Date(`${CD_RATES_AS_OF}T00:00:00Z`).getTime() +
        (CD_RATES_STALE_AFTER_DAYS + 1) * 86_400_000,
    )
    expect(getCdRatesProvenance(past).stale).toBe(true)
  })
})
