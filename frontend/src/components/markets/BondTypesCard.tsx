'use client'

import Link from 'next/link'
import { BookOpen } from 'lucide-react'
import { BOND_TYPES } from '@/lib/data/bondTypes'

// The bond-types sweep (T-486, D254): who borrows, what stands behind
// repayment, the KIND of tax treatment, and where the app covers it. Facts
// only — the copy lives in lib/data/bondTypes.ts, where a test bans rates,
// dollar figures and verdict words.

export function BondTypesCard() {
  return (
    <section aria-labelledby="bond-types-heading" className="rounded-card border border-border bg-bg-card p-4 space-y-3">
      <div className="flex items-center gap-2">
        <BookOpen size={15} className="text-accent-blue" aria-hidden />
        <h2 id="bond-types-heading" className="text-sm font-semibold text-text-primary">The kinds of bonds, and their neighbors</h2>
      </div>
      <p className="text-xs leading-relaxed text-text-muted">
        Every kind a US reader can hold: who borrows, what stands behind repayment, and how the income is
        taxed — stated as kinds, with the figures on the pages each entry links. No kind is ranked above
        another here.
      </p>
      <div className="grid gap-2 lg:grid-cols-2">
        {BOND_TYPES.map((t) => (
          <div key={t.id} className="rounded border border-border bg-bg-elevated p-3 space-y-1">
            <p className="text-xs font-semibold text-text-primary">{t.name}</p>
            <p className="text-[11px] leading-relaxed text-text-secondary">
              <span className="text-text-muted">Who borrows:</span> {t.whoBorrows}
            </p>
            <p className="text-[11px] leading-relaxed text-text-secondary">
              <span className="text-text-muted">Behind repayment:</span> {t.backing}
            </p>
            <p className="text-[11px] leading-relaxed text-text-secondary">
              <span className="text-text-muted">Income tax:</span> {t.incomeTax}
            </p>
            {t.note && <p className="text-[11px] leading-relaxed text-text-muted">{t.note}</p>}
            <p className="text-[11px]">
              {t.inApp.map((l, i) => (
                <span key={l.href + l.label}>
                  {i > 0 && ' · '}
                  <Link href={l.href} className="text-accent-blue hover:underline">{l.label}</Link>
                </span>
              ))}
            </p>
          </div>
        ))}
      </div>
    </section>
  )
}
