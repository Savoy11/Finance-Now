// ─────────────────────────────────────────────────────────────────────────────
// BUILD STOCK SECTOR DATA (T-450 follow-through; D246, 2026-12-05).
//
//   npm run sectors:build                 # downloads the SEC bulk submissions data (~1.6GB) unless cached
//   npm run sectors:build -- --zip <path> # use an already-downloaded submissions.zip
//
// One question, one output file: which industry code (SIC) does the SEC's own
// registrant record carry for each NYSE- and Nasdaq-listed company? That code,
// grouped by lib/data/sicSectors.ts, is the full Stock Registry's sector
// filter. The bulk submissions data is read rather than the quarterly
// financial-statement data sets because the registrant record carries a code
// even for a company with no financial filings under its current number —
// measured 2026-12-05, the quarterly sets left 9% of listed companies without
// one (Exxon's post-reorganisation CIK among them).
//
// The bulk archive holds one JSON per registrant (about a million), so only
// the listed companies' members are extracted, in batches, never the whole
// archive. It writes ONLY src/lib/data/stockSectors.generated.json (plus its
// own gitignored download cache) and deletes nothing. Exit codes follow the
// probe convention: 0 built, 1 real failure, 2 inconclusive (network
// unreachable — says nothing about the data).
// ─────────────────────────────────────────────────────────────────────────────

