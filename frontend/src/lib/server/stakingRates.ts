import type { GapReasonId } from '@/lib/data/dataGaps'

// ─── Staking rates: ONE collector, two surfaces ──────────────────────────────
//
// Lived in app/live-data/staking-rates/route.ts until 2026-09-18. It moved here
// because /api/v1/staking/opportunities had grown its OWN copy of this job —
// three upstreams instead of seven, its own hand-derived offsets, its own
// fallback table — and the copy was broken in ways the original was not:
//
//   • its Lido parse multiplied an already-percentage value by 100, got 231.6,
//     failed its own `apr < 30` sanity bound and silently dropped the reading;
//   • since the four exchange keys derive only `if (rates.lido_eth)`, that one
//     failure took rocketpool/coinbase/kraken/binance down with it;
//   • its Jito endpoint (/api/v1/apy) is a 404 — the live one is
//     /api/v1/stake_pool_stats.
//
// Result, measured 2026-09-18: the PUBLIC api served catalog estimates for 6 of
// 7 checked keys while the UI showed live readings — including jito_sol 7.5,
// the exact figure T-397 had corrected to 4.86 in the table below. It fell back
// to `asset.staticApr` in stakingProviders.ts, a second fallback table nobody
// refreshes.
//
// Two implementations of "fetch live, fall back with disclosure" will drift,
// and these did. There is now one, and both surfaces read it.
export interface StakingRatesResponse {
  ok: boolean
  rates: Partial<Record<string, number>>  // provider key → APR %
  sources: Partial<Record<string, 'live' | 'estimate'>>
  /**
   * Per-upstream outcome, keyed by upstream name. Every leg below deliberately
   * swallows its own failure and keeps the static fallback — right for the DATA,
   * since one dead endpoint must not 500 the route — but it left the route
   * undiagnosable: a run reporting "4 of 51 live" cannot distinguish one dead
   * endpoint from seventeen, and the owner has no way in from the outside.
   * This says which upstream failed and how.
   */
  upstreams: Record<string, string>
  /**
   * Which FALLBACK values rest on a measured reading and which do not. A
   * fallback is what publishes when an upstream fails, so a surface showing an
   * `estimate` rate needs to be able to say whether that estimate was ever
   * checked — 24 of them never have been.
   */
  fallbackProvenance: {
    measuredOn: string
    measuredKeys: number
    unmeasuredKeys: number
    /**
     * Each key whose figure in this response is the backup table's own, served or withheld:
     * the date it was measured, or null for one never measured (T-465). A key read live, or
     * worked out from a live reading this request, is absent. Without this a page could tell
     * a backup figure from a live one but not how old it was, and dated every one by the
     * staking catalog's compile date, which is not where these figures come from.
     */
    byKey: Partial<Record<string, string | null>>
  }
  /**
   * WHY each non-live key is not live, keyed the same way as `sources`.
   *
   * `sources[key] === 'estimate'` says a figure is not a reading; it cannot say
   * whether nothing on earth publishes it, whether a working source just failed,
   * or whether it is an offset we compute on purpose. Those have opposite
   * responses, and only this route knows which upstream was responsible — so the
   * reason is declared here rather than re-derived in the UI, the same reasoning
   * that put `upstreams` here in #157.
   *
   * Live keys are absent from this map, not present with a null.
   */
  gaps: Partial<Record<string, GapReasonId>>
  updatedAt: string
}

