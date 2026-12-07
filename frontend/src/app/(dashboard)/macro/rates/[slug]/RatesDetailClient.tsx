'use client'

import Link from 'next/link'
import { useQuery } from '@tanstack/react-query'
import { clsx } from 'clsx'
import { ArrowLeft, ExternalLink } from 'lucide-react'
import { PriceChartCard } from '@/components/markets/PriceChartCard'
import { YieldHistoryCard } from '@/components/markets/YieldHistoryCard'
import { ChartPerformanceCard, YieldPerformanceCard } from '@/components/markets/MacroPerformanceCards'
import { parLabelFor } from '@/lib/data/yieldHistory'
import { TermStructureCard } from '@/components/markets/TermStructureCard'
import { SourceLine } from '@/components/ui/SourceLine'
import { AssetActions } from '@/components/markets/AssetActions'
import { InstrumentNewsCard } from '@/components/markets/InstrumentNewsCard'
import { RATES_CATEGORY_INFO, formatRatesQuote, getRatesEntry } from '@/lib/data/ratesCatalog'
import { getFund } from '@/lib/data/fundCatalog'
import { yieldFromCurve, curveYieldSourceLabel } from '@/lib/data/ratesFromCurve'
import { rateMoveEffect } from '@/lib/utils/parBondDuration'
import type { YieldCurveResponse } from '@/app/live-data/treasury-yield-curve/route'
import { STALE_TIME_SHORT, STALE_TIME_LONG } from '@/lib/constants'

// Rates instrument detail — live quote, history chart, and instrument facts.
// Yield indices chart the yield itself; futures chart the price in points.

interface Quote { price: number | null; change: number | null; changePercent: number | null; previousClose: number | null }
interface QuotesResponse { ok: boolean; quotes?: Record<string, Quote> }

