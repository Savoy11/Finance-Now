import 'server-only'
import {
  BLS_SERIES,
  type EconomicIndicators,
  emptySeries,
  indicatorSeries,
  parseBeaGdp,
  parseBlsResponse,
  yearOverYearPct,
} from '@/lib/data/economicIndicators'
import { EXTERNAL_FETCH_TIMEOUT_MS } from '@/lib/server/fetchBudget'

// Collector for /live-data/economic-indicators (T-485, D253): the CPI index and
// the unemployment rate from the BLS Public Data API, real GDP growth from the
// BEA Data API. Both agencies' data is public domain; the API terms are in
// lib/server/sourceTerms.ts (bls.gov, bea.gov), read 2026-12-16.
//
// ⚠ THE CACHE WINDOW IS A TERMS CONDITION, like Alpha Vantage's (D213). The
// keyless BLS tier allows 25 queries a day PER IP — and that allowance is
// shared on a cloud egress, where it was measured already spent on 2026-12-16.
// Two series every 6 hours is 8 queries a day. A free registered key
// (BLS_API_KEY, renewed yearly) raises the allowance to 500/day; the route
// works keyless and simply reports the API's own refusal message when the
// shared allowance is gone. BEA states no numeric limit; its key (BEA_API_KEY,
// free registration) is required for every request, so without one the GDP
// leg honestly reports unconfigured rather than guessing.

export const BLS_API_V1 = 'https://api.bls.gov/publicAPI/v1/timeseries/data/'
export const BLS_API_V2 = 'https://api.bls.gov/publicAPI/v2/timeseries/data/'
export const BEA_API_URL = 'https://apps.bea.gov/api/data'

export const INDICATORS_REVALIDATE_SECONDS = 21_600 // 6 hours — see the terms note above

const HEADERS = { 'User-Agent': 'Mozilla/5.0 (compatible; FinanceNow/1.0)', Accept: 'application/json' }

async function fetchJson(url: string): Promise<unknown> {
  const res = await fetch(url, {
    headers: HEADERS,
    next: { revalidate: INDICATORS_REVALIDATE_SECONDS },
    signal: AbortSignal.timeout(EXTERNAL_FETCH_TIMEOUT_MS),
  })
  if (!res.ok) throw new Error(`HTTP ${res.status}`)
  return res.json()
}

/**
 * One series' GET address. With a registered key the v2 endpoint takes it as
 * `registrationkey`; keyless v1 takes the same start/end years. Three calendar
 * years covers the 13+ months the 12-month change needs, inside both tiers'
 * 10-year span limit.
 */
export function blsSeriesUrl(seriesId: string, env: Record<string, string | undefined> = process.env, now: Date = new Date()): string {
  const year = now.getUTCFullYear()
  const key = env.BLS_API_KEY?.trim()
  const base = key ? BLS_API_V2 : BLS_API_V1
  const params = new URLSearchParams({ startyear: String(year - 2), endyear: String(year) })
  if (key) params.set('registrationkey', key)
  return `${base}${seriesId}?${params.toString()}`
}

/** The last two calendar years of quarters — enough for the page's chart. */
export function beaGdpUrl(key: string, now: Date = new Date()): string {
  const year = now.getUTCFullYear()
  const params = new URLSearchParams({
    UserID: key,
    method: 'GetData',
    DataSetName: 'NIPA',
    TableName: 'T10101',
    Frequency: 'Q',
    Year: `${year - 1},${year}`,
    ResultFormat: 'JSON',
  })
  return `${BEA_API_URL}?${params.toString()}`
}

async function blsLeg(seriesId: string, env: Record<string, string | undefined>, now: Date) {
  const parsed = parseBlsResponse(await fetchJson(blsSeriesUrl(seriesId, env, now)))
  if (parsed.status !== 'REQUEST_SUCCEEDED') {
    // The API's own message names the reason (the shared keyless allowance
    // being spent, most often) — pass it through rather than paraphrase it.
    throw new Error(parsed.messages[0] ?? `BLS answered ${parsed.status}`)
  }
  return parsed.series.get(seriesId) ?? []
}

export async function collectEconomicIndicators(
  env: Record<string, string | undefined> = process.env,
  now: Date = new Date(),
): Promise<EconomicIndicators> {
  const beaKey = env.BEA_API_KEY?.trim()

  const [cpi, unemployment, gdp] = await Promise.allSettled([
    blsLeg(BLS_SERIES.cpi, env, now),
    blsLeg(BLS_SERIES.unemployment, env, now),
    beaKey ? fetchJson(beaGdpUrl(beaKey, now)) : Promise.reject(new Error('no key')),
  ])

  const inflation =
    cpi.status === 'fulfilled'
      ? indicatorSeries(yearOverYearPct(cpi.value), 'Too little CPI history for a 12-month change.')
      : emptySeries(`BLS could not be read: ${cpi.reason instanceof Error ? cpi.reason.message : String(cpi.reason)}`)

  const unemploymentSeries =
    unemployment.status === 'fulfilled'
      ? indicatorSeries(unemployment.value, 'BLS answered with no readings.')
      : emptySeries(
          `BLS could not be read: ${unemployment.reason instanceof Error ? unemployment.reason.message : String(unemployment.reason)}`,
        )

  let gdpGrowth: EconomicIndicators['gdpGrowth']
  if (!beaKey) {
    gdpGrowth = { ...emptySeries('Set BEA_API_KEY (free registration with the BEA) to show GDP growth.'), configured: false }
  } else if (gdp.status === 'fulfilled') {
    const parsed = parseBeaGdp(gdp.value)
    gdpGrowth = parsed.error
      ? { ...emptySeries(`BEA refused the request: ${parsed.error}`), configured: true }
      : { ...indicatorSeries(parsed.points, 'BEA answered with no quarters.'), configured: true }
  } else {
    gdpGrowth = {
      ...emptySeries(`BEA could not be read: ${gdp.reason instanceof Error ? gdp.reason.message : String(gdp.reason)}`),
      configured: true,
    }
  }

  const nowIso = now.toISOString()
  return {
    ok: inflation.ok || unemploymentSeries.ok || gdpGrowth.ok,
    inflation,
    unemployment: unemploymentSeries,
    gdpGrowth,
    retrievedAt: nowIso,
    updatedAt: nowIso,
  }
}
