import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'

// Historic performance reaches every asset type's page (D247), and each page's
// card reads the source that page's charts already trust. These pins hold the
// mounts and the load-bearing choices; the arithmetic is assetPerformance.test.ts.

const SRC = join(__dirname, '..', '..', '..')
const read = (p: string) => readFileSync(join(SRC, p), 'utf8')

describe('historic performance wiring (D247)', () => {
  it('the coin page’s Overview tab mounts the crypto card', () => {
    expect(read('app/(dashboard)/assets/[id]/page.tsx')).toContain('<CoinPerformanceCard assetId={asset.id} />')
  })

  it('the crypto card asks for a DAILY year and a WEEKLY decade of closes', () => {
    const src = read('components/assets/CoinPerformanceCard.tsx')
    // 10Y, not 5Y, for the long series: the 5Y range slices to exactly 1825
    // days, so its first point lands AFTER the 5Y window's start and y5 would
    // read null on every coin.
    expect(src).toContain("useCloses(assetId, '1Y')")
    expect(src).toContain("useCloses(assetId, '10Y')")
    expect(src).toContain('&closes=1')
  })

  it('the stock and fund pages mount the security card', () => {
    expect(read('app/(dashboard)/equities/[symbol]/page.tsx')).toContain('<SecurityPerformanceCard symbol={symbol} />')
    const fund = read('app/(dashboard)/funds/[symbol]/page.tsx')
    expect(fund).toContain('<SecurityPerformanceCard')
    // The fund page's card says where the fund's OWN filed returns are, so the
    // two return surfaces (T-459 and this) cannot be read as one.
    expect(fund).toMatch(/SecurityPerformanceCard[\s\S]{0,200}reported monthly returns/)
  })

  it('the security card fetches long and carries the T-401 unadjusted warning', () => {
    const src = read('components/markets/SecurityPerformanceCard.tsx')
    expect(src).toContain('&years=5')
    expect(src).toMatch(/adjusted === false/)
    expect(src).toContain('UNADJUSTED daily closes')
  })

  it('the security-returns route honours ?years=5 and nothing else', () => {
    const src = read('app/live-data/security-returns/route.ts')
    expect(src).toContain("searchParams.get('years') === '5'")
    expect(src).toMatch(/fetchTiingoSeries\(s, tiingoKey, days\)/)
    expect(src).toMatch(/fetchFmpSeries\(s, fmpKey, days\)/)
  })

  it('commodities, the Dollar Index fallback and rate futures use the chart-ladder card', () => {
    expect(read('app/(dashboard)/macro/commodities/[slug]/CommodityDetailClient.tsx'))
      .toContain('<ChartPerformanceCard symbol={entry.symbol} />')
    const fx = read('app/(dashboard)/macro/currencies/[slug]/CurrencyDetailClient.tsx')
    expect(fx).toContain('<FxPerformanceCard pair={ecbPair} />')
    expect(fx).toContain('<ChartPerformanceCard symbol={entry.symbol} />')
    const rates = read('app/(dashboard)/macro/rates/[slug]/RatesDetailClient.tsx')
    expect(rates).toContain('<YieldPerformanceCard')
    expect(rates).toContain('<ChartPerformanceCard symbol={entry.symbol} />')
  })

  it('a yield’s card is changes in basis points, never a % return, and stays uncoloured', () => {
    const cards = read('components/markets/MacroPerformanceCards.tsx')
    expect(cards).toMatch(/YieldPerformanceCard[\s\S]*yieldChangesFromPoints/)
    expect(cards).toMatch(/unit="bp"/)
    expect(cards).toContain('a change in level, not a return')
    const face = read('components/markets/PerformanceCard.tsx')
    // The bp branch must not reach the gain/loss colours.
    expect(face).toMatch(/unit === 'bp'[\s\S]{0,200}text-text-primary/)
  })

  it('the ECB card carries the Bank’s citation line (D203)', () => {
    const cards = read('components/markets/MacroPerformanceCards.tsx')
    expect(cards).toContain('ECB_RATE_DESCRIPTION')
    expect(cards).toContain('pairRateBasis(pair)')
  })

  it('the shared card renders the credits it is given (Coin Metrics, T-434)', () => {
    expect(read('components/markets/PerformanceCard.tsx')).toContain('<RequiredCredits credits={credits}')
  })
})
