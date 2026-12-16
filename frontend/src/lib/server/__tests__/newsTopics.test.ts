import { describe, it, expect } from 'vitest'
import { readFileSync } from 'fs'
import path from 'path'
import { detectTopics } from '../newsTopics'
import { isLegislationStory } from '../legislationNews'
import { isTokenizedSecuritiesStory } from '../tokenizedNews'
import { NEWS_TOPICS, NEWS_TOPIC_LABELS, matchesTopics, type NewsTopic } from '@/lib/data/newsTopics'

// Cross-feed news topics (D251, 2026-12-09). Three halves to hold:
//  1. the patterns — each topic fires on its own stories and not on lookalikes;
//  2. the semantics — every matching topic, vocabulary order, shared AND filter;
//  3. the wiring — all three feeds tag through the one tagger, every news page
//     filters through the one component, and the labels come from the one list.

const src = (p: string) => readFileSync(path.join(process.cwd(), 'src', p), 'utf8')

describe('the vocabulary', () => {
  it('has unique ids and a label for each', () => {
    const ids = NEWS_TOPICS.map((t) => t.id)
    expect(new Set(ids).size).toBe(ids.length)
    for (const { id, label } of NEWS_TOPICS) {
      expect(label.length, id).toBeGreaterThan(0)
      expect(NEWS_TOPIC_LABELS[id]).toBe(label)
    }
  })
})

describe('detectTopics — one positive and one near-miss per topic', () => {
  const cases: Array<{ topic: NewsTopic; yes: string; no: string }> = [
    {
      topic: 'fed',
      yes: 'Federal Reserve holds rates steady as Powell signals patience',
      no: 'The startup fed customer data into its recommendation model',
    },
    {
      topic: 'inflation',
      yes: 'CPI rises 3.1% as inflation stays sticky',
      no: 'Balloon maker expands production capacity',
    },
    {
      topic: 'jobs',
      yes: 'Payrolls miss estimates as unemployment ticks up',
      no: 'Steve Jobs biography tops bestseller list',
    },
    {
      topic: 'earnings',
      yes: 'Microsoft beats on earnings, raises guidance',
      no: 'Earning a living in the gig economy gets harder',
    },
    {
      topic: 'legislation',
      yes: 'Senate passes H.R. 3633 crypto market structure bill',
      no: 'Fed raises rates by a quarter point',
    },
    {
      topic: 'regulation',
      yes: 'SEC opens enforcement action against brokerage over disclosures',
      no: 'Gardeners prune hedges ahead of spring',
    },
    {
      topic: 'taxes',
      yes: 'Capital gains tax hike floated in budget talks',
      no: 'Taxi fares climb in major cities',
    },
    {
      topic: 'trade',
      yes: 'White House imposes new tariffs on imported steel',
      no: 'Day traders pile into meme stocks',
    },
    {
      topic: 'energy',
      yes: 'OPEC+ extends production cuts as crude rallies',
      no: 'Markets end the week in turmoil',
    },
    {
      topic: 'ai',
      yes: 'Nvidia rides AI chip demand to record quarter',
      no: 'The CEO said margins would hold steady',
    },
    {
      topic: 'etf',
      yes: 'Spot bitcoin ETF flows hit a monthly record',
      no: 'Company raises funds from private investors',
    },
    {
      topic: 'ma',
      yes: 'Chipmaker agrees to $20 billion takeover of rival',
      no: 'Team merges two databases after the outage',
    },
    {
      topic: 'stablecoins',
      yes: 'Tether mints another billion USDT on Tron',
      no: 'Stable outlook affirmed for utility bonds',
    },
    {
      topic: 'housing',
      yes: 'Mortgage rates fall below 6% as home sales rebound',
      no: 'The housing of the turbine blades cracked under stress',
    },
    {
      topic: 'crypto',
      yes: 'Bitcoin climbs past $100,000 as digital assets rally',
      no: 'Gold miners extend gains on weaker dollar',
    },
    {
      topic: 'tokenization',
      yes: 'Kraken expands xStocks tokenized stocks to Europe',
      no: 'Exchange lists new perpetual futures pairs',
    },
  ]

  it('covers every topic in the vocabulary', () => {
    expect(new Set(cases.map((c) => c.topic)).size).toBe(NEWS_TOPICS.length)
  })

  for (const { topic, yes, no } of cases) {
    it(`${topic}: tags "${yes.slice(0, 40)}…" and not "${no.slice(0, 40)}…"`, () => {
      expect(detectTopics(yes)).toContain(topic)
      expect(detectTopics(no)).not.toContain(topic)
    })
  }

  // The 'housing' near-miss above legitimately matches nothing else either —
  // but some near-misses carry OTHER topics by design (the taxi case is only
  // about 'taxes'); this suite asserts per-topic absence, not emptiness.

  it('returns every matching topic, not the first — the reason topics exist', () => {
    const topics = detectTopics('Fed rate cut lifts bank earnings outlook')
    expect(topics).toContain('fed')
    expect(topics).toContain('earnings')
  })

  it('returns topics in vocabulary order with no duplicates', () => {
    const topics = detectTopics('Tariffs, inflation and the Federal Reserve: tax bill stalls in the Senate')
    const order = NEWS_TOPICS.map((t) => t.id)
    expect([...topics].sort((a, b) => order.indexOf(a) - order.indexOf(b))).toEqual(topics)
    expect(new Set(topics).size).toBe(topics.length)
  })

  it('excludes what the caller scopes out (the crypto feed drops its universal tag)', () => {
    const text = 'Bitcoin ETF decision due as Congress weighs the market structure bill'
    expect(detectTopics(text)).toContain('crypto')
    expect(detectTopics(text, ['crypto'])).not.toContain('crypto')
    expect(detectTopics(text, ['crypto'])).toContain('etf')
  })

  it('AI is the acronym or the subject, never letters inside a word', () => {
    expect(detectTopics('Retailer said sales rose in Maine')).not.toContain('ai')
    expect(detectTopics('AI spending lifts datacenter builds')).toContain('ai')
    expect(detectTopics('artificial intelligence reshapes banking')).toContain('ai')
  })
})

