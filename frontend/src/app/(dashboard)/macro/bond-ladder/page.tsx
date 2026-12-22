import { ModuleGate } from '@/components/layout/ModuleGate'
import { BondLadderClient } from './BondLadderClient'

export default function BondLadderPage() {
  return (
    <ModuleGate module="macro">
      <BondLadderClient />
    </ModuleGate>
  )
}
