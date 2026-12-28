'use client'

import { Orbit } from 'lucide-react'
import { PageHeader } from '@/components/ui/PageHeader'
import { CycleDiagram } from '@/components/markets/CycleDiagram'
import { CycleIndicators } from '@/components/markets/CycleIndicators'
import { PastCyclesCard } from '@/components/markets/PastCyclesCard'
import { MacroCalendarCard } from '@/components/markets/MacroCalendarCard'

// Economic Cycle — Macro Markets module (T-485, D253). The decided shape:
// readings with sources and dates (the Fed's decisions, CPI inflation,
// unemployment, GDP growth, the Treasury market's own signals), the textbook
// cycle diagram with no "you are here" marker, and a dated record of named
// past periods. No phase verdict, no grade, and nothing that maps today's
// readings onto a list of things to own — the advice-adjacency on that last
// half is counsel question A17.

export function CycleClient() {
  return (
    <div className="space-y-4">
      <PageHeader
        title="Economic Cycle"
        subtitle="The readings, their sources, and what was decided"
        icon={<Orbit size={20} className="text-accent-blue" />}
        description="Monetary decisions from the Federal Reserve Board's own releases, prices and jobs from the BLS, output from the BEA, and the Treasury market's daily readings — each dated and named to its publisher. The page shows readings; it does not date a phase or pick investments."
      />
      <CycleDiagram />
      <CycleIndicators />
      <PastCyclesCard />
      <MacroCalendarCard />
    </div>
  )
}
