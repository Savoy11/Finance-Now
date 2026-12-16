import fs from 'node:fs'
import path from 'node:path'
import { describe, expect, it } from 'vitest'
import {
  BEA_NOTICE,
  BLS_RETRIEVAL_NOTE,
  BLS_SERIES,
  INDICATOR_MAX_POINTS,
  indicatorPeriodLabel,
  indicatorSeries,
  parseBeaGdp,
  parseBlsResponse,
  yearOverYearPct,
} from '@/lib/data/economicIndicators'
import { beaGdpUrl, blsSeriesUrl } from '@/lib/server/economicIndicators'

const srcDir = path.resolve(__dirname, '../../..')
const read = (rel: string) => fs.readFileSync(path.join(srcDir, rel), 'utf8')

describe('parseBlsResponse', () => {
  const fixture = {
    status: 'REQUEST_SUCCEEDED',
    message: [],
    Results: {
      series: [
        {
          seriesID: 'CUUR0000SA0',
          data: [
            { year: '2026', period: 'M11', periodName: 'November', value: '309.0' },
            { year: '2026', period: 'M13', periodName: 'Annual', value: '999' },
            { year: '2026', period: 'M10', periodName: 'October', value: '308.1' },
            { year: '2025', period: 'M11', periodName: 'November', value: '300.0' },
            { year: '2025', period: 'M10', periodName: 'October', value: 'not-a-number' },
          ],
        },
      ],
    },
  }

  it('sorts months ascending, skips the M13 annual average and unreadable values', () => {
    const parsed = parseBlsResponse(fixture)
    expect(parsed.status).toBe('REQUEST_SUCCEEDED')
    expect(parsed.series.get('CUUR0000SA0')).toEqual([
      { period: '2025-11', value: 300.0 },
      { period: '2026-10', value: 308.1 },
      { period: '2026-11', value: 309.0 },
    ])
  })

  it('passes a refusal through with the API’s own message', () => {
    const refused = parseBlsResponse({
      status: 'REQUEST_NOT_PROCESSED',
      message: ['daily threshold … has been reached'],
      Results: {},
    })
    expect(refused.status).toBe('REQUEST_NOT_PROCESSED')
    expect(refused.messages[0]).toMatch(/threshold/)
    expect(refused.series.size).toBe(0)
  })
})

describe('yearOverYearPct', () => {
  it('computes the 12-month change to one decimal place, only where the prior year exists', () => {
    const out = yearOverYearPct([
      { period: '2025-10', value: 298.0 },
      { period: '2025-11', value: 300.0 },
      { period: '2026-11', value: 309.0 },
    ])
    // 2025 months have no 2024 counterpart; 309/300 − 1 = 3.0%.
    expect(out).toEqual([{ period: '2026-11', value: 3.0 }])
  })

  it('never divides by a non-positive index', () => {
    expect(
      yearOverYearPct([
        { period: '2025-01', value: 0 },
        { period: '2026-01', value: 5 },
      ]),
    ).toEqual([])
  })
})

describe('parseBeaGdp', () => {
  it('reads only Line 1, strips thousands separators, sorts and dedupes quarters', () => {
    const parsed = parseBeaGdp({
      BEAAPI: {
        Results: {
          Data: [
            { LineNumber: '1', TimePeriod: '2026Q3', DataValue: '2.1' },
            { LineNumber: '2', TimePeriod: '2026Q3', DataValue: '9.9' },
            { LineNumber: '1', TimePeriod: '2026Q2', DataValue: '1,4' },
            { LineNumber: '1', TimePeriod: '2026Q1', DataValue: '0.8' },
            { LineNumber: '1', TimePeriod: '2026Q1', DataValue: '0.9' },
          ],
        },
      },
    })
    expect(parsed.error).toBeNull()
    expect(parsed.points).toEqual([
      { period: '2026Q1', value: 0.9 },
      { period: '2026Q2', value: 14 },
      { period: '2026Q3', value: 2.1 },
    ])
  })

  it('reports the BEA’s own error text instead of an empty success', () => {
    const parsed = parseBeaGdp({
      BEAAPI: { Results: { Error: { APIErrorDescription: 'Invalid Request - Invalid API UserId.' } } },
    })
    expect(parsed.error).toMatch(/Invalid API UserId/)
    expect(parsed.points).toEqual([])
  })
})

describe('indicatorSeries', () => {
  it('reports ok:false with the reason on an empty answer, never a guessed reading', () => {
    const s = indicatorSeries([], 'nothing came back')
    expect(s.ok).toBe(false)
    expect(s.reason).toBe('nothing came back')
    expect(s.latest).toBeNull()
  })

  it('bounds the series and keeps latest and previous', () => {
    const points = Array.from({ length: 40 }, (_, i) => ({
      period: `20${String(20 + Math.floor(i / 12)).padStart(2, '0')}-${String((i % 12) + 1).padStart(2, '0')}`,
      value: i,
    }))
    const s = indicatorSeries(points)
    expect(s.points.length).toBe(INDICATOR_MAX_POINTS)
    expect(s.latest?.value).toBe(39)
    expect(s.previous?.value).toBe(38)
  })
})

describe('labels and required notices', () => {
  it('formats months and quarters', () => {
    expect(indicatorPeriodLabel('2026-11')).toBe('November 2026')
    expect(indicatorPeriodLabel('2026Q3')).toBe('Q3 2026')
    expect(indicatorPeriodLabel('oddball')).toBe('oddball')
  })

  it('keeps the BEA notice verbatim — its Terms of Service prescribe the wording', () => {
    expect(BEA_NOTICE).toBe(
      'This product uses the Bureau of Economic Analysis (BEA) Data API but is not endorsed or certified by BEA.',
    )
  })

  it('keeps the BLS statement verbatim', () => {
    expect(BLS_RETRIEVAL_NOTE).toBe(
      'BLS.gov cannot vouch for the data or analyses derived from these data after the data have been retrieved from BLS.gov.',
    )
  })

  it('the cycle indicator cards render both notices and the retrieval date', () => {
    const text = read('components/markets/CycleIndicators.tsx')
    expect(text).toMatch(/BEA_NOTICE/)
    expect(text).toMatch(/BLS_RETRIEVAL_NOTE/)
    expect(text).toMatch(/retrievedAt/)
  })
})

describe('collector addresses', () => {
  it('keyless requests go to v1 without a registration key', () => {
    const url = blsSeriesUrl(BLS_SERIES.cpi, {} as NodeJS.ProcessEnv, new Date('2026-12-16T00:00:00Z'))
    expect(url).toContain('/publicAPI/v1/timeseries/data/CUUR0000SA0')
    expect(url).toContain('startyear=2024')
    expect(url).not.toContain('registrationkey')
  })

  it('a BLS_API_KEY moves the request to v2 with the key attached', () => {
    const url = blsSeriesUrl(BLS_SERIES.unemployment, { BLS_API_KEY: 'k' } as NodeJS.ProcessEnv, new Date('2026-12-16T00:00:00Z'))
    expect(url).toContain('/publicAPI/v2/timeseries/data/LNS14000000')
    expect(url).toContain('registrationkey=k')
  })

  it('the BEA request names the real-GDP table and both years', () => {
    const url = beaGdpUrl('k', new Date('2026-12-16T00:00:00Z'))
    expect(url).toContain('apps.bea.gov')
    expect(url).toContain('TableName=T10101')
    expect(url).toContain('Year=2025%2C2026')
  })
})
