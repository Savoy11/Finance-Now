import { describe, expect, it } from 'vitest'
import {
  buildLadderPlan,
  LADDER_KIND_LABELS,
  LADDER_RUNG_KINDS,
  parYieldAtYears,
  RUNG_TAX_CHARACTER,
  splitAmountUsd,
  targetMaturityFund,
  targetMaturityYears,
  type CurvePoint,
} from '@/lib/data/bondLadderPlanner'

const CURVE: CurvePoint[] = [
  { years: 1, parYieldPct: 4.0 },
  { years: 2, parYieldPct: 4.2 },
  { years: 3, parYieldPct: 4.3 },
  { years: 5, parYieldPct: 4.5 },
  { years: 7, parYieldPct: 4.6 },
  { years: 10, parYieldPct: 4.8 },
  { years: 30, parYieldPct: 5.0 },
]

describe('splitAmountUsd', () => {
  it('splits cent-exactly, remainder to the earliest rungs', () => {
    const parts = splitAmountUsd(10_000, 3)
    expect(parts).toEqual([3333.34, 3333.33, 3333.33])
    expect(Math.round(parts.reduce((s, p) => s + p, 0) * 100) / 100).toBe(10_000)
  })
  it('returns nothing for a zero amount or zero parts', () => {
    expect(splitAmountUsd(0, 3)).toEqual([])
    expect(splitAmountUsd(100, 0)).toEqual([])
  })
})

describe('parYieldAtYears', () => {
  it('serves a published point as published', () => {
    expect(parYieldAtYears(CURVE, 5)).toEqual({ valuePct: 4.5, interpolated: false })
  })
  it('interpolates between published points and says so', () => {
    expect(parYieldAtYears(CURVE, 4)).toEqual({ valuePct: 4.4, interpolated: true })
  })
  it('never extrapolates outside the curve', () => {
    expect(parYieldAtYears(CURVE, 0.5)).toBeNull()
    expect(parYieldAtYears(CURVE, 40)).toBeNull()
  })
})

describe('targetMaturityFund / targetMaturityYears', () => {
  it('finds the catalog fund for a year and kind', () => {
    expect(targetMaturityFund(2029, 'treasury-etf')?.symbol).toBe('IBTJ')
    expect(targetMaturityFund(2029, 'corporate-etf')?.symbol).toBe('IBDU')
    expect(targetMaturityFund(2029, 'municipal-etf')?.symbol).toBe('IBMR')
  })
  it('answers null for a year the catalog cannot ladder', () => {
    expect(targetMaturityFund(2026, 'treasury-etf')).toBeNull()
    expect(targetMaturityFund(2040, 'municipal-etf')).toBeNull()
  })
  it('lists 2027 through 2035 for each ETF kind, and nothing for the rest', () => {
    const years = Array.from({ length: 9 }, (_, i) => 2027 + i)
    expect(targetMaturityYears('treasury-etf')).toEqual(years)
    expect(targetMaturityYears('corporate-etf')).toEqual(years)
    expect(targetMaturityYears('municipal-etf')).toEqual(years)
    expect(targetMaturityYears('treasury')).toEqual([])
    expect(targetMaturityYears('cd')).toEqual([])
  })
})

