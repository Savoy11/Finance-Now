'use client'

import { useQuery } from '@tanstack/react-query'
import { Gavel } from 'lucide-react'
import type { TreasuryAuctionsResponse } from '@/app/live-data/treasury-auctions/route'
import { auctionYieldFigure } from '@/lib/data/treasuryAuctions'

// Recent auction results + the announced schedule, from the Bureau of the
// Fiscal Service's own securities API (T-486, D254). Its terms ask the source
// to be named — the footer line is that condition, not decoration.

export function TreasuryAuctionsCard() {
  const { data, isLoading } = useQuery<TreasuryAuctionsResponse>({
    queryKey: ['treasury-auctions'],
    queryFn: () => fetch('/live-data/treasury-auctions').then((r) => r.json()),
    staleTime: 1000 * 60 * 60,
  })

  const results = (data?.results ?? []).slice(0, 10)
  const upcoming = (data?.upcoming ?? []).slice(0, 8)

  return (
    <section aria-labelledby="treasury-auctions-heading" className="rounded-card border border-border bg-bg-card p-4 space-y-3">
      <div className="flex items-center gap-2">
        <Gavel size={15} className="text-accent-blue" aria-hidden />
        <h2 id="treasury-auctions-heading" className="text-sm font-semibold text-text-primary">Treasury auctions</h2>
      </div>
      <p className="text-xs leading-relaxed text-text-muted">
        What the government&apos;s newest borrowings actually sold at — the rate a buyer at auction locked in —
        and the auctions announced next. Bills quote a coupon-equivalent investment rate; notes and bonds a high
        yield; TIPS a real yield on top of inflation.
      </p>

      {isLoading && <p className="text-xs text-text-muted">Reading the auction feed…</p>}
      {data && !data.ok && (
        <p className="text-xs text-amber-400">
          The auction feed did not answer{data.resultsError ? `: ${data.resultsError}` : '.'}
        </p>
      )}

      {results.length > 0 && (
        <div className="overflow-x-auto">
          <table className="w-full text-xs">
            <thead>
              <tr className="text-left text-text-muted">
                <th className="py-1 pr-3 font-medium">Auctioned</th>
                <th className="py-1 pr-3 font-medium">Security</th>
                <th className="py-1 pr-3 font-medium">Matures</th>
                <th className="py-1 pr-3 font-medium text-right">Result</th>
              </tr>
            </thead>
            <tbody>
              {results.map((r) => {
                const fig = auctionYieldFigure(r)
                return (
                  <tr key={`${r.cusip}-${r.auctionDate}`} className="border-t border-border text-text-secondary">
                    <td className="py-1.5 pr-3 whitespace-nowrap">{r.auctionDate ?? '—'}</td>
                    <td className="py-1.5 pr-3">
                      <span className="text-text-primary">{r.term || r.kind}</span>{' '}
                      <span className="text-text-muted">{r.kind}{r.reopening ? ' (reopening)' : ''}</span>
                    </td>
                    <td className="py-1.5 pr-3 whitespace-nowrap">{r.maturityDate ?? '—'}</td>
                    <td className="py-1.5 pr-0 text-right whitespace-nowrap">
                      {fig ? (
                        <>
                          <span className="font-semibold text-text-primary">{fig.valuePct.toFixed(3)}%</span>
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

      {upcoming.length > 0 && (
        <details className="text-xs">
          <summary className="cursor-pointer text-text-muted">Announced auctions ({upcoming.length})</summary>
          <ul className="mt-1 space-y-1 text-text-secondary">
            {upcoming.map((u, i) => (
              <li key={`${u.cusip ?? u.description ?? i}-${u.auctionDate ?? i}`}>
                {u.auctionDate ?? 'date TBA'} — {u.term || u.description || u.kind} ({u.kind})
                {u.minBidUsd != null && <span className="text-text-muted"> · minimum bid ${u.minBidUsd.toLocaleString()}</span>}
              </li>
            ))}
          </ul>
        </details>
      )}

      <p className="text-[10px] text-text-muted">
        Source: U.S. Department of the Treasury, Bureau of the Fiscal Service — TreasuryDirect securities API.
      </p>
    </section>
  )
}
