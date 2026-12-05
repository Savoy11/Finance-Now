// Historic performance of one asset over standard windows (D247, 2026-12-05):
// 1M, 3M, 6M, YTD, 1Y, 3Y and 5Y, worked out from a series of dated closing
// values. Pure — the pages fetch, this computes. One function serves every
// asset type:
//
//   • coins, stocks, funds, commodities, currency pairs → performanceFromPoints
//     (percent change of the latest value against the value at the window's
//     start);
//   • Treasury yields → yieldChangesFromPoints (the CHANGE IN LEVEL, in
//     percentage points — a yield is not a price, so a "% return" on one is a
//     category error; the D137 precedent is changes worked out for the reader).
//
// The rules, each chosen over a quieter failure:
//   • The baseline is the latest value AT OR BEFORE the window's start, but
//     only within BASELINE_TOLERANCE_DAYS of it — a series with a hole where
//     the window starts gives null, never a figure quietly computed across
//     the hole.
//   • A window the series does not reach is null, never "since listing" worn
//     as a 3-year figure.
//   • YTD needs a value from the previous calendar year. A series that starts
//     mid-year has no YTD baseline and reads null, not "since the series began".
//   • A series whose last value is older than STALE_AFTER_DAYS reports
//     stale: every window null, with the age carried so the page can say why.
//     A delisted coin's frozen series must not read as "+2% this month".
//
// `now` is injectable so every edge is testable (house rule).

export interface PerfPoint {
  /** Unix seconds. */
  time: number
  value: number
}

export type PerfWindowKey = 'm1' | 'm3' | 'm6' | 'ytd' | 'y1' | 'y3' | 'y5'

export const PERFORMANCE_WINDOWS: ReadonlyArray<{ key: PerfWindowKey; label: string; months: number | 'ytd' }> = [
  { key: 'm1', label: '1M', months: 1 },
  { key: 'm3', label: '3M', months: 3 },
  { key: 'm6', label: '6M', months: 6 },
  { key: 'ytd', label: 'YTD', months: 'ytd' },
  { key: 'y1', label: '1Y', months: 12 },
  { key: 'y3', label: '3Y', months: 36 },
  { key: 'y5', label: '5Y', months: 60 },
]

/** A baseline more than this many days before the window's start is a hole, not a baseline. */
export const BASELINE_TOLERANCE_DAYS = 14

/** A series whose last value is older than this is not current enough to report on. */
export const STALE_AFTER_DAYS = 14

export interface AssetPerformance {
  /** Unix seconds of the last value the figures are measured to; null when the series is empty. */
  asOf: number | null
  /** True when the series' last value is older than STALE_AFTER_DAYS: every window is null. */
  stale: boolean
  /** Percent change per window (yieldChangesFromPoints: percentage points), null where the series does not honestly cover it. */
  windows: Record<PerfWindowKey, number | null>
}

const EMPTY: Record<PerfWindowKey, number | null> = {
  m1: null, m3: null, m6: null, ytd: null, y1: null, y3: null, y5: null,
}

const DAY_S = 86_400

/** Points sorted ascending by time, one per timestamp, non-finite values dropped. */
function clean(points: readonly PerfPoint[]): PerfPoint[] {
  const byTime = new Map<number, number>()
  for (const p of points) {
    if (!Number.isFinite(p.time) || !Number.isFinite(p.value)) continue
    byTime.set(p.time, p.value)
  }
  return [...byTime.entries()].sort(([a], [b]) => a - b).map(([time, value]) => ({ time, value }))
}

/** The latest point at or before `targetSec`, if it is within the tolerance of it. */
function baselineAt(points: readonly PerfPoint[], targetSec: number): PerfPoint | null {
  let candidate: PerfPoint | null = null
  for (const p of points) {
    if (p.time > targetSec) break
    candidate = p
  }
  if (!candidate) return null
  return targetSec - candidate.time <= BASELINE_TOLERANCE_DAYS * DAY_S ? candidate : null
}

/** `months` back from `now`, by calendar months (UTC), clamped to the month's end (Mar 31 − 1mo = Feb 28/29). */
function monthsBack(now: Date, months: number): number {
  const y = now.getUTCFullYear()
  const m = now.getUTCMonth() - months
  const lastOfTarget = new Date(Date.UTC(y, m + 1, 0)).getUTCDate()
  const d = Math.min(now.getUTCDate(), lastOfTarget)
  return Math.floor(Date.UTC(y, m, d, now.getUTCHours(), now.getUTCMinutes()) / 1000)
}

function compute(
  points: readonly PerfPoint[],
  now: Date,
  diff: (base: number, last: number) => number | null
): AssetPerformance {
  const series = clean(points)
  const last = series[series.length - 1]
  if (!last) return { asOf: null, stale: false, windows: { ...EMPTY } }

  const nowSec = Math.floor(now.getTime() / 1000)
  if (nowSec - last.time > STALE_AFTER_DAYS * DAY_S) {
    return { asOf: last.time, stale: true, windows: { ...EMPTY } }
  }

  const windows = { ...EMPTY }
  for (const w of PERFORMANCE_WINDOWS) {
    let target: number
    if (w.months === 'ytd') {
      // The baseline is the last value of the previous calendar year, so the
      // target is the moment this year began.
      target = Math.floor(Date.UTC(now.getUTCFullYear(), 0, 1) / 1000)
    } else {
      target = monthsBack(now, w.months)
    }
    // A baseline on or after the series' last point would measure nothing.
    const base = baselineAt(series, target)
    if (!base || base.time >= last.time) continue
    windows[w.key] = diff(base.value, last.value)
  }
  return { asOf: last.time, stale: false, windows }
}

const round2 = (n: number) => Number(n.toFixed(2))

/** Percent change of the latest value against each window's baseline. */
export function performanceFromPoints(points: readonly PerfPoint[], now: Date = new Date()): AssetPerformance {
  return compute(points, now, (base, last) => (base === 0 ? null : round2(((last - base) / base) * 100)))
}

/**
 * For Treasury yields: the CHANGE IN LEVEL per window, in percentage points
 * (a move from 4.20% to 4.65% over three months reads +0.45), never a "% return".
 */
export function yieldChangesFromPoints(points: readonly PerfPoint[], now: Date = new Date()): AssetPerformance {
  return compute(points, now, (base, last) => round2(last - base))
}

/** How many days old the series' last value is, for the stale notice. */
export function seriesAgeDays(asOf: number | null, now: Date = new Date()): number | null {
  if (asOf == null) return null
  return Math.floor((Math.floor(now.getTime() / 1000) - asOf) / DAY_S)
}
