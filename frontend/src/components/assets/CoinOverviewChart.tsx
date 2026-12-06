'use client'

import { useMemo, useState } from 'react'
import dynamic from 'next/dynamic'
import { clsx } from 'clsx'
import { RefreshCw } from 'lucide-react'
import { useCryptoChartSeries } from '@/hooks/useCryptoChartSeries'
import { ClosingPricesNotice } from '@/components/charts/ClosingPricesNotice'
import { candleGranularity } from '@/lib/utils/candleGranularity'
import { ohlcvSourceLabel } from '@/lib/utils/ohlcvSource'
import { formatAssetPrice } from '@/lib/utils/format'

// The coin page's Overview tab had no picture of the price at all — the only
// chart lived on the Technical Analysis tab (D248). This card is the compact
// front-page view: the same candles-first, closing-prices-fallback series as
// every crypto chart (T-423, D103), drawn as an area with no indicators. The
// full chart with indicators, patterns and key levels stays on the TA tab.

const AreaPriceChart = dynamic(
  () => import('@/components/charts/CandlestickChart'),
  { ssr: false, loading: () => <div className="h-full animate-pulse bg-bg-elevated/40" /> },
)

const RANGES = ['1M', '3M', '1Y'] as const
type Range = typeof RANGES[number]

const NO_INDICATORS = new Set<string>()

/**
 * Today's traded range: where the live price sits between CoinGecko's 24-hour
 * low and high. Rendered only when all three figures exist — a bar with a
 * guessed end would place the marker somewhere the market never was.
 */
function DayRangeBar({ low, high, price }: { low: number; high: number; price: number }) {
  const span = high - low
  const pct = span > 0 ? Math.min(100, Math.max(0, ((price - low) / span) * 100)) : 50
  return (
    <div className="pt-3 border-t border-border/60">
      <div className="flex items-center justify-between text-[10px] uppercase tracking-wider text-text-muted mb-1.5">
        <span>Today&rsquo;s range</span>
      </div>
      <div className="relative h-1.5 rounded-full bg-bg-elevated">
        <div
          className="absolute top-1/2 -translate-y-1/2 size-3 rounded-full bg-accent-blue border-2 border-bg-card"
          style={{ left: `calc(${pct}% - 6px)` }}
          aria-hidden
        />
      </div>
      <div className="mt-1.5 flex items-center justify-between font-mono text-[11px] tabular-nums text-text-secondary">
        <span>{formatAssetPrice(low)}</span>
        <span>{formatAssetPrice(high)}</span>
      </div>
    </div>
  )
}

export function CoinOverviewChart({ assetId, symbol, price, high24h, low24h }: {
  assetId: string
  symbol: string
  price: number | null
  high24h: number | null
  low24h: number | null
}) {
  const [range, setRange] = useState<Range>('3M')
  const { data, closeOnly, closesReason, candleError, credits, isFetching } = useCryptoChartSeries(assetId, range, {
    staleTime: range === '1M' ? 300_000 : 900_000,
  })
  const candles = useMemo(() => data?.candles ?? [], [data])

  return (
    <div className="rounded-card border border-border bg-bg-card p-4 space-y-3">
      <div className="flex items-center justify-between gap-2">
        <h3 className="text-sm font-medium text-text-secondary">Price Chart</h3>
        <div className="flex items-center gap-2">
          {isFetching && <RefreshCw size={12} className="animate-spin text-text-muted" aria-hidden />}
          <div className="flex items-center rounded-lg border border-border overflow-hidden">
            {RANGES.map((r) => (
              <button
                key={r}
                onClick={() => setRange(r)}
                className={clsx('px-2.5 py-1 text-xs font-medium transition-colors',
                  range === r ? 'bg-accent-blue/20 text-accent-blue' : 'text-text-muted hover:text-text-secondary hover:bg-bg-elevated')}
              >
                {r}
              </button>
            ))}
          </div>
        </div>
      </div>

      <div className="rounded-xl border border-border overflow-hidden" style={{ height: 260 }}>
        {candles.length > 0 ? (
          <AreaPriceChart candles={candles} activeIndicators={NO_INDICATORS} chartType="area" />
        ) : (
          <div className="flex items-center justify-center h-full text-text-muted">
            {isFetching
              ? <span className="text-sm">Loading chart…</span>
              : <span className="text-sm">No price history available for {symbol}</span>}
          </div>
        )}
      </div>

      {closeOnly && closesReason && (
        <ClosingPricesNotice
          reason={closesReason}
          size={candleGranularity(candles.map((c) => c.time))}
          source={ohlcvSourceLabel(data?.source)}
          candleError={candleError}
          panelsOff={[]}
          credits={credits}
        />
      )}

      <p className="text-[11px] text-text-muted">
        The Technical Analysis tab has the full chart with indicators, patterns and key levels.
      </p>

      {price != null && high24h != null && low24h != null && (
        <DayRangeBar low={low24h} high={high24h} price={price} />
      )}
    </div>
  )
}
