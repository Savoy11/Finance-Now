'use client'

import { useMemo, useState } from 'react'
import Link from 'next/link'
import { keepPreviousData, useQuery } from '@tanstack/react-query'
import { clsx } from 'clsx'
import { AlertTriangle, ArrowDown, ArrowUp, ArrowUpDown, ChevronLeft, ChevronRight, ExternalLink, Info, LineChart, RefreshCw, Search } from 'lucide-react'
import { PageHeader } from '@/components/ui/PageHeader'
import { SourceLine } from '@/components/ui/SourceLine'
import { MetricCard } from '@/components/ui/MetricCard'
import { OutlierScanPanel } from '@/components/markets/OutlierScanPanel'
import { SECTOR_INFO, type SectorId } from '@/lib/data/equityCatalog'
import { peText, perShareFromFields, stockFigures, stockFiguresLink, yieldText } from '@/lib/data/stockPerShare'
import { marketCapText, marketCapUsd, outsideShareBand } from '@/lib/data/stockShares'
import {
  LEFT_OUT_LABELS, NO_WIDE_FILTERS, WHOLE_LIST_PRICE_REFUSAL, filterWide, isWideSortKey, sortWide,
  type LeftOutReason, type ListedExchange, type WideSortKey,
} from '@/lib/data/secListings'
import { formatCompact, formatCompactNumber, formatCurrency, formatPercent } from '@/lib/utils/format'
import { STALE_TIME_SHORT } from '@/lib/constants'
import { useScreenerUrl } from '@/lib/hooks/useScreenerUrl'
import type { StockUniverseResponse, UniverseEntry } from '@/app/live-data/stock-universe/route'
import type { SecurityQuotesResponse } from '@/app/live-data/security-quotes/route'
import type { SecurityReturnsResponse } from '@/app/live-data/security-returns/route'

// THE Stock Registry (T-450, D205; the page's only list since D246, 2026-12-05):
// every NYSE and Nasdaq common stock the SEC names, keyless. Screens and sorts
// run over the SEC figures for every stock — earnings and dividends per share,
// shares outstanding, and the sector grouped from each company's own SEC
// industry code (lib/data/stockSectors.ts, built offline). Price, market cap,
// P/E, yield and trailing returns are worked out against a live quote for the
// fifty rows on screen and are never sorted or screened over the whole list
// (WHOLE_LIST_PRICE_REFUSAL — the recorded exception to the price-sort rule in
// priceSortCoverage.test.ts). The rules are in lib/data/secListings.ts.

const PAGE_SIZE = 50

// Company · Sector · EPS · Div/sh · Shares · Price · Chg% · Mkt Cap · P/E · Yield · YTD · 1Y
const COLS = 'grid grid-cols-[minmax(0,2.5fr)_1.2fr_0.8fr_0.75fr_0.8fr_0.85fr_0.7fr_0.85fr_0.65fr_0.65fr_0.7fr_0.7fr] gap-2 px-4'

const SORT_TITLES: Record<WideSortKey, string> = {
  list: 'The order of the SEC’s own file',
  symbol: 'By ticker',
  sector: 'By sector group, from the industry code on each company’s SEC record; curated names keep their hand-checked sector',
  eps: 'By earnings per share for the latest fiscal year; stocks with no figure come last',
  dps: 'By dividends per share for that year (none counts as 0); stocks with no figure come last',
  shares: 'By shares outstanding on the latest SEC cover page; stocks with no figure come last',
}

const SPLIT_TITLE =
  'The share count has changed by a split’s worth since this fiscal year, so this figure is in the old shares. P/E and yield are not worked out until the next annual report.'
const NO_EPS_TITLE =
  'The SEC’s structured data has no earnings-per-share figure this app can use for this company. Companies reporting under international accounting standards, most foreign ones, have none.'
const CLASSES_TITLE = (n: number) =>
  `One of ${n} listed share classes of this company. Its SEC per-share figures are the company’s own and may be stated for one class only; check its filings.`

