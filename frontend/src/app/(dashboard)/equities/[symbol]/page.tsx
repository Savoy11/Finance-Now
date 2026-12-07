'use client'

import Link from 'next/link'
import { useParams } from 'next/navigation'
import { useQuery } from '@tanstack/react-query'
import { clsx } from 'clsx'
import { ArrowLeft, ExternalLink, FileText, TrendingDown, TrendingUp } from 'lucide-react'
import { AssetActions } from '@/components/markets/AssetActions'
import { ModuleGate } from '@/components/layout/ModuleGate'
import { SourceLine } from '@/components/ui/SourceLine'
import { PriceChartCard, FiftyTwoWeekBar } from '@/components/markets/PriceChartCard'
import { MarketNewsList } from '@/components/markets/MarketNewsList'
import { SecFilingsFeed } from '@/components/markets/SecFilingsFeed'
import { FinancialRatios } from '@/components/markets/FinancialRatios'
import { FundamentalsTrend } from '@/components/markets/FundamentalsTrend'
import { CompanyProfileCard } from '@/components/markets/CompanyProfileCard'
import { SectorPeers } from '@/components/markets/SectorPeers'
import { AssetRatingPanel } from '@/components/markets/AssetRatingPanel'
import { StockBetaCard } from '@/components/markets/StockBetaCard'
import { NextEarningsCard } from '@/components/markets/NextEarnings'
import { QuarterlyResults } from '@/components/markets/QuarterlyResults'
import { StockOwnershipCards } from '@/components/markets/StockOwnershipCards'
import { SecurityPerformanceCard } from '@/components/markets/SecurityPerformanceCard'
import { getEquity, secFilingsUrl, SECTOR_INFO, type SectorId } from '@/lib/data/equityCatalog'
import { formatCurrency, formatPercent } from '@/lib/utils/format'
import { STALE_TIME_SHORT } from '@/lib/constants'
import type { SecurityQuotesResponse } from '@/app/live-data/security-quotes/route'
import type { StockUniverseResponse } from '@/app/live-data/stock-universe/route'

/** Only the fields the detail page needs — works for catalog and dynamic stocks. */
interface DetailEntry {
  symbol: string
  name: string
  sector: SectorId
  industry: string
  website: string
  /**
   * False for a stock found only on the SEC's list (T-450): the app knows a sector for its
   * curated 79 alone, and the SEC's industry code needs one request per company.
   */
  sectorKnown: boolean
  exchange: string | null
}

const SECTOR_UNKNOWN_TITLE =
  'The app has a sector only for its 79 curated stocks. This one was found on the SEC’s list of NYSE and Nasdaq stocks, which names its exchange but not its industry.'

// The gate wraps at the COMPONENT boundary, not inside the returned JSX. Placed
// inside, the inner component still mounts and its useQuery hooks still run and
// poll while the module is locked (W4-C2) — the lock notice renders over live
// fetching. CLAUDE.md's "Adding a New Page" checklist states this rule; these
// two detail pages were the surfaces that didn't follow it.
export default function EquityDetailPage() {
  return (
    <ModuleGate module="equities">
      <EquityDetailInner />
    </ModuleGate>
  )
}

