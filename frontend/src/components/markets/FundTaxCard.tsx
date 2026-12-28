'use client'

import { ReceiptText } from 'lucide-react'
import type { FundEntry } from '@/lib/data/fundCatalog'
import {
  ETF_MINIMUM_LINE,
  MINIMUM_NOT_READ_LINE,
  fundMinimum,
  fundTaxFacts,
} from '@/lib/data/fundTaxStructure'

// Tax structure + minimum to invest, on every fund page (T-486, D254).
// Owner: "ensure that fees and tax structure are being considered" and "see
// minimum requirements". Fees were already on the page (Fee Drag); this card
// adds the fund's legal wrapper — which decides whether a holder gets a 1099
// or a K-1, and the KIND of tax treatment — and the prospectus-read minimum.
// Kinds only, never rates or dollar tax figures (fundTaxStructure.test.ts).

export function FundTaxCard({ fund }: { fund: FundEntry }) {
  const tax = fundTaxFacts(fund)
  const min = fundMinimum(fund)
  return (
    <section aria-labelledby="fund-tax-heading" className="rounded-card border border-border bg-bg-card p-4 space-y-3">
      <div className="flex items-center gap-2">
        <ReceiptText size={15} className="text-accent-blue" aria-hidden />
        <h2 id="fund-tax-heading" className="text-sm font-semibold text-text-primary">Tax structure & minimum</h2>
      </div>

      <div className="space-y-1">
        <p className="text-xs text-text-secondary">
          <span className="text-text-muted">Structure:</span>{' '}
          <span className="font-medium text-text-primary">{tax.label}</span>
        </p>
        <p className="text-xs text-text-secondary">
          <span className="text-text-muted">At tax time you receive:</span>{' '}
          <span className="font-medium text-text-primary">{tax.taxForm}</span>
        </p>
        <ul className="list-disc space-y-1 pl-4 text-xs text-text-secondary">
          {tax.lines.map((line) => <li key={line}>{line}</li>)}
        </ul>
      </div>

      <div className="border-t border-border pt-2 space-y-1">
        <p className="text-xs font-medium text-text-primary">Minimum to invest</p>
        {min.kind === 'etf-shares' && <p className="text-xs text-text-secondary">{ETF_MINIMUM_LINE}</p>}
        {min.kind === 'stated' && (
          <p className="text-xs text-text-secondary">
            <span className="font-semibold text-text-primary">
              {min.initialUsd === 0 ? 'None' : `$${min.initialUsd.toLocaleString()}`}
            </span>{' '}
            to open an account. {min.note}
            <span className="block text-[10px] text-text-muted">
              Read from the fund&apos;s own prospectus (filing {min.accession}); the prospectus governs if it has
              changed since.
            </span>
          </p>
        )}
        {min.kind === 'not-read' && <p className="text-xs text-text-secondary">{MINIMUM_NOT_READ_LINE}</p>}
      </div>

      <p className="text-[10px] leading-relaxed text-text-muted">
        These are the kinds of treatment the fund&apos;s structure sets, not tax advice — your own rates,
        state and account type decide the figures.
      </p>
    </section>
  )
}