function SortHeader({ label, colKey, sortKey, sortAsc, onToggle, align = 'end' }: {
  label: string
  colKey: WideSortKey
  sortKey: WideSortKey
  sortAsc: boolean
  onToggle: (k: WideSortKey) => void
  align?: 'start' | 'end'
}) {
  return (
    <button
      onClick={() => onToggle(colKey)}
      title={SORT_TITLES[colKey]}
      className={clsx('flex items-center gap-1 text-xs font-medium uppercase tracking-wider transition-colors',
        align === 'end' ? 'justify-end' : 'justify-start',
        sortKey === colKey ? 'text-accent-blue' : 'text-text-muted hover:text-text-secondary')}
    >
      {label}
      {sortKey === colKey
        ? (sortAsc ? <ArrowUp size={11} aria-hidden /> : <ArrowDown size={11} aria-hidden />)
        : <ArrowUpDown size={11} className="opacity-40" aria-hidden />}
    </button>
  )
}

/** A price-based column: labelled, never sortable over the whole list. */
function OnScreenHeader({ label, title = WHOLE_LIST_PRICE_REFUSAL }: { label: string; title?: string }) {
  return (
    <span className="text-xs font-medium uppercase tracking-wider text-text-muted text-right" title={title}>
      {label}
    </span>
  )
}

/**
 * A trailing-return cell, page-scoped like the curated list's was: a missing
 * return renders a dash, never 0% — "we could not fetch this" and "this stock
 * returned nothing" must not look the same. `adjusted === false` means the
 * figure came from UNADJUSTED closes (the provider omitted adjClose), so a
 * split or distribution inside the window distorts it; T-401 decided to serve
 * these rather than go dark, on the condition that they SAY SO.
 */
function ReturnCell({ value, adjusted }: { value: number | null; adjusted?: boolean }) {
  const unadjusted = adjusted === false && value != null
  return (
    <div className={clsx('text-right font-mono tabular-nums text-xs',
      value == null ? 'text-text-muted' : value >= 0 ? 'text-emerald-400' : 'text-red-400')}>
      {value == null ? '—' : formatPercent(value, 1)}
      {unadjusted && (
        <span
          className="ml-0.5 align-super text-[9px] font-semibold text-amber-400"
          title="Computed from unadjusted closes — this provider did not supply an adjusted price for every day in the window, so a split or distribution inside it distorts this figure."
        >
          unadj
        </span>
      )}
    </div>
  )
}

function NumInput({ value, onChange, placeholder, label }: { value: string; onChange: (v: string) => void; placeholder: string; label: string }) {
  return (
    <input
      type="number"
      value={value}
      aria-label={label}
      onChange={(e) => onChange(e.target.value)}
      placeholder={placeholder}
      className="w-16 rounded-sm border border-border bg-bg-elevated px-2 py-1 text-xs font-mono text-text-primary placeholder:text-text-muted/60 focus:border-accent-blue/50 focus:outline-hidden"
    />
  )
}

function RangeFilter({ label, min, max, setMin, setMax, title }: { label: string; min: string; max: string; setMin: (v: string) => void; setMax: (v: string) => void; title?: string }) {
  return (
    <label className="flex items-center gap-1.5 text-xs text-text-muted" title={title}>
      {label}
      <NumInput value={min} onChange={setMin} placeholder="min" label={`${label} minimum`} />
      <span className="text-text-muted/50">–</span>
      <NumInput value={max} onChange={setMax} placeholder="max" label={`${label} maximum`} />
    </label>
  )
}

const num = (s: string): number => (s.trim() === '' ? NaN : parseFloat(s))

