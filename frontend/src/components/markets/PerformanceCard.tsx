'use client'

import type { ReactNode } from 'react'
import { clsx } from 'clsx'
import { PERFORMANCE_WINDOWS, seriesAgeDays, type AssetPerformance } from '@/lib/data/assetPerformance'
import { RequiredCredits } from '@/components/ui/RequiredCredits'
import type { RequiredCredit } from '@/lib/data/dataSources'

// The one face of historic performance (D247): every asset page renders its
// 1M/3M/6M/YTD/1Y/3Y/5Y figures through this card, so a dash, a stale series
// and a missing source read the same on a coin, a stock, a fund, a commodity,
// a currency pair and a Treasury yield.
//
//   • `unit: 'percent'` colours gains and losses, the app-wide convention for
//     price changes. `unit: 'bp'` (Treasury yields) stays NEUTRAL: a rise in a
//     yield is not a gain or a loss, and colouring it would grade it.
//   • A window the series does not honestly cover is a dash, never a figure
//     measured from the series' own start wearing the window's label.
//   • A stale series (last value older than the helper's limit) shows why
//     nothing is shown instead of quietly showing old arithmetic.
//   • `unavailable` is the no-source state, worded by the caller (key-gated
//     macro symbols say what key would help).

export function PerformanceCard({
  title = 'Performance',
  perf,
  unit = 'percent',
  basis,
  credits = [],
  unavailable,
  className,
}: {
  title?: string
  /** Undefined while loading; the helper's result once the series arrived. */
  perf: AssetPerformance | undefined
  unit?: 'percent' | 'bp'
  /** One line naming what the figures are worked out from. */
  basis: ReactNode
  credits?: readonly RequiredCredit[]
  /** When set, replaces the figures: why there is nothing honest to show. */
  unavailable?: string | null
  className?: string
}) {
  const asOf = perf?.asOf != null ? new Date(perf.asOf * 1000).toISOString().slice(0, 10) : null
  const age = perf ? seriesAgeDays(perf.asOf) : null

  const value = (v: number | null): ReactNode => {
    if (v == null) return <span className="text-text-muted">—</span>
    if (unit === 'bp') {
      const bp = Math.round(v * 100)
      return <span className="text-text-primary">{bp > 0 ? '+' : ''}{bp} bp</span>
    }
    return (
      <span className={v >= 0 ? 'text-emerald-400' : 'text-red-400'}>
        {v > 0 ? '+' : ''}{v.toFixed(2)}%
      </span>
    )
  }

  return (
    <div className={clsx('rounded-card border border-border bg-bg-card p-4', className)}>
      <h3 className="text-xs font-semibold text-text-muted uppercase tracking-wider mb-3">{title}</h3>

      {unavailable ? (
        <p className="text-sm text-text-muted">{unavailable}</p>
      ) : perf?.stale ? (
        <p className="text-sm text-text-muted">
          The latest value in this series is {age} days old, so no figures are shown.
        </p>
      ) : (
        <div className="grid grid-cols-4 sm:grid-cols-7 gap-x-4 gap-y-3" aria-busy={perf === undefined}>
          {PERFORMANCE_WINDOWS.map((w) => (
            <div key={w.key} className="min-w-0">
              <div className="text-[10px] text-text-muted uppercase">{w.label}</div>
              <div className="font-mono tabular-nums text-sm">
                {perf === undefined ? <span className="text-text-muted">…</span> : value(perf.windows[w.key])}
              </div>
            </div>
          ))}
        </div>
      )}

      <p className="mt-3 text-[11px] text-text-muted">
        {basis}
        {asOf && !perf?.stale && !unavailable && <> · to <span className="font-mono">{asOf}</span></>}
        <RequiredCredits credits={credits} separated className="ml-1.5" />
      </p>
    </div>
  )
}