function EquityDetailInner() {
  const params = useParams<{ symbol: string }>()
  const symbol = (params.symbol ?? '').toUpperCase()
  const staticEntry = getEquity(symbol)

  // Resolve non-catalog tickers from the live universe (FMP profile lookup, else the SEC's list
  // of NYSE and Nasdaq stocks, T-450). Asked for catalog
  // stocks too since D170: its share-count change is the split guard for P/E and yield.
  const { data: uniData, isLoading: uniLoading } = useQuery<StockUniverseResponse>({
    queryKey: ['stock-universe', symbol],
    queryFn: () => fetch(`/live-data/stock-universe?symbol=${encodeURIComponent(symbol)}`).then((r) => r.json()),
    enabled: !!symbol,
    staleTime: 1000 * 60 * 30,
    retry: 1,
  })
  const dyn = uniData?.entries?.[0]

  const entry: DetailEntry | undefined = staticEntry
    ? { symbol: staticEntry.symbol, name: staticEntry.name, sector: staticEntry.sector, industry: staticEntry.industry, website: staticEntry.website, sectorKnown: true, exchange: dyn?.exchange ?? null }
    : dyn
      ? {
          symbol: dyn.symbol, name: dyn.name, sector: dyn.sector, industry: dyn.industry, website: dyn.website ?? '',
          sectorKnown: !(uniData?.source === 'sec' && dyn.sector === 'other'), exchange: dyn.exchange,
        }
      : undefined

  const { data } = useQuery<SecurityQuotesResponse>({
    queryKey: ['security-quotes', symbol],
    queryFn: () => fetch(`/live-data/security-quotes?symbols=${encodeURIComponent(symbol)}`).then((r) => r.json()),
    staleTime: STALE_TIME_SHORT,
    refetchInterval: 60_000,
    enabled: !!entry,
  })

  if (!entry) {
    return (
      <div className="max-w-md mx-auto mt-24 rounded-card border border-border bg-bg-card p-8 text-center">
        {uniLoading ? (
          <>
            <p className="text-sm font-medium text-text-primary">Loading {symbol}…</p>
            <p className="mt-1 text-xs text-text-muted">Resolving this ticker from live data.</p>
          </>
        ) : (
          <>
            <p className="text-sm font-medium text-text-primary">Unknown symbol “{symbol}”</p>
            <p className="mt-1 text-xs text-text-muted">Couldn’t resolve this ticker from the catalog or live data.</p>
            <Link href="/equities" className="inline-block mt-4 text-xs text-accent-blue hover:underline">
              ← Back to Stock Registry
            </Link>
          </>
        )}
      </div>
    )
  }

  const quote = data?.quotes?.[symbol]
  // The live quote or nothing (D170): no stored price stands in for one.
  const price = quote && !quote.reference && quote.price != null && quote.price > 0 ? quote.price : null
  const change = price != null ? quote?.changePercent ?? null : null
  const sector = SECTOR_INFO[entry.sector]

  return (
    <div className="space-y-6 max-w-(--breakpoint-xl) mx-auto">
      {/* Header */}
      <div>
        <Link href="/equities" className="inline-flex items-center gap-1 text-xs text-text-muted hover:text-text-secondary transition-colors">
          <ArrowLeft size={12} aria-hidden /> Stock Registry
        </Link>
        <div className="mt-2 flex flex-wrap items-end justify-between gap-4">
          <div>
            <div className="flex items-center gap-3">
              <h1 className="text-2xl font-semibold text-text-primary">{entry.name}</h1>
              <span className="font-mono text-sm text-text-muted">{symbol}</span>
              {entry.sectorKnown ? (
                <span className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-sm text-[11px] font-medium border border-border text-text-secondary">
                  <span className="size-1.5 rounded-full" style={{ backgroundColor: sector.color }} aria-hidden />
                  {sector.label}
                </span>
              ) : (
                <span className="inline-flex items-center px-2 py-0.5 rounded-sm text-[11px] font-medium border border-dashed border-border text-text-muted"
                  title={SECTOR_UNKNOWN_TITLE}>
                  Sector not on file
                </span>
              )}
            </div>
            <p className="mt-1 text-xs text-text-muted">
              {entry.sectorKnown ? entry.industry : `Listed on ${entry.exchange ?? 'a US exchange'} · from the SEC’s list of listed companies`}
              {entry.website && (
                <>
                  {' · '}
                  <a href={entry.website} target="_blank" rel="noopener noreferrer" className="text-accent-blue/80 hover:text-accent-blue inline-flex items-center gap-0.5">
                    {entry.website.replace(/^https?:\/\/(www\.)?/, '')} <ExternalLink size={10} aria-hidden />
                  </a>
                </>
              )}
            </p>
          </div>
          <div className="text-right">
            <p className={clsx('font-mono text-3xl font-bold tabular-nums', price == null ? 'text-text-muted' : 'text-text-primary')}
              title={price == null ? 'No live quote: every quote provider needs an API key, and no stored price is shown in its place' : undefined}>
              {price == null ? '—' : formatCurrency(price)}
            </p>
            {change != null && (
              <p className={clsx('mt-0.5 flex items-center justify-end gap-1 font-mono text-sm tabular-nums',
                change >= 0 ? 'text-emerald-400' : 'text-red-400')}>
                {change >= 0 ? <TrendingUp size={14} aria-hidden /> : <TrendingDown size={14} aria-hidden />}
                {formatPercent(change, 2)} today
              </p>
            )}
          </div>
        </div>
      </div>

      {/* Provenance for the quote above. Detail pages carried no SourceLine
          while every registry page did, so the page with the most specific
          numbers was the one with no attribution. */}
      <SourceLine id="security-quotes" />

      {/* Watch it, set a price alert, compare it, ask the AI (T-454). The page's
          "Analyze with AI" link moved into this row as "Ask the AI". */}
      <AssetActions asset={{ kind: 'stock', symbol, name: entry.name, key: `sec:${symbol}` }} livePrice={price} />

      {/* Measured-risk rating (T-420, D92). Renders nothing while
          ASSET_PAGE_RATINGS_SHOWN is false (lib/risk/visibility.ts). */}
      <AssetRatingPanel kind="stock" id={symbol} />

      {/* Chart + stats */}
      <div className="grid grid-cols-1 xl:grid-cols-3 gap-4">
        <div className="xl:col-span-2 space-y-4">
          <PriceChartCard symbol={symbol} />
          <FiftyTwoWeekBar symbol={symbol} price={price} />
          {/* Historic performance over standard windows (D247). */}
          <SecurityPerformanceCard symbol={symbol} />
          <FinancialRatios symbol={symbol} price={price} shareChange={dyn?.symbol === symbol ? dyn.shareChange : null} />
          <FundamentalsTrend symbol={symbol} />
          {/* T-471: who holds the stock — the company's own share split with
              institutional 13F totals, then the catalog funds holding it. */}
          <StockOwnershipCards symbol={symbol} shareChange={dyn?.symbol === symbol ? dyn.shareChange : null} />
        </div>
        <div className="space-y-4">
          <CompanyProfileCard symbol={symbol} name={entry.name} />
          <NextEarningsCard symbol={symbol} />
          {/* T-461 (D222): what the company reported last, beside when it reports next. */}
          <QuarterlyResults symbol={symbol} />
          <StockBetaCard symbol={symbol} />
          <div className="rounded-card border border-border bg-bg-card p-4">
            <h2 className="text-sm font-medium text-text-secondary mb-3">Financial Statements</h2>
            <ul className="space-y-2.5">
              {[
                { label: 'Annual Reports (10-K)',      type: '10-K' },
                { label: 'Quarterly Reports (10-Q)',   type: '10-Q' },
                { label: 'Proxy Statements (DEF 14A)', type: 'DEF 14A' },
                { label: 'All SEC Filings',            type: '' },
              ].map(({ label, type }) => (
                <li key={label}>
                  <a
                    href={secFilingsUrl(symbol, type)}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="flex items-center justify-between text-sm text-text-secondary hover:text-accent-blue transition-colors group"
                  >
                    <span className="flex items-center gap-2">
                      <FileText size={13} className="text-text-muted group-hover:text-accent-blue transition-colors" aria-hidden />
                      {label}
                    </span>
                    <ExternalLink size={11} className="text-text-muted group-hover:text-accent-blue transition-colors" aria-hidden />
                  </a>
                </li>
              ))}
            </ul>
            <p className="mt-3 text-[11px] text-text-muted">Audited statements filed with the SEC · opens EDGAR</p>
          </div>
          <SecFilingsFeed symbol={symbol} />
        </div>
      </div>

      {/* Peers */}
      <SectorPeers symbol={symbol} sector={entry.sector} />

      {/* News */}
      <MarketNewsList symbol={symbol} limit={8} />

      <p className="text-[11px] text-text-muted text-center">
        Financial ratios, P/E and dividend yield come from the company&rsquo;s SEC filings, linked beside
        them, against the live price; with no live quote they show a dash ·
        Quotes: {price == null ? 'none available' : `live via ${data?.source}`}
      </p>
    </div>
  )
}
