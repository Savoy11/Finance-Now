import { ModuleGate } from '@/components/layout/ModuleGate'
import { SecWideList } from './SecWideList'

// The Stock Registry is the SEC's full NYSE/Nasdaq list since D246 (2026-12-05);
// the curated 79-stock view retired with it — the catalog itself stays as
// reference data (equityCatalog.ts), and curated names keep their hand-checked
// sector and description on every surface.
export default function EquitiesPage() {
  return (
    <ModuleGate module="equities">
      <SecWideList />
    </ModuleGate>
  )
}
