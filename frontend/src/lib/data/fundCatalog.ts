// Central data file for the ETFs & Mutual Funds module.
// Same layer as equityCatalog.ts — pure data, no API calls.
//
// expenseRatioPct is checked against each fund's filings (FUND_FEES_LAST_VERIFIED).
// aumB is a filed figure where the row carries aumAsOf, and approximate otherwise;
// referencePrice and yieldPct are APPROXIMATE reference values (FUND_FIGURES_COMPILED_ON).
// Live NAV/price comes from /live-data/security-quotes; reference values keep pages
// rendering offline. Top holdings are indicative snapshots, not live portfolio data.

import type { SectorId } from './equityCatalog'

// ─── Provenance ───────────────────────────────────────────────────────────────
//
// This table had no provenance machinery while its expense ratios were being
// computed on — by computeFeeDrag() below, by the Portfolio Builder's blended-ER
// and fee-projection math, and by reviewPlan()'s fee-creep check (W4-C7). A
// stale expense ratio there does not look stale: it comes out as a confident
// dollar figure in a 30-year projection.
//
// Dated by when the catalog was compiled AS A WHOLE (the 2026-07-20 build), not
// by its most recent partial edit. The currency and commodity proxy lineups were
// appended on 2026-07-21, but adding 20 rows does not re-verify the other 98 —
// see CLAUDE.md's note on exactly this failure.

//
// FEES SPOT-CHECKED 2026-09-01 — and the date above deliberately did NOT move.
// The expense ratios of the 89 funds that are '40 Act registrants were joined to
// the SEC's Mutual Fund Prospectus Risk/Return Summary data sets (public domain,
// the same licence class as the N-PORT holdings already used here) via the
// series/class CSV. 87 had a structured fee table; 55 matched, 22 were within a
// basis point, and these 10 were corrected to the filed prospectus figure:
//
//   FCNTX 0.39 -> 0.74   VWOB 0.20 -> 0.15   TAN  0.67 -> 0.70
//   IGV   0.41 -> 0.39   AGTHX 0.61 -> 0.59  QQQ  0.20 -> 0.18
//   VWELX 0.26 -> 0.24   VTEB 0.05 -> 0.03   VYM  0.06 -> 0.04
//   VIG   0.06 -> 0.04
//
// FCNTX is the one that mattered: at 0.39 the Fee Drag card understated the
// 30-year cost of holding Contrafund by roughly half.
//
// Why the stamp stays at 2026-07-20 anyway: this checked ONE field on 87 of 126
// rows. AUM, yield, inception, index and holdings were not re-verified on any
// row, and the 37 funds that are not '40 Act registrants (SPY, DIA, the bullion
// and commodity trusts, the CurrencyShares) file no fee table at all, so their
// expense ratios remain exactly as unverified as before. Moving the date would
// make 116 unchecked rows look freshly confirmed — the precise failure the
// paragraph above describes.
//
// ✅ RESOLVED 2026-09-10 — USO is 0.86, not 0.81. The third-party API was right.
//
// This entry read "KNOWN SUSPECT, deliberately NOT changed", on the grounds that
// USO is a commodity pool with no SEC fee table and therefore no primary source
// in hand. The first half is true and the conclusion was not: a commodity pool
// files no *structured* Risk/Return dataset, but it still files a PROSPECTUS,
// and that prospectus carries an ordinary fee table.
//
// From USO's 424B3 filed 2026-04-24 (CIK 1327068, accession 0002071876-26-000128),
// verbatim:
//
//     Annual Fund Operating Expenses
//       Management Fees                          0.45 %
//       Distribution Fees                        None
//       Other Fund Expenses                      0.41 %
//       Total Annual Fund Operating Expenses     0.86 %
//
// 0.45 + 0.41 = 0.86 — the components reconcile, so this is not one stray number.
//
// The lesson is about the ABSENCE of a source rather than the number: "not in the
// dataset we usually read" was treated as "not obtainable", and that reasoning
// held a wrong figure in place for months while the correct one sat in a public
// filing.
//
// ── T-386, 2026-09-10: that lead was followed, for all 37 ──
//
// `npm run fund-prospectus-fees` reads the same kind of filing for every fund the
// Risk/Return dataset cannot reach. Result: 19 confirmed unchanged, 3 flagged,
// 14 unresolved (their fee label is not one this script recognises — which is
// NOT evidence of anything; the filing still states a fee).
//
// Of the 3 flagged, careful reading left exactly ONE real error:
//
//   UNG   0.60 -> 1.17   WRONG, corrected. The filing itemises
//                        Management Fees 0.60% + Other Fund Expenses 0.57% =
//                        Total Annual Fund Operating Expenses 1.17%. The catalog
//                        had recorded the MANAGEMENT FEE as the expense ratio, so
//                        the app showed barely half the real cost of a fund whose
//                        fee is its main drawback. Same class of error as USO
//                        above, roughly twice the size.
//
//   CPER  0.65 -> 0.88   WRONG, corrected. Identical to UNG: Management Fees
//                        0.65% + Other Fund Expenses 0.23% = 0.88% total, and the
//                        catalog held the management fee. Two of USCF's six funds
//                        had this; USO, USL, BNO and UGA were already correct.
//
//   IBIT  0.25 vs 0.12   LEFT ALONE. 0.25% is the contractual Sponsor's Fee and
//                        0.12% a temporary waiver. Waivers are revocable, so the
//                        standing rate is the durable figure to publish.
//                        ↳ Replaced as the RULE by D36, 2026-09-30: a row records
//                          the fee paid today. See the T-414 block below.
//   DBC   0.87 vs 0.85   LEFT ALONE, deliberately.
//   UDN   0.77 vs 0.75   LEFT ALONE, deliberately.
//
// DBC and UDN are Invesco DB commodity pools that state fees narratively — "fees
// and expenses in the aggregate amount of approximately 0.85% per annum" — with
// no itemised Annual Fund Operating Expenses table anywhere in the prospectus.
// The catalog's figure is 0.02pp higher in both cases, which is the brokerage
// estimate their published ratios add on top. Both numbers are defensible and the
// catalog's is the more inclusive one, so changing it on the strength of the word
// "approximately" would trade a complete figure for a narrower one.
//
// ⚠ That is the reason this probe reports and never writes. It flagged three
// differences; only one was an error. Applied automatically, it would have made
// two funds less accurate to fix one.
//
// Full assessment and the per-fund workbook: the 2026-09-01 fund fee review.
//
// ── T-070 / D27, 2026-09-26: fourteen rows added; six sector SPDRs 0.09 → 0.08 ──
//
// XLC XLP XLY XLB · VCSH VMBS VTIP EMLC BKLN · VSS VGK EWJ VYMI HEFA. Every row was
// probed on the owner's machine BEFORE it was written: quotable through the app's own
// ladder (finnhub), 22 daily closes to 2026-09-25 (tiingo), and an expense ratio read
// from the fund's own SEC Risk/Return filing — never a neighbour's row, never memory.
// Accession numbers per row: docs/audits/fund-candidates-probe-2026-09-26.md.
//
// Where a filing carries a contractual waiver (EMLC, BKLN, HEFA) the row holds the NET
// figure and its description says so — waivers expire, so that is the number to re-check.
//
// aumB is the ETF share class, not the whole fund: Vanguard fact sheets as of
// 2026-06-30 (their ETFs are share classes of larger index funds — VTIP is $19B as an
// ETF inside a $71B fund), SSGA product pages as of 2026-09-24, iShares screener feed
// as of 2026-09-25, VanEck page as of 2026-09-25, N-PORT for Invesco (one series per
// ETF, so the figures coincide). yieldPct: trailing-12-month distributions over the
// 2026-09-25 close for Vanguard (computed from the issuer's distribution records),
// issuer-published trailing/distribution yield for SSGA, iShares and Invesco, and the
// 30-day SEC yield for EMLC because VanEck publishes no distribution yield on the page.
//
// The 0.08: the Select Sector SPDR Trust's 485BPOS of 2026-01-28 (0001193125-26-027312)
// states 0.08% total annual fund operating expenses for all eleven funds. The six rows
// already here said 0.09, confirmed on 2026-09-01 against the archive that was newest
// THEN. `npm run fund-fees` reads only the newest quarterly archive, and a fund appears
// only in the quarter it files, so a January fee cut is invisible to a September run
// against the 2026q2 archive. T-411 records that reach problem.
//
// The stamp below does NOT move: fourteen new rows and six corrected fees do not
// re-verify the other 120.
//
// ── T-414 / D35–D37, 2026-09-30: owner rulings on the non-'40-Act fee readings ──
//
//   CORN  1.00 -> 3.45   D35. The 1.00 was the MANAGEMENT FEE — the USO/UNG/CPER
//   WEAT  1.00 -> 3.18        error above, three times larger. These are the realized
//   SOYB  1.00 -> 3.34        TOTAL gross expense ratios for fiscal 2025 in the Teucrium
//   CANE  1.00 -> 4.27        Commodity Trust's Form 10-K filed 2026-03-02
//                             (weat20251231_10k.htm, per-fund MD&A tables). A realized
//                             ratio moves with fund size (CANE ran 3.21–4.42% over three
//                             years), so each row's description names the year.
//   PSLV  0.57 -> 0.56   D37. The 2025 management expense ratio, Form 40-F filed
//                             2026-03-16 (0001999371-26-005829, exhibit 99-6). 0.45% is
//                             the contractual fee; the ratio has run 0.56–0.62%.
//
// D36 — ONE waiver rule. A row records the fee an investor pays TODAY, and its
// description states the full fee. That is the D27 rule above, and the one
// `npm run fund-fees` already applies (net where a waiver exists, total otherwise). It
// replaces the 2026-09-10 IBIT reasoning as the rule; that entry stays above as the
// record of what was decided then. SIVR's description now states its 0.45% gross.
// IBIT stays 0.25: the 0.12 the probe found is a temporary waiver nobody checked
// against today — if it was the launch-period waiver, it has lapsed — so T-416 reads the
// current fee on the owner's machine, together with the four Teucrium fact sheets.
//
// Readings: docs/audits/fund-fees-non-40act-2026-09-26.md. Rulings:
// docs/decisions/2026-09-30-owner-decisions.md. The stamp does not move for these
// either: six corrected rows of 140 re-verify nothing else.
//
// ── T-412 / D38–D39, 2026-09-30: sixteen fees from the four-quarter reconcile ──
//
// Read by `npm run fund-fees` on the owner's machine on 2026-09-26 — T-411's first run
// over four quarterly archives — each from the fund's own Risk/Return filing, matched on
// its SEC class id. D38 approved all sixteen. Filed date and accession per row:
//
//   ICLN   0.41 -> 0.39   2025-08-25  0001193125-25-187621   iShares Trust
//   IYT    0.39 -> 0.38   2025-08-25  0001193125-25-187621   iShares Trust
//   SOXX   0.35 -> 0.34   2025-07-22  0001193125-25-162603   iShares Trust
//   IBB    0.45 -> 0.44   2025-07-22  0001193125-25-162603   iShares Trust
//   IHI    0.39 -> 0.38   2025-07-22  0001193125-25-162603   iShares Trust
//   IAI    0.39 -> 0.38   2025-07-22  0001193125-25-162603   iShares Trust
//   ITA    0.39 -> 0.38   2025-07-22  0001193125-25-162603   iShares Trust
//   ITB    0.39 -> 0.38   2025-07-22  0001193125-25-162603   iShares Trust
//   TIP    0.19 -> 0.18   2026-02-23  0001193125-26-064179   iShares Trust
//   VUG    0.04 -> 0.03   2026-04-28  0000036405-26-000181   Vanguard Index Funds
//   VTV    0.04 -> 0.03   2026-04-28  0000036405-26-000181   Vanguard Index Funds
//   VWO    0.07 -> 0.06   2026-02-02  0001193125-26-032824   Vanguard Intl Equity Index Funds
//   VBTLX  0.05 -> 0.04   2026-04-28  0000794105-26-000106   Vanguard Bond Index Funds
//   VWINX  0.23 -> 0.22   2026-01-28  0001193125-26-024956   Vanguard Wellesley Income Fund
//   QYLD   0.61 -> 0.60   2026-02-26  0001432353-26-000085   Global X Funds
//   PRGFX  0.65 -> 0.66   2026-02-25  0001999371-26-004113   T. Rowe Price Growth Stock Fund
//
// PRGFX is the one RISE: an actively managed fund's ratio is a realized figure and moves
// both ways, so a later reading can reverse any of these.
//
// VUG's description kept saying "at 4 bps" after its row moved; corrected the same day,
// and fundCatalog.test.ts now fails any description whose "N bps" disagrees with its row.
//
//   FXAIX  0.015 HELD     D39, and RIGHT (T-417, 2026-10-14). The prospectus fee table in
//                         0000819118-26-000072 (filed 2026-04-24) reads: management fee 0.015%,
//                         other expenses 0.000%, total 0.015%, with no waiver line. The
//                         filing's own inline tag is 0.015 at six decimals too. The 0.010% came
//                         from the SEC's Risk/Return data set, which stores values to four
//                         decimal places (0.00015 as 0.0001) while still declaring six, so it
//                         cannot carry a fee in thousandths of a percent. D39 read that 0.0001 as
//                         "0.010% as stated, not a rounding of 0.015%"; it was the rounding.
//
// The sixteen were then checked against each fund's own filing at the precision the filing
// tagged (T-417): every one was tagged to hundredths of a percent, so the data set's four
// decimal places could not have cut them, and every one matches the row above. None is a
// waived figure; the re-run's waiver list names none of them.
//
// Reconcile: docs/audits/fund-fee-reconcile-2026-09-26.md. Rulings:
// docs/decisions/2026-09-30-owner-decisions.md. The stamp does not move: sixteen
// corrected rows of 140 re-verify nothing else.
//
// ── T-386 / D114–D118, 2026-10-14: one date became two ──
//
// Every "stamp" above is FUND_DATA_LAST_VERIFIED, one date for the whole table, held at
// 2026-07-20 because no pass had re-checked every field. D117 split it, since the fields
// are not the same kind of fact. An expense ratio is read from a filing and computed on
// (computeFeeDrag, the builder's fee math, reviewPlan's fee creep). Assets and yields
// change every day and are shown as approximate figures. Each now has its own date.
//
// FEES — FUND_FEES_LAST_VERIFIED. Every row's expense ratio has a filing check behind it,
// and the date is the OLDEST check still standing: the 37 trusts, read on 2026-09-26
// (docs/audits/fund-fees-non-40act-2026-09-26.md; T-416 re-read IBIT, ETHA, SIVR and the
// Teucrium funds on 2026-10-07). The 97 '40-Act funds the Risk/Return data sets match were
// re-read on 2026-10-14 (T-417). The six they never match were read from their summary
// prospectuses (497K) the same day, and five were wrong (D118):
//
//   TQQQ   0.84 -> 0.78   0001174610-26-001035   0.94 before a waiver to 2027-09-30
//   UPRO   0.91 -> 0.88   0001174610-26-001031
//   SQQQ   0.95 -> 0.94   0001174610-26-001036
//   SOXL   0.76 -> 0.75   0001193125-26-078540   0.91 before a cap to 2027-09-01
//   PIMIX  0.62 -> 0.51   0001193125-26-321564   Institutional class
//   SH     0.88 agrees    0001174610-26-000973
//
// FIGURES — FUND_FIGURES_COMPILED_ON. 112 asset figures now carry the period end and
// accession of the SEC filing they come from (aumAsOf, aumSource): N-PORT 2026q3 for
// '40-Act funds, and each trust's own 10-Q, 10-K or 40-F (D114). A mutual fund's figure is
// the whole fund across its share classes (D115). Four trusts report only the fair value of
// what they hold, marked aumBasis. Record: docs/audits/fund-catalog-facts-2026-10-14.md.
// The date covers the rest, every yield and 28 asset figures no filing could supply (21
// Vanguard ETF classes, SPY, DIA, the four Teucrium funds, CPER): the day the oldest of
// them was compiled by hand. It is not a verification date.
//
// T-440's first pass, 2026-10-21: 60 of those figures (37 yields, 23 asset figures) were read
// from the funds' own pages on the four sites the owner ruled Allowed (D141), by an automated
// check the owner approved, and each carries the page's date, kind and address (yieldRead,
// aumRead). 18 of the yields are 30-day SEC yields, the only yield those Vanguard pages give,
// recorded as such at the owner's choice: fundYieldFact labels them, never as 12-month ones.
// 2026-10-24 (D158): VNQ's yield is the adjusted effective yield its page gives, which the
// owner confirmed there (D150), labelled as that kind. The other 54 figures are on sites a
// script may not read or that refuse it (Direxion answers HTTP 403), or on pages that give no
// fund yield, and wait for the owner's hand reading, so FUND_FIGURES_COMPILED_ON does not move.
//
// 2026-10-25 (D166): every yield carries a link to the fund's own page, and a yield is shown
// only where it was read from a site in FUND_SITES_ALLOWED within the last quarter
// (fundShownYield). The undated yields stay in this file as the record of what was compiled,
// and no page shows them. `npm run accuracy-check` lists each shown figure's quarterly re-read.
//
// 2026-10-25 (D168): `npm run fund-assets-check` compared the 112 filed asset figures with each
// fund's newest NPORT-P; the owner applied the ten with an August 31 filing (EWJ, AGG, MUB, TLT,
// IEF, SHY, IEI, SGOV, LQD, HYG). CPER and Teucrium's four funds now carry their trusts' 10-Q
// figures for 2026-06-30 (Teucrium's pages and fact sheet give none), so 117 asset figures are
// filed. `pageNote` says, beside a fund's link, what its page does not show and where it is.
//
// Also D116: OILK's launch year 2019 -> 2016, from its prospectus's PerfInceptionDate.
export const FUND_FEES_LAST_VERIFIED = '2026-09-26'

/**
 * An issuer fee change is news, not a daily event, so this is wider than the staking
 * window (90d) and matches the transfer-fee table's 120 days.
 */
export const FUND_FEES_STALE_AFTER_DAYS = 120

// STALENESS-ACK: 2026-10-15 — owner (D120): let the approximate-figures notice fire on 2026-11-18 rather than rush a re-read. Every page marks these figures "≈" and calls them approximate, and the fee clock the fee maths runs on is separate and verified. Re-read when convenient (T-440); re-dating this anchor after a re-read voids this line.
/** When the oldest hand-compiled asset or yield figure was written down (D117). */
export const FUND_FIGURES_COMPILED_ON = '2026-07-20'

/**
 * The window the single date had. Past it, the notice says the figures may be out of date,
 * and `npm run staleness:check` asks for a re-read or a recorded decision.
 */
export const FUND_FIGURES_STALE_AFTER_DAYS = 120

const daysSince = (date: string, now: Date) =>
  Math.floor((now.getTime() - new Date(date).getTime()) / 86_400_000)

export type FundDataConfidence = 'high' | 'medium' | 'low'

/** ≤60d → high · within the window → medium · past it → low. */
const confidenceAt = (ageDays: number, windowDays: number): FundDataConfidence =>
  ageDays <= 60 ? 'high' : ageDays <= windowDays ? 'medium' : 'low'

export function fundFeesAgeDays(now: Date = new Date()): number {
  return daysSince(FUND_FEES_LAST_VERIFIED, now)
}

export function fundFeesAreStale(now: Date = new Date()): boolean {
  return fundFeesAgeDays(now) > FUND_FEES_STALE_AFTER_DAYS
}

export function fundFiguresAgeDays(now: Date = new Date()): number {
  return daysSince(FUND_FIGURES_COMPILED_ON, now)
}

export function fundFiguresAreStale(now: Date = new Date()): boolean {
  return fundFiguresAgeDays(now) > FUND_FIGURES_STALE_AFTER_DAYS
}

export interface FundFeeProvenance {
  source: string
  verifiedAt: string
  ageDays: number
  stale: boolean
  confidence: FundDataConfidence
}

/** Provenance of the expense ratios: checked against filings, dated by the oldest check. */
export function getFundFeeProvenance(now: Date = new Date()): FundFeeProvenance {
  const ageDays = fundFeesAgeDays(now)
  return {
    source: 'Each fund’s own SEC filings: prospectus fee tables, and the trusts’ annual and quarterly reports',
    verifiedAt: FUND_FEES_LAST_VERIFIED,
    ageDays,
    stale: ageDays > FUND_FEES_STALE_AFTER_DAYS,
    confidence: confidenceAt(ageDays, FUND_FEES_STALE_AFTER_DAYS),
  }
}

export interface FundFiguresProvenance {
  source: string
  /** Not a verification date: when the oldest undated figure was compiled. */
  compiledOn: string
  ageDays: number
  stale: boolean
  confidence: FundDataConfidence
}

/** Provenance of the approximate figures (assets without a filing date, and every yield). */
export function getFundFiguresProvenance(now: Date = new Date()): FundFiguresProvenance {
  const ageDays = fundFiguresAgeDays(now)
  return {
    source: 'Issuer pages and fact sheets, compiled by hand',
    compiledOn: FUND_FIGURES_COMPILED_ON,
    ageDays,
    stale: ageDays > FUND_FIGURES_STALE_AFTER_DAYS,
    confidence: confidenceAt(ageDays, FUND_FIGURES_STALE_AFTER_DAYS),
  }
}

/**
 * What a row's assets figure is, in words, for the fund page (D114, D115). A filed figure
 * carries its date in `value`; an approximate one is marked "≈", so the difference is visible
 * without hovering.
 */
