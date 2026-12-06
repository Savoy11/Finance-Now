import Link from 'next/link'
import { clsx } from 'clsx'
import { FUND_CATEGORY_INFO, getFund } from '@/lib/data/fundCatalog'
import { categoryFeeRange, fundCategoryPeers } from '@/lib/data/fundPeers'

// Other catalog funds in this fund's category (D248): navigation plus the
// category's fee range stated as a fact. Alphabetical by ticker on purpose —
// any fee- or size-ordered list would read as this app ranking funds, which
// RP-3 forbids. The range names no percentile and draws no verdict.

const SHOWN = 8

export function FundCategoryPeers({ symbol }: { symbol: string }) {
  const entry = getFund(symbol)
  if (!entry) return null
  const peers = fundCategoryPeers(symbol)
  if (peers.length === 0) return null
  const category = FUND_CATEGORY_INFO[entry.category]
  const range = categoryFeeRange(entry.category)

  return (
    <div className="rounded-card border border-border bg-bg-card p-4">
      <h2 className="text-sm font-medium text-text-secondary mb-1">
        Other {category.label} funds in the catalog
      </h2>
      {range && (
        <p className="text-xs text-text-muted leading-relaxed mb-3">
          The {range.count} {category.label.toLowerCase()} funds in this app&rsquo;s catalog charge
          between {range.minPct}% and {range.maxPct}% a year; {entry.symbol} charges{' '}
          {entry.expenseRatioPct}%. The catalog is a selection, not the whole market.
        </p>
      )}
      <ul className="divide-y divide-border/50" aria-label={`${category.label} funds, alphabetical`}>
        {peers.slice(0, SHOWN).map((p) => (
          <li key={p.symbol} className="flex items-center justify-between gap-3 py-2 text-sm">
            <div className="min-w-0 flex items-center gap-2">
              <Link href={`/funds/${p.symbol}`} className="font-mono text-accent-blue hover:underline shrink-0">
                {p.symbol}
              </Link>
              <span className="truncate text-xs text-text-muted">{p.name}</span>
            </div>
            <div className="flex items-center gap-2 shrink-0">
              <span className={clsx('px-1 py-0.5 rounded-sm text-[9px] font-bold border',
                p.type === 'etf'
                  ? 'text-accent-blue bg-accent-blue/10 border-accent-blue/20'
                  : 'text-violet-400 bg-violet-400/10 border-violet-500/20')}>
                {p.type === 'etf' ? 'ETF' : 'MF'}
              </span>
              <span className="font-mono tabular-nums text-xs text-text-primary" title="Annual expense ratio">
                {p.expenseRatioPct}%
              </span>
            </div>
          </li>
        ))}
      </ul>
      <Link
        href={`/funds?cat=${encodeURIComponent(entry.category)}`}
        className="mt-2 inline-block text-xs text-accent-blue hover:underline"
      >
        All {peers.length + 1} in the Fund Registry →
      </Link>
    </div>
  )
}
