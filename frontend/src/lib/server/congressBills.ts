import 'server-only'

import { decodeEntities } from '@/lib/utils/html'
import { parseFeedItems } from './feedParse'

// Bills moving through Congress, from Congress.gov's own RSS feeds (T-481, D250).
//
// Congress.gov (run by the Library of Congress) publishes a handful of public
// feeds under /rss. Four are read here:
//
//   presented-to-president.xml — bills passed by both chambers, awaiting signature
//   house-floor-today.xml      — bills taken up on the House floor, each dated
//   senate-floor-today.xml     — the Senate's equivalent (EMPTY on days the
//                                Senate considers no bills — an empty feed is a
//                                normal answer, never an error)
//   most-viewed-bills.xml      — one item a week whose description is an HTML
//                                list of the bills most viewed on congress.gov
//
// The first three share one item shape (title = the bill's number, description
// = its title, link = its congress.gov page); the most-viewed feed is its own
// shape and gets its own parser. These are bill EVENTS, not news articles, so
// they feed a card, not the news lists — the news routes' legislation tagging
// (T-480) is a separate, text-only classifier and reads nothing from here.
//
// Measured from the live feeds on 2026-12-08: the House floor feed dates each
// bill inside the description ("… Act (12/08/2026)"), the presented feed dates
// nothing per item, and only some feeds carry a channel-level <pubDate>. Every
// date is therefore optional, never guessed.

export interface CongressBill {
  /** The bill's number as Congress writes it, e.g. "H.R.1155" or "S.3897". */
  number: string
  /** The bill's title as the feed gives it; can be empty (the number and link still stand). */
  title: string
  /** The bill's own page on congress.gov. */
  url: string
  /** Which Congress, read from the bill's address (119 covers 2025–26); null when the address doesn't say. */
  congress: number | null
  /** The day the feed states for the action, YYYY-MM-DD (the House floor feed dates each bill); null where no date is published. */
  actedOn: string | null
}

export interface CongressFeedResult {
  /** The feed's own channel date, YYYY-MM-DD, where it states one; never fabricated. */
  asOf: string | null
  bills: CongressBill[]
}

export interface MostViewedResult {
  /** The week the usage statistics cover, as the feed writes it (e.g. "December 6, 2026"). */
  weekOf: string | null
  bills: CongressBill[]
}

/** The four feeds, in one place so the route, the tests and the audit stay in step. */
export const CONGRESS_FEEDS = {
  presented: 'https://www.congress.gov/rss/presented-to-president.xml',
  houseFloor: 'https://www.congress.gov/rss/house-floor-today.xml',
  senateFloor: 'https://www.congress.gov/rss/senate-floor-today.xml',
  mostViewed: 'https://www.congress.gov/rss/most-viewed-bills.xml',
} as const

const CONGRESS_FROM_URL = /\/bill\/(\d{1,3})(?:st|nd|rd|th)-congress\//i
/** The House floor feed's per-bill date, at the end of the description: "… (12/08/2026)". */
const TRAILING_DATE = /\s*\((\d{2})\/(\d{2})\/(\d{4})\)\s*$/
const ITEM_BLOCK = /<item[\s>][\s\S]*?<\/item>/gi

function congressOf(url: string): number | null {
  const m = url.match(CONGRESS_FROM_URL)
  return m ? Number(m[1]) : null
}

/**
 * The channel-level <pubDate>, read with every <item> stripped first so a
 * per-item date is never mistaken for the feed's. A date that will not parse
 * returns null — fabricating "today" would stamp stale content fresh.
 */
export function channelDate(xml: string, now: number = Date.now()): string | null {
  const channelOnly = xml.replace(ITEM_BLOCK, '')
  const m = channelOnly.match(/<pubDate>([^<]+)<\/pubDate>/i)
  if (!m) return null
  const t = Date.parse(m[1])
  if (!Number.isFinite(t)) return null
  return new Date(Math.min(t, now)).toISOString().slice(0, 10)
}

/**
 * Parse one of the three bill-event feeds (presented / House floor / Senate
 * floor). An empty feed parses to zero bills with no error: the Senate floor
 * feed is empty on most days, and that is the feed's real answer.
 */
export function parseBillFeed(xml: string, now: number = Date.now()): CongressFeedResult {
  const bills = parseFeedItems(xml, now).map((item): CongressBill => {
    const m = item.summary.match(TRAILING_DATE)
    return {
      number: item.title,
      title: (m ? item.summary.slice(0, m.index) : item.summary).trim(),
      url: item.url,
      congress: congressOf(item.url),
      actedOn: m ? `${m[3]}-${m[1]}-${m[2]}` : null,
    }
  })
  return { asOf: channelDate(xml, now), bills }
}

/** One list entry inside the most-viewed item's HTML description. */
const MOST_VIEWED_ENTRY = /<a href=["']([^"']+)["']>([^<]+)<\/a>\s*\[(\d{1,3})(?:st|nd|rd|th)\]\s*-\s*([^<]+)/g

/**
 * Parse the most-viewed feed: one item a week, its description an ordered HTML
 * list of bills. Older Congresses appear (a 118th-Congress bill can still be
 * widely read) and are kept with their own congress number.
 */
export function parseMostViewed(xml: string): MostViewedResult {
  const item = xml.match(ITEM_BLOCK)?.[0]
  if (!item) return { weekOf: null, bills: [] }
  const weekOf = item.match(/Week of ([^<]+)<\/title>/i)?.[1]?.trim() ?? null
  const desc = item.match(/<description>([\s\S]*?)<\/description>/i)?.[1] ?? ''
  const bills: CongressBill[] = []
  for (const m of desc.matchAll(MOST_VIEWED_ENTRY)) {
    bills.push({
      number: decodeEntities(m[2]).trim(),
      title: decodeEntities(m[4]).trim(),
      url: m[1],
      congress: Number(m[3]),
      actedOn: null,
    })
  }
  return { weekOf, bills }
}
