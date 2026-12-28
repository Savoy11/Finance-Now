import { describe, expect, it } from 'vitest'
import { FUND_CATALOG } from '@/lib/data/fundCatalog'
import {
  BOND_KIND_TAX_LINES,
  ETF_MINIMUM_LINE,
  MINIMUM_NOT_READ_LINE,
  MUTUAL_FUND_MINIMUMS,
  WRAPPER_DEFAULT_CONFIRMED,
  WRAPPER_EXCEPTIONS,
  WRAPPER_INFO,
  fundMinimum,
  fundTaxFacts,
  fundWrapper,
} from '@/lib/data/fundTaxStructure'

const bylSymbol = (s: string) => FUND_CATALOG.find((f) => f.symbol === s)!

describe('wrapper classification', () => {
  it('classifies every commodity, crypto and currency fund deliberately — never by default', () => {
    const risky = FUND_CATALOG.filter((f) =>
      ['commodity', 'crypto', 'currency'].includes(f.category),
    )
    for (const f of risky) {
      const decided =
        f.symbol in WRAPPER_EXCEPTIONS ||
        (WRAPPER_DEFAULT_CONFIRMED as readonly string[]).includes(f.symbol)
      expect(decided, `${f.symbol} has no wrapper decision — read its filings before shipping it`).toBe(true)
    }
  })

  it('pins the filings-verified wrappers', () => {
    expect(fundWrapper(byhSym('GLD'))).toBe('grantor-metals')
    expect(fundWrapper(byhSym('IBIT'))).toBe('grantor-crypto')
    expect(fundWrapper(byhSym('FXE'))).toBe('grantor-currency')
    expect(fundWrapper(byhSym('DBC'))).toBe('partnership-k1')
    expect(fundWrapper(byhSym('PSLV'))).toBe('canadian-trust-pfic')
    // Measured 2026-12-22: these three file N-PORT, so no K-1 despite the category
    expect(fundWrapper(byhSym('PDBC'))).toBe('ric')
    expect(fundWrapper(byhSym('OILK'))).toBe('ric')
    expect(fundWrapper(byhSym('USDU'))).toBe('ric')
  })

  it('every exception names a fund that is in the catalog', () => {
    for (const sym of Object.keys(WRAPPER_EXCEPTIONS)) {
      expect(FUND_CATALOG.some((f) => f.symbol === sym), sym).toBe(true)
    }
  })
})

function byhSym(s: string) {
  return bylSymbol(s)
}

describe('tax facts', () => {
  it('adds the bond-kind income line for a tagged RIC bond fund', () => {
    const facts = fundTaxFacts(byhSym('MUB'))
    expect(facts.wrapper).toBe('ric')
    expect(facts.lines.some((l) => l.includes('exempt from federal income tax'))).toBe(true)
    const treasury = fundTaxFacts(byhSym('SHY'))
    expect(treasury.lines.some((l) => l.includes('exempt from state and local'))).toBe(true)
  })

  it('a K-1 fund names the form and the no-distribution tax risk', () => {
    const facts = fundTaxFacts(byhSym('USO'))
    expect(facts.taxForm).toContain('K-1')
    expect(facts.lines.join(' ')).toContain('sold nothing')
  })

  it('every target-maturity fund carries a bondKind, so its tax line is field-driven', () => {
    for (const f of FUND_CATALOG.filter((x) => x.category === 'bond-target')) {
      expect(f.bondKind, f.symbol).toBeTruthy()
      expect(f.terminationYear, f.symbol).toBeGreaterThan(2026)
    }
  })

  it('states kinds only — no rates, no dollar figures, no verdict words', () => {
    const RATE_FIGURE = /\d+(?:\.\d+)?\s*%|\$\s*\d|60\/40/
    const VERDICT = /\b(best|should|recommend(?:ed|s|ation)?|buy|sell)\b/i
    const copy = [
      ...Object.values(WRAPPER_INFO).flatMap((w) => [w.label, w.taxForm, ...w.lines]),
      ...Object.values(BOND_KIND_TAX_LINES),
      ETF_MINIMUM_LINE,
      MINIMUM_NOT_READ_LINE,
    ]
    for (const line of copy) {
      expect(line, line).not.toMatch(RATE_FIGURE)
      expect(line, line).not.toMatch(VERDICT)
    }
  })
})

describe('minimums', () => {
  it('every catalog mutual fund has a prospectus-read minimum with its accession', () => {
    for (const f of FUND_CATALOG.filter((x) => x.type === 'mutual')) {
      const min = MUTUAL_FUND_MINIMUMS[f.symbol]
      expect(min, `${f.symbol} minimum not read — read its prospectus, never guess`).toBeTruthy()
      expect(min.accession).toMatch(/^\d{10}-\d{2}-\d{6}$/)
    }
  })

  it('an ETF has no stated minimum, and that is a sentence, never a zero', () => {
    expect(fundMinimum(byhSym('VOO'))).toEqual({ kind: 'etf-shares' })
    expect(ETF_MINIMUM_LINE).toContain('bought by the share')
  })

  it('pins the stated figures the prospectuses gave', () => {
    expect(fundMinimum(byhSym('VTSAX'))).toMatchObject({ kind: 'stated', initialUsd: 3000 })
    expect(fundMinimum(byhSym('FXAIX'))).toMatchObject({ kind: 'stated', initialUsd: 0 })
    expect(fundMinimum(byhSym('AGTHX'))).toMatchObject({ kind: 'stated', initialUsd: 250 })
    expect(fundMinimum(byhSym('PIMIX'))).toMatchObject({ kind: 'stated', initialUsd: 1_000_000 })
  })

  it('a zero minimum only exists where the prospectus says so in words', () => {
    for (const [sym, min] of Object.entries(MUTUAL_FUND_MINIMUMS)) {
      if (min.initialUsd === 0) {
        expect(min.note, sym).toContain('no purchase minimum')
      }
    }
  })
})
