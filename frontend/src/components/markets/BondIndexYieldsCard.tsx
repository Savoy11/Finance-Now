'use client'

import Link from 'next/link'
import { useQuery } from '@tanstack/react-query'
import { Landmark } from 'lucide-react'
import { STALE_TIME_LONG } from '@/lib/constants'
import type { BondYieldsResponse } from '@/app/live-data/bond-yields/route'
import type { BondIndexRow } from '@/lib/server/bondIndexYields'

// Bond index yields by type — T-487 (D256, 2026-12-23). ICE BofA effective
// yield + semi-annual yield to worst via the FRED® API, key-gated on
// FRED_API_KEY. The FRED endorsement notice and the ICE copyright line are
// terms conditions and render verbatim below the figures. Facts only: no
// spread verdicts, no comparison words (D93 posture).

const GROUP_ORDER = ['corporate', 'corporate-maturity', 'high-yield', 'emerging'] as const
const GROUP_HEADINGS: Record<(typeof GROUP_ORDER)[number], string> = {
  corporate: 'Investment-grade corporate',
  'corporate-maturity': 'Investment-grade corporate, by remaining maturity',
  'high-yield': 'High yield, by rating',
  emerging: 'Emerging markets',
}

function pct(v: number | null | undefined): string {
  return v == null ? '—' : `${v.toFixed(2)}%`
}

function Row({ row }: { row: BondIndexRow }) {
  const asOf = row.effectiveYield?.asOf ?? row.yieldToWorst?.asOf ?? null
  return (
    <tr className="hover:bg-bg-elevated/50 transition-colors">
      <td className="py-1.5 px-4 text-text-primary">{row.label}</td>
      <td className="py-1.5 px-4 text-right font-mono tabular-nums text-text-primary" title={row.effectiveYield?.asOf ?? undefined}>
        {pct(row.effectiveYield?.valuePct)}
      </td>
      <td className="py-1.5 px-4 text-right font-mono tabular-nums text-text-primary" title={row.yieldToWorst?.asOf ?? undefined}>
        {pct(row.yieldToWorst?.valuePct)}
      </td>
      <td className="py-1.5 px-4 text-right font-mono tabular-nums text-[11px] text-text-muted">{asOf ?? '—'}</td>
    </tr>
  )
}

export function BondIndexYieldsCard() {
  const { data, isLoading } = useQuery<BondYieldsResponse>({
    queryKey: ['bond-yields'],
    queryFn: () => fetch('/live-data/bond-yields').then((r) => r.json()),
    staleTime: STALE_TIME_LONG,
  })

  return (
    <section aria-labelledby="bond-index-yields-heading" className="rounded-card border border-border bg-bg-card overflow-hidden">
      <div className="px-4 py-3 border-b border-border flex items-center gap-2">
        <Landmark size={15} className="text-accent-blue" aria-hidden />
        <h2 id="bond-index-yields-heading" className="text-sm font-medium text-text-secondary">Index Yields by Bond Type</h2>
      </div>

      {!data && isLoading && <p className="px-4 py-6 text-xs text-text-muted">Loading index yields…</p>}

      {data && !data.configured && (
        <p className="px-4 py-5 text-xs leading-relaxed text-text-muted">
          These figures need a FRED® API key — a free registration at fred.stlouisfed.org. Add yours under{' '}
          <Link href="/settings" className="text-accent-blue hover:underline">Integrations → Macro Data</Link>
          {' '}(or set <code className="text-text-secondary">FRED_API_KEY</code>). Without it this card stays
          empty rather than showing substitute figures.
        </p>
      )}

      {data?.configured && (
        <>
          <table className="w-full text-xs">
            <thead>
              <tr className="text-text-muted uppercase tracking-wider text-[10px] border-b border-border">
                <th className="text-left font-medium py-2 px-4">Index</th>
                <th className="text-right font-medium py-2 px-4">Effective yield</th>
                <th className="text-right font-medium py-2 px-4">Yield to worst</th>
                <th className="text-right font-medium py-2 px-4">As of</th>
              </tr>
            </thead>
            {GROUP_ORDER.map((group) => {
              const rows = data.rows.filter((r) => r.group === group)
              if (rows.length === 0) return null
              return (
                <tbody key={group} className="divide-y divide-border/40">
                  <tr>
                    <th colSpan={4} scope="colgroup" className="pt-3 pb-1 px-4 text-left text-[10px] font-semibold uppercase tracking-wider text-text-muted">
                      {GROUP_HEADINGS[group]}
                    </th>
                  </tr>
                  {rows.map((row) => <Row key={row.id} row={row} />)}
                </tbody>
              )
            })}
          </table>

          {data.failed.length > 0 && (
            <p className="px-4 pt-2 text-[11px] text-amber-400">
              {data.failed.length} series did not answer this reading: {data.failed.join(', ')} — those figures show a dash, never an older value.
            </p>
          )}

          <div className="px-4 py-3 border-t border-border/60 space-y-1.5 text-[11px] text-text-muted leading-relaxed">
            <p>
              Effective yield is the index&rsquo;s average yield on its own annualization convention; yield to
              worst assumes each bond&rsquo;s least favorable allowed redemption, so a callable bond counts at
              its call where that yields less. Index figures describe baskets of bonds, not any fund&rsquo;s
              share price.
            </p>
            <p>{data.notices.muni}</p>
            <p className="text-text-muted/80">{data.source}. {data.notices.ice}</p>
            <p className="text-text-muted/80">{data.notices.fred}</p>
          </div>
        </>
      )}
    </section>
  )
}