/**
 * A figure read from the fund's own page on the issuer's site (T-440, D141): the date the
 * page gave for it, and the page's address. Read by the Fund Figures Check, never typed here
 * from memory.
 */
export interface PageReading {
  asOf: string
  source: string
}

/**
 * The kinds of yield the catalog holds: a trailing 12-month distribution yield, a 30-day SEC
 * yield (D144), or the adjusted effective yield a fund's page gives instead (VNQ, D150).
 */
export type YieldKind = 'trailing' | 'sec' | 'effective'

/** Each kind's name: in full, as a column badge, and as the words under a figure. */
export const YIELD_KIND_NAMES: Record<YieldKind, { label: string; short: string; words: string }> = {
  trailing: { label: 'Distribution Yield', short: 'TTM', words: '12-month' },
  sec: { label: '30-Day SEC Yield', short: 'SEC', words: '30-day SEC' },
  effective: { label: 'Adjusted Effective Yield', short: 'Adj. eff.', words: 'Adjusted effective' },
}

/**
 * The issuers' sites whose terms the owner ruled allow their fund pages to be read by software
 * (D141, D146, D151, D165), by registrable domain. Owner, 2026-10-25 (D166): a fund's yield is
 * shown only from one of these. Every other fund's yield is a link to its own page. A figure a
 * person reads off a site not listed here is not shown either: those terms reserve public use
 * of their content, which is not the owner's to grant (D149).
 */
export const FUND_SITES_ALLOWED: readonly string[] = [
  'vanguard.com', 'ssga.com', 'sectorspdrs.com', 'proshares.com', 'vaneck.com', 'direxion.com', 'teucrium.com',
]

/** A page address's registrable domain: investor.vanguard.com → vanguard.com. */
export function siteDomain(url: string): string {
  return new URL(url).hostname.replace(/^www\./, '').split('.').slice(-2).join('.')
}

/** Whether the fund's own site is one whose figures may be shown (D166). */
export function fundSiteAllowsFigures(f: Pick<FundEntry, 'website'>): boolean {
  return FUND_SITES_ALLOWED.includes(siteDomain(f.website))
}

/**
 * The quarterly check (D166). A shown yield falls due for re-reading a quarter after the date
 * its page gave for it, and `npm run accuracy-check` lists it from then. Past
 * YIELD_SHOWN_FOR_DAYS, a month later, it is no longer shown at all, so a missed check leaves
 * a link rather than an old figure. Not a disclosure clock: this one withholds.
 */
export const YIELD_CHECK_AFTER_DAYS = 92
export const YIELD_SHOWN_FOR_DAYS = 122

/** Why a fund's yield is or is not shown (D166). */
export type YieldShown =
  | { shown: true; pct: number; kind: YieldKind; asOf: string; ageDays: number; due: boolean }
  | { shown: false; reason: 'none' | 'site-not-allowed' | 'not-read' | 'too-old'; asOf: string | null }

/**
 * The one rule for whether a yield is shown: the fund's site allows it, the figure was read
 * there with a date, and that date is under YIELD_SHOWN_FOR_DAYS old. Every surface reads a
 * yield through this (or fundYieldFact), never `yieldPct` directly.
 */
export function fundShownYield(
  f: Pick<FundEntry, 'yieldPct' | 'yieldRead' | 'website'>,
  now: Date = new Date(),
): YieldShown {
  const asOf = f.yieldRead?.asOf ?? null
  if (f.yieldPct === null) return { shown: false, reason: 'none', asOf }
  if (!fundSiteAllowsFigures(f)) return { shown: false, reason: 'site-not-allowed', asOf }
  if (!f.yieldRead) return { shown: false, reason: 'not-read', asOf }
  const ageDays = daysSince(f.yieldRead.asOf, now)
  if (ageDays > YIELD_SHOWN_FOR_DAYS) return { shown: false, reason: 'too-old', asOf }
  return { shown: true, pct: f.yieldPct, kind: f.yieldRead.kind, asOf: f.yieldRead.asOf, ageDays, due: ageDays > YIELD_CHECK_AFTER_DAYS }
}

/**
 * The link beside every yield (D166): the fund's own page, where its current yield is. Where
 * that page does not show it, `note` says so and where to look instead (D168).
 */
export function fundYieldLink(f: Pick<FundEntry, 'website' | 'issuer' | 'pageNote'>): { href: string; text: string; title: string; note?: string } {
  return {
    href: f.website,
    text: 'Current yield',
    title: f.pageNote ? `${f.issuer}’s page for this fund. ${f.pageNote}` : `${f.issuer}’s page for this fund, which has its current yield`,
    ...(f.pageNote ? { note: f.pageNote } : {}),
  }
}

/**
 * The fund's yield as every surface shows it. No kind is ever labelled as another: a 12-month
 * yield says what the fund paid out over a year, a 30-day SEC yield what its holdings are
 * earning now, net of fees, and bond funds' can differ by a point. An adjusted effective yield
 * is the fund page's own figure, shown under the page's own name. A shown yield always says it
 * may have changed since its date; one not shown says why, and both carry the fund's own page.
 */
export function fundYieldFact(
  f: Pick<FundEntry, 'yieldPct' | 'yieldRead' | 'website' | 'issuer' | 'pageNote'>,
  now: Date = new Date(),
): {
  label: string; short: string; words: string; value: string; explain: string; kind: YieldKind; asOf: string | null
  shown: boolean; link: { href: string; text: string; title: string; note?: string }
} {
  const kind: YieldKind = f.yieldRead?.kind ?? 'trailing'
  const { label, short, words } = YIELD_KIND_NAMES[kind]
  const link = fundYieldLink(f)
  const y = fundShownYield(f, now)
  const current = f.pageNote ? `${f.issuer}’s page for this fund is linked. ${f.pageNote}` : `${f.issuer}’s page for this fund has its current yield.`
  if (!y.shown) {
    const asOf = y.asOf
    if (y.reason === 'none') {
      return { label, short, words, kind, asOf, shown: false, link, value: '—', explain: `The fund pays out little or nothing. ${current}` }
    }
    const why = {
      'site-not-allowed': `Yields change often, and ${f.issuer}’s terms do not let this app read and show figures from its site, so none is shown here.`,
      'not-read': 'Yields change often, and this fund’s yield has not been read from its own page yet, so none is shown here.',
      'too-old': `Yields change often, and this fund’s last reading (${asOf}) is more than a quarter old, so it is no longer shown.`,
    }[y.reason]
    return { label, short, words, kind, asOf, shown: false, link, value: 'See fund’s page', explain: `${why} ${current}` }
  }
  const pct = `${y.pct.toFixed(2)}%`
  const asOf = y.asOf
  const explain = {
    sec: `The 30-day SEC yield on ${asOf}, from the fund’s own page: what its holdings earned over the last 30 days, net of fees, as a yearly rate. It is not what the fund paid out over the past year, and for a bond fund the two can differ by a point or more.`,
    trailing: `Income paid out over the 12 months to ${asOf} as a percent of the fund’s price, from the fund’s own page.`,
    effective: `The figure the fund’s own page gives as its adjusted effective yield, on ${asOf}. It is neither what the fund paid out over the past year nor a 30-day SEC yield, so set it beside those with care.`,
  }[kind]
  return {
    label, short, words, kind, asOf, shown: true, link, value: `${pct} · ${asOf}`,
    explain: `${explain} It may have changed since: ${current}`,
  }
}

export function fundAssetsFact(
  f: Pick<FundEntry, 'type' | 'aumB' | 'aumAsOf' | 'aumSource' | 'aumBasis' | 'aumRead'>,
  formatUsd: (usd: number) => string,
): { label: string; value: string; explain: string } {
  const amount = formatUsd(f.aumB * 1e9)
  if (!f.aumAsOf && f.aumRead) {
    const own = f.type === 'mutual' ? 'The whole fund’s net assets' : 'Net assets'
    return {
      label: f.type === 'mutual' ? 'Fund net assets (all share classes)' : 'AUM',
      value: `${amount} · ${f.aumRead.asOf}`,
      explain: `${own} on ${f.aumRead.asOf}, as the fund’s own page gave them. For a Vanguard ETF, the ETF share class’s own figure.`,
    }
  }
  if (f.aumBasis === 'holdings-fair-value') {
    return {
      label: 'Holdings at fair value',
      value: `${amount} · ${f.aumAsOf}`,
      explain: `The fair value of what the trust held on ${f.aumAsOf}, from its SEC filing (${f.aumSource}). Close to its net assets, and not the same figure.`,
    }
  }
  if (f.type === 'mutual') {
    return {
      label: 'Fund net assets (all share classes)',
      value: f.aumAsOf ? `${amount} · ${f.aumAsOf}` : `≈ ${amount}`,
      explain: f.aumAsOf
        ? `The whole fund’s net assets on ${f.aumAsOf}, every share class together, from its SEC filing (${f.aumSource}). One share class holds part of this.`
        : 'The whole fund’s net assets, every share class together. Approximate, compiled by hand.',
    }
  }
  return {
    label: 'AUM',
    value: f.aumAsOf ? `${amount} · ${f.aumAsOf}` : `≈ ${amount}`,
    explain: f.aumAsOf
      ? `Net assets on ${f.aumAsOf}, from the fund’s SEC filing (${f.aumSource}). Very small funds risk closure and wide spreads; very large active funds can struggle to trade without moving prices.`
      : 'Assets under management, approximate and compiled by hand. Very small funds risk closure and wide spreads; very large active funds can struggle to trade without moving prices.',
  }
}

export type FundType = 'etf' | 'mutual'

export type FundCategoryId =
  | 'us-broad'
  | 'us-large-growth'
  | 'us-large-value'
  | 'us-small'
  | 'international'
  | 'emerging'
  | 'global'
  | 'sector'
  | 'dividend-income'
  | 'bond'
  | 'bond-target'
  | 'commodity'
  | 'currency'
  | 'crypto'
  | 'balanced'

export const FUND_CATEGORY_INFO: Record<FundCategoryId, { label: string; color: string }> = {
  'us-broad':        { label: 'US Broad Market',   color: '#3b82f6' },
  'us-large-growth': { label: 'US Large Growth',   color: '#8b5cf6' },
  'us-large-value':  { label: 'US Large Value',    color: '#f59e0b' },
  'us-small':        { label: 'US Small Cap',      color: '#ec4899' },
  'international':   { label: 'International',     color: '#06b6d4' },
  'emerging':        { label: 'Emerging Markets',  color: '#f97316' },
  'global':          { label: 'Global',            color: '#14b8a6' },
  'sector':          { label: 'Sector',            color: '#6366f1' },
  'dividend-income': { label: 'Dividend & Income', color: '#22c55e' },
  'bond':            { label: 'Bond',              color: '#64748b' },
  'bond-target':     { label: 'Target-Maturity Bond', color: '#94a3b8' },
  'commodity':       { label: 'Commodity',         color: '#a16207' },
  'currency':        { label: 'Currency',           color: '#22c55e' },
  'crypto':          { label: 'Crypto',            color: '#eab308' },
  'balanced':        { label: 'Balanced',          color: '#0ea5e9' },
}

/** How the portfolio is constructed — beyond plain cap-weighted indexing. */
export type FundStrategy = 'index' | 'active' | 'equal-weight' | 'covered-call' | 'leveraged' | 'inverse'

export const FUND_STRATEGY_INFO: Record<FundStrategy, { label: string; description: string }> = {
  'index':        { label: 'Index',        description: 'Passively tracks a cap-weighted benchmark.' },
  'active':       { label: 'Active',       description: 'Manager discretion over holdings and weights.' },
  'equal-weight': { label: 'Equal Weight', description: 'Every constituent weighted equally — increased weighting of smaller names vs the cap-weighted index.' },
  'covered-call': { label: 'Covered Call', description: 'Sells call options against holdings for income, capping upside.' },
  'leveraged':    { label: 'Leveraged',    description: 'Daily-reset amplified (2×/3×) index exposure via derivatives.' },
  'inverse':      { label: 'Inverse',      description: 'Daily-reset short exposure — profits when the index falls.' },
}

export type FundRiskLevel = 'conservative' | 'moderate' | 'aggressive' | 'speculative'

export const FUND_RISK_INFO: Record<FundRiskLevel, { label: string; color: string }> = {
  conservative: { label: 'Conservative', color: '#22c55e' },
  moderate:     { label: 'Moderate',     color: '#3b82f6' },
  aggressive:   { label: 'Aggressive',   color: '#f59e0b' },
  speculative:  { label: 'Speculative',  color: '#ef4444' },
}

/** Strategy with a sensible default: tracked index → 'index', else 'active'. */
export function fundStrategy(f: Pick<FundEntry, 'strategy' | 'indexTracked'>): FundStrategy {
  return f.strategy ?? (f.indexTracked != null ? 'index' : 'active')
}

/**
 * Derived risk profile — a coarse suitability band from structure, not a
 * market-data risk score (that's the Risk Scores engine's job).
 */
export function fundRiskLevel(f: Pick<FundEntry, 'strategy' | 'indexTracked' | 'category'>): FundRiskLevel {
  const strategy = fundStrategy(f)
  if (strategy === 'leveraged' || strategy === 'inverse') return 'speculative'
  if (f.category === 'crypto') return 'speculative'
  if (f.category === 'bond') return 'conservative'
  if (['us-broad', 'us-large-value', 'dividend-income', 'balanced', 'global'].includes(f.category)) return 'moderate'
  return 'aggressive' // growth, small cap, international, emerging, sector, commodity
}

// Issuer-level frequent-trading policies for mutual funds (public prospectus
// policies — approximate summaries; check the fund's prospectus for specifics).
/**
 * Issuers whose mutual funds carry a sales charge, by share class structure.
 *
 * Existence only — no rates. The rate belongs on the individual fund, read from
 * its prospectus and dated (see SalesCharge). This table exists so a fund is
 * never silently treated as no-load just because nobody has filled in its
 * number yet: the honest default for a load-bearing family is "a load applies,
 * amount unverified", not "no load".
 *
 * Keyed on the `issuer` string used in FUND_CATALOG. Note that the catalog says
 * 'Capital Group' where the funds are branded 'American Funds' — both are
 * listed, because keying on the brand alone is exactly the bug this replaced:
 * MUTUAL_FUND_POLICY had an 'American Funds' entry naming the front-end load,
 * AGTHX is filed under issuer 'Capital Group', so the lookup missed and the
 * only mention of that load in the whole app never rendered.
 */
const ISSUER_SALES_CHARGE: Record<string, SalesCharge['kind']> = {
  'Capital Group': 'front',
  'American Funds': 'front',
}

/**
 * The sales charge for a fund, or null when it carries none.
 *
 * Fund-specific entry wins; otherwise a load-bearing issuer yields a charge
 * with NO rate — deliberately, so callers must handle the unverified case
 * rather than reading a missing number as zero.
 */
export function fundSalesCharge(
  f: Pick<FundEntry, 'salesCharge' | 'type' | 'issuer'>
): SalesCharge | null {
  if (f.salesCharge) return f.salesCharge
  if (f.type !== 'mutual') return null
  const kind = ISSUER_SALES_CHARGE[f.issuer]
  return kind ? { kind } : null
}

const MUTUAL_FUND_POLICY: Record<string, string> = {
  'Vanguard': 'Vanguard frequent-trading policy: after selling shares you cannot buy back into the same fund for 30 days (online purchases blocked).',
  'Fidelity': 'Fidelity excessive-trading policy: round trips within 30 days are flagged; repeated round trips lead to trading blocks.',
  'T. Rowe Price': 'T. Rowe Price frequent-trading policy: a 30-day purchase block applies after redeeming from the fund.',
  // Keyed BOTH ways on purpose: the catalog files these funds under issuer
  // 'Capital Group' while the funds are branded 'American Funds', so an
  // 'American Funds'-only key silently missed AGTHX — the one fund here that
  // actually carries the load this sentence describes.
  'American Funds': 'American Funds Class A shares carry a front-end sales load; frequent-trading purchases may be declined after a redemption.',
  'Capital Group': 'American Funds (Capital Group) Class A shares carry a front-end sales load; frequent-trading purchases may be declined after a redemption.',
  'Dodge & Cox': 'Dodge & Cox monitors frequent trading; purchases may be declined after short-term round trips.',
  'PIMCO': 'PIMCO restricts excessive trading; short-term round trips may result in purchase blocks.',
}

/**
 * Trading restriction / minimum-holding disclaimer for a fund, or null.
 * Fund-specific note first (e.g. daily-reset leverage), then the issuer's
 * mutual-fund frequent-trading policy.
 */
export function fundTradingRestriction(f: Pick<FundEntry, 'tradingRestriction' | 'type' | 'issuer'>): string | null {
  if (f.tradingRestriction) return f.tradingRestriction
  if (f.type === 'mutual') {
    return MUTUAL_FUND_POLICY[f.issuer]
      ?? 'Mutual fund orders execute at end-of-day NAV; most issuers restrict repurchases within 30 days of a sale under frequent-trading policies — check the prospectus.'
  }
  return null
}

export interface FundHolding {
  symbol: string
  name: string
  weightPct: number
}

export interface FundEntry {
  /** Ticker, also the route param (lowercased). */
  symbol: string
  name: string
  type: FundType
  issuer: string
  category: FundCategoryId
  /** Annual expense ratio in percent (0.03 = 3 bps). */
  expenseRatioPct: number
  /**
   * Assets in billions USD. Where `aumAsOf` is set, the net assets an SEC filing reports for
   * that period end: for a mutual fund the whole fund across its share classes (D115), for an
   * ETF the ETF itself. Otherwise an approximate figure compiled by hand, dated by
   * FUND_FIGURES_AS_OF.
   */
  aumB: number
  /** Period end (YYYY-MM-DD) of the SEC filing aumB was read from (D114). */
  aumAsOf?: string
  /** Accession number of that filing. */
  aumSource?: string
  /**
   * Where aumB was read from the fund's own page instead, with the date the page gave (T-440).
   * Never set beside aumAsOf: a filed figure is the better source and keeps its own fields.
   */
  aumRead?: PageReading
  /**
   * Set where the filing reports the fair value of what a trust holds rather than its net
   * assets (the iShares commodity and crypto trusts). Close to net assets, and not them.
   */
  aumBasis?: 'holdings-fair-value'
  /** Approximate NAV/price USD — overridden by live quotes. */
  referencePrice: number
  /**
   * Yield in percent; null if negligible. A trailing 12-month distribution yield, unless
   * yieldRead says the fund's page gave its 30-day SEC yield instead. Show it through
   * fundYieldFact or fundShownYield, which label it and decide whether it is shown at all
   * (D166), never as a bare "TTM" or "dividend" yield and never read directly.
   */
  yieldPct: number | null
  /** Where yieldPct was read from the fund's own page, with the date and kind it gave (T-440). */
  yieldRead?: PageReading & { kind: YieldKind }
  inceptionYear: number
  /** Index tracked; null for active funds. */
  indexTracked: string | null
  /** Indicative top holdings; empty for bond/commodity funds. */
  topHoldings: FundHolding[]
  description: string
  /** Official product page on the issuer's site. */
  website: string
  /**
   * What the fund's own page, linked beside its figures, does not show, and where to find it
   * (owner, 2026-10-25, D168): a reader following the link should know before opening it.
   * Each was checked in a browser that day, or read from the page by the pre-fill.
   */
  pageNote?: string
  /** For sector/thematic funds: the GICS-style sector targeted (same ids as equityCatalog). */
  focusSector?: SectorId
  /** Narrower industry focus within that sector, e.g. "Semiconductors". */
  focusIndustry?: string
  /** Portfolio-construction strategy. Defaults via fundStrategy(): index when tracking, else active. */
  strategy?: FundStrategy
  /** Fund-specific trading restriction / minimum-holding note (leveraged daily resets, redemption fees…). */
  tradingRestriction?: string
  /**
   * Sales charge (load), when the fund carries one. Absent = no load, which is
   * true of every ETF and of the no-load mutual fund families here.
   */
  salesCharge?: SalesCharge
  /**
   * For a defined-maturity (target-maturity) fund: the calendar year its bonds
   * mature and the fund terminates with a final distribution (T-486, D254).
   * Absent = a perpetual fund. The ladder planner keys its ETF rungs on this.
   */
  terminationYear?: number
  /**
   * What kind of bonds a bond fund holds — set so the ladder planner and the
   * tax-structure card read a field, never a description (T-486, D254).
   */
  bondKind?: 'treasury' | 'corporate' | 'municipal' | 'high-yield' | 'inflation' | 'international' | 'aggregate' | 'mbs' | 'loan'
}

/**
 * A sales charge on a fund purchase or redemption.
 *
 * WHY `maxPct` IS OPTIONAL — this is the whole point of the type.
 *
 * A load's EXISTENCE and its RATE are separately knowable, and conflating them
 * is how a wrong number gets published. The repo rule is that a fee figure is
 * never written from memory: it comes from the prospectus, dated. So a fund
 * whose prospectus nobody has opened yet records `kind` (which the issuer's own
 * documented share-class structure establishes) and leaves `maxPct` undefined.
 *
 * Undefined does NOT mean "no charge" — it means "a charge applies and we have
 * not verified how much". The UI must say exactly that, because a projection
 * that silently omits a load understates the cost of the decision, and one that
 * guesses a rate is worse.
 */
