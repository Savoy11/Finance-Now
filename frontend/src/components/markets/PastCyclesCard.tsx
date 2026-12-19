'use client'

import { History } from 'lucide-react'
import { ProvenanceNotice } from '@/components/ui/ProvenanceNotice'
import {
  PAST_CYCLES_FRAMING,
  PAST_CYCLE_EPISODES,
  getPastCyclesProvenance,
  stockMovePct,
} from '@/lib/data/pastCycles'

// The "what types of investments" half of T-485, in the shape D253 decided:
// what actually happened in named past periods — dated, sourced, derived where
// derivable — never a mapping from today's readings to a list. The remaining
// advice-adjacency is counsel question A17; pastCycles.test.ts bans verdict
// words from the copy and this card from dropping the framing line.

export function PastCyclesCard() {
  const prov = getPastCyclesProvenance()
  return (
    <section aria-labelledby="past-cycles-heading" className="rounded-card border border-border bg-bg-card p-4 space-y-3">
      <div className="flex items-center gap-2">
        <History size={15} className="text-accent-blue" aria-hidden />
        <h2 id="past-cycles-heading" className="text-sm font-semibold text-text-primary">Past periods, as recorded</h2>
      </div>
      <p className="text-xs leading-relaxed text-text-muted">{PAST_CYCLES_FRAMING}</p>

      <div className="grid gap-3 lg:grid-cols-2">
        {PAST_CYCLE_EPISODES.map((e) => {
          const pct = stockMovePct(e.stocks)
          return (
            <div key={e.id} className="rounded-lg border border-border bg-bg-elevated p-3 space-y-1.5">
              <p className="text-sm font-medium text-text-primary">{e.name}</p>
              <p className="text-xs text-text-secondary">
                <span className="text-text-muted">Recession: </span>
                {e.nberRecession ? `${e.nberRecession} (NBER)` : 'the NBER dated no recession to this period'}
              </p>
              <p className="text-xs text-text-secondary">
                <span className="text-text-muted">The Fed: </span>{e.fedPath}
              </p>
              <p className="text-xs text-text-secondary">
                <span className="text-text-muted">{e.stocks.index}: </span>
                {e.stocks.peak.close.toLocaleString()} ({e.stocks.peak.date}) → {e.stocks.trough.close.toLocaleString()} ({e.stocks.trough.date}),{' '}
                <span className={pct < 0 ? 'text-red-400' : 'text-emerald-400'}>{pct.toFixed(1)}%</span>
              </p>
              <p className="text-xs text-text-secondary">
                <span className="text-text-muted">Also recorded: </span>{e.note}
              </p>
              <p className="text-[11px] text-text-muted">
                Sources:{' '}
                {e.sources.map((s, i) => (
                  <span key={s.name}>
                    {i > 0 && ' · '}
                    <a href={s.url} target="_blank" rel="noreferrer" className="underline hover:text-slate-200">{s.name}</a>
                  </span>
                ))}
              </p>
            </div>
          )
        })}
      </div>

      <ProvenanceNotice
        label="Hand-compiled record"
        staleLabel="This record has not been re-read against its sources for over a year"
        confidence={prov.confidence}
        stale={prov.stale}
      >
        Compiled {prov.verifiedAt} from the sources each period names; index moves are worked out from the dated closes shown.
        The NBER dates recessions in hindsight, sometimes more than a year after the fact.
      </ProvenanceNotice>
    </section>
  )
}