export function SecWideList() {
  const [query, setQuery] = useState('')
  const [sector, setSector] = useState<SectorId | 'all'>('all')
  const [exchange, setExchange] = useState<'all' | ListedExchange>('all')
  const [epsMin, setEpsMin] = useState('')
  const [epsMax, setEpsMax] = useState('')
  const [dpsMin, setDpsMin] = useState('')
  const [dpsMax, setDpsMax] = useState('')
  const [sharesMin, setSharesMin] = useState('')
  const [sharesMax, setSharesMax] = useState('')
  const [payersOnly, setPayersOnly] = useState(false)
  const [withEarningsOnly, setWithEarningsOnly] = useState(false)
  const [sortKey, setSortKey] = useState<WideSortKey>('list')
  const [sortAsc, setSortAsc] = useState(true)
  const [pageState, setPageState] = useState<{ sig: string; page: number }>({ sig: '', page: 0 })

  useScreenerUrl(
    {
      wq: query, wsector: sector, wexch: exchange, wepsMin: epsMin, wepsMax: epsMax, wdpsMin: dpsMin, wdpsMax: dpsMax,
      wshMin: sharesMin, wshMax: sharesMax, wpayers: payersOnly ? '1' : '', wearn: withEarningsOnly ? '1' : '',
      wsort: sortKey, wdir: sortAsc ? 'asc' : 'desc',
      // The retired curated list's keys (D246): never written (always ''), read
      // once below so an old shared /equities?sector=…&q=… link still lands
      // filtered, then dropped from the address by the write-back.
      sector: '', q: '', payers: '', sort: '', dir: '', list: '',
    },
    {
      wq: '', wsector: 'all', wexch: 'all', wepsMin: '', wepsMax: '', wdpsMin: '', wdpsMax: '', wshMin: '', wshMax: '',
      wpayers: '', wearn: '', wsort: 'list', wdir: 'asc',
      sector: '', q: '', payers: '', sort: '', dir: '', list: '',
    },
    (p) => {
      if (p.wq) setQuery(p.wq)
      if (p.wsector && p.wsector in SECTOR_INFO) setSector(p.wsector as SectorId)
      if (p.wexch === 'NYSE' || p.wexch === 'Nasdaq') setExchange(p.wexch)
      if (p.wepsMin) setEpsMin(p.wepsMin)
      if (p.wepsMax) setEpsMax(p.wepsMax)
      if (p.wdpsMin) setDpsMin(p.wdpsMin)
      if (p.wdpsMax) setDpsMax(p.wdpsMax)
      if (p.wshMin) setSharesMin(p.wshMin)
      if (p.wshMax) setSharesMax(p.wshMax)
      if (p.wpayers === '1') setPayersOnly(true)
      if (p.wearn === '1') setWithEarningsOnly(true)
      if (p.wsort && isWideSortKey(p.wsort)) setSortKey(p.wsort)
      if (p.wdir) setSortAsc(p.wdir !== 'desc')
      // The curated list's own keys, mapped where this list has the filter; its
      // price-derived screens (mcapMin, peMax, …) have no honest equivalent over
      // the whole list and are left unread. `list` was the two-list switch.
      if (p.q) setQuery(p.q)
      if (p.sector && p.sector in SECTOR_INFO) setSector(p.sector as SectorId)
      if (p.payers === '1') setPayersOnly(true)
      if (p.sort === 'symbol' || p.sort === 'sector') setSortKey(p.sort)
      if (p.dir === 'asc' || p.dir === 'desc') setSortAsc(p.dir === 'asc')
      void p.list
    },
  )

  const { data, isLoading, isFetching, refetch } = useQuery<StockUniverseResponse>({
    queryKey: ['stock-universe', 'sec'],
    queryFn: () => fetch('/live-data/stock-universe?list=sec').then((r) => r.json()),
    staleTime: 1000 * 60 * 30,
  })
  const all = useMemo(() => data?.entries ?? [], [data])

  const filters = useMemo(() => ({
    ...NO_WIDE_FILTERS, query, sector, exchange,
    epsMin: num(epsMin), epsMax: num(epsMax), dpsMin: num(dpsMin), dpsMax: num(dpsMax),
    sharesMinM: num(sharesMin), sharesMaxM: num(sharesMax), payersOnly, withEarningsOnly,
  }), [query, sector, exchange, epsMin, epsMax, dpsMin, dpsMax, sharesMin, sharesMax, payersOnly, withEarningsOnly])
  const filtered = useMemo(() => sortWide(filterWide(all, filters), sortKey, sortAsc), [all, filters, sortKey, sortAsc])

  const filterSig = JSON.stringify([filters, sortKey, sortAsc])
  const page = pageState.sig === filterSig ? pageState.page : 0
  const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE))
  const safePage = Math.min(page, totalPages - 1)
  const setPage = (next: number) => setPageState({ sig: filterSig, page: next })
  const pageEntries = filtered.slice(safePage * PAGE_SIZE, safePage * PAGE_SIZE + PAGE_SIZE)
  const pageSymbols = pageEntries.map((e) => e.symbol)

  // Live quotes for the rows on screen only: the whole list would be thousands of keyed requests.
  const { data: quoteData } = useQuery<SecurityQuotesResponse>({
    queryKey: ['security-quotes', 'sec-page', pageSymbols.join(',')],
    queryFn: () => fetch(`/live-data/security-quotes?symbols=${encodeURIComponent(pageSymbols.join(','))}`).then((r) => r.json()),
    enabled: pageSymbols.length > 0,
    staleTime: STALE_TIME_SHORT,
    refetchInterval: 120_000,
    placeholderData: keepPreviousData,
  })

  // Trailing returns for the visible page only, as on the curated list before it
  // (D246). Deliberately NOT sortable or screenable: the route is one keyed
  // request per symbol since the Yahoo removal (it refuses `?universe=` outright
  // rather than truncating), so the only returns the app can see are the fifty
  // on screen — the same reason fund return screening is off.
  const { data: pageReturnsData } = useQuery<SecurityReturnsResponse>({
    queryKey: ['security-returns', 'equities-page', pageSymbols.join(',')],
    queryFn: () => fetch(`/live-data/security-returns?symbols=${encodeURIComponent(pageSymbols.join(','))}`).then((r) => r.json()),
    enabled: pageSymbols.length > 0,
    staleTime: 1000 * 60 * 15,
    placeholderData: keepPreviousData,
  })
  const returnsUnavailable = pageReturnsData?.source === 'none'

  const leftOut = data?.leftOut
  const leftOutTotal = leftOut ? Object.values(leftOut).reduce((s, n) => s + n, 0) : 0
  const withEps = useMemo(() => all.filter((e) => e.eps != null).length, [all])
  const underOther = useMemo(() => all.filter((e) => e.sector === 'other').length, [all])
  const byExchange = useMemo(() => {
    const out: Record<string, number> = {}
    for (const e of all) if (e.exchange) out[e.exchange] = (out[e.exchange] ?? 0) + 1
    return out
  }, [all])
  const listedOn = (data?.listedOn ?? ['NYSE', 'Nasdaq']).join(' and ')

  const anyFilter = !!(query || sector !== 'all' || exchange !== 'all' || epsMin || epsMax || dpsMin || dpsMax || sharesMin || sharesMax || payersOnly || withEarningsOnly)
  const clearAll = () => {
    setQuery(''); setSector('all'); setExchange('all'); setEpsMin(''); setEpsMax(''); setDpsMin(''); setDpsMax('')
    setSharesMin(''); setSharesMax(''); setPayersOnly(false); setWithEarningsOnly(false)
  }
  const toggleSort = (k: WideSortKey) => {
    if (sortKey === k) setSortAsc((a) => !a)
    else { setSortKey(k); setSortAsc(k === 'symbol' || k === 'list' || k === 'sector') }
  }

  return (
    <div className="space-y-6 max-w-(--breakpoint-2xl) mx-auto">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <PageHeader
          title="Stock Registry"
          subtitle={data?.ok
            ? `${all.length.toLocaleString()} ${listedOn} stocks from the SEC’s list · refreshed daily`
            : `Every ${listedOn} stock the SEC lists`}
          icon={<LineChart size={20} aria-hidden />}
          description="Every common stock the SEC lists on the NYSE or Nasdaq, with each company’s figures from its SEC annual report and latest filing cover, and its sector from the industry code on its SEC record. No API key needed. Screens and sorts on those cover every stock; price, market cap, P/E, yield and trailing returns need a live quote, so they appear for the stocks on screen and are not sorted or screened over the whole list."
        />
        <div className="flex items-center gap-3 shrink-0">
          <div className="relative">
            <Search size={14} className="absolute left-2.5 top-1/2 -translate-y-1/2 text-text-muted" aria-hidden />
            <input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search symbol or name…"
              aria-label="Search the Stock Registry"
              className="w-56 sm:w-64 rounded-sm border border-border bg-bg-elevated pl-8 pr-3 py-1.5 text-sm text-text-primary placeholder:text-text-muted focus:border-accent-blue/50 focus:outline-hidden"
            />
          </div>
          <button
            onClick={() => refetch()}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-sm border border-border bg-bg-elevated text-xs text-text-secondary hover:text-text-primary transition-colors"
          >
            <RefreshCw size={12} className={isFetching ? 'animate-spin' : undefined} aria-hidden /> Refresh
          </button>
        </div>
      </div>

      <SourceLine id="stock-universe" />

      {data && !data.ok && (
        <div className="flex items-start gap-2.5 rounded-card border border-amber-500/20 bg-amber-500/5 px-4 py-3">
          <AlertTriangle size={16} className="text-amber-400/80 mt-0.5 shrink-0" aria-hidden />
          <p className="text-xs text-text-secondary leading-relaxed">
            The SEC’s list of listed companies could not be read just now{data.error ? ` (${data.error})` : ''}. Each stock’s own page and the search still work; try again later.
          </p>
        </div>
      )}

      {/* What this list can and cannot do */}
      <div className="flex items-start gap-2.5 rounded-card border border-border bg-bg-card px-4 py-3">
        <Info size={15} className="text-accent-blue/70 mt-0.5 shrink-0" aria-hidden />
        <ul className="text-xs text-text-secondary leading-relaxed space-y-1">
          <li>
            Earnings and dividends per share, shares outstanding and the sector come from each company’s own SEC filings and record, and are screened and sorted over every stock.
          </li>
          <li>
            Price, market cap, P/E, yield and YTD/1Y returns need a live quote, so they appear only for the {PAGE_SIZE} stocks on screen and are never sorted or screened over the whole list.
          </li>
          <li>
            A sector is the company’s SEC industry code grouped into this app’s sector names{data?.sectorsBuiltOn ? `, read in bulk on ${data.sectorsBuiltOn}` : ''}; the curated names keep their hand-checked sector.
            {underOther > 0 && <> {underOther.toLocaleString()} stocks sit under Other — their SEC record carries no code, or one outside the groups.</>}
          </li>
          {leftOut && leftOutTotal > 0 && (
            <li>
              Left out of the SEC’s file: {(Object.entries(leftOut) as Array<[LeftOutReason, number]>)
                .filter(([, n]) => n > 0)
                .map(([r, n]) => `${n.toLocaleString()} ${LEFT_OUT_LABELS[r]}`)
                .join(' · ')}. A few closed-end funds and trusts that file like companies may remain.
            </li>
          )}
        </ul>
      </div>

      {/* KPIs */}
      <div className="grid grid-cols-2 xl:grid-cols-4 gap-4">
        <MetricCard title="Listed stocks" loading={isLoading} value={all.length.toLocaleString()}
          subtitle={Object.entries(byExchange).map(([x, n]) => `${x} ${n.toLocaleString()}`).join(' · ') || '—'} accentColor="#3b82f6" />
        <MetricCard title="Matches" loading={isLoading} value={filtered.length.toLocaleString()}
          subtitle={anyFilter ? 'after filters' : 'no filters applied'} accentColor="#8b5cf6" />
        <MetricCard title="With earnings figure" loading={isLoading} value={withEps.toLocaleString()}
          subtitle="from the SEC’s annual data" accentColor="#14b8a6" />
        <MetricCard title="Left out" loading={isLoading} value={leftOut ? leftOutTotal.toLocaleString() : '—'}
          subtitle="other exchanges, preferred shares, funds" accentColor="#94a3b8" />
      </div>

      {/* AI outlier scan — its universe is the quoted list, named in its blurb */}
      <OutlierScanPanel />

      {/* Sector filter: covers every stock (D246) */}
      <div className="flex flex-wrap gap-1.5">
        <button
          onClick={() => setSector('all')}
          className={clsx('px-2.5 py-1 rounded-full text-xs font-medium border transition-colors',
            sector === 'all' ? 'bg-accent-blue/15 text-accent-blue border-accent-blue/30'
              : 'text-text-muted border-border hover:text-text-secondary hover:bg-bg-elevated')}
        >
          All Sectors
        </button>
        {(Object.entries(SECTOR_INFO) as Array<[SectorId, { label: string; color: string }]>).map(([id, info]) => (
          <button
            key={id}
            onClick={() => setSector(sector === id ? 'all' : id)}
            title={id === 'other'
              ? 'Stocks whose SEC record carries no industry code, or one outside the groups'
              : 'Grouped from the industry code on each company’s SEC record; curated names keep their hand-checked sector'}
            className={clsx('flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-medium border transition-colors',
              sector === id ? 'bg-accent-blue/15 text-accent-blue border-accent-blue/30'
                : 'text-text-muted border-border hover:text-text-secondary hover:bg-bg-elevated')}
          >
            <span className="size-1.5 rounded-full" style={{ backgroundColor: info.color }} aria-hidden />
            {info.label}
          </button>
        ))}
      </div>

      {/* Screener: the figures that cover every stock */}
      <div className="flex flex-wrap items-center gap-x-5 gap-y-2 rounded-card border border-border bg-bg-card px-4 py-3">
        <span className="text-xs font-medium uppercase tracking-wider text-text-muted">Screener</span>
        <label className="flex items-center gap-1.5 text-xs text-text-muted">
          Exchange
          <select
            value={exchange}
            onChange={(e) => setExchange(e.target.value as 'all' | ListedExchange)}
            className="rounded-sm border border-border bg-bg-elevated px-2 py-1 text-xs text-text-primary focus:border-accent-blue/50 focus:outline-hidden"
          >
            <option value="all">All</option>
            <option value="NYSE">NYSE</option>
            <option value="Nasdaq">Nasdaq</option>
          </select>
        </label>
        <RangeFilter label="EPS $" min={epsMin} max={epsMax} setMin={setEpsMin} setMax={setEpsMax}
          title="Earnings per share for the latest fiscal year, from the SEC’s annual data" />
        <RangeFilter label="Div/share $" min={dpsMin} max={dpsMax} setMin={setDpsMin} setMax={setDpsMax}
          title="Dividends per share for that fiscal year; a company paying none counts as 0, one with no figure is left out by any bound" />
        <RangeFilter label="Shares (M)" min={sharesMin} max={sharesMax} setMin={setSharesMin} setMax={setSharesMax}
          title="Shares outstanding on the latest SEC cover page, in millions" />
        <label className="flex items-center gap-1.5 text-xs text-text-muted">
          <input type="checkbox" checked={withEarningsOnly} onChange={(e) => setWithEarningsOnly(e.target.checked)} className="rounded-sm border-border" />
          With an earnings figure
        </label>
        <label className="flex items-center gap-1.5 text-xs text-text-muted">
          <input type="checkbox" checked={payersOnly} onChange={(e) => setPayersOnly(e.target.checked)} className="rounded-sm border-border" />
          Dividend payers only
        </label>
        <span className="text-[11px] text-text-muted" title={WHOLE_LIST_PRICE_REFUSAL}>
          No price, market-cap, P/E or yield screen: those need a live quote per stock, which only the rows on screen have.
        </span>
        {anyFilter && <button onClick={clearAll} className="text-xs text-accent-blue hover:underline">Clear all</button>}
        <span className="ml-auto text-[11px] text-text-muted">{filtered.length.toLocaleString()} match{filtered.length !== 1 ? 'es' : ''}</span>
      </div>

      {/* Table */}
      <div className="rounded-card border border-border bg-bg-card overflow-x-auto">
        <div className="min-w-[1280px]">
          <div className={clsx(COLS, 'py-2.5 border-b border-border bg-bg-elevated/40')}>
            <SortHeader label="Company" colKey="symbol" align="start" sortKey={sortKey} sortAsc={sortAsc} onToggle={toggleSort} />
            <SortHeader label="Sector" colKey="sector" align="start" sortKey={sortKey} sortAsc={sortAsc} onToggle={toggleSort} />
            <SortHeader label="EPS (FY)" colKey="eps" sortKey={sortKey} sortAsc={sortAsc} onToggle={toggleSort} />
            <SortHeader label="Div/sh" colKey="dps" sortKey={sortKey} sortAsc={sortAsc} onToggle={toggleSort} />
            <SortHeader label="Shares" colKey="shares" sortKey={sortKey} sortAsc={sortAsc} onToggle={toggleSort} />
            <OnScreenHeader label="Price" />
            <OnScreenHeader label="Chg %" />
            <OnScreenHeader label="Mkt Cap" />
            <OnScreenHeader label="P/E" />
            <OnScreenHeader label="Yield" />
            <OnScreenHeader label="YTD"
              title="Year-to-date total return for the visible page. Not sortable or screenable: returns are fetched per page, so a sort would order fifty rows as though it had seen every one." />
            <OnScreenHeader label="1Y"
              title="Trailing one-year return for the visible page. Not sortable or screenable, for the same reason as YTD." />
          </div>

          <div className="divide-y divide-border/60">
            {isLoading && all.length === 0
              ? Array.from({ length: 12 }, (_, i) => <div key={i} className="h-12 animate-shimmer bg-shimmer-gradient bg-size-[200%_100%]" />)
              : pageEntries.map((row) => <WideRowView key={row.symbol} row={row} quotes={quoteData} returns={pageReturnsData} />)}
            {!isLoading && data?.ok && filtered.length === 0 && (
              <p className="px-4 py-8 text-center text-sm text-text-muted">No stocks match the current filters.</p>
            )}
          </div>
        </div>

        {filtered.length > PAGE_SIZE && (
          <div className="flex items-center justify-between gap-4 px-4 py-2.5 border-t border-border bg-bg-elevated/40">
            <span className="text-[11px] text-text-muted">
              {(safePage * PAGE_SIZE + 1).toLocaleString()}–{Math.min((safePage + 1) * PAGE_SIZE, filtered.length).toLocaleString()} of {filtered.length.toLocaleString()}
            </span>
            <div className="flex items-center gap-2">
              <button
                onClick={() => setPage(Math.max(0, safePage - 1))}
                disabled={safePage === 0}
                className="flex items-center gap-1 px-2 py-1 rounded-sm border border-border text-xs text-text-secondary hover:text-text-primary hover:bg-bg-elevated transition-colors disabled:opacity-40 disabled:pointer-events-none"
              >
                <ChevronLeft size={13} aria-hidden /> Prev
              </button>
              <span className="text-[11px] text-text-muted tabular-nums">Page {safePage + 1} / {totalPages.toLocaleString()}</span>
              <button
                onClick={() => setPage(Math.min(totalPages - 1, safePage + 1))}
                disabled={safePage >= totalPages - 1}
                className="flex items-center gap-1 px-2 py-1 rounded-sm border border-border text-xs text-text-secondary hover:text-text-primary hover:bg-bg-elevated transition-colors disabled:opacity-40 disabled:pointer-events-none"
              >
                Next <ChevronRight size={13} aria-hidden />
              </button>
            </div>
          </div>
        )}
      </div>

      <p className="text-[11px] text-text-muted text-center">
        From the SEC’s list of companies, tickers and exchanges, refreshed daily
        {sortKey === 'list' ? ' · in the order the SEC’s file gives' : ''}
        {' · '}per-share figures, share counts and industry codes from the SEC’s own filing data
        {' · '}P/E, yield, market cap and YTD/1Y returns worked out against the live price for the stocks on screen, linked to each company’s filings
        {' · '}beta is on each stock’s page
        {quoteData?.updatedAt && ` · quotes updated ${new Date(quoteData.updatedAt).toLocaleTimeString()}`}
        {returnsUnavailable && (
          <span className="text-amber-400">
            {' · '}returns need a Tiingo or FMP key — showing dashes rather than a figure we cannot source
          </span>
        )}
      </p>
    </div>
  )
}

