import { describe, expect, it } from 'vitest'
import { readFileSync } from 'node:fs'
import path from 'node:path'
import { CONGRESS_FEEDS, channelDate, parseBillFeed, parseMostViewed } from '../congressBills'

// T-481 (D250): bills moving through Congress, from Congress.gov's own feeds.
// The feed fixtures are trimmed copies of the LIVE feeds as served on
// 2026-12-08 — real shapes, not invented ones — so a change in what the
// parsers accept is measured against what Congress.gov actually sends.

const NOW = Date.parse('2026-12-09T12:00:00Z')

const PRESENTED = `<?xml version="1.0" encoding="UTF-8"?>
<rss version="2.0" xmlns:atom="http://www.w3.org/2005/Atom">
<channel>
<title>Bills Presented to the President</title>
<link>https://www.congress.gov/rss/</link>
<description>Lists bills that have passed by both the House and Senate and have been sent to the White House for the President's signature.</description>
<pubDate>Fri, 04 Dec 2026 00:00:00 -0500</pubDate>
<item>
    <title>H.R.1155</title>
    <description><![CDATA[Recovery of Stolen Checks Act]]></description>
    <link>https://www.congress.gov/bill/119th-congress/house-bill/1155</link>
    <guid isPermaLink='false'>H.R.1155</guid>
</item>
<item>
    <title>H.R.185</title>
    <description><![CDATA[Epstein Files Transparency Act II]]></description>
    <link>https://www.congress.gov/bill/119th-congress/house-bill/185</link>
    <guid isPermaLink='false'>H.R.185</guid>
</item>
</channel>
</rss>`

const HOUSE_FLOOR = `<?xml version="1.0" encoding="UTF-8"?>
<rss version="2.0" xmlns:atom="http://www.w3.org/2005/Atom">
<channel>
<title>House Floor Today</title>
<link>https://www.congress.gov/rss/</link>
<pubDate>Tue, 08 Dec 2026 00:00:00 -0500</pubDate>
<item>
    <title>S.3897</title>
    <description><![CDATA[Officer John Barnes and Chief Michael Ansbro Public Safety Officers' Benefit Program Expansion Act of 2026 (12/08/2026)]]></description>
    <link>https://www.congress.gov/bill/119th-congress/senate-bill/3897</link>
    <guid isPermaLink='false'>S.3897</guid>
</item>
<item>
    <title>H.R.6685</title>
    <description><![CDATA[To amend the Internal Revenue Code of 1986 to establish an exception for multiemployer plan participants to the requirements for automatic enrollment. (12/08/2026)]]></description>
    <link>https://www.congress.gov/bill/119th-congress/house-bill/6685</link>
    <guid isPermaLink='false'>H.R.6685</guid>
</item>
</channel>
</rss>`

// The Senate floor feed, verbatim: no items and no channel pubDate. The Senate
// considered no bills that day — an empty feed is the feed's real answer.
const SENATE_EMPTY = `<?xml version="1.0" encoding="UTF-8"?>
<rss version="2.0" xmlns:atom="http://www.w3.org/2005/Atom">
<channel>
<title>Senate Floor Today</title>
<link>https://www.congress.gov/rss/</link>
<description>Identifies the latest bills, resolutions, nominations, and treaties considered on the floor of the U.S. Senate.</description>
</channel>
</rss>`

const MOST_VIEWED = `<?xml version="1.0" encoding="UTF-8"?>
<rss version="2.0" xmlns:atom="http://www.w3.org/2005/Atom">
<channel>
<title>Most-Viewed Bills</title>
<link>https://www.congress.gov/rss/</link>
<pubDate>Sun, 06 Dec 2026 00:00:00 -0500</pubDate>
<item>
    <title>Most-Viewed Bills - Week of December 6, 2026</title>
    <description><![CDATA[<ol><li><a href='https://www.congress.gov/bill/119th-congress/house-bill/6509'>H.R.6509</a> [119th] - SAFE Drugs Act of 2025</li> <li><a href='https://www.congress.gov/bill/119th-congress/senate-bill/5653'>S.5653</a> [119th] - Bipartisan American Affordability and Jobs Act of 2026</li> <li><a href='https://www.congress.gov/bill/118th-congress/house-bill/4818'>H.R.4818</a> [118th] - Treat and Reduce Obesity Act of 2023</li></ol>]]></description>
    <link>https://www.congress.gov/rss/most-viewed-bills.xml</link>
</item>
</channel>
</rss>`

