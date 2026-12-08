import { readFileSync } from 'node:fs'
import path from 'node:path'
import { describe, it, expect } from 'vitest'
import { isLegislationStory } from '../legislationNews'

/**
 * T-480 (D249, 2026-12-08): stories about bills before Congress that touch
 * markets, taxes, banks or Social Security are tagged `legislation` on the
 * equity and macro news feeds, from one shared module, with a filter chip on
 * each page. The line drawn: a BILL is legislation; the Fed, a confirmation
 * hearing, a court ruling or agency rulemaking is not.
 */

describe('which stories are about legislation', () => {
  it.each([
    // Congress + a legislative noun
    'Senate passes sweeping tax bill in dawn vote',
    'House Republicans unveil crypto market structure bill',
    'Congress weighs legislation to cap credit card late fees',
    'Capitol Hill standoff stalls the stablecoin bill',
    // A bill cited by number (dotted forms)
    'What H.R. 3633 means for digital assets',
    'S.1582 heads to the Senate floor',
    // A governed topic right next to the noun, no body named
    'Social Security reform bill gains bipartisan support',
    'Budget reconciliation package clears a key hurdle',
    // Fiscal standoffs that are legislation whatever the sentence
    'Lawmakers race to avert a government shutdown',
    'Debt-ceiling standoff rattles the bond market',
    // The hand-kept named bills
    'Treasury proposes GENIUS Act rules for stablecoin issuers',
    'How SECURE 2.0 changes retirement catch-up contributions',
  ])('files %j under legislation', (text) => {
    expect(isLegislationStory(text)).toBe(true)
  })

  it.each([
    // Government, but nothing being legislated
    'Fed raises rates a quarter point',
    'Senate confirms Fed nominee in party-line vote',
    'Senate hearing grills bank CEOs over overdraft fees',
    'Supreme Court weighs challenge to tariff authority',
    'SEC proposes new fund disclosure rule',
    // Words that sit near the vocabulary without meaning it
    'U.S. 30-year yield tops 5% for the first time since 2007',
    'Gold steadies as traders wait 1 hr 45 min for the Fed minutes',
    'Bill Gross warns Congress is ignoring the deficit',
    'How to lower your tax bill before year-end',
    // Ordinary market news
    'OPEC cuts output as crude slides',
    'Stocks rally on strong jobs report',
  ])('leaves %j alone', (text) => {
    expect(isLegislationStory(text)).toBe(false)
  })
})

// The routes keep their classifiers private, so the wiring is read from
// source, as tokenizedNews.test.ts reads the tokenization wiring.
describe('both feeds use the shared legislation rules', () => {
  const src = (p: string) => readFileSync(path.join(__dirname, '../../..', p), 'utf8')

  it('the market feed files legislation after tokenization and before its other categories', () => {
    const s = src('app/live-data/market-news/route.ts')
    const fn = s.slice(s.indexOf('function classifyCategory('))
    const tokenized = fn.indexOf("if (isTokenizedSecuritiesStory(text)) return 'tokenization'")
    const legislation = fn.indexOf("if (isLegislationStory(text)) return 'legislation'")
    expect(tokenized).toBeGreaterThan(-1)
    expect(legislation).toBeGreaterThan(tokenized)
    expect(legislation).toBeLessThan(fn.indexOf('CATEGORY_PATTERNS'))
  })

  it('the macro feed keeps a bill story, but never moves one off its content pillar', () => {
    const s = src('app/live-data/macro-news/route.ts')
    // The content pillar wins; 'legislation' is the pillar only when nothing
    // else claims the story, so a farm bill stays in commodities.
    expect(s).toContain('classifyPillar(text, tasks[i].defaultPillar) ?? (legislation ?')
    // Every bill story carries the flag whichever pillar holds it…
    expect(s).toContain('legislation: boolean')
    // …the ?pillar=legislation view reads the flag, not the pillar…
    expect(s).toContain('articles.filter((a) => a.legislation)')
    // …and the balanced merge guarantees legislation its share of slots.
    expect(s).toContain("['commodities', 'currencies', 'bonds', 'legislation']")
  })

  it('the macro news page offers the Legislation chip and filters the flag', () => {
    const s = src('app/(dashboard)/macro/news/MacroNewsClient.tsx')
    expect(s).toMatch(/legislation: \{ label: 'Legislation'/)
    expect(s).toContain("if (pillar === 'legislation') list = list.filter((a) => a.legislation)")
  })

  it('the macro news agent tool offers the pillar', () => {
    const s = src('lib/agents/tools.ts')
    expect(s).toContain("enum: ['commodities', 'currencies', 'bonds', 'legislation']")
  })
})
