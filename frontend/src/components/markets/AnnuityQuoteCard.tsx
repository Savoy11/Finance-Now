'use client'

import { useMemo, useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { HandCoins } from 'lucide-react'
import { FeatureNotice } from '@/components/legal/FeatureNotice'
import type { YieldCurveResponse } from '@/app/live-data/treasury-yield-curve/route'
import {
  ANNUITY_FACTS,
  ANNUITY_KINDS,
  ANNUITY_TAX_CHARACTER,
  computeAnnuityQuote,
} from '@/lib/data/annuityQuote'

// Annuities (T-486, D254): facts about the kinds, and arithmetic over a quote
// the reader already has. There is no keyless annuity-rate feed — quotes are
// personal — so nothing here estimates one. The one number people misread is
// handled head-on: the implied payout rate always carries the not-a-yield
// sentence, and the Treasury yields beside it are labeled as a different KIND
// of figure, never a comparison verdict. Counsel reviews the shape (A18).

export function AnnuityQuoteCard() {
  const [premiumText, setPremiumText] = useState('')
  const [monthlyText, setMonthlyText] = useState('')

  const { data: curveData } = useQuery<YieldCurveResponse>({
    queryKey: ['treasury-yield-curve'],
    queryFn: () => fetch('/live-data/treasury-yield-curve').then((r) => r.json()),
    staleTime: 1000 * 60 * 60,
  })
  const par = (years: number) => curveData?.latest?.points.find((p) => p.years === years)?.yieldPct

  const quote = useMemo(
    () =>
      computeAnnuityQuote({
        premiumUsd: Number(premiumText.replace(/[,$\s]/g, '')),
        monthlyPayoutUsd: Number(monthlyText.replace(/[,$\s]/g, '')),
      }),
    [premiumText, monthlyText],
  )
  const touched = premiumText.trim() !== '' || monthlyText.trim() !== ''

  return (
    <section aria-labelledby="annuities-heading" className="rounded-card border border-border bg-bg-card p-4 space-y-3">
      <div className="flex items-center gap-2">
        <HandCoins size={15} className="text-accent-blue" aria-hidden />
        <h2 id="annuities-heading" className="text-sm font-semibold text-text-primary">Annuities</h2>
      </div>
      <p className="text-xs leading-relaxed text-text-muted">
        An annuity is an insurance contract, not a bond, and quotes are personal — they depend on age, state
        and the options chosen — so no rate table can stand in for one. The kinds below are facts; the
        calculator reads a quote you already have.
      </p>

      <div className="grid gap-2 sm:grid-cols-2">
        {ANNUITY_KINDS.map((k) => (
          <div key={k.id} className="rounded border border-border bg-bg-elevated p-3">
            <p className="text-xs font-medium text-text-primary">{k.name}</p>
            <p className="mt-0.5 text-[11px] leading-relaxed text-text-muted">{k.what}</p>
          </div>
        ))}
      </div>

      <details className="text-xs text-text-secondary">
        <summary className="cursor-pointer text-text-muted">How annuities differ from bonds and CDs</summary>
        <ul className="mt-1 list-disc space-y-1 pl-4">
          {ANNUITY_FACTS.map((f) => <li key={f}>{f}</li>)}
        </ul>
      </details>
      <details className="text-xs text-text-secondary">
        <summary className="cursor-pointer text-text-muted">Tax character</summary>
        <ul className="mt-1 list-disc space-y-1 pl-4">
          {ANNUITY_TAX_CHARACTER.map((f) => <li key={f}>{f}</li>)}
        </ul>
      </details>

      <div className="rounded border border-border bg-bg-elevated p-3 space-y-3">
        <p className="text-xs font-medium text-text-primary">Read a quote you were given</p>
        <div className="flex flex-wrap gap-3">
          <label className="text-xs text-text-secondary">
            Premium (USD)
            <input
              type="text" inputMode="decimal" value={premiumText}
              onChange={(e) => setPremiumText(e.target.value)} placeholder="100000"
              className="mt-1 block w-32 rounded border border-border bg-bg-card px-2 py-1.5 text-sm text-text-primary"
            />
          </label>
          <label className="text-xs text-text-secondary">
            Quoted monthly payment (USD)
            <input
              type="text" inputMode="decimal" value={monthlyText}
              onChange={(e) => setMonthlyText(e.target.value)} placeholder="550"
              className="mt-1 block w-32 rounded border border-border bg-bg-card px-2 py-1.5 text-sm text-text-primary"
            />
          </label>
        </div>

        {touched && !quote.ok && quote.reason && <p className="text-xs text-amber-400">{quote.reason}</p>}

        {quote.ok && (
          <div className="space-y-2 text-xs">
            <div className="flex flex-wrap gap-4">
              <span className="text-text-secondary">
                Yearly payments <span className="font-semibold text-text-primary">${quote.annualPayoutUsd.toLocaleString()}</span>
              </span>
              <span className="text-text-secondary">
                Implied payout rate <span className="font-semibold text-text-primary">{quote.impliedPayoutRatePct.toFixed(2)}%</span>
              </span>
              <span className="text-text-secondary">
                Payments equal the premium after{' '}
                <span className="font-semibold text-text-primary">{quote.yearsToReturnPremium} years</span>
              </span>
            </div>
            <p className="rounded bg-bg-card px-2 py-1.5 text-[11px] text-amber-400/90">{quote.rateNote}</p>
            {(par(10) != null || par(30) != null) && (
              <p className="text-[11px] text-text-muted">
                For scale, a different kind of figure — interest on money you still own, from the official par
                curve today:{par(10) != null && <> 10-year Treasury {par(10)!.toFixed(2)}%</>}
                {par(10) != null && par(30) != null && ' · '}
                {par(30) != null && <>30-year Treasury {par(30)!.toFixed(2)}%</>}.
              </p>
            )}
            <details>
              <summary className="cursor-pointer text-text-muted">Cumulative payments, year by year</summary>
              <div className="mt-1 max-h-48 overflow-y-auto">
                <table className="w-full text-[11px]">
                  <thead>
                    <tr className="text-left text-text-muted">
                      <th className="py-0.5 pr-3 font-medium">Year</th>
                      <th className="py-0.5 pr-3 font-medium text-right">Paid so far</th>
                      <th className="py-0.5 font-medium text-right">Of premium</th>
                    </tr>
                  </thead>
                  <tbody>
                    {quote.schedule.map((y) => (
                      <tr key={y.yearNumber} className="border-t border-border text-text-secondary">
                        <td className="py-0.5 pr-3">{y.yearNumber}</td>
                        <td className="py-0.5 pr-3 text-right">${y.cumulativePaidUsd.toLocaleString()}</td>
                        <td className="py-0.5 text-right">{y.pctOfPremium.toFixed(1)}%</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </details>
          </div>
        )}
      </div>

      <FeatureNotice feature="calculators" />
    </section>
  )
}
