import { describe, it, expect, vi, afterEach } from 'vitest'
import { NextRequest } from 'next/server'

// The quarter-over-quarter holdings diff labels each filing's period from its
// FILING date (NPORT-P is due within 60 days of quarter end). An amendment
// (NPORT-P/A) of an old quarter filed recently breaks that guess: IBDV's newest
// filing, filed 2026-09-25, amends its 2023-04-30 period (T-487), so without
// verification the diff presented a three-year-old portfolio as the current
// quarter. These tests drive the route end to end against a mocked EDGAR.

const MAP = JSON.stringify({
  fields: ['seriesId', 'classId', 'symbol'],
  data: [['S000068777', 'C000219751', 'IBDV']],
})

const entry = (accession: string, filedAt: string) => `
  <entry>
    <accession-number>${accession}</accession-number>
    <filing-date>${filedAt}</filing-date>
    <link href="https://www.sec.gov/Archives/edgar/data/884394/${accession.replace(/-/g, '')}/index.htm"/>
  </entry>`

const holding = (ticker: string, pctVal: number) =>
  `<invstOrSec><name>${ticker} Inc</name><ticker value="${ticker}"/><balance>100</balance><valUSD>1000</valUSD><pctVal>${pctVal}</pctVal></invstOrSec>`

const doc = (asOf: string, holdings: string) =>
  `<formData><genInfo><repPdDate>${asOf}</repPdDate></genInfo>${holdings}</formData>`

// Filed dates put the estimated labels at 2026-Q4 / 2026-Q3 / 2026-Q2; the
// newest filing's real period is 2023-04-30 — the measured IBDV shape.
const AMEND = '0001111111-26-000009' // filed 2026-12-20, amends 2023-04-30
const CURRENT = '0002222222-26-000005' // filed 2026-09-25, period 2026-07-31
const PRIOR = '0003333333-26-000003' // filed 2026-06-25, period 2026-04-30

let primaryDocFetches: string[]

function mockEdgar(docs: Record<string, string>) {
  primaryDocFetches = []
  vi.stubGlobal('fetch', vi.fn(async (url: string | URL) => {
    const u = String(url)
    if (u.includes('company_tickers_mf.json')) return new Response(MAP)
    if (u.includes('browse-edgar')) {
      return new Response(`<feed>${Object.keys(docs).map((acc, i) =>
        entry(acc, ['2026-12-20', '2026-09-25', '2026-06-25'][i])).join('')}</feed>`)
    }
    const hit = Object.entries(docs).find(([acc]) => u.includes(acc.replace(/-/g, '')))
    if (!hit) throw new Error(`unmocked fetch: ${u}`)
    primaryDocFetches.push(hit[0])
    return new Response(hit[1])
  }))
}

const get = async (query: string) => {
  const { GET } = await import('../../../app/live-data/fund-holdings-history/route')
  const res = await GET(new NextRequest(`http://localhost/live-data/fund-holdings-history?${query}`))
  return res.json()
}

afterEach(() => vi.unstubAllGlobals())

describe('fund-holdings-history: the real period decides, not the filing date (T-487)', () => {
  it('refiles a recent amendment of an old quarter under its true period and diffs the real quarters', async () => {
    mockEdgar({
      [AMEND]: doc('2023-04-30', holding('OLD', 60)),
      [CURRENT]: doc('2026-07-31', holding('AAPL', 60) + holding('MSFT', 40)),
      [PRIOR]: doc('2026-04-30', holding('AAPL', 50) + holding('NVDA', 50)),
    })
    const body = await get('symbol=IBDV&source=sec')
    expect(body.ok).toBe(true)
    // The diff is the two real quarters, not the amendment's phantom label.
    expect(body.current.label).toBe('2026-Q3')
    expect(body.previous.label).toBe('2026-Q2')
    const labels = body.periods.map((p: { label: string }) => p.label)
    expect(labels).toContain('2023-Q2') // the amendment, under its true quarter
    expect(labels).not.toContain('2026-Q4') // the phantom label is gone
    // The portfolios compared are the real ones: MSFT arrived, NVDA left.
    const bySymbol = (s: string) => body.changes.find((c: { symbol: string | null }) => c.symbol === s)
    expect(bySymbol('MSFT')).toBeTruthy()
    expect(bySymbol('NVDA')).toBeTruthy()
    expect(bySymbol('OLD')).toBeUndefined()
    // The amendment's document was read once and remembered, never refetched.
    expect(primaryDocFetches.filter((a) => a === AMEND)).toHaveLength(1)
  })

  it('asking for the phantom label falls back to the real newest quarter', async () => {
    mockEdgar({
      [AMEND]: doc('2023-04-30', holding('OLD', 60)),
      [CURRENT]: doc('2026-07-31', holding('AAPL', 60) + holding('MSFT', 40)),
      [PRIOR]: doc('2026-04-30', holding('AAPL', 50) + holding('NVDA', 50)),
    })
    const body = await get('symbol=IBDV&source=sec&current=2026-Q4')
    expect(body.ok).toBe(true)
    expect(body.current.label).toBe('2026-Q3')
  })

  it('with no amendment, one round and exactly two documents are read', async () => {
    mockEdgar({
      [AMEND]: doc('2026-10-31', holding('AAPL', 60) + holding('MSFT', 40)),
      [CURRENT]: doc('2026-07-31', holding('AAPL', 50) + holding('NVDA', 50)),
      [PRIOR]: doc('2026-04-30', holding('AAPL', 50) + holding('TSLA', 50)),
    })
    const body = await get('symbol=IBDV&source=sec')
    expect(body.ok).toBe(true)
    expect(body.current.label).toBe('2026-Q4')
    expect(body.previous.label).toBe('2026-Q3')
    expect(primaryDocFetches).toHaveLength(2)
  })
})