export function RatesDetailClient({ slug }: { slug: string }) {
  // Slug validity is guaranteed by the server wrapper (notFound otherwise).
  const entry = getRatesEntry(slug)!
  const info = RATES_CATEGORY_INFO[entry.category]
  const isYield = entry.quoteBasis === 'pct'

  // A yield index reads off the official Treasury par curve; only futures need a
  // provider quote. See lib/data/ratesFromCurve.ts for why (D3, 2026-09-03).
  // The queryKey matches the overview page's, so this is usually a cache hit.
  const { data: curve } = useQuery<YieldCurveResponse>({
    queryKey: ['treasury-yield-curve'],
    queryFn: () => fetch('/live-data/treasury-yield-curve').then((r) => r.json()),
    staleTime: STALE_TIME_LONG,
    enabled: isYield,
  })
  const curveYield = yieldFromCurve(entry, curve?.ok ? curve.latest : null)

  const { data: quote, isLoading } = useQuery<Quote | null>({
    queryKey: ['rates-quote', entry.symbol],
    queryFn: async () => {
      const res = await fetch(`/live-data/security-quotes?symbols=${encodeURIComponent(entry.symbol)}`)
      const json: QuotesResponse = await res.json()
      return json.quotes?.[entry.symbol] ?? null
    },
    staleTime: STALE_TIME_SHORT,
    refetchInterval: 1000 * 60 * 2,
    enabled: !isYield,
  })

  const up = (quote?.changePercent ?? 0) >= 0
  // For a yield, "up" means borrowing costs rose — color it neutral-informative
  // rather than pretending higher yields are unambiguously good or bad.
  const changeColor = isYield
    ? (up ? 'text-amber-400' : 'text-accent-blue')
    : (up ? 'text-emerald-400' : 'text-red-400')
  const proxies = entry.etfProxies
    .map((symbol) => ({ symbol, fund: getFund(symbol) }))
    .filter((p) => p.fund != null)

  return (
    <div className="space-y-6 max-w-(--breakpoint-xl) mx-auto">
      <div><Link href="/macro/rates" className="inline-flex items-center gap-1.5 text-xs text-text-muted hover:text-text-secondary transition-colors">
        <ArrowLeft size={13} aria-hidden /> Bonds &amp; Rates
      </Link></div>

      {/* Header + live quote */}
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <div className="flex items-center gap-2.5">
            <h1 className="text-xl font-semibold text-text-primary">{entry.name}</h1>
            <span className="font-mono text-sm text-text-muted">{entry.symbol}</span>
            <span className="flex items-center gap-1.5 px-2 py-0.5 rounded-full text-[11px] font-medium border border-border text-text-secondary">
              <span className="size-1.5 rounded-full" style={{ backgroundColor: info.color }} aria-hidden />
              {info.label}
            </span>
          </div>
          <p className="mt-1 text-xs text-text-muted">
            {isYield
              ? 'US Treasury par yield · official daily publication'
              : 'CBOT futures · front-month continuous, points of par'}
          </p>
        </div>
        <div className="text-right">
          {curveYield ? (
            <>
              <p className="text-2xl font-mono tabular-nums font-semibold text-text-primary">
                {formatRatesQuote(entry, curveYield.yieldPct)}
              </p>
              {/* No day-change line: the curve publishes daily, so there is no
                  intraday move to report and inventing one would misdescribe
                  the reading. */}
              <p className="text-xs text-text-muted">{curveYieldSourceLabel(curveYield)}</p>
            </>
          ) : quote?.price != null ? (
            <>
              <p className="text-2xl font-mono tabular-nums font-semibold text-text-primary">
                {formatRatesQuote(entry, quote.price)}
              </p>
              {quote.changePercent != null && (
                <p className={clsx('text-sm font-mono tabular-nums', changeColor)}>
                  {up ? '+' : ''}{quote.changePercent.toFixed(2)}% today
                </p>
              )}
            </>
          ) : (
            <p className="text-sm text-text-muted">
              {isYield ? 'Treasury curve unavailable' : isLoading ? 'Fetching live quote…' : 'Live quote unavailable'}
            </p>
          )}
        </div>
      </div>

      {/* Provenance for the live quote above. Detail pages carried no
          SourceLine while every registry page did, so the page with the most
          specific numbers was the one with no attribution. */}
      <SourceLine id={isYield ? 'treasury-yield-curve' : 'macro-quotes'} />

      {/* Watch it, compare it, ask the AI (T-454). No price alert: macro quotes are
          mostly unserved, and their units are not dollars. */}
      <AssetActions asset={{ kind: 'macro', symbol: entry.symbol, name: entry.name, key: `sec:${entry.symbol}` }} />

      <div className="grid grid-cols-1 xl:grid-cols-3 gap-4">
        <div className="xl:col-span-2">
          {/* T-446: a yield's history is the official curve's own, since no provider
              serves these symbols any (D3); futures still chart through the ladder. */}
          {isYield && parLabelFor(entry.maturityYears)
            ? <YieldHistoryCard maturities={[parLabelFor(entry.maturityYears)!]} defaultMaturity={parLabelFor(entry.maturityYears)!} />
            : <PriceChartCard symbol={entry.symbol} valueFormat="plain" />}

          {/* Historic change over standard windows (D247): a yield's is in basis
              points from the official curve — a change in level, not a return;
              a futures contract's is a % change from the keyed ladder. */}
          <div className="mt-4">
            {isYield && parLabelFor(entry.maturityYears)
              ? <YieldPerformanceCard maturity={parLabelFor(entry.maturityYears)!} />
              : <ChartPerformanceCard symbol={entry.symbol} />}
          </div>

          {/* Treasury FUTURES have a contract curve; yield indices don't — for
              those, the curve is the Treasury par curve on /macro/rates, and
              the route says so rather than drawing a second thing. */}
          {entry.category === 'future' && (
            <div className="mt-4">
              <TermStructureCard slug={slug} kind="rate" />
            </div>
          )}
        </div>

        <div className="space-y-4">
          <div className="rounded-card border border-border bg-bg-card p-4">
            <h2 className="text-sm font-medium text-text-secondary mb-3">Instrument</h2>
            <dl className="space-y-2 text-xs">
              <div className="flex justify-between"><dt className="text-text-muted">Type</dt><dd className="text-text-primary">{info.label}</dd></div>
              <div className="flex justify-between">
                <dt className="text-text-muted">Quoted as</dt>
                <dd className="text-text-primary font-mono">{isYield ? 'yield, %' : 'price, points of par'}</dd>
              </div>
              {quote?.previousClose != null && (
                <div className="flex justify-between"><dt className="text-text-muted">Previous close</dt><dd className="text-text-primary font-mono tabular-nums">{formatRatesQuote(entry, quote.previousClose)}</dd></div>
              )}
            </dl>
            <p className="mt-3 pt-3 border-t border-border/60 text-xs text-text-muted leading-relaxed">{entry.description}</p>
            <p className="mt-3 text-[11px] text-text-muted leading-relaxed">
              {isYield
                ? 'A rising yield means falling bond prices — and vice versa. The chart tracks the yield itself.'
                : 'Futures prices move inversely to yields: this contract rallies when rates fall.'}
            </p>
          </div>

          {/* Price sensitivity (D92, T-420): duration as arithmetic, from the
              official par yield above. Only for the yield entries, where the
              maturity and the yield are both known; a futures contract tracks
              whichever bond is cheapest to deliver, which this cannot know. */}
          {curveYield && (() => {
            const e = rateMoveEffect(entry.maturityYears, curveYield.yieldPct)
            const pct = (v: number) => `${v >= 0 ? '+' : '−'}${Math.abs(v).toFixed(1)}%`
            const isBill = entry.maturityYears <= 1
            return (
              <div className="rounded-card border border-border bg-bg-card p-4">
                <h2 className="text-sm font-medium text-text-secondary mb-3">If Rates Move</h2>
                <p className="text-xs text-text-muted leading-relaxed">
                  For a Treasury {isBill ? 'bill' : 'bought at par'} maturing in {entry.maturityYears < 1
                    ? `${Math.round(entry.maturityYears * 52)} weeks`
                    : `${entry.maturityYears} years`}, at today&rsquo;s yield:
                </p>
                <dl className="mt-3 space-y-2 text-xs">
                  <div className="flex justify-between">
                    <dt className="text-text-muted">Yield up {e.movePct} point</dt>
                    <dd className="font-mono tabular-nums text-text-primary">{pct(e.ifRisesPct)} in price</dd>
                  </div>
                  <div className="flex justify-between">
                    <dt className="text-text-muted">
                      Yield down {e.fallMovePct < e.movePct ? `${e.fallMovePct.toFixed(2)} (to zero)` : `${e.movePct} point`}
                    </dt>
                    <dd className="font-mono tabular-nums text-text-primary">{pct(e.ifFallsPct)} in price</dd>
                  </div>
                  <div className="flex justify-between">
                    <dt className="text-text-muted">Duration</dt>
                    <dd className="font-mono tabular-nums text-text-primary">{e.durationYears.toFixed(2)} years</dd>
                  </div>
                </dl>
                <p className="mt-3 pt-3 border-t border-border/60 text-[11px] text-text-muted leading-relaxed">
                  Arithmetic, not a forecast: the standard bond-price formula applied to this maturity and
                  today&rsquo;s published yield{isBill ? '' : ', with coupons twice a year'}. Duration is the
                  rough rule of thumb (about that many percent per 1-point move); the two rows above are the
                  exact repricing, which is why a fall gains a little more than a rise loses. A fund holding
                  many bonds moves by its own duration, which its documents state.
                </p>
              </div>
            )
          })()}

          {/* Duration-matched funds */}
          <div className="rounded-card border border-border bg-bg-card p-4">
            <h2 className="text-sm font-medium text-text-secondary mb-3">Duration-Matched Funds</h2>
            {proxies.length > 0 ? (
              <div className="space-y-2">
                {proxies.map(({ symbol, fund }) => (
                  <Link key={symbol} href={`/funds/${symbol.toLowerCase()}`}
                    className="flex items-center gap-2 text-xs group">
                    <span className="font-mono font-semibold text-text-primary group-hover:text-accent-blue transition-colors w-12">{symbol}</span>
                    <span className="text-text-muted flex-1 truncate">{fund!.name}</span>
                    <ExternalLink size={11} className="text-text-muted group-hover:text-accent-blue transition-colors" aria-hidden />
                  </Link>
                ))}
              </div>
            ) : (
              <p className="text-xs text-text-muted leading-relaxed">
                No fund in the catalog matches this maturity band closely enough to list here.
              </p>
            )}
            <p className="mt-3 pt-3 border-t border-border/60 text-[11px] text-text-muted leading-relaxed">
              Nobody buys &ldquo;the {entry.name.toLowerCase()}&rdquo; directly — these funds hold Treasuries in
              the same maturity band, which is how this point on the curve is actually invested in.
            </p>
          </div>
        </div>
      </div>

      {/* The macro stories that name this instrument (T-456 b). */}
      <InstrumentNewsCard href={`/macro/rates/${slug}`} name={entry.name} />
    </div>
  )
}
