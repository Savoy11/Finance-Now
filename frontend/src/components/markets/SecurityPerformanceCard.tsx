'use client'

import { useQuery } from '@tanstack/react-query'
import { PerformanceCard } from '@/components/markets/PerformanceCard'
import type { AssetPerformance } from '@/lib/data/assetPerformance'
import type { SecurityReturnsResponse } from '@/app/live-data/security-returns/route'
import { STALE_TIME_LONG } from '@/lib/constants'

// Historic performance for one stock or fund (D247): the security-returns
// route fetched LONG (?years=5) so 3Y and 5Y can be measured, computed
// server-side from adjusted daily closes (Tiingo first, FMP behind it —
// T-470's ladder, T-441's shared basis). One request for one symbol, well
// inside the route's caps; the registry's 50-row pages keep their short fetch.
//
// On a fund page this sits apart from FundReturnsCard (T-459), which shows the
// fund's OWN reported monthly returns from its N-PORT filings: these figures
// are worked out from daily market prices, and the basis line says so.

export function SecurityPerformanceCard({ symbol, note }: {
  symbol: string
  /** An extra sentence after the basis — the fund page points at the filed returns below. */
  note?: string
}) {
  const { data, isPending } = useQuery<SecurityReturnsResponse>({
    queryKey: ['security-returns', 'detail', symbol],
    queryFn: () => fetch(`/live-data/security-returns?symbols=${encodeURIComponent(symbol)}&years=5`).then((r) => r.json()),
    staleTime: STALE_TIME_LONG,
    retry: false,
  })

  const r = data?.returns?.[symbol.toUpperCase()]
  const perf: AssetPerformance | undefined = isPending
    ? undefined
    : {
        asOf: null,
        stale: false,
        windows: {
          m1: r?.m1 ?? null, m3: r?.m3 ?? null, m6: r?.m6 ?? null, ytd: r?.ytd ?? null,
          y1: r?.y1 ?? null, y3: r?.y3 ?? null, y5: r?.y5 ?? null,
        },
      }

  const provider = data?.sources?.[symbol.toUpperCase()]
  const providerName = provider === 'tiingo' ? 'Tiingo' : provider === 'fmp' ? 'FMP' : null
  const unavailable = !isPending && !r
    ? (data?.error ?? 'No trailing-returns provider carries this symbol.')
    : null

  // T-401: a figure computed on unadjusted closes must say so — a split or
  // payout inside a window distorts it.
  const adjustedPart = r?.adjusted === false
    ? <span className="text-amber-400">Worked out from UNADJUSTED daily closes — a split or payout inside a window distorts these figures</span>
    : <>Worked out from dividend- and split-adjusted daily closes{providerName ? <> · {providerName}</> : null}</>

  return (
    <PerformanceCard
      perf={perf}
      basis={<>{adjustedPart}{note ? <> · {note}</> : null}</>}
      unavailable={unavailable}
    />
  )
}
