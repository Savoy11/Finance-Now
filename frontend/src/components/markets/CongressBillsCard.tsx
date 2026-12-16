'use client'

import { useQuery } from '@tanstack/react-query'
import { Landmark } from 'lucide-react'
import { STALE_TIME_LONG } from '@/lib/constants'
import type {
  CongressBillsResponse,
  CongressSection,
  CongressSectionId,
} from '@/app/live-data/congress-bills/route'
import type { CongressBill } from '@/lib/server/congressBills'

// What Congress is doing right now (T-481, D250): bills on the President's
// desk, bills taken up on each chamber's floor, and the week's most-viewed
// bills, straight from Congress.gov's own feeds. Facts and links only — which
// bills, where they stand, each linking to its congress.gov page. No tag says
// what a bill means for any market or investment; the owner's reading of
// government effects belongs to the analysis agents' retooling (T-482), not
// to this card.

const SECTION_INFO: Record<CongressSectionId, { label: string; blurb: string | null }> = {
  presented: { label: 'On the President’s desk', blurb: 'Passed both chambers; becomes law if signed.' },
  'house-floor': { label: 'On the House floor', blurb: null },
  'senate-floor': { label: 'On the Senate floor', blurb: null },
}

/** How many bills a section shows before the congress.gov link carries the rest. */
const SHOWN = { full: 8, compact: 4 } as const

function BillRow({ bill }: { bill: CongressBill }) {
  return (
    <li className="text-xs leading-snug">
      <a href={bill.url} target="_blank" rel="noopener noreferrer"
        className="font-medium text-accent-blue hover:underline whitespace-nowrap">
        {bill.number}
      </a>
      {bill.congress != null && bill.congress !== 119 && (
        <span className="text-text-muted"> [{bill.congress}th]</span>
      )}
      {bill.title && <span className="text-text-secondary"> — {bill.title}</span>}
      {bill.actedOn && <span className="text-text-muted"> ({bill.actedOn})</span>}
    </li>
  )
}

function Section({ section, limit }: { section: CongressSection; limit: number }) {
  const info = SECTION_INFO[section.id]
  return (
    <div className="space-y-1">
      <p className="text-[11px] uppercase tracking-wider text-text-muted">
        {info.label}
        {section.asOf && <span className="normal-case tracking-normal"> · as of {section.asOf}</span>}
      </p>
      {!section.ok ? (
        <p className="text-xs text-text-muted">Feed not reachable right now.</p>
      ) : section.bills.length === 0 ? (
        <p className="text-xs text-text-muted">Nothing listed right now.</p>
      ) : (
        <>
          <ul className="space-y-1">
            {section.bills.slice(0, limit).map((b) => <BillRow key={`${b.number}-${b.url}`} bill={b} />)}
          </ul>
          {section.bills.length > limit && (
            <p className="text-[11px] text-text-muted">+{section.bills.length - limit} more on congress.gov</p>
          )}
        </>
      )}
      {info.blurb && <p className="text-[11px] text-text-muted">{info.blurb}</p>}
    </div>
  )
}

export function CongressBillsCard({ compact = false }: {
  /** Macro overview: shorter lists, no most-viewed section. */
  compact?: boolean
}) {
  const { data, isLoading } = useQuery<CongressBillsResponse>({
    queryKey: ['congress-bills'],
    queryFn: () => fetch('/live-data/congress-bills').then((r) => r.json()),
    staleTime: STALE_TIME_LONG,
    refetchInterval: 1000 * 60 * 30,
  })

  const limit = compact ? SHOWN.compact : SHOWN.full

  return (
    <section aria-labelledby="congress-bills-heading" className="rounded-card border border-border bg-bg-card p-4 space-y-3">
      <div className="flex items-center gap-2">
        <Landmark size={15} className="text-accent-blue" aria-hidden />
        <h2 id="congress-bills-heading" className="text-sm font-semibold text-text-primary">In Congress</h2>
      </div>

      {isLoading ? (
        <p className="text-xs text-text-muted">Reading Congress.gov’s feeds…</p>
      ) : !data?.ok ? (
        <p className="text-xs text-text-muted">
          Congress.gov’s feeds are not reachable right now. The bills return when they are.
        </p>
      ) : (
        <div className={`grid gap-4 ${compact ? 'md:grid-cols-3' : 'md:grid-cols-2'}`}>
          {data.sections.map((s) => <Section key={s.id} section={s} limit={limit} />)}
          {!compact && (
            <div className="space-y-1">
              <p className="text-[11px] uppercase tracking-wider text-text-muted">
                Most-viewed bills
                {data.mostViewed.weekOf && <span className="normal-case tracking-normal"> · week of {data.mostViewed.weekOf}</span>}
              </p>
              {!data.mostViewed.ok ? (
                <p className="text-xs text-text-muted">Feed not reachable right now.</p>
              ) : data.mostViewed.bills.length === 0 ? (
                <p className="text-xs text-text-muted">Nothing listed this week.</p>
              ) : (
                <ul className="space-y-1">
                  {data.mostViewed.bills.slice(0, limit).map((b) => <BillRow key={`${b.number}-${b.url}`} bill={b} />)}
                </ul>
              )}
              <p className="text-[11px] text-text-muted">The bills most read on congress.gov, from its weekly usage statistics.</p>
            </div>
          )}
        </div>
      )}

      <p className="text-[11px] text-text-muted leading-relaxed">
        From{' '}
        <a href="https://www.congress.gov/rss" target="_blank" rel="noreferrer" className="underline hover:text-slate-200">
          Congress.gov’s own feeds
        </a>, published by the Library of Congress; each bill links to its congress.gov page.
        What’s listed, not what it means for any investment.
      </p>
    </section>
  )
}
