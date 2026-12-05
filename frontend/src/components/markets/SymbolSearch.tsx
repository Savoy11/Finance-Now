'use client'

import { useEffect, useMemo, useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { Search } from 'lucide-react'
import { clsx } from 'clsx'
import { EQUITY_CATALOG } from '@/lib/data/equityCatalog'
import { FUND_CATALOG } from '@/lib/data/fundCatalog'
import type { StockUniverseResponse } from '@/app/live-data/stock-universe/route'

// Moved here from the equity TA page on 2026-10-26 so the (hidden) equity backtests can take
// any ticker too (T-020, D172). One copy, so the two cannot drift apart.
//
// Combobox over the full market list (D246): the curated catalog and the ETF
// catalog answer instantly, and the server's ranked search over every NYSE and
// Nasdaq stock the SEC names (stock-universe?q= — FMP's full list with a paid
// key) fills in the rest, debounced. Free-text passthrough stays, because the
// OHLCV chain (Tiingo → FMP) charts more than any suggestion list: ADRs,
// mutual funds (daily NAV), international listings with an exchange suffix
// (7203.T, BMW.DE). An unknown ticker simply tries; no data shows the honest
// "no OHLCV source" notice rather than being blocked up front.

interface SymbolOption {
  symbol: string
  name: string
  kind: 'stock' | 'etf' | 'mutual'
}

// A local copy, like Compare's and the news page's: importing the portfolio
// search's hook would make this module "reach" /live-data/coin-search in the
// credit guard's import walk, demanding a CoinGecko credit on pages that never
// fetch CoinGecko data.
function useDebounced(value: string, ms: number): string {
  const [debounced, setDebounced] = useState(value)
  useEffect(() => {
    const t = setTimeout(() => setDebounced(value), ms)
    return () => clearTimeout(t)
  }, [value, ms])
  return debounced
}

export function SymbolSearch({ symbol, onSelect, directVerb = 'Chart' }: {
  symbol: string
  onSelect: (s: string) => void
  /** The verb on the free-text row: "Chart AAPL directly" on the TA page, "Backtest …" on the backtests. */
  directVerb?: string
}) {
  const [query, setQuery] = useState('')
  const [open, setOpen] = useState(false)
  const [highlight, setHighlight] = useState(0)

  // The ranked server search over the whole list; a failure degrades the picker
  // to the catalogs rather than erroring it.
  const debounced = useDebounced(query.trim(), 350)
  const { data: remote } = useQuery<StockUniverseResponse>({
    queryKey: ['stock-universe', 'search', debounced],
    queryFn: () => fetch(`/live-data/stock-universe?q=${encodeURIComponent(debounced)}`).then((r) => r.json()),
    enabled: open && debounced.length >= 1,
    staleTime: 5 * 60_000,
    retry: false,
  })

  const localOptions = useMemo<SymbolOption[]>(() => [
    ...EQUITY_CATALOG.map((e) => ({ symbol: e.symbol, name: e.name, kind: 'stock' as const })),
    ...FUND_CATALOG.map((f) => ({
      symbol: f.symbol, name: f.name, kind: f.type === 'etf' ? 'etf' as const : 'mutual' as const,
    })),
  ], [])

  const matches = useMemo(() => {
    const q = query.trim().toUpperCase()
    if (!q) return []
    // Catalog symbol-prefix matches first (instant, what traders type), then the
    // server's ranked matches over every listed stock, then catalog name matches.
    const bySymbol = localOptions.filter((o) => o.symbol.toUpperCase().startsWith(q))
    const remoteStocks: SymbolOption[] = (remote?.ok ? remote.entries : []).map((e) => ({
      symbol: e.symbol, name: e.name, kind: 'stock' as const,
    }))
    const byName = localOptions.filter((o) =>
      !o.symbol.toUpperCase().startsWith(q) && o.name.toUpperCase().includes(q))
    const seen = new Set<string>()
    const out: SymbolOption[] = []
    for (const o of [...bySymbol, ...remoteStocks, ...byName]) {
      const key = o.symbol.toUpperCase()
      if (!seen.has(key)) { seen.add(key); out.push(o) }
    }
    return out.slice(0, 12)
  }, [localOptions, remote, query])

  const pick = (s: string) => {
    onSelect(s.toUpperCase())
    setQuery('')
    setOpen(false)
  }

  return (
    <div className="relative">
      <div className="flex items-center gap-1.5 bg-bg-secondary border border-border rounded-sm px-2 py-1.5 focus-within:border-accent-blue/60">
        <Search size={13} className="text-text-muted shrink-0" aria-hidden />
        <input
          value={query}
          onChange={(e) => { setQuery(e.target.value); setOpen(true); setHighlight(0) }}
          onFocus={() => setOpen(true)}
          onBlur={() => setTimeout(() => setOpen(false), 150)}
          onKeyDown={(e) => {
            if (e.key === 'ArrowDown') { e.preventDefault(); setHighlight((h) => Math.min(h + 1, matches.length - 1)) }
            else if (e.key === 'ArrowUp') { e.preventDefault(); setHighlight((h) => Math.max(h - 1, 0)) }
            else if (e.key === 'Enter' && query.trim()) {
              e.preventDefault()
              pick(matches[highlight]?.symbol ?? query.trim())
            } else if (e.key === 'Escape') setOpen(false)
          }}
          placeholder={symbol}
          aria-label="Search any ticker"
          className="w-40 bg-transparent text-sm text-text-primary font-mono placeholder:text-text-primary focus:outline-hidden"
        />
      </div>
      {open && query.trim() && (
        <div className="absolute top-full left-0 mt-1.5 z-50 w-80 bg-bg-card border border-border rounded-xl shadow-2xl overflow-hidden">
          {matches.map((m, i) => (
            <button
              key={`${m.kind}:${m.symbol}`}
              onMouseDown={(e) => { e.preventDefault(); pick(m.symbol) }}
              onMouseEnter={() => setHighlight(i)}
              className={clsx('w-full flex items-center gap-2.5 px-3 py-2 text-left text-sm transition-colors',
                i === highlight ? 'bg-accent-blue/10' : 'hover:bg-bg-elevated')}
            >
              <span className="font-mono font-semibold text-text-primary w-16 shrink-0">{m.symbol}</span>
              <span className="text-xs text-text-muted flex-1 truncate">{m.name}</span>
              <span className="text-[10px] uppercase tracking-wider text-text-muted">{m.kind}</span>
            </button>
          ))}
          <button
            onMouseDown={(e) => { e.preventDefault(); pick(query.trim()) }}
            className={clsx('w-full px-3 py-2 text-left text-xs border-t border-border/60 transition-colors',
              matches.length === 0 || highlight >= matches.length ? 'bg-accent-blue/10' : 'hover:bg-bg-elevated')}
          >
            <span className="text-text-secondary">{directVerb} </span>
            <span className="font-mono font-semibold text-text-primary">{query.trim().toUpperCase()}</span>
            <span className="text-text-muted"> directly — anything the configured provider covers works (ADRs, international suffixes like 7203.T)</span>
          </button>
        </div>
      )}
    </div>
  )
}
