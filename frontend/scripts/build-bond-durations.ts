// Build src/lib/data/bondFundDurations.generated.json — T-487 (D256, 2026-12-23).
//
// For every catalog bond fund (category 'bond' or 'bond-target', or a bondKind
// tag), read its newest NPORT-P filing from SEC EDGAR and work out the fund's
// duration the way its own page does (T-420 item 2, D92): |ΣDV01| ÷ net assets
// × 10,000 — lib/utils/fundRateSensitivity.ts, the same arithmetic, so the
// explorer's column and the fund page's card can never disagree.
//
// Why a generated file: the fund page computes this one fund at a time; a
// sortable 53-fund table would fire ~160 EDGAR requests per visitor. The house
// pattern for bulk-from-filings is an offline build with its own staleness
// clock (holders:build, sectors:build, fund-facts). Run:
//
//   npm run bond-durations:build
//
// It rewrites the JSON and moves BOND_DURATIONS_BUILT_ON in
// src/lib/data/bondFundDurations.ts to today (the refresh-staking-fallbacks
// pattern). It writes those two files and nothing else.

import { writeFileSync, readFileSync } from 'node:fs'
import path from 'node:path'
import { FUND_CATALOG } from '../src/lib/data/fundCatalog'
import { fundRateSensitivity } from '../src/lib/utils/fundRateSensitivity'
import { resolveFundSeries, listNportFilings, fetchNportReport } from '../src/lib/server/nport'

const OUT_JSON = path.resolve(process.cwd(), 'src/lib/data/bondFundDurations.generated.json')
const WRAPPER = path.resolve(process.cwd(), 'src/lib/data/bondFundDurations.ts')
const PACE_MS = 160

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms))

async function main() {
  const funds = FUND_CATALOG.filter(
    (f) => f.category === 'bond' || f.category === 'bond-target' || f.bondKind,
  )
  console.log(`bond-durations build — ${funds.length} catalog bond funds\n`)

  const out: Record<string, { durationYears: number | null; asOf: string | null; reason: string | null }> = {}
  let computed = 0

  for (const f of funds) {
    await sleep(PACE_MS)
    try {
      const series = await resolveFundSeries(f.symbol)
      if (!series) { out[f.symbol] = { durationYears: null, asOf: null, reason: 'no EDGAR series for the ticker' }; console.log(`  — ${f.symbol}: no series`); continue }
      const filings = await listNportFilings(series.seriesId, 4)
      if (filings.length === 0) { out[f.symbol] = { durationYears: null, asOf: null, reason: 'no NPORT-P filing listed' }; console.log(`  — ${f.symbol}: no filing`); continue }
      // The newest FILING is not always the newest PERIOD: an amendment
      // (NPORT-P/A) of an old quarter can be filed yesterday — IBDV's newest
      // filing on 2026-12-23 amended its 2023-04-30 period. Walk the recent
      // filings and keep the report with the newest portfolio as-of date,
      // stopping early once one is within a filing cycle (~200 days).
      let report = await fetchNportReport(filings[0])
      for (const ref of filings.slice(1)) {
        const fresh = report.asOf && Date.now() - Date.parse(report.asOf) < 200 * 86_400_000
        if (fresh) break
        await sleep(PACE_MS)
        const next = await fetchNportReport(ref)
        if ((next.asOf ?? '') > (report.asOf ?? '')) report = next
      }
      const s = fundRateSensitivity(report.rateRisk, report.netAssets, report.asOf)
      if (!s) { out[f.symbol] = { durationYears: null, asOf: report.asOf, reason: 'filing carries no usable interest-rate risk section' }; console.log(`  — ${f.symbol}: no rate risk (asOf ${report.asOf})`); continue }
      out[f.symbol] = { durationYears: Math.round(s.durationYears * 100) / 100, asOf: s.asOf, reason: null }
      computed += 1
      console.log(`  ✓ ${f.symbol}: ${out[f.symbol].durationYears} years (filing ${s.asOf})`)
    } catch (err) {
      out[f.symbol] = { durationYears: null, asOf: null, reason: `read failed: ${err instanceof Error ? err.message : 'unknown'}` }
      console.log(`  ✗ ${f.symbol}: ${out[f.symbol].reason}`)
    }
  }

  const builtOn = new Date().toISOString().slice(0, 10)
  writeFileSync(OUT_JSON, JSON.stringify({ builtOn, funds: out }, null, 1) + '\n')

  const wrapper = readFileSync(WRAPPER, 'utf8')
  const moved = wrapper.replace(
    /export const BOND_DURATIONS_BUILT_ON = '\d{4}-\d{2}-\d{2}'/,
    `export const BOND_DURATIONS_BUILT_ON = '${builtOn}'`,
  )
  if (moved === wrapper && !wrapper.includes(`'${builtOn}'`)) {
    throw new Error('could not move BOND_DURATIONS_BUILT_ON — wrapper anchor not found')
  }
  writeFileSync(WRAPPER, moved)

  console.log(`\nWritten: ${computed}/${funds.length} durations computed. BOND_DURATIONS_BUILT_ON → ${builtOn}.`)
  console.log('Run the suite before committing.')
}

main().catch((err) => { console.error(err); process.exit(1) })
