import { ModuleGate } from '@/components/layout/ModuleGate'
import { CycleClient } from './CycleClient'

export default function CyclePage() {
  return (
    <ModuleGate module="macro">
      <CycleClient />
    </ModuleGate>
  )
}
