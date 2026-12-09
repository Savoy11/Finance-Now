'use client'

// Topic filter chips for the news surfaces (D251) — one component for the
// crypto, equity and macro news pages and Headlines, so the chips, counts and
// semantics cannot drift between them. Labels and order come from the shared
// vocabulary (lib/data/newsTopics.ts — derive, never type), counts from the
// articles the caller is currently showing BEFORE the topic filter, and the
// matching rule is matchesTopics: a story must carry EVERY selected topic,
// the same AND as the keyword filters, so adding a chip always narrows.

import { clsx } from 'clsx'
import { X } from 'lucide-react'
import { NEWS_TOPICS, type NewsTopic } from '@/lib/data/newsTopics'

interface Props {
  /** The list the page is showing, before the topic filter — counts read these. */
  articles: ReadonlyArray<{ topics?: readonly NewsTopic[] }>
  selected: readonly NewsTopic[]
  onChange: (next: NewsTopic[]) => void
}

export function NewsTopicFilter({ articles, selected, onChange }: Props) {
  const counts = new Map<NewsTopic, number>()
  for (const a of articles) {
    for (const t of a.topics ?? []) counts.set(t, (counts.get(t) ?? 0) + 1)
  }

  // Only topics present in what's loaded (or already picked, so a chip never
  // vanishes from under its own selection). No stories tagged = no row.
  const shown = NEWS_TOPICS.filter(({ id }) => (counts.get(id) ?? 0) > 0 || selected.includes(id))
  if (shown.length === 0) return null

  const toggle = (id: NewsTopic) =>
    onChange(selected.includes(id) ? selected.filter((t) => t !== id) : [...selected, id])

  return (
    <div className="flex flex-wrap items-center gap-1.5" role="group" aria-label="Filter stories by topic">
      <span className="text-xs text-text-muted">Topics:</span>
      {shown.map(({ id, label }) => {
        const active = selected.includes(id)
        return (
          <button
            key={id}
            onClick={() => toggle(id)}
            aria-pressed={active}
            title={active ? `Stop filtering by ${label}` : `Only stories about ${label}`}
            className={clsx(
              'px-2.5 py-1 rounded-full text-xs font-medium border transition-colors',
              active
                ? 'bg-accent-blue/15 text-accent-blue border-accent-blue/30'
                : 'text-text-muted border-border hover:text-text-secondary hover:bg-bg-elevated'
            )}
          >
            {label} ({counts.get(id) ?? 0})
          </button>
        )
      })}
      {selected.length > 0 && (
        <button
          onClick={() => onChange([])}
          className="inline-flex items-center gap-1 px-2 py-1 rounded-full text-xs text-text-muted border border-border hover:text-text-secondary transition-colors"
          aria-label="Clear topic filters"
        >
          <X size={11} aria-hidden /> Clear
        </button>
      )}
      {selected.length > 1 && (
        <span className="text-[11px] text-text-muted">showing stories that touch all selected topics</span>
      )}
    </div>
  )
}
