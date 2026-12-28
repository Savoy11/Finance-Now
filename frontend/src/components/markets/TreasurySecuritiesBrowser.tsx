'use client'

import { useMemo, useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { clsx } from 'clsx'
import { ArrowDown, ArrowUp, ScrollText } from 'lucide-react'
import type { TreasurySecuritiesResponse } from '@/app/live-data/treasury-securities/route'
import { auctionYieldFigure, TREASURY_KINDS, type TreasuryKind } from '@/lib/data/treasuryAuctions'
import type { OutstandingTreasury } from '@/lib/data/treasurySecurities'

// The individual-Treasuries browser — D258 (2026-12-24), the owner's ask for
// ladder builders using individual bonds. One row per outstanding security
// from the Fiscal Service's own API: CUSIP, coupon, maturity, and what its
// LATEST AUCTION set — a dated figure from that auction's own day, never
// today's market yield, and the label travels with the number
// (auctionYieldFigure). Default order is soonest maturity first — the ladder
// question — and sorting by coupon or result is the reader's click. Facts
// only (D93): no bond is recommended over another.

type SortKey = 'maturity' | 'coupon' | 'result'

const PAGE_SIZE = 50

const KIND_NOTES: Record<TreasuryKind, string> = {
  Bill: 'investment rate is the coupon-equivalent figure',
  Note: 'high yield is the stop-out yield its auction set',
  Bond: 'high yield is the stop-out yield its auction set',
  TIPS: 'the yield is REAL — on top of inflation',
  FRN: 'the figure is a margin over the 13-week bill rate, not a yield',
  CMB: 'a cash-management bill; investment rate is the coupon-equivalent figure',
}

export function TreasurySecuritiesBrowser() {
  const [kind, setKind] = useState<TreasuryKind | 'all'>('all')
  const [year, setYear] = useState<string>('all')
  const [sortKey, setSortKey] = useState<SortKey>('maturity')
  const [sortDesc, setSortDesc] = useState(false)
  const [showAll, setShowAll] = useState(false)

  const { data, isLoading } = useQuery<TreasurySecuritiesResponse>({
    queryKey: ['treasury-securities'],
    queryFn: () => fetch('/live-data/treasury-securities').then((r) => r.json()),
    staleTime: 1000 * 60 * 60,
  })

  const securities = useMemo(() => data?.securities ?? [], [data])

  const kindCounts = useMemo(() => {
    const counts = new Map<TreasuryKind, number>()
    for (const s of securities) counts.set(s.kind, (counts.get(s.kind) ?? 0) + 1)
    return TREASURY_KINDS.filter((k) => counts.has(k)).map((k) => ({ key: k, count: counts.get(k)! }))
  }, [securities])

  const years = useMemo(() => {
    const counts = new Map<string, number>()
    for (const s of securities) {
      const y = s.maturityDate.slice(0, 4)
      counts.set(y, (counts.get(y) ?? 0) + 1)
    }
    return [...counts.entries()].sort((a, b) => a[0].localeCompare(b[0]))
  }, [securities])

  const shown = useMemo(() => {
    const filtered = securities.filter(
      (s) =>
        (kind === 'all' || s.kind === kind) &&
        (year === 'all' || s.maturityDate.startsWith(year)),
    )
    const dir = sortDesc ? -1 : 1
    // Rows without the sorted figure always sink, whatever the direction —
    // a dash is not a small number (the Bond Explorer's rule).
    const val = (s: OutstandingTreasury): number | string | null => {
      switch (sortKey) {
        case 'maturity': return s.maturityDate
        case 'coupon': return s.couponPct
        case 'result': return s.lastAuction ? (auctionYieldFigure(s.lastAuction)?.valuePct ?? null) : null
      }
    }
    return [...filtered].sort((a, b) => {
      const av = val(a), bv = val(b)
      if (av == null && bv == null) return a.maturityDate.localeCompare(b.maturityDate)
      if (av == null) return 1
      if (bv == null) return -1
      if (typeof av === 'string' && typeof bv === 'string') return av.localeCompare(bv) * dir
      return ((av as number) - (bv as number)) * dir
    })
  }, [securities, kind, year, sortKey, sortDesc])

  const visible = showAll ? shown : shown.slice(0, PAGE_SIZE)

  const sortBy = (key: SortKey) => {
    if (sortKey === key) setSortDesc((d) => !d)
    else { setSortKey(key); setSortDesc(key !== 'maturity') }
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

  return (
    <section
      id="treasuries"
      aria-labelledby="treasury-securities-heading"
      className="rounded-card border border-border bg-bg-card overflow-hidden"
    >
      <div className="px-4 py-3 border-b border-border flex items-center gap-2">
        <ScrollText size={15} className="text-accent-blue" aria-hidden />
        <h2 id="treasury-securities-heading" className="text-sm font-medium text-text-secondary">
          Individual Treasuries — {securities.length} outstanding
        </h2>
      </div>

      <div className="px-4 pt-3 space-y-2">
        <p className="text-xs leading-relaxed text-text-muted">
          Every Treasury security still outstanding, one row each, for picking individual bonds by the year
          the money comes back. The result column is what the security&apos;s <strong>latest auction</strong> set,
          on that auction&apos;s own day — not today&apos;s market yield; a bond bought on the secondary market
          trades at today&apos;s price, and today&apos;s level by maturity is the par curve in the builder above.
          Bills quote a coupon-equivalent investment rate, notes and bonds a high yield, TIPS a real yield on
          top of inflation, and floating-rate notes a margin rather than a yield.
        </p>
        <div className="flex flex-wrap items-center gap-1.5">
          <button
            type="button"
            onClick={() => { setKind('all'); setShowAll(false) }}
            className={clsx('rounded-full border px-2.5 py-1 text-[11px]',
              kind === 'all' ? 'border-accent-blue/60 bg-accent-blue/10 text-text-primary' : 'border-border text-text-muted hover:border-border-hover')}
          >
            All ({securities.length})
          </button>
          {kindCounts.map(({ key, count }) => (
            <button
              key={key}
              type="button"
              onClick={() => { setKind(key); setShowAll(false) }}
              title={KIND_NOTES[key]}
              className={clsx('rounded-full border px-2.5 py-1 text-[11px]',
                kind === key ? 'border-accent-blue/60 bg-accent-blue/10 text-text-primary' : 'border-border text-text-muted hover:border-border-hover')}
            >
              {key} ({count})
            </button>
          ))}
          <label className="ml-auto flex items-center gap-1.5 text-[11px] text-text-muted">
            Matures in
            <select
              value={year}
              onChange={(e) => { setYear(e.target.value); setShowAll(false) }}
              className="rounded border border-border bg-bg-elevated px-1.5 py-1 text-[11px] text-text-primary"
            >
              <option value="all">any year</option>
              {years.map(([y, count]) => (
                <option key={y} value={y}>{y} ({count})</option>
              ))}
            </select>
          </label>
        </div>
      </div>

      {isLoading && <p className="px-4 py-3 text-xs text-text-muted">Reading the securities feed…</p>}
      {data && !data.ok && (
        <p className="px-4 py-3 text-xs text-amber-400">
          The securities feed did not answer{data.error ? `: ${data.error}` : '.'}
        </p>
      )}

      {visible.length > 0 && (
        <div className="overflow-x-auto">
          <table className="w-full text-xs mt-2">
            <thead>
              <tr className="text-text-muted uppercase tracking-wider text-[10px] border-b border-border">
                {header('maturity', 'Matures', 'left')}
                <th className="text-left font-medium py-2 px-3">Security</th>
                <th className="text-left font-medium py-2 px-3">CUSIP</th>
                {header('coupon', 'Coupon')}
                <th className="text-right font-medium py-2 px-3">Last auctioned</th>
                {header('result', 'Its auction set')}
              </tr>
            </thead>
            <tbody className="divide-y divide-border/40">
              {visible.map((s) => {
                const fig = s.lastAuction ? auctionYieldFigure(s.lastAuction) : null
                return (
                  <tr key={s.cusip} className="hover:bg-bg-elevated/50 transition-colors">
                    <td className="py-2 px-3 font-mono tabular-nums text-text-primary whitespace-nowrap">{s.maturityDate}</td>
                    <td className="py-2 px-3">
                      <span className="text-text-primary">{s.term || s.description || s.kind}</span>{' '}
                      <span className="text-text-muted whitespace-nowrap">
                        {s.kind}
                        {s.auctions > 1 ? ` · ${s.auctions} auctions` : ''}
                      </span>
                    </td>
                    <td className="py-2 px-3 font-mono text-text-secondary whitespace-nowrap">{s.cusip}</td>
                    <td className="py-2 px-3 text-right font-mono tabular-nums text-text-secondary whitespace-nowrap">
                      {s.couponPct != null ? `${s.couponPct.toFixed(3)}%` : '—'}
                    </td>
                    <td className="py-2 px-3 text-right font-mono tabular-nums text-text-secondary whitespace-nowrap">
                      {s.lastAuction?.auctionDate ?? <span className="text-text-muted">awaiting auction</span>}
                    </td>
                    <td className="py-2 px-3 text-right whitespace-nowrap" title={KIND_NOTES[s.kind]}>
                      {fig ? (
                        <>
                          <span className="font-semibold font-mono tabular-nums text-text-primary">{fig.valuePct.toFixed(3)}%</span>
                          <span className="block text-[10px] text-text-muted">{fig.label}</span>
                        </>
                      ) : (
                        <span className="text-text-muted">—</span>
                      )}
                    </td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        </div>
      )}

      {!showAll && shown.length > PAGE_SIZE && (
        <div className="px-4 py-2 text-center">
          <button
            type="button"
            onClick={() => setShowAll(true)}
            className="rounded border border-border px-3 py-1 text-[11px] text-text-secondary hover:border-border-hover"
          >
            Show all {shown.length}
          </button>
        </div>
      )}

      <div className="px-4 py-3 border-t border-border/60 space-y-1.5 text-[11px] text-text-muted leading-relaxed">
        <p>
          Individual <strong>corporate and municipal</strong> bonds are not listed: no free per-bond source
          exists, and whether FINRA&apos;s and the MSRB&apos;s data services permit one here is an open question
          for their terms (D258) — their maturity ETFs are rungs in the builder above meanwhile.
        </p>
        <p>
          Source: U.S. Department of the Treasury, Bureau of the Fiscal Service — TreasuryDirect securities API.
        </p>
      </div>
    </section>
  )
}