// ─── Static fallback APRs ────────────────────────────────────────────────────
// These are shown any time a live fetch fails or times out.
// Keys must match the liveAprKey values used in stakingProviders.ts.
//
// ⚠ THIS TABLE IS HALF MEASURED AND HALF LEGACY, AND THE TWO HALVES DO NOT
//   CARRY THE SAME WEIGHT. Check FALLBACK_MEASURED before trusting a number.
//
//   The keys in FALLBACK_MEASURED are set from a live reading of this route on
//   the owner's machine — first on 2026-09-09 (27 of 51 then), refreshed since
//   with `npm run staking:refresh-fallbacks`, which writes only a whole reading.
//   FALLBACK_MEASURED_ON dates them. Since 2026-11-05 a weekly scheduled cloud
//   session takes that reading (`-- --direct --write`, no app running) and opens
//   a pull request for the owner to merge (D186).
//
//   The rest are undated estimates. Most have no upstream and were never
//   measured: the original hand-written figures, of unknown vintage.
//   FALLBACK_MEASURED_ON deliberately does NOT date them: re-verifying some rows
//   does not refresh the others, and stamping the whole table with one fresh
//   date is the staleness lie the provenance convention exists to prevent.
//
//   Two were measured and are no longer (D175, 2026-10-27): swell_eth (0.64) and
//   stader_matic (3.45), last read live on 2026-10-17. Since then DefiLlama's
//   pools for them give no usable rate (Swell's rswETH reads 7,530%, Stader's
//   MaticX 0; D169 refuses both), so no refresh could include them, and keeping
//   them would block every refresh of the other 22. They stay as undated
//   estimates, never withheld by the 14-day clock. Put a key back when its
//   source reads again and a refresh measures it.
//
//   One more left on 2026-11-05 (D187): ankr_avax. Its DefiLlama pool (ANKRAVAX
//   on Avalanche, about $120,000 staked) read 0.21% on 2026-10-27, 9.98% on
//   2026-11-03 and 11.04% on 2026-11-05: a pool that small swings too far for its
//   reading to be stored as a measured backup. It keeps its last measured value
//   as an undated estimate, and the page still shows DefiLlama's live reading
//   whenever it answers (LLAMA_MAP keeps the key).
//
//   And one more on 2026-12-22 (D255): ankr_bnb. Its DefiLlama pool (ANKRBNB on
//   BSC) no longer matches anything — the route reads `no match` for it — so no
//   refresh could measure it, and keeping it in the measured list blocked every
//   refresh of the other 20 (the exact bind D175 describes). It keeps its last
//   measured value (0.57, read 2026-12-07) as an undated estimate, never
//   withheld by the 14-day clock, and LLAMA_MAP keeps the key so a live reading
//   returns the moment DefiLlama carries the pool again; a refresh that measures
//   it then puts it back in the list.
//
//   WHAT THE 2026-09-09 PASS FOUND, and why this was worth doing: 22 of the 27
//   were off by ≥25%, and every one of them was OVERSTATED —
//
//     lombard_btc    3.2  → 0.17   (−95%)
//     swell_eth      4.2  → 0.64   (−85%)
//     ankr_bnb       5.5  → 1.16   (−79%)
//     puffer_eth     4.0  → 0.92   (−77%)
//     stride_tia    16.0  → 4.52   (−72%)
//     bifrost_dot   12.0  → 3.34   (−72%)
//
//   A one-directional error in 22 of 22 is not scatter. The table was written
//   when staking yields were far higher and never revisited. A fallback is
//   precisely what publishes when an upstream fails, so the app was quoting
//   yields up to 20× the real rate at the exact moment it had no source for
//   them — on a percentage a user acts on.
//
//   ⚠ Each measured value is a SINGLE point-in-time reading, not a
//     multi-source verification, and staking APRs move daily. That is a real
//     limit of this refresh, recorded rather than glossed: a dated single
//     reading still beats an undated estimate that is provably 95% high.
//
//   WHAT THE 2026-09-18 REFRESH FOUND (T-397), and it is a finding about the
//   TABLE rather than about any one row: NINE DAYS of drift moved 19 of the 27
//   at all, and 3 of them by ≥25% —
//
//     puffer_eth    0.92 → 2.15   (+134%)
//     lombard_btc   0.17 → 0.29    (+71%)
//     ankr_eth      2.45 → 0.92    (−62%)
//
//   Unlike the 2026-09-09 pass, this one is NOT one-directional — 8 rose, 11
//   fell, 8 did not move at 2dp. That is the difference between correcting a
//   table that was wrong and re-reading one that is merely old, and it is the
//   better news of the two: the 09-09 corrections held, and what is left is
//   ordinary market movement.
//
//   The number worth carrying forward is the RATE: a ±134% move in nine days
//   means a measured fallback is a perishable good, and the staleness that
//   matters is measured in weeks, not quarters. Anything that reads this table
//   should prefer `sources[key] === 'live'` and treat a fallback as an
//   order-of-magnitude answer, which is what the UI's own disclosure says.
const FALLBACK: Record<string, number> = {
  // ETH liquid staking
  lido_eth:        2.33,
  rocketpool_eth:  2.09,
  ankr_eth:        0.36,
  coinbase_eth:    3.2,
  kraken_eth:      3.5,
  binance_eth:     3.1,

  // Solana
  marinade_sol:    5.72,
  jito_sol:        4.85,
  native_sol:      6.5,   // generic Solana native staking

  // Cosmos / ATOM. stride_atom, stride_inj and stride_tia went 2026-10-14: Stride is
  // winding down and its liquid staking is closed (v35, 2026-10-06), so there is no
  // rate to publish; the catalog marks Stride defunct.
  native_atom:     13.0,  // Cosmos Hub baseline (~13%)
  osmo_native:     9.0,   // Osmosis

  // Polkadot / Kusama
  native_dot:      12.0,
  native_ksm:      15.0,

  // Cardano
  native_ada:       4.5,

  // Avalanche
  native_avax:      7.5,

  // BNB Chain
  native_bnb:       5.0,

  // MATIC / Polygon
  native_matic:     4.5,
  lido_matic:       4.0,  // Lido stMATIC

  // TRON
  native_trx:       4.5,

  // Bitcoin yield (Babylon restaking baseline)
  babylon_btc:      3.5,

  // CRO (Crypto.com)
  native_cro:      10.0,

  // Injective
  native_inj:      7.33,

  // Celestia
  native_tia:      17.0,

  // NEAR Protocol
  native_near:     10.0,
  metapool_near:    9.5,

  // ── Liquid-staking / restaking protocols (live via DeFiLlama Yields) ────────
  // ETH LSTs & restaking
  frax_eth:         2.85,
  stakewise_eth:    2.43,
  stader_eth:       2.13,
  swell_eth:        0.64,
  renzo_eth:        2.83,
  kelp_eth:         3.05,
  puffer_eth:       2.51,
  origin_eth:       2.65,
  bedrock_eth:      2.63,
  etherfi_eth:      2.8,
  // Solana LSTs
  sanctum_sol:      5.51,
  ankr_sol:         6.2,
  // Avalanche LSTs
  benqi_avax:       2.72,
  ankr_avax:        0.21,
  // Polygon / BNB LSTs
  stader_matic:     3.45,
  stader_bnb:       5.0,
  ankr_bnb:         0.57,
  // Cosmos LSTs. pstake_atom, pstake_bnb and quicksilver_atom went 2026-11-01 (D178):
  // pSTAKE closed its liquid staking after 2025-12-31 and Quicksilver was exploited and
  // wound down in June 2026, so there is no rate to publish; the catalog marks both defunct.
  // Polkadot / Kusama LSTs
  bifrost_dot:     2.97,
  bifrost_ksm:     11.54,
  // Bitcoin LST
  lombard_btc:      1.99,
}

