import 'server-only'

import { getProviderKey } from '@/lib/api/live/providers'

// Bond index yields by type — T-487 (D256, 2026-12-23).
//
// ICE BofA bond-index EFFECTIVE YIELD and SEMI-ANNUAL YIELD TO WORST from the
// FRED® API (Federal Reserve Bank of St. Louis), behind a free registered
// key: saved on the Integrations page (Macro Data) or the FRED_API_KEY
// environment variable — the saved key wins, like every other provider
// (D257, 2026-12-24; BLS/BEA stay env-only). Every series id
// below was verified against a live /fred/series response on 2026-12-23 —
// title, daily frequency, current through 2026-12-22.
//
// ⚠ TERMS (sourceTerms entry for stlouisfed.org): the FRED endorsement notice
//   must render verbatim wherever these figures show, the ICE copyright line
//   travels with the data, and ICE's own notes grant "Top Level Data" for
//   INTERNAL USE ONLY — publishing it to third parties needs ICE Data Indices'
//   prior written approval. Personal use before launch (D96); the launch step
//   is that approval or this surface is dropped (T-151).
//
// Municipal bonds have NO free index series on FRED — the card says so rather
// than leaving a gap a reader could take for an oversight.

/** Required by the FRED API Terms of Use, verbatim and prominent. */
export const FRED_API_NOTICE =
  'This product uses the FRED® API but is not endorsed or certified by the Federal Reserve Bank of St. Louis.'

/** Affixed to the ICE BofA series' notes; proprietary notices must not be removed. */
export const ICE_COPYRIGHT_NOTICE =
  'Copyright, 2023, ICE Data Indices. Reproduction of this data in any form is prohibited except with the prior written permission of ICE Data Indices.'

export const BOND_INDEX_SOURCE = 'ICE BofA indices via FRED® (Federal Reserve Bank of St. Louis)'

/** No free muni index series exists on FRED — stated on the card (D256). */
export const MUNI_INDEX_NOTE =
  'No free index series publishes municipal bond yields — the municipal funds in the explorer carry their own figures.'

export type BondIndexGroup = 'corporate' | 'corporate-maturity' | 'high-yield' | 'emerging'

export const BOND_INDEX_GROUP_LABELS: Record<BondIndexGroup, string> = {
  corporate: 'Investment-grade corporate',
  'corporate-maturity': 'Investment-grade corporate by maturity',
  'high-yield': 'High yield by rating',
  emerging: 'Emerging markets',
}

interface SeriesPair {
  id: string
  group: BondIndexGroup
  label: string
  /** Effective yield series (a yield-to-maturity-style figure, the index's own name for it). */
  ey: string
  /** Semi-annual yield-to-worst series. */
  ytw: string
}

// Verified 2026-12-23, one /fred/series call each — do not add an id that has
// not been checked against the API the same way.
export const BOND_INDEX_SERIES: readonly SeriesPair[] = [
  { id: 'corp-all', group: 'corporate', label: 'All investment grade', ey: 'BAMLC0A0CMEY', ytw: 'BAMLC0A0CMSYTW' },
  { id: 'corp-aa', group: 'corporate', label: 'AA rated', ey: 'BAMLC0A2CAAEY', ytw: 'BAMLC0A2CAASYTW' },
  { id: 'corp-bbb', group: 'corporate', label: 'BBB rated', ey: 'BAMLC0A4CBBBEY', ytw: 'BAMLC0A4CBBBSYTW' },
  { id: 'corpm-1-3', group: 'corporate-maturity', label: '1–3 years', ey: 'BAMLC1A0C13YEY', ytw: 'BAMLC1A0C13YSYTW' },
  { id: 'corpm-3-5', group: 'corporate-maturity', label: '3–5 years', ey: 'BAMLC2A0C35YEY', ytw: 'BAMLC2A0C35YSYTW' },
  { id: 'corpm-5-7', group: 'corporate-maturity', label: '5–7 years', ey: 'BAMLC3A0C57YEY', ytw: 'BAMLC3A0C57YSYTW' },
  { id: 'corpm-7-10', group: 'corporate-maturity', label: '7–10 years', ey: 'BAMLC4A0C710YEY', ytw: 'BAMLC4A0C710YSYTW' },
  { id: 'corpm-10-15', group: 'corporate-maturity', label: '10–15 years', ey: 'BAMLC7A0C1015YEY', ytw: 'BAMLC7A0C1015YSYTW' },
  { id: 'corpm-15p', group: 'corporate-maturity', label: '15+ years', ey: 'BAMLC8A0C15PYEY', ytw: 'BAMLC8A0C15PYSYTW' },
  { id: 'hy-all', group: 'high-yield', label: 'All high yield', ey: 'BAMLH0A0HYM2EY', ytw: 'BAMLH0A0HYM2SYTW' },
  { id: 'hy-bb', group: 'high-yield', label: 'BB rated', ey: 'BAMLH0A1HYBBEY', ytw: 'BAMLH0A1HYBBSYTW' },
  { id: 'hy-b', group: 'high-yield', label: 'B rated', ey: 'BAMLH0A2HYBEY', ytw: 'BAMLH0A2HYBSYTW' },
  { id: 'hy-ccc', group: 'high-yield', label: 'CCC & lower', ey: 'BAMLH0A3HYCEY', ytw: 'BAMLH0A3HYCSYTW' },
  { id: 'em-all', group: 'emerging', label: 'EM corporate (US dollar)', ey: 'BAMLEMCBPIEY', ytw: 'BAMLEMCBPISYTW' },
] as const

