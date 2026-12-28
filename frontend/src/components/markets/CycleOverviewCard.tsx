'use client'

import { useMemo } from 'react'
import Link from 'next/link'
import { useQuery } from '@tanstack/react-query'
import { Orbit } from 'lucide-react'
import { useIsClient } from '@/hooks/useIsClient'
import { currentFedDecision, fedRangeLabel } from '@/lib/data/fedDecisions'
import { indicatorPeriodLabel } from '@/lib/data/economicIndicators'
import type { EconomicIndicatorsResponse } from '@/app/live-data/economic-indicators/route'

// Compact cycle card for the Macro overview (the MacroCalendarCard full/compact
// pattern): the Fed's current range and the two headline BLS readings, linking
// to /macro/cycle for the rest. Readings it does not have render nothing —
// never a guessed figure.

const STALE_MS = 1000 * 60 * 30

export function CycleOverviewCard() {
  const isClient = useIsClient()
  const now = useMemo(() => (isClient ? new Date() : null), [isClient])
  const { data } = useQuery<EconomicIndicatorsResponse>({
    queryKey: ['economic-indicators'],
    queryFn: () => fetch('/live-data/economic-indicators').then((r) => r.json()),
    staleTime: STALE_MS,
  })
  const current = now ? currentFedDecision(now) : null
  const inflation = data?.inflation.ok ? data.inflation.latest : null
  const unemployment = data?.unemployment.ok ? data.unemployment.latest : null

  return (
    <section aria-labelledby="cycle-overview-heading" className="rounded-card border border-border bg-bg-card p-4 space-y-2">
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <Orbit size={15} className="text-accent-blue" aria-hidden />
          <h2 id="cycle-overview-heading" className="text-sm font-semibold text-text-primary">Economic cycle</h2>
        </div>
        <Link href="/macro/cycle" className="text-xs text-accent-blue hover:underline">All readings →</Link>
      </div>
      <ul className="space-y-1 text-xs text-text-secondary">
        {current && (
          <li>
            Fed target range: <span className="font-medium text-text-primary">{fedRangeLabel(current)}</span>
            <span className="text-text-muted"> since {current.date} (Federal Reserve Board)</span>
          </li>
        )}
        {inflation && (
          <li>
            CPI inflation: <span className="font-medium text-text-primary">{inflation.value.toFixed(1)}%</span>
            <span className="text-text-muted"> over the 12 months to {indicatorPeriodLabel(inflation.period)} (BLS)</span>
          </li>
        )}
        {unemployment && (
          <li>
            Unemployment: <span className="font-medium text-text-primary">{unemployment.value.toFixed(1)}%</span>
            <span className="text-text-muted"> in {indicatorPeriodLabel(unemployment.period)} (BLS)</span>
          </li>
        )}
        {!current && !inflation && !unemployment && <li className="text-text-muted">Loading the readings…</li>}
      </ul>
    </section>
  )
}