/** One row: the SEC figures always; the price-based figures only against a live quote. */
function WideRowView({ row, quotes, returns }: {
  row: UniverseEntry
  quotes: SecurityQuotesResponse | undefined
  returns: SecurityReturnsResponse | undefined
}) {
  const q = quotes?.quotes?.[row.symbol.toUpperCase()]
  const livePrice = q && !q.reference && q.price != null && q.price > 0 ? q.price : null
  const change = livePrice != null ? q?.changePercent ?? null : null
  const r = returns?.returns?.[row.symbol.toUpperCase()]
  const figures = stockFigures(perShareFromFields(row), livePrice)
  const cap = marketCapUsd(row.shares, livePrice)
  const pe = peText(figures)
  const yld = yieldText(figures)
  const link = stockFiguresLink(row.symbol)
  const split = outsideShareBand(row.shareChange)
  const sectorInfo = SECTOR_INFO[row.sector]
  const fy = row.perShareAsOf ? `the fiscal year ending ${row.perShareAsOf}` : 'the latest fiscal year'
  const icon = (what: string) => (
    <a href={link.href} target="_blank" rel="noopener noreferrer" title={link.title}
      aria-label={`${row.symbol} ${what}: ${link.text}`} onClick={(e) => e.stopPropagation()}
      className="ml-1 inline-flex align-middle text-accent-blue hover:text-accent-blue/80">
      <ExternalLink size={10} aria-hidden />
    </a>
  )
  return (
    <Link href={`/equities/${row.symbol.toLowerCase()}`} className={clsx(COLS, 'py-2.5 text-sm items-center hover:bg-bg-elevated/40 transition-colors')}>
      <div className="min-w-0 flex items-center gap-2">
        <span className="font-mono font-semibold text-text-primary">{row.symbol}</span>
        <span className="text-xs text-text-muted truncate">{row.name}</span>
        {(row.shareClasses ?? 1) > 1 && (
          <span className="shrink-0 rounded-sm border border-border px-1 text-[10px] text-text-muted" title={CLASSES_TITLE(row.shareClasses!)}>
            {row.shareClasses} classes
          </span>
        )}
        {row.exchange && <span className="shrink-0 text-[10px] text-text-muted/80">{row.exchange}</span>}
      </div>
      <div className="min-w-0">
        <span
          className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-sm text-[11px] font-medium border border-border text-text-secondary truncate"
          title={row.industry !== '—' ? `${row.industry} — the industry on the company’s SEC record` : 'No industry code on the company’s SEC record'}
        >
          <span className="size-1.5 rounded-full shrink-0" style={{ backgroundColor: sectorInfo.color }} aria-hidden />
          <span className="truncate">{sectorInfo.label}</span>
        </span>
      </div>
      <div className="text-right font-mono tabular-nums text-xs text-text-secondary">
        {row.eps == null
          ? <span className="text-text-muted" title={NO_EPS_TITLE}>—</span>
          : <span title={`${row.epsBasis === 'basic' ? 'Basic' : 'Diluted'} earnings per share for ${fy}, from the SEC’s annual data`}>{formatCurrency(row.eps)}</span>}
        {split && row.eps != null && (
          <span className="ml-0.5 align-super text-[9px] font-semibold text-amber-400" title={SPLIT_TITLE}>split</span>
        )}
      </div>
      <div className="text-right font-mono tabular-nums text-xs text-text-secondary">
        {row.dividendState === 'paid' && row.dividendsPerShare != null
          ? <span title={`Dividends per share for ${fy}, from the SEC’s annual data`}>{formatCurrency(row.dividendsPerShare)}</span>
          : row.dividendState === 'none'
            ? <span className="text-text-muted" title={`No dividend for ${fy}`}>none</span>
            : <span className="text-text-muted" title="No dividend-per-share figure in the SEC’s structured data for this company’s latest annual report">—</span>}
      </div>
      <div className="text-right font-mono tabular-nums text-xs text-text-secondary"
        title={row.shares ? `${row.shares.val.toLocaleString('en-US')} shares outstanding as of ${row.shares.end}, from the cover of the company’s latest SEC filing` : 'No single share count in the SEC’s structured data, as for a company with more than one class of stock'}>
        {row.shares ? formatCompactNumber(row.shares.val) : '—'}
      </div>
      <div className={clsx('text-right font-mono tabular-nums', livePrice == null ? 'text-text-muted' : 'text-text-primary')}
        title={livePrice == null ? 'No live quote: every quote provider needs an API key, and no stored price is shown in its place' : undefined}>
        {livePrice == null ? '—' : formatCurrency(livePrice)}
      </div>
      <div className={clsx('text-right font-mono tabular-nums text-xs',
        change == null ? 'text-text-muted' : change >= 0 ? 'text-emerald-400' : 'text-red-400')}>
        {change == null ? '—' : formatPercent(change, 2)}
      </div>
      <div className="text-right font-mono tabular-nums text-xs text-text-secondary" title={marketCapText(row.shares, livePrice).explain}>
        {cap == null ? '—' : formatCompact(cap)}
      </div>
      <div className="text-right font-mono tabular-nums text-xs text-text-secondary">
        <span title={pe.explain}>{pe.value}</span>{icon('P/E')}
      </div>
      <div className="text-right font-mono tabular-nums text-xs text-text-secondary">
        <span title={yld.explain}>{yld.value}</span>{icon('dividend yield')}
      </div>
      <ReturnCell value={r?.ytd ?? null} adjusted={r?.adjusted} />
      <ReturnCell value={r?.y1 ?? null} adjusted={r?.adjusted} />
    </Link>
  )
}
