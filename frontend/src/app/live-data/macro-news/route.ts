import { NextRequest, NextResponse } from 'next/server'
import { summaryPermitted } from '@/lib/server/sourceTerms'
import { detectMacroRelated } from '@/lib/data/macroNewsMatchers'
import { getMacroProviders, recordProviderFetch, type AnyActiveProvider } from '@/lib/api/live/providers'
import { fetchCustomUrl, findArray, pickDate, pickString, type ActiveCustom } from '@/lib/server/customFeeds'
import { parseFeedItems } from '@/lib/server/feedParse'

// Macro Markets news — commodities, currencies, bonds/rates, and bills
// before Congress (T-480) ONLY.
//   GET /live-data/macro-news                    → all pillars merged
//   GET /live-data/macro-news?pillar=commodities → one pillar
//   GET /live-data/macro-news?pillar=legislation → every story about a bill,
//                                                  whichever pillar holds it
//   GET /live-data/macro-news?limit=30
//
// Mirrors the market-news route pattern (parallel keyless RSS via
// Promise.allSettled, keyword sentiment). Feeds were probed live 2026-07-21.
// Classification is content-first: an article's own text decides its pillar,
// falling back to the feed's default; articles from general feeds that match
// no pillar are DROPPED — this route never serves off-topic filler. Since
// T-480 a story about a bill before Congress (legislationNews.ts) is a fourth
// reason to keep one: it files under 'legislation' when no content pillar
// claims it, and every bill story carries the `legislation` flag either way,
// which is what the page's Legislation chip filters on.
//
// Registry-driven: each feed below is a `market: 'macro'` provider row, so
// the Integrations page can toggle sources and shows per-feed utilization.

import { classifyPillar, type MacroPillar } from '@/lib/server/macroPillar'
import { isLegislationStory } from '@/lib/server/legislationNews'
import { detectTopics } from '@/lib/server/newsTopics'
import type { NewsTopic } from '@/lib/data/newsTopics'
import { EXTERNAL_FETCH_TIMEOUT_MS } from '@/lib/server/fetchBudget'

export const dynamic = 'force-dynamic'

export type MacroSentiment = 'positive' | 'negative' | 'neutral'
export type { MacroPillar } from '@/lib/server/macroPillar'

export interface MacroRelated {
  label: string
  href: string
}

export interface MacroNewsArticle {
  id: string
  title: string
  url: string
  source: string
  publishedAt: string
  summary: string
  sentiment: MacroSentiment
  pillar: MacroPillar
  /** About a bill before Congress (T-480) — set whichever pillar holds it. */
  legislation: boolean
  /**
   * Every cross-feed topic the story touches (D251) — additive beside
   * `pillar`. Its 'legislation' entry is the same classifier as the flag
   * above, so the two can never disagree.
   */
  topics: NewsTopic[]
  /** Catalog instruments detected in the text, linked to their detail pages. */
  related: MacroRelated[]
  /** Published within the last hour. */
  isBreaking: boolean
}

export interface MacroNewsResponse {
  ok: boolean
  updatedAt: string
  articles: MacroNewsArticle[]
}

// ─── Feeds (all keyless; probed working 2026-07-21) ──────────────────────────

// Order matters: topic feeds run before general ones so dropped duplicates
// credit the topical source.
//
// ⚠ Investing.com's three feeds (commodities, bonds, forex) were removed 2026-10-17
// ON TERMS (owner decision D133, T-407): its Limitations on Use (c) forbid automated
// extraction "for any purpose", and investing.com is now `prohibited` in
// sourceTerms.ts. This route fetches with a plain fetch, which that verdict does not
// stop, so sourceTerms.test.ts and the data-sources drift check fail if a feed returns.
// They still answer; do not restore them without Fusion Media's written permission
// (the enquiry is on T-425).
// Every pillar keeps a source: commodities → OilPrice, currencies → FXStreet, bonds →
// CNBC Economy below (the Investing.com bonds feed carried mostly op-eds anyway).
const FEEDS: Array<{ providerId: string; url: string; source: string; defaultPillar: MacroPillar | null }> = [
  { providerId: 'oilprice',              url: 'https://oilprice.com/rss/main',                       source: 'OilPrice',                  defaultPillar: 'commodities' },
  { providerId: 'fxstreet',              url: 'https://www.fxstreet.com/rss/news',                   source: 'FXStreet',                  defaultPillar: 'currencies' },
  // General feeds: kept only when an article classifies into a pillar.
  // CNBC Economy is here mainly to feed the bonds pillar, which has no dedicated feed.
  // ⚠ `marketwatch-macro` (mw_bulletins) removed 2026-09-20 ON TERMS — Dow Jones
  // Terms of Use §9.1/§9.4.1; dowjones.io is now `prohibited`. See market-news for
  // the reasoning. That degraded the general pool rather than removing a pillar.
  { providerId: 'cnbc-macro',        url: 'https://search.cnbc.com/rs/search/combinedcms/view.xml?partnerId=wrss01&id=10000664', source: 'CNBC', defaultPillar: null },
  { providerId: 'cnbc-economy',      url: 'https://search.cnbc.com/rs/search/combinedcms/view.xml?partnerId=wrss01&id=20910258', source: 'CNBC Economy', defaultPillar: null },
]