export interface BondIndexFigure {
  valuePct: number
  asOf: string
}

export interface BondIndexRow {
  id: string
  group: BondIndexGroup
  label: string
  effectiveYield: BondIndexFigure | null
  yieldToWorst: BondIndexFigure | null
}

export interface BondIndexYields {
  configured: boolean
  rows: BondIndexRow[]
  /** Series ids that did not answer this request — the row's figure is null, never guessed. */
  failed: string[]
}

const FRED_BASE = 'https://api.stlouisfed.org/fred/series/observations'
// One reading a working day; 6h keeps the whole card inside a handful of
// requests a day against FRED's bandwidth expectations.
const REVALIDATE_SECONDS = 21_600

interface FredObservationsResponse {
  observations?: { date?: string; value?: string }[]
}

/** The newest real observation — FRED writes '.' for a day with no value. */
export function latestObservation(json: FredObservationsResponse): BondIndexFigure | null {
  for (const obs of json.observations ?? []) {
    if (!obs || typeof obs.value !== 'string' || obs.value === '.') continue
    const v = Number(obs.value)
    if (!Number.isFinite(v)) continue
    if (typeof obs.date !== 'string' || !obs.date) continue
    return { valuePct: v, asOf: obs.date }
  }
  return null
}

async function fetchSeries(seriesId: string, apiKey: string): Promise<BondIndexFigure | null> {
  const url =
    `${FRED_BASE}?series_id=${encodeURIComponent(seriesId)}&api_key=${encodeURIComponent(apiKey)}` +
    `&file_type=json&sort_order=desc&limit=7`
  const res = await fetch(url, { next: { revalidate: REVALIDATE_SECONDS } })
  if (!res.ok) throw new Error(`FRED ${seriesId}: HTTP ${res.status}`)
  return latestObservation((await res.json()) as FredObservationsResponse)
}

/** Read every index pair; one failed series nulls its own figure only. */
export async function collectBondIndexYields(): Promise<BondIndexYields> {
  const apiKey = getProviderKey('fred')?.trim()
  if (!apiKey) return { configured: false, rows: [], failed: [] }

  const failed: string[] = []
  const rows = await Promise.all(
    BOND_INDEX_SERIES.map(async (pair): Promise<BondIndexRow> => {
      // The two legs of one row are independent too: a failed YTW series must
      // not take the effective yield down with it.
      const [ey, ytw] = await Promise.allSettled([
        fetchSeries(pair.ey, apiKey),
        fetchSeries(pair.ytw, apiKey),
      ])
      if (ey.status === 'rejected') failed.push(pair.ey)
      if (ytw.status === 'rejected') failed.push(pair.ytw)
      return {
        id: pair.id,
        group: pair.group,
        label: pair.label,
        effectiveYield: ey.status === 'fulfilled' ? ey.value : null,
        yieldToWorst: ytw.status === 'fulfilled' ? ytw.value : null,
      }
    }),
  )
  return { configured: true, rows, failed }
}