import { createWriteStream, existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { Readable } from 'node:stream'
import { pipeline } from 'node:stream/promises'
import { execFileSync } from 'node:child_process'
import path from 'node:path'

import { EQUITY_CATALOG } from '../src/lib/data/equityCatalog'
import { listedExchange, normalizeTicker, parseExchangeFile } from '../src/lib/data/secListings'
import { sectorForSic, SIC_SECTOR_DIVERGENCES } from '../src/lib/data/sicSectors'
import { EDGAR_HEADERS } from '../src/lib/server/edgar'

const FRONTEND_ROOT = path.resolve(__dirname, '..')
const OUT_PATH = path.join(FRONTEND_ROOT, 'src', 'lib', 'data', 'stockSectors.generated.json')
const CACHE_DIR = path.join(FRONTEND_ROOT, 'fn-submissions-cache')
const MEMBERS_DIR = path.join(CACHE_DIR, 'members')
const EXCHANGE_FILE_URL = 'https://www.sec.gov/files/company_tickers_exchange.json'
const BULK_URL = 'https://www.sec.gov/Archives/edgar/daily-index/bulkdata/submissions.zip'
const BATCH = 400 // member names per unzip call — well inside any argv limit

const args = process.argv.slice(2)
const zipArg = (() => { const i = args.indexOf('--zip'); return i >= 0 && i + 1 < args.length ? args[i + 1] : null })()

const isNetworkError = (err: unknown): boolean =>
  err instanceof TypeError || /fetch failed|ENOTFOUND|ECONNRE|EAI_AGAIN|aborted/i.test(String(err))

const memberName = (cik: number): string => `CIK${String(cik).padStart(10, '0')}.json`

async function fetchListedCiks(): Promise<Set<number>> {
  const res = await fetch(EXCHANGE_FILE_URL, { headers: EDGAR_HEADERS })
  if (!res.ok) throw new Error(`SEC exchange file: HTTP ${res.status}`)
  const rows = parseExchangeFile(await res.json())
  if (!rows) throw new Error('SEC exchange file is not in the expected shape')
  const ciks = new Set<number>()
  for (const r of rows) if (listedExchange(r.exchange)) ciks.add(r.cik)
  return ciks
}

async function ensureZip(): Promise<string> {
  if (zipArg) {
    if (!existsSync(zipArg)) throw new Error(`--zip file not found: ${zipArg}`)
    return zipArg
  }
  const zipPath = path.join(CACHE_DIR, 'submissions.zip')
  if (existsSync(zipPath)) {
    console.log(`Using the cached bulk data (${zipPath}; delete it to refresh)`)
    return zipPath
  }
  console.log(`Downloading the SEC bulk submissions data (~1.6GB): ${BULK_URL}`)
  mkdirSync(CACHE_DIR, { recursive: true })
  const res = await fetch(BULK_URL, { headers: EDGAR_HEADERS })
  if (!res.ok || !res.body) throw new Error(`bulk submissions download: HTTP ${res.status}`)
  // Streamed to disk: the archive is far too large to hold in memory.
  await pipeline(Readable.fromWeb(res.body as import('node:stream/web').ReadableStream), createWriteStream(zipPath))
  return zipPath
}

/**
 * Extract only the listed companies' member files, in batches. `unzip` exits
 * non-zero when a name is not in the archive (a brand-new listing the nightly
 * build has not caught up with), which is an answer, not a failure: that
 * company reads 'other' and the summary counts it.
 */
function extractMembers(zipPath: string, ciks: readonly number[]): void {
  mkdirSync(MEMBERS_DIR, { recursive: true })
  const pending = ciks.map(memberName).filter((n) => !existsSync(path.join(MEMBERS_DIR, n)))
  console.log(`Extracting ${pending.length.toLocaleString()} registrant records (${(ciks.length - pending.length).toLocaleString()} already in the cache)`)
  for (let i = 0; i < pending.length; i += BATCH) {
    const names = pending.slice(i, i + BATCH)
    try {
      execFileSync('unzip', ['-o', '-q', zipPath, ...names, '-d', MEMBERS_DIR], { stdio: 'ignore' })
    } catch {
      // unzip exits 11 when some names are missing (it still extracts the rest);
      // bsdtar (Windows 10+'s tar.exe) is the fallback where unzip is absent.
      try { execFileSync('tar', ['-xf', zipPath, '-C', MEMBERS_DIR, ...names], { stdio: 'ignore' }) } catch { /* missing members counted below */ }
    }
    if ((i / BATCH) % 5 === 4) console.log(`  …${Math.min(i + BATCH, pending.length).toLocaleString()} / ${pending.length.toLocaleString()}`)
  }
}

async function main(): Promise<number> {
  let ciks: Set<number>
  try {
    ciks = await fetchListedCiks()
  } catch (err) {
    if (isNetworkError(err)) { console.error(`INCONCLUSIVE: the SEC could not be reached (${err}). Nothing about the data is known.`); return 2 }
    throw err
  }
  console.log(`${ciks.size.toLocaleString()} NYSE/Nasdaq-listed companies on the SEC's list`)

  let zipPath: string
  try {
    zipPath = await ensureZip()
  } catch (err) {
    if (isNetworkError(err)) { console.error(`INCONCLUSIVE: the bulk data could not be downloaded (${err}).`); return 2 }
    throw err
  }

  const sorted = [...ciks].sort((a, b) => a - b)
  extractMembers(zipPath, sorted)

  const byCik: Record<string, number> = {}
  const titles: Record<string, string> = {}
  let missing = 0
  let noSic = 0
  for (const cik of sorted) {
    const file = path.join(MEMBERS_DIR, memberName(cik))
    if (!existsSync(file)) { missing++; continue }
    let parsed: { sic?: unknown; sicDescription?: unknown }
    try { parsed = JSON.parse(readFileSync(file, 'utf8')) } catch { missing++; continue }
    const sic = Number(parsed.sic)
    if (!Number.isInteger(sic) || sic <= 0) { noSic++; continue }
    byCik[String(cik)] = sic
    const title = typeof parsed.sicDescription === 'string' ? parsed.sicDescription.trim() : ''
    if (title && !titles[String(sic)]) titles[String(sic)] = title
  }

  const builtOn = new Date().toISOString().slice(0, 10)
  const out = {
    builtOn,
    source: 'SEC EDGAR bulk submissions data (each registrant’s industry code and its SEC title), joined to the SEC’s list of listed companies',
    listedCiks: sorted.length,
    withSic: Object.keys(byCik).length,
    titles,
    byCik,
  }
  writeFileSync(OUT_PATH, JSON.stringify(out))
  console.log(`\nWrote ${OUT_PATH}`)
  console.log(`  ${out.withSic.toLocaleString()} of ${out.listedCiks.toLocaleString()} listed companies carry an industry code`)
  console.log(`  ${noSic.toLocaleString()} records carry none (they read 'other'); ${missing.toLocaleString()} not in the archive`)

  // The curated check: the hand-assigned sectors are the ground truth the code
  // grouping is measured against, and the named divergences are pinned by
  // sicSectors.test.ts — a new one here means the map or the list must move.
  const res = await fetch(EXCHANGE_FILE_URL, { headers: EDGAR_HEADERS })
  const rows = parseExchangeFile(await res.json()) ?? []
  const cikByTicker = new Map<string, number>()
  for (const r of rows) { const t = normalizeTicker(r.ticker); if (!cikByTicker.has(t)) cikByTicker.set(t, r.cik) }
  let agree = 0
  const diverging: string[] = []
  for (const e of EQUITY_CATALOG) {
    const cik = cikByTicker.get(e.symbol)
    const sic = cik != null ? byCik[String(cik)] : undefined
    if (sic == null) { diverging.push(`${e.symbol}: no industry code on its record`); continue }
    if (sectorForSic(sic) === e.sector) agree++
    else diverging.push(`${e.symbol}: sic ${sic} groups as ${sectorForSic(sic)}, hand-assigned ${e.sector}${SIC_SECTOR_DIVERGENCES[e.symbol] === sic ? ' (named in SIC_SECTOR_DIVERGENCES)' : ' ⚠ NOT NAMED'}`)
  }
  console.log(`\nCurated check: ${agree} of ${EQUITY_CATALOG.length} hand-assigned sectors agree with the code grouping`)
  for (const d of diverging) console.log(`  ${d}`)
  return 0
}

main().then((code) => process.exit(code)).catch((err) => { console.error(err); process.exit(1) })