/** Articles older than this are dropped — stale filler is worse than fewer stories. */
const MAX_AGE_MS = 14 * 86_400_000

// ─── RSS parsing (same shape as the market-news route) ───────────────────────

interface RawArticle {
  id: string
  title: string
  url: string
  source: string
  publishedAt: string
  summary: string
}

// Item extraction is shared (lib/server/feedParse.ts), which also carries the
// parsePubDate normalisation this route already had — the other two RSS routes
// did not. The local copy matched only <item>, so an Atom feed parsed to zero
// articles (W4-C3).
function parseRss(xml: string, source: string): RawArticle[] {
  return parseFeedItems(xml).map((item) => ({
    id: `${source}:${item.url || item.title}`.slice(0, 200),
    title: item.title,
    url: item.url,
    source,
    publishedAt: new Date(item.publishedAt).toISOString(),
    // Blank when the publisher's terms grant headline-and-link only (T-247).
    summary: summaryPermitted(item.url) ? item.summary.slice(0, 280) : '',
  }))
}

// ─── Sentiment (same keyword approach as market-news) ────────────────────────

const POSITIVE = /\b(surge[sd]?|rall(y|ies|ied)|record|soar[sed]*|jump[sed]*|gain[sed]*|bullish|strong|tops|climbs?|boost[sed]*|rebound[sed]*|all-time high)\b/i
const NEGATIVE = /\b(fall[s]?|fell|drop[sped]*|plunge[sd]?|cut[s]?|bearish|weak|slump[sed]*|crash(es|ed)?|tumble[sd]?|sink[s]?|sank|fear[s]?|warn(s|ing)?|selloff|decline[sd]?|loss(es)?|glut|shortage)\b/i

function scoreSentiment(text: string): MacroSentiment {
  const positive = POSITIVE.test(text)
  const negative = NEGATIVE.test(text)
  if (positive && !negative) return 'positive'
  if (negative && !positive) return 'negative'
  return 'neutral'
}

// ─── Related-instrument detection → catalog detail links ─────────────────────

// The rules moved to lib/data/macroNewsMatchers.ts (T-456), which instrument pages read too.
const detectRelated = (text: string): MacroRelated[] => detectMacroRelated(text)

// ─── Route ───────────────────────────────────────────────────────────────────

function parseJsonNews(payload: unknown, provider: ActiveCustom): RawArticle[] {
  const entries = findArray(payload, provider.jsonArrayPath)
  const map = provider.jsonFieldMap ?? {}
  const out: RawArticle[] = []
  for (const entry of entries.slice(0, 40)) {
    const title = pickString(entry, map.headline ?? map.title, ['title', 'headline', 'name'])
    const url = pickString(entry, map.url, ['url', 'link', 'article_url'])
    if (!title || !url) continue
    out.push({
      id: `${provider.id}:${url}`.slice(0, 200),
      title,
      url,
      source: provider.name,
      publishedAt: pickDate(entry, map.publishedAt, ['publishedAt', 'published_at', 'date', 'pubDate', 'datetime', 'created_at']) ?? new Date().toISOString(),
      summary: summaryPermitted(url) ? (pickString(entry, map.summary, ['summary', 'description', 'excerpt', 'text']) ?? '').replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').slice(0, 280) : '',
    })
  }
  return out
}

async function fetchCustomMacroNews(provider: ActiveCustom): Promise<RawArticle[]> {
  const res = await fetchCustomUrl(provider, provider.url)
  if (provider.format === 'json-news') return parseJsonNews(await res.json(), provider)
  return parseRss(await res.text(), provider.name) // rss / atom
}

