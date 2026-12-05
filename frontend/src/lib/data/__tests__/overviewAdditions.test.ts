import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'

// D248 wiring: the overview-page additions. The crypto Overview tab gets a
// compact chart with the day's range, the all-time extremes with their dates,
// the market-cap rank and a three-headline news preview; the fund page gets
// its category's other funds and the category's fee range. These pins hold the
// mounts and the plumbing — the rules themselves are in fundPeers.test.ts and
// the closes guards.

const root = join(__dirname, '..', '..', '..', '..')
const read = (p: string) => readFileSync(join(root, p), 'utf8')

describe('crypto Overview additions (D248)', () => {
  const coinPage = read('src/app/(dashboard)/assets/[id]/page.tsx')

  it('mounts the compact chart first on the Overview tab, fed the day range', () => {
    expect(coinPage).toMatch(/<CoinOverviewChart\s+assetId=\{asset\.id\}/)
    expect(coinPage).toContain('high24h={md.high24h}')
    expect(coinPage).toContain('low24h={md.low24h}')
  })

  it('mounts the news preview and threads the tab switch into it', () => {
    expect(coinPage).toMatch(/<CoinNewsPreview assetId=\{asset\.id\} onOpenNews=/)
    expect(coinPage).toContain("onOpenNews={() => setActiveTab('news')}")
  })

  it('shows CoinGecko’s market-cap rank as the Market Cap card’s subtitle', () => {
    expect(coinPage).toContain('`#${asset.marketCapRank} by market cap`')
  })

  it('lists the all-time extremes with their dates among the supply facts', () => {
    expect(coinPage).toContain("label: 'All-time high'")
    expect(coinPage).toContain("label: 'All-time low'")
    expect(coinPage).toContain('asset.athDate')
    expect(coinPage).toContain('asset.atlDate')
  })

  it('the news preview shares the News tab’s query key, so both cost ONE request', () => {
    const preview = read('src/components/assets/CoinNewsPreview.tsx')
    const key = "['live-news-asset', assetId]"
    expect(preview).toContain(key)
    expect(coinPage).toContain(key)
  })

  it('the new fields ride the markets route’s existing /coins/markets call', () => {
    const route = read('src/app/live-data/markets/route.ts')
    for (const field of ['high_24h', 'low_24h', 'ath_date', 'atl_date']) expect(route).toContain(field)
    const overlay = read('src/lib/api/live/overlay.ts')
    expect(overlay).toContain('quote?.high24h')
    expect(overlay).toContain('athPrice: quote.athPrice')
  })

  it('the overview chart reads the shared series hook — the closes guards then bind it', () => {
    const chart = read('src/components/assets/CoinOverviewChart.tsx')
    expect(chart).toContain('useCryptoChartSeries(')
    expect(chart).toContain('<ClosingPricesNotice')
  })
})

describe('fund page additions (D248)', () => {
  it('the fund page mounts the category peers card in its sidebar', () => {
    const fundPage = read('src/app/(dashboard)/funds/[symbol]/page.tsx')
    expect(fundPage).toContain('<FundCategoryPeers symbol={entry.symbol} />')
  })

  it('the card links the whole category in the Fund Registry, never ranks it', () => {
    const card = read('src/components/markets/FundCategoryPeers.tsx')
    expect(card).toContain('/funds?cat=')
    expect(card).toContain('The catalog is a selection, not the whole market')
    // Alphabetical is the decided order: the helper sorts by ticker, and the
    // card must not re-sort what it is handed.
    expect(read('src/lib/data/fundPeers.ts')).toContain('a.symbol.localeCompare(b.symbol)')
    expect(card).not.toMatch(/\.sort\(/)
  })
})
