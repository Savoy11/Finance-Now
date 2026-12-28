import { afterEach, describe, expect, it, vi } from 'vitest'
import {
  BOND_INDEX_SERIES,
  FRED_API_NOTICE,
  ICE_COPYRIGHT_NOTICE,
  MUNI_INDEX_NOTE,
  collectBondIndexYields,
  latestObservation,
} from '../bondIndexYields'

// T-487 (D256). The series map is a hand-verified list — every id was checked
// against a live /fred/series response on 2026-12-23 — so these tests pin the
// map's shape and the collector's honesty rules, with the network mocked.

afterEach(() => {
  vi.unstubAllGlobals()
  vi.unstubAllEnvs()
})

describe('the series map', () => {
  it('holds 14 rows and 28 distinct series ids', () => {
    expect(BOND_INDEX_SERIES).toHaveLength(14)
    const ids = BOND_INDEX_SERIES.flatMap((p) => [p.ey, p.ytw])
    expect(ids).toHaveLength(28)
    expect(new Set(ids).size).toBe(28)
  })

  it('pairs each effective-yield series with its yield-to-worst twin', () => {
    // FRED's naming: the YTW series is the EY series with EY → SYTW. A pair
    // that breaks the convention is a typo until proven otherwise.
    for (const p of BOND_INDEX_SERIES) {
      expect(p.ytw).toBe(p.ey.replace(/EY$/, 'SYTW'))
    }
  })

  it('covers the groups the card promises: corporate, maturity buckets, high yield, emerging', () => {
    const groups = new Set(BOND_INDEX_SERIES.map((p) => p.group))
    expect(groups).toEqual(new Set(['corporate', 'corporate-maturity', 'high-yield', 'emerging']))
    expect(BOND_INDEX_SERIES.filter((p) => p.group === 'corporate-maturity')).toHaveLength(6)
  })
})

describe('latestObservation', () => {
  it('takes the newest real value, skipping FRED\u2019s "." placeholder', () => {
    const fig = latestObservation({
      observations: [
        { date: '2026-12-22', value: '.' },
        { date: '2026-12-19', value: '5.28' },
        { date: '2026-12-18', value: '5.25' },
      ],
    })
    expect(fig).toEqual({ valuePct: 5.28, asOf: '2026-12-19' })
  })

  it('returns null rather than a guess when nothing parses', () => {
    expect(latestObservation({ observations: [{ date: '2026-12-22', value: '.' }] })).toBeNull()
    expect(latestObservation({ observations: [{ date: '2026-12-22', value: 'n/a' }] })).toBeNull()
    expect(latestObservation({})).toBeNull()
  })
})

describe('collectBondIndexYields', () => {
  it('reports unconfigured without FRED_API_KEY and fetches nothing', async () => {
    vi.stubEnv('FRED_API_KEY', '')
    const fetchSpy = vi.fn()
    vi.stubGlobal('fetch', fetchSpy)
    const out = await collectBondIndexYields()
    expect(out).toEqual({ configured: false, rows: [], failed: [] })
    expect(fetchSpy).not.toHaveBeenCalled()
  })

  it('keeps each figure independent: one failed series nulls itself only', async () => {
    vi.stubEnv('FRED_API_KEY', 'test-key')
    vi.stubGlobal('fetch', vi.fn(async (url: string) => {
      if (url.includes('BAMLC0A0CMSYTW')) return { ok: false, status: 500, json: async () => ({}) }
      return {
        ok: true,
        status: 200,
        json: async () => ({ observations: [{ date: '2026-12-22', value: '4.97' }] }),
      }
    }))
    const out = await collectBondIndexYields()
    expect(out.configured).toBe(true)
    expect(out.rows).toHaveLength(BOND_INDEX_SERIES.length)
    const corpAll = out.rows.find((r) => r.id === 'corp-all')!
    expect(corpAll.effectiveYield).toEqual({ valuePct: 4.97, asOf: '2026-12-22' })
    expect(corpAll.yieldToWorst).toBeNull()
    expect(out.failed).toEqual(['BAMLC0A0CMSYTW'])
    const hyAll = out.rows.find((r) => r.id === 'hy-all')!
    expect(hyAll.effectiveYield).not.toBeNull()
    expect(hyAll.yieldToWorst).not.toBeNull()
  })
})

describe('the required notices', () => {
  it('carries the FRED endorsement notice verbatim — a terms condition', () => {
    expect(FRED_API_NOTICE).toBe(
      'This product uses the FRED® API but is not endorsed or certified by the Federal Reserve Bank of St. Louis.',
    )
  })

  it('carries the ICE copyright line as affixed, never reworded', () => {
    expect(ICE_COPYRIGHT_NOTICE).toBe(
      'Copyright, 2023, ICE Data Indices. Reproduction of this data in any form is prohibited except with the prior written permission of ICE Data Indices.',
    )
  })

  it('states the muni gap instead of leaving it readable as an oversight', () => {
    expect(MUNI_INDEX_NOTE).toContain('municipal')
  })
})

describe('the key comes through the provider registry (D257, 2026-12-24)', () => {
  // The owner asked for a Settings-page key "for users that want to use their
  // own FRED key": the registry entry puts a key box under Integrations →
  // Macro Data, and getProviderKey makes a saved key win over FRED_API_KEY.
  it('registers FRED as a keyed macro data provider', async () => {
    const { BUILTIN_PROVIDERS } = await import('@/lib/api/live/providers')
    const fred = BUILTIN_PROVIDERS.find((p) => p.id === 'fred')
    expect(fred).toMatchObject({ market: 'macro', category: 'price', requiresKey: true })
    expect(fred?.keyUrl).toContain('fred.stlouisfed.org')
  })

  it('resolves the FRED_API_KEY environment variable through getProviderKey', async () => {
    vi.stubEnv('FRED_API_KEY', 'env-key-123')
    const { getProviderKey } = await import('@/lib/api/live/providers')
    expect(getProviderKey('fred')).toBe('env-key-123')
  })

  it('the collector, the route and the Test button all read the provider key, never the env var directly', async () => {
    const { readFileSync } = await import('node:fs')
    const collector = readFileSync('src/lib/server/bondIndexYields.ts', 'utf8')
    const route = readFileSync('src/app/live-data/bond-yields/route.ts', 'utf8')
    const config = readFileSync('src/app/live-data/config/route.ts', 'utf8')
    expect(collector).toContain("getProviderKey('fred')")
    expect(collector).not.toContain('process.env.FRED_API_KEY')
    expect(route).toContain("getProviderKey('fred')")
    expect(route).not.toContain('process.env.FRED_API_KEY')
    expect(config).toContain("case 'fred'")
  })
})
