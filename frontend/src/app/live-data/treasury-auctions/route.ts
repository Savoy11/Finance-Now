import { NextResponse } from 'next/server'
import type { TreasuryAuctionsData } from '@/lib/data/treasuryAuctions'
import { collectTreasuryAuctions } from '@/lib/server/treasuryAuctions'

// Treasury auction results + upcoming auctions (T-486, D254) — the
// TreasuryDirect securities Web API, keyless, cached an hour. Feeds the bond
// ladder planner's Treasury rungs and the Bonds & Rates auction card. Every
// surface names the Bureau of the Fiscal Service as the source (a condition of
// its Web API terms — sourceTerms.ts).

export const dynamic = 'force-dynamic'

export type TreasuryAuctionsResponse = TreasuryAuctionsData

export async function GET() {
  const data = await collectTreasuryAuctions()
  return NextResponse.json(data)
}
