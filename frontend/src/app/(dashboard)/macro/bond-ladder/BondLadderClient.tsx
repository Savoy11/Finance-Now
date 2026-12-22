'use client'

import { Layers } from 'lucide-react'
import { PageHeader } from '@/components/ui/PageHeader'
import { BondLadderBuilder } from '@/components/markets/BondLadderBuilder'
import { TreasuryAuctionsCard } from '@/components/markets/TreasuryAuctionsCard'
import { CdRatesCard } from '@/components/markets/CdRatesCard'
import { SavingsBondsCard } from '@/components/markets/SavingsBondsCard'
import { BondTypesCard } from '@/components/markets/BondTypesCard'
import { AnnuityQuoteCard } from '@/components/markets/AnnuityQuoteCard'

// Bond Ladders — Macro Markets module (T-486, D254). The decided shape:
// a calculator over rungs the reader picks (Treasuries off the official par
// curve, defined-maturity ETFs from the catalog, CDs at the FDIC average or a
// typed rate), live auction results from the Fiscal Service's own API, and the
// full bond-types sweep with savings bonds, CDs and annuities as facts.
// Individual corporate and municipal bonds are not rungs — no free per-bond
// quote source exists — and the builder says what each rung kind cannot do
// rather than pretending. Calculator posture throughout (D93): no buy/sell
// wording, no kind recommended over another.

export function BondLadderClient() {
  return (
    <div className="space-y-4">
      <PageHeader
        title="Bond Ladders"
        subtitle="Money coming back in named years"
        icon={<Layers size={20} className="text-accent-blue" />}
        description="A ladder is one rung per year: each rung an instrument that matures and repays that year, so the money's return date is chosen rather than guessed. The builder below works out a ladder from rungs you pick; the cards after it carry what the government's auctions actually sold at, what CDs average, and what each kind of bond is. Individual corporate and municipal bonds have no free per-bond quote source, so they are not offered as rungs — their maturity ETFs are."
      />
      <BondLadderBuilder />
      <TreasuryAuctionsCard />
      <div className="grid gap-4 lg:grid-cols-2">
        <CdRatesCard />
        <SavingsBondsCard />
      </div>
      <BondTypesCard />
      <AnnuityQuoteCard />
    </div>
  )
}