/** When the FALLBACK_MEASURED keys were read from live upstreams. */
const FALLBACK_MEASURED_ON = '2026-12-22'

/**
 * How long a measured reading stays worth publishing. Owner decision 2026-09-18.
 *
 * Chosen from measurement, not taste. Two readings nine days apart (2026-09-09
 * and 2026-09-18, 27 keys) put 74% within ±10% and 89% within ±25%, with three
 * keys past 25% — one at +134%. Fourteen days is about one more of those periods:
 * enough slack to not demand weekly upkeep, short enough that a second period
 * cannot compound before the value is withheld.
 *
 * ⚠ This bounds ONLY the keys in FALLBACK_MEASURED. The rest are undated
 * figures with no source the app can read; gating them on a date they have
 * never had would blank every wallet and network row they back (24 rows of the
 * staking page on 2026-11-11) to solve a problem they do not have. Owner, 2026-11-11 (D224): they stay, and every surface says each
 * has no measured date (`fallbackProvenance.byKey` gives it null), rather than
 * dating them by the staking catalog's compile date, which is not theirs. A key
 * gets a date by joining FALLBACK_MEASURED once a refresh reads it.
 *
 * ⚠ It also bites ONLY when an upstream has failed. With all 7 upstreams live,
 * as on both measurement days, no fallback is served and this changes nothing.
 * It is a floor under the worst case — an outage on top of a neglected table —
 * which is the exact combination that published yields up to 20× real in the
 * 2026-09-09 finding.
 */
export const FALLBACK_STALE_AFTER_DAYS = 14

/** True when `key`'s stored reading is measured but older than the window. */
function expiredMeasurement(key: string, now: Date = new Date()): boolean {
  if (!FALLBACK_MEASURED.has(key)) return false
  const measured = Date.parse(`${FALLBACK_MEASURED_ON}T00:00:00Z`)
  if (Number.isNaN(measured)) return false
  return now.getTime() - measured > FALLBACK_STALE_AFTER_DAYS * 86_400_000
}

/**
 * Exactly which keys FALLBACK_MEASURED_ON covers — every other key in FALLBACK
 * is an undated legacy estimate. Kept as an explicit list rather than derived
 * at runtime from `sources`, because "was this number ever checked by a human
 * against a real upstream" is a fact about the TABLE, not about whether today's
 * fetch happened to succeed.
 *
 * `stakingFallbackProvenance.test.ts` fails if a key here is absent from
 * FALLBACK, so the two cannot drift apart in a later edit.
 */
const FALLBACK_MEASURED: ReadonlySet<string> = new Set([
  // ankr_avax left on 2026-11-05 (D187) and ankr_bnb on 2026-12-22 (D255);
  // see the table's header.
  'ankr_eth', 'bedrock_eth', 'benqi_avax',
  'bifrost_dot', 'bifrost_ksm', 'etherfi_eth', 'frax_eth', 'jito_sol',
  'kelp_eth', 'lido_eth', 'lombard_btc', 'marinade_sol', 'native_inj',
  'origin_eth', 'puffer_eth', 'renzo_eth', 'rocketpool_eth', 'sanctum_sol',
  'stader_eth', 'stakewise_eth',
])

/**
 * Why a key cannot be live, where the answer is a property of the KEY rather than
 * of today's fetch.
 *
 * Every entry below is a first-hand finding already recorded elsewhere in this
 * file or in docs/audits/live-data-audit-2026-09-09.md — this map only makes those
 * findings reachable by the UI, so a reader hovering an `est` chip gets the actual
 * reason instead of "static estimate".
 *
 * A key absent from this map and not live is reported as `upstream-failed`: it HAS
 * an upstream that is meant to make it live, so a miss is a fault worth chasing.
 * That default is the useful direction to be wrong in — it over-reports work
 * rather than silently writing a regression off as a known limitation.
 */
const GAP_BY_KEY: Record<string, GapReasonId> = {
  // ── Offsets and averages we compute on purpose (never live, by design) ──
  //    Only Lido's number is a reading; these are arithmetic on it.
  coinbase_eth:     'derived-estimate',
  kraken_eth:       'derived-estimate',
  binance_eth:      'derived-estimate',
  native_sol:       'derived-estimate',
  // ⚠ These four are worked out only when their anchor answered. When it did not, the figure
  //   served is the backup table's own, and the route reports `upstream-failed` instead
  //   (T-465): "calculated from a related live reading" would be false of it.
  // native_matic was listed here too until 2026-11-11, but nothing works it out: its anchor,
  // Lido's stMATIC, has had no source since 2026-09-09 (lido_matic below). It is the backup
  // table's figure every time, so it says so.
  native_matic:     'no-upstream',

  // ── Upstream removed 2026-09-09 because it carries no rate AT ALL ──
  //    Not "the field moved": these hosts were probed and answer without a yield,
  //    or no longer resolve. Chasing them again is wasted work.
  native_atom:      'no-upstream',   // api-cosmoshub-ia.cosmostation.io — DNS gone
  osmo_native:      'no-upstream',   // api-osmosis.cosmostation.io — DNS gone
  native_tia:       'no-upstream',   // api-celestia-ia.cosmostation.io — DNS gone
  native_ada:       'no-upstream',   // js.adapools.org — NXDOMAIN
  native_bnb:       'no-upstream',   // api.binance.org staking path retired (404)
  native_trx:       'no-upstream',   // tronscanapi staking-info path gone
  lido_matic:       'no-upstream',   // polygon.lido.fi serves a marketing page
  native_near:      'no-upstream',   // nearblocks /stats carries no yield field
  metapool_near:    'no-upstream',   // DeFiLlama lists meta-pool-eth only
  ankr_sol:         'no-upstream',   // Ankr has no Solana product in the pool set
  stader_bnb:       'no-upstream',   // Stader lists ETHX/MATICX only

  // ── Source exists but now requires a key, which is a policy decision ──
  native_dot:       'needs-api-key', // polkadot.webapi.subscan.io — 403, keyed
  native_ksm:       'needs-api-key', // kusama.webapi.subscan.io — 403, keyed

  // ── Never had a feed; hand-maintained reference, dated by the catalog ──
  native_avax:      'curated-estimate',
  native_cro:       'curated-estimate',
  babylon_btc:      'curated-estimate',
}

