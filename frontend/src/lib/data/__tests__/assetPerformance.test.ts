import { describe, expect, it } from 'vitest'
import {
  BASELINE_TOLERANCE_DAYS,
  PERFORMANCE_WINDOWS,
  STALE_AFTER_DAYS,
  performanceFromPoints,
  seriesAgeDays,
  yieldChangesFromPoints,
  type PerfPoint,
} from '../assetPerformance'

// The performance helper (D247). Every rule here is one the card relies on:
// a wrong null is a missing figure, but a wrong figure is a fabrication.

const DAY = 86_400
const NOW = new Date('2026-12-05T12:00:00Z')
const nowSec = Math.floor(NOW.getTime() / 1000)

/** A daily series of `days` points ending yesterday, value = 100 + i (oldest lowest). */
function dailySeries(days: number, value: (i: number) => number = (i) => 100 + i): PerfPoint[] {
  const points: PerfPoint[] = []
  for (let i = 0; i < days; i++) {
    points.push({ time: nowSec - (days - i) * DAY, value: value(i) })
  }
  return points
}

describe('performanceFromPoints', () => {
  it('computes every window from a long daily series', () => {
    // Flat at 100 until each boundary, so each window has a known baseline.
    const perf = performanceFromPoints(dailySeries(6 * 365, () => 100), NOW)
    for (const w of PERFORMANCE_WINDOWS) expect(perf.windows[w.key], w.key).toBe(0)
    expect(perf.stale).toBe(false)
    expect(perf.asOf).toBe(nowSec - DAY)
  })

  it('measures the percent change against the value at the window start', () => {
    // A step 20 days ago sits inside every window: each baseline reads 100.
    const perf = performanceFromPoints(dailySeries(400, (i) => (i < 400 - 20 ? 100 : 110)), NOW)
    expect(perf.windows.m1).toBeCloseTo(10, 1)
    expect(perf.windows.y1).toBeCloseTo(10, 1)
  })

  it('a window the series does not reach is null, never measured from the series start', () => {
    const perf = performanceFromPoints(dailySeries(200), NOW)
    expect(perf.windows.m1).not.toBeNull()
    expect(perf.windows.m6).not.toBeNull()
    expect(perf.windows.y1).toBeNull()
    expect(perf.windows.y3).toBeNull()
    expect(perf.windows.y5).toBeNull()
  })

  it('a hole at the window start reads null — a baseline past the tolerance is not a baseline', () => {
    // Daily series, but the stretch from 45 to 25 days ago is missing: the 1M
    // target (~35 days back on this calendar) has no point within tolerance…
    const points = dailySeries(400).filter((p) => {
      const age = (nowSec - p.time) / DAY
      return age < 25 || age > 25 + BASELINE_TOLERANCE_DAYS + 31
    })
    const perf = performanceFromPoints(points, NOW)
    expect(perf.windows.m1).toBeNull()
    // …while windows whose starts the series still covers keep their figures.
    expect(perf.windows.y1).not.toBeNull()
  })

  it('weekly points carry the long windows (3Y/5Y)', () => {
    const points: PerfPoint[] = []
    for (let i = 0; i < 520; i++) points.push({ time: nowSec - (520 - i) * 7 * DAY, value: 100 })
    const perf = performanceFromPoints(points, NOW)
    expect(perf.windows.y3).toBe(0)
    expect(perf.windows.y5).toBe(0)
  })

  it('YTD needs a value from the previous calendar year', () => {
    // Series starting 2026-02-01 has no 2025 close: YTD must be null.
    const feb = Math.floor(Date.UTC(2026, 1, 1) / 1000)
    const points: PerfPoint[] = []
    for (let t = feb; t < nowSec; t += DAY) points.push({ time: t, value: 100 })
    expect(performanceFromPoints(points, NOW).windows.ytd).toBeNull()
    // A series reaching into December 2025 has one.
    expect(performanceFromPoints(dailySeries(400), NOW).windows.ytd).not.toBeNull()
  })

  it('a stale series reports stale and every window null', () => {
    const old = dailySeries(400).filter((p) => nowSec - p.time > (STALE_AFTER_DAYS + 1) * DAY)
    const perf = performanceFromPoints(old, NOW)
    expect(perf.stale).toBe(true)
    for (const w of PERFORMANCE_WINDOWS) expect(perf.windows[w.key], w.key).toBeNull()
    expect(seriesAgeDays(perf.asOf, NOW)).toBeGreaterThan(STALE_AFTER_DAYS)
  })

  it('an empty or junk series is empty, not an error', () => {
    const perf = performanceFromPoints([{ time: NaN, value: 1 }, { time: nowSec, value: Infinity }], NOW)
    expect(perf.asOf).toBeNull()
    expect(perf.stale).toBe(false)
    for (const w of PERFORMANCE_WINDOWS) expect(perf.windows[w.key]).toBeNull()
  })

  it('a zero baseline is null, never a division by zero', () => {
    const points = dailySeries(60, (i) => (i < 40 ? 0 : 50))
    expect(performanceFromPoints(points, NOW).windows.m1).toBeNull()
  })

  it('month arithmetic clamps to the month end (Mar 31 − 1 month = Feb 28)', () => {
    const march = new Date('2026-03-31T12:00:00Z')
    const marchSec = Math.floor(march.getTime() / 1000)
    const points: PerfPoint[] = []
    for (let i = 0; i < 90; i++) points.push({ time: marchSec - (90 - i) * DAY, value: 100 })
    // Must not throw or skip the window; Feb 28 exists in the series.
    expect(performanceFromPoints(points, march).windows.m1).toBe(0)
  })
})

describe('yieldChangesFromPoints', () => {
  it('reports the change in level, not a percent return', () => {
    // 4.00% until 20 days ago, 4.45% since: the figure is +0.45 points, not +11.25%.
    const points = dailySeries(400, (i) => (i < 400 - 20 ? 4.0 : 4.45))
    const perf = yieldChangesFromPoints(points, NOW)
    expect(perf.windows.m1).toBeCloseTo(0.45, 2)
    expect(perf.windows.y1).toBeCloseTo(0.45, 2)
  })

  it('shares the coverage rules: unreached windows are null', () => {
    const perf = yieldChangesFromPoints(dailySeries(100, () => 4.2), NOW)
    expect(perf.windows.m1).toBe(0)
    expect(perf.windows.y1).toBeNull()
    expect(perf.windows.y5).toBeNull()
  })
})
