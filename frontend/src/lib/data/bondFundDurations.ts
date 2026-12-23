// ─── Bond fund durations, in bulk, from each fund's own filing (T-487, D256) ──
//
// scripts/build-bond-durations.ts reads every catalog bond fund's newest
// NPORT-P filing and works out its duration by the SAME arithmetic as the fund
// page's "If Rates Move" card (|ΣDV01| ÷ net assets × 10,000 — T-420 item 2,
// D92, lib/utils/fundRateSensitivity.ts), into
// src/lib/data/bondFundDurations.generated.json. The Bond Explorer's duration
// column reads this file, so a 53-fund sort costs zero EDGAR requests at
// request time; each figure is dated by its fund's own filing (asOf).
//
// A fund whose filing carries no usable interest-rate risk section (a fund
// under 25% in debt files none) keeps a null with the reason — the explorer
// shows a dash, never a guess. Rebuild with `npm run bond-durations:build`,
// which moves the clock below to the day it ran.

import GENERATED from './bondFundDurations.generated.json'

export const BOND_DURATIONS_BUILT_ON = '2026-12-23'
/** N-PORT filings are quarterly with a 60-day lag; past ~a quarter and a month, a rebuild is due. */
export const BOND_DURATIONS_STALE_AFTER_DAYS = 120

export interface BondFundDuration {
  /** Modified-duration-style years from the filing's DV01, or null with the reason. */
  durationYears: number | null
  /** The filing's portfolio as-of date. */
  asOf: string | null
  reason: string | null
}

const FUNDS = (GENERATED as { builtOn: string; funds: Record<string, BondFundDuration> }).funds

/** The generated file's own build date — a test holds the clock above equal to it. */
export const BOND_DURATIONS_GENERATED_ON = (GENERATED as { builtOn: string }).builtOn

export function bondFundDuration(symbol: string): BondFundDuration | null {
  return FUNDS[symbol.toUpperCase()] ?? null
}

export function bondDurationAgeDays(now: Date = new Date()): number {
  const built = Date.parse(`${BOND_DURATIONS_BUILT_ON}T00:00:00Z`)
  return Math.floor((now.getTime() - built) / 86_400_000)
}

export function bondDurationsAreStale(now: Date = new Date()): boolean {
  return bondDurationAgeDays(now) > BOND_DURATIONS_STALE_AFTER_DAYS
}

export function getBondDurationsProvenance(now: Date = new Date()) {
  return {
    source: 'Each fund\u2019s own NPORT-P filing (SEC EDGAR), read in bulk offline',
    verifiedAt: BOND_DURATIONS_BUILT_ON,
    ageDays: bondDurationAgeDays(now),
    stale: bondDurationsAreStale(now),
    confidence: 'high' as const,
  }
}