describe('buildLadderPlan', () => {
  const plan = buildLadderPlan({
    amountUsd: 50_000,
    currentYear: 2026,
    curve: CURVE,
    rungs: [
      { year: 2027, kind: 'cd' },
      { year: 2029, kind: 'treasury' },
      { year: 2030, kind: 'treasury-etf' },
      { year: 2031, kind: 'municipal-etf', typedRatePct: 3.1 },
      { year: 2033, kind: 'cd' },
    ],
  })

  it('prices a Treasury rung off the curve, naming interpolation when used', () => {
    const t = plan.rungs.find((r) => r.kind === 'treasury')!
    expect(t.figure?.basis).toBe('par-curve')
    expect(t.figure?.valuePct).toBe(4.3)
    const p4 = buildLadderPlan({
      amountUsd: 1000, currentYear: 2026, curve: CURVE,
      rungs: [{ year: 2030, kind: 'treasury' }],
    })
    expect(p4.rungs[0].figure?.basis).toBe('par-curve-interpolated')
    expect(p4.rungs[0].figure?.valuePct).toBe(4.4)
  })

  it('prices a CD rung off the FDIC exact term and carries the source line', () => {
    const cd1 = plan.rungs.find((r) => r.year === 2027)!
    expect(cd1.figure?.basis).toBe('fdic-average')
    expect(cd1.figure?.valuePct).toBe(1.84) // 12-month published average
    expect(cd1.figure?.sourceLine).toContain('Calculations: FDIC')
  })

  it('gives no figure for a CD term the FDIC does not publish', () => {
    const cd7 = plan.rungs.find((r) => r.year === 2033)!
    expect(cd7.figure).toBeNull()
    expect(cd7.figureUnavailable).toContain('84-month')
  })

  it('shows an ETF rung as its fund + fee, with no yield unless typed (D166)', () => {
    const etf = plan.rungs.find((r) => r.year === 2030)!
    expect(etf.fund?.symbol).toBe('IBTK')
    expect(etf.fund?.expenseRatioPct).toBe(0.07)
    expect(etf.figure).toBeNull()
    expect(etf.figureUnavailable).toContain('D166')
  })

  it('lets a typed rate stand in, labeled as typed', () => {
    const typed = plan.rungs.find((r) => r.year === 2031)!
    expect(typed.figure?.basis).toBe('typed')
    expect(typed.figure?.valuePct).toBe(3.1)
    expect(typed.fund?.symbol).toBe('IBMT')
  })

  it('averages only the figured rungs, weighted, and reports the coverage', () => {
    // figured: 2027 cd 1.84, 2029 treasury 4.3, 2031 typed 3.1 — each 10k of 50k
    expect(plan.figuredPct).toBe(60)
    expect(plan.weightedAvgPct).toBe(3.08)
  })

  it('splits the amount across rungs exactly', () => {
    expect(plan.rungs.map((r) => r.amountUsd)).toEqual([10_000, 10_000, 10_000, 10_000, 10_000])
    expect(plan.totalUsd).toBe(50_000)
  })

  it('refuses a rung that does not mature after this year', () => {
    const bad = buildLadderPlan({
      amountUsd: 1000, currentYear: 2026, curve: CURVE,
      rungs: [{ year: 2026, kind: 'treasury' }],
    })
    expect(bad.ok).toBe(false)
    expect(bad.reason).toContain('2026')
  })

  it('names a missing catalog fund rather than inventing a rung', () => {
    const p = buildLadderPlan({
      amountUsd: 1000, currentYear: 2026, curve: CURVE,
      rungs: [{ year: 2040, kind: 'corporate-etf' }],
    })
    expect(p.rungs[0].fund).toBeNull()
    expect(p.rungs[0].atMaturity).toContain('no corporate maturity ETF terminating in 2040')
    expect(p.rungs[0].atMaturity).toContain('2027–2035')
    // The D166 line points a reader at the fund's page — with no fund there is
    // no page, so the no-figure reason must be the missing fund, not D166.
    expect(p.rungs[0].figureUnavailable).toBe('No fund, so no published figure for this rung.')
    expect(p.rungs[0].figureUnavailable).not.toContain('D166')
  })

  it('a typed rate on a fundless rung still figures, with the no-fund fact kept', () => {
    const p = buildLadderPlan({
      amountUsd: 1000, currentYear: 2026, curve: CURVE,
      rungs: [{ year: 2040, kind: 'corporate-etf', typedRatePct: 5.5 }],
    })
    expect(p.rungs[0].figure?.basis).toBe('typed')
    expect(p.rungs[0].atMaturity).toContain('no corporate maturity ETF terminating in 2040')
  })
})

describe('wording — the calculator posture', () => {
  const RATE_FIGURE = /\d+(?:\.\d+)?\s*%|\$\s*\d/
  const VERDICT = /\b(best|should|recommend(?:ed|s|ation)?|buy|sell)\b/i

  it('tax-character lines carry kinds only — no rates, no dollar figures', () => {
    for (const kind of LADDER_RUNG_KINDS) {
      for (const line of RUNG_TAX_CHARACTER[kind]) {
        expect(line).not.toMatch(RATE_FIGURE)
        expect(line).not.toMatch(VERDICT)
      }
    }
  })

  it('kind labels and plan copy carry no verdict words', () => {
    for (const kind of LADDER_RUNG_KINDS) expect(LADDER_KIND_LABELS[kind]).not.toMatch(VERDICT)
    const plan = buildLadderPlan({
      amountUsd: 1000, currentYear: 2026, curve: CURVE,
      rungs: [{ year: 2028, kind: 'treasury' }],
    })
    for (const note of plan.methodNotes) expect(note).not.toMatch(VERDICT)
    for (const r of plan.rungs) expect(r.atMaturity).not.toMatch(VERDICT)
  })
})
