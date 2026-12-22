'use client'

import { PiggyBank } from 'lucide-react'
import { ProvenanceNotice } from '@/components/ui/ProvenanceNotice'
import {
  EE_BOND,
  getSavingsBondProvenance,
  I_BOND,
  SAVINGS_BOND_RATE_PERIOD,
  SAVINGS_BOND_RULES,
  SAVINGS_BOND_SOURCES,
} from '@/lib/data/savingsBondRates'

// Series I and EE savings bonds (T-486, D254) — hand-copied from the
// Treasury's own pages, never fetched: TreasuryDirect's general site terms
// permit personal use only, so these figures follow the hand-kept-table
// pattern (provenance, staleness clock that fires before the 1 May reset).

export function SavingsBondsCard() {
  const prov = getSavingsBondProvenance()
  const rules = SAVINGS_BOND_RULES
  return (
    <section aria-labelledby="savings-bonds-heading" className="rounded-card border border-border bg-bg-card p-4 space-y-3">
      <div className="flex items-center gap-2">
        <PiggyBank size={15} className="text-accent-blue" aria-hidden />
        <h2 id="savings-bonds-heading" className="text-sm font-semibold text-text-primary">US savings bonds</h2>
      </div>
      <p className="text-xs leading-relaxed text-text-muted">
        Purchase-only at TreasuryDirect — a savings bond is never traded, so it has no market price and no
        place on the ladder above. The rates below apply to {SAVINGS_BOND_RATE_PERIOD.label}; the Treasury
        resets them each May and November.
      </p>

      <div className="grid gap-3 sm:grid-cols-2">
        <div className="rounded border border-border bg-bg-elevated p-3">
          <p className="text-xs text-text-muted">Series I — inflation-linked</p>
          <p className="text-lg font-semibold text-text-primary">{I_BOND.compositeRatePct.toFixed(2)}%</p>
          <p className="text-[11px] text-text-muted">
            Composite rate; the fixed part is {I_BOND.fixedRatePct.toFixed(2)}% and stays for the bond&apos;s life,
            while the inflation part resets every six months.
          </p>
        </div>
        <div className="rounded border border-border bg-bg-elevated p-3">
          <p className="text-xs text-text-muted">Series EE — fixed</p>
          <p className="text-lg font-semibold text-text-primary">{EE_BOND.ratePct.toFixed(2)}%</p>
          <p className="text-[11px] text-text-muted">
            The Treasury also guarantees an EE bond doubles if held {EE_BOND.doublingGuaranteeYears} years —
            a one-time step-up at that anniversary, not a yield.
          </p>
        </div>
      </div>

      <ul className="list-disc space-y-1 pl-4 text-xs text-text-secondary">
        <li>
          Up to ${rules.electronicLimitPerYearUsd.toLocaleString()} of each series per Social Security number per
          calendar year, from ${rules.minimumPurchaseUsd}; electronic only since {rules.electronicOnlySince}.
        </li>
        <li>
          Cannot be cashed for the first {rules.minimumHoldingMonths} months; cashing in before{' '}
          {rules.earlyRedemptionPenaltyBeforeYears} years gives up the last three months of interest.
        </li>
        <li>
          Interest is exempt from state and local income tax, and federal tax can wait until the bond is cashed.
        </li>
      </ul>

      <ProvenanceNotice
        label="Hand-copied from TreasuryDirect"
        staleLabel="These rates may have reset — the Treasury announces new ones each May and November"
        confidence={prov.confidence}
        stale={prov.stale}
      >
        Copied from the Treasury&apos;s own pages on {prov.verifiedAt} ({prov.ageDays} days ago); the pages are
        not fetched by software. Current figures:{' '}
        {SAVINGS_BOND_SOURCES.map((s, i) => (
          <span key={s.url}>
            {i > 0 && ' · '}
            <a href={s.url} target="_blank" rel="noopener noreferrer" className="text-accent-blue hover:underline">{s.name}</a>
          </span>
        ))}
      </ProvenanceNotice>
    </section>
  )
}
