// Cross-feed news TOPICS (owner directive, 2026-12-09, D251): one vocabulary of
// subjects an article can touch, shared by all three news feeds (crypto, equity,
// macro) so the same story can never carry different topics on different pages —
// the tokenizedNews/legislationNews posture widened to a whole vocabulary.
//
// Topics are a second, additive axis beside each feed's `category`/`pillar`:
//   - a category is THE one thing a story is filed under (first match wins);
//   - topics are EVERY subject it touches, so a "Fed cut hits bank earnings"
//     story carries both 'fed' and 'earnings' and both filters find it.
// The categories, their unions and their guard tests are deliberately untouched.
//
// This file is the client-safe half: the vocabulary and its labels, which the
// filter chips render from (derive, never type — the 2026-09-10 counts rule).
// The patterns live in lib/server/newsTopics.ts, which detects topics once per
// article server-side.

export type NewsTopic =
  | 'fed'
  | 'inflation'
  | 'jobs'
  | 'earnings'
  | 'legislation'
  | 'regulation'
  | 'taxes'
  | 'trade'
  | 'energy'
  | 'ai'
  | 'etf'
  | 'ma'
  | 'stablecoins'
  | 'housing'
  | 'crypto'
  | 'tokenization'

/**
 * The vocabulary in display order. Every surface's chips and labels read this
 * list; a topic missing from it cannot be detected (the server half derives its
 * pattern table from these ids, and a test holds the two equal).
 */
export const NEWS_TOPICS: ReadonlyArray<{ id: NewsTopic; label: string }> = [
  { id: 'fed',          label: 'Fed & rates' },
  { id: 'inflation',    label: 'Inflation' },
  { id: 'jobs',         label: 'Jobs' },
  { id: 'earnings',     label: 'Earnings' },
  { id: 'legislation',  label: 'Legislation' },
  { id: 'regulation',   label: 'Regulators' },
  { id: 'taxes',        label: 'Taxes' },
  { id: 'trade',        label: 'Trade & tariffs' },
  { id: 'energy',       label: 'Energy' },
  { id: 'ai',           label: 'AI' },
  { id: 'etf',          label: 'ETFs & funds' },
  { id: 'ma',           label: 'Deals & M&A' },
  { id: 'stablecoins',  label: 'Stablecoins' },
  { id: 'housing',      label: 'Housing' },
  { id: 'crypto',       label: 'Crypto' },
  { id: 'tokenization', label: 'Tokenization' },
] as const

export const NEWS_TOPIC_LABELS: Record<NewsTopic, string> = Object.fromEntries(
  NEWS_TOPICS.map((t) => [t.id, t.label])
) as Record<NewsTopic, string>

/**
 * Topic-filter semantics shared by every page: a story must carry EVERY
 * selected topic — the same AND the keyword filters use, so adding a chip
 * always narrows. One function so the four pages cannot disagree.
 */
export function matchesTopics(articleTopics: readonly NewsTopic[] | undefined, selected: readonly NewsTopic[]): boolean {
  if (selected.length === 0) return true
  const held = articleTopics ?? []
  return selected.every((t) => held.includes(t))
}
