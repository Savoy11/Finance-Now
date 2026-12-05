// Trailing-return math shared by /live-data/security-returns.
// Kept out of the route file because Next.js route modules may only export
// handlers/config.

export interface CloseSeries {
  closes: number[]
  timestamps: number[]
  /**
   * False when ANY close in the series fell back to the unadjusted price because
   * the provider omitted `adjClose`. Not a quality score — one unadjusted close
   * inside a window is enough to distort every return computed across it.
   */
  adjusted?: boolean
}

export interface SecurityReturns {
  m1: number | null
  m3: number | null
  m6: number | null
  ytd: number | null
  y1: number | null
  /** Null unless the series was fetched long AND reaches back far enough — a
   *  2.5-year series never reports a "3Y" figure measured from its own start. */
  y3: number | null
  y5: number | null
  /**
   * ⚠ False means these figures were computed on UNADJUSTED closes, so a split
   * or distribution inside the window distorts them — a 4:1 split reads as -75%.
   *
   * Owner decision T-401 (2026-09-22): serve them, but say so. The alternative
   * considered was refusing to serve unadjusted returns at all, which is the
   * stricter reading of this repo's "not available rather than fabricated" rule;
   * it was not chosen because there is no free, held provider with adjusted
   * closes across funds (docs/decisions/2026-09-18-owner-decisions.md), so
   * refusing would have emptied the funds Returns column rather than improved it.
   *
   * Absent (undefined) means the question does not arise — no fallback occurred.
   */
  adjusted?: boolean
}

function pctChange(from: number | undefined, to: number | undefined): number | null {
  if (from == null || to == null || from === 0) return null
  return Number((((to - from) / from) * 100).toFixed(2))
}

/** Trailing-window returns from ~1y of daily closes. */
export function computeReturns(series: CloseSeries, nowYear: number): SecurityReturns {
  const { closes, timestamps } = series
  const last = closes[closes.length - 1]
  const at = (tradingDaysBack: number) =>
    tradingDaysBack < closes.length ? closes[closes.length - 1 - tradingDaysBack] : undefined

  // First close of the current calendar year; YTD baseline is the close before it.
  let ytdBase: number | undefined
  if (timestamps.length === closes.length) {
    const idx = timestamps.findIndex((t) => new Date(t * 1000).getUTCFullYear() === nowYear)
    if (idx > 0) ytdBase = closes[idx - 1]
    else if (idx === 0) ytdBase = closes[0]
  }

  return {
    m1: pctChange(at(21), last),
    m3: pctChange(at(63), last),
    // The longer windows (D247) have NO fall-back-to-start: y1's exists for a
    // series a few sessions short of a year, but a series that reaches only
    // half a window must read null rather than wear the window's label.
    m6: pctChange(at(126), last),
    ytd: pctChange(ytdBase, last),
    // ~252 trading days; fall back to the series start if slightly short.
    y1: pctChange(at(251) ?? (closes.length >= 200 ? closes[0] : undefined), last),
    y3: pctChange(at(756), last),
    y5: pctChange(at(1260), last),
    // Carried through verbatim, never inferred: only the fetcher knows whether a
    // close fell back to the unadjusted price, and a figure that cannot say how
    // it was computed is the thing T-401 was about.
    ...(series.adjusted === undefined ? {} : { adjusted: series.adjusted }),
  }
}
