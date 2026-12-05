import { describe, it, expect } from 'vitest'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { sectorForSic, SIC_SECTOR_DIVERGENCES } from '../sicSectors'
import {
  STOCK_SECTORS_BUILT_ON, STOCK_SECTORS_STALE_AFTER_DAYS,
  getStockSectorsProvenance, industryForCik, sectorForCik, stockSectorsAgeDays, stockSectorsIsStale,
} from '../stockSectors'
import GENERATED from '../stockSectors.generated.json'
import { EQUITY_BY_SYMBOL, SECTOR_INFO } from '../equityCatalog'

// The full Stock Registry's sector comes from each company's SEC industry code
// (D246): sicSectors.ts is the hand-kept grouping, stockSectors.generated.json
// the offline-read codes (`npm run sectors:build`). These tests pin the
// grouping's rules, the named SIC-vs-hand divergences, and the generated
// file's own invariants, so a rebuild or a map edit that changes what readers
// see fails here first.

describe('sectorForSic: the hand-kept grouping', () => {
  it('groups the codes the curated catalog measures it against', () => {
    expect(sectorForSic(3571)).toBe('technology')             // Apple: electronic computers
    expect(sectorForSic(3674)).toBe('technology')             // semiconductors
    expect(sectorForSic(7372)).toBe('technology')             // prepackaged software
    expect(sectorForSic(2911)).toBe('energy')                 // petroleum refining (Exxon)
    expect(sectorForSic(1311)).toBe('energy')                 // crude petroleum & natural gas
    expect(sectorForSic(6022)).toBe('financials')             // state commercial banks
    expect(sectorForSic(6770)).toBe('financials')             // blank checks / conglomerates (Berkshire)
    expect(sectorForSic(6798)).toBe('real-estate')            // REITs
    expect(sectorForSic(4911)).toBe('utilities')              // electric services
    expect(sectorForSic(2834)).toBe('healthcare')             // pharmaceutical preparations
    expect(sectorForSic(6324)).toBe('healthcare')             // hospital & medical service plans (UnitedHealth)
    expect(sectorForSic(8011)).toBe('healthcare')             // offices of doctors
    expect(sectorForSic(3711)).toBe('consumer-discretionary') // motor vehicles
    expect(sectorForSic(5812)).toBe('consumer-discretionary') // restaurants
    expect(sectorForSic(7011)).toBe('consumer-discretionary') // hotels
    expect(sectorForSic(4700)).toBe('consumer-discretionary') // travel arrangement (Booking)
    expect(sectorForSic(2000)).toBe('consumer-staples')       // food
    expect(sectorForSic(5331)).toBe('consumer-staples')       // variety stores (Walmart, Costco — GICS 2023)
    expect(sectorForSic(4813)).toBe('communication-services') // telephone
    expect(sectorForSic(2711)).toBe('communication-services') // newspapers
    expect(sectorForSic(7812)).toBe('communication-services') // motion pictures
    expect(sectorForSic(1040)).toBe('materials')              // gold mining
    expect(sectorForSic(2800)).toBe('materials')              // chemicals
    expect(sectorForSic(1531)).toBe('industrials')            // builders
    expect(sectorForSic(4011)).toBe('industrials')            // railroads
    expect(sectorForSic(3600)).toBe('industrials')            // electrical equipment (GE files exactly 3600)
  })

  it("reads no code, a blank and an unmapped code as 'other', never a guess", () => {
    expect(sectorForSic(null)).toBe('other')
    expect(sectorForSic(undefined)).toBe('other')
    expect(sectorForSic(0)).toBe('other')
    expect(sectorForSic(9995)).toBe('other') // non-classifiable establishments
  })

  it('names the curated stocks whose hand sector the code cannot reproduce, and only those', () => {
    // Each named divergence is a real curated stock, carries the code measured
    // on its SEC record, and genuinely diverges — the catalog's hand-assigned
    // sector wins on every surface, so none of these reaches a page.
    for (const [symbol, sic] of Object.entries(SIC_SECTOR_DIVERGENCES)) {
      const curated = EQUITY_BY_SYMBOL[symbol]
      expect(curated, `${symbol} is not a curated stock`).toBeDefined()
      expect(sectorForSic(sic), `${symbol}: the map now agrees with the hand sector — take it off the divergence list`)
        .not.toBe(curated!.sector)
    }
  })
})

