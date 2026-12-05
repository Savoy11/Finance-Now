import GENERATED from './stockSectors.generated.json'
import { sectorForSic } from './sicSectors'
import type { SectorId } from './equityCatalog'

// ─── Every listed stock's SEC industry code, read offline (T-450, D246) ──────
//
// stockSectors.generated.json is built by `npm run sectors:build`
// (scripts/build-stock-sectors.ts): each NYSE- and Nasdaq-listed company's
// industry code (SIC) and the SEC's own title for it, from the registrant
// records in the SEC's bulk submissions data — one bulk download, never a
// request at page time. The registrant record carries a code even for a
// company with no financial-statement filings under its current number
// (Exxon's post-reorganisation CIK), which is why the build reads it rather
// than the quarterly financial data sets, measured 9% short on 2026-12-05.
//
// sicSectors.ts turns a code into one of the app's eleven sector groups; a
// company whose record carries no code (many BDCs and closed-end trusts)
// reads 'other', stated as such, never guessed from its name.

interface StockSectorsFile {
  builtOn: string
  source: string
  listedCiks: number
  withSic: number
  /** The SEC's own title per code, e.g. "2911": "Petroleum Refining". */
  titles: Record<string, string>
  /** Each listed company's code, keyed by CIK. */
  byCik: Record<string, number>
}

const FILE = GENERATED as StockSectorsFile

let cache: Map<number, number> | null = null
function byCik(): Map<number, number> {
  if (!cache) cache = new Map(Object.entries(FILE.byCik).map(([cik, sic]) => [Number(cik), sic]))
  return cache
}

/** The company's SEC industry code, or null when its record carries none. */
export function sicForCik(cik: number): number | null {
  return byCik().get(cik) ?? null
}

/** The company's sector group from its SEC industry code; 'other' without one. */
export function sectorForCik(cik: number): SectorId {
  return sectorForSic(sicForCik(cik))
}

/** The SEC's own title for the company's industry code, e.g. "Petroleum Refining". */
export function industryForCik(cik: number): string | null {
  const sic = sicForCik(cik)
  return sic != null ? FILE.titles[String(sic)] ?? null : null
}

// ── Provenance ───────────────────────────────────────────────────────────────
// The day `npm run sectors:build` last wrote the generated file; a test pins it
// to the file's own builtOn so the two cannot drift. Industry codes change
// rarely, but new listings appear continuously and start with no entry here,
// so past ~120 days a rebuild picks them up.
export const STOCK_SECTORS_BUILT_ON = '2026-12-05'
export const STOCK_SECTORS_STALE_AFTER_DAYS = 120

export function stockSectorsAgeDays(now: Date = new Date()): number {
  return Math.floor((now.getTime() - new Date(`${STOCK_SECTORS_BUILT_ON}T00:00:00Z`).getTime()) / 86_400_000)
}

export function stockSectorsIsStale(now: Date = new Date()): boolean {
  return stockSectorsAgeDays(now) > STOCK_SECTORS_STALE_AFTER_DAYS
}

export function getStockSectorsProvenance(now: Date = new Date()) {
  return {
    source: FILE.source,
    verifiedAt: STOCK_SECTORS_BUILT_ON,
    ageDays: stockSectorsAgeDays(now),
    stale: stockSectorsIsStale(now),
    confidence: 'filed' as const,
  }
}
