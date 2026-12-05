'use client'

import { useQuery } from '@tanstack/react-query'
import { PerformanceCard } from '@/components/markets/PerformanceCard'
import { performanceFromPoints, type PerfPoint } from '@/lib/data/assetPerformance'
import { mergeCredits, parseCredits } from '@/lib/data/dataSources'
import { STALE_TIME_LONG } from '@/lib/constants'
import type { OhlcvCandle } from '@/app/live-data/ohlcv/route'

// Historic performance on the coin page's Overview tab (D247): 1M–1Y worked
// out from a year of DAILY closing prices, 3Y and 5Y from a decade of WEEKLY
// ones — two requests, both `closes=1`, because returns read nothing but the
// close and CoinGecko's free candles stop at 365 days (D103). The 7- and
// 30-day changes in Supply & Price History are CoinGecko's own figures and
// stay as they are; these are worked out here and say so.
//
// This file is a closes-only reader: it is listed in closesReaders.test.ts,
// and closesCredits.test.ts holds it to passing Coin Metrics' credit on
// whenever that backup served (T-434, D108).

interface ClosesResponse {
  ok: boolean
  candles?: OhlcvCandle[]
  attributions?: unknown
}

function useCloses(id: string, range: '1Y' | '10Y') {
  return useQuery<ClosesResponse>({
    queryKey: ['ohlcv', id, range, 'closes'],
    queryFn: () => fetch(`/live-data/ohlcv?id=${encodeURIComponent(id)}&range=${range}&closes=1`).then((r) => r.json()),
    staleTime: STALE_TIME_LONG,
    retry: false,
  })
}

const toPoints = (res: ClosesResponse | undefined): PerfPoint[] =>
  (res?.ok ? res.candles ?? [] : []).map((c) => ({ time: c.time, value: c.close }))

export function CoinPerformanceCard({ assetId }: { assetId: string }) {
  const daily = useCloses(assetId, '1Y')
  const long = useCloses(assetId, '10Y')

  const loaded = !daily.isPending && !long.isPending
  const dailyPoints = toPoints(daily.data)
  const longPoints = toPoints(long.data)

  const perfDaily = performanceFromPoints(dailyPoints)
  const perfLong = performanceFromPoints(longPoints)
  // Short windows from the daily series, 3Y/5Y from the weekly one; when the
  // daily series is missing entirely, the weekly one must not stand in for the
  // short windows — its figures would be up to a week off a "1M" label.
  const perf = loaded
    ? {
        asOf: perfDaily.asOf ?? perfLong.asOf,
        stale: dailyPoints.length > 0 ? perfDaily.stale : perfLong.stale,
        windows: { ...perfDaily.windows, y3: perfLong.windows.y3, y5: perfLong.windows.y5 },
      }
    : undefined

  const credits = mergeCredits(parseCredits(daily.data?.attributions), parseCredits(long.data?.attributions))
  const unavailable = loaded && dailyPoints.length === 0 && longPoints.length === 0
    ? 'No closing-price history answered for this coin.'
    : null

  return (
    <PerformanceCard
      perf={perf}
      basis="Worked out from closing prices — daily up to one year, weekly beyond"
      credits={credits}
      unavailable={unavailable}
    />
  )
}
