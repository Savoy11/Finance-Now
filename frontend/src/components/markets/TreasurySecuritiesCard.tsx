'use client'

import Link from 'next/link'
import { useQuery } from '@tanstack/react-query'
import { ScrollText } from 'lucide-react'
import type { TreasurySecuritiesResponse } from '@/app/live-data/treasury-securities/route'
import { TREASURY_KINDS } from '@/lib/data/treasuryAuctions'

// The compact face of the individual-Treasuries browser (D258): how many
// securities are outstanding, by kind, with the full browser a link away on
// Bond Ladders. Same query key as the browser, so visiting both costs one
// request. Counts and a link only — the figures live on the browser.

export function TreasurySecuritiesCard() {
  const { data, isLoading } = useQuery<TreasurySecuritiesResponse>({
    queryKey: ['treasury-securities'],
    queryFn: () => fetch('/live-data/treasury-securities').then((r) => r.json()),
    staleTime: 1000 * 60 * 60,
  })

  const securities = data?.securities ?? []
  const counts = TREASURY_KINDS.map((k) => ({
    kind: k,
    count: securities.filter((s) => s.kind === k).length,
  })).filter((c) => c.count > 0)

  return (
    <section aria-labelledby="treasury-securities-card-heading" className="rounded-card border border-border bg-bg-card p-4 space-y-2">
      <div className="flex items-center gap-2">
        <ScrollText size={15} className="text-accent-blue" aria-hidden />
        <h2 id="treasury-securities-card-heading" className="text-sm font-semibold text-text-primary">Individual Treasuries</h2>
      </div>
      <p className="text-xs leading-relaxed text-text-muted">
        Every outstanding Treasury security, one row each — CUSIP, coupon, maturity and what its latest
        auction set — for building a ladder from individual bonds rather than funds.
      </p>
      {isLoading && <p className="text-xs text-text-muted">Reading the securities feed…</p>}
      {data && !data.ok && (
        <p className="text-xs text-amber-400">The securities feed did not answer{data.error ? `: ${data.error}` : '.'}</p>
      )}
      {securities.length > 0 && (
        <p className="text-xs text-text-secondary">
          <span className="font-semibold text-text-primary">{securities.length}</span> outstanding —{' '}
          {counts.map((c, i) => (
            <span key={c.kind}>
              {i > 0 && ' · '}
              {c.count} {c.kind === 'TIPS' || c.kind === 'FRN' || c.kind === 'CMB' ? c.kind : `${c.kind}s`}
            </span>
          ))}
        </p>
      )}
      <p className="text-xs">
        <Link href="/macro/bond-ladder#treasuries" className="text-accent-blue hover:underline">
          Browse them on Bond Ladders →
        </Link>
      </p>
      <p className="text-[10px] text-text-muted">
        Source: U.S. Department of the Treasury, Bureau of the Fiscal Service — TreasuryDirect securities API.
      </p>
    </section>
  )
}