describe('the two delegated topics agree with their classifiers', () => {
  const texts = [
    'Senate passes H.R. 3633 to regulate crypto markets',
    'Kraken lists tokenized Tesla shares as TSLAx',
    'Oil prices spike after supply disruption',
    'House committee advances the GENIUS Act',
  ]
  for (const text of texts) {
    it(`"${text.slice(0, 44)}…"`, () => {
      const topics = detectTopics(text)
      expect(topics.includes('legislation')).toBe(isLegislationStory(text))
      expect(topics.includes('tokenization')).toBe(isTokenizedSecuritiesStory(text))
    })
  }
})

describe('matchesTopics — the one filter rule every page shares', () => {
  it('empty selection passes everything, including untagged articles', () => {
    expect(matchesTopics([], [])).toBe(true)
    expect(matchesTopics(undefined, [])).toBe(true)
  })
  it('AND: the story must carry every selected topic', () => {
    expect(matchesTopics(['fed', 'earnings'], ['fed'])).toBe(true)
    expect(matchesTopics(['fed', 'earnings'], ['fed', 'earnings'])).toBe(true)
    expect(matchesTopics(['fed'], ['fed', 'earnings'])).toBe(false)
    expect(matchesTopics(undefined, ['fed'])).toBe(false)
  })
})

describe('wiring — one tagger, one filter, one vocabulary', () => {
  it('all three feeds tag through detectTopics', () => {
    for (const route of ['app/live-data/news/route.ts', 'app/live-data/market-news/route.ts', 'app/live-data/macro-news/route.ts']) {
      const text = src(route)
      expect(text, route).toContain("from '@/lib/server/newsTopics'")
      expect(text, route).toMatch(/topics: detectTopics\(/)
    }
  })

  it('the crypto feed, and only it, scopes out its universal topic', () => {
    expect(src('app/live-data/news/route.ts')).toMatch(/CRYPTO_FEED_TOPIC_EXCLUDE: readonly NewsTopic\[\] = \['crypto'\]/)
    expect(src('app/live-data/market-news/route.ts')).not.toContain('CRYPTO_FEED_TOPIC_EXCLUDE')
    expect(src('app/live-data/macro-news/route.ts')).not.toContain('CRYPTO_FEED_TOPIC_EXCLUDE')
  })

  it('the public API passes topics through, and its spec documents them', () => {
    expect(src('app/api/v1/news/route.ts')).toMatch(/topics:\s+a\.topics \?\? \[\]/)
    expect(src('app/api/v1/news/route.ts')).toMatch(/note: '.*topics: every cross-feed subject/)
    expect(src('app/api/v1/openapi.json/route.ts')).toMatch(/topics: \{ type: 'array'/)
  })

  it('every news page renders the shared filter and uses the shared rule', () => {
    for (const page of [
      'app/(dashboard)/news/page.tsx',
      'app/(dashboard)/equities/news/page.tsx',
      'app/(dashboard)/macro/news/MacroNewsClient.tsx',
      'app/(dashboard)/headlines/page.tsx',
    ]) {
      const text = src(page)
      expect(text, page).toContain('<NewsTopicFilter')
      expect(text, page).toMatch(/matchesTopics\(/)
    }
  })

  it('the chips derive labels from the vocabulary and hand-type none', () => {
    const component = src('components/markets/NewsTopicFilter.tsx')
    expect(component).toContain("from '@/lib/data/newsTopics'")
    expect(component).toContain('NEWS_TOPICS.filter')
    // The component names no topic by its display text — labels render from
    // the vocabulary, so a renamed topic changes everywhere at once.
    for (const { label } of NEWS_TOPICS) {
      expect(component.includes(`'${label}'`), label).toBe(false)
      expect(component.includes(`"${label}"`), label).toBe(false)
    }
  })
})
