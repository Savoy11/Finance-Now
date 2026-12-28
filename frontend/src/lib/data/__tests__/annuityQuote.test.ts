import { describe, expect, it } from 'vitest'
import {
  ANNUITY_FACTS,
  ANNUITY_KINDS,
  ANNUITY_RATE_NOT_YIELD,
  ANNUITY_TAX_CHARACTER,
  computeAnnuityQuote,
} from '@/lib/data/annuityQuote'

describe('computeAnnuityQuote', () => {
  const q = computeAnnuityQuote({ premiumUsd: 100_000, monthlyPayoutUsd: 550 })

  it('computes the annual payout and the implied payout rate', () => {
    expect(q.ok).toBe(true)
    expect(q.annualPayoutUsd).toBe(6600)
    expect(q.impliedPayoutRatePct).toBe(6.6)
  })

  it('computes years until cumulative payments equal the premium', () => {
    expect(q.yearsToReturnPremium).toBe(15.2)
  })

  it('lays out the cumulative schedule against the premium', () => {
    expect(q.schedule[0]).toEqual({ yearNumber: 1, cumulativePaidUsd: 6600, pctOfPremium: 6.6 })
    const y16 = q.schedule[15]
    expect(y16.cumulativePaidUsd).toBe(105_600)
    expect(y16.pctOfPremium).toBeGreaterThan(100)
    expect(q.schedule).toHaveLength(30)
  })

  it('carries the not-a-yield sentence on every result', () => {
    expect(q.rateNote).toBe(ANNUITY_RATE_NOT_YIELD)
    expect(ANNUITY_RATE_NOT_YIELD).toContain('not a yield')
  })

  it('refuses a missing premium or payment in plain words', () => {
    expect(computeAnnuityQuote({ premiumUsd: 0, monthlyPayoutUsd: 550 }).ok).toBe(false)
    expect(computeAnnuityQuote({ premiumUsd: 100_000, monthlyPayoutUsd: 0 }).ok).toBe(false)
    expect(computeAnnuityQuote({ premiumUsd: NaN, monthlyPayoutUsd: 550 }).reason).toContain('premium')
  })

  it('bounds the schedule length', () => {
    expect(computeAnnuityQuote({ premiumUsd: 1000, monthlyPayoutUsd: 10, scheduleYears: 500 }).schedule).toHaveLength(60)
    expect(computeAnnuityQuote({ premiumUsd: 1000, monthlyPayoutUsd: 10, scheduleYears: 0 }).schedule).toHaveLength(1)
  })
})

describe('annuity facts — the calculator posture', () => {
  const RATE_FIGURE = /\d+(?:\.\d+)?\s*%|\$\s*\d/
  const VERDICT = /\b(best|should|recommend(?:ed|s|ation)?|buy|sell)\b/i
  const ALL_COPY = [
    ...ANNUITY_FACTS,
    ...ANNUITY_TAX_CHARACTER,
    ...ANNUITY_KINDS.flatMap((k) => [k.name, k.what]),
    ANNUITY_RATE_NOT_YIELD,
  ]

  it('states kinds and facts with no rates, dollar figures or verdict words', () => {
    for (const line of ALL_COPY) {
      expect(line, line).not.toMatch(RATE_FIGURE)
      expect(line, line).not.toMatch(VERDICT)
    }
  })

  it('names the load-bearing differences from bonds and CDs', () => {
    const joined = ANNUITY_FACTS.join(' ')
    expect(joined).toContain('no FDIC insurance')
    expect(joined).toContain('surrender')
    expect(joined).toContain('guaranty')
  })

  it('covers the five kinds, variable marked as the SEC-regulated one', () => {
    expect(ANNUITY_KINDS.map((k) => k.id)).toEqual([
      'fixed', 'fixed-indexed', 'variable', 'immediate', 'deferred-income',
    ])
    expect(ANNUITY_KINDS.find((k) => k.id === 'variable')?.what).toContain('SEC')
  })
})
