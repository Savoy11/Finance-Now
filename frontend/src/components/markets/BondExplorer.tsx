'use client'

import { useMemo, useState } from 'react'
import Link from 'next/link'
import { useQuery } from '@tanstack/react-query'
import { clsx } from 'clsx'
import { ArrowDown, ArrowUp, ExternalLink, ListTree } from 'lucide-react'
import { ProvenanceNotice } from '@/components/ui/ProvenanceNotice'
import { FUND_CATALOG, type FundEntry } from '@/lib/data/fundCatalog'
import {
  bondFundDuration,
  getBondDurationsProvenance,
  BOND_DURATIONS_BUILT_ON,
} from '@/lib/data/bondFundDurations'
import { STALE_TIME_LONG } from '@/lib/constants'
import type { FundUniverseResponse, FundUniverseEntry } from '@/app/live-data/fund-universe/route'

// The Bond Explorer — T-487 (D256, 2026-12-23). Every catalog bond fund in one
// sortable table: kind (corporate, municipal, international, Treasury, …),
// duration from each fund's own NPORT-P filing (the bulk durations build —
// the same arithmetic as the fund page's If Rates Move card; read only
// through the wrapper), the yield as D166 shows it (fund-universe already
// serves the shown one), fee, and the maturity year of a defined-maturity
// fund. DEFAULT ORDER IS ALPHABETICAL (the D248 line: the app never ranks
// funds on its own); sorting by duration, yield or fee is the reader's click.
// YTM and YTW are not fund fields here — no approved source carries them per
// fund — so each row links the fund's own page, where its issuer publishes
// the current figures.

type BondKindKey = NonNullable<FundEntry['bondKind']> | 'multi-sector'
type SortKey = 'symbol' | 'duration' | 'yield' | 'fee' | 'maturity'

const KIND_LABELS: Record<BondKindKey, string> = {
  treasury: 'Treasury',
  corporate: 'Corporate',
  municipal: 'Municipal',
  international: 'International',
  'high-yield': 'High yield',
  inflation: 'Inflation-protected',
  aggregate: 'Aggregate',
  mbs: 'Mortgage-backed',
  loan: 'Bank loans',
  'multi-sector': 'Multi-sector',
}

interface ExplorerRow {
  fund: FundEntry
  kind: BondKindKey
  durationYears: number | null
  durationAsOf: string | null
  durationReason: string | null
  yieldPct: number | null
  yieldAsOf: string | null
  website: string | null
}

function bondFunds(): FundEntry[] {
  return FUND_CATALOG.filter((f) => f.category === 'bond' || f.category === 'bond-target' || f.bondKind)
}

