import fs from 'node:fs'
import path from 'node:path'
import { describe, expect, it } from 'vitest'
import { BOND_TYPES } from '@/lib/data/bondTypes'

describe('the bond-types sweep', () => {
  it('covers the full sweep D254 asked for, CDs and annuities included', () => {
    expect(BOND_TYPES.map((t) => t.id)).toEqual([
      'treasury', 'tips', 'savings', 'agency-mbs', 'corporate', 'high-yield',
      'municipal', 'international', 'cd', 'annuity',
    ])
  })

  it('states facts with no rates, dollar figures or verdict words', () => {
    const RATE_FIGURE = /\d+(?:\.\d+)?\s*%|\$\s*\d/
    const VERDICT = /\b(best|should|recommend(?:ed|s|ation)?|buy|sell|safer|riskier)\b/i
    for (const t of BOND_TYPES) {
      for (const line of [t.name, t.whoBorrows, t.backing, t.incomeTax, t.note ?? '']) {
        expect(line, line).not.toMatch(RATE_FIGURE)
        expect(line, line).not.toMatch(VERDICT)
      }
    }
  })

  it('links only pages that exist', () => {
    const root = path.join(process.cwd(), 'src', 'app', '(dashboard)')
    for (const t of BOND_TYPES) {
      expect(t.inApp.length, t.id).toBeGreaterThan(0)
      for (const l of t.inApp) {
        const pagePath = l.href.split('?')[0]
        expect(
          fs.existsSync(path.join(root, ...pagePath.split('/').filter(Boolean), 'page.tsx')),
          `${t.id} links ${l.href}, which has no page`,
        ).toBe(true)
      }
    }
  })
})
