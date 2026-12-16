import { NextResponse } from 'next/server'
import { collectEconomicIndicators } from '@/lib/server/economicIndicators'
import type { EconomicIndicators } from '@/lib/data/economicIndicators'

// Economic indicators for the cycle page (T-485, D253): 12-month CPI inflation
// and the unemployment rate from the BLS Public Data API (keyless; BLS_API_KEY
// raises the daily allowance), real GDP growth from the BEA Data API (needs
// BEA_API_KEY — free registration). The three legs are independent, so this is
// the allSettled shape inside the collector, not a fallback ladder: a spent
// BLS allowance must not take the Fed-decisions card or GDP down with it.
// The Fed's rate decisions are NOT served here — they are a hand-kept table
// (lib/data/fedDecisions.ts) the page reads directly, nothing fetched.

export const dynamic = 'force-dynamic'

export type EconomicIndicatorsResponse = EconomicIndicators

export async function GET() {
  const body = await collectEconomicIndicators()
  return NextResponse.json(body)
}
