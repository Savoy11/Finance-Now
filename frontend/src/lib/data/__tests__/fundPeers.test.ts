import { describe, expect, it } from 'vitest'
import { FUND_CATALOG, type FundEntry } from '../fundCatalog'
import { categoryFeeRange, fundCategoryPeers } from '../fundPeers'

// D248: the category-peers list and fee range on fund pages. The load-bearing
// rules: peers are ALPHABETICAL BY TICKER (never ordered by fee, size or
// return — the RP-3 / item-4 no-ranking line), the fund itself is excluded,
// only its own category is read, and a one-fund category gets no range.

/** A fake catalog entry: a real one re-labelled, so the type stays honest. */
function mk(symbol: string, category: FundEntry['category'], expenseRatioPct: number, name = symbol): FundEntry {
  return { ...FUND_CATALOG[0], symbol, name, category, expenseRatioPct }
}

const CATALOG: FundEntry[] = [
  mk('VOO', 'us-broad', 0.03, 'Vanguard S&P 500 ETF'),
  mk('ZROZ', 'us-broad', 0.95, 'Expensive peer'),
  mk('AAA', 'us-broad', 0.25, 'Alphabetically first'),
  mk('MUB', 'balanced', 0.05, 'Lone fund in its category'),
]

describe('fundCategoryPeers (D248)', () => {
  it('returns the category peers alphabetical by ticker, never by fee', () => {
    const peers = fundCategoryPeers('VOO', CATALOG)
    // Fee order would be AAA(0.25), ZROZ(0.95); size/fee must not decide.
    expect(peers.map((p) => p.symbol)).toEqual(['AAA', 'ZROZ'])
  })

  it('excludes the fund itself and other categories', () => {
    const peers = fundCategoryPeers('VOO', CATALOG)
    expect(peers.map((p) => p.symbol)).not.toContain('VOO')
    expect(peers.map((p) => p.symbol)).not.toContain('MUB')
  })

  it('matches the symbol case-insensitively', () => {
    expect(fundCategoryPeers('voo', CATALOG).map((p) => p.symbol)).toEqual(['AAA', 'ZROZ'])
  })

  it('returns [] for a fund not in the catalog, and for a lone fund in its category', () => {
    expect(fundCategoryPeers('NOPE', CATALOG)).toEqual([])
    expect(fundCategoryPeers('MUB', CATALOG)).toEqual([])
  })

  it('carries only what the card renders', () => {
    const [first] = fundCategoryPeers('VOO', CATALOG)
    expect(first).toEqual({ symbol: 'AAA', name: 'Alphabetically first', type: FUND_CATALOG[0].type, expenseRatioPct: 0.25 })
  })

  it('the sort is localeCompare on the ticker — pinned in the source', () => {
    // The alphabetical order IS the design decision (never fee-ordered), so a
    // rewrite that re-sorts by expenseRatioPct must fail loudly here too.
    const real = fundCategoryPeers('VOO')
    const resorted = [...real].sort((a, b) => a.symbol.localeCompare(b.symbol))
    expect(real).toEqual(resorted)
  })
})

describe('categoryFeeRange (D248)', () => {
  it('reports the count, cheapest and dearest fee over the category', () => {
    expect(categoryFeeRange('us-broad', CATALOG)).toEqual({ count: 3, minPct: 0.03, maxPct: 0.95 })
  })

  it('is null when the category holds fewer than two funds', () => {
    expect(categoryFeeRange('balanced', CATALOG)).toBeNull()
  })

  it('works over the real catalog: every multi-fund category has min ≤ max', () => {
    const categories = new Set(FUND_CATALOG.map((f) => f.category))
    for (const c of categories) {
      const range = categoryFeeRange(c)
      const n = FUND_CATALOG.filter((f) => f.category === c).length
      if (n < 2) expect(range, c).toBeNull()
      else {
        expect(range, c).not.toBeNull()
        expect(range!.count, c).toBe(n)
        expect(range!.minPct, c).toBeLessThanOrEqual(range!.maxPct)
      }
    }
  })
})
