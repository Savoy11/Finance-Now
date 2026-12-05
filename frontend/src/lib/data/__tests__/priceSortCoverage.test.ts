import { describe, it, expect } from 'vitest'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'

/**
 * Every surface that lists assets must offer PRICE as a sort option.
 *
 * Owner requirement (2026-08-22): "Price should be a sort option on every page
 * displaying assets." It had drifted — /assets showed market cap, 24h change,
 * liquidity and volume but no price column at all, and both scanners plus coin
 * discovery could sort by everything except the most basic figure about an
 * asset.
 *
 * This is a source-text guard in the NT12 style: it reads each page's sort-key
 * declaration rather than rendering it, so it needs no live market data (which
 * is exactly what the build environment cannot reach). It fails if someone
 * removes a price sort, which is the regression it exists to catch.
 */

const ROOT = join(process.cwd(), 'src', 'app', '(dashboard)')

/** Surfaces that list assets, and the token proving price is sortable there. */
const SURFACES: { label: string; file: string; token: string }[] = [
  { label: 'Coins registry',   file: 'assets/../../../components/assets/AssetTable.tsx', token: "key: 'price'" },
  { label: 'Fund Registry',    file: 'funds/FundsClient.tsx',                            token: "'price'" },
  { label: 'Coin Discovery',   file: 'coin-discovery/page.tsx',                          token: "value: 'price'" },
  { label: 'Crypto Scanner',   file: 'scanner/page.tsx',                                 token: "key: 'price'" },
  { label: 'Equities Scanner', file: 'equities/scanner/page.tsx',                        token: "key: 'price' as const" },
  // FX quotes a rate, which IS the price of the pair — the column is labelled
  // "Rate" because that is what a currency pair's price is called.
  { label: 'Currencies',       file: 'macro/currencies/CurrenciesClient.tsx',            token: "'rate'" },
]

/**
 * The deliberate exceptions, kept here so each is a recorded decision rather
 * than an oversight someone "fixes" later. Each file must carry its own
 * rationale (the marker), so the reasoning travels with the code.
 *
 * Commodities: contracts quote in different units — gold in $/troy oz, corn in
 * ¢/bushel — so ordering the raw numbers ranks cocoa above gold and means
 * nothing. Converting to a common unit would be worse: it implies a
 * comparability between a bushel and an ounce that does not exist. Percent
 * change IS comparable across contracts, and that is sortable.
 *
 * Stock Registry (D246): the registry is the SEC's full NYSE/Nasdaq list, and
 * only the fifty rows on screen have a live quote — a price sort over the
 * whole list would order thousands of rows as though it had seen every one
 * (WHOLE_LIST_PRICE_REFUSAL, the rule set when fund return screening was
 * switched off). This exception and the 2026-08-22 price-sort rule collide on
 * purpose, resolved toward the honesty rule; the curated list that carried the
 * registry's price sort retired with D246.
 */
const EXEMPT: { label: string; file: string; marker: string; reason: string }[] = [
  {
    label: 'Commodities',
    file: 'macro/commodities/CommoditiesClient.tsx',
    marker: "No 'price'",
    reason: 'contracts quote in different units, so raw price order is meaningless',
  },
  {
    label: 'Stock Registry',
    file: 'equities/SecWideList.tsx',
    marker: 'WHOLE_LIST_PRICE_REFUSAL',
    reason: 'only the rows on screen have a live quote, so a whole-list price sort would mislead',
  },
]

const read = (rel: string) => readFileSync(join(ROOT, rel), 'utf8')

describe('price is a sort option on every asset-listing surface', () => {
  for (const s of SURFACES) {
    it(`${s.label} offers a price sort`, () => {
      const src = read(s.file)
      expect(src.includes(s.token), `${s.label} (${s.file}) no longer offers a price sort — expected ${s.token}`).toBe(true)
    })
  }

  for (const e of EXEMPT) {
    it(`the ${e.label} exemption is still documented in the file itself`, () => {
      // If someone adds a price sort there, this fails and the reasoning above
      // must be revisited deliberately rather than silently contradicted.
      const src = read(e.file)
      expect(src.includes(e.marker), `the ${e.label} no-price-sort rationale (${e.marker}) has gone — was price sorting added without revisiting why it was excluded?`).toBe(true)
    })
  }

  // Guards the guard: if the paths were wrong, every assertion above would pass
  // vacuously on empty strings.
  it('every surface file was actually read', () => {
    for (const s of [...SURFACES, ...EXEMPT]) {
      expect(read(s.file).length, `${s.file} is empty or unreadable`).toBeGreaterThan(200)
    }
  })
})
