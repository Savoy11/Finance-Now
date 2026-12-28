import { NextResponse } from 'next/server'
import { getProviderKey } from '@/lib/api/live/providers'
import {
  collectBondIndexYields,
  BOND_INDEX_SOURCE,
  FRED_API_NOTICE,
  ICE_COPYRIGHT_NOTICE,
  MUNI_INDEX_NOTE,
  type BondIndexRow,
} from '@/lib/server/bondIndexYields'

// Bond index yields by type — T-487 (D256, 2026-12-23). The HTTP face of
// lib/server/bondIndexYields.ts: ICE BofA effective yield + semi-annual yield
// to worst via the FRED® API, key-gated on FRED_API_KEY (free registration).
// Without the key it answers configured: false — an honest empty, never a
// substitute figure (D21).

export const dynamic = 'force-dynamic'

export interface BondYieldsResponse {
  ok: boolean
  configured: boolean
  rows: BondIndexRow[]
  failed: string[]
  source: string
  /** Render these with the figures — the FRED notice is a terms condition. */
  notices: { fred: string; ice: string; muni: string }
  updatedAt: string
}

export async function GET() {
  try {
    const collected = await collectBondIndexYields()
    const body: BondYieldsResponse = {
      ok: true,
      configured: collected.configured,
      rows: collected.rows,
      failed: collected.failed,
      source: BOND_INDEX_SOURCE,
      notices: { fred: FRED_API_NOTICE, ice: ICE_COPYRIGHT_NOTICE, muni: MUNI_INDEX_NOTE },
      updatedAt: new Date().toISOString(),
    }
    return NextResponse.json(body)
  } catch (err) {
    const body: BondYieldsResponse = {
      ok: false,
      configured: Boolean(getProviderKey('fred')?.trim()),
      rows: [],
      failed: [],
      source: BOND_INDEX_SOURCE,
      notices: { fred: FRED_API_NOTICE, ice: ICE_COPYRIGHT_NOTICE, muni: MUNI_INDEX_NOTE },
      updatedAt: new Date().toISOString(),
    }
    return NextResponse.json({ ...body, error: err instanceof Error ? err.message : 'unknown error' }, { status: 502 })
  }
}
