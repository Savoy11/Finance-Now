import { describe, expect, it } from 'vitest'
import {
  FED_DECISIONS,
  FED_DECISIONS_LAST_VERIFIED,
  FED_DECISIONS_STALE_AFTER_DAYS,
  currentFedDecision,
  fedRangeLabel,
  fedTargetRangeSeries,
  getFedDecisionsProvenance,
  recentFedDecisions,
} from '@/lib/data/fedDecisions'
import { FOMC_MEETINGS } from '@/lib/data/fomcCalendar'

// The Fed decisions table is hand-kept, so the guards are structural: a typo'd
// range or a misdated row must fail here, not render.

describe('FED_DECISIONS table', () => {
  it('is strictly date-ascending', () => {
    for (let i = 1; i < FED_DECISIONS.length; i++) {
      expect(FED_DECISIONS[i].date > FED_DECISIONS[i - 1].date).toBe(true)
    }
  })

  it('every target range is a quarter-point band with lower below upper', () => {
    for (const d of FED_DECISIONS) {
      expect(d.upperPct - d.lowerPct).toBeCloseTo(0.25, 10)
    }
  })

  it('a hold keeps the previous range; a raise moves it up; a cut moves it down', () => {
    for (let i = 1; i < FED_DECISIONS.length; i++) {
      const prev = FED_DECISIONS[i - 1]
      const d = FED_DECISIONS[i]
      if (d.action === 'hold') {
        expect(d.lowerPct).toBe(prev.lowerPct)
        expect(d.upperPct).toBe(prev.upperPct)
      } else if (d.action === 'raise') {
        expect(d.lowerPct).toBeGreaterThan(prev.lowerPct)
      } else {
        expect(d.lowerPct).toBeLessThan(prev.lowerPct)
      }
    }
  })

  it('every decision in the FOMC calendar’s years falls on a meeting’s decision day', () => {
    const decisionDays = new Set(FOMC_MEETINGS.map((m) => m.end))
    const firstCalendarYear = FOMC_MEETINGS[0].end.slice(0, 4)
    for (const d of FED_DECISIONS) {
      if (d.date.slice(0, 4) < firstCalendarYear) continue
      expect(decisionDays.has(d.date), `${d.date} is not an FOMC decision day`).toBe(true)
    }
  })

  it('the verification date is not before the newest row — the compile covered the whole table', () => {
    expect(FED_DECISIONS_LAST_VERIFIED >= FED_DECISIONS[FED_DECISIONS.length - 1].date).toBe(true)
  })

  it('only unscheduled meetings appear before 2022, and both carry a note saying so', () => {
    for (const d of FED_DECISIONS) {
      if (d.date < '2022-01-01') expect(d.note).toMatch(/Unscheduled/)
    }
  })
})

describe('helpers', () => {
  it('currentFedDecision picks the newest decision on or before now', () => {
    const atYearEnd = currentFedDecision(new Date('2026-12-16T12:00:00Z'))
    expect(atYearEnd.date).toBe('2026-12-09')
    expect(fedRangeLabel(atYearEnd)).toBe('4.00–4.25%')

    const beforeDecember = currentFedDecision(new Date('2026-12-08T12:00:00Z'))
    expect(beforeDecember.date).toBe('2026-10-28')
    expect(fedRangeLabel(beforeDecember)).toBe('3.75–4.00%')
  })

  it('recentFedDecisions returns newest first and never a future row', () => {
    const recent = recentFedDecisions(3, new Date('2026-12-16T12:00:00Z'))
    expect(recent.map((d) => d.date)).toEqual(['2026-12-09', '2026-10-28', '2026-09-16'])
  })

  it('the step series ends at the range in force', () => {
    const now = new Date('2026-12-16T12:00:00Z')
    const series = fedTargetRangeSeries(now)
    const last = series[series.length - 1]
    expect(last.date).toBe('2026-12-09')
    expect(last.midPct).toBeCloseTo(4.125, 10)
  })

  it('provenance is injectable and goes stale past the window', () => {
    const fresh = getFedDecisionsProvenance(new Date(`${FED_DECISIONS_LAST_VERIFIED}T12:00:00Z`))
    expect(fresh.stale).toBe(false)
    expect(fresh.confidence).toBe('high')

    const past = new Date(
      new Date(`${FED_DECISIONS_LAST_VERIFIED}T12:00:00Z`).getTime() +
        (FED_DECISIONS_STALE_AFTER_DAYS + 2) * 86_400_000,
    )
    expect(getFedDecisionsProvenance(past).stale).toBe(true)
  })
})