// ─── DeFiLlama Yields mapping ────────────────────────────────────────────────
// Maps our internal rate key → the receipt-token symbol(s) DeFiLlama lists for
// that liquid-staking/restaking pool. Matching is by exact symbol (single-asset
// staking pools are just the ticker, e.g. "STETH"; LP pools are "STETH-ETH" and
// are excluded by the exact match), disambiguated by chain + highest TVL. This
// avoids hardcoding DeFiLlama's pool UUIDs, which churn.
// ── Six keys removed 2026-09-09, on a single `npm run llama-symbols` run
//    against DeFiLlama's full 17,193-pool set (owner machine). Every one is a
//    REMOVAL, not a rename — the probe's three lenses agreed each time, and no
//    corrected symbol exists to swap in:
//
//      ankr_sol          Ankr IS in the set with five products (ANKRETH,
//                        ANKRFLOWEVM, ANKRBNB, ANKRAVAX, ANKRMATIC) — Solana is
//                        simply not among them any more.
//      stader_bnb        Stader is present with ETHX and MATICX only; no BNBX.
//      pstake_bnb        pSTAKE is absent from the dataset entirely.
//      pstake_atom       ditto.
//      quicksilver_atom  Quicksilver is absent from the dataset entirely.
//      metapool_near     Meta Pool appears only as meta-pool-eth (MPETH, SPETH);
//                        no NEAR product. Same conclusion the native NEAR rung
//                        reached separately — see the removal note below.
//
//    ⚠ THE NEAR MISSES ARE NOT LP PAIRS. The probe's "similar symbol" lens
//    surfaced `BNBX-WBNB` (thena-fusion) and `STKATOM-WETH` (sushiswap), and
//    neither is a staking yield: an LP APY blends trading fees and incentives
//    and carries impermanent-loss exposure, so publishing one under "staking
//    APR" would be a category error, not an approximation. The matcher below
//    compares symbols EXACTLY, so it cannot drift into one by accident — but a
//    maintainer reading the probe output might paste one in, which is why this
//    is written down rather than left to the matcher.
//
//    All six keep the static fallback they were already serving (STATIC_RATES
//    above), so nothing regresses; the route just stops asking for six pools
//    that cannot answer, and `defillama-yields` stops reporting a permanent
//    partial that no fix could close.
//
//    Not acted on, but seen: ANKRMATIC (Polygon, ~2.4%) and MPETH/SPETH
//    (meta-pool-eth) are live pools with no key here. Adding them means new
//    keys in STATIC_RATES and on the staking page, which is a feature, not
//    this cleanup.
const LLAMA_MAP: { key: string; symbols: string[]; chain?: string }[] = [
  // ETH liquid staking / restaking
  { key: 'frax_eth',        symbols: ['SFRXETH'],          chain: 'Ethereum' },
  { key: 'stakewise_eth',   symbols: ['OSETH'],            chain: 'Ethereum' },
  { key: 'stader_eth',      symbols: ['ETHX'],             chain: 'Ethereum' },
  { key: 'swell_eth',       symbols: ['RSWETH', 'SWETH'],  chain: 'Ethereum' },
  { key: 'renzo_eth',       symbols: ['EZETH'],            chain: 'Ethereum' },
  { key: 'kelp_eth',        symbols: ['RSETH'],            chain: 'Ethereum' },
  { key: 'puffer_eth',      symbols: ['PUFETH'],           chain: 'Ethereum' },
  { key: 'origin_eth',      symbols: ['OETH'],             chain: 'Ethereum' },
  { key: 'bedrock_eth',     symbols: ['UNIETH'],           chain: 'Ethereum' },
  { key: 'etherfi_eth',     symbols: ['WEETH', 'EETH'],    chain: 'Ethereum' },
  { key: 'ankr_eth',        symbols: ['ANKRETH'],          chain: 'Ethereum' },
  // Solana
  { key: 'sanctum_sol',     symbols: ['INF'],              chain: 'Solana' },
  // Avalanche
  { key: 'benqi_avax',      symbols: ['SAVAX'],            chain: 'Avalanche' },
  { key: 'ankr_avax',       symbols: ['ANKRAVAX'],         chain: 'Avalanche' },
  // Polygon
  { key: 'stader_matic',    symbols: ['MATICX'],           chain: 'Polygon' },
  // BNB Chain
  { key: 'ankr_bnb',        symbols: ['ANKRBNB'],          chain: 'BSC' },
  // Cosmos LSTs (chain left open — symbol is distinctive and the chain label varies)
  // Polkadot / Kusama LSTs
  { key: 'bifrost_dot',     symbols: ['VDOT'] },
  { key: 'bifrost_ksm',     symbols: ['VKSM'] },
  // Bitcoin LST
  { key: 'lombard_btc',     symbols: ['LBTC'],             chain: 'Ethereum' },
  // NEAR (Meta Pool) — upgrades the metapool_near fallback to a live reading
]

