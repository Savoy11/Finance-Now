'use client'

import { PerformanceCard } from '@/components/markets/PerformanceCard'
import { useSecurityChart } from '@/components/markets/PriceChartCard'
import { useFxPairHistory } from '@/components/markets/FxHistoryCard'
import { useYieldHistory } from '@/components/markets/YieldHistoryCard'
import {
  performanceFromPoints,
  yieldChangesFromPoints,
  type AssetPerformance,
  type PerfPoint,
} from '@/lib/data/assetPerformance'
import { ECB_RATE_DESCRIPTION, pairRateBasis } from '@/lib/data/fxReference'
import type { CurrencyEntry } from '@/lib/data/currencyCatalog'

// Historic performance for the macro pages (D247), one thin card per data
// source so each names its own basis honestly:
//
//   • ChartPerformanceCard — commodities, the Dollar Index and the rate
//     FUTURES, from the same keyed security-chart ladder their charts read.
//     The short series shares the chart's own 1y query (React Query dedupes);
//     only the long series is an extra request. With no configured provider it
//     says so, the page's standing posture for key-gated macro symbols.
//   • FxPerformanceCard — ECB reference pairs, keyless, from the same
//     fx-pair-history the chart reads; carries the ECB citation line (D203).
//   • YieldPerformanceCard — Treasury par yields. A yield is not a price, so
//     these are CHANGES IN LEVEL in basis points (the D137 shape), never a
//     "% return", and the card's bp unit stays uncoloured.
//
// Short windows (1M–1Y) come from the 1y series; 3Y/5Y from the long one, so a
// "5Y" figure is measured against a value actually ~5 years old or not at all.

function merge(short: AssetPerformance, long: AssetPerformance, shortHasData: boolean): AssetPerformance {
  return {
    asOf: short.asOf ?? long.asOf,
    stale: shortHasData ? short.stale : long.stale,
    windows: { ...short.windows, y3: long.windows.y3, y5: long.windows.y5 },
  }
}

const BASIS_LABEL: Record<string, string> = {
  'splits-and-dividends': 'dividend- and split-adjusted daily closes',
  'splits': 'split-adjusted daily closes',
  'unadjusted': 'unadjusted daily closes',
}

/** Commodities, the Dollar Index and rate futures: the keyed security-chart ladder. */
export function ChartPerformanceCard({ symbol }: { symbol: string }) {
  const short = useSecurityChart(symbol, '1y')
  const long = useSecurityChart(symbol, 'max')

  const toPoints = (points?: Array<{ t: number; close: number }>): PerfPoint[] =>
    (points ?? []).map((p) => ({ time: p.t / 1000, value: p.close }))

  const loaded = !short.isPending && !long.isPending
  const shortPoints = toPoints(short.data?.ok ? short.data.chart?.points : undefined)
  const longPoints = toPoints(long.data?.ok ? long.data.chart?.points : undefined)
  const perf = loaded
    ? merge(performanceFromPoints(shortPoints), performanceFromPoints(longPoints), shortPoints.length > 0)
    : undefined

  const basis = short.data?.chart?.basis ?? long.data?.chart?.basis
  const unavailable = loaded && shortPoints.length === 0 && longPoints.length === 0
    ? 'Needs a live price-history source — add a provider key on the Integrations page. Macro coverage differs by provider.'
    : null

  return (
    <PerformanceCard
      perf={perf}
      basis={<>Worked out from {basis ? BASIS_LABEL[basis] ?? basis : 'daily closes'}</>}
      unavailable={unavailable}
    />
  )
}

/** ECB reference pairs: keyless daily rates, the chart's own source. */
export function FxPerformanceCard({ pair }: { pair: CurrencyEntry }) {
  const short = useFxPairHistory(pair.slug, '1y', true)
  const long = useFxPairHistory(pair.slug, '10y', true)

  const toPoints = (points?: Array<{ date: string; rate: number }>): PerfPoint[] =>
    (points ?? []).map((p) => ({ time: Date.parse(`${p.date}T00:00:00Z`) / 1000, value: p.rate }))

  const loaded = !short.isPending && !long.isPending
  const shortPoints = toPoints(short.data?.ok ? short.data.points : undefined)
  const longPoints = toPoints(long.data?.ok ? long.data.points : undefined)
  const perf = loaded
    ? merge(performanceFromPoints(shortPoints), performanceFromPoints(longPoints), shortPoints.length > 0)
    : undefined
  const unavailable = loaded && shortPoints.length === 0 && longPoints.length === 0
    ? 'The ECB rate history could not be read just now.'
    : null

  return (
    <PerformanceCard
      perf={perf}
      basis={<>{ECB_RATE_DESCRIPTION} {pairRateBasis(pair)}</>}
      unavailable={unavailable}
    />
  )
}

/** Treasury par yields: changes in level, in basis points — not returns. */
export function YieldPerformanceCard({ maturity }: { maturity: string }) {
  const short = useYieldHistory(maturity, '1y', true)
  const long = useYieldHistory(maturity, '10y', true)

  const toPoints = (points?: Array<{ date: string; yieldPct: number }>): PerfPoint[] =>
    (points ?? []).map((p) => ({ time: Date.parse(`${p.date}T00:00:00Z`) / 1000, value: p.yieldPct }))

  const loaded = !short.isPending && !long.isPending
  const shortPoints = toPoints(short.data?.ok ? short.data.points : undefined)
  const longPoints = toPoints(long.data?.ok ? long.data.points : undefined)
  const perf = loaded
    ? merge(yieldChangesFromPoints(shortPoints), yieldChangesFromPoints(longPoints), shortPoints.length > 0)
    : undefined
  const unavailable = loaded && shortPoints.length === 0 && longPoints.length === 0
    ? 'The Treasury yield history could not be read just now.'
    : null

  return (
    <PerformanceCard
      title="Yield change"
      perf={perf}
      unit="bp"
      basis="The change in this yield over each window, in basis points, from the official Treasury par curve — a change in level, not a return"
      unavailable={unavailable}
    />
  )
}
