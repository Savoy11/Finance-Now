import fs from 'node:fs'
import path from 'node:path'
import { describe, expect, it } from 'vitest'
import {
  PAST_CYCLES_COMPILED_ON,
  PAST_CYCLES_FRAMING,
  PAST_CYCLES_STALE_AFTER_DAYS,
  PAST_CYCLE_EPISODES,
  getPastCyclesProvenance,
  stockMovePct,
} from '@/lib/data/pastCycles'

const srcDir = path.resolve(__dirname, '../../..')
const read = (rel: string) => fs.readFileSync(path.join(srcDir, rel), 'utf8')

// The past-cycles record is the sharpest edge of T-485 — the owner's ask was
// "what types of investments would be best", and D253's answer is facts about
// the past, never a verdict. These tests hold the file to that shape.

describe('episode structure', () => {
  it('every episode carries sources with real addresses', () => {
    for (const e of PAST_CYCLE_EPISODES) {
      expect(e.sources.length, e.id).toBeGreaterThan(0)
      for (const s of e.sources) expect(s.url).toMatch(/^https:\/\//)
    }
  })

  it('every dated NBER episode cites the NBER; stock figures are dated closes in order', () => {
    for (const e of PAST_CYCLE_EPISODES) {
      if (e.nberRecession) {
        expect(e.sources.some((s) => /NBER/.test(s.name)), e.id).toBe(true)
      }
      expect(e.stocks.peak.date < e.stocks.trough.date, e.id).toBe(true)
      expect(e.stocks.peak.close).toBeGreaterThan(0)
      expect(e.stocks.trough.close).toBeGreaterThan(0)
    }
  })

  it('the 2022 episode is deliberately the one the NBER dated no recession to', () => {
    const inflationYear = PAST_CYCLE_EPISODES.find((e) => e.id === 'inflation-2022')
    expect(inflationYear).toBeDefined()
    expect(inflationYear?.nberRecession).toBeNull()
  })
})

describe('derived figures', () => {
  it('percent moves come from the stored closes, to one decimal place', () => {
    const byId = new Map(PAST_CYCLE_EPISODES.map((e) => [e.id, e]))
    expect(stockMovePct(byId.get('dot-com')!.stocks)).toBe(-49.1)
    expect(stockMovePct(byId.get('gfc')!.stocks)).toBe(-56.8)
    expect(stockMovePct(byId.get('covid')!.stocks)).toBe(-33.9)
    expect(stockMovePct(byId.get('inflation-2022')!.stocks)).toBe(-25.4)
  })
})

describe('wording', () => {
  // A verdict or an instruction is the recommendation shape D14/D26/D64
  // removed; this record states what happened and stops there.
  const banned = /\b(best|should|recommend(?:ed|s|ation)?|buy|sell)\b/i

  it('no episode copy and no framing line carries a verdict or instruction word', () => {
    expect(PAST_CYCLES_FRAMING).not.toMatch(banned)
    for (const e of PAST_CYCLE_EPISODES) {
      for (const text of [e.name, e.nberRecession ?? '', e.fedPath, e.note]) {
        expect(text, `${e.id}: "${text}"`).not.toMatch(banned)
      }
    }
  })

  it('the framing line says plainly that this is not a forecast', () => {
    expect(PAST_CYCLES_FRAMING).toMatch(/not a forecast/)
  })

  it('the card renders the framing line rather than paraphrasing it', () => {
    const card = read('components/markets/PastCyclesCard.tsx')
    expect(card).toMatch(/PAST_CYCLES_FRAMING/)
    expect(card).toMatch(/stockMovePct/)
  })
})

describe('provenance', () => {
  it('is injectable and goes stale past the yearly window', () => {
    const fresh = getPastCyclesProvenance(new Date(`${PAST_CYCLES_COMPILED_ON}T12:00:00Z`))
    expect(fresh.stale).toBe(false)
    const past = new Date(
      new Date(`${PAST_CYCLES_COMPILED_ON}T12:00:00Z`).getTime() + (PAST_CYCLES_STALE_AFTER_DAYS + 2) * 86_400_000,
    )
    expect(getPastCyclesProvenance(past).stale).toBe(true)
  })
})