export function BondExplorer() {
  const [kind, setKind] = useState<BondKindKey | 'all'>('all')
  const [sortKey, setSortKey] = useState<SortKey>('symbol')
  const [sortDesc, setSortDesc] = useState(false)

  const { data: universe } = useQuery<FundUniverseResponse>({
    queryKey: ['fund-universe'],
    queryFn: () => fetch('/live-data/fund-universe').then((r) => r.json()),
    staleTime: STALE_TIME_LONG,
  })

  const rows = useMemo<ExplorerRow[]>(() => {
    const bySymbol = new Map<string, FundUniverseEntry>(
      (universe?.entries ?? []).map((e) => [e.symbol, e]),
    )
    return bondFunds().map((fund) => {
      const d = bondFundDuration(fund.symbol)
      const u = bySymbol.get(fund.symbol)
      return {
        fund,
        kind: (fund.bondKind ?? 'multi-sector') as BondKindKey,
        durationYears: d?.durationYears ?? null,
        durationAsOf: d?.asOf ?? null,
        durationReason: d?.reason ?? (d ? null : 'not in the bulk read — rebuild with npm run bond-durations:build'),
        yieldPct: u?.yieldPct ?? null,
        yieldAsOf: u?.yieldAsOf ?? null,
        website: u?.website ?? fund.website ?? null,
      }
    })
  }, [universe])

  const kinds = useMemo(() => {
    const counts = new Map<BondKindKey, number>()
    for (const r of rows) counts.set(r.kind, (counts.get(r.kind) ?? 0) + 1)
    return (Object.keys(KIND_LABELS) as BondKindKey[])
      .filter((k) => counts.has(k))
      .map((k) => ({ key: k, count: counts.get(k)! }))
  }, [rows])

  const shown = useMemo(() => {
    const filtered = kind === 'all' ? rows : rows.filter((r) => r.kind === kind)
    const dir = sortDesc ? -1 : 1
    // Rows without the sorted figure always sink to the bottom, whatever the
    // direction — a dash is not a small number.
    const val = (r: ExplorerRow): number | string | null => {
      switch (sortKey) {
        case 'symbol': return r.fund.symbol
        case 'duration': return r.durationYears
        case 'yield': return r.yieldPct
        case 'fee': return r.fund.expenseRatioPct
        case 'maturity': return r.fund.terminationYear ?? null
      }
    }
    return [...filtered].sort((a, b) => {
      const av = val(a), bv = val(b)
      if (av == null && bv == null) return a.fund.symbol.localeCompare(b.fund.symbol)
      if (av == null) return 1
      if (bv == null) return -1
      if (typeof av === 'string' && typeof bv === 'string') return av.localeCompare(bv) * dir
      return ((av as number) - (bv as number)) * dir
    })
  }, [rows, kind, sortKey, sortDesc])

  const sortBy = (key: SortKey) => {
    if (sortKey === key) setSortDesc((d) => !d)
    else { setSortKey(key); setSortDesc(key !== 'symbol') }
  }

  const header = (key: SortKey, label: string, align: 'left' | 'right' = 'right') => (
    <th className={clsx('font-medium py-2 px-3', align === 'left' ? 'text-left' : 'text-right')}>
      <button
        type="button"
        onClick={() => sortBy(key)}
        className={clsx('inline-flex items-center gap-1 hover:text-text-secondary', sortKey === key && 'text-text-secondary')}
      >
        {label}
        {sortKey === key && (sortDesc ? <ArrowDown size={10} aria-hidden /> : <ArrowUp size={10} aria-hidden />)}
      </button>
    </th>
  )

  const provenance = getBondDurationsProvenance()

  return (
    <section aria-labelledby="bond-explorer-heading" className="rounded-card border border-border bg-bg-card overflow-hidden">
      <div className="px-4 py-3 border-b border-border flex items-center gap-2">
        <ListTree size={15} className="text-accent-blue" aria-hidden />
        <h2 id="bond-explorer-heading" className="text-sm font-medium text-text-secondary">
          Bond Fund Explorer — {rows.length} catalog funds
        </h2>
      </div>

      <div className="px-4 pt-3 flex flex-wrap gap-1.5">
        <button
          type="button"
          onClick={() => setKind('all')}
          className={clsx('rounded-full border px-2.5 py-1 text-[11px]',
            kind === 'all' ? 'border-accent-blue/60 bg-accent-blue/10 text-text-primary' : 'border-border text-text-muted hover:border-border-hover')}
        >
          All ({rows.length})
        </button>
        {kinds.map(({ key, count }) => (
          <button
            key={key}
            type="button"
            onClick={() => setKind(key)}
            className={clsx('rounded-full border px-2.5 py-1 text-[11px]',
              kind === key ? 'border-accent-blue/60 bg-accent-blue/10 text-text-primary' : 'border-border text-text-muted hover:border-border-hover')}
          >
            {KIND_LABELS[key]} ({count})
          </button>
        ))}
      </div>

      <div className="overflow-x-auto">
        <table className="w-full text-xs mt-2">
          <thead>
            <tr className="text-text-muted uppercase tracking-wider text-[10px] border-b border-border">
              {header('symbol', 'Fund', 'left')}
              <th className="text-left font-medium py-2 px-3">Kind</th>
              {header('maturity', 'Matures')}
              {header('duration', 'Duration')}
              {header('yield', 'Yield')}
              {header('fee', 'Fee')}
              <th className="text-right font-medium py-2 px-3">YTM / YTW</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-border/40">
            {shown.map((r) => (
              <tr key={r.fund.symbol} className="hover:bg-bg-elevated/50 transition-colors">
                <td className="py-2 px-3">
                  <Link href={`/funds/${r.fund.symbol.toLowerCase()}`} className="group">
                    <span className="font-mono font-semibold text-text-primary group-hover:text-accent-blue transition-colors">{r.fund.symbol}</span>
                    <span className="ml-2 text-text-muted">{r.fund.name}</span>
                  </Link>
                </td>
                <td className="py-2 px-3 text-text-secondary whitespace-nowrap">{KIND_LABELS[r.kind]}</td>
                <td className="py-2 px-3 text-right font-mono tabular-nums text-text-secondary">
                  {r.fund.terminationYear ?? '—'}
                </td>
                <td className="py-2 px-3 text-right font-mono tabular-nums text-text-primary whitespace-nowrap"
                    title={r.durationYears != null ? `From the fund's NPORT-P filing as of ${r.durationAsOf}` : r.durationReason ?? undefined}>
                  {r.durationYears != null ? `${r.durationYears.toFixed(1)}y` : '—'}
                </td>
                <td className="py-2 px-3 text-right font-mono tabular-nums whitespace-nowrap"
                    title={r.yieldPct != null ? `Read from the fund's own page on ${r.yieldAsOf}; it may have changed since` : 'Not shown here (D166) — the fund\u2019s own page has the current figure'}>
                  {r.yieldPct != null
                    ? <span className="text-text-primary">{r.yieldPct.toFixed(2)}%<span className="ml-1 text-[10px] text-text-muted">{r.yieldAsOf}</span></span>
                    : <span className="text-text-muted">—</span>}
                </td>
                <td className="py-2 px-3 text-right font-mono tabular-nums text-text-secondary">
                  {r.fund.expenseRatioPct.toFixed(2)}%
                </td>
                <td className="py-2 px-3 text-right">
                  {r.website
                    ? <a href={r.website} target="_blank" rel="noopener noreferrer"
                         className="inline-flex items-center gap-1 text-accent-blue hover:underline whitespace-nowrap">
                        fund&rsquo;s page <ExternalLink size={10} aria-hidden />
                      </a>
                    : <span className="text-text-muted">—</span>}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <div className="px-4 py-3 border-t border-border/60 space-y-2 text-[11px] text-text-muted leading-relaxed">
        <p>
          Duration is worked out from each fund&rsquo;s own NPORT-P filing (the same arithmetic as the fund
          page&rsquo;s If Rates Move card), dated by that filing; a dash means the filing carries no usable
          interest-rate risk section. A yield shows only where the fund&rsquo;s own site allows software to
          read it, dated the day it was read (D166) — every row&rsquo;s link has the current figure. A
          fund&rsquo;s own yield to maturity and yield to worst are published by its issuer and have no free
          source here, so the YTM / YTW column links each fund&rsquo;s page; the index figures above carry
          the current market-level readings.
        </p>
        <ProvenanceNotice
          label={`Durations read in bulk on ${BOND_DURATIONS_BUILT_ON}`}
          staleLabel="Durations may trail the newest filings — rebuild due"
          confidence={provenance.confidence}
          stale={provenance.stale}
        >
          Each figure is dated by its fund&rsquo;s own filing. Rebuild with npm run bond-durations:build.
        </ProvenanceNotice>
      </div>
    </section>
  )
}
