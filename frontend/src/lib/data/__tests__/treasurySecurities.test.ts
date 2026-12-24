import { afterEach, describe, expect, it, vi } from 'vitest'
import fixture from './fixtures/treasurySecurities-2026-12-24.json'
import { auctionYieldFigure, parseAuctionedRecord } from '@/lib/data/treasuryAuctions'
import { dedupeOutstanding, yearsToMaturity } from '@/lib/data/treasurySecurities'
import {
  clearTreasurySecuritiesMemo,
  collectOutstandingTreasuries,
  outstandingUrl,
} from '@/lib/server/treasurySecurities'

// The individual-Treasuries browser's data layer (D258, 2026-12-24), driven by
// a dated excerpt of the real TA_WS search feed: a thrice-auctioned 20-year
// bond, a note announced but not yet auctioned, and a TIPS, FRN and bill each
// carrying their own kind's result vocabulary.

type Raw = Record<string, unknown>
const records = (fixture.records as Raw[]).map((r) => parseAuctionedRecord(r)!)
const NOW = new Date('2026-12-24T12:00:00Z')

describe('dedupeOutstanding (dated real-feed fixture, 2026-12-24)', () => {
  const out = dedupeOutstanding(records, NOW)

  it('collapses a reopened bond to one row whose figures are the LATEST completed auction', () => {
    expect(records).toHaveLength(7)
    expect(out).toHaveLength(5)
    const bond = out.find((s) => s.cusip === '912810UX4')!
    expect(bond.auctions).toBe(3)
    expect(bond.lastAuction?.auctionDate).toBe('2026-10-21')
    expect(auctionYieldFigure(bond.lastAuction!)).toEqual({ label: 'High yield', valuePct: 5.469 })
    expect(bond.couponPct).toBe(5.125)
    expect(bond.firstIssueDate).toBe('2026-08-31') // the original issue, not a reopening's
    expect(bond.maturityDate).toBe('2046-08-15')
  })

  it('keeps a security announced but not yet auctioned, with no figure', () => {
    const announced = out.find((s) => s.cusip === '91282CSE2')!
    expect(announced.lastAuction).toBeNull() // its close date is after `now`
    expect(announced.kind).toBe('Note')
  })

  it('sorts soonest maturity first — the ladder question', () => {
    expect(out.map((s) => s.maturityDate)).toEqual([
      '2027-04-27', '2028-10-31', '2031-10-15', '2033-12-31', '2046-08-15',
    ])
  })

  it("each kind's figure keeps its own label (bill coupon-equivalent, TIPS real, FRN margin)", () => {
    const fig = (cusip: string) => auctionYieldFigure(out.find((s) => s.cusip === cusip)!.lastAuction!)
    expect(fig('912797XT9')).toEqual({ label: 'Investment rate (coupon-equivalent)', valuePct: 4.563 })
    expect(fig('91282CRR4')).toEqual({ label: 'High yield (real, on top of inflation)', valuePct: 2.712 })
    expect(fig('91282CRS2')).toEqual({ label: 'High discount margin', valuePct: 0.075 })
  })

  it('drops a matured security even when the feed serves one', () => {
    const matured = { ...records[0], cusip: 'MATURED01', maturityDate: '2026-01-01' }
    const withMatured = dedupeOutstanding([...records, matured], NOW)
    expect(withMatured.find((s) => s.cusip === 'MATURED01')).toBeUndefined()
    expect(withMatured).toHaveLength(5)
  })

  it('a past auction with no result figure never becomes the shown auction', () => {
    const resultless = {
      ...records[0],
      cusip: 'NORESULT1',
      auctionDate: '2026-12-20',
      highYieldPct: null,
      investmentRatePct: null,
      discountMarginPct: null,
    }
    const row = dedupeOutstanding([resultless], NOW).find((s) => s.cusip === 'NORESULT1')!
    expect(row.lastAuction).toBeNull()
  })
})

describe('yearsToMaturity', () => {
  it('counts calendar years to the day, floored at zero', () => {
    expect(yearsToMaturity('2027-12-24', NOW)).toBeCloseTo(1, 1)
    expect(yearsToMaturity('2026-01-01', NOW)).toBe(0)
  })
})

describe('collectOutstandingTreasuries (collector)', () => {
  afterEach(() => clearTreasurySecuritiesMemo())

  const okFetch = (body: unknown = fixture.records) =>
    vi.fn(async (_url: string, _init?: RequestInit) => new Response(JSON.stringify(body), { status: 200 }))

  it('asks for maturities from today to now + 40 years', () => {
    expect(outstandingUrl(NOW)).toBe(
      'https://www.treasurydirect.gov/TA_WS/securities/search?format=json&startDate=2026-12-24&endDate=2066-12-31&dateFieldName=maturityDate',
    )
  })

  it('parses, dedupes and counts what it cannot place', async () => {
    const fetchImpl = okFetch([...(fixture.records as Raw[]), { type: 'Mystery', cusip: 'X' }])
    const data = await collectOutstandingTreasuries(fetchImpl as unknown as typeof fetch, NOW)
    expect(data.ok).toBe(true)
    expect(data.securities).toHaveLength(5)
    expect(data.skipped).toBe(1)
    // The ~6 MB feed is past Next's 2 MB data-cache entry limit, so the
    // request must opt out of it — the hour of reuse is the module memo.
    expect(fetchImpl.mock.calls[0][1]).toMatchObject({ cache: 'no-store' })
  })

  it('memoizes a good reading for the TTL and forgets it on clear', async () => {
    const fetchImpl = okFetch()
    await collectOutstandingTreasuries(fetchImpl as unknown as typeof fetch, NOW)
    await collectOutstandingTreasuries(fetchImpl as unknown as typeof fetch, NOW)
    expect(fetchImpl).toHaveBeenCalledTimes(1)
    clearTreasurySecuritiesMemo()
    await collectOutstandingTreasuries(fetchImpl as unknown as typeof fetch, NOW)
    expect(fetchImpl).toHaveBeenCalledTimes(2)
  })

  it('reports a refused read in its own words and never memoizes it', async () => {
    const failing = vi.fn(async () => new Response('', { status: 503 }))
    const failed = await collectOutstandingTreasuries(failing as unknown as typeof fetch, NOW)
    expect(failed).toMatchObject({ ok: false, error: 'HTTP 503', securities: [] })

    const recovering = okFetch()
    const next = await collectOutstandingTreasuries(recovering as unknown as typeof fetch, NOW)
    expect(next.ok).toBe(true) // the failure did not stick for the TTL
    expect(recovering).toHaveBeenCalledTimes(1)
  })
})
