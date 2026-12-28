import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import {
  BOND_DURATIONS_BUILT_ON,
  BOND_DURATIONS_GENERATED_ON,
  BOND_DURATIONS_STALE_AFTER_DAYS,
  bondFundDuration,
  bondDurationsAreStale,
  getBondDurationsProvenance,
} from '../bondFundDurations'
import GENERATED from '../bondFundDurations.generated.json'
import { FUND_CATALOG } from '../fundCatalog'

// T-487 (D256). The generated file is bulk primary-source data; these tests
// hold it to the catalog it claims to cover and keep its clock honest.

const FUNDS = (GENERATED as { funds: Record<string, { durationYears: number | null; asOf: string | null; reason: string | null }> }).funds

describe('the generated durations file', () => {
  it('keeps the staleness clock equal to the file\u2019s own build date', () => {
    // The build script moves both together; a hand edit that moves one alone
    // would date the data by a day it was not built on.
    expect(BOND_DURATIONS_BUILT_ON).toBe(BOND_DURATIONS_GENERATED_ON)
  })

  it('covers every catalog bond fund and nothing else', () => {
    const expected = FUND_CATALOG
      .filter((f) => f.category === 'bond' || f.category === 'bond-target' || f.bondKind)
      .map((f) => f.symbol)
      .sort()
    expect(Object.keys(FUNDS).sort()).toEqual(expected)
  })

  it('dates every computed figure by its fund\u2019s own filing, and gives every miss a reason', () => {
    for (const [symbol, row] of Object.entries(FUNDS)) {
      if (row.durationYears != null) {
        expect(row.asOf, `${symbol} has a figure with no filing date`).toMatch(/^\d{4}-\d{2}-\d{2}$/)
        expect(row.durationYears, symbol).toBeGreaterThan(0)
        expect(row.durationYears, `${symbol} duration beyond any bond fund's`).toBeLessThan(30)
      } else {
        expect(row.reason, `${symbol} has no figure and no reason`).toBeTruthy()
      }
    }
  })

  it('computed a figure for most of the catalog — a thin file means the build broke', () => {
    const computed = Object.values(FUNDS).filter((r) => r.durationYears != null).length
    expect(computed).toBeGreaterThan(Object.keys(FUNDS).length * 0.8)
  })

  it('never carries a period a filing cycle could not produce (the IBDV amendment trap)', () => {
    // An NPORT-P/A filed recently can amend a years-old period; the build must
    // keep the newest PERIOD, not the newest filing. 400 days covers a fund
    // that files late; 2023 does not.
    const floor = new Date(Date.parse(`${BOND_DURATIONS_BUILT_ON}T00:00:00Z`) - 400 * 86_400_000)
      .toISOString().slice(0, 10)
    for (const [symbol, row] of Object.entries(FUNDS)) {
      if (row.durationYears == null || !row.asOf) continue
      expect(row.asOf >= floor, `${symbol} filed-period ${row.asOf} is older than ${floor}`).toBe(true)
    }
  })
})

describe('the lookup and the clock', () => {
  it('finds a fund whatever the letter case, and answers null off the list', () => {
    expect(bondFundDuration('bnd')).toEqual(FUNDS.BND)
    expect(bondFundDuration('AAPL')).toBeNull()
  })

  it('goes stale by the injectable clock, not the wall clock', () => {
    const fresh = new Date(Date.parse(`${BOND_DURATIONS_BUILT_ON}T00:00:00Z`) + 86_400_000)
    const past = new Date(Date.parse(`${BOND_DURATIONS_BUILT_ON}T00:00:00Z`) + (BOND_DURATIONS_STALE_AFTER_DAYS + 2) * 86_400_000)
    expect(bondDurationsAreStale(fresh)).toBe(false)
    expect(bondDurationsAreStale(past)).toBe(true)
    expect(getBondDurationsProvenance(past)).toMatchObject({ stale: true, verifiedAt: BOND_DURATIONS_BUILT_ON })
  })
})

describe('wiring', () => {
  const read = (p: string) => readFileSync(join(__dirname, '../../../..', p), 'utf8')

  it('the Bonds & Rates page renders the index yields card and the explorer', () => {
    const src = read('src/app/(dashboard)/macro/rates/RatesClient.tsx')
    expect(src).toContain('<BondIndexYieldsCard />')
    expect(src).toContain('<BondExplorer />')
  })

  it('the explorer reads durations only through the wrapper, never the JSON', () => {
    const src = read('src/components/markets/BondExplorer.tsx')
    expect(src).toContain("from '@/lib/data/bondFundDurations'")
    expect(src).not.toContain('bondFundDurations.generated.json')
  })
})