export interface SalesCharge {
  /**
   * 'front'    — deducted from the purchase (Class A). Reduces what is invested.
   * 'deferred' — charged on redemption within a holding period (Class B/C).
   * 'level'    — an ongoing 12b-1 distribution fee (Class C).
   */
  kind: 'front' | 'deferred' | 'level'
  /** Maximum charge in percent. UNDEFINED = applies, rate NOT verified. */
  maxPct?: number
  /** Where `maxPct` was read. Required whenever `maxPct` is set. */
  source?: string
  /** ISO date the rate was read from that source. Required with `maxPct`. */
  verifiedAt?: string
}

const MEGA_CAP_HOLDINGS: FundHolding[] = [
  { symbol: 'NVDA', name: 'NVIDIA', weightPct: 7.5 },
  { symbol: 'MSFT', name: 'Microsoft', weightPct: 6.5 },
  { symbol: 'AAPL', name: 'Apple', weightPct: 6.3 },
  { symbol: 'AMZN', name: 'Amazon', weightPct: 4.0 },
  { symbol: 'META', name: 'Meta Platforms', weightPct: 2.9 },
]

export const FUND_CATALOG: FundEntry[] = [
  // ── US Broad Market ETFs ─────────────────────────────────────────────────────
  { symbol: 'SPY',  name: 'SPDR S&P 500 ETF Trust',            type: 'etf', issuer: 'State Street',  category: 'us-broad', expenseRatioPct: 0.0945, aumB: 818.4, aumRead: { asOf: '2026-10-20', source: 'https://www.ssga.com/us/en/individual/etfs/state-street-spdr-sp-500-etf-trust-spy' }, referencePrice: 640, yieldPct: 0.99, yieldRead: { asOf: '2026-10-19', kind: 'trailing', source: 'https://www.ssga.com/us/en/individual/etfs/state-street-spdr-sp-500-etf-trust-spy' }, inceptionYear: 1993, indexTracked: 'S&P 500', topHoldings: MEGA_CAP_HOLDINGS, website: 'https://www.ssga.com/us/en/individual/etfs/spdr-sp-500-etf-trust-spy', description: 'The original and most-traded S&P 500 ETF; deepest options market.' },
  { symbol: 'VOO',  name: 'Vanguard S&P 500 ETF',              type: 'etf', issuer: 'Vanguard',      category: 'us-broad', expenseRatioPct: 0.03,   aumB: 1000, aumRead: { asOf: '2026-09-30', source: 'https://investor.vanguard.com/investment-products/etfs/profile/voo' }, referencePrice: 590, yieldPct: 1, yieldRead: { asOf: '2026-09-30', kind: 'sec', source: 'https://investor.vanguard.com/investment-products/etfs/profile/voo' }, inceptionYear: 2010, indexTracked: 'S&P 500', topHoldings: MEGA_CAP_HOLDINGS, website: 'https://investor.vanguard.com/investment-products/etfs/profile/voo', description: 'Low-cost S&P 500 tracker; the largest ETF by assets.' },
  { symbol: 'IVV',  name: 'iShares Core S&P 500 ETF',          type: 'etf', issuer: 'BlackRock',     category: 'us-broad', expenseRatioPct: 0.03,   aumB: 888, aumAsOf: '2026-06-30', aumSource: '0002071691-26-019760', referencePrice: 645, yieldPct: 1.2, inceptionYear: 2000, indexTracked: 'S&P 500', topHoldings: MEGA_CAP_HOLDINGS, website: 'https://www.ishares.com/us/products/239726/ishares-core-sp-500-etf', description: 'iShares S&P 500 core holding at 3 bps.' },
  { symbol: 'VTI',  name: 'Vanguard Total Stock Market ETF',   type: 'etf', issuer: 'Vanguard',      category: 'us-broad', expenseRatioPct: 0.03,   aumB: 689.2, aumRead: { asOf: '2026-09-30', source: 'https://investor.vanguard.com/investment-products/etfs/profile/vti' }, referencePrice: 315, yieldPct: 1.03, yieldRead: { asOf: '2026-09-30', kind: 'sec', source: 'https://investor.vanguard.com/investment-products/etfs/profile/vti' }, inceptionYear: 2001, indexTracked: 'CRSP US Total Market', topHoldings: MEGA_CAP_HOLDINGS, website: 'https://investor.vanguard.com/investment-products/etfs/profile/vti', description: 'Entire US market — large through micro cap — in one fund.' },
  { symbol: 'QQQ',  name: 'Invesco QQQ Trust',                 type: 'etf', issuer: 'Invesco',       category: 'us-large-growth', expenseRatioPct: 0.18, aumB: 490, aumAsOf: '2026-06-30', aumSource: '0001067839-26-000030', referencePrice: 570, yieldPct: 0.5, inceptionYear: 1999, indexTracked: 'Nasdaq-100', topHoldings: MEGA_CAP_HOLDINGS, website: 'https://www.invesco.com/qqq-etf/en/home.html', description: 'Nasdaq-100 tracker; concentrated mega-cap tech exposure.' },
  { symbol: 'DIA',  name: 'SPDR Dow Jones Industrial Average ETF', type: 'etf', issuer: 'State Street', category: 'us-broad', expenseRatioPct: 0.16, aumB: 45, aumRead: { asOf: '2026-10-20', source: 'https://www.ssga.com/us/en/individual/etfs/state-street-spdr-dow-jones-industrial-average-etf-trust-dia' }, referencePrice: 470, yieldPct: 1.37, yieldRead: { asOf: '2026-10-20', kind: 'trailing', source: 'https://www.ssga.com/us/en/individual/etfs/state-street-spdr-dow-jones-industrial-average-etf-trust-dia' }, inceptionYear: 1998, indexTracked: 'Dow Jones Industrial Average', topHoldings: [], website: 'https://www.ssga.com/us/en/individual/etfs/spdr-dow-jones-industrial-average-etf-trust-dia', description: 'Price-weighted Dow 30 blue-chip exposure.' },
  { symbol: 'IWM',  name: 'iShares Russell 2000 ETF',          type: 'etf', issuer: 'BlackRock',     category: 'us-small', expenseRatioPct: 0.19, aumB: 83, aumAsOf: '2026-06-30', aumSource: '0002071691-26-019749', referencePrice: 240, yieldPct: 1.1, inceptionYear: 2000, indexTracked: 'Russell 2000', topHoldings: [], website: 'https://www.ishares.com/us/products/239710/ishares-russell-2000-etf', description: 'The standard US small-cap benchmark tracker.' },
  { symbol: 'RSP',  name: 'Invesco S&P 500 Equal Weight ETF',  type: 'etf', issuer: 'Invesco',       category: 'us-broad', expenseRatioPct: 0.20, aumB: 96.5, aumAsOf: '2026-07-31', aumSource: '0001209466-26-001445', referencePrice: 195, yieldPct: 1.5, inceptionYear: 2003, indexTracked: 'S&P 500 Equal Weight', strategy: 'equal-weight', topHoldings: [], website: 'https://www.invesco.com/us/financial-products/etfs/product-detail?audienceType=Investor&ticker=RSP', description: 'Equal-weights the S&P 500 — a hedge against mega-cap concentration.' },

  // ── Style ETFs ───────────────────────────────────────────────────────────────
  { symbol: 'VUG',  name: 'Vanguard Growth ETF',               type: 'etf', issuer: 'Vanguard', category: 'us-large-growth', expenseRatioPct: 0.03, aumB: 232.9, aumRead: { asOf: '2026-09-30', source: 'https://investor.vanguard.com/investment-products/etfs/profile/vug' }, referencePrice: 460, yieldPct: 0.35, yieldRead: { asOf: '2026-09-30', kind: 'sec', source: 'https://investor.vanguard.com/investment-products/etfs/profile/vug' }, inceptionYear: 2004, indexTracked: 'CRSP US Large Growth', topHoldings: MEGA_CAP_HOLDINGS, website: 'https://investor.vanguard.com/investment-products/etfs/profile/vug', description: 'Large-cap growth at 3 bps; tech-heavy tilt.' },
  { symbol: 'VTV',  name: 'Vanguard Value ETF',                type: 'etf', issuer: 'Vanguard', category: 'us-large-value', expenseRatioPct: 0.03, aumB: 184.2, aumRead: { asOf: '2026-09-30', source: 'https://investor.vanguard.com/investment-products/etfs/profile/vtv' }, referencePrice: 185, yieldPct: 1.89, yieldRead: { asOf: '2026-09-30', kind: 'sec', source: 'https://investor.vanguard.com/investment-products/etfs/profile/vtv' }, inceptionYear: 2004, indexTracked: 'CRSP US Large Value', topHoldings: [ { symbol: 'BRK-B', name: 'Berkshire Hathaway', weightPct: 3.6 }, { symbol: 'JPM', name: 'JPMorgan Chase', weightPct: 3.2 }, { symbol: 'XOM', name: 'Exxon Mobil', weightPct: 2.3 }, { symbol: 'UNH', name: 'UnitedHealth', weightPct: 1.9 }, { symbol: 'JNJ', name: 'Johnson & Johnson', weightPct: 1.8 } ], website: 'https://investor.vanguard.com/investment-products/etfs/profile/vtv', description: 'Large-cap value: financials, healthcare, energy tilt.' },
  { symbol: 'SCHD', name: 'Schwab US Dividend Equity ETF',     type: 'etf', issuer: 'Schwab',   category: 'dividend-income', expenseRatioPct: 0.06, aumB: 94.9, aumAsOf: '2026-05-31', aumSource: '0001410368-26-075040', referencePrice: 28, yieldPct: 3.7, inceptionYear: 2011, indexTracked: 'Dow Jones US Dividend 100', topHoldings: [], website: 'https://www.schwabassetmanagement.com/products/schd', description: 'Quality dividend growers screened for balance-sheet strength.' },
  { symbol: 'VYM',  name: 'Vanguard High Dividend Yield ETF',  type: 'etf', issuer: 'Vanguard', category: 'dividend-income', expenseRatioPct: 0.04, aumB: 78.9, aumRead: { asOf: '2026-09-30', source: 'https://investor.vanguard.com/investment-products/etfs/profile/vym' }, referencePrice: 135, yieldPct: 2.35, yieldRead: { asOf: '2026-09-30', kind: 'sec', source: 'https://investor.vanguard.com/investment-products/etfs/profile/vym' }, inceptionYear: 2006, indexTracked: 'FTSE High Dividend Yield', topHoldings: [], website: 'https://investor.vanguard.com/investment-products/etfs/profile/vym', description: 'Broad basket of above-average-yield US large caps.' },
  { symbol: 'VIG',  name: 'Vanguard Dividend Appreciation ETF', type: 'etf', issuer: 'Vanguard', category: 'dividend-income', expenseRatioPct: 0.04, aumB: 109.1, aumRead: { asOf: '2026-09-30', source: 'https://investor.vanguard.com/investment-products/etfs/profile/vig' }, referencePrice: 205, yieldPct: 1.51, yieldRead: { asOf: '2026-09-30', kind: 'sec', source: 'https://investor.vanguard.com/investment-products/etfs/profile/vig' }, inceptionYear: 2006, indexTracked: 'S&P US Dividend Growers', topHoldings: [], website: 'https://investor.vanguard.com/investment-products/etfs/profile/vig', description: 'Companies with 10+ consecutive years of dividend increases.' },
  { symbol: 'JEPI', name: 'JPMorgan Equity Premium Income ETF', type: 'etf', issuer: 'JPMorgan', category: 'dividend-income', expenseRatioPct: 0.35, aumB: 44.7, aumAsOf: '2026-06-30', aumSource: '0002071691-26-021114', referencePrice: 59, yieldPct: 8.0, inceptionYear: 2020, indexTracked: null, strategy: 'covered-call', topHoldings: [], website: 'https://am.jpmorgan.com/us/en/asset-management/adv/products/jpmorgan-equity-premium-income-etf-etf-shares-46641q332', description: 'Covered-call income strategy on low-volatility US equities.' },
  { symbol: 'JEPQ', name: 'JPMorgan Nasdaq Equity Premium Income ETF', type: 'etf', issuer: 'JPMorgan', category: 'dividend-income', expenseRatioPct: 0.35, aumB: 40.7, aumAsOf: '2026-06-30', aumSource: '0002071691-26-021122', referencePrice: 57, yieldPct: 9.5, inceptionYear: 2022, indexTracked: null, strategy: 'covered-call', topHoldings: [], website: 'https://am.jpmorgan.com/us/en/asset-management/adv/products/jpmorgan-nasdaq-equity-premium-income-etf-etf-shares-46654q203', description: 'Covered-call income on Nasdaq-100 names; higher yield, capped upside.' },

  // ── International / Global ETFs ──────────────────────────────────────────────
  { symbol: 'VT',   name: 'Vanguard Total World Stock ETF',    type: 'etf', issuer: 'Vanguard',  category: 'global',        expenseRatioPct: 0.06, aumB: 81.8, aumRead: { asOf: '2026-09-30', source: 'https://investor.vanguard.com/investment-products/etfs/profile/vt' }, referencePrice: 135, yieldPct: 1.8, inceptionYear: 2008, indexTracked: 'FTSE Global All Cap', topHoldings: [], pageNote: 'Vanguard’s page for this fund shows no yield: its 30-day SEC yield reads “—”. Its payouts are on the page’s Distributions tab.', website: 'https://investor.vanguard.com/investment-products/etfs/profile/vt', description: 'Every investable stock on Earth in one fund, cap-weighted.' },
  { symbol: 'VXUS', name: 'Vanguard Total International Stock ETF', type: 'etf', issuer: 'Vanguard', category: 'international', expenseRatioPct: 0.05, aumB: 163.2, aumRead: { asOf: '2026-09-30', source: 'https://investor.vanguard.com/investment-products/etfs/profile/vxus' }, referencePrice: 72, yieldPct: 2.9, inceptionYear: 2011, indexTracked: 'FTSE Global All Cap ex US', topHoldings: [], pageNote: 'Vanguard’s page for this fund shows no yield: its 30-day SEC yield reads “—”. Its payouts are on the page’s Distributions tab.', website: 'https://investor.vanguard.com/investment-products/etfs/profile/vxus', description: 'All non-US developed and emerging markets.' },
  { symbol: 'VEA',  name: 'Vanguard FTSE Developed Markets ETF', type: 'etf', issuer: 'Vanguard', category: 'international', expenseRatioPct: 0.03, aumB: 231.6, aumRead: { asOf: '2026-09-30', source: 'https://investor.vanguard.com/investment-products/etfs/profile/vea' }, referencePrice: 58, yieldPct: 2.9, inceptionYear: 2007, indexTracked: 'FTSE Developed All Cap ex US', topHoldings: [], pageNote: 'Vanguard’s page for this fund shows no yield: its 30-day SEC yield reads “—”. Its payouts are on the page’s Distributions tab.', website: 'https://investor.vanguard.com/investment-products/etfs/profile/vea', description: 'Developed international (Europe, Japan, Canada) at 3 bps.' },
  { symbol: 'VWO',  name: 'Vanguard FTSE Emerging Markets ETF', type: 'etf', issuer: 'Vanguard', category: 'emerging',      expenseRatioPct: 0.06, aumB: 125.4, aumRead: { asOf: '2026-09-30', source: 'https://investor.vanguard.com/investment-products/etfs/profile/vwo' }, referencePrice: 52, yieldPct: 3.0, inceptionYear: 2005, indexTracked: 'FTSE Emerging Markets All Cap', topHoldings: [], pageNote: 'Vanguard’s page for this fund shows no yield: its 30-day SEC yield reads “—”. Its payouts are on the page’s Distributions tab.', website: 'https://investor.vanguard.com/investment-products/etfs/profile/vwo', description: 'Broad EM exposure — China, India, Taiwan, Brazil.' },
  { symbol: 'EFA',  name: 'iShares MSCI EAFE ETF',             type: 'etf', issuer: 'BlackRock', category: 'international', expenseRatioPct: 0.32, aumB: 78, aumAsOf: '2026-07-31', aumSource: '0001004726-26-008797', referencePrice: 90, yieldPct: 2.8, inceptionYear: 2001, indexTracked: 'MSCI EAFE', topHoldings: [], website: 'https://www.ishares.com/us/products/239623/ishares-msci-eafe-etf', description: 'The classic developed ex-North-America benchmark tracker.' },

  // ── T-070 / D27 additions, 2026-09-26 — verified quotable + actively trading + fee-sourced first (docs/audits/fund-candidates-probe-2026-09-26.md) ──
  { symbol: 'VSS',  name: 'Vanguard FTSE All-World ex-US Small-Cap ETF', type: 'etf', issuer: 'Vanguard', category: 'international', expenseRatioPct: 0.06, aumB: 11.6, aumRead: { asOf: '2026-09-30', source: 'https://investor.vanguard.com/investment-products/etfs/profile/vss' }, referencePrice: 157, yieldPct: 3.4, inceptionYear: 2009, indexTracked: 'FTSE Global Small Cap ex US', topHoldings: [], pageNote: 'Vanguard’s page for this fund shows no yield: its 30-day SEC yield reads “—”. Its payouts are on the page’s Distributions tab.', website: 'https://investor.vanguard.com/investment-products/etfs/profile/vss', description: 'International small caps, developed and emerging — the non-US counterpart to IWM.' },
  { symbol: 'VGK',  name: 'Vanguard FTSE Europe ETF',            type: 'etf', issuer: 'Vanguard', category: 'international', expenseRatioPct: 0.06, aumB: 29.6, aumRead: { asOf: '2026-09-30', source: 'https://investor.vanguard.com/investment-products/etfs/profile/vgk' }, referencePrice: 89, yieldPct: 2.9, inceptionYear: 2005, indexTracked: 'FTSE Developed Europe All Cap', topHoldings: [], pageNote: 'Vanguard’s page for this fund shows no yield: its 30-day SEC yield reads “—”. Its payouts are on the page’s Distributions tab.', website: 'https://investor.vanguard.com/investment-products/etfs/profile/vgk', description: 'Developed Europe as a region — the one slice VEA and EFA do not let you hold on its own.' },
  { symbol: 'EWJ',  name: 'iShares MSCI Japan ETF',              type: 'etf', issuer: 'BlackRock', category: 'international', expenseRatioPct: 0.49, aumB: 22.7, aumAsOf: '2026-08-31', aumSource: '0001004726-26-010057', referencePrice: 98, yieldPct: 3.7, inceptionYear: 1996, indexTracked: 'MSCI Japan', topHoldings: [], website: 'https://www.ishares.com/us/products/239665/ishares-msci-japan-etf', description: 'Japan on its own — the largest single country weight inside VEA and EFA.' },
  { symbol: 'VYMI', name: 'Vanguard International High Dividend Yield ETF', type: 'etf', issuer: 'Vanguard', category: 'international', expenseRatioPct: 0.07, aumB: 21.4, aumRead: { asOf: '2026-09-30', source: 'https://investor.vanguard.com/investment-products/etfs/profile/vymi' }, referencePrice: 103, yieldPct: 3.6, inceptionYear: 2016, indexTracked: 'FTSE All-World ex US High Dividend Yield', topHoldings: [], pageNote: 'Vanguard’s page for this fund shows no yield: its 30-day SEC yield reads “—”. Its payouts are on the page’s Distributions tab.', website: 'https://investor.vanguard.com/investment-products/etfs/profile/vymi', description: 'Non-US large caps screened for high dividend yield — the international counterpart to VYM. Filed under international (D27): the currency exposure is the risk the band describes.' },
  { symbol: 'HEFA', name: 'iShares Currency Hedged MSCI EAFE ETF', type: 'etf', issuer: 'BlackRock', category: 'international', expenseRatioPct: 0.35, aumB: 7.53, aumAsOf: '2026-07-31', aumSource: '0001004726-26-008800', referencePrice: 47, yieldPct: 3.1, inceptionYear: 2014, indexTracked: 'MSCI EAFE 100% Hedged to USD', topHoldings: [], website: 'https://www.ishares.com/us/products/259622/ishares-currency-hedged-msci-eafe-etf', description: 'Developed international with the currency exposure hedged back to dollars — holds EFA plus FX forwards. Expense ratio is net of a contractual waiver (0.70% gross, 0.32 of it the underlying fund fee counted twice).' },
  // ── Sector ETFs ──────────────────────────────────────────────────────────────
  { symbol: 'XLK',  name: 'Technology Select Sector SPDR',     type: 'etf', issuer: 'State Street', category: 'sector', expenseRatioPct: 0.08, aumB: 124, aumAsOf: '2026-06-30', aumSource: '0001410368-26-089672', referencePrice: 270, yieldPct: 0.45, yieldRead: { asOf: '2026-10-20', kind: 'trailing', source: 'https://www.ssga.com/us/en/intermediary/etfs/state-street-technology-select-sector-spdr-etf-xlk' }, inceptionYear: 1998, indexTracked: 'Technology Select Sector', topHoldings: [ { symbol: 'NVDA', name: 'NVIDIA', weightPct: 15 }, { symbol: 'MSFT', name: 'Microsoft', weightPct: 14 }, { symbol: 'AAPL', name: 'Apple', weightPct: 13 }, { symbol: 'AVGO', name: 'Broadcom', weightPct: 6 }, { symbol: 'ORCL', name: 'Oracle', weightPct: 3 } ], website: 'https://www.sectorspdrs.com/mainfund/xlk', description: 'S&P 500 technology sector slice.', focusSector: 'technology', focusIndustry: 'Software, hardware & semiconductors' },
  { symbol: 'XLF',  name: 'Financial Select Sector SPDR',      type: 'etf', issuer: 'State Street', category: 'sector', expenseRatioPct: 0.08, aumB: 51.4, aumAsOf: '2026-06-30', aumSource: '0001410368-26-089671', referencePrice: 53, yieldPct: 1.48, yieldRead: { asOf: '2026-10-20', kind: 'trailing', source: 'https://www.ssga.com/us/en/intermediary/etfs/state-street-financial-select-sector-spdr-etf-xlf' }, inceptionYear: 1998, indexTracked: 'Financial Select Sector', topHoldings: [ { symbol: 'BRK-B', name: 'Berkshire Hathaway', weightPct: 13 }, { symbol: 'JPM', name: 'JPMorgan Chase', weightPct: 10 }, { symbol: 'V', name: 'Visa', weightPct: 7 }, { symbol: 'MA', name: 'Mastercard', weightPct: 6 }, { symbol: 'BAC', name: 'Bank of America', weightPct: 4 } ], website: 'https://www.sectorspdrs.com/mainfund/xlf', description: 'S&P 500 financials: banks, payments, insurers.', focusSector: 'financials', focusIndustry: 'Banks, insurers & payments' },
  { symbol: 'XLE',  name: 'Energy Select Sector SPDR',         type: 'etf', issuer: 'State Street', category: 'sector', expenseRatioPct: 0.08, aumB: 35.7, aumAsOf: '2026-06-30', aumSource: '0001410368-26-089509', referencePrice: 92, yieldPct: 2.24, yieldRead: { asOf: '2026-10-20', kind: 'trailing', source: 'https://www.ssga.com/us/en/intermediary/etfs/state-street-energy-select-sector-spdr-etf-xle' }, inceptionYear: 1998, indexTracked: 'Energy Select Sector', topHoldings: [ { symbol: 'XOM', name: 'Exxon Mobil', weightPct: 22 }, { symbol: 'CVX', name: 'Chevron', weightPct: 16 }, { symbol: 'COP', name: 'ConocoPhillips', weightPct: 8 }, { symbol: 'SLB', name: 'SLB', weightPct: 4 }, { symbol: 'EOG', name: 'EOG Resources', weightPct: 4 } ], website: 'https://www.sectorspdrs.com/mainfund/xle', description: 'S&P 500 energy sector — oil majors and services.', focusSector: 'energy', focusIndustry: 'Oil, gas & energy services' },
  { symbol: 'XLV',  name: 'Health Care Select Sector SPDR',    type: 'etf', issuer: 'State Street', category: 'sector', expenseRatioPct: 0.08, aumB: 40.6, aumAsOf: '2026-06-30', aumSource: '0001410368-26-089348', referencePrice: 150, yieldPct: 1.42, yieldRead: { asOf: '2026-10-20', kind: 'trailing', source: 'https://www.ssga.com/us/en/intermediary/etfs/state-street-health-care-select-sector-spdr-etf-xlv' }, inceptionYear: 1998, indexTracked: 'Health Care Select Sector', topHoldings: [ { symbol: 'LLY', name: 'Eli Lilly', weightPct: 12 }, { symbol: 'JNJ', name: 'Johnson & Johnson', weightPct: 8 }, { symbol: 'ABBV', name: 'AbbVie', weightPct: 7 }, { symbol: 'UNH', name: 'UnitedHealth', weightPct: 6 }, { symbol: 'MRK', name: 'Merck', weightPct: 5 } ], website: 'https://www.sectorspdrs.com/mainfund/xlv', description: 'S&P 500 healthcare: pharma, insurers, devices.', focusSector: 'healthcare', focusIndustry: 'Pharma, insurers & med-tech' },
  { symbol: 'XLI',  name: 'Industrial Select Sector SPDR',     type: 'etf', issuer: 'State Street', category: 'sector', expenseRatioPct: 0.08, aumB: 34, aumAsOf: '2026-06-30', aumSource: '0001410368-26-089138', referencePrice: 150, yieldPct: 1.13, yieldRead: { asOf: '2026-10-20', kind: 'trailing', source: 'https://www.ssga.com/us/en/intermediary/etfs/state-street-industrial-select-sector-spdr-etf-xli' }, inceptionYear: 1998, indexTracked: 'Industrial Select Sector', topHoldings: [], website: 'https://www.sectorspdrs.com/mainfund/xli', description: 'S&P 500 industrials: aerospace, machinery, transport.', focusSector: 'industrials', focusIndustry: 'Aerospace, machinery & transport' },
  { symbol: 'XLU',  name: 'Utilities Select Sector SPDR',      type: 'etf', issuer: 'State Street', category: 'sector', expenseRatioPct: 0.08, aumB: 23.1, aumAsOf: '2026-06-30', aumSource: '0001410368-26-089590', referencePrice: 84, yieldPct: 2.89, yieldRead: { asOf: '2026-10-20', kind: 'trailing', source: 'https://www.ssga.com/us/en/intermediary/etfs/state-street-utilities-select-sector-spdr-etf-xlu' }, inceptionYear: 1998, indexTracked: 'Utilities Select Sector', topHoldings: [], website: 'https://www.sectorspdrs.com/mainfund/xlu', description: 'S&P 500 utilities; data-center power demand theme.', focusSector: 'utilities', focusIndustry: 'Electric & multi-utilities' },
  { symbol: 'SMH',  name: 'VanEck Semiconductor ETF',          type: 'etf', issuer: 'VanEck',       category: 'sector', expenseRatioPct: 0.35, aumB: 77.2, aumAsOf: '2026-06-30', aumSource: '0001410368-26-086937', referencePrice: 300, yieldPct: 0.4, inceptionYear: 2000, indexTracked: 'MVIS US Listed Semiconductor 25', topHoldings: [ { symbol: 'NVDA', name: 'NVIDIA', weightPct: 20 }, { symbol: 'TSM', name: 'TSMC', weightPct: 12 }, { symbol: 'AVGO', name: 'Broadcom', weightPct: 8 }, { symbol: 'AMD', name: 'AMD', weightPct: 5 }, { symbol: 'ASML', name: 'ASML', weightPct: 5 } ], website: 'https://www.vaneck.com/us/en/investments/semiconductor-etf-smh/', description: 'Concentrated semiconductor pure play — the AI supply chain.', focusSector: 'technology', focusIndustry: 'Semiconductors' },
  { symbol: 'VNQ',  name: 'Vanguard Real Estate ETF',          type: 'etf', issuer: 'Vanguard',     category: 'sector', expenseRatioPct: 0.13, aumB: 35.9, aumRead: { asOf: '2026-09-30', source: 'https://investor.vanguard.com/investment-products/etfs/profile/vnq' }, referencePrice: 95, yieldPct: 2.89, yieldRead: { asOf: '2026-09-30', kind: 'effective', source: 'https://investor.vanguard.com/investment-products/etfs/profile/vnq' }, inceptionYear: 2004, indexTracked: 'MSCI US IMI Real Estate 25/50', topHoldings: [ { symbol: 'PLD', name: 'Prologis', weightPct: 6 }, { symbol: 'AMT', name: 'American Tower', weightPct: 5 }, { symbol: 'EQIX', name: 'Equinix', weightPct: 4 }, { symbol: 'WELL', name: 'Welltower', weightPct: 4 }, { symbol: 'O', name: 'Realty Income', weightPct: 3 } ], website: 'https://investor.vanguard.com/investment-products/etfs/profile/vnq', description: 'Broad US REIT exposure for income and diversification.', focusSector: 'real-estate', focusIndustry: 'Equity REITs' },
  { symbol: 'SOXX', name: 'iShares Semiconductor ETF',        type: 'etf', issuer: 'BlackRock',    category: 'sector', expenseRatioPct: 0.34, aumB: 47.8, aumAsOf: '2026-06-30', aumSource: '0002071691-26-019781',  referencePrice: 230, yieldPct: 0.7, inceptionYear: 2001, indexTracked: 'NYSE Semiconductor', topHoldings: [], website: 'https://www.ishares.com/us/products/239705/ishares-phlx-semiconductor-etf', description: 'Concentrated US-listed semiconductor makers and designers.', focusSector: 'technology', focusIndustry: 'Semiconductors' },
  { symbol: 'IGV',  name: 'iShares Expanded Tech-Software ETF', type: 'etf', issuer: 'BlackRock',  category: 'sector', expenseRatioPct: 0.39, aumB: 13.5, aumAsOf: '2026-06-30', aumSource: '0002071691-26-019778',   referencePrice: 95,  yieldPct: null, inceptionYear: 2001, indexTracked: 'S&P North American Expanded Technology Software', topHoldings: [], website: 'https://www.ishares.com/us/products/239771/ishares-north-american-techsoftware-etf', description: 'Application, systems, and infrastructure software makers.', focusSector: 'technology', focusIndustry: 'Software' },
  { symbol: 'HACK', name: 'Amplify Cybersecurity ETF',        type: 'etf', issuer: 'Amplify',      category: 'sector', expenseRatioPct: 0.60, aumB: 2.59, aumAsOf: '2026-06-30', aumSource: '0001193125-26-372674', referencePrice: 68,  yieldPct: null, inceptionYear: 2014, indexTracked: 'Nasdaq ISE Cyber Security Select', topHoldings: [], website: 'https://amplifyetfs.com/hack/', description: 'Pure-play cybersecurity hardware, software, and services.', focusSector: 'technology', focusIndustry: 'Cybersecurity' },
  { symbol: 'SKYY', name: 'First Trust Cloud Computing ETF',  type: 'etf', issuer: 'First Trust',  category: 'sector', expenseRatioPct: 0.60, aumB: 2.72, aumAsOf: '2026-06-30', aumSource: '0000940400-26-032772',   referencePrice: 105, yieldPct: null, inceptionYear: 2011, indexTracked: 'ISE CTA Cloud Computing', topHoldings: [], website: 'https://www.ftportfolios.com/retail/etf/etfsummary.aspx?Ticker=SKYY', description: 'Cloud infrastructure, platform, and software companies.', focusSector: 'technology', focusIndustry: 'Cloud Computing' },
  { symbol: 'XBI',  name: 'SPDR S&P Biotech ETF',             type: 'etf', issuer: 'State Street', category: 'sector', expenseRatioPct: 0.35, aumB: 10.7, aumAsOf: '2026-06-30', aumSource: '0001410368-26-089400',   referencePrice: 92,  yieldPct: null, inceptionYear: 2006, indexTracked: 'S&P Biotechnology Select Industry', topHoldings: [], website: 'https://www.ssga.com/us/en/individual/etfs/spdr-sp-biotech-etf-xbi', description: 'Equal-weighted US biotech — heavy small/mid-cap exposure.', focusSector: 'healthcare', focusIndustry: 'Biotechnology' },
  { symbol: 'IBB',  name: 'iShares Biotechnology ETF',        type: 'etf', issuer: 'BlackRock',    category: 'sector', expenseRatioPct: 0.44, aumB: 9.09, aumAsOf: '2026-06-30', aumSource: '0002071691-26-019768', referencePrice: 135, yieldPct: null, inceptionYear: 2001, indexTracked: 'NYSE Biotechnology', topHoldings: [], website: 'https://www.ishares.com/us/products/239699/ishares-nasdaq-biotechnology-etf', description: 'Cap-weighted biotech benchmark — large-cap tilt vs XBI.', focusSector: 'healthcare', focusIndustry: 'Biotechnology' },
  { symbol: 'IHI',  name: 'iShares U.S. Medical Devices ETF', type: 'etf', issuer: 'BlackRock',    category: 'sector', expenseRatioPct: 0.38, aumB: 3.02, aumAsOf: '2026-06-30', aumSource: '0001004726-26-007024',   referencePrice: 58,  yieldPct: 0.5, inceptionYear: 2006, indexTracked: 'Dow Jones U.S. Select Medical Equipment', topHoldings: [], website: 'https://www.ishares.com/us/products/239516/ishares-us-medical-devices-etf', description: 'Medical device and equipment manufacturers.', focusSector: 'healthcare', focusIndustry: 'Medical Devices' },
  { symbol: 'KBE',  name: 'SPDR S&P Bank ETF',                type: 'etf', issuer: 'State Street', category: 'sector', expenseRatioPct: 0.35, aumB: 1.48, aumAsOf: '2026-06-30', aumSource: '0001410368-26-089445',   referencePrice: 55,  yieldPct: 2.29, yieldRead: { asOf: '2026-10-20', kind: 'trailing', source: 'https://www.ssga.com/us/en/individual/etfs/state-street-spdr-sp-bank-etf-kbe' }, inceptionYear: 2005, indexTracked: 'S&P Banks Select Industry', topHoldings: [], website: 'https://www.ssga.com/us/en/individual/etfs/spdr-sp-bank-etf-kbe', description: 'Equal-weighted US banks, thrifts, and custody banks.', focusSector: 'financials', focusIndustry: 'Banks' },
  { symbol: 'KRE',  name: 'SPDR S&P Regional Banking ETF',    type: 'etf', issuer: 'State Street', category: 'sector', expenseRatioPct: 0.35, aumB: 4.74, aumAsOf: '2026-06-30', aumSource: '0001410368-26-089196', referencePrice: 62,  yieldPct: 2.28, yieldRead: { asOf: '2026-10-20', kind: 'trailing', source: 'https://www.ssga.com/us/en/individual/etfs/state-street-spdr-sp-regional-banking-etf-kre' }, inceptionYear: 2006, indexTracked: 'S&P Regional Banks Select Industry', topHoldings: [], website: 'https://www.ssga.com/us/en/individual/etfs/spdr-sp-regional-banking-etf-kre', description: 'Equal-weighted US regional banks.', focusSector: 'financials', focusIndustry: 'Regional Banks' },
  { symbol: 'IAI',  name: 'iShares U.S. Broker-Dealers ETF',  type: 'etf', issuer: 'BlackRock',    category: 'sector', expenseRatioPct: 0.38, aumB: 1.33, aumAsOf: '2026-06-30', aumSource: '0001004726-26-007034', referencePrice: 145, yieldPct: 1.0, inceptionYear: 2006, indexTracked: 'Dow Jones U.S. Select Investment Services', topHoldings: [], website: 'https://www.ishares.com/us/products/239504/ishares-us-brokerdealers-securities-exchanges-etf', description: 'Broker-dealers, exchanges, and capital-markets firms.', focusSector: 'financials', focusIndustry: 'Capital Markets' },
  { symbol: 'ITA',  name: 'iShares U.S. Aerospace & Defense ETF', type: 'etf', issuer: 'BlackRock', category: 'sector', expenseRatioPct: 0.38, aumB: 14.4, aumAsOf: '2026-06-30', aumSource: '0001004726-26-007012',  referencePrice: 145, yieldPct: 0.8, inceptionYear: 2006, indexTracked: 'Dow Jones U.S. Select Aerospace & Defense', topHoldings: [], website: 'https://www.ishares.com/us/products/239502/ishares-us-aerospace-defense-etf', description: 'Defense primes, aerospace manufacturers, and suppliers.', focusSector: 'industrials', focusIndustry: 'Aerospace & Defense' },
  { symbol: 'PAVE', name: 'Global X U.S. Infrastructure Development ETF', type: 'etf', issuer: 'Global X', category: 'sector', expenseRatioPct: 0.47, aumB: 13.5, aumAsOf: '2026-05-31', aumSource: '0002048251-26-006454', referencePrice: 42, yieldPct: 0.6, inceptionYear: 2017, indexTracked: 'Indxx U.S. Infrastructure Development', topHoldings: [], website: 'https://www.globalxetfs.com/funds/pave/', description: 'Construction, materials, and equipment behind US infrastructure.', focusSector: 'industrials', focusIndustry: 'Infrastructure' },
  { symbol: 'IYT',  name: 'iShares U.S. Transportation ETF',  type: 'etf', issuer: 'BlackRock',    category: 'sector', expenseRatioPct: 0.38, aumB: 2.23, aumAsOf: '2026-07-31', aumSource: '0001004726-26-008794', referencePrice: 72,  yieldPct: 1.1, inceptionYear: 2003, indexTracked: 'S&P Transportation Select Industry FMC', topHoldings: [], website: 'https://www.ishares.com/us/products/239506/ishares-transportation-average-etf', description: 'Railroads, truckers, airlines, and logistics.', focusSector: 'industrials', focusIndustry: 'Transportation' },
  { symbol: 'JETS', name: 'U.S. Global Jets ETF',             type: 'etf', issuer: 'U.S. Global',  category: 'sector', expenseRatioPct: 0.60, aumB: 0.959, aumAsOf: '2026-06-30', aumSource: '0001193125-26-370745',   referencePrice: 26,  yieldPct: null, inceptionYear: 2015, indexTracked: 'U.S. Global Jets', topHoldings: [], website: 'https://usglobaletfs.com/fund/jets/', description: 'Airlines, airports, and aircraft manufacturers.', focusSector: 'industrials', focusIndustry: 'Airlines' },
  { symbol: 'XOP',  name: 'SPDR S&P Oil & Gas Exploration ETF', type: 'etf', issuer: 'State Street', category: 'sector', expenseRatioPct: 0.35, aumB: 2.92, aumAsOf: '2026-06-30', aumSource: '0001410368-26-089276', referencePrice: 135, yieldPct: 1.56, yieldRead: { asOf: '2026-10-20', kind: 'trailing', source: 'https://www.ssga.com/us/en/individual/etfs/state-street-spdr-sp-oil-gas-exploration-production-etf-xop' }, inceptionYear: 2006, indexTracked: 'S&P Oil & Gas Exploration & Production Select Industry', topHoldings: [], website: 'https://www.ssga.com/us/en/individual/etfs/spdr-sp-oil-gas-exploration-production-etf-xop', description: 'Equal-weighted US oil & gas explorers and producers.', focusSector: 'energy', focusIndustry: 'Oil & Gas E&P' },
  { symbol: 'OIH',  name: 'VanEck Oil Services ETF',          type: 'etf', issuer: 'VanEck',       category: 'sector', expenseRatioPct: 0.35, aumB: 1.99, aumAsOf: '2026-06-30', aumSource: '0001410368-26-086988', referencePrice: 260, yieldPct: 1.2, inceptionYear: 2011, indexTracked: 'MVIS US Listed Oil Services 25', topHoldings: [], website: 'https://www.vaneck.com/us/en/investments/oil-services-etf-oih/', description: 'Oilfield services and drilling equipment companies.', focusSector: 'energy', focusIndustry: 'Oil Services' },
  { symbol: 'ICLN', name: 'iShares Global Clean Energy ETF',  type: 'etf', issuer: 'BlackRock',    category: 'sector', expenseRatioPct: 0.39, aumB: 2.31, aumAsOf: '2026-07-31', aumSource: '0001004726-26-008852', referencePrice: 14,  yieldPct: 1.3, inceptionYear: 2008, indexTracked: 'S&P Global Clean Energy', topHoldings: [], website: 'https://www.ishares.com/us/products/239738/ishares-global-clean-energy-etf', description: 'Global solar, wind, and renewable power producers.', focusSector: 'energy', focusIndustry: 'Clean Energy' },
  { symbol: 'TAN',  name: 'Invesco Solar ETF',                type: 'etf', issuer: 'Invesco',      category: 'sector', expenseRatioPct: 0.7, aumB: 2.29, aumAsOf: '2026-05-31', aumSource: '0001378872-26-001381',   referencePrice: 38,  yieldPct: null, inceptionYear: 2008, indexTracked: 'MAC Global Solar Energy', topHoldings: [], website: 'https://www.invesco.com/us/financial-products/etfs/product-detail?audienceType=Investor&ticker=TAN', description: 'Pure-play global solar energy value chain.', focusSector: 'energy', focusIndustry: 'Solar' },
  { symbol: 'URA',  name: 'Global X Uranium ETF',             type: 'etf', issuer: 'Global X',     category: 'sector', expenseRatioPct: 0.69, aumB: 5.44, aumAsOf: '2026-07-31', aumSource: '0002048251-26-008623',   referencePrice: 32,  yieldPct: null, inceptionYear: 2010, indexTracked: 'Solactive Global Uranium & Nuclear Components', topHoldings: [], website: 'https://www.globalxetfs.com/funds/ura/', description: 'Uranium miners and nuclear-fuel component makers.', focusSector: 'energy', focusIndustry: 'Uranium & Nuclear' },
  { symbol: 'GDX',  name: 'VanEck Gold Miners ETF',           type: 'etf', issuer: 'VanEck',       category: 'sector', expenseRatioPct: 0.51, aumB: 22.8, aumAsOf: '2026-06-30', aumSource: '0001410368-26-086986',  referencePrice: 44,  yieldPct: 1.0, inceptionYear: 2006, indexTracked: 'NYSE Arca Gold Miners', topHoldings: [], website: 'https://www.vaneck.com/us/en/investments/gold-miners-etf-gdx/', description: 'Large-cap global gold mining companies.', focusSector: 'materials', focusIndustry: 'Gold Miners' },
  { symbol: 'LIT',  name: 'Global X Lithium & Battery Tech ETF', type: 'etf', issuer: 'Global X',  category: 'sector', expenseRatioPct: 0.75, aumB: 1.51, aumAsOf: '2026-07-31', aumSource: '0002048251-26-008611',   referencePrice: 45,  yieldPct: null, inceptionYear: 2010, indexTracked: 'Solactive Global Lithium', topHoldings: [], website: 'https://www.globalxetfs.com/funds/lit/', description: 'Lithium mining through battery production.', focusSector: 'materials', focusIndustry: 'Lithium & Battery' },
  { symbol: 'XRT',  name: 'SPDR S&P Retail ETF',              type: 'etf', issuer: 'State Street', category: 'sector', expenseRatioPct: 0.35, aumB: 0.381, aumAsOf: '2026-06-30', aumSource: '0001410368-26-089535', referencePrice: 78,  yieldPct: 0.85, yieldRead: { asOf: '2026-10-20', kind: 'trailing', source: 'https://www.ssga.com/us/en/individual/etfs/state-street-spdr-sp-retail-etf-xrt' }, inceptionYear: 2006, indexTracked: 'S&P Retail Select Industry', topHoldings: [], website: 'https://www.ssga.com/us/en/individual/etfs/spdr-sp-retail-etf-xrt', description: 'Equal-weighted US retailers across formats.', focusSector: 'consumer-discretionary', focusIndustry: 'Retail' },
  { symbol: 'ITB',  name: 'iShares U.S. Home Construction ETF', type: 'etf', issuer: 'BlackRock',  category: 'sector', expenseRatioPct: 0.38, aumB: 2.6, aumAsOf: '2026-06-30', aumSource: '0001004726-26-007002', referencePrice: 105, yieldPct: 0.5, inceptionYear: 2006, indexTracked: 'Dow Jones U.S. Select Home Construction', topHoldings: [], website: 'https://www.ishares.com/us/products/239527/ishares-us-home-construction-etf', description: 'Homebuilders plus building products and home improvement.', focusSector: 'consumer-discretionary', focusIndustry: 'Homebuilders' },

  // ── T-070 / D27 additions, 2026-09-26 — the four GICS sectors the catalog could not tilt toward (see portfolioBuilder SECTOR_ETF) ──
  { symbol: 'XLC',  name: 'Communication Services Select Sector SPDR', type: 'etf', issuer: 'State Street', category: 'sector', expenseRatioPct: 0.08, aumB: 22.3, aumAsOf: '2026-06-30', aumSource: '0001410368-26-089424', referencePrice: 113, yieldPct: 1.25, yieldRead: { asOf: '2026-10-20', kind: 'trailing', source: 'https://www.ssga.com/us/en/intermediary/etfs/state-street-communication-services-select-sector-spdr-etf-xlc' }, inceptionYear: 2018, indexTracked: 'Communication Services Select Sector', topHoldings: [ { symbol: 'META', name: 'Meta Platforms', weightPct: 20 }, { symbol: 'GOOGL', name: 'Alphabet Class A', weightPct: 13 }, { symbol: 'GOOG', name: 'Alphabet Class C', weightPct: 10 }, { symbol: 'TTWO', name: 'Take-Two Interactive', weightPct: 5 }, { symbol: 'NFLX', name: 'Netflix', weightPct: 5 } ], website: 'https://www.sectorspdrs.com/mainfund/xlc', description: 'S&P 500 communication services: interactive media, telecom, entertainment.', focusSector: 'communication-services', focusIndustry: 'Interactive media, telecom & entertainment' },
  { symbol: 'XLP',  name: 'Consumer Staples Select Sector SPDR',       type: 'etf', issuer: 'State Street', category: 'sector', expenseRatioPct: 0.08, aumB: 13.6, aumAsOf: '2026-06-30', aumSource: '0001410368-26-089214', referencePrice: 82, yieldPct: 2.5, yieldRead: { asOf: '2026-10-20', kind: 'trailing', source: 'https://www.ssga.com/us/en/intermediary/etfs/state-street-consumer-staples-select-sector-spdr-etf-xlp' }, inceptionYear: 1998, indexTracked: 'Consumer Staples Select Sector', topHoldings: [ { symbol: 'WMT', name: 'Walmart', weightPct: 11 }, { symbol: 'COST', name: 'Costco', weightPct: 9 }, { symbol: 'PG', name: 'Procter & Gamble', weightPct: 7 }, { symbol: 'KO', name: 'Coca-Cola', weightPct: 7 }, { symbol: 'PM', name: 'Philip Morris', weightPct: 6 } ], website: 'https://www.sectorspdrs.com/mainfund/xlp', description: 'S&P 500 consumer staples: food, beverage, household products, staples retail.', focusSector: 'consumer-staples', focusIndustry: 'Food, beverage, household & staples retail' },
  { symbol: 'XLY',  name: 'Consumer Discretionary Select Sector SPDR', type: 'etf', issuer: 'State Street', category: 'sector', expenseRatioPct: 0.08, aumB: 22.6, aumAsOf: '2026-06-30', aumSource: '0001410368-26-089594', referencePrice: 111, yieldPct: 0.81, yieldRead: { asOf: '2026-10-20', kind: 'trailing', source: 'https://www.ssga.com/us/en/intermediary/etfs/state-street-consumer-discretionary-select-sector-spdr-etf-xly' }, inceptionYear: 1998, indexTracked: 'Consumer Discretionary Select Sector', topHoldings: [ { symbol: 'AMZN', name: 'Amazon', weightPct: 22 }, { symbol: 'TSLA', name: 'Tesla', weightPct: 20 }, { symbol: 'HD', name: 'Home Depot', weightPct: 6 }, { symbol: 'MCD', name: 'McDonald\u2019s', weightPct: 4 }, { symbol: 'TJX', name: 'TJX Companies', weightPct: 4 } ], website: 'https://www.sectorspdrs.com/mainfund/xly', description: 'S&P 500 consumer discretionary: e-commerce, autos, retail, restaurants, travel.', focusSector: 'consumer-discretionary', focusIndustry: 'E-commerce, autos, retail & restaurants' },
  { symbol: 'XLB',  name: 'Materials Select Sector SPDR',              type: 'etf', issuer: 'State Street', category: 'sector', expenseRatioPct: 0.08, aumB: 8.17, aumAsOf: '2026-06-30', aumSource: '0001410368-26-089261', referencePrice: 50, yieldPct: 1.69, yieldRead: { asOf: '2026-10-20', kind: 'trailing', source: 'https://www.ssga.com/us/en/intermediary/etfs/state-street-materials-select-sector-spdr-etf-xlb' }, inceptionYear: 1998, indexTracked: 'Materials Select Sector', topHoldings: [ { symbol: 'LIN', name: 'Linde', weightPct: 14 }, { symbol: 'NEM', name: 'Newmont', weightPct: 6 }, { symbol: 'FCX', name: 'Freeport-McMoRan', weightPct: 5 }, { symbol: 'CTVA', name: 'Corteva', weightPct: 5 }, { symbol: 'SHW', name: 'Sherwin-Williams', weightPct: 5 } ], website: 'https://www.sectorspdrs.com/mainfund/xlb', description: 'S&P 500 materials: industrial gases, chemicals, metals & mining.', focusSector: 'materials', focusIndustry: 'Chemicals, metals & mining' },
  // ── Bond ETFs ────────────────────────────────────────────────────────────────
  { symbol: 'BND', bondKind: 'aggregate',  name: 'Vanguard Total Bond Market ETF',    type: 'etf', issuer: 'Vanguard',  category: 'bond', expenseRatioPct: 0.03, aumB: 161.4, aumRead: { asOf: '2026-09-30', source: 'https://investor.vanguard.com/investment-products/etfs/profile/bnd' }, referencePrice: 74, yieldPct: 5.11, yieldRead: { asOf: '2026-10-19', kind: 'sec', source: 'https://investor.vanguard.com/investment-products/etfs/profile/bnd' }, inceptionYear: 2007, indexTracked: 'Bloomberg US Aggregate Float Adjusted', topHoldings: [], website: 'https://investor.vanguard.com/investment-products/etfs/profile/bnd', description: 'Total US investment-grade bond market — the core bond holding.' },
  { symbol: 'AGG', bondKind: 'aggregate',  name: 'iShares Core US Aggregate Bond ETF', type: 'etf', issuer: 'BlackRock', category: 'bond', expenseRatioPct: 0.03, aumB: 138, aumAsOf: '2026-08-31', aumSource: '0001410368-26-108090', referencePrice: 100, yieldPct: 4.2, inceptionYear: 2003, indexTracked: 'Bloomberg US Aggregate', topHoldings: [], website: 'https://www.ishares.com/us/products/239458/ishares-core-total-us-bond-market-etf', description: 'The iShares version of the total US bond market.' },
  // ── International + municipal bonds (short-list items 11/13, 2026-08-19) ──
  // Until this pass the catalog carried LQD and HYG and nothing else beyond
  // Treasuries and aggregates: no international exposure at all, and no munis,
  // which meant the tax-equivalent-yield question — the entire reason a
  // taxable investor holds a muni — could not even be asked.
  { symbol: 'BNDX', bondKind: 'international', name: 'Vanguard Total International Bond ETF', type: 'etf', issuer: 'Vanguard',  category: 'bond', expenseRatioPct: 0.07, aumB: 82.9, aumRead: { asOf: '2026-09-30', source: 'https://investor.vanguard.com/investment-products/etfs/profile/bndx' }, referencePrice: 49, yieldPct: 3.88, yieldRead: { asOf: '2026-10-19', kind: 'sec', source: 'https://investor.vanguard.com/investment-products/etfs/profile/bndx' }, inceptionYear: 2013, indexTracked: 'Bloomberg Global Aggregate ex-USD (USD Hedged)', topHoldings: [], website: 'https://investor.vanguard.com/investment-products/etfs/profile/bndx', description: 'Investment-grade bonds outside the US, currency-HEDGED — the hedge is the point: unhedged foreign bonds are mostly an FX bet wearing a bond label.' },
  { symbol: 'IAGG', bondKind: 'international', name: 'iShares Core International Aggregate Bond ETF', type: 'etf', issuer: 'BlackRock', category: 'bond', expenseRatioPct: 0.07, aumB: 11.2, aumAsOf: '2026-07-31', aumSource: '0001410368-26-099845', referencePrice: 49, yieldPct: 3.3, inceptionYear: 2015, indexTracked: 'Bloomberg Global Aggregate ex-USD (USD Hedged)', topHoldings: [], website: 'https://www.ishares.com/us/products/280072/', description: 'The iShares hedged international aggregate — BNDX’s counterpart.' },
  { symbol: 'BWX', bondKind: 'international',  name: 'SPDR Bloomberg International Treasury Bond ETF', type: 'etf', issuer: 'State Street', category: 'bond', expenseRatioPct: 0.35, aumB: 1.35, aumAsOf: '2026-06-30', aumSource: '0001410368-26-089157', referencePrice: 23, yieldPct: 2.46, yieldRead: { asOf: '2026-10-20', kind: 'trailing', source: 'https://www.ssga.com/us/en/individual/etfs/state-street-spdr-bloomberg-international-treasury-bond-etf-bwx' }, inceptionYear: 2007, indexTracked: 'Bloomberg Global Treasury ex-US Capped', topHoldings: [], website: 'https://www.ssga.com/us/en/individual/etfs/spdr-bloomberg-international-treasury-bond-etf-bwx', description: 'Foreign sovereign debt, UNHEDGED — returns are the bond yield plus or minus the dollar, which usually dominates.' },
  { symbol: 'EMB', bondKind: 'international',  name: 'iShares J.P. Morgan USD Emerging Markets Bond ETF', type: 'etf', issuer: 'BlackRock', category: 'bond', expenseRatioPct: 0.39, aumB: 14.6, aumAsOf: '2026-07-31', aumSource: '0001410368-26-099861', referencePrice: 90, yieldPct: 6.2, inceptionYear: 2007, indexTracked: 'J.P. Morgan EMBI Global Core', topHoldings: [], website: 'https://www.ishares.com/us/products/239572/', description: 'Emerging-market sovereign debt issued in DOLLARS — credit risk without the local-currency risk.' },
  { symbol: 'VWOB', bondKind: 'international', name: 'Vanguard Emerging Markets Government Bond ETF', type: 'etf', issuer: 'Vanguard', category: 'bond', expenseRatioPct: 0.15, aumB: 6.1, aumRead: { asOf: '2026-09-30', source: 'https://investor.vanguard.com/investment-products/etfs/profile/vwob' }, referencePrice: 63, yieldPct: 6.67, yieldRead: { asOf: '2026-10-19', kind: 'sec', source: 'https://investor.vanguard.com/investment-products/etfs/profile/vwob' }, inceptionYear: 2013, indexTracked: 'Bloomberg USD Emerging Markets Government RIC Capped', topHoldings: [], website: 'https://investor.vanguard.com/investment-products/etfs/profile/vwob', description: 'The cheaper dollar-denominated EM sovereign fund — same exposure as EMB at roughly half the fee.' },
  { symbol: 'MUB', bondKind: 'municipal',  name: 'iShares National Muni Bond ETF', type: 'etf', issuer: 'BlackRock', category: 'bond', expenseRatioPct: 0.05, aumB: 45.4, aumAsOf: '2026-08-31', aumSource: '0002071691-26-024227', referencePrice: 107, yieldPct: 3.3, inceptionYear: 2007, indexTracked: 'ICE AMT-Free US National Municipal', topHoldings: [], website: 'https://www.ishares.com/us/products/239766/', description: 'National investment-grade munis — interest is exempt from federal income tax, which is why its headline yield understates what a taxable investor keeps.' },
  { symbol: 'VTEB', bondKind: 'municipal', name: 'Vanguard Tax-Exempt Bond ETF', type: 'etf', issuer: 'Vanguard', category: 'bond', expenseRatioPct: 0.03, aumB: 49.6, aumRead: { asOf: '2026-09-30', source: 'https://investor.vanguard.com/investment-products/etfs/profile/vteb' }, referencePrice: 50, yieldPct: 4.33, yieldRead: { asOf: '2026-10-19', kind: 'sec', source: 'https://investor.vanguard.com/investment-products/etfs/profile/vteb' }, inceptionYear: 2015, indexTracked: 'S&P National AMT-Free Municipal Bond', topHoldings: [], website: 'https://investor.vanguard.com/investment-products/etfs/profile/vteb', description: 'Vanguard’s national muni fund — like MUB, it tracks a national AMT-free municipal index.' },
  { symbol: 'TFI', bondKind: 'municipal',  name: 'SPDR Nuveen Bloomberg Municipal Bond ETF', type: 'etf', issuer: 'State Street', category: 'bond', expenseRatioPct: 0.23, aumB: 3.12, aumAsOf: '2026-06-30', aumSource: '0001410368-26-089234', referencePrice: 46, yieldPct: 3.73, yieldRead: { asOf: '2026-10-20', kind: 'trailing', source: 'https://www.ssga.com/us/en/individual/etfs/state-street-spdr-nuveen-ice-municipal-bond-etf-tfi' }, inceptionYear: 2007, indexTracked: 'Bloomberg Municipal Managed Money', topHoldings: [], website: 'https://www.ssga.com/us/en/individual/etfs/spdr-nuveen-bloomberg-municipal-bond-etf-tfi', description: 'A third national muni option, longer duration than MUB/VTEB and priced accordingly.' },
  { symbol: 'TLT', bondKind: 'treasury',  name: 'iShares 20+ Year Treasury Bond ETF', type: 'etf', issuer: 'BlackRock', category: 'bond', expenseRatioPct: 0.15, aumB: 47, aumAsOf: '2026-08-31', aumSource: '0002071691-26-024225', referencePrice: 90, yieldPct: 4.6, inceptionYear: 2002, indexTracked: 'ICE US Treasury 20+ Year', topHoldings: [], website: 'https://www.ishares.com/us/products/239454/ishares-20-year-treasury-bond-etf', description: 'Long-duration Treasuries — maximum interest-rate sensitivity.' },
  { symbol: 'IEF', bondKind: 'treasury',  name: 'iShares 7-10 Year Treasury Bond ETF', type: 'etf', issuer: 'BlackRock', category: 'bond', expenseRatioPct: 0.15, aumB: 41.8, aumAsOf: '2026-08-31', aumSource: '0002071691-26-024228', referencePrice: 95, yieldPct: 4.1, inceptionYear: 2002, indexTracked: 'ICE US Treasury 7-10 Year', topHoldings: [], website: 'https://www.ishares.com/us/products/239456/ishares-7-10-year-treasury-bond-etf', description: 'Intermediate Treasuries — the belly of the curve.' },
  { symbol: 'SHY', bondKind: 'treasury',  name: 'iShares 1-3 Year Treasury Bond ETF', type: 'etf', issuer: 'BlackRock', category: 'bond', expenseRatioPct: 0.15, aumB: 25.9, aumAsOf: '2026-08-31', aumSource: '0002071691-26-024219', referencePrice: 82, yieldPct: 4.3, inceptionYear: 2002, indexTracked: 'ICE US Treasury 1-3 Year', topHoldings: [], website: 'https://www.ishares.com/us/products/239452/ishares-1-3-year-treasury-bond-etf', description: 'Short Treasuries — cash-like with minimal duration risk.' },
  { symbol: 'IEI', bondKind: 'treasury',  name: 'iShares 3-7 Year Treasury Bond ETF', type: 'etf', issuer: 'BlackRock', category: 'bond', expenseRatioPct: 0.15, aumB: 17.7, aumAsOf: '2026-08-31', aumSource: '0002071691-26-024220', referencePrice: 117, yieldPct: 4.2, inceptionYear: 2007, indexTracked: 'ICE US Treasury 3-7 Year', topHoldings: [], website: 'https://www.ishares.com/us/products/239455/ishares-37-year-treasury-bond-etf', description: 'The duration gap between SHY and IEF — the closest fund match to the 5-year point on the curve.' },
  { symbol: 'SGOV', bondKind: 'treasury', name: 'iShares 0-3 Month Treasury Bond ETF', type: 'etf', issuer: 'BlackRock', category: 'bond', expenseRatioPct: 0.09, aumB: 106, aumAsOf: '2026-08-31', aumSource: '0002071691-26-024226', referencePrice: 101, yieldPct: 3.7, inceptionYear: 2020, indexTracked: 'ICE US Treasury 0-3 Month', topHoldings: [], website: 'https://www.ishares.com/us/products/314116/ishares-0-3-month-treasury-bond-etf', description: 'Bills maturing within 3 months — the closest fund match to the 13-week T-bill yield; lowest expense ratio of the near-cash Treasury funds.' },
  { symbol: 'BIL', bondKind: 'treasury',  name: 'SPDR Bloomberg 1-3 Month T-Bill ETF', type: 'etf', issuer: 'State Street', category: 'bond', expenseRatioPct: 0.14, aumB: 47.1, aumAsOf: '2026-06-30', aumSource: '0001410368-26-089537', referencePrice: 92, yieldPct: 3.66, yieldRead: { asOf: '2026-10-20', kind: 'trailing', source: 'https://www.ssga.com/us/en/intermediary/etfs/state-street-spdr-bloomberg-1-3-month-t-bill-etf-bil' }, inceptionYear: 2007, indexTracked: 'Bloomberg 1-3 Month US Treasury Bill', topHoldings: [], website: 'https://www.ssga.com/us/en/intermediary/etfs/state-street-spdr-bloomberg-1-3-month-t-bill-etf-bil', description: 'The longer-running near-cash T-bill fund — same duration range as SGOV, different sponsor and index.' },
  { symbol: 'LQD', bondKind: 'corporate',  name: 'iShares iBoxx Investment Grade Corporate ETF', type: 'etf', issuer: 'BlackRock', category: 'bond', expenseRatioPct: 0.14, aumB: 32, aumAsOf: '2026-08-31', aumSource: '0001410368-26-108086', referencePrice: 110, yieldPct: 4.9, inceptionYear: 2002, indexTracked: 'Markit iBoxx USD Liquid IG', topHoldings: [], website: 'https://www.ishares.com/us/products/239566/ishares-iboxx-investment-grade-corporate-bond-etf', description: 'Investment-grade corporate credit benchmark.' },
  { symbol: 'HYG', bondKind: 'high-yield',  name: 'iShares iBoxx High Yield Corporate ETF', type: 'etf', issuer: 'BlackRock', category: 'bond', expenseRatioPct: 0.49, aumB: 16.2, aumAsOf: '2026-08-31', aumSource: '0001410368-26-108075', referencePrice: 80, yieldPct: 6.6, inceptionYear: 2007, indexTracked: 'Markit iBoxx USD Liquid HY', topHoldings: [], website: 'https://www.ishares.com/us/products/239565/ishares-iboxx-high-yield-corporate-bond-etf', description: 'High-yield ("junk") corporate bonds — credit risk premium.' },
  { symbol: 'TIP', bondKind: 'inflation',  name: 'iShares TIPS Bond ETF',             type: 'etf', issuer: 'BlackRock', category: 'bond', expenseRatioPct: 0.18, aumB: 14.6, aumAsOf: '2026-07-31', aumSource: '0002071691-26-023019', referencePrice: 110, yieldPct: 3.3, inceptionYear: 2003, indexTracked: 'Bloomberg US TIPS', topHoldings: [], website: 'https://www.ishares.com/us/products/239467/ishares-tips-bond-etf', description: 'Inflation-protected Treasuries.' },

  // ── T-070 / D27 additions, 2026-09-26 — exposures with no representative above ──
  { symbol: 'VCSH', bondKind: 'corporate', name: 'Vanguard Short-Term Corporate Bond ETF', type: 'etf', issuer: 'Vanguard', category: 'bond', expenseRatioPct: 0.03, aumB: 43.9, aumRead: { asOf: '2026-09-30', source: 'https://investor.vanguard.com/investment-products/etfs/profile/vcsh' }, referencePrice: 77, yieldPct: 5.44, yieldRead: { asOf: '2026-10-19', kind: 'sec', source: 'https://investor.vanguard.com/investment-products/etfs/profile/vcsh' }, inceptionYear: 2009, indexTracked: 'Bloomberg US 1-5 Year Corporate', topHoldings: [], website: 'https://investor.vanguard.com/investment-products/etfs/profile/vcsh', description: 'Short-term (1–5 year) investment-grade corporate credit — the short end of the ladder LQD does not cover.' },
  { symbol: 'VMBS', bondKind: 'mbs', name: 'Vanguard Mortgage-Backed Securities ETF', type: 'etf', issuer: 'Vanguard', category: 'bond', expenseRatioPct: 0.03, aumB: 15.5, aumRead: { asOf: '2026-09-30', source: 'https://investor.vanguard.com/investment-products/etfs/profile/vmbs' }, referencePrice: 45, yieldPct: 4.47, yieldRead: { asOf: '2026-10-19', kind: 'sec', source: 'https://investor.vanguard.com/investment-products/etfs/profile/vmbs' }, inceptionYear: 2009, indexTracked: 'Bloomberg US MBS Float Adjusted', topHoldings: [], website: 'https://investor.vanguard.com/investment-products/etfs/profile/vmbs', description: 'Agency mortgage-backed securities (GNMA, FNMA, FHLMC) as a standalone holding — BND and AGG carry them only inside the aggregate.' },
  { symbol: 'VTIP', bondKind: 'inflation', name: 'Vanguard Short-Term Inflation-Protected Securities ETF', type: 'etf', issuer: 'Vanguard', category: 'bond', expenseRatioPct: 0.03, aumB: 20.9, aumRead: { asOf: '2026-09-30', source: 'https://investor.vanguard.com/investment-products/etfs/profile/vtip' }, referencePrice: 49, yieldPct: 2.36, yieldRead: { asOf: '2026-10-15', kind: 'sec', source: 'https://investor.vanguard.com/investment-products/etfs/profile/vtip' }, inceptionYear: 2012, indexTracked: 'Bloomberg US Treasury TIPS 0-5 Year', topHoldings: [], website: 'https://investor.vanguard.com/investment-products/etfs/profile/vtip', description: 'Short-duration TIPS — inflation protection without the long-bond duration of TIP.' },
  { symbol: 'EMLC', bondKind: 'international', name: 'VanEck J.P. Morgan EM Local Currency Bond ETF', type: 'etf', issuer: 'VanEck', category: 'bond', expenseRatioPct: 0.30, aumB: 4.87, aumAsOf: '2026-06-30', aumSource: '0001410368-26-086966', referencePrice: 25, yieldPct: 6.4, inceptionYear: 2010, indexTracked: 'J.P. Morgan GBI-EM Global Core', topHoldings: [], website: 'https://www.vaneck.com/us/en/investments/jp-morgan-em-local-currency-bond-etf-emlc/', description: 'Emerging-market sovereign debt in LOCAL currencies — credit risk plus FX risk, unlike the dollar-denominated EMB and VWOB. Expense ratio is net of a contractual waiver (0.31% gross).' },
  { symbol: 'BKLN', bondKind: 'loan', name: 'Invesco Senior Loan ETF',                  type: 'etf', issuer: 'Invesco', category: 'bond', expenseRatioPct: 0.65, aumB: 7.16, aumAsOf: '2026-05-31', aumSource: '0001378872-26-001409', referencePrice: 21, yieldPct: 6.4, inceptionYear: 2011, indexTracked: 'Morningstar LSTA US Leveraged Loan 100', topHoldings: [], website: 'https://www.invesco.com/us/en/financial-products/etfs/invesco-senior-loan-etf.html', description: 'Senior secured floating-rate bank loans — below investment grade, and the coupon resets with short rates; the only floating-rate row here. Filed under bond by owner ruling (D27). Expense ratio is net of a contractual waiver (0.67% gross).' },

  // ── Target-maturity (defined-maturity) bond ETFs — T-486, D254, 2026-12-22 ──
  //
  // The bond-ladder planner's ETF rungs: each fund holds bonds maturing in one
  // stated year and terminates that December with a final distribution. Every
  // figure below was verified against primary SEC sources on 2026-12-22, from
  // this build's own fetches:
  //   · names + maturity years: each series' own EDGAR record (browse-edgar by
  //     series CIK, e.g. S000067562 → "iShares iBonds Dec 2027 Term Treasury ETF")
  //   · expense ratios: the SEC Risk/Return datasets via `npm run fund-fees --
  //     --symbols …` — Treasury series 0.07, corporate + muni 0.10, no waivers,
  //     no loads (accessions 0001193125-26-064179 and 0001193125-26-326439)
  //   · indexes: read verbatim from those 485BPOS filings (the muni index drops
  //     "Dec" from its name for the 2029-2032 vintages — that is the filings'
  //     own inconsistency, copied as filed)
  //   · inceptionYear: the series' first 485 registration year, Q4 registrations
  //     cross-checked against the first NPORT-P (a Dec registration lists the
  //     next year)
  //   · aumB: each fund's July 2026 NPORT-P net assets via fundFacts.generated.json
  //     (approximate convention — no aumAsOf, since the accession was not kept)
  //
  // ⚠ Quotability was NOT probed before these rows were written — the D27 probe
  // needs the owner's machine (provider keys). Each fund files N-PORT currently
  // and the family hub lists them all, so existence is evidenced; the owner's
  // quote probe at merge is the remaining D27 step. referencePrice 25 is the
  // series' issue price, an explicit approximation (every iBonds fund lists at
  // $25 and trades near it) — live quotes replace it, and keyless readers see
  // the amber ref tag. yieldPct is null because no yield has been read: iShares'
  // site is not readable by software (D141), so under D166 only the link shows.
  // website is the issuer's iBonds hub — per-fund pages exist on ishares.com but
  // their URLs carry product ids software here may not crawl for; the hub lists
  // every fund by ticker.
  { symbol: 'IBTH', name: 'iShares iBonds Dec 2027 Term Treasury ETF', type: 'etf', issuer: 'BlackRock', category: 'bond-target', bondKind: 'treasury', terminationYear: 2027, expenseRatioPct: 0.07, aumB: 2.15, referencePrice: 25, yieldPct: null, inceptionYear: 2020, indexTracked: 'ICE 2027 Maturity US Treasury Index', topHoldings: [], website: 'https://www.blackrock.com/us/financial-professionals/investments/products/ibonds', description: 'US Treasuries maturing in 2027; built to terminate in December 2027 with a final distribution.' },
  { symbol: 'IBTI', name: 'iShares iBonds Dec 2028 Term Treasury ETF', type: 'etf', issuer: 'BlackRock', category: 'bond-target', bondKind: 'treasury', terminationYear: 2028, expenseRatioPct: 0.07, aumB: 1.67, referencePrice: 25, yieldPct: null, inceptionYear: 2020, indexTracked: 'ICE 2028 Maturity US Treasury Index', topHoldings: [], website: 'https://www.blackrock.com/us/financial-professionals/investments/products/ibonds', description: 'US Treasuries maturing in 2028; built to terminate in December 2028 with a final distribution.' },
  { symbol: 'IBTJ', name: 'iShares iBonds Dec 2029 Term Treasury ETF', type: 'etf', issuer: 'BlackRock', category: 'bond-target', bondKind: 'treasury', terminationYear: 2029, expenseRatioPct: 0.07, aumB: 1.22, referencePrice: 25, yieldPct: null, inceptionYear: 2020, indexTracked: 'ICE 2029 Maturity US Treasury Index', topHoldings: [], website: 'https://www.blackrock.com/us/financial-professionals/investments/products/ibonds', description: 'US Treasuries maturing in 2029; built to terminate in December 2029 with a final distribution.' },
  { symbol: 'IBTK', name: 'iShares iBonds Dec 2030 Term Treasury ETF', type: 'etf', issuer: 'BlackRock', category: 'bond-target', bondKind: 'treasury', terminationYear: 2030, expenseRatioPct: 0.07, aumB: 0.86, referencePrice: 25, yieldPct: null, inceptionYear: 2020, indexTracked: 'ICE 2030 Maturity US Treasury Index', topHoldings: [], website: 'https://www.blackrock.com/us/financial-professionals/investments/products/ibonds', description: 'US Treasuries maturing in 2030; built to terminate in December 2030 with a final distribution.' },
  { symbol: 'IBTL', name: 'iShares iBonds Dec 2031 Term Treasury ETF', type: 'etf', issuer: 'BlackRock', category: 'bond-target', bondKind: 'treasury', terminationYear: 2031, expenseRatioPct: 0.07, aumB: 0.55, referencePrice: 25, yieldPct: null, inceptionYear: 2021, indexTracked: 'ICE 2031 Maturity US Treasury Index', topHoldings: [], website: 'https://www.blackrock.com/us/financial-professionals/investments/products/ibonds', description: 'US Treasuries maturing in 2031; built to terminate in December 2031 with a final distribution.' },
  { symbol: 'IBTM', name: 'iShares iBonds Dec 2032 Term Treasury ETF', type: 'etf', issuer: 'BlackRock', category: 'bond-target', bondKind: 'treasury', terminationYear: 2032, expenseRatioPct: 0.07, aumB: 0.53, referencePrice: 25, yieldPct: null, inceptionYear: 2022, indexTracked: 'ICE 2032 Maturity US Treasury Index', topHoldings: [], website: 'https://www.blackrock.com/us/financial-professionals/investments/products/ibonds', description: 'US Treasuries maturing in 2032; built to terminate in December 2032 with a final distribution.' },
  { symbol: 'IBTO', name: 'iShares iBonds Dec 2033 Term Treasury ETF', type: 'etf', issuer: 'BlackRock', category: 'bond-target', bondKind: 'treasury', terminationYear: 2033, expenseRatioPct: 0.07, aumB: 0.45, referencePrice: 25, yieldPct: null, inceptionYear: 2023, indexTracked: 'ICE 2033 Maturity US Treasury Index', topHoldings: [], website: 'https://www.blackrock.com/us/financial-professionals/investments/products/ibonds', description: 'US Treasuries maturing in 2033; built to terminate in December 2033 with a final distribution.' },
  { symbol: 'IBTP', name: 'iShares iBonds Dec 2034 Term Treasury ETF', type: 'etf', issuer: 'BlackRock', category: 'bond-target', bondKind: 'treasury', terminationYear: 2034, expenseRatioPct: 0.07, aumB: 0.27, referencePrice: 25, yieldPct: null, inceptionYear: 2024, indexTracked: 'ICE 2034 Maturity US Treasury Index', topHoldings: [], website: 'https://www.blackrock.com/us/financial-professionals/investments/products/ibonds', description: 'US Treasuries maturing in 2034; built to terminate in December 2034 with a final distribution.' },
  { symbol: 'IBTQ', name: 'iShares iBonds Dec 2035 Term Treasury ETF', type: 'etf', issuer: 'BlackRock', category: 'bond-target', bondKind: 'treasury', terminationYear: 2035, expenseRatioPct: 0.07, aumB: 0.22, referencePrice: 25, yieldPct: null, inceptionYear: 2025, indexTracked: 'ICE 2035 Maturity US Treasury Index', topHoldings: [], website: 'https://www.blackrock.com/us/financial-professionals/investments/products/ibonds', description: 'US Treasuries maturing in 2035; built to terminate in December 2035 with a final distribution.' },
  { symbol: 'IBDS', name: 'iShares iBonds Dec 2027 Term Corporate ETF', type: 'etf', issuer: 'BlackRock', category: 'bond-target', bondKind: 'corporate', terminationYear: 2027, expenseRatioPct: 0.10, aumB: 3.79, referencePrice: 25, yieldPct: null, inceptionYear: 2017, indexTracked: 'Bloomberg December 2027 Maturity Corporate Index', topHoldings: [], website: 'https://www.blackrock.com/us/financial-professionals/investments/products/ibonds', description: 'Investment-grade corporate bonds maturing in 2027; terminates December 2027 with a final distribution.' },
  { symbol: 'IBDT', name: 'iShares iBonds Dec 2028 Term Corporate ETF', type: 'etf', issuer: 'BlackRock', category: 'bond-target', bondKind: 'corporate', terminationYear: 2028, expenseRatioPct: 0.10, aumB: 3.83, referencePrice: 25, yieldPct: null, inceptionYear: 2018, indexTracked: 'Bloomberg December 2028 Maturity Corporate Index', topHoldings: [], website: 'https://www.blackrock.com/us/financial-professionals/investments/products/ibonds', description: 'Investment-grade corporate bonds maturing in 2028; terminates December 2028 with a final distribution.' },
  { symbol: 'IBDU', name: 'iShares iBonds Dec 2029 Term Corporate ETF', type: 'etf', issuer: 'BlackRock', category: 'bond-target', bondKind: 'corporate', terminationYear: 2029, expenseRatioPct: 0.10, aumB: 3.73, referencePrice: 25, yieldPct: null, inceptionYear: 2019, indexTracked: 'Bloomberg December 2029 Maturity Corporate Index', topHoldings: [], website: 'https://www.blackrock.com/us/financial-professionals/investments/products/ibonds', description: 'Investment-grade corporate bonds maturing in 2029; terminates December 2029 with a final distribution.' },
  { symbol: 'IBDV', name: 'iShares iBonds Dec 2030 Term Corporate ETF', type: 'etf', issuer: 'BlackRock', category: 'bond-target', bondKind: 'corporate', terminationYear: 2030, expenseRatioPct: 0.10, aumB: 3.04, referencePrice: 25, yieldPct: null, inceptionYear: 2020, indexTracked: 'Bloomberg December 2030 Maturity Corporate Index', topHoldings: [], website: 'https://www.blackrock.com/us/financial-professionals/investments/products/ibonds', description: 'Investment-grade corporate bonds maturing in 2030; terminates December 2030 with a final distribution.' },
  { symbol: 'IBDW', name: 'iShares iBonds Dec 2031 Term Corporate ETF', type: 'etf', issuer: 'BlackRock', category: 'bond-target', bondKind: 'corporate', terminationYear: 2031, expenseRatioPct: 0.10, aumB: 2.36, referencePrice: 25, yieldPct: null, inceptionYear: 2021, indexTracked: 'Bloomberg December 2031 Maturity Corporate Index', topHoldings: [], website: 'https://www.blackrock.com/us/financial-professionals/investments/products/ibonds', description: 'Investment-grade corporate bonds maturing in 2031; terminates December 2031 with a final distribution.' },
  { symbol: 'IBDX', name: 'iShares iBonds Dec 2032 Term Corporate ETF', type: 'etf', issuer: 'BlackRock', category: 'bond-target', bondKind: 'corporate', terminationYear: 2032, expenseRatioPct: 0.10, aumB: 1.64, referencePrice: 25, yieldPct: null, inceptionYear: 2022, indexTracked: 'Bloomberg December 2032 Maturity Corporate Index', topHoldings: [], website: 'https://www.blackrock.com/us/financial-professionals/investments/products/ibonds', description: 'Investment-grade corporate bonds maturing in 2032; terminates December 2032 with a final distribution.' },
  { symbol: 'IBDY', name: 'iShares iBonds Dec 2033 Term Corporate ETF', type: 'etf', issuer: 'BlackRock', category: 'bond-target', bondKind: 'corporate', terminationYear: 2033, expenseRatioPct: 0.10, aumB: 1.07, referencePrice: 25, yieldPct: null, inceptionYear: 2023, indexTracked: 'Bloomberg December 2033 Maturity Corporate Index', topHoldings: [], website: 'https://www.blackrock.com/us/financial-professionals/investments/products/ibonds', description: 'Investment-grade corporate bonds maturing in 2033; terminates December 2033 with a final distribution.' },
  { symbol: 'IBDZ', name: 'iShares iBonds Dec 2034 Term Corporate ETF', type: 'etf', issuer: 'BlackRock', category: 'bond-target', bondKind: 'corporate', terminationYear: 2034, expenseRatioPct: 0.10, aumB: 0.84, referencePrice: 25, yieldPct: null, inceptionYear: 2024, indexTracked: 'Bloomberg December 2034 Maturity Corporate Index', topHoldings: [], website: 'https://www.blackrock.com/us/financial-professionals/investments/products/ibonds', description: 'Investment-grade corporate bonds maturing in 2034; terminates December 2034 with a final distribution.' },
  { symbol: 'IBCA', name: 'iShares iBonds Dec 2035 Term Corporate ETF', type: 'etf', issuer: 'BlackRock', category: 'bond-target', bondKind: 'corporate', terminationYear: 2035, expenseRatioPct: 0.10, aumB: 0.08, referencePrice: 25, yieldPct: null, inceptionYear: 2025, indexTracked: 'Bloomberg December 2035 Maturity Corporate Index', topHoldings: [], website: 'https://www.blackrock.com/us/financial-professionals/investments/products/ibonds', description: 'Investment-grade corporate bonds maturing in 2035; terminates December 2035 with a final distribution.' },
  { symbol: 'IBMP', name: 'iShares iBonds Dec 2027 Term Muni Bond ETF', type: 'etf', issuer: 'BlackRock', category: 'bond-target', bondKind: 'municipal', terminationYear: 2027, expenseRatioPct: 0.10, aumB: 0.63, referencePrice: 25, yieldPct: null, inceptionYear: 2019, indexTracked: 'S&P AMT-Free Municipal Series Callable-Adjusted Dec 2027 Index', topHoldings: [], website: 'https://www.blackrock.com/us/financial-professionals/investments/products/ibonds', description: 'AMT-free municipal bonds maturing in 2027 — interest generally exempt from federal income tax; terminates December 2027.' },
  { symbol: 'IBMQ', name: 'iShares iBonds Dec 2028 Term Muni Bond ETF', type: 'etf', issuer: 'BlackRock', category: 'bond-target', bondKind: 'municipal', terminationYear: 2028, expenseRatioPct: 0.10, aumB: 0.64, referencePrice: 25, yieldPct: null, inceptionYear: 2019, indexTracked: 'S&P AMT-Free Municipal Series Callable-Adjusted Dec 2028 Index', topHoldings: [], website: 'https://www.blackrock.com/us/financial-professionals/investments/products/ibonds', description: 'AMT-free municipal bonds maturing in 2028 — interest generally exempt from federal income tax; terminates December 2028.' },
  { symbol: 'IBMR', name: 'iShares iBonds Dec 2029 Term Muni Bond ETF', type: 'etf', issuer: 'BlackRock', category: 'bond-target', bondKind: 'municipal', terminationYear: 2029, expenseRatioPct: 0.10, aumB: 0.44, referencePrice: 25, yieldPct: null, inceptionYear: 2023, indexTracked: 'S&P AMT-Free Municipal Series Callable-Adjusted 2029 Index', topHoldings: [], website: 'https://www.blackrock.com/us/financial-professionals/investments/products/ibonds', description: 'AMT-free municipal bonds maturing in 2029 — interest generally exempt from federal income tax; terminates December 2029.' },
  { symbol: 'IBMS', name: 'iShares iBonds Dec 2030 Term Muni Bond ETF', type: 'etf', issuer: 'BlackRock', category: 'bond-target', bondKind: 'municipal', terminationYear: 2030, expenseRatioPct: 0.10, aumB: 0.28, referencePrice: 25, yieldPct: null, inceptionYear: 2024, indexTracked: 'S&P AMT-Free Municipal Series Callable-Adjusted 2030 Index', topHoldings: [], website: 'https://www.blackrock.com/us/financial-professionals/investments/products/ibonds', description: 'AMT-free municipal bonds maturing in 2030 — interest generally exempt from federal income tax; terminates December 2030.' },
  { symbol: 'IBMT', name: 'iShares iBonds Dec 2031 Term Muni Bond ETF', type: 'etf', issuer: 'BlackRock', category: 'bond-target', bondKind: 'municipal', terminationYear: 2031, expenseRatioPct: 0.10, aumB: 0.09, referencePrice: 25, yieldPct: null, inceptionYear: 2025, indexTracked: 'S&P AMT-Free Municipal Series Callable-Adjusted 2031 Index', topHoldings: [], website: 'https://www.blackrock.com/us/financial-professionals/investments/products/ibonds', description: 'AMT-free municipal bonds maturing in 2031 — interest generally exempt from federal income tax; terminates December 2031.' },
  { symbol: 'IBMU', name: 'iShares iBonds Dec 2032 Term Muni Bond ETF', type: 'etf', issuer: 'BlackRock', category: 'bond-target', bondKind: 'municipal', terminationYear: 2032, expenseRatioPct: 0.10, aumB: 0.005, referencePrice: 25, yieldPct: null, inceptionYear: 2026, indexTracked: 'S&P AMT-Free Municipal Series Callable-Adjusted 2032 Index', topHoldings: [], website: 'https://www.blackrock.com/us/financial-professionals/investments/products/ibonds', description: 'AMT-free municipal bonds maturing in 2032 — interest generally exempt from federal income tax; terminates December 2032.' },
  { symbol: 'IBMV', name: 'iShares iBonds Dec 2033 Term Muni Bond ETF', type: 'etf', issuer: 'BlackRock', category: 'bond-target', bondKind: 'municipal', terminationYear: 2033, expenseRatioPct: 0.10, aumB: 0.004, referencePrice: 25, yieldPct: null, inceptionYear: 2026, indexTracked: 'S&P AMT-Free Municipal Series Callable-Adjusted Dec 2033 Index', topHoldings: [], website: 'https://www.blackrock.com/us/financial-professionals/investments/products/ibonds', description: 'AMT-free municipal bonds maturing in 2033 — interest generally exempt from federal income tax; terminates December 2033.' },
  { symbol: 'IBMW', name: 'iShares iBonds Dec 2034 Term Muni Bond ETF', type: 'etf', issuer: 'BlackRock', category: 'bond-target', bondKind: 'municipal', terminationYear: 2034, expenseRatioPct: 0.10, aumB: 0.004, referencePrice: 25, yieldPct: null, inceptionYear: 2026, indexTracked: 'S&P AMT-Free Municipal Series Callable-Adjusted Dec 2034 Index', topHoldings: [], website: 'https://www.blackrock.com/us/financial-professionals/investments/products/ibonds', description: 'AMT-free municipal bonds maturing in 2034 — interest generally exempt from federal income tax; terminates December 2034.' },
  { symbol: 'IBMX', name: 'iShares iBonds Dec 2035 Term Muni Bond ETF', type: 'etf', issuer: 'BlackRock', category: 'bond-target', bondKind: 'municipal', terminationYear: 2035, expenseRatioPct: 0.10, aumB: 0.005, referencePrice: 25, yieldPct: null, inceptionYear: 2026, indexTracked: 'S&P AMT-Free Municipal Series Callable-Adjusted Dec 2035 Index', topHoldings: [], website: 'https://www.blackrock.com/us/financial-professionals/investments/products/ibonds', description: 'AMT-free municipal bonds maturing in 2035 — interest generally exempt from federal income tax; terminates December 2035.' },

  // ── Commodity & Crypto ETFs ──────────────────────────────────────────────────
  { symbol: 'GLD',  name: 'SPDR Gold Shares',                  type: 'etf', issuer: 'State Street', category: 'commodity', expenseRatioPct: 0.40, aumB: 130, aumAsOf: '2026-06-30', aumSource: '0001437749-26-025680', referencePrice: 380, yieldPct: null, inceptionYear: 2004, indexTracked: 'Gold bullion (LBMA)', topHoldings: [], website: 'https://www.spdrgoldshares.com/', description: 'Physically backed gold — the largest, most liquid gold ETF; the highest expense ratio of the physical-gold group.' },
  { symbol: 'IAU',  name: 'iShares Gold Trust',                type: 'etf', issuer: 'BlackRock',    category: 'commodity', expenseRatioPct: 0.25, aumB: 60.1, aumAsOf: '2026-06-30', aumSource: '0001437749-26-026002', aumBasis: 'holdings-fair-value', referencePrice: 77, yieldPct: null, inceptionYear: 2005, indexTracked: 'Gold bullion (LBMA)', topHoldings: [], website: 'https://www.ishares.com/us/products/239561/ishares-gold-trust-fund', description: 'Lower-cost physical gold alternative to GLD, still deeply liquid.' },
  { symbol: 'GLDM', name: 'SPDR Gold MiniShares Trust',        type: 'etf', issuer: 'State Street', category: 'commodity', expenseRatioPct: 0.10, aumB: 27.3, aumAsOf: '2026-06-30', aumSource: '0001437749-26-025679',  referencePrice: 81, yieldPct: null, inceptionYear: 2018, indexTracked: 'Gold bullion (LBMA)', topHoldings: [], website: 'https://www.spdrgoldshares.com/mini/', description: 'GLD’s low-cost, small-share-price sibling from the same sponsor — the cheapest major physical gold ETF.' },
  { symbol: 'SGOL', name: 'abrdn Physical Gold Shares ETF',    type: 'etf', issuer: 'abrdn',        category: 'commodity', expenseRatioPct: 0.17, aumB: 6.74, aumAsOf: '2026-06-30', aumSource: '0001999371-26-017412',   referencePrice: 39, yieldPct: null, inceptionYear: 2009, indexTracked: 'Gold bullion (LBMA)', topHoldings: [], website: 'https://www.abrdngoldsharesetf.com/', description: 'Swiss-vaulted physical gold — mid-cost alternative between GLDM and IAU.' },
  { symbol: 'AAAU', name: 'Goldman Sachs Physical Gold ETF',   type: 'etf', issuer: 'Goldman Sachs', category: 'commodity', expenseRatioPct: 0.18, aumB: 2.4, aumAsOf: '2026-06-30', aumSource: '0001193125-26-340527', referencePrice: 40, yieldPct: null, inceptionYear: 2018, indexTracked: 'Gold bullion (LBMA)', topHoldings: [], website: 'https://www.gsam.com/content/gsam/us/en/advisors/fund-center/aaau.html', description: 'Goldman Sachs’ low-cost physical gold trust.' },
  { symbol: 'BAR',  name: 'GraniteShares Gold Trust',          type: 'etf', issuer: 'GraniteShares', category: 'commodity', expenseRatioPct: 0.17, aumB: 1.33, aumAsOf: '2026-06-30', aumSource: '0001493152-26-037707', referencePrice: 40, yieldPct: null, inceptionYear: 2017, indexTracked: 'Gold bullion (LBMA)', topHoldings: [], website: 'https://graniteshares.com/etfs/us/en-us/individual/bar/', description: 'Ties SGOL for the lowest expense ratio among the major physical gold ETFs.' },
  { symbol: 'OUNZ', name: 'VanEck Merk Gold Trust',            type: 'etf', issuer: 'VanEck',       category: 'commodity', expenseRatioPct: 0.25, aumB: 2.54, aumAsOf: '2026-07-31', aumSource: '0001213900-26-097973', referencePrice: 39, yieldPct: null, inceptionYear: 2014, indexTracked: 'Gold bullion (LBMA)', topHoldings: [], website: 'https://www.merkgold.com/', description: 'Physical gold with a distinctive feature — shares are redeemable for delivered physical gold bars/coins, for a fee.' },
  { symbol: 'SLV',  name: 'iShares Silver Trust',              type: 'etf', issuer: 'BlackRock',    category: 'commodity', expenseRatioPct: 0.50, aumB: 28.2, aumAsOf: '2026-06-30', aumSource: '0001437749-26-026005', aumBasis: 'holdings-fair-value', referencePrice: 42, yieldPct: null, inceptionYear: 2006, indexTracked: 'Silver bullion (LBMA)', topHoldings: [], website: 'https://www.ishares.com/us/products/239855/ishares-silver-trust-fund', description: 'Physically backed silver — the largest, most liquid silver ETF.' },
  { symbol: 'SIVR', name: 'abrdn Physical Silver Shares ETF',  type: 'etf', issuer: 'abrdn',        category: 'commodity', expenseRatioPct: 0.30, aumB: 3.95, aumAsOf: '2026-06-30', aumSource: '0001999371-26-017415', referencePrice: 56, yieldPct: null, inceptionYear: 2009, indexTracked: 'Silver bullion (LBMA)', topHoldings: [], website: 'https://www.aberdeeninvestments.com/en-us/investor/investment-solutions/commodities/sivr', description: 'Lower-cost physical silver alternative to SLV. Expense ratio is net of a fee waiver (0.45% gross).' },
  { symbol: 'PSLV', name: 'Sprott Physical Silver Trust',      type: 'etf', issuer: 'Sprott',       category: 'commodity', expenseRatioPct: 0.56, aumB: 15.1, aumAsOf: '2025-12-31', aumSource: '0001999371-26-005829',   referencePrice: 19, yieldPct: null, inceptionYear: 2010, indexTracked: 'Silver bullion (allocated, LBMA)', topHoldings: [], website: 'https://sprott.com/investment-strategies/physical-commodity-funds/silver/', description: 'Closed-end trust with an in-kind redemption option — unlike SLV/SIVR, it can trade at a premium or discount to its underlying silver, not just track NAV. Expense ratio is the 2025 management expense ratio from its annual filing (Form 40-F); the contractual management fee is 0.45%, and the ratio has ranged 0.56–0.62% over five years.' },
  { symbol: 'DBC',  name: 'Invesco DB Commodity Index ETF',    type: 'etf', issuer: 'Invesco',      category: 'commodity', expenseRatioPct: 0.87, aumB: 1.58, aumAsOf: '2026-06-30', aumSource: '0001193125-26-338697', referencePrice: 22, yieldPct: null, inceptionYear: 2006, indexTracked: 'DBIQ Optimum Yield Diversified Commodity', topHoldings: [], website: 'https://www.invesco.com/us/financial-products/etfs/product-detail?audienceType=Investor&ticker=DBC', description: 'Diversified futures basket: energy, metals, agriculture — a basket, not exposure to any single commodity. Issues a K-1; PDBC is the same strategy without one.' },
  { symbol: 'PDBC', name: 'Invesco Optimum Yield Diversified Commodity Strategy No K-1 ETF', type: 'etf', issuer: 'Invesco', category: 'commodity', expenseRatioPct: 0.59, aumB: 6.39, aumAsOf: '2026-07-31', aumSource: '0001595386-26-000077', referencePrice: 18, yieldPct: null, inceptionYear: 2014, indexTracked: 'DBIQ Optimum Yield Diversified Commodity (actively managed)', topHoldings: [], website: 'https://www.invesco.com/us/financial-products/etfs/product-detail?audienceType=Investor&ticker=PDBC', description: 'Broad commodity basket that issues a 1099 instead of a K-1 — the retail-friendly way to hold diversified commodities, and cheaper than DBC. Expense ratio is net of a contractual waiver (0.74% gross, 0.15 of it the fees of the money-market funds it holds, waived through August 31, 2027).' },
  // Single-commodity proxies backing the Macro Markets commodities pillar
  // (lib/data/commodityCatalog.ts etfProxies). Each verified actively trading
  // as of 2026-07-21 — several of the sibling products in these same fund
  // families (coffee/cocoa/cotton/livestock ETNs) were confirmed DELISTED
  // during that check and are deliberately not listed anywhere.
  { symbol: 'PPLT', name: 'abrdn Physical Platinum Shares ETF', type: 'etf', issuer: 'abrdn',   category: 'commodity', expenseRatioPct: 0.60, aumB: 1.77, aumAsOf: '2026-06-30', aumSource: '0001999371-26-017414',  referencePrice: 15,  yieldPct: null, inceptionYear: 2010, indexTracked: 'Platinum bullion (LBMA)', topHoldings: [], website: 'https://www.abrdnplatinum.com/', description: 'Physically backed platinum — the direct proxy for the platinum contract.' },
  { symbol: 'PALL', name: 'abrdn Physical Palladium Shares ETF', type: 'etf', issuer: 'abrdn', category: 'commodity', expenseRatioPct: 0.60, aumB: 0.591, aumAsOf: '2026-06-30', aumSource: '0001999371-26-017413',  referencePrice: 23,  yieldPct: null, inceptionYear: 2010, indexTracked: 'Palladium bullion (LBMA)', topHoldings: [], website: 'https://www.abrdnpalladium.com/', description: 'Physically backed palladium — thin, small fund; the only direct proxy for the palladium contract.' },
  { symbol: 'USO',  name: 'United States Oil Fund',           type: 'etf', issuer: 'USCF',     category: 'commodity', expenseRatioPct: 0.86, aumB: 1.75, aumAsOf: '2026-06-30', aumSource: '0001104659-26-092623',  referencePrice: 129, yieldPct: null, inceptionYear: 2006, indexTracked: 'WTI crude oil futures (front-month roll)', topHoldings: [], website: 'https://www.uscfinvestments.com/uso', description: 'The original single-commodity WTI crude proxy — closest tracking to spot, but front-month-only roll cost stings in contango markets. Issues a K-1 tax form.' },
  { symbol: 'OILK', name: 'ProShares K-1 Free Crude Oil ETF', type: 'etf', issuer: 'ProShares', category: 'commodity', expenseRatioPct: 0.69, aumB: 0.276, aumAsOf: '2026-05-31', aumSource: '0002071691-26-017349', referencePrice: 54,  yieldPct: null, inceptionYear: 2016, indexTracked: 'WTI crude oil futures (diversified roll)', topHoldings: [], website: 'https://www.proshares.com/our-etfs/strategic/oilk', description: 'Same WTI exposure as USO, structured as a registered fund so it issues a 1099 instead of a K-1 at tax time.' },
  { symbol: 'USL',  name: 'United States 12 Month Oil Fund',  type: 'etf', issuer: 'USCF',     category: 'commodity', expenseRatioPct: 1.01, aumB: 0.041, aumAsOf: '2026-06-30', aumSource: '0001104659-26-092628',  referencePrice: 51,  yieldPct: null, inceptionYear: 2007, indexTracked: 'WTI crude oil futures (laddered 12-month)', topHoldings: [], website: 'https://www.uscfinvestments.com/usl', description: 'Spreads WTI exposure across 12 futures months instead of just the front month — smoother roll cost, less precise short-term tracking than USO. Issues a K-1.' },
  { symbol: 'BNO',  name: 'United States Brent Oil Fund',     type: 'etf', issuer: 'USCF',     category: 'commodity', expenseRatioPct: 1.15, aumB: 0.544, aumAsOf: '2026-06-30', aumSource: '0001104659-26-092631', referencePrice: 51,  yieldPct: null, inceptionYear: 2010, indexTracked: 'Brent crude oil futures (front-month roll)', topHoldings: [], website: 'https://www.uscfinvestments.com/bno', description: 'Single-commodity Brent proxy — the seaborne global benchmark, distinct from WTI.' },
  { symbol: 'UNG',  name: 'United States Natural Gas Fund',   type: 'etf', issuer: 'USCF',     category: 'commodity', expenseRatioPct: 1.17, aumB: 0.418, aumAsOf: '2026-06-30', aumSource: '0001104659-26-092626',  referencePrice: 10,  yieldPct: null, inceptionYear: 2007, indexTracked: 'Henry Hub natural gas futures (front-month roll)', topHoldings: [], website: 'https://www.uscfinvestments.com/ung', description: 'The standard natural gas proxy — notoriously high roll cost in contango markets.' },
  { symbol: 'UNL',  name: 'United States 12 Month Natural Gas Fund', type: 'etf', issuer: 'USCF', category: 'commodity', expenseRatioPct: 1.65, aumB: 0.017, aumAsOf: '2026-06-30', aumSource: '0001104659-26-092634', referencePrice: 6, yieldPct: null, inceptionYear: 2009, indexTracked: 'Henry Hub natural gas futures (laddered 12-month)', topHoldings: [], website: 'https://www.uscfinvestments.com/unl', description: 'UNG’s 12-month-laddered sibling — smoother roll cost, but a much higher expense ratio and very thin trading.' },
  { symbol: 'UGA',  name: 'United States Gasoline Fund',      type: 'etf', issuer: 'USCF',     category: 'commodity', expenseRatioPct: 1.08, aumB: 0.108, aumAsOf: '2026-06-30', aumSource: '0001104659-26-092629',  referencePrice: 122, yieldPct: null, inceptionYear: 2008, indexTracked: 'RBOB gasoline futures (front-month roll)', topHoldings: [], website: 'https://www.uscfinvestments.com/uga', description: 'Single-commodity RBOB gasoline proxy — small, thinly traded fund.' },
  { symbol: 'CPER', name: 'United States Copper Index Fund',  type: 'etf', issuer: 'USCF',     category: 'commodity', expenseRatioPct: 0.88, aumB: 0.725, aumAsOf: '2026-06-30', aumSource: '0001104659-26-092635',  referencePrice: 40,  yieldPct: null, inceptionYear: 2011, indexTracked: 'SummerHaven Copper Index (COMEX futures)', topHoldings: [], website: 'https://www.uscfinvestments.com/cper', description: 'Futures-based copper proxy — the metal, not copper-mining equities.' },
  { symbol: 'CORN', name: 'Teucrium Corn Fund',                type: 'etf', issuer: 'Teucrium', category: 'commodity', expenseRatioPct: 3.45, aumB: 0.173, aumAsOf: '2026-06-30', aumSource: '0001437749-26-027963',  referencePrice: 18,  yieldPct: null, inceptionYear: 2010, indexTracked: 'CBOT corn futures (laddered)', topHoldings: [], pageNote: 'Teucrium’s page and fact sheet give no net-assets figure. The figure here is from the fund’s SEC quarterly report.', website: 'https://teucrium.com/corn', description: 'Single-grain corn proxy — ladders three futures months rather than a single front-month roll. Expense ratio is the realized 2025 total from the trust’s annual report (Form 10-K); the 1.00% management fee is only part of the cost, and the total changes from year to year.' },
  { symbol: 'WEAT', name: 'Teucrium Wheat Fund',               type: 'etf', issuer: 'Teucrium', category: 'commodity', expenseRatioPct: 3.18, aumB: 0.267, aumAsOf: '2026-06-30', aumSource: '0001437749-26-027963',  referencePrice: 25,  yieldPct: null, inceptionYear: 2011, indexTracked: 'CBOT wheat futures (laddered)', topHoldings: [], pageNote: 'Teucrium’s page and fact sheet give no net-assets figure. The figure here is from the fund’s SEC quarterly report.', website: 'https://teucrium.com/weat', description: 'Single-grain wheat proxy, same laddered-futures structure as CORN. Expense ratio is the realized 2025 total from the trust’s annual report (Form 10-K); the 1.00% management fee is only part of the cost, and the total changes from year to year.' },
  { symbol: 'SOYB', name: 'Teucrium Soybean Fund',             type: 'etf', issuer: 'Teucrium', category: 'commodity', expenseRatioPct: 3.34, aumB: 0.0482, aumAsOf: '2026-06-30', aumSource: '0001437749-26-027963', referencePrice: 26,  yieldPct: null, inceptionYear: 2011, indexTracked: 'CBOT soybean futures (laddered)', topHoldings: [], pageNote: 'Teucrium’s page and fact sheet give no net-assets figure. The figure here is from the fund’s SEC quarterly report.', website: 'https://teucrium.com/soyb', description: 'Single-commodity soybean proxy, same laddered-futures structure as CORN. Expense ratio is the realized 2025 total from the trust’s annual report (Form 10-K); the 1.00% management fee is only part of the cost, and the total changes from year to year.' },
  { symbol: 'CANE', name: 'Teucrium Sugar Fund',               type: 'etf', issuer: 'Teucrium', category: 'commodity', expenseRatioPct: 4.27, aumB: 0.0727, aumAsOf: '2026-06-30', aumSource: '0001437749-26-027963', referencePrice: 10,  yieldPct: null, inceptionYear: 2011, indexTracked: 'ICE No. 11 sugar futures (laddered)', topHoldings: [], pageNote: 'Teucrium’s page and fact sheet give no net-assets figure. The figure here is from the fund’s SEC quarterly report.', website: 'https://teucrium.com/cane', description: 'The one surviving single-softs proxy in this catalog — coffee, cocoa, and cotton’s equivalents were delisted. Expense ratio is the realized 2025 total from the trust’s annual report (Form 10-K); the 1.00% management fee is only part of the cost, and the total changes from year to year.' },
  { symbol: 'IBIT', name: 'iShares Bitcoin Trust',             type: 'etf', issuer: 'BlackRock',    category: 'crypto', expenseRatioPct: 0.25, aumB: 43.4, aumAsOf: '2026-06-30', aumSource: '0001437749-26-026004', aumBasis: 'holdings-fair-value', referencePrice: 60, yieldPct: null, inceptionYear: 2024, indexTracked: 'Bitcoin (spot)', topHoldings: [], website: 'https://www.ishares.com/us/products/333011/ishares-bitcoin-trust-etf', description: 'Spot Bitcoin ETF — bridges the crypto module and brokerage accounts.' },
  { symbol: 'ETHA', name: 'iShares Ethereum Trust',            type: 'etf', issuer: 'BlackRock',    category: 'crypto', expenseRatioPct: 0.25, aumB: 4.29, aumAsOf: '2026-06-30', aumSource: '0001437749-26-026000', aumBasis: 'holdings-fair-value', referencePrice: 25, yieldPct: null, inceptionYear: 2024, indexTracked: 'Ether (spot)', topHoldings: [], website: 'https://www.ishares.com/us/products/337614/ishares-ethereum-trust-etf', description: 'Spot Ether ETF counterpart to IBIT.' },

  // ── Currency ETFs ─────────────────────────────────────────────────────────
  // Backing the Macro Markets currencies pillar (lib/data/currencyCatalog.ts
  // etfProxies). Each holds currency deposits, giving direct exposure to that
  // currency vs USD. Verified actively trading 2026-07-21 — the equivalent
  // single-currency funds for every EM/exotic pair in the catalog (Mexican
  // peso FXM, Brazilian real BZF, Chinese yuan CYB, Indian rupee ICN, South
  // African rand SZR) were confirmed DELISTED during that same check and are
  // deliberately not listed anywhere; no US-listed fund has ever covered the
  // Korean won or New Zealand dollar specifically.
  { symbol: 'FXE', name: 'Invesco CurrencyShares Euro Trust',            type: 'etf', issuer: 'Invesco', category: 'currency', expenseRatioPct: 0.40, aumB: 0.375, aumAsOf: '2026-06-30', aumSource: '0001193125-26-338695',  referencePrice: 105, yieldPct: null, inceptionYear: 2005, indexTracked: 'EUR/USD spot (cash deposits)', topHoldings: [], website: 'https://www.invesco.com/us/financial-products/etfs/product-detail?ticker=FXE', description: 'Holds euro-denominated deposits — direct EUR/USD exposure, no futures roll.' },
  { symbol: 'FXB', name: 'Invesco CurrencyShares British Pound Sterling Trust', type: 'etf', issuer: 'Invesco', category: 'currency', expenseRatioPct: 0.40, aumB: 0.077, aumAsOf: '2026-06-30', aumSource: '0001193125-26-338691', referencePrice: 129, yieldPct: null, inceptionYear: 2006, indexTracked: 'GBP/USD spot (cash deposits)', topHoldings: [], website: 'https://www.invesco.com/us/financial-products/etfs/product-detail?ticker=FXB', description: 'Holds sterling deposits — direct exposure to "Cable".' },
  { symbol: 'FXY', name: 'Invesco CurrencyShares Japanese Yen Trust',   type: 'etf', issuer: 'Invesco', category: 'currency', expenseRatioPct: 0.40, aumB: 0.429, aumAsOf: '2026-06-30', aumSource: '0001193125-26-338718',  referencePrice: 56,  yieldPct: null, inceptionYear: 2006, indexTracked: 'USD/JPY spot (cash deposits)', topHoldings: [], website: 'https://www.invesco.com/us/financial-products/etfs/product-detail?ticker=FXY', description: 'Holds yen deposits — rises when the yen strengthens against the dollar (i.e. USD/JPY falls).' },
  { symbol: 'FXF', name: 'Invesco CurrencyShares Swiss Franc Trust',    type: 'etf', issuer: 'Invesco', category: 'currency', expenseRatioPct: 0.40, aumB: 0.432, aumAsOf: '2026-06-30', aumSource: '0001193125-26-338693', referencePrice: 108, yieldPct: null, inceptionYear: 2006, indexTracked: 'USD/CHF spot (cash deposits)', topHoldings: [], website: 'https://www.invesco.com/us/financial-products/etfs/product-detail?ticker=FXF', description: 'Holds franc deposits — the classic safe-haven currency trade in fund form.' },
  { symbol: 'FXC', name: 'Invesco CurrencyShares Canadian Dollar Trust', type: 'etf', issuer: 'Invesco', category: 'currency', expenseRatioPct: 0.40, aumB: 0.076, aumAsOf: '2026-06-30', aumSource: '0001193125-26-338711', referencePrice: 69,  yieldPct: null, inceptionYear: 2006, indexTracked: 'USD/CAD spot (cash deposits)', topHoldings: [], website: 'https://www.invesco.com/us/financial-products/etfs/product-detail?ticker=FXC', description: 'Holds loonie deposits — a currency proxy for Canadian oil-export sensitivity.' },
  { symbol: 'FXA', name: 'Invesco CurrencyShares Australian Dollar Trust', type: 'etf', issuer: 'Invesco', category: 'currency', expenseRatioPct: 0.40, aumB: 0.1, aumAsOf: '2026-06-30', aumSource: '0001193125-26-338710', referencePrice: 69, yieldPct: null, inceptionYear: 2006, indexTracked: 'AUD/USD spot (cash deposits)', topHoldings: [], website: 'https://www.invesco.com/us/financial-products/etfs/product-detail?ticker=FXA', description: 'Holds Australian-dollar deposits — the "aussie" as a China-demand proxy in fund form.' },
  { symbol: 'UUP', name: 'Invesco DB US Dollar Index Bullish Fund',     type: 'etf', issuer: 'Invesco', category: 'currency', expenseRatioPct: 0.75, aumB: 0.446, aumAsOf: '2026-06-30', aumSource: '0001193125-26-338699', referencePrice: 28, yieldPct: null, inceptionYear: 2007, indexTracked: 'ICE US Dollar Index (long futures)', topHoldings: [], website: 'https://www.invesco.com/us/financial-products/etfs/product-detail?ticker=UUP', description: 'Long the same ICE Dollar Index (DXY) this catalog quotes — rises when the dollar strengthens against its basket.' },
  { symbol: 'UDN', name: 'Invesco DB US Dollar Index Bearish Fund',     type: 'etf', issuer: 'Invesco', category: 'currency', expenseRatioPct: 0.77, aumB: 0.107, aumAsOf: '2026-06-30', aumSource: '0001193125-26-338698', referencePrice: 18, yieldPct: null, inceptionYear: 2007, indexTracked: 'ICE US Dollar Index (short futures)', topHoldings: [], website: 'https://www.invesco.com/us/financial-products/etfs/product-detail?ticker=UDN', description: 'UUP’s mirror image — a short position on the same Dollar Index; rises when the dollar weakens.' },
  { symbol: 'USDU', name: 'WisdomTree Bloomberg U.S. Dollar Bullish Fund', type: 'etf', issuer: 'WisdomTree', category: 'currency', expenseRatioPct: 0.51, aumB: 0.38, aumAsOf: '2026-05-31', aumSource: '0000940400-26-028865', referencePrice: 27, yieldPct: null, inceptionYear: 2013, indexTracked: 'Bloomberg Dollar Index (long futures)', topHoldings: [], website: 'https://www.wisdomtree.com/investments/etfs/currency/usdu', description: 'Long-dollar like UUP, but tracks Bloomberg’s broader, more diversified dollar index rather than the EUR-heavy ICE DXY.' },

  // ── Thematic / Active ETFs ───────────────────────────────────────────────────
  { symbol: 'ARKK', name: 'ARK Innovation ETF',                type: 'etf', issuer: 'ARK Invest', category: 'us-large-growth', expenseRatioPct: 0.75, aumB: 5.56, aumAsOf: '2026-07-31', aumSource: '0000940400-26-037955', referencePrice: 65, yieldPct: null, inceptionYear: 2014, indexTracked: null, topHoldings: [ { symbol: 'TSLA', name: 'Tesla', weightPct: 10 }, { symbol: 'COIN', name: 'Coinbase', weightPct: 8 }, { symbol: 'ROKU', name: 'Roku', weightPct: 7 }, { symbol: 'PLTR', name: 'Palantir', weightPct: 5 }, { symbol: 'RBLX', name: 'Roblox', weightPct: 5 } ], website: 'https://www.ark-funds.com/funds/arkk', description: 'Active high-volatility bets on disruptive innovation.' },

  // ── Leveraged / Inverse / Options-Income ETFs ────────────────────────────────
  // Daily-reset products: strategy tags drive the Speculative risk profile and
  // the tradingRestriction disclaimer shown on registry + detail pages.
  { symbol: 'TQQQ', name: 'ProShares UltraPro QQQ',             type: 'etf', issuer: 'ProShares', category: 'us-large-growth', expenseRatioPct: 0.78, aumB: 39.8, aumAsOf: '2026-05-31', aumSource: '0002071691-26-017348', referencePrice: 90, yieldPct: 1.1, inceptionYear: 2010, indexTracked: 'Nasdaq-100 (3× daily)', strategy: 'leveraged', topHoldings: [], pageNote: 'ProShares’ page shows the index’s dividend yield, not the fund’s. The fund’s 30-day SEC and 12-month yields are on its fact sheet, linked from the page, as of the last quarter end.', website: 'https://www.proshares.com/our-etfs/leveraged-and-inverse/tqqq', description: '3× daily Nasdaq-100 — amplified tech exposure with daily reset. Expense ratio is net of a contractual waiver (0.94% gross).', tradingRestriction: 'Daily-reset 3× leverage: compounding makes multi-day returns diverge sharply from 3× the index. Designed for single-day tactical holds, not long-term positions.' },
  { symbol: 'SQQQ', name: 'ProShares UltraPro Short QQQ',       type: 'etf', issuer: 'ProShares', category: 'us-large-growth', expenseRatioPct: 0.94, aumB: 2.23, aumAsOf: '2026-05-31', aumSource: '0002071691-26-017363', referencePrice: 22, yieldPct: null, inceptionYear: 2010, indexTracked: 'Nasdaq-100 (−3× daily)', strategy: 'inverse', topHoldings: [], website: 'https://www.proshares.com/our-etfs/leveraged-and-inverse/sqqq', description: '−3× daily Nasdaq-100 — profits when tech falls; decays when it chops.', tradingRestriction: 'Daily-reset −3× exposure: volatility drag erodes value over any multi-day hold even if the index falls. Single-day hedging instrument only.' },
  { symbol: 'UPRO', name: 'ProShares UltraPro S&P 500',         type: 'etf', issuer: 'ProShares', category: 'us-broad', expenseRatioPct: 0.88, aumB: 5.54, aumAsOf: '2026-05-31', aumSource: '0002071691-26-017443', referencePrice: 95, yieldPct: null, inceptionYear: 2009, indexTracked: 'S&P 500 (3× daily)', strategy: 'leveraged', topHoldings: [], website: 'https://www.proshares.com/our-etfs/leveraged-and-inverse/upro', description: '3× daily S&P 500 with daily reset.', tradingRestriction: 'Daily-reset 3× leverage: multi-day returns diverge from 3× the index through compounding. Built for single-day tactical use.' },
  { symbol: 'SH',   name: 'ProShares Short S&P 500',            type: 'etf', issuer: 'ProShares', category: 'us-broad', expenseRatioPct: 0.88, aumB: 0.981, aumAsOf: '2026-05-31', aumSource: '0002071691-26-017456', referencePrice: 40, yieldPct: null, inceptionYear: 2006, indexTracked: 'S&P 500 (−1× daily)', strategy: 'inverse', topHoldings: [], website: 'https://www.proshares.com/our-etfs/leveraged-and-inverse/sh', description: '−1× daily S&P 500 — the simplest index hedge.', tradingRestriction: 'Daily-reset −1× exposure: returns track the inverse of the index for one day only; longer holds drift from −1× through compounding.' },
  { symbol: 'SOXL', name: 'Direxion Daily Semiconductor Bull 3X', type: 'etf', issuer: 'Direxion', category: 'sector', focusSector: 'technology', focusIndustry: 'Semiconductors', expenseRatioPct: 0.75, aumB: 19.4, aumAsOf: '2026-07-31', aumSource: '0001193125-26-404435', referencePrice: 30, yieldPct: 0.5, inceptionYear: 2010, indexTracked: 'ICE Semiconductor (3× daily)', strategy: 'leveraged', topHoldings: [], pageNote: 'Direxion’s page shows the fund’s payouts but no yield. A fact sheet is linked from the page.', website: 'https://www.direxion.com/product/daily-semiconductor-bull-bear-3x-etfs', description: '3× daily semiconductors — among the most volatile listed ETFs. Expense ratio is net of a contractual waiver (0.91% gross).', tradingRestriction: 'Daily-reset 3× sector leverage on an already-volatile industry: multi-day holds can lose money even when semiconductors rise. Single-day instrument.' },
  { symbol: 'QYLD', name: 'Global X Nasdaq 100 Covered Call ETF', type: 'etf', issuer: 'Global X', category: 'dividend-income', expenseRatioPct: 0.60, aumB: 8.09, aumAsOf: '2026-07-31', aumSource: '0002048251-26-008640', referencePrice: 18, yieldPct: 11.5, inceptionYear: 2013, indexTracked: 'Cboe Nasdaq-100 BuyWrite', strategy: 'covered-call', topHoldings: [], website: 'https://www.globalxetfs.com/funds/qyld/', description: 'Sells monthly at-the-money calls on the Nasdaq-100 for high income; upside fully capped.' },

  // ── Mutual Funds ─────────────────────────────────────────────────────────────
  { symbol: 'VTSAX', name: 'Vanguard Total Stock Market Index Admiral', type: 'mutual', issuer: 'Vanguard', category: 'us-broad', expenseRatioPct: 0.04, aumB: 2300, aumAsOf: '2026-06-30', aumSource: '0000036405-26-000480', referencePrice: 155, yieldPct: 1.02, yieldRead: { asOf: '2026-09-30', kind: 'sec', source: 'https://investor.vanguard.com/investment-products/mutual-funds/profile/vtsax' }, inceptionYear: 2000, indexTracked: 'CRSP US Total Market', topHoldings: MEGA_CAP_HOLDINGS, website: 'https://investor.vanguard.com/investment-products/mutual-funds/profile/vtsax', description: 'Mutual-fund share class of the total US market (VTI equivalent).' },
  { symbol: 'VFIAX', name: 'Vanguard 500 Index Admiral',       type: 'mutual', issuer: 'Vanguard', category: 'us-broad', expenseRatioPct: 0.04, aumB: 1670, aumAsOf: '2026-06-30', aumSource: '0000036405-26-000473', referencePrice: 590, yieldPct: 0.99, yieldRead: { asOf: '2026-09-30', kind: 'sec', source: 'https://investor.vanguard.com/investment-products/mutual-funds/profile/vfiax' }, inceptionYear: 2000, indexTracked: 'S&P 500', topHoldings: MEGA_CAP_HOLDINGS, website: 'https://investor.vanguard.com/investment-products/mutual-funds/profile/vfiax', description: 'The Bogle original — S&P 500 index mutual fund.' },
  { symbol: 'FXAIX', name: 'Fidelity 500 Index Fund',          type: 'mutual', issuer: 'Fidelity', category: 'us-broad', expenseRatioPct: 0.015, aumB: 832, aumAsOf: '2026-05-31', aumSource: '0000035402-26-004626', referencePrice: 220, yieldPct: 1.2, inceptionYear: 1988, indexTracked: 'S&P 500', topHoldings: MEGA_CAP_HOLDINGS, website: 'https://fundresearch.fidelity.com/mutual-funds/summary/315911750', description: 'S&P 500 at 1.5 bps — among the cheapest funds anywhere.' },
  { symbol: 'VTIAX', name: 'Vanguard Total International Index Admiral', type: 'mutual', issuer: 'Vanguard', category: 'international', expenseRatioPct: 0.09, aumB: 646, aumAsOf: '2026-07-31', aumSource: '0000736054-26-000275', referencePrice: 36, yieldPct: 2.9, inceptionYear: 2010, indexTracked: 'FTSE Global All Cap ex US', topHoldings: [], pageNote: 'Vanguard’s page for this fund shows no yield: its 30-day SEC yield reads “—”. Its payouts are on the page’s Distributions tab.', website: 'https://investor.vanguard.com/investment-products/mutual-funds/profile/vtiax', description: 'Mutual-fund share class of total international (VXUS equivalent).' },
  { symbol: 'VBTLX', bondKind: 'aggregate', name: 'Vanguard Total Bond Market Index Admiral', type: 'mutual', issuer: 'Vanguard', category: 'bond', expenseRatioPct: 0.04, aumB: 397, aumAsOf: '2026-06-30', aumSource: '0000794105-26-000276', referencePrice: 9.7, yieldPct: 5.11, yieldRead: { asOf: '2026-10-19', kind: 'sec', source: 'https://investor.vanguard.com/investment-products/mutual-funds/profile/vbtlx' }, inceptionYear: 2001, indexTracked: 'Bloomberg US Aggregate Float Adjusted', topHoldings: [], website: 'https://investor.vanguard.com/investment-products/mutual-funds/profile/vbtlx', description: 'Mutual-fund share class of the total bond market (BND equivalent).' },
  { symbol: 'VWELX', name: 'Vanguard Wellington Fund',         type: 'mutual', issuer: 'Vanguard', category: 'balanced', expenseRatioPct: 0.24, aumB: 125, aumAsOf: '2026-05-31', aumSource: '0000105563-26-000293', referencePrice: 48, yieldPct: 2.24, yieldRead: { asOf: '2026-09-30', kind: 'sec', source: 'https://investor.vanguard.com/investment-products/mutual-funds/profile/vwelx' }, inceptionYear: 1929, indexTracked: null, topHoldings: [], website: 'https://investor.vanguard.com/investment-products/mutual-funds/profile/vwelx', description: 'The oldest US balanced fund — roughly 65/35 stocks and bonds, active.' },
  { symbol: 'VWINX', name: 'Vanguard Wellesley Income Fund',   type: 'mutual', issuer: 'Vanguard', category: 'balanced', expenseRatioPct: 0.22, aumB: 47.5, aumAsOf: '2026-06-30', aumSource: '0000105544-26-000375', referencePrice: 27, yieldPct: 4.13, yieldRead: { asOf: '2026-09-30', kind: 'sec', source: 'https://investor.vanguard.com/investment-products/mutual-funds/profile/vwinx' }, inceptionYear: 1970, indexTracked: null, topHoldings: [], website: 'https://investor.vanguard.com/investment-products/mutual-funds/profile/vwinx', description: 'Conservative 35/65 income-first balanced fund.' },
  { symbol: 'FCNTX', name: 'Fidelity Contrafund',              type: 'mutual', issuer: 'Fidelity', category: 'us-large-growth', expenseRatioPct: 0.74, aumB: 180, aumAsOf: '2026-06-30', aumSource: '0000035402-26-005386', referencePrice: 24, yieldPct: null, inceptionYear: 1967, indexTracked: null, topHoldings: [ { symbol: 'META', name: 'Meta Platforms', weightPct: 12 }, { symbol: 'NVDA', name: 'NVIDIA', weightPct: 9 }, { symbol: 'BRK-B', name: 'Berkshire Hathaway', weightPct: 8 }, { symbol: 'MSFT', name: 'Microsoft', weightPct: 6 }, { symbol: 'AMZN', name: 'Amazon', weightPct: 6 } ], website: 'https://fundresearch.fidelity.com/mutual-funds/summary/316071109', description: 'Will Danoff’s flagship active growth fund.' },
  { symbol: 'PRGFX', name: 'T. Rowe Price Growth Stock Fund',  type: 'mutual', issuer: 'T. Rowe Price', category: 'us-large-growth', expenseRatioPct: 0.66, aumB: 50.1, aumAsOf: '2026-06-30', aumSource: '0001099263-26-009556', referencePrice: 105, yieldPct: null, inceptionYear: 1950, indexTracked: null, topHoldings: [], website: 'https://www.troweprice.com/personal-investing/tools/fund-research/PRGFX', description: 'Long-running active large-growth strategy.' },
  { symbol: 'AGTHX', name: 'American Funds Growth Fund of America', type: 'mutual', issuer: 'Capital Group', category: 'us-large-growth', expenseRatioPct: 0.59, aumB: 361, aumAsOf: '2026-05-31', aumSource: '0001193125-26-323081', referencePrice: 80, yieldPct: null, inceptionYear: 1973, indexTracked: null, topHoldings: [], website: 'https://www.capitalgroup.com/individual/investments/fund/agthx', description: 'Multi-manager active growth fund common in 401(k) plans.', salesCharge: { kind: 'front', maxPct: 5.75, source: "SEC Risk/Return Summary 2025q4, tag MaximumSalesChargeImposedOnPurchasesOverOfferingPrice, from the 485BPOS filed 2025-10-31 (CIK 44201, class C000025064)", verifiedAt: '2026-09-10' } },
  { symbol: 'DODGX', name: 'Dodge & Cox Stock Fund',           type: 'mutual', issuer: 'Dodge & Cox', category: 'us-large-value', expenseRatioPct: 0.51, aumB: 118, aumAsOf: '2026-06-30', aumSource: '0001193125-26-373257', referencePrice: 265, yieldPct: 1.4, inceptionYear: 1965, indexTracked: null, topHoldings: [], website: 'https://www.dodgeandcox.com/individual-investor/us/en/our-funds/stock-fund-dodgx.html', description: 'Patient contrarian value investing since 1965.' },
  { symbol: 'PIMIX', name: 'PIMCO Income Fund (Institutional)', type: 'mutual', issuer: 'PIMCO', category: 'bond', expenseRatioPct: 0.51, aumB: 231, aumAsOf: '2026-06-30', aumSource: '0001410368-26-090247', referencePrice: 10.4, yieldPct: 5.5, inceptionYear: 2007, indexTracked: null, topHoldings: [], website: 'https://www.pimco.com/en-us/investments/mutual-funds/income-fund/inst', description: 'Flagship multi-sector active bond income strategy.' },
]

