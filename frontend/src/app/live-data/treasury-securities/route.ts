import { NextResponse } from 'next/server'
import type { TreasurySecuritiesData } from '@/lib/data/treasurySecurities'
import { collectOutstandingTreasuries } from '@/lib/server/treasurySecurities'

// Every outstanding individual Treasury (D258) — the TreasuryDirect securities
// Web API's search endpoint, keyless, one row per security with its latest
// completed auction's figures. Feeds the individual-Treasuries browser on
// Bond Ladders and the compact card on Bonds & Rates. Every surface names the
// Bureau of the Fiscal Service as the source (a condition of its Web API
// terms — sourceTerms.ts).

export const dynamic = 'force-dynamic'

export type TreasurySecuritiesResponse = TreasurySecuritiesData

export async function GET() {
  const data = await collectOutstandingTreasuries()
  return NextResponse.json(data)
}