// ─── Helpers ─────────────────────────────────────────────────────────────────

/**
 * A reading worth publishing as a rate: above zero and no higher than `hi`, else null,
 * and null keeps the key on its fallback like any other miss.
 *
 * Zero is refused, not just negatives (2026-10-25). It replaced `clamp(v, 0, hi)`, which let
 * a 0 through, so a source that had gone quiet published "live 0%": DefiLlama's MaticX pool
 * read 0 from 2026-10-20 with $2.6M still in it, and LBTC did the same on 2026-09-24. The
 * fallback refresh already called a live 0 "no rate" (stakingFallbackRefresh.mjs); the page
 * now agrees with it. A protocol that really stops paying goes to its gap reason the same way.
 */
export function usableRate(v: number, hi: number): number | null {
  return Number.isFinite(v) && v > 0 && v <= hi ? v : null
}
function round2(v: number) { return Math.round(v * 100) / 100 }

/** Extract a number from various API shapes (decimal or percent, object or primitive) */
function extractNumber(data: unknown, ...paths: string[]): number | null {
  let v: unknown = data
  for (const p of paths) v = (v as Record<string, unknown>)?.[p]
  if (v == null) return null
  const n = typeof v === 'string' ? parseFloat(v) : Number(v)
  return isNaN(n) ? null : n
}

/** Normalise a rate: if < 1 assume decimal (0.038 → 3.8), else assume percent */
function normPct(raw: number): number { return raw < 1 ? raw * 100 : raw }

export interface LlamaPool { symbol?: string; chain?: string; apy?: number | null; apyBase?: number | null; tvlUsd?: number }

/**
 * DefiLlama's pools → rates for the keys in `map`. Per key: the exact symbol, narrowed to the
 * named chain when that chain has hits, then the pool with the most deposits; its base APY,
 * else its total APY. `refused` holds each key whose pool was found but whose reading was not
 * a usable rate (`usableRate`, above 0 and at most 40%), with what it read, so the upstream
 * line can tell "the symbol matched nothing" from "the pool read 0" or "read 7530".
 */
export function matchLlamaPools(pools: LlamaPool[], map = LLAMA_MAP): {
  rates: Record<string, number>
  refused: Record<string, number | null>
} {
  const rates: Record<string, number> = {}
  const refused: Record<string, number | null> = {}
  for (const m of map) {
    let cands: LlamaPool[] = []
    for (const sym of m.symbols) {
      cands = pools.filter(p => (p.symbol || '').toUpperCase() === sym)
      if (m.chain) {
        const byChain = cands.filter(p => p.chain === m.chain)
        if (byChain.length) cands = byChain
      }
      if (cands.length) break
    }
    if (!cands.length) continue
    const best = [...cands].sort((a, b) => (b.tvlUsd || 0) - (a.tvlUsd || 0))[0]
    // Prefer base staking yield; fall back to total APY when base is absent/zero.
    const raw = (typeof best.apyBase === 'number' && best.apyBase > 0) ? best.apyBase : best.apy
    const pct = typeof raw === 'number' ? usableRate(raw, 40) : null
    if (pct != null) rates[m.key] = round2(pct)
    else refused[m.key] = typeof raw === 'number' ? round2(raw) : null
  }
  return { rates, refused }
}

// ─── Handler ─────────────────────────────────────────────────────────────────

