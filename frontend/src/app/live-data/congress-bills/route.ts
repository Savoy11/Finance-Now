import { NextResponse } from 'next/server'
import {
  CONGRESS_FEEDS,
  parseBillFeed,
  parseMostViewed,
  type CongressBill,
} from '@/lib/server/congressBills'
import { EXTERNAL_FETCH_TIMEOUT_MS } from '@/lib/server/fetchBudget'

// Bills moving through Congress (T-481, D250): Congress.gov's own RSS feeds,
// keyless, parsed in lib/server/congressBills.ts. The four feeds are
// independent — one failing must not take the others down — so this is the
// allSettled shape, not a fallback ladder. An empty Senate floor feed is a
// normal answer (the Senate considered no bills that day) and reports ok with
// zero bills, never a failure.
//
// congress.gov's robots.txt (read 2026-12-08) allows general agents outside
// /search with a 2-second crawl delay; four small cached feeds every half hour
// sit far inside that. The site's named AI-crawler bans don't cover this
// app's agent. Terms: the congress.gov entry in lib/server/sourceTerms.ts.

export const dynamic = 'force-dynamic'

export type CongressSectionId = 'presented' | 'house-floor' | 'senate-floor'

export interface CongressSection {
  id: CongressSectionId
  /** False only when the feed itself could not be fetched; an empty feed is ok. */
  ok: boolean
  /** The feed's own channel date, where it states one. */
  asOf: string | null
  bills: CongressBill[]
}

export interface CongressBillsResponse {
  ok: boolean
  sections: CongressSection[]
  mostViewed: { ok: boolean; weekOf: string | null; bills: CongressBill[] }
  updatedAt: string
  source: string
}

const HEADERS = {
  'User-Agent': 'Mozilla/5.0 (compatible; FinanceNow/1.0)',
  Accept: 'application/rss+xml, application/xml, text/xml',
}

async function fetchXml(url: string): Promise<string> {
  const res = await fetch(url, {
    headers: HEADERS,
    next: { revalidate: 1800 },
    signal: AbortSignal.timeout(EXTERNAL_FETCH_TIMEOUT_MS),
  })
  if (!res.ok) throw new Error(`HTTP ${res.status}`)
  return res.text()
}

export async function GET() {
  const [presented, house, senate, viewed] = await Promise.allSettled([
    fetchXml(CONGRESS_FEEDS.presented),
    fetchXml(CONGRESS_FEEDS.houseFloor),
    fetchXml(CONGRESS_FEEDS.senateFloor),
    fetchXml(CONGRESS_FEEDS.mostViewed),
  ])

  const section = (id: CongressSectionId, r: PromiseSettledResult<string>): CongressSection =>
    r.status === 'fulfilled'
      ? { id, ok: true, ...parseBillFeed(r.value) }
      : { id, ok: false, asOf: null, bills: [] }

  const sections = [
    section('presented', presented),
    section('house-floor', house),
    section('senate-floor', senate),
  ]
  const mostViewed =
    viewed.status === 'fulfilled'
      ? { ok: true, ...parseMostViewed(viewed.value) }
      : { ok: false, weekOf: null as string | null, bills: [] as CongressBill[] }

  const body: CongressBillsResponse = {
    ok: sections.some((s) => s.ok) || mostViewed.ok,
    sections,
    mostViewed,
    updatedAt: new Date().toISOString(),
    source: 'Congress.gov (Library of Congress)',
  }
  return NextResponse.json(body)
}
