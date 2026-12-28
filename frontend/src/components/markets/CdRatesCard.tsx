'use client'

import { Landmark } from 'lucide-react'
import { ProvenanceNotice } from '@/components/ui/ProvenanceNotice'
import {
  CD_NATIONAL_RATES,
  CD_RATES_SOURCE_LINE,
  CD_RATES_URL,
  getCdRatesProvenance,
} from '@/lib/data/cdRates'

// FDIC national average CD rates (T-486, D254) — a hand-kept monthly table,
// never fetched: the FDIC publishes the page as HTML with no API, and its
// figures carry a third-party source line that must travel with them. The
// average sits well below most actual offers, and the card says so.

export function CdRatesCard() {
  const prov = getCdRatesProvenance()
  return (
    <section aria-labelledby="cd-rates-heading" className="rounded-card border border-border bg-bg-card p-4 space-y-3">
      <div className="flex items-center gap-2">
        <Landmark size={15} className="text-accent-blue" aria-hidden />
        <h2 id="cd-rates-heading" className="text-sm font-semibold text-text-primary">CD national averages</h2>
      </div>
      <p className="text-xs leading-relaxed text-text-muted">
        The FDIC&apos;s monthly national average deposit rates by CD term — an average across all insured banks,
        including the many that pay almost nothing, so actual offers from banks competing for deposits usually
        sit well above it. The ladder uses these only where you type no rate of your own.
      </p>
      <div className="overflow-x-auto">
        <table className="w-full text-xs">
          <thead>
            <tr className="text-left text-text-muted">
              <th className="py-1 pr-3 font-medium">Term</th>
              <th className="py-1 font-medium text-right">National average</th>
            </tr>
          </thead>
          <tbody>
            {CD_NATIONAL_RATES.map((r) => (
              <tr key={r.months} className="border-t border-border text-text-secondary">
                <td className="py-1 pr-3">{r.months} months</td>
                <td className="py-1 text-right font-medium text-text-primary">{r.nationalDepositRatePct.toFixed(2)}%</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <ProvenanceNotice
        label="Hand-copied from the FDIC's monthly publication"
        staleLabel="A newer monthly publication is likely out — these averages may have moved"
        confidence={prov.confidence}
        stale={prov.stale}
      >
        As of {prov.verifiedAt} ({prov.ageDays} days ago), copied by hand — the page is not fetched by
        software. {CD_RATES_SOURCE_LINE}{' '}
        <a href={CD_RATES_URL} target="_blank" rel="noopener noreferrer" className="text-accent-blue hover:underline">
          Current publication
        </a>
      </ProvenanceNotice>
    </section>
  )
}
