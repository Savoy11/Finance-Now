import fs from 'node:fs'
import path from 'node:path'
import { describe, expect, it } from 'vitest'
import { CYCLE_DIAGRAM_CAPTION } from '@/components/markets/CycleDiagram'
import { MODULES } from '@/lib/modules/registry'

const srcDir = path.resolve(__dirname, '../../..')
const read = (rel: string) => fs.readFileSync(path.join(srcDir, rel), 'utf8')

// Wiring pins for the /macro/cycle page (T-485, D253): the gate at the
// component boundary, the no-marker diagram, the nav entry and the overview
// card. Each is a decision; drifting out of one should fail loudly.

describe('/macro/cycle wiring', () => {
  it('the page wraps its client in ModuleGate at the component boundary', () => {
    const page = read('app/(dashboard)/macro/cycle/page.tsx')
    expect(page).toMatch(/<ModuleGate module="macro">\s*<CycleClient \/>\s*<\/ModuleGate>/)
  })

  it('the client composes the diagram, the readings, the past-cycles record and the calendar', () => {
    const client = read('app/(dashboard)/macro/cycle/CycleClient.tsx')
    for (const piece of ['<CycleDiagram', '<CycleIndicators', '<PastCyclesCard', '<MacroCalendarCard']) {
      expect(client).toContain(piece)
    }
  })

  it('the macro module’s nav carries the page', () => {
    const macro = MODULES.find((m) => m.id === 'macro')
    expect(macro?.navItems.some((n) => n.href === '/macro/cycle')).toBe(true)
  })

  it('the Macro overview mounts the compact cycle card', () => {
    const overview = read('app/(dashboard)/macro/page.tsx')
    expect(overview).toContain('<CycleOverviewCard />')
  })
})

describe('the diagram’s no-marker rule', () => {
  it('the caption says the page does not place today on the curve, and the component renders it', () => {
    expect(CYCLE_DIAGRAM_CAPTION).toMatch(/does not place today on the curve/)
    expect(CYCLE_DIAGRAM_CAPTION).toMatch(/hindsight/)
    const diagram = read('components/markets/CycleDiagram.tsx')
    expect(diagram).toMatch(/\{CYCLE_DIAGRAM_CAPTION\}/)
  })

  it('no component draws a "you are here" marker on the diagram', () => {
    const diagram = read('components/markets/CycleDiagram.tsx')
    expect(diagram).not.toMatch(/you are here/i)
  })
})