describe('parseBillFeed', () => {
  it('reads the presented-to-president feed: number, title, link, congress, no invented date', () => {
    const r = parseBillFeed(PRESENTED, NOW)
    expect(r.asOf).toBe('2026-12-04')
    expect(r.bills).toHaveLength(2)
    expect(r.bills[0]).toEqual({
      number: 'H.R.1155',
      title: 'Recovery of Stolen Checks Act',
      url: 'https://www.congress.gov/bill/119th-congress/house-bill/1155',
      congress: 119,
      actedOn: null,
    })
  })

  it('reads the House floor feed and lifts the trailing (MM/DD/YYYY) into actedOn', () => {
    const r = parseBillFeed(HOUSE_FLOOR, NOW)
    expect(r.asOf).toBe('2026-12-08')
    expect(r.bills[0].number).toBe('S.3897')
    expect(r.bills[0].congress).toBe(119)
    expect(r.bills[0].actedOn).toBe('2026-12-08')
    // The date is lifted out of the title, not shown twice.
    expect(r.bills[0].title).toBe(
      "Officer John Barnes and Chief Michael Ansbro Public Safety Officers' Benefit Program Expansion Act of 2026",
    )
    expect(r.bills[1].actedOn).toBe('2026-12-08')
  })

  it('parses the empty Senate floor feed to zero bills with no error — empty is an answer', () => {
    const r = parseBillFeed(SENATE_EMPTY, NOW)
    expect(r.bills).toEqual([])
    expect(r.asOf).toBeNull()
  })
})

describe('channelDate', () => {
  it('never reads a per-item date as the channel date', () => {
    const xml = `<rss><channel><title>t</title>
      <item><title>S.1</title><link>https://www.congress.gov/bill/119th-congress/senate-bill/1</link><pubDate>Mon, 01 Jan 2024 00:00:00 -0500</pubDate></item>
      </channel></rss>`
    expect(channelDate(xml, NOW)).toBeNull()
  })

  it('returns null for a date that will not parse, never a fabricated today', () => {
    const xml = `<rss><channel><pubDate>not a date</pubDate></channel></rss>`
    expect(channelDate(xml, NOW)).toBeNull()
  })

  it('clamps a future channel date to now', () => {
    const xml = `<rss><channel><pubDate>Sat, 01 Jan 2030 00:00:00 -0500</pubDate></channel></rss>`
    expect(channelDate(xml, NOW)).toBe('2026-12-09')
  })
})

describe('parseMostViewed', () => {
  it('reads the weekly item: week, bills, each congress number kept (older Congresses included)', () => {
    const r = parseMostViewed(MOST_VIEWED)
    expect(r.weekOf).toBe('December 6, 2026')
    expect(r.bills).toHaveLength(3)
    expect(r.bills[0]).toEqual({
      number: 'H.R.6509',
      title: 'SAFE Drugs Act of 2025',
      url: 'https://www.congress.gov/bill/119th-congress/house-bill/6509',
      congress: 119,
      actedOn: null,
    })
    expect(r.bills[2].congress).toBe(118)
  })

  it('decodes entities in bill titles (synthetic case)', () => {
    const xml = `<rss><channel><item><title>Most-Viewed Bills - Week of January 1, 2027</title>
      <description><![CDATA[<ol><li><a href="https://www.congress.gov/bill/119th-congress/house-bill/1">H.R.1</a> [119th] - Dollars &amp; Sense Act</li></ol>]]></description>
      <link>https://www.congress.gov/rss/most-viewed-bills.xml</link></item></channel></rss>`
    const r = parseMostViewed(xml)
    expect(r.bills[0].title).toBe('Dollars & Sense Act')
  })

  it('an empty feed parses to nothing, not an error', () => {
    expect(parseMostViewed(SENATE_EMPTY)).toEqual({ weekOf: null, bills: [] })
  })
})

describe('wiring (T-481)', () => {
  const read = (p: string) => readFileSync(path.join(process.cwd(), p), 'utf8')

  it('every feed address is a congress.gov /rss/ file', () => {
    for (const url of Object.values(CONGRESS_FEEDS)) {
      expect(url.startsWith('https://www.congress.gov/rss/')).toBe(true)
    }
  })

  it('the route fetches all four feeds independently (allSettled, force-dynamic)', () => {
    const route = read('src/app/live-data/congress-bills/route.ts')
    expect(route).toContain("export const dynamic = 'force-dynamic'")
    expect(route).toContain('Promise.allSettled')
    for (const key of ['presented', 'houseFloor', 'senateFloor', 'mostViewed']) {
      expect(route).toContain(`CONGRESS_FEEDS.${key}`)
    }
  })

  it('the card is on the Macro overview and the Macro news page', () => {
    expect(read('src/app/(dashboard)/macro/page.tsx')).toContain('<CongressBillsCard compact />')
    expect(read('src/app/(dashboard)/macro/news/MacroNewsClient.tsx')).toContain('<CongressBillsCard />')
  })

  it('the data-sources registry names the route and host, so the terms guards bind it', () => {
    const ds = read('src/lib/data/dataSources.ts')
    expect(ds).toContain("id: 'congress-bills'")
    expect(ds).toContain("host: 'www.congress.gov'")
  })

  it('the audit harness calls the route', () => {
    expect(read('scripts/test-live-data.mjs')).toContain('/live-data/congress-bills')
  })
})