export const FUND_BY_SYMBOL: Record<string, FundEntry> = Object.fromEntries(
  FUND_CATALOG.map((f) => [f.symbol.toUpperCase(), f])
)

export const ALL_FUND_SYMBOLS = FUND_CATALOG.map((f) => f.symbol)

export function getFund(symbol: string): FundEntry | undefined {
  return FUND_BY_SYMBOL[symbol.toUpperCase()]
}

// ─── Fee drag ─────────────────────────────────────────────────────────────────
// Projects the cost of a fund's expense ratio versus a low-cost benchmark.
// Used by the fund detail page's cost analyzer.

export interface FeeDragPoint {
  year: number
  withFee: number
  withBenchmarkFee: number
  feesPaid: number
}

/**
 * Projected cost of a fund's fees against a 0.03% benchmark.
 *
 * `frontLoadPct` is a SALES CHARGE deducted at purchase, before anything is
 * invested. It is not an annual fee and must not be modelled as one: a 5.75%
 * front load on £10,000 means £9,425 starts compounding, and the gap it opens
 * grows with the horizon rather than closing. Omitting it understates the cost
 * of the decision by the largest single number on the page — which is why it is
 * a parameter here rather than something the caller subtracts afterwards.
 *
 * It applies only to the fund side. The benchmark is a no-load index fund, so
 * charging it a load would hide the very difference this comparison exists to
 * show.
 *
 * Pass it only when the rate is VERIFIED (see SalesCharge.maxPct). An
 * unverified load must be disclosed in words, never guessed into the maths.
 */
export function computeFeeDrag(
  principal: number,
  expenseRatioPct: number,
  years: number,
  annualReturnPct = 7,
  benchmarkErPct = 0.03,
  frontLoadPct = 0,
): FeeDragPoint[] {
  const points: FeeDragPoint[] = []
  const grossGrowth = 1 + annualReturnPct / 100
  // The load comes off the top: only the remainder is ever invested.
  let withFee = principal * (1 - Math.max(0, frontLoadPct) / 100)
  let withBenchmark = principal
  for (let year = 1; year <= years; year++) {
    withFee = withFee * grossGrowth * (1 - expenseRatioPct / 100)
    withBenchmark = withBenchmark * grossGrowth * (1 - benchmarkErPct / 100)
    points.push({
      year,
      withFee: Math.round(withFee),
      withBenchmarkFee: Math.round(withBenchmark),
      feesPaid: Math.round(withBenchmark - withFee),
    })
  }
  return points
}