export async function collectStakingRates(): Promise<StakingRatesResponse> {
  const rates  = { ...FALLBACK } as Record<string, number>
  const sources = Object.fromEntries(Object.keys(FALLBACK).map(k => [k, 'estimate'])) as Record<string, 'live' | 'estimate'>
  // Keys whose figure this request was worked out from a live reading rather than taken from
  // the table. Without it a derived figure and the table's own one look alike: both are
  // 'estimate', and only the second has the table's date, or lack of one (T-465).
  const derived = new Set<string>()

  // Run all external fetches in parallel with a 6-second timeout each
  const T = 6_000
  function timedFetch(url: string, opts?: RequestInit) {
    const c = new AbortController()
    const id = setTimeout(() => c.abort(), T)
    return fetch(url, { ...opts, signal: c.signal, next: { revalidate: 300 } })
      .finally(() => clearTimeout(id))
  }

  const [
    lidoRes,
    rocketRes,
    marinadeRes,
    jitoRes,
    injRes,
    llamaRes,
  ] = await Promise.allSettled([
    // 1. Lido stETH 7-day APR SMA
    timedFetch('https://eth-api.lido.fi/v1/protocol/steth/apr/sma', { headers: { Accept: 'application/json' } }),
    // 2. Rocket Pool rETH APR (from Rocket Pool API)
    timedFetch('https://api.rocketpool.net/api/apr', { headers: { Accept: 'application/json' } }),
    // 3. Marinade mSOL 1-year APY
    timedFetch('https://api.marinade.finance/msol/apy/1y', { headers: { Accept: 'application/json' } }),
    // 4. Jito jitoSOL APY.
    // The old /api/v1/apy endpoint now 404s, which silently pinned jitoSOL to
    // the 7.5% static estimate while the docs still advertised it as live — and
    // the estimate was ~41% above the real rate. /api/v1/stake_pool_stats is the
    // current endpoint; it returns a time series where `apy` is an array of
    // { data, date } and `data` is a FRACTION (0.0532 = 5.32%).
    timedFetch('https://kobe.mainnet.jito.network/api/v1/stake_pool_stats', { headers: { Accept: 'application/json' } }),
    // 5. Stride — RUNG DROPPED 2026-10-14. edge.stride.zone returned NXDOMAIN from three
    //    resolvers (docs/audits/live-data-audit-2026-10-14.md), and Stride is winding down:
    //    its v35 release (2026-10-06) "freezes liquid staking", and its app says liquid
    //    staking and new redemptions are closed (governance Proposal #286). Nothing to read.
    // ── Nine rungs removed 2026-09-09, each on first-hand evidence from a
    //    sequential owner-machine probe (`npm run staking-upstreams`; results in
    //    docs/audits/live-data-audit-2026-09-09.md). Every coin below keeps its
    //    static fallback, which is what it was already serving — these fetches
    //    produced nothing but latency.
    //
    //    DNS failure, no address at all (the three Cosmostation LCDs went
    //    together, so the pattern is gone rather than one host):
    //      api-cosmoshub-ia.cosmostation.io   native_atom   ~10.7s to fail
    //      api-osmosis.cosmostation.io        osmo_native   ~10.6s
    //      api-celestia-ia.cosmostation.io    native_tia    ~10.2s
    //      js.adapools.org                    native_ada    fast NXDOMAIN
    //
    //    ⚠ Those four are why the route was returning 4 of 51 live. Node resolves
    //    DNS on the libuv threadpool (4 threads by default), so four hosts each
    //    hanging ~10s occupied every thread for longer than the whole 6s budget —
    //    and the upstreams queued behind them aborted without a socket ever
    //    opening. That is the array-order failure the 2026-09-09 audit recorded:
    //    positions 1-5 answered, 6-17 "timed out". Removing dead hosts IS the
    //    fix for the cascade; there was never anything wrong with the twelve.
    //
    //    Now requires an API key — the endpoint answers 403 with that in the body
    //    ("If you want to use a program to access the API, see support.subscan.io"):
    //      polkadot.webapi.subscan.io         native_dot
    //      kusama.webapi.subscan.io           native_ksm
    //    Restoring these means adding a keyed provider, which is a policy
    //    decision, not a URL swap. Deliberately left out rather than left failing.
    //
    //    HTTP 404 — path or product retired:
    //      api.binance.org/v1/staking/asset   native_bnb   (BNB Beacon Chain)
    //      apilist.tronscanapi.com/.../staking-info  native_trx  (host alive,
    //        path gone; no replacement path verified, so not guessed at)
    //
    //    Serving a marketing page, not an API — the body is Lido's HTML site:
    //      polygon.lido.fi/api/stats          lido_matic
    //
    //    (11 was Avalanche, removed earlier: api.avax.network/ext/info returns a
    //    node version, never an APY.)
    // 15. Injective inflation (Cosmos LCD). The host is the one Injective's docs list as its
    //     public mainnet LCD (docs.injective.network/infra/public-endpoints). This called
    //     lcd.injective.network, which the docs do not list, until 2026-10-14: it answered 502
    //     or timed out all that day while sentry.lcd.injective.network served the same path in
    //     under a second (D113).
    timedFetch('https://sentry.lcd.injective.network/cosmos/mint/v1beta1/inflation', { headers: { Accept: 'application/json' } }),
    // (16 was Celestia — removed with the other Cosmostation LCDs above.)
    // (17 was NEAR — removed 2026-09-09. api.nearblocks.io/v1/stats answers HTTP
    //  200 and is perfectly healthy, but the whole response is NETWORK stats:
    //  supply, price, block time, nodes, txns, tps — 17 fields, not one of them a
    //  staking yield. So this was never a stale parse path to repair; the endpoint
    //  does not carry the number. (The old expression could not have worked in any
    //  case: `stats` is an ARRAY, so `d.stats.staking_return` is always undefined.)
    //  Nor is it derivable from what IS there — NEAR's APY needs the total staked,
    //  and the response gives only total and circulating supply. native_near keeps
    //  its static fallback. Full body in docs/audits/live-data-audit-2026-09-09.md.)
    // 18. DeFiLlama Yields — live APY for liquid-staking & restaking protocols (keyless)
    timedFetch('https://yields.llama.fi/pools', { headers: { Accept: 'application/json' } }),
  ])

  // ── 1. Lido stETH ──────────────────────────────────────────────────────────
  if (lidoRes.status === 'fulfilled' && lidoRes.value.ok) {
    try {
      const d = await lidoRes.value.json()
      const raw = parseFloat(d?.data?.aprs?.[0]?.apr ?? d?.data?.smaApr ?? '')
      const pct = usableRate(raw < 1 ? raw * 100 : raw, 15)
      if (pct != null) {
        rates.lido_eth = round2(pct)
        rates.ankr_eth = round2(pct + 0.1)
        rates.coinbase_eth = round2(pct - 0.5)
        rates.kraken_eth   = round2(pct - 0.2)
        rates.binance_eth  = round2(pct - 0.6)
        // Only Lido's number is a live reading — the others are derived offsets
        sources.lido_eth = 'live'
        for (const k of ['ankr_eth','coinbase_eth','kraken_eth','binance_eth']) { sources[k] = 'estimate'; derived.add(k) }
      }
    } catch { /* keep fallback */ }
  }

  // ── 2. Rocket Pool rETH ────────────────────────────────────────────────────
  if (rocketRes.status === 'fulfilled' && rocketRes.value.ok) {
    try {
      const d = await rocketRes.value.json()
      // RP API returns { yearlyAPR: "3.54" } or { currentAPR: number }
      const raw = parseFloat(d?.yearlyAPR ?? d?.currentAPR ?? d?.apr ?? '')
      const pct = usableRate(normPct(raw), 15)
      if (pct != null) { rates.rocketpool_eth = round2(pct); sources.rocketpool_eth = 'live' }
    } catch { /* fallback */ }
  }

  // ── 3. Marinade mSOL ───────────────────────────────────────────────────────
  if (marinadeRes.status === 'fulfilled' && marinadeRes.value.ok) {
    try {
      const d = await marinadeRes.value.json()
      const raw = typeof d === 'number' ? d : extractNumber(d, 'value') ?? extractNumber(d, 'apy')
      if (raw != null) {
        const pct = usableRate(normPct(raw), 25)
        if (pct != null) { rates.marinade_sol = round2(pct); sources.marinade_sol = 'live' }
      }
    } catch { /* fallback */ }
  }

  // ── 4. Jito jitoSOL ────────────────────────────────────────────────────────
  if (jitoRes.status === 'fulfilled' && jitoRes.value.ok) {
    try {
      const d = await jitoRes.value.json()
      // stake_pool_stats shape: { apy: [{ data: 0.0532, date: '…' }, …] } —
      // take the most recent sample. Older/simpler shapes are still accepted so
      // this keeps working if the endpoint reverts to a scalar.
      const series = Array.isArray(d?.apy) ? d.apy : null
      const latest = series?.length ? series[series.length - 1] : null
      const raw = typeof latest?.data === 'number'
        ? latest.data
        : typeof d === 'number' ? d : extractNumber(d, 'value') ?? extractNumber(d, 'apy')
      if (raw != null) {
        const pct = usableRate(normPct(raw), 25)
        if (pct != null) { rates.jito_sol = round2(pct); sources.jito_sol = 'live' }
      }
    } catch { /* fallback */ }
  }

  // If either Solana rate is live, derive native_sol as the average of the live ones only. It
  // averaged both until the code audit of 2026-11-12 (D226), so with one source down it mixed a
  // backup figure into a rate labelled as worked out from a live reading.
  const liveSol = (['marinade_sol', 'jito_sol'] as const).filter((k) => sources[k] === 'live' && rates[k] != null)
  if (liveSol.length > 0) {
    const vals = liveSol.map((k) => rates[k] as number)
    rates.native_sol = round2(vals.reduce((a, b) => a + b, 0) / vals.length)
    sources.native_sol = 'estimate' // derived from liquid-staking APYs, not a native-staking reading
    derived.add('native_sol')
  }

  // ── 5. Stride — dropped 2026-10-14 (see the fetch list): winding down, staking closed.

  // ── 11. Avalanche — no live source; keeps its static fallback ──────────────
  // AVAX staking APY is stable around 7–9%; no reliable public API without a
  // wallet. The api.avax.network probe that used to sit in the fetch list above
  // only ever returned a node version, so it was removed rather than left
  // looking like a live rung that had failed.

  // ── 15. Injective inflation → APR ──────────────────────────────────────────
  if (injRes.status === 'fulfilled' && injRes.value.ok) {
    try {
      const d = await injRes.value.json()
      const raw = parseFloat(d?.inflation ?? '')
      const apr = usableRate(normPct(raw) / 0.60, 40)  // ~60% bonded ratio
      if (apr != null) { rates.native_inj = round2(apr); sources.native_inj = 'live' }
    } catch { /* fallback */ }
  }

  // ── 18. DeFiLlama Yields → liquid-staking / restaking protocol APYs ─────────
  // One keyless fetch covers ~24 protocol rows that otherwise have no live feed.
  // Runs after the protocol-specific blocks above so a DeFiLlama reading upgrades
  // any derived estimate (e.g. ankr_eth, previously offset from Lido) to live.
  const llamaRefused: Record<string, number | null> = {}
  if (llamaRes.status === 'fulfilled' && llamaRes.value.ok) {
    try {
      const d = await llamaRes.value.json()
      const pools: LlamaPool[] = Array.isArray(d?.data) ? d.data : []
      const matched = matchLlamaPools(pools)
      for (const [key, pct] of Object.entries(matched.rates)) { rates[key] = pct; sources[key] = 'live' }
      Object.assign(llamaRefused, matched.refused)
    } catch { /* keep fallbacks */ }
  }

  // ── Bitcoin yield: Babylon native has no live public API; keep fallback ─────
  // babylon_btc is a nascent protocol with variable TVL-based yield; static fallback is accurate

  // ── Upstream diagnostics ───────────────────────────────────────────────────
  // `keys` lists only the keys an upstream is meant to make LIVE — never the
  // ones derived from it by an offset (ankr/coinbase/kraken/binance off Lido,
  // native_sol, native_matic), which are always estimates by design. So an
  // upstream reported as reachable-but-unusable really did fail to produce a
  // reading, rather than merely declining to fabricate neighbours.
  const upstreams = Object.fromEntries(([
    { name: 'lido-eth',           res: lidoRes,     keys: ['lido_eth'] },
    { name: 'rocketpool-eth',     res: rocketRes,   keys: ['rocketpool_eth'] },
    { name: 'marinade-sol',       res: marinadeRes, keys: ['marinade_sol'] },
    { name: 'jito-sol',           res: jitoRes,     keys: ['jito_sol'] },
    { name: 'injective-native',   res: injRes,      keys: ['native_inj'] },
    { name: 'defillama-yields',   res: llamaRes,    keys: LLAMA_MAP.map((m) => m.key) },
  ] as const).map(({ name, res, keys }) => {
    if (res.status === 'rejected') {
      // An aborted fetch is the 6s timeout, not a refusal — distinguishing them
      // is the difference between "this host is slow from here" and "this host
      // is gone", and those have opposite fixes.
      const err: unknown = res.reason
      const name_ = err instanceof Error ? err.name : ''
      if (name_ === 'AbortError' || name_ === 'TimeoutError') return [name, `timeout after ${T / 1000}s`]
      return [name, `unreachable: ${err instanceof Error ? err.message : String(err)}`.slice(0, 120)]
    }
    if (!res.value.ok) return [name, `http ${res.value.status}`]
    const landed = keys.filter((k) => sources[k] === 'live')
    if (landed.length === keys.length) return [name, `live (${landed.length}/${keys.length})`]
    if (landed.length > 0) {
      // Name the misses, not just the count. "partial (19/25)" is the same dead
      // end "4/51 live" was: it says something is wrong without saying what, and
      // for DeFiLlama a miss means a symbol in LLAMA_MAP no longer matches any
      // pool — a one-line map fix, but only once you know which symbol. Capped so
      // a wholesale mismatch cannot flood the line.
      // A key whose pool WAS found but read 0 or out of range is not a symbol problem, and
      // calling it "no match" sent the reader to the map (2026-10-25: swell_eth read 7530,
      // stader_matic read 0). Those are listed apart, with the reading.
      const missed = keys.filter((k) => sources[k] !== 'live')
      const list = (ks: string[], label: (k: string) => string) =>
        ks.slice(0, 8).map(label).join(', ') + (ks.length > 8 ? `, +${ks.length - 8} more` : '')
      const refused = missed.filter((k) => k in llamaRefused)
      const unmatched = missed.filter((k) => !(k in llamaRefused))
      const parts = [
        refused.length ? `no usable rate: ${list(refused, (k) => `${k} read ${llamaRefused[k] ?? 'nothing'}`)}` : '',
        unmatched.length ? `no match: ${list(unmatched, (k) => k)}` : '',
      ].filter(Boolean)
      return [name, `partial (${landed.length}/${keys.length} live; ${parts.join('; ')})`]
    }
    // HTTP 200 whose body the parser could not turn into a rate: a changed
    // response shape or a symbol that no longer matches. This is the failure
    // that used to be indistinguishable from a healthy estimate.
    return [name, `reachable but no usable rate (0/${keys.length})`]
  })) as Record<string, string>

  // ── Why each non-live key is not live ──────────────────────────────────────
  // Built from today's `sources`, so a key that normally has an upstream and
  // missed THIS request reports `upstream-failed` rather than inheriting a
  // permanent excuse. Only keys whose reason is a property of the key itself come
  // from GAP_BY_KEY.
  //
  // `byKey` (T-465) dates every figure taken from the table: its measured date, or null.
  // A figure worked out from a live reading this request is not the table's and is left
  // out, and is never withheld as expired: it is today's. And a key that is worked out only
  // when its anchor answers (GAP_BY_KEY's `derived-estimate`), but whose anchor did not, is
  // serving the table's figure, so it reports the failure rather than "derived".
  const gaps: Partial<Record<string, GapReasonId>> = {}
  const byKey: Partial<Record<string, string | null>> = {}
  for (const key of Object.keys(FALLBACK)) {
    if (sources[key] === 'live') continue
    const fixed = GAP_BY_KEY[key] === 'derived-estimate' ? undefined : GAP_BY_KEY[key]
    if (derived.has(key)) {
      gaps[key] = GAP_BY_KEY[key] === 'derived-estimate' ? 'derived-estimate' : (fixed ?? 'upstream-failed')
      continue
    }
    gaps[key] = expiredMeasurement(key) ? 'estimate-expired' : (fixed ?? 'upstream-failed')
    byKey[key] = FALLBACK_MEASURED.has(key) ? FALLBACK_MEASURED_ON : null
  }

  // An expired reading is withheld, not published. Leaving the number in `rates`
  // and only flagging it in `gaps` would put the decision on every consumer, and
  // the v1 route and the staking page each resolve their own APR — two places to
  // forget. Withheld here, both fall through to their own "no live number" path.
  for (const key of Object.keys(gaps)) {
    if (gaps[key] === 'estimate-expired') delete rates[key]
  }

  return {
    ok: true,
    rates,
    sources,
    upstreams,
    fallbackProvenance: {
      measuredOn: FALLBACK_MEASURED_ON,
      measuredKeys: FALLBACK_MEASURED.size,
      unmeasuredKeys: Object.keys(FALLBACK).length - FALLBACK_MEASURED.size,
      byKey,
    },
    gaps,
    updatedAt: new Date().toISOString(),
  } satisfies StakingRatesResponse
}