export async function GET(request: NextRequest) {
  const pillarParam = request.nextUrl.searchParams.get('pillar') as MacroPillar | null
  const limit = Math.min(parseInt(request.nextUrl.searchParams.get('limit') ?? '40', 10) || 40, 80)

  // Only feeds whose provider row is enabled run; a fresh install has every
  // built-in active, so default behaviour is unchanged. Custom macro feeds
  // are classifier-gated like the general wires (defaultPillar null).
  const active = getMacroProviders('news')
  const activeIds = new Set(active.map((p) => p.id))
  const customs = active.filter((p): p is AnyActiveProvider & ActiveCustom =>
    !!p.isCustom && ['rss', 'atom', 'json-news'].includes(p.format))

  type FeedTask = { providerId: string; defaultPillar: MacroPillar | null; run: () => Promise<RawArticle[]> }
  const tasks: FeedTask[] = FEEDS.filter((f) => activeIds.has(f.providerId)).map((feed) => ({
    providerId: feed.providerId,
    defaultPillar: feed.defaultPillar,
    run: async () => {
      const res = await fetch(feed.url, {
        next: { revalidate: 300 }, signal: AbortSignal.timeout(EXTERNAL_FETCH_TIMEOUT_MS),
        headers: { 'User-Agent': 'Mozilla/5.0 (compatible; FinanceNow/1.0)', Accept: 'application/rss+xml, application/xml, text/xml' },
      })
      if (!res.ok) throw new Error(`${feed.source} ${res.status}`)
      return parseRss(await res.text(), feed.source)
    },
  }))
  for (const p of customs) {
    tasks.push({ providerId: p.id, defaultPillar: null, run: () => fetchCustomMacroNews(p) })
  }

  const results = await Promise.allSettled(tasks.map((t) => t.run()))
  results.forEach((result, i) => {
    recordProviderFetch(tasks[i].providerId, result.status === 'fulfilled'
      ? { count: result.value.length }
      : { error: result.reason instanceof Error ? result.reason.message : String(result.reason) })
  })

  const now = Date.now()
  const seenTitles = new Set<string>()
  const articles: MacroNewsArticle[] = []

  for (let i = 0; i < results.length; i++) {
    const r = results[i]
    if (r.status !== 'fulfilled') continue
    for (const raw of r.value) {
      if (now - new Date(raw.publishedAt).getTime() > MAX_AGE_MS) continue
      const text = `${raw.title} ${raw.summary}`
      const legislation = isLegislationStory(text)
      // A bill story keeps its content pillar when it has one (a farm-bill
      // story that names corn is still a commodities story); 'legislation' is
      // the pillar only when nothing else claims it, so bills about taxes or
      // Social Security are no longer dropped as off-topic (T-480).
      const pillar = classifyPillar(text, tasks[i].defaultPillar) ?? (legislation ? ('legislation' as const) : null)
      if (!pillar) continue // article about no pillar — drop
      // Dedupe near-identical stories syndicated across feeds.
      const titleKey = raw.title.toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim().slice(0, 80)
      if (seenTitles.has(titleKey)) continue
      seenTitles.add(titleKey)
      articles.push({
        ...raw,
        sentiment: scoreSentiment(text),
        pillar,
        legislation,
        topics: detectTopics(text),
        related: detectRelated(text),
        isBreaking: now - new Date(raw.publishedAt).getTime() < 3_600_000,
      })
    }
  }

  articles.sort((a, b) => b.publishedAt.localeCompare(a.publishedAt))

  let filtered: MacroNewsArticle[]
  if (pillarParam === 'legislation') {
    // The legislation view is the FLAG, not the pillar: a bill story filed
    // under commodities belongs in it too.
    filtered = articles.filter((a) => a.legislation).slice(0, limit)
  } else if (pillarParam) {
    filtered = articles.filter((a) => a.pillar === pillarParam).slice(0, limit)
  } else {
    // Balanced merge: pure date order lets one prolific FX feed crowd the
    // slower bonds pillar out of the response entirely, so each pillar is
    // guaranteed up to a quarter of the slots first; date order fills the rest.
    const floor = Math.floor(limit / 4)
    const taken = new Set<string>()
    for (const p of ['commodities', 'currencies', 'bonds', 'legislation'] as MacroPillar[]) {
      for (const a of articles.filter((x) => x.pillar === p).slice(0, floor)) taken.add(a.id)
    }
    for (const a of articles) {
      if (taken.size >= limit) break
      taken.add(a.id)
    }
    filtered = articles.filter((a) => taken.has(a.id)).slice(0, limit)
  }

  return NextResponse.json<MacroNewsResponse>({
    ok: results.some((r) => r.status === 'fulfilled'),
    updatedAt: new Date().toISOString(),
    articles: filtered,
  })
}
