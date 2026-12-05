'use client'

import { useQuery } from '@tanstack/react-query'
import { clsx } from 'clsx'
import { ExternalLink } from 'lucide-react'
import type { LiveNewsArticle } from '@/app/live-data/news/route'
import { timeAgoCompact } from '@/lib/utils/format'

// A three-headline sample of the coin's own news feed on the Overview tab
// (D248), so the front page is not blind to the feed one tab over. It shares
// the News tab's query key and shape, so React Query serves both from ONE
// request and opening the News tab afterwards costs nothing.

const PREVIEW_COUNT = 3

const SENTIMENT_DOT: Record<LiveNewsArticle['sentiment'], string> = {
  positive: 'bg-emerald-400',
  neutral: 'bg-text-muted',
  negative: 'bg-red-400',
}

export function CoinNewsPreview({ assetId, onOpenNews }: {
  assetId: string
  /** Switches the page to its News tab; the link renders only when given. */
  onOpenNews?: () => void
}) {
  const { data } = useQuery({
    // The News tab's own key and fetch (page.tsx NewsTab), verbatim, so the two
    // surfaces share one cached response rather than fetching twice.
    queryKey: ['live-news-asset', assetId],
    queryFn: async (): Promise<{ articles: LiveNewsArticle[]; providers: { id: string; name: string }[] }> => {
      const res = await fetch(`/live-data/news?asset=${assetId}&limit=30`)
      if (!res.ok) return { articles: [], providers: [] }
      return res.json()
    },
    staleTime: 2 * 60 * 1000,
  })

  const articles = (data?.articles ?? []).slice(0, PREVIEW_COUNT)
  // No sources configured or nothing written about the coin: the News tab has
  // the full explanation, so the Overview simply shows nothing extra.
  if (articles.length === 0) return null

  return (
    <div>
      <div className="flex items-center justify-between mb-3">
        <h3 className="text-xs font-semibold text-text-muted uppercase tracking-wider">Latest News</h3>
        {onOpenNews && (
          <button onClick={onOpenNews} className="text-xs text-accent-blue hover:underline">
            All news →
          </button>
        )}
      </div>
      <div className="rounded-card border border-border bg-bg-card divide-y divide-border/50">
        {articles.map((a) => (
          <a
            key={a.id}
            href={a.url}
            target="_blank"
            rel="noopener noreferrer"
            className="flex items-start gap-3 px-4 py-3 hover:bg-bg-elevated/40 transition-colors group"
          >
            <span className={clsx('mt-1.5 size-1.5 rounded-full shrink-0', SENTIMENT_DOT[a.sentiment])} aria-hidden />
            <div className="min-w-0">
              <p className="text-sm text-text-primary leading-snug group-hover:text-accent-blue transition-colors">
                {a.headline}
                <ExternalLink size={10} className="ml-1 inline-block opacity-60" aria-hidden />
              </p>
              <p className="mt-0.5 text-[11px] text-text-muted">
                {a.source} · {timeAgoCompact(a.publishedAt)}
              </p>
            </div>
          </a>
        ))}
      </div>
    </div>
  )
}
