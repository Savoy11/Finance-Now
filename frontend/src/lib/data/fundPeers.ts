import { FUND_CATALOG, type FundCategoryId, type FundEntry } from './fundCatalog'

/**
 * The other catalog funds in a fund's category, and the category's fee range as
 * a FACT (D248). What this deliberately is not: a ranking. The peers come back
 * ALPHABETICAL BY TICKER — never ordered by fee, size or return, which would
 * read as this app ranking funds against each other (the item-4 / RP-3 line).
 * The fee range states what the catalog's funds charge ("between 0.03% and
 * 0.95%"), with no percentile and no verdict about where a fund sits in it.
 *
 * The range covers the CATALOG's funds in the category, not the whole market,
 * and every rendering must say so: the catalog holds 140-odd funds, not the
 * thousands listed.
 */

export interface FundPeer {
  symbol: string
  name: string
  type: FundEntry['type']
  expenseRatioPct: number
}

/** The category's other funds, alphabetical by ticker; [] for a fund not in the catalog. */
export function fundCategoryPeers(symbol: string, catalog: readonly FundEntry[] = FUND_CATALOG): FundPeer[] {
  const self = symbol.toUpperCase()
  const entry = catalog.find((f) => f.symbol.toUpperCase() === self)
  if (!entry) return []
  return catalog
    .filter((f) => f.category === entry.category && f.symbol.toUpperCase() !== self)
    .map(({ symbol: s, name, type, expenseRatioPct }) => ({ symbol: s, name, type, expenseRatioPct }))
    .sort((a, b) => a.symbol.localeCompare(b.symbol))
}

export interface CategoryFeeRange {
  /** Catalog funds in the category, the fund itself included. */
  count: number
  minPct: number
  maxPct: number
}

/**
 * The spread of expense ratios across the category's catalog funds — null when
 * the category holds only the one fund, where "between X and X" would be noise.
 */
export function categoryFeeRange(category: FundCategoryId, catalog: readonly FundEntry[] = FUND_CATALOG): CategoryFeeRange | null {
  const fees = catalog.filter((f) => f.category === category).map((f) => f.expenseRatioPct)
  if (fees.length < 2) return null
  return { count: fees.length, minPct: Math.min(...fees), maxPct: Math.max(...fees) }
}