describe('stockSectors.generated.json: the offline-read codes', () => {
  const file = GENERATED as { builtOn: string; source: string; listedCiks: number; withSic: number; titles: Record<string, string>; byCik: Record<string, number> }

  it('its builtOn matches the module constant, so the staleness clock cannot drift from the data', () => {
    expect(file.builtOn).toBe(STOCK_SECTORS_BUILT_ON)
  })

  it('its own counts are true of its rows', () => {
    expect(Object.keys(file.byCik).length).toBe(file.withSic)
    expect(file.listedCiks).toBeGreaterThanOrEqual(file.withSic)
    expect(file.withSic).toBeGreaterThan(4000) // the NYSE/Nasdaq population; a near-empty build must not pass
    for (const sic of Object.values(file.byCik)) expect(Number.isInteger(sic) && sic > 0).toBe(true)
  })

  it('every code it carries groups into a named sector, and all eleven groups are populated', () => {
    const seen = new Set<string>()
    let other = 0
    for (const sic of Object.values(file.byCik)) {
      const sector = sectorForSic(sic)
      expect(sector in SECTOR_INFO).toBe(true)
      seen.add(sector)
      if (sector === 'other') other++
    }
    expect(seen.size).toBeGreaterThanOrEqual(11)
    // The map covers the real population: codes outside it are the rare tail,
    // not a silent bucket filling up (2 of 5,602 on the 2026-12-05 build).
    expect(other).toBeLessThan(file.withSic / 100)
  })

  it('resolves the cases the source was chosen for', () => {
    // Apple: a plain registrant record.
    expect(sectorForCik(320193)).toBe('technology')
    expect(industryForCik(320193)).toBe('Electronic Computers')
    // Exxon's post-reorganisation CIK: no financial filings under it, so the
    // quarterly financial data sets miss it — the registrant record carries the
    // code anyway. The reason the build reads the bulk submissions data.
    expect(sectorForCik(2115436)).toBe('energy')
    // Ares Capital: a BDC whose record carries no code — 'other', stated, never
    // guessed from the name.
    expect(sectorForCik(1287750)).toBe('other')
    expect(industryForCik(1287750)).toBeNull()
  })

  it('ages from builtOn with an injectable clock', () => {
    const at = (iso: string) => new Date(iso)
    const built = new Date(`${STOCK_SECTORS_BUILT_ON}T00:00:00Z`)
    expect(stockSectorsAgeDays(built)).toBe(0)
    const past = new Date(built.getTime() + (STOCK_SECTORS_STALE_AFTER_DAYS + 1) * 86_400_000)
    expect(stockSectorsIsStale(past)).toBe(true)
    expect(stockSectorsIsStale(built)).toBe(false)
    expect(getStockSectorsProvenance(at(`${STOCK_SECTORS_BUILT_ON}T12:00:00Z`))).toMatchObject({ verifiedAt: STOCK_SECTORS_BUILT_ON, ageDays: 0, stale: false })
  })
})

describe('the wiring (drift fails, not review)', () => {
  const read = (p: string) => readFileSync(join(process.cwd(), 'src', p), 'utf8')

  it('the universe route gives a non-curated listing its code’s sector and the SEC’s code title', () => {
    const route = read('app/live-data/stock-universe/route.ts')
    expect(route).toContain('sectorForCik(l.cik)')
    expect(route).toContain('industryForCik(l.cik)')
    expect(route).toContain('sectorsBuiltOn: STOCK_SECTORS_BUILT_ON')
  })

  it('the registry page filters on it and says where a sector comes from', () => {
    const page = read('app/(dashboard)/equities/SecWideList.tsx')
    expect(page).toContain('wsector')
    expect(page).toContain('SECTOR_INFO')
    expect(page).toMatch(/industry code/i)
  })
})
