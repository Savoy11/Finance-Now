// ─────────────────────────────────────────────────────────────────────────────
// SOURCE TERMS REGISTRY — "is Finance Now allowed to use this website?"
//
// Every external host the app fetches from has a dated entry here recording
// what that site's terms of use actually say about automated access and
// redistribution, and the verdict that follows. Two things consume it:
//
//   1. RUNTIME (deny-by-default for user-supplied URLs). `assertSourceAllowed`
//      is called from pinnedFetch, which is the only path an arbitrary,
//      user-entered feed URL can take. A host we have marked `prohibited` can
//      not be fetched at all, no matter how it was configured.
//   2. TEST TIME (regression guard for built-ins). `__tests__/sourceTerms.test`
//      walks every host in lib/data/dataSources.ts and fails the suite if one
//      is unregistered or prohibited. That is what stops a new /live-data route
//      from quietly introducing a source nobody checked.
//
// ⚠ WHY THIS EXISTS. Yahoo Finance was the app's keyless workhorse for equity,
// fund and macro quotes, charts, OHLCV, trailing returns, fund holdings and
// per-ticker news. It was reached through query1.finance.yahoo.com/v8/… —
// undocumented endpoints backing Yahoo's own web app, with no published API
// terms granting third-party programmatic access, while Yahoo's Terms of
// Service prohibit automated access and the redistribution of content. It was
// removed on 2026-08-06 for that reason, and the entry below is what keeps it
// out: re-adding a Yahoo fetcher now fails at the socket, not in review.
//
// ⚠ THIS IS A COMPLIANCE RECORD, NOT LEGAL ADVICE. Each entry is this
// project's reading of a published document on a stated date. Terms change;
// `SOURCE_TERMS_REVIEW_AFTER_DAYS` is why entries go stale rather than silently
// aging. Use `probeSiteTerms()` (termsProbe.ts) to re-check a host, and read
// the document yourself before flipping a verdict.
//
// ⚠ AN ENTRY MAY STILL BE `seeded`, NOT `verified` — READ `review` BEFORE
// TRUSTING ONE. The registry was written in an environment whose network policy
// blocked every publisher and provider host at the gateway, so not one terms
// document could be opened while it was being authored. Seeded entries are honest
// starting positions drawn from each provider's publicly documented posture
// (published API docs, documented free tiers, openly advertised RSS feeds) —
// they are NOT readings, and the first cut of this file wrongly presented them
// as such by giving them all a `verifiedAt` date.
//
// `npm run terms:report` runs the probe over every registered host and writes a
// review worksheet. Run it from the owner's machine, read the documents it
// links, and flip entries to `verified` as you go. Until then, treat a seeded
// `approved` or `conditional` as "nobody has objected yet", not as a clearance.
//
// ⚠ VERIFICATION IS HOST-DEPENDENT, like the data audits (see CLAUDE.md).
// Several publishers 403 datacenter IPs on their own legal pages, so a probe
// run from CI or a cloud box can report "couldn't read the terms" for a site
// that serves them fine from a residential connection. Re-verify on the
// owner's machine; never downgrade a verdict on the strength of a CI probe.
// ─────────────────────────────────────────────────────────────────────────────

/**
 * - `approved`    — terms permit this use, unconditionally enough to just use it.
 * - `conditional` — permitted while specific conditions hold (attribution, rate
 *                   limit, non-commercial, key required). Conditions are listed
 *                   and are the maintainer's obligation, not the code's.
 * - `prohibited`  — terms forbid it, or there are no terms granting it and the
 *                   site's general ToS forbid automated access. Hard-blocked.
 */
export type TermsVerdict = 'approved' | 'conditional' | 'prohibited'

/** How solid the finding is. Drives whether the UI nudges for a re-read. */
export type TermsConfidence = 'high' | 'medium' | 'low'

/**
 * - `verified` — a human opened this site's terms document and read the
 *   relevant clauses on `reviewedAt`. The registry's promise.
 * - `seeded`   — the entry was written from the provider's publicly documented
 *   posture (published API docs, a documented free tier, an openly advertised
 *   RSS feed) WITHOUT the terms document being read end-to-end. A reasonable
 *   starting position, and explicitly not a review.
 *
 * Seeded entries still serve data: these feeds have been in production for
 * months, and breaking the app over a documentation gap is the wrong failure —
 * the same reasoning that makes verdicts go stale rather than expire. But they
 * are counted, badged in the UI, and are the work queue.
 */
export type ReviewState = 'verified' | 'seeded'

/** See `SourceTermsEntry.whatMayBeDisplayed`. */
export type DisplayGrant = 'headline-link-summary' | 'headline-link' | 'unclear'

export interface SourceTermsEntry {
  /** Registrable host. Matches this host exactly OR any subdomain of it. */
  domain: string
  /** Display name of the operator. */
  name: string
  verdict: TermsVerdict
  /** The document the verdict was read from. */
  termsUrl: string
  /**
   * What that document says, in the maintainer's words, specific enough that a
   * later reader can find the clause again. Not a slogan — if this reads
   * "allowed", it is not a finding.
   */
  finding: string
  /** Obligations that must keep holding for a `conditional` verdict. */
  conditions?: string[]
  /**
   * Has anyone actually READ this site's terms for this project?
   *
   * This field exists because the first cut of this registry did not have it,
   * and every entry carried a `verifiedAt` date that made it look reviewed when
   * none of them had been read end-to-end. A verdict nobody checked, wearing a
   * date that says somebody did, is worse than no registry at all — it launders
   * an assumption into a record. So the two states are now distinct and
   * required, and a seeded entry is flagged everywhere it surfaces.
   */
  review: ReviewState
  /**
   * ISO date (YYYY-MM-DD) of that review — or, for a `seeded` entry, the date
   * the entry was WRITTEN. Read it together with `review`; on its own it means
   * only "this text is this old".
   */
  reviewedAt: string
  confidence: TermsConfidence
  /**
   * A FIRST-HAND observation that this host's robots.txt disallows our agent.
   *
   * Deliberately separate from `verdict` and `review`. Those describe the TERMS
   * document, which is often unreadable from here and is a matter of
   * interpretation; robots.txt is a machine-readable instruction we either
   * honour or do not. An entry can therefore be `seeded` on its terms and still
   * carry a dated, verified robots reading — which is exactly Reddit's
   * situation after the 2026-08-29 probe.
   *
   * When present, `assertRobotsPermits` refuses the fetch unless the named
   * credential is configured — the credential being the thing that moves the
   * request out of the disallowed anonymous path.
   */
  robotsDisallowed?: {
    /** ISO date the robots.txt was actually read. */
    observedAt: string
    /** Env var whose presence lifts the block, if the operator has one. */
    liftedBy?: string
    note: string
  }
  /**
   * What the terms grant a syndicator to SHOW — for content sources (RSS/JSON
   * feeds), the thing the app actually does with them. Read from the document,
   * never inferred from a verdict:
   *
   * - `headline-link-summary` — the feed's headline, link and summary may be shown
   *   (with whatever attribution the conditions name).
   * - `headline-link` — headline and link only. `summaryPermitted()` returns false
   *   and the three news routes blank the summary for this host.
   * - `unclear` — the document grants nothing explicit and the owner has chosen to
   *   proceed on an unresolved scope question (docs/LEGAL-REVIEW.md §7). Renders
   *   like `headline-link-summary`; the value records that it is a judgement.
   *
   * Absent means the question does not arise (an API host) or has not been read.
   * Added 2026-09-26 under T-247: until then the CoinDesk entry's comment said
   * this was "recorded" — in prose only, in a field that did not exist.
   */
  whatMayBeDisplayed?: DisplayGrant
}

/**
 * A verdict older than this is reported stale. 180 days is deliberately shorter
 * than nothing and longer than the 120 used for price/fee snapshots: terms move
 * less often than markets, but a two-year-old reading is not a reading.
 *
 * It is also a clock `npm run staleness:check` watches (T-250, D88, 2026-10-07),
 * under the `*_STALE_AFTER_DAYS` name that check discovers. Until then only a
 * READER learned the registry was ageing (the /data-sources notice); nothing told
 * a maintainer that a re-read was due.
 */
export const TERMS_REREAD_STALE_AFTER_DAYS = 180
export const SOURCE_TERMS_REVIEW_AFTER_DAYS = TERMS_REREAD_STALE_AFTER_DAYS

/**
 * The date of the OLDEST reading in the registry: the clock's anchor. The check
 * warns three weeks before that reading turns 180 days old and fails on the day
 * it does, unless the oldest entries are re-read (then set this to the new oldest
 * `reviewedAt`) or the lapse is recorded as a decision with a STALENESS-ACK line
 * in this comment block. Typed rather than computed because the check reads
 * source text; sourceTerms.test.ts fails if it stops matching the registry.
 */
export const TERMS_REREAD_OLDEST_READING = '2026-08-05'

/**
 * The registry was seeded on this date as part of the Yahoo removal. Entries
 * carry their own `reviewedAt`; this is the batch marker, so a reviewer can tell
 * a seeded entry from one someone has since read on purpose.
 */
export const SOURCE_TERMS_SEEDED = '2026-08-06'

// ─── The registry ─────────────────────────────────────────────────────────────
//
// Ordering is by verdict then domain, so the prohibited list is impossible to
// miss when reading this file.

export const SOURCE_TERMS: SourceTermsEntry[] = [
  // ── PROHIBITED ─────────────────────────────────────────────────────────────
  {
    // READ 2026-09-26 (T-005; docs/audits/terms-review-seeded-2026-09-26.md); marked verified 2026-10-04 (D54):
    // CONFIRMED — ToS bars collecting data "using any automated means … for any purpose without our"
    // permission. prohibited stands.
    domain: 'yahoo.com',
    name: 'Yahoo (incl. Yahoo Finance)',
    verdict: 'prohibited',
    termsUrl: 'https://legal.yahoo.com/us/en/yahoo/terms/otos/index.html',
    finding:
      'The query1/query2.finance.yahoo.com v8/v10 endpoints are undocumented internals of Yahoo\'s own web app — Yahoo publishes no third-party API terms granting programmatic access to them, and its Terms of Service prohibit accessing the services by automated means and reproducing or redistributing content. Covers finance.yahoo.com and feeds.finance.yahoo.com (per-ticker RSS) as well: the RSS feeds are published under the same ToS with no separate grant. Removed as a data source 2026-08-06. The Terms of Service, read on the owner\'s machine 2026-09-26, confirm it: users may not "access or collect data, or attempt to access or collect data, from our Services using any automated means … for any purpose without our" permission.',
    reviewedAt: '2026-09-26',
    review: 'verified',
    confidence: 'high',
  },
  {
    domain: 'cboe.com',
    name: 'Cboe Global Markets',
    verdict: 'prohibited',
    termsUrl: 'https://www.cboe.com/delayed_quotes/options/',
    finding:
      'The delayed-quote pages carry a notice, checked verbatim across four product pages (CBOE, OPTIONS, VIX, futures): downloading quote-table data "by using auto-extraction programs/queries and/or software" is strictly prohibited, Cboe blocks the IP addresses of parties who attempt it, and access by any means other than manual ticker-symbol entry is prohibited. cdn.cboe.com/api/global/delayed_quotes/* is the backing API for exactly those pages, so a server-side route polling it is the prohibited pattern described almost word for word. Programmatic use is routed through the paid All Access API. This is why Finance Now carries no options chain and the Trade Risk Scorer takes hand-entered legs.',
    reviewedAt: '2026-08-05',
    // Verified: read on the owner's machine during the P2-O1 audit, evidence
    // written up in docs/assessments/P2-O1-options-data.md. It was the ONLY
    // verified entry until the 2026-08-29 probe run added CoinGecko.
    review: 'verified',
    confidence: 'high',
  },
  {
    domain: 'poloniex.com',
    name: 'Poloniex (public market-data API)',
    verdict: 'prohibited',
    // ✅ READ 2026-09-15 on the owner's machine. The URL this entry used to
    // carry (api-docs.poloniex.com) was API DOCUMENTATION and returned 200, so
    // every probe scored it "terms reachable". It never was. The 2026-09-14 pass
    // recorded the footer "User Agreement" as a JS-routed control that would not
    // navigate on click — it is a plain <a href="/support/terms">. Reading the
    // href instead of driving the UI found the document in one step.
    //
    // ⚠ THIS ONE BROKE THE PATTERN. The five sources read before it (FMP, Twelve
    // Data, Tiingo, Bitget, Bitfinex) all said "internal use only" — a CONDITION
    // on a licence we hold. Poloniex does not grant that licence at all:
    //
    //   §9 API USE — "a limited, revocable, non-exclusive, non-transferable,
    //   non-sublicensable license, to use the API SOLELY FOR THE PURPOSES OF
    //   TRADING ON POLONIEX. You agree not to use the API or data provided
    //   through the API for any other commercial purpose."
    //
    // Finance Now does not trade on Poloniex, so the withdraw-fee overlay falls
    // OUTSIDE the grant rather than failing a condition inside it. That is the
    // whole reason this is 'prohibited' and not 'conditional' with a tighter
    // condition. Contrast the FMP entry below, where the live question is §2.2.2
    // multi-user DISPLAY at launch and 'conditional' is the honest interim —
    // there, a licence exists to condition; here there is none.
    //
    // It binds WITHOUT an account. "Services" is defined to include "use the
    // Poloniex Application Programming Interface", and acceptance is "By
    // registering for a Poloniex account OR USING ANY OF THE SERVICES" — the
    // same access-binds shape Bitfinex's Market Data Terms take.
    //
    // §23 RESTRICTED ACTIVITIES separately bars "a web crawler or similar
    // technique to access our Services or to extract data".
    //
    // Consequence: the Poloniex withdraw-fee adapter and its dataSources
    // provider were removed 2026-09-15, the way Yahoo went on 2026-08-06. The
    // hand-maintained transferFees.ts rows were LEFT IN PLACE and are a separate
    // open question — see the audit; several carry 2026-08-22 readings taken one
    // day after this endpoint was wired up, and nobody has established whether
    // they were copied from the API or from the published fee page.
    // Full reading: docs/audits/terms-review-apis-2026-09-14.md
    termsUrl: 'https://www.poloniex.com/support/terms',
    finding:
      'User Agreement, last revised 2026-04-01, read in full on the owner\'s machine 2026-09-15. §9 grants a licence to use the API "solely for the purposes of trading on Poloniex" and forbids using the API or data obtained through it "for any other commercial purpose" — the withdrawal-fee overlay is neither trading on Poloniex nor covered by any other grant in the document. The agreement binds on use of the Services, which expressly includes API use, rather than on holding an account, so an anonymous keyless call to api.poloniex.com is inside its scope. §23 separately prohibits using a web crawler or similar technique to access the Services or to extract data. This is the first of six exchange/provider terms read for this project that does not fit a conditional verdict. Removed as a data source 2026-09-15.',
    reviewedAt: '2026-09-15',
    review: 'verified',
    confidence: 'high',
  },
  {
    domain: 'okx.com',
    name: 'OKX',
    verdict: 'prohibited',
    // RECONSIDERED 2026-10-09 under D96 ("anything done pre launch is personal use"): KEPT BLOCKED,
    // owner's choice. §9.4 allows Market Data only for "your own personal, non-commercial trading
    // and account management purposes" and bars using it "to build, operate, or contribute to any
    // … analytics platform"; pre-launch work is building one, so personal use does not reach it.
    // RULED 2026-09-30 (T-413, owner decision D40): STOP USING IT. Read 2026-09-26 on the owner's
    // machine — docs/audits/terms-review-seeded-2026-09-26.md — and marked verified 2026-10-04 (D54).
    //
    // The OKX API Agreement (last updated 28 Jul 2026, reached from the Terms of Service §4.3) §9.4
    // licenses Market Data "solely for your own personal, non-commercial trading and account management
    // purposes", bars displaying it to any third party, bars using it to "build, operate, or contribute
    // to any competing data product, market data service, financial data aggregator, price feed, or
    // analytics platform", and says the restrictions "apply equally to Market Data accessed through
    // public endpoints". §1.8 names funding rates and OHLCV. The Poloniex shape above, not the FMP one:
    // the grant does not reach an analytics display at all, so there is no licence to put a condition on.
    //
    // Consequence: /live-data/funding-rates lost its only source and answers ok:false with the reason;
    // the Market Structure panel shows funding and open interest as not available.
    // termsUrl is the API Agreement, which the reading reached from ToS §4.3 without recording its
    // address. Until 2026-10-04 this field named the API documentation, which is not the terms. The
    // address was found by web search that day (indexed as "OKX API Agreement", with the §9 public-
    // endpoint text the reading quotes); okx.com cannot be opened from the cloud session that recorded
    // it, so confirm it on the owner's machine at the next reading.
    termsUrl: 'https://www.okx.com/en-us/help/okx-api-agreement',
    finding:
      'OKX API Agreement (last updated 2026-07-28, reached from the Terms of Service §4.3), read 2026-09-26 on the owner\'s machine. §9.4 "Market Data — Non-Commercial Use and Redistribution Restrictions" allows Market Data to be used "solely for your own personal, non-commercial trading and account management purposes"; it may not be resold, redistributed, published, displayed or otherwise made available to any third party without OKX\'s prior written consent, nor used "to build, operate, or contribute to any competing data product, market data service, financial data aggregator, price feed, or analytics platform", and the restrictions "apply equally to Market Data accessed through public endpoints". §1.8 defines Market Data to include funding rates and OHLCV. Finance Now is an analytics platform, so its use falls outside the grant. Removed as a data source 2026-09-30 (owner decision D40).',
    reviewedAt: '2026-09-26',
    review: 'verified',
    confidence: 'high',
  },

  // ── CONDITIONAL ────────────────────────────────────────────────────────────
  {
    // READ 2026-09-26 (T-005; docs/audits/terms-review-seeded-2026-09-26.md); marked verified 2026-10-04 (D54):
    // FAVOURABLE — Webmaster FAQ (declared UA): "free to access and reuse"; "maximum access rate is 10
    // requests per second"; declare your user agent. Both conditions verbatim.
    domain: 'sec.gov',
    name: 'U.S. SEC (EDGAR)',
    verdict: 'conditional',
    termsUrl: 'https://www.sec.gov/os/webmaster-faq#developers',
    finding:
      'EDGAR is U.S. government data, open to programmatic access under a published access policy. The Webmaster FAQ, read 2026-09-26 with the declared agent it prescribes: "All Government-created content on sec.gov and EDGAR public filing content are free to access and reuse"; "our current maximum access rate is 10 requests per second"; "Please declare your user agent in request headers", with a sample agent naming a company and an admin contact address. Covers data.sec.gov and www.sec.gov.',
    conditions: [
      'Send a descriptive User-Agent including a contact email on every request',
      'Stay under 10 requests/second across all EDGAR hosts',
    ],
    reviewedAt: '2026-09-26',
    review: 'verified',
    confidence: 'high',
  },
  {
    domain: 'coingecko.com',
    name: 'CoinGecko',
    verdict: 'conditional',
    // The API Terms — NOT the Website Terms and Conditions. The distinction is
    // the whole finding: the 2026-08-29 probe read coingecko.com/en/terms and
    // flagged "personal / non-commercial use only", which governs republishing
    // SITE content (screenshots) and does not describe API use at all.
    termsUrl: 'https://www.coingecko.com/en/api_terms',
    finding:
      'API Terms clause 4.1.6 read on 2026-08-29 (Scope of Use section, owner\'s machine): "You are entitled to charge for your services and products that incorporate or integrates our CoinGecko API. However, you are not permitted to sell, rent, lease, sub-license, re-distribute or syndicate access to the CoinGecko API or part thereof." Commercial use of a product BUILT ON the API is therefore permitted; what is barred is reselling API access itself, which this app does not do. Clause 4 prescribes the attribution message verbatim. Clause 4.1.2 incorporates the Website Terms by reference, but the API grant is the specific one governing API reads — the site ToU\'s Personal Use clause is about republishing site content. Scope of Use was read in full on 2026-08-29. ' +
      'READ IN FULL 2026-09-24 (Latest Version 5 Sept 2025) on the owner\'s machine over clean egress — Sections 5–14 are recorded verbatim in docs/audits/terms-review-coingecko-2026-09-24.md and add the conditions below. §11.4 confirms this entry\'s reasoning in the document\'s own words: in any conflict "the terms of this API Terms … will take precedent in relation to your use of our CoinGecko API", and an Executed Agreement takes precedence over all.',
    conditions: [
      'Display "Powered by CoinGecko" prominently, in a legible font no smaller than 10px (clause 4) — the wording is prescribed, not paraphrasable',
      'Do not resell, sub-license, redistribute or syndicate API access (clause 4.1.6)',
      'Stay within the selected plan\'s rate and monthly call limits; do not circumvent them (clause 4.2)',
      'Never use the data in or to target advertising (clause 4.1.7.3)',
      'Do not imply CoinGecko endorsement; follow the Brand Attribution Guide (clause 4.5)',
      'No public statements about CoinGecko or its products without prior written consent (clause 4.1.7.6)',
      // ── Sections 5–14, read 2026-09-24 (T-243) ──
      '§6 — cache Data no longer than 24 hours, apply strong encryption to anything stored, and do not "duplicate, reproduce, copy, store, derive from or translate" the Data beyond what the API Terms expressly permit (6.1.1, 6.1.2, 6.3). Every CoinGecko route revalidates in seconds-to-minutes and nothing persists Data past the fetch cache; "derive from" is read as a bar on building a copied dataset, not on an Application computing with the feed §3 licenses — recorded as a reading, not a certainty',
      '⚠ §7 — THE MOMENT THE APP IS OFFERED TO ANYONE OUTSIDE THE OWNER\'S ENTITY, a binding user agreement AND privacy policy are contractually REQUIRED, carrying six specific terms (7(a)–(f)): identify the CoinGecko API as CoinGecko\'s property; bind users to terms no less protective of CoinGecko; exclude and disclaim all CoinGecko liability; assume full responsibility for offering the API; a privacy policy no less stringent than CoinGecko\'s; and sole responsibility for all disclaimers and warnings about data accuracy, limitations and crypto-market volatility. Satisfied TODAY (single-user, D22 State 1); LAUNCH-BLOCKING at the first non-owner page load. A concrete input to T-291 that was not on record before 2026-09-24',
      '§8 — report any compromise of the app\'s systems to CoinGecko immediately via a support ticket; CoinGecko may then terminate access in its sole discretion',
      '§10.4 — on termination, promptly and permanently delete all stored Data and certify the deletion in writing if asked; the cache must be purgeable on demand',
      '§11.2 — not sanctioned, and not resident or domiciled in an Excluded Country. List read 2026-09-24: 22 countries plus three regions of Ukraine, and the United States is NOT on it. CoinGecko may amend the list without notice; re-check on any change of domicile',
      '§13 — Singapore law and the exclusive jurisdiction of Singapore courts. §12.3 caps CoinGecko\'s liability at six months\' fees, or S$100 on a free plan; §12.5 has the app indemnify CoinGecko against third-party claims arising from its users\' use of the Products',
    ],
    // ⚠ §3.2 and §10.3, read 2026-09-24: the contract itself says "you will not rely on any
    // function, behaviour, capability" and that CoinGecko may "suspend or discontinue" the
    // API "without notice or reasons". CoinGecko is load-bearing for the crypto module
    // (markets, alerts, portfolio-history, coin-list, global, the keyless coin-profile
    // rung). D21 already forbids that; this makes the counterparty's own position on it
    // explicit. `npx tsx scripts/gen-coverage-matrix.ts` is the measurement.
    reviewedAt: '2026-09-24',
    review: 'verified',
    confidence: 'high',
  },
  {
    // READ 2026-09-26 (T-005; docs/audits/terms-review-seeded-2026-09-26.md) — review stays seeded until the owner ratifies:
    // NO DOCUMENT — the API docs publish a free server (api.llama.fi) and a $300/mo plan for higher
    // limits; no terms-of-use text exists anywhere. The most load-bearing keyless source has no
    // licence to point at.
    // 2026-10-13 (D103, T-423): coins.llama.fi also serves the chart route's closing prices now,
    // to every closes-only reader (lib/technicals/__tests__/closesReaders.test.ts lists them), and
    // with Binance gone it was the only source of crypto price history older than 365 days on the
    // free tier, until Coin Metrics backed it up for daily and weekly closes on 2026-10-14 (T-434,
    // D108; entry below). Charts launch on it. Still no document to read.
    domain: 'llama.fi',
    name: 'DefiLlama',
    verdict: 'conditional',
    termsUrl: 'https://defillama.com/docs/api',
    finding:
      'Publishes a free, keyless, openly documented API for TVL, stablecoin supply and yields, offered for third-party use. No registration; fair-use rate limiting. Covers api.llama.fi, stablecoins.llama.fi, coins.llama.fi and yields.llama.fi.',
    conditions: ['Attribute DefiLlama', 'Keep request volume within fair use — no bulk mirroring'],
    reviewedAt: '2026-08-06',
    review: 'seeded',
    confidence: 'medium',
  },
  {
    // READ 2026-10-14 on the owner's machine for T-434 (residential egress), and adopted by the
    // owner the same day (D108). Seeded until the owner ratifies the reading. Its grant is one
    // sentence and a licence link on a docs page; no Community API terms document exists:
    // coinmetrics.io/api/terms and the docs' "Community terms" link now redirect to a Talos
    // marketing page (Talos bought Coin Metrics). Coin Metrics' Master Terms govern Order Form
    // customers, and Talos's website terms govern talos.com, not this API.
    domain: 'coinmetrics.io',
    name: 'Coin Metrics Community Data',
    verdict: 'conditional',
    termsUrl: 'https://docs.coinmetrics.io/packages/coin-metrics-community-data',
    finding:
      'Coin Metrics’ Community Data page says the community data is "Available to the community under the Creative Commons license", linked to CC BY-NC 4.0, and that it "is a subset of our Network Data Pro and Market Data Pro data available for free for community use"; "API key is not required when accessing community endpoints"; "The community version of API has the limit of 10 requests per 6 seconds sliding window for an IP address." CC BY-NC 4.0 lets licensees "reproduce and Share the Licensed Material, in whole or in part, for NonCommercial purposes only", where Share includes "public display", and requires attribution: the creator, a notice referring to the licence, and a link to the material. It sets no caching or retention limit.',
    conditions: [
      'NonCommercial use: personal use before launch (D96); at launch it turns on T-151, whether Finance Now is commercial, and commercial use needs a licence from Coin Metrics/Talos',
      'Credit on every response it served: "Price history: Coin Metrics Community Data", linked, with "CC BY-NC 4.0" linked to the licence (COINMETRICS_ATTRIBUTION, D108)',
      'Keyless community endpoints only; under 10 requests per 6 seconds',
      'Closing prices for daily and weekly ranges, after DefiLlama; never a candle request',
    ],
    reviewedAt: '2026-10-14',
    review: 'seeded',
    confidence: 'medium',
  },
  {
    domain: 'financialmodelingprep.com',
    name: 'Financial Modeling Prep',
    verdict: 'conditional',
    termsUrl: 'https://site.financialmodelingprep.com/terms-of-service',
    finding:
      'Commercial market-data API, READ 2026-09-13 (ToS last updated 2023-08-01). The posted ToS grants ONE licence: section 2.2.1 Personal Use — an individual, for their own personal, non-business, non-commercial purposes, who may not integrate the Data into any tools or applications accessible by any third parties. Section 2.2.2 separately forbids showcasing FMP data on applications designed for utilization by multiple individuals, irrespective of whether such usage is complimentary or paid, absent a specific agreement with FMP. There is NO commercial-use licence section; broader rights come from an Order Form under section 2.1, NOT from a higher subscription tier.',
    conditions: [
      '⚠ SINGLE-USER ONLY — satisfied TODAY, blocking AT RELEASE (D22, 2026-09-23). Nobody but the owner can load a page today, so this licence is currently met. The FIRST NON-OWNER PAGE LOAD — a private beta, a demo link, a shared staging URL — puts the app outside it. To operate beyond that: ask for an Order Form / specific agreement under §2.1 — §2.2.2 bars multi-user deployment "irrespective of whether such usage is complimentary or paid", so no plan upgrade substitutes. See docs/decisions/2026-09-23-owner-decisions.md.',
      'A valid FMP API key must be configured — no keyless path',
      'Stay within the plan\'s request cap (sections 2.5, 2.9)',
      'Section 2.2.1: solo non-commercial use only under the posted ToS — covers development and testing by one individual',
      'Section 2.2.2: ANY multi-user deployment needs a specific agreement with FMP. A higher tier does NOT grant it — the clause reads irrespective of whether such usage is complimentary or paid',
    ],
    // ✅ 2026-09-13: READ. The document was opened and its licensing clauses read
    // on the owner's machine — verbatim quotes in
    // docs/audits/terms-review-fmp-2026-09-13.md. `review` below is LEFT at
    // 'seeded' deliberately: the reading is done, but flipping the flag and
    // setting the verdict are the owner's acts. A conservative flag is the safe
    // error here; a wrongly permissive one is not.
    //
    // BOTH prior claims were wrong. The finding above used to say redistribution
    // "requires a higher plan" — the ToS says no such thing, and has no
    // commercial-use licence section at all. The "Personal Use / Commercial Use"
    // links on the site are NAVIGATION, between "Pricing" and "Sign In".
    //
    // ⚠ THE LIVE QUESTION IS 2.2.2, not the request cap. It forbids showcasing
    // FMP data on applications "designed for utilization by multiple individuals,
    // irrespective of whether such usage is complimentary or paid". Finance Now is
    // squarely that once anyone but the owner can reach it. A free beta is not a
    // loophole, and neither is upgrading the plan.
    //
    // ⚠ Do NOT reflexively flip verdict to 'prohibited'. Here that is enforced by
    // assertSourceNotProhibited inside pinnedFetch — a socket-level block taking 7
    // live-data routes down at once (quote ladder, Stock Registry universe,
    // market-calendar, OHLCV fallback). 'conditional' with the conditions above is
    // the honest interim while an Order Form is negotiated.
    //
    // Section 2.6.2 incorporates an "Acceptable Data Use Policy" by reference and
    // calls its violation a material breach — that URL 404s on both FMP hosts as
    // of 2026-09-13. Raise it with them; it is not permission.
    //
    // Historical note on why this sat unread — the original 2026-09-02 comment:
    // ⚠ 2026-09-02: UNRESOLVED, and this entry is the reason nobody noticed.
    // The `finding` above asserts the permission is TIER-DEPENDENT — free tier
    // personal/development, redistribution on a higher plan. A 2026-09-01 fund
    // fee assessment asserts the opposite: personal-use on EVERY tier. Neither
    // is a reading. This entry is `seeded`, so its tier claim was written from
    // documented posture and never checked against the document.
    //
    // That matters more here than anywhere else in this registry. FMP is the
    // first rung of the quote ladder, the ONLY source for the Stock Registry
    // universe and for /live-data/market-calendar, and the OHLCV fallback —
    // 7 live-data routes, 20 files. If "personal use on every tier" is right,
    // that is a live problem on shipping surfaces, not a future decision.
    //
    // It is also why FMP is absent from the "seven remaining sources" on the
    // personal-vs-commercial question (CLAUDE.md; terms-review-2026-08-29.md
    // does not mention FMP at all): its seeded finding read as already settled
    // by plan tier. An assumption wearing the confidence of a resolved entry is
    // exactly what the `seeded` flag exists to expose. The open question is
    // EIGHT sources wide, and this is the load-bearing one.
    //
    // Not resolvable from CI: every financialmodelingprep.com host is blocked
    // by the network egress proxy here, and "couldn't read it" is not
    // permission. ── ANSWERED 2026-09-13 from a residential egress, where the
    // page returns HTTP 200 in under a second.
    //
    // ⚠ CORRECTED 2026-09-20 — THE CAUSE WAS THE USER-AGENT, NOT THE EGRESS.
    // This comment used to say the 2026-09-09 worksheet's "terms found at: none
    // found at the usual locations" was an artifact of running behind AS62651,
    // the VPN that made mempool.space look dead. Measured from a clean
    // residential connection (Spectrum, proxy:false, hosting:false), same host,
    // same second, varying ONLY the request header:
    //
    //     no User-Agent                      403   919 bytes
    //     PROBE_USER_AGENT (FinanceNow/1.0)  403   919 bytes
    //     curl/8.0                           403   919 bytes
    //     a browser UA                       200   83,325 bytes
    //
    // So site.financialmodelingprep.com filters by user-agent, and the egress was
    // never the variable. This is the same misattribution CLAUDE.md already
    // records three instances of — a single observation read as a property of the
    // world — and it was made here twice.
    //
    // PRACTICAL CONSEQUENCE, which is why this is worth the space: `npm run
    // terms:report` will report FMP unreadable from EVERY network, forever,
    // because the probe sends PROBE_USER_AGENT. The cure is to open the page in a
    // browser, not to re-run from somewhere else. Do not spoof a browser UA for
    // DATA fetches — the app's honest agent is what robots.txt checking is built
    // on — this is only about a human reading a public legal page.
    // (1) Yes — 2.2.1 restricts to personal/non-business/non-commercial.
    // (2) No — it does not vary by plan; 2.2.2 says "irrespective of whether
    //     such usage is complimentary or paid".
    // (3) The mechanism exists, but it is an Order Form / "specific agreement"
    //     (2.1, 2.2.2) — not something a paid key confers.
    //
    // ✅ RATIFIED 2026-09-20 (owner). `review` → 'verified', dated to the reading
    // itself (2026-09-13), not to the ratification — the field records when the
    // document was read. Verdict stays 'conditional': §2.2.1 affirmatively
    // contemplates personal use, so this is not a flat prohibition, and the
    // conditions above carry the multi-user bar. Ratifying records that the
    // document was genuinely read. It clears nothing.
    reviewedAt: '2026-09-13',
    review: 'verified',
    confidence: 'high',
  },
  {
    // READ 2026-10-07 on the owner's machine (T-430; https://www.marketaux.com/tos, "Last updated
    // January 10, 2021", a generic template). Review stays seeded until the owner ratifies (D46).
    // The owner chose on 2026-10-07 to build for personal use now and ask Marketaux in writing
    // (docs/licensing/marketaux-enquiry-2026-10-07.md, not sent) to (a) confirm the "automated
    // means" representation does not apply to its own API and (b) approve use in a public app.
    // Under D22 the trigger is the first page load by anyone other than the owner.
    domain: 'marketaux.com',
    name: 'Marketaux',
    verdict: 'conditional',
    termsUrl: 'https://www.marketaux.com/tos',
    finding:
      'Financial news API (keyed; free plan 100 requests a day, 3 articles per request, per its ' +
      'pricing page). READ 2026-10-07. Licence: "you are granted a limited license to access and use ' +
      'the Site and to download or print a copy of any portion of the Content … solely for your ' +
      'personal, non-commercial use." Prohibited activities: "The Site may not be used in connection ' +
      'with any commercial endeavors except those that are specifically endorsed or approved by us." ' +
      'User representations (6): "you will not access the Site through automated or non-human means, ' +
      'whether through a bot, script or otherwise", which read literally excludes using the API, and ' +
      'is most likely template text never adapted to an API business; only Marketaux can say. The ' +
      'FAQ: "We only provide a short snippet of articles along with their links." No attribution ' +
      'requirement is stated.',
    conditions: [
      '⚠ PERSONAL USE — satisfied PRE-LAUNCH, blocking AT LAUNCH (D96, 2026-10-09; extends D22). The licence is "solely for your personal, non-commercial use", and everything done before launch is personal use. The FIRST NON-OWNER PAGE LOAD ends that. At launch: Marketaux\'s written approval ("except those that are specifically endorsed or approved by us"; enquiry drafted, docs/licensing/marketaux-enquiry-2026-10-07.md)',
      'Confirm with Marketaux that the "automated or non-human means" representation (User Representations, 6) does not apply to its own API (docs/licensing/marketaux-enquiry-2026-10-07.md)',
      'Show the headline, snippet and link only, as its FAQ describes, crediting each article to its own publisher',
      'Stay within the plan\'s daily request limit (free: 100 a day); responses are cached six hours per ticker',
    ],
    reviewedAt: '2026-10-07',
    review: 'seeded',
    confidence: 'medium',
  },
  {
    domain: 'finnhub.io',
    name: 'Finnhub',
    verdict: 'conditional',
    termsUrl: 'https://finnhub.io/terms-of-service',
    finding:
      'Commercial market-data API. READ 2026-09-20 (the document carries NO date, and reserves the ' +
      'right to change without notice). The operative clause is under “Redistribution Rights and ' +
      'Personal Use”: “You hereby agree to not redistribute or share access to data or derived ' +
      'results from the data obtained from Finnhub with anyone or any 3rd party without written ' +
      'approval from Finnhub.” It reaches further than “redistribute” suggests — “derived results” ' +
      'and “anyone” mean a chart computed from the data, shown to one other person, is covered. The ' +
      'same section sets the default scope of every plan: “All plan listed on Finnhub website is ' +
      'strictly for personal use unless explicitly stated otherwise”, and “Personal plan can’t be ' +
      'used by any business even internally without a written approval”. Three separate ' +
      'disqualifiers end personal-plan eligibility, any one alone: being a registered securities ' +
      'professional, using the data for a business or registering under a business name, or ' +
      'deducting the subscription as a business expense.',
    conditions: [
      '⚠ SINGLE-USER ONLY — satisfied TODAY, blocking AT RELEASE (D22, 2026-09-23). Nobody but the owner can load a page today, so this licence is currently met. The FIRST NON-OWNER PAGE LOAD — a private beta, a demo link, a shared staging URL — puts the app outside it. To operate beyond that: ask for written approval — the Redistribution Rights and Personal Use section reaches "derived results" shown to "anyone", so a chart shown to one other person is covered. See docs/decisions/2026-09-23-owner-decisions.md.',
      'Valid API key required — no keyless path',
      'Stay under 30 API calls/second in aggregate; stacking plans does NOT raise the limit',
      'Personal use only: the account must not be registered to a business, used by a business even internally, or expensed as a business cost — any one alone ends eligibility',
      'Redistribution — including DERIVED results — to anyone requires prior written approval from Finnhub. A multi-user deployment is barred by default and no tier lifts it',
      'LAUNCH STEP (D241, 2026-11-21): the owner dropped the drafted permission enquiry — no written approval is pursued. At launch, remove Finnhub from the quote ladder unless approval has arrived some other way; FMP, Twelve Data, Tiingo and Alpha Vantage remain around it, so nothing empties (D21). See docs/decisions/2026-11-21-owner-decisions.md and docs/LEGAL-REVIEW.md §2',
      'On subscription end or lapse, delete all stored Finnhub data: “All data must be deleted should your subscription to that data ends.” Covers caches, DB rows and committed test fixtures',
      'No Finnhub trademark or logo as branding — the Terms grant no right to any mark',
    ],
    // ✅ 2026-09-20: READ, from a structure-preserving capture on the owner's machine.
    // All 13 quoted clauses were grep-verified verbatim against the source by an
    // adversarial check, including the document's own ungrammatical "You are
    // securities professional". `review` is LEFT at 'seeded' deliberately: the
    // reading is done, flipping the flag is the owner's act — same posture as FMP.
    //
    // ⚠ THIS IS THE SAME SHAPE AS FMP §2.2.2, INDEPENDENTLY ARRIVED AT. Both say a
    // multi-user deployment needs WRITTEN APPROVAL, and that buying a higher tier does
    // not confer it. Two of the eight sources on the personal-vs-commercial question
    // now read the same way, which makes it a pattern rather than one vendor's quirk.
    //
    // ⚠ NO SAFE HARBOUR, and the conditions above must not be read as one. Termination
    // is at Finnhub's "sole discretion" without prior notice, so Finnhub judges
    // compliance unilaterally. The conditions reduce exposure; they do not license it.
    //
    // Three things this document does NOT settle, all of which argue for keeping the
    // entry conservative:
    //   1. Whether a tier exists that "explicitly stated otherwise" and grants
    //      commercial rights. The escape hatch is written into the clause, but no plan
    //      in the ToS names such rights. Its absence here is NOT evidence none exists.
    //   2. The boundary of "derived results" — the term is never defined.
    //   3. Two documents incorporated by reference are absent: "Page 23-24 of UTP plan
    //      data policies" (which carries the operative Non-Professional test) and the
    //      Subscriber Agreement form. The real test lives there, not here.
    //
    // ⚠ Its own broad reading cuts inward too: "share access to data ... with anyone or
    // any 3rd party" arguably reaches the hosting provider, CDN, and log/error-reporting
    // services of any deployment. Unresolved, and worth raising in any written request.
    //
    // ⚠ Do NOT reflexively flip verdict to 'prohibited'. As with FMP, that is enforced
    // by assertSourceNotProhibited inside pinnedFetch — a socket-level block. Finnhub is
    // a rung of the equity quote ladder. 'conditional' with the conditions above is the
    // honest interim while written approval is sought.
    //
    // Full reading and the adversarial verification: docs/audits/terms-review-finnhub-2026-09-20.md
    //
    // ✅ RATIFIED 2026-09-20 (owner). Verdict stays 'conditional'.
    // ⚠ confidence is 'medium', not 'high', and the gap is deliberate: the document
    // carries NO DATE and reserves the right to change without notice, and two
    // documents it incorporates by reference — UTP plan data policies pp.23-24 and the
    // Subscriber Agreement — are unread. The reading is solid; what it covers is not
    // the whole instrument.
    reviewedAt: '2026-09-20',
    review: 'verified',
    confidence: 'medium',
  },
  {
    domain: 'twelvedata.com',
    name: 'Twelve Data',
    verdict: 'conditional',
    termsUrl: 'https://twelvedata.com/terms',
    finding:
      'Commercial market-data API. READ 2026-09-20 (Terms of Use, “Last updated: January 1, 2026”, ' +
      'Twelve Data Pte. Ltd., Singapore). ⚠ The agreement binds an ANONYMOUS FETCHER, not just an ' +
      'account holder: assent is by use — “BY PURCHASING, ACCESSING, DOWNLOADING, OR USING THE ' +
      'TWELVE DATA PLATFORM … YOU … AGREE TO BE BOUND”, and “Platform” is defined to include “the ' +
      'APIs (REST and WebSocket)”. The default licence is INTERNAL USE ONLY, defined as “use solely ' +
      'for Customer’s internal business purposes and not for redistribution or external commercial ' +
      'purposes”. §2.2 is an ENUMERATED grant (“Customer is granted a limited, non-exclusive license ' +
      'to:” followed by a closed list), so anything not listed is ungranted — absence of a ' +
      'prohibition does not create a right. “Redistribution” is defined broadly as “any publication, ' +
      'distribution, or provision of Data to third parties”, with no carve-out for non-commercial, ' +
      'small-scale or free provision, and §2.2(e) permits it — expressly including EXTERNAL DISPLAY ' +
      '— “only if and as expressly authorized by a Redistribution Rights Add-On or separate written ' +
      'agreement”.',
    conditions: [
      '⚠ SINGLE-USER ONLY — satisfied TODAY, blocking AT RELEASE (D22, 2026-09-23). Nobody but the owner can load a page today, so this licence is currently met. The FIRST NON-OWNER PAGE LOAD — a private beta, a demo link, a shared staging URL — puts the app outside it. To operate beyond that: ask for the Redistribution Rights Add-On or a written agreement (§2.2(e)). See docs/decisions/2026-09-23-owner-decisions.md.',
      'Valid API key required',
      'Respect the plan credit budget',
      '§2.1/§2.2(a): the licence covers Internal Use only. Every cache, table and log holding Data must exist for the maintainer’s own use',
      '§2.2(e): ANY external display or redistribution needs a Redistribution Rights Add-On or a separate written agreement — and carries attribution requirements set outside this document',
      '§2.3(e): never remove, alter or obscure proprietary notices or labels — binds at EVERY tier, including today',
      '§2.3(l) + §5.6(b): Free Tier and Free Trial data may not be used for commercial purposes',
      '§2.3(f)/(k): no derivative financial products, and no combining Data with other sources to build a competing product, without written permission',
      '§2.3(g): caching is capped by timeframes set in the Documentation (twelvedata.com/docs) — NOT in the terms, and currently unverified against this app’s TTLs',
      '§12.5 + §16.2: on termination, delete all Data within 30 days, with certification if requested — store it so it can be enumerated and destroyed',
      '§8.3: Twelve Data may modify, suspend or remove any Data or endpoint at any time without notice or liability — nothing here may be load-bearing (D21)',
    ],
    // ✅ 2026-09-20: READ, from a structure-preserving capture on the owner's machine.
    // All quotes verified verbatim AND contiguous by an adversarial pass. `review` stays
    // 'seeded' — the flip is the owner's act, same posture as FMP and Finnhub.
    //
    // ⚠ THE FIRST READING OF THIS DOCUMENT WAS THROWN AWAY, and the reason is a warning
    // for anyone re-reading it. The HTML had been flattened to a single line, so headings,
    // lead-ins and numbered sub-clauses ran together; quotes matched the capture
    // byte-for-byte while misrepresenting the document's structure. In a numbered
    // agreement the structure IS the meaning. Capture with block structure preserved.
    //
    // ⚠ TWO THINGS THE DOCUMENT DOES NOT SETTLE, both recorded rather than argued away:
    //   1. "Internal Use" means "internal BUSINESS purposes". Whether an unpaid personal
    //      project is an internal BUSINESS purpose is genuinely unclear, and the app may
    //      sit outside the only permitted-use category even TODAY, solo. Nobody has
    //      resolved this; do not assume the solo case is safe merely because it is small.
    //   2. §2.3(g) defers cache limits to the Documentation, which is a separate document
    //      and unread. This app's TTLs are unverified against the binding limit.
    //
    // ⚠ UNCAPPED PERSONAL EXPOSURE. §9.1(c) makes "Unauthorized use or redistribution of
    // Data" an express indemnity trigger and §10.3(a) lifts the §10 liability limits from
    // Customer indemnity obligations. Getting the redistribution question wrong is not a
    // capped commercial risk.
    //
    // Full reading: docs/audits/terms-review-twelvedata-binanceus-2026-09-20.md
    //
    // ✅ RATIFIED 2026-09-20 (owner). Verdict stays 'conditional'.
    // ⚠ confidence stays 'medium' because the reading did NOT settle the question it
    // most needed to: "Internal Use" is defined as internal BUSINESS purposes, and
    // whether an unpaid personal project qualifies is unresolved. 'verified' here means
    // the document was read, not that this app is inside the licence.
    reviewedAt: '2026-09-20',
    review: 'verified',
    confidence: 'medium',
  },
  {
    domain: 'tiingo.com',
    name: 'Tiingo',
    verdict: 'conditional',
    // ✅ FOUND AND READ 2026-09-14 in a browser (the SPA renders the footer link only
    // there; nine guessed paths across two sessions all missed /tos).
    // ⚠ 1.6(a) STARTER PLANS — RESOLVED AND ACTED ON 2026-09-15:
    // "you may not write, save, archive, back up, or otherwise retain Tiingo Data in
    // any persistent or durable storage ... only transiently in volatile memory or in
    // a temporary, non-persistent cache", removed "immediately after the calculation
    // or operation is completed".
    //
    // OWNER DECISION 2026-09-15: development runs on the STARTER plan. So §1.6(a)
    // binds, and `security-ohlcv` + `security-returns` now fetch api.tiingo.com with
    // `next: { revalidate: 0 }` — Next's revalidate persists to .next/cache on disk,
    // which is the case the clause names. Guarded by
    // __tests__/tiingoUncached.test.ts, which reads the route sources, because this
    // is the kind of constraint a later performance pass silently reverses.
    //
    // ⚠ At the time this was settled NO TIINGO KEY WAS CONFIGURED (.provider-config
    // carried `configs.tiingo.enabled: true` and no apiKey; no env var either), so
    // nothing had been fetched and nothing was in breach. It also means trailing
    // returns — whose ONLY source is Tiingo — currently serve `source: 'none'`.
    // Adding the Starter key is what revives them.
    //
    // The strict reading also rules out an in-process LRU as a substitute for the
    // disk cache: "immediately after the operation is completed" leaves no room for
    // a cross-request TTL, however volatile the memory.
    // 7.3: "All data via the API is for internal consumption only... Redistribution is
    // only available upon special request and permission, and comes with additional
    // fees" — the FMP/Twelve Data/Bitget pattern again. If redistribution is ever
    // licensed, attribution must read "Data sourced by Tiingo" with a link.
    // Full reading: docs/audits/terms-review-apis-2026-09-14.md
    termsUrl: 'https://www.tiingo.com/tos',
    finding:
      'Commercial market-data API with a free tier for personal use. Keyed access; end-of-day and IEX data carry exchange-derived redistribution limits set by the plan.',
    conditions: [
      '⚠ SINGLE-USER ONLY — satisfied TODAY, blocking AT RELEASE (D22, 2026-09-23; applied 2026-09-24 under T-408). Nobody but the owner can load a page today, so this licence is currently met. The FIRST NON-OWNER PAGE LOAD — a private beta, a demo link, a shared staging URL — puts the app outside it. To operate beyond that: §7.3 — "All data via the API is for internal consumption only... Redistribution is only available upon special request and permission, and comes with additional fees" — so ask Tiingo for redistribution permission. ⚠ And read the PLAN LICENCE, not only the ToS: the ToS says a licence accompanying the Software "shall take precedence" in any conflict and that display or data redistribution requires a SEPARATE licence, so the document that governs a public deployment is the one that comes with the plan. If licensed, attribution must read "Data sourced by Tiingo" with a link. See docs/decisions/2026-09-23-owner-decisions.md.',
      'Valid API key required', 'Free tier is personal use — no redistribution'],
    // ⚠ 2026-08-30: Tiingo's ToS says a licence accompanying the Software
    // "shall take precedence" over the Terms in any conflict, and that display
    // or data redistribution requires a SEPARATE licence. So this entry rests
    // on a document the plan's own licence can override — and displaying quotes,
    // which is what this app does, may be exactly what that separate licence
    // covers. The ToS alone does not settle it.
    reviewedAt: '2026-09-14',
    review: 'verified',
    confidence: 'medium',
  },
  {
    // READ 2026-09-26 (T-005; docs/audits/terms-review-seeded-2026-09-26.md); marked verified 2026-10-04 (D54):
    // ⚠ PERSONAL, NON-COMMERCIAL — ToS §2(a): commercial use includes providing "information accessed
    // through the Alpha Vantage Platform" to others. Same class as FMP/Finnhub/Twelve Data → T-151.
    // RULED 2026-09-30 (T-413): D43 — personal use only (D22).
    domain: 'alphavantage.co',
    name: 'Alpha Vantage',
    verdict: 'conditional',
    termsUrl: 'https://www.alphavantage.co/terms_of_service/',
    finding:
      'Documented API issued against a free key, 25 requests/day on the free tier. Terms of Service (PDF), read 2026-09-26, §2(a): the licence is "for personal, non-commercial use", and use is commercial if, among four tests, "You plan to use or provide information accessed through the Alpha Vantage Platform as part of any type of commercial activity that allows individuals or entities other than User to access information directly or indirectly". Commercial use is by written agreement (premium@alphavantage.co).',
    conditions: [
      'Valid API key required', 'Free tier is 25 requests/day — do not exceed',
      '⚠ SINGLE-USER ONLY — satisfied TODAY, blocking AT RELEASE (D22, 2026-09-23; applied 2026-09-30 under T-413 / D43). Nobody but the owner can load a page today, so this licence is currently met. The FIRST NON-OWNER PAGE LOAD — a private beta, a demo link, a shared staging URL — puts the app outside it. To operate beyond that: Terms of Service §2(a) licenses "personal, non-commercial use" and counts as commercial any use that lets individuals or entities other than the user access the information "directly or indirectly"; commercial use is by written agreement (premium@alphavantage.co). It is the IPO calendar\'s only source, the earnings calendar\'s second source behind FMP (T-458, one request a day), and the last rung of the equity quote ladder. See docs/decisions/2026-09-30-owner-decisions.md.',
    ],
    reviewedAt: '2026-09-26',
    review: 'verified',
    confidence: 'medium',
  },
  {
    // READ 2026-09-26 (T-005; docs/audits/terms-review-seeded-2026-09-26.md); marked verified 2026-10-04 (D55):
    // ⚠ TWO API AGREEMENTS at pro.coinmarketcap.com. Personal: "strictly for your personal use", no
    // aggregation for third parties, storing only "for caching purposes". Commercial: display licence
    // on "Your Product" + REQUIRED attribution "Data provided by CoinMarketCap.com" with hyperlink
    // (not rendered today). Which binds depends on the key’s plan.
    // RULED 2026-09-30 (T-413): D44 — personal use only (D22): the owner's key is free, absent or
    // unconfirmed, so the Personal API terms govern.
    domain: 'coinmarketcap.com',
    name: 'CoinMarketCap',
    verdict: 'conditional',
    // termsUrl is the Personal API agreement, the one D44 applies. Until 2026-10-04 it named a
    // documentation anchor that now redirects to a docs landing. The address was found by web search
    // that day (indexed as "CoinMarketCap API Terms of Use - Personal"), not opened from the cloud
    // session that recorded it. The Commercial agreement's address was not recorded.
    termsUrl: 'https://pro.coinmarketcap.com/user-agreement-personal/',
    finding:
      'Keyed API under two agreements, both read 2026-09-26; which one binds depends on the key\'s plan, and D44 treats the owner\'s key as personal. The Personal API terms: "The Service is strictly for your personal use", and you may not "Copy, manipulate or aggregate any Content (including data) for the purpose of making it available to any third party" or "Download or store Content other than for caching purposes". The Commercial API terms license the Content "solely on Your Product" and require that "Your Product shall prominently provide attribution to CoinMarketCap as follows: \'Data provided by CoinMarketCap.com\' and shall include a hyperlink to such website."',
    conditions: [
      'Valid API key required', 'Attribute CoinMarketCap on any surface showing its data',
      '⚠ SINGLE-USER ONLY — satisfied TODAY, blocking AT RELEASE (D22, 2026-09-23; applied 2026-09-30 under T-413 / D44). Nobody but the owner can load a page today, so this licence is currently met. The FIRST NON-OWNER PAGE LOAD — a private beta, a demo link, a shared staging URL — puts the app outside it. To operate beyond that: the Commercial API agreement, which requires "Data provided by CoinMarketCap.com" with a hyperlink on every surface showing its data — not rendered today. Meanwhile the Personal terms also bar storing Content "other than for caching purposes". See docs/decisions/2026-09-30-owner-decisions.md.',
    ],
    reviewedAt: '2026-09-26',
    review: 'verified',
    confidence: 'medium',
  },
  {
    // No longer fetched since 2026-10-13 (T-423, D102, D103): /live-data/ohlcv was the last route
    // calling api.binance.com, and its candles now come from CoinGecko, its closing prices from
    // DefiLlama. Entry kept as the record of the verdict; nothing in dataSources.ts names it.
    // READ 2026-09-26 (T-005; docs/audits/terms-review-seeded-2026-09-26.md) — review stays seeded until the owner ratifies:
    // UNREAD — /en/terms serves only navigation to curl, headless Chrome and the Chrome extension.
    // Moot for a US deployment: api.binance.com answers 451 (geo-block); Binance.US is verified.
    domain: 'binance.com',
    name: 'Binance',
    verdict: 'conditional',
    termsUrl: 'https://www.binance.com/en/terms',
    finding:
      'Publishes documented, keyless public market-data REST endpoints intended for programmatic use, under per-endpoint request weights. Note this is a terms verdict, not an availability one: binance.com answers 451 from many hosts on geographic grounds.',
    conditions: ['Respect the published per-endpoint request weights'],
    reviewedAt: '2026-08-06',
    review: 'seeded',
    confidence: 'medium',
  },
  {
    // No longer fetched since 2026-10-13 (T-423, D102, D103): /live-data/ohlcv was the last route
    // calling api.binance.us. Entry kept as the record of the verdict, and of the contest below;
    // nothing in dataSources.ts names it.
    domain: 'binance.us',
    name: 'Binance.US',
    verdict: 'conditional',
    // Was /terms until 2026-09-13 — that 404s. Real URL found via the site footer.
    termsUrl: 'https://www.binance.us/terms-of-use',
    finding:
      'Same documented keyless public market-data endpoints as the global venue, under US terms and ' +
      'weights. READ 2026-09-20 (Terms of Use, last updated 2026-06-05, BAM Trading Services Inc.). ' +
      'The only permission in the document is the Intellectual Property licence, granted “for your ' +
      'non-commercial personal or internal business uses”, and it is a grant that is then NARROWED: ' +
      'it “does not permit (1) the resale of the Materials; (2) the distribution, public ' +
      'performance, or public display of any Materials; (3) the modification or derivative uses of ' +
      'the Materials; and (4) the use of the Materials other than for their intended purposes.” ' +
      '“Materials” expressly covers “information, data, text, code … contained on our Sites or such ' +
      'other mode of access (including through the BAM APIs)”, so market data is Materials. The ' +
      'Covenants lead-in — “You covenant and agree that you shall not:” — carries NO account ' +
      'predicate, so its bars bind a keyless fetcher today: (2) no “robot, spider, other automatic ' +
      'device, or manual process to monitor or copy our Website without our prior written ' +
      'permission”, and (6) no “action that imposes an unreasonable or disproportionately large load ' +
      'on our infrastructure”.',
    conditions: [
      '⚠ SINGLE-USER ONLY — satisfied TODAY, blocking AT RELEASE (D22, 2026-09-23). Nobody but the owner can load a page today, so this licence is currently met. The FIRST NON-OWNER PAGE LOAD — a private beta, a demo link, a shared staging URL — puts the app outside it. To operate beyond that: ⚠ NO ROUTE IS STATED in the terms — the longest-lead of the four. Whether an undocumented route exists is something only Binance.US can answer, and the reading cannot distinguish "undocumented" from "none". See docs/decisions/2026-09-23-owner-decisions.md.',
      'Respect the published per-endpoint request weights',
      'Report the serving venue — it is a different market than binance.com',
      'Solo, non-public use only. The IP licence does not permit distribution or public display of Materials, and is “personal to you” and non-sublicensable',
      'Covenants (6): stay well under any load that could read as “unreasonable or disproportionately large” — this binds with no account',
      'Do not treat the Prohibited Use list as exhaustive — its own lead-in says the types listed “are representative, but not exhaustive”',
      'Market data is served “as is … for informational purposes only, without representation or warranty” and may come from third-party sources — label it accordingly in the UI',
      'No Binance.US name or logo without written permission; the Trademarks clause grants no licence to “use, copy, or imitate” a mark',
      'Introducing an account or API key changes the analysis — the account-gated obligations then attach and this reading must be redone',
    ],
    // ✅ 2026-09-20: READ, structure-preserving capture, owner's machine. Quotes verified
    // verbatim AND contiguous adversarially. `review` stays 'seeded' — owner's act.
    //
    // ⚠ THE VERDICT IS GENUINELY CONTESTED, AND THAT IS RECORDED RATHER THAN RESOLVED.
    // The adversarial pass challenged 'conditional' on limb (3): the licence does not
    // permit "the modification or derivative uses of the Materials", and Finance Now is
    // an ANALYTICS app whose whole purpose is computing indicators from price data. On a
    // strict reading, the core use may sit outside the grant even solo. It is left at
    // 'conditional' because 'prohibited' is a pinnedFetch SOCKET BLOCK and Binance.US is
    // the steady-state crypto CHART source for a US egress (binance.com 451s on US IPs,
    // see CLAUDE.md) — not because the challenge was answered. It was not.
    //
    // 2026-10-12 (T-423, D102): the price backup on /live-data/markets and the coin-list
    // ordering no longer call it. 2026-10-13 (T-423 step d, D103): nor does
    // /live-data/ohlcv, the last caller. Charts read CoinGecko's candles and DefiLlama's
    // closing prices, which cover the history older than 365 days that CoinGecko's free
    // service refuses.
    //
    // ⚠ THIS IS THE ONLY ONE OF THE FOUR WITH NO STATED ROUTE THROUGH. FMP names an Order
    // Form, Finnhub names written approval, Twelve Data names a Redistribution Rights
    // Add-On. This document names no mechanism for multi-user permission at all, so
    // "negotiate terms before launch" has no address to write to here. Worth knowing
    // before the app depends on it.
    //
    // ⚠ THREE INCORPORATED DOCUMENTS ARE UNREAD: Disclosures, the Privacy Policy "and
    // other policies mentioned therein", and Trading Rules. Their absence bounds this
    // reading; it is not clearance.
    //
    // Asymmetric risk: the user indemnity is UNCAPPED and triggers on "breach or alleged
    // breach", while BAM's own liability is capped at $10,000.
    //
    // Full reading: docs/audits/terms-review-twelvedata-binanceus-2026-09-20.md
    //
    // ✅ RATIFIED 2026-09-20 (owner) — with the contest above standing. This is the one
    // entry where 'verified' and the verdict pull in different directions, so read them
    // as answering different questions: the `review` field asserts the document was
    // READ, and confidence 'medium' carries the doubt about what it means. The owner
    // ratified knowing limb (3) is unanswered and that three incorporated documents
    // (Disclosures, Privacy Policy, Trading Rules) are unread.
    reviewedAt: '2026-09-20',
    review: 'verified',
    confidence: 'medium',
  },
  {
    domain: 'stocktwits.com',
    name: 'StockTwits',
    verdict: 'conditional',
    termsUrl: 'https://stocktwits.com/terms',
    finding:
      'Public symbol-stream endpoints are reachable without a key and are widely used by third-party apps, but the terms reserve the platform\'s content and require attribution. Treat message text as StockTwits content shown with credit, not as data to store or re-serve.',
    conditions: [
      'Attribute StockTwits on any surface showing its messages',
      'Display only — do not mirror, store long-term, or re-serve message content',
    ],
    // ✅ READ 2026-09-14 (docs/audits/terms-review-apis-2026-09-14.md). The terms
    // prohibit extracting content "by automated means EXCEPT as expressly authorized by
    // us in writing or through an approved API, widget, developer offering, or other
    // product rule". We are inside the carve-out, not the prohibition: stock-social
    // calls api.stocktwits.com/api/2/streams/*, their own API, never the website. That
    // distinction turns entirely on which host the code calls — keep it that way.
    // Residual question for an email, not a blocker: "an approved API" may mean one you
    // hold credentials for. We call it keylessly. `review` ratified 'verified' on
    // 2026-09-18 — that field records only that the document was read. The verdict
    // stays the owner's, and the residual question above is still open.
    reviewedAt: '2026-09-14',
    review: 'verified',
    confidence: 'medium',
  },
  {
    domain: 'reddit.com',
    name: 'Reddit',
    verdict: 'conditional',
    termsUrl: 'https://redditinc.com/policies/data-api-terms',
    finding:
      'Reddit\'s Data API Terms govern programmatic access and require registered OAuth credentials for anything beyond incidental use; unauthenticated datacenter requests are refused (403) by design rather than by accident. Public .rss/.json endpoints are read at low volume for display only.',
    conditions: [
      'Read-only, low volume, display only — no dataset building',
      'Register OAuth credentials before increasing volume',
      'Expect and accept 403s from datacenter IPs rather than working around them',
    ],
    // ✅ READ 2026-09-14 (docs/audits/terms-review-apis-2026-09-14.md) — and the document
    // T-244 named governs a path this app does not take. Reddit's Data API Terms licence
    // "the Data APIs", with commercial use requiring a separate agreement.
    // /live-data/social reads twelve public .rss endpoints on reddit.com instead, so
    // those terms describe the licence we would need IF REDDIT_CLIENT_ID were ever set.
    // What binds today is robotsDisallowed, enforced by the robotsPermits checks in the
    // two social routes and by termsGatedFetch in the Integrations Test button (which
    // read reddit.com unchecked until 2026-10-13), already the conservative state. Consequence for the deferred D8 question: lifting the gate
    // means ACCEPTING the Data API Terms, not merely registering an app.
    reviewedAt: '2026-09-14',
    review: 'verified',
    confidence: 'medium',
    // Observed first-hand by `npm run terms:report` on the owner's machine,
    // 2026-08-29: reddit.com/robots.txt disallows / for this app's agent. That
    // is a direct instruction, and a stronger signal than the 403s the entry's
    // conditions already anticipated — a 403 is a refusal we might have been
    // working around; a robots disallow is one we were not honouring at all.
    robotsDisallowed: {
      observedAt: '2026-08-29',
      liftedBy: 'REDDIT_CLIENT_ID',
      note: 'robots.txt disallows / for our user-agent. Reddit\'s Data API Terms route legitimate programmatic access through registered OAuth credentials, so configuring REDDIT_CLIENT_ID moves the request off the anonymous path robots forbids. Until then Finance Now does not fetch reddit.com.',
    },
  },
  {
    domain: 'youtube.com',
    name: 'YouTube',
    verdict: 'conditional',
    termsUrl: 'https://developers.google.com/youtube/terms/api-services-terms-of-service',
    finding:
      'Per-channel Atom feeds (/feeds/videos.xml) and the Data API v3 are published for third-party use. The API is keyed and quota-metered (100 units per search against 10,000/day); embedding must use the YouTube player, and video content must not be downloaded.',
    conditions: [
      'Link or embed via the YouTube player — never download or re-host video',
      'Data API searches only on an explicit user action (quota)',
    ],
    // ⚠ 2026-08-30: the terms probe read youtube.com/terms — the CONSUMER site
    // terms — and flagged "personal, non-commercial use" from it. That clause is
    // about watching videos on youtube.com; it does not describe Data API v3
    // use, which `termsUrl` above governs separately. Same wrong-document error
    // the CoinGecko entry carried until its API Terms were read. Read the
    // registered URL before judging this entry.
    reviewedAt: '2026-09-14',
    review: 'verified',
    confidence: 'medium',
  },
  {
    // READ 2026-09-26 (T-005; docs/audits/terms-review-seeded-2026-09-26.md); marked verified 2026-10-04 (D54):
    // FAVOURABLE — "using jsDelivr CDN is free for both personal and commercial use"; the prohibited
    // pattern is scraping "unique files across hundreds of packages", not one daily JSON.
    domain: 'cdn.jsdelivr.net',
    name: 'jsDelivr (currency-api mirror)',
    verdict: 'conditional',
    termsUrl: 'https://www.jsdelivr.com/terms',
    finding:
      'Open-source CDN serving the community `fawazahmed0/currency-api` dataset. Its terms, read 2026-09-26: "using jsDelivr CDN is free for both personal and commercial use"; what they prohibit is "Scraping large amounts of otherwise infrequently accessed content" and "Requesting unique files across hundreds of packages", and one JSON file a day is neither. The dataset itself is community-maintained and is not an official central-bank source.',
    conditions: ['Label extended-tier FX as community-sourced, never as ECB — the UI already does'],
    reviewedAt: '2026-09-26',
    review: 'verified',
    confidence: 'medium',
  },
  {
    // READ 2026-09-26 (T-005; docs/audits/terms-review-seeded-2026-09-26.md); marked verified 2026-10-04 (D54):
    // CONDITIONAL — Terms of Use §7: CC BY-SA 4.0 / GFDL, "these licenses do allow commercial uses"
    // with attribution by hyperlink to the article; §12 incorporates the User-Agent Policy, Robot
    // Policy and API:Etiquette.
    domain: 'wikipedia.org',
    name: 'Wikipedia',
    verdict: 'conditional',
    termsUrl: 'https://foundation.wikimedia.org/wiki/Policy:Terms_of_Use',
    finding:
      'Wikimedia Terms of Use, read 2026-09-26. §7: article text is licensed CC BY-SA 4.0 / GFDL, and "these licenses do allow commercial uses of your contributions, as long as such uses are compliant", with attribution "Through hyperlink (where possible) or URL to … a stable online copy". §12: API use is subject to "the User-Agent Policy, the Robot Policy, and the API:Etiquette".',
    conditions: [
      'Send an identifying User-Agent, and follow the Robot Policy and API:Etiquette (Terms of Use §12)',
      'Attribute by linking each summary to its article, and keep reused text under CC BY-SA (Terms of Use §7)',
    ],
    reviewedAt: '2026-09-26',
    review: 'verified',
    confidence: 'high',
  },

  // ── APPROVED ───────────────────────────────────────────────────────────────
  {
    // READ 2026-09-26 (T-005; docs/audits/terms-review-seeded-2026-09-26.md); marked verified 2026-10-04 (D54):
    // FAVOURABLE — the registered URL 404s; the live policy page is
    // /subfooter/site-policies-and-notices and states no reuse restriction. Federal works: 17 U.S.C.
    // §105. termsUrl moved to the live page on 2026-10-04.
    domain: 'home.treasury.gov',
    name: 'U.S. Treasury',
    verdict: 'approved',
    termsUrl: 'https://home.treasury.gov/subfooter/site-policies-and-notices',
    finding:
      'Daily par yield curve XML published by a U.S. federal agency. Its site policies and notices page, read 2026-09-26, states no reuse restriction (the /footer/data-quality address this entry named until 2026-10-04 returns 404), and works of the U.S. federal government are not subject to copyright (17 U.S.C. §105).',
    reviewedAt: '2026-09-26',
    review: 'verified',
    confidence: 'high',
  },
  {
    // READ 2026-10-03 (Market Calendar FOMC dates) — review stays seeded until the owner ratifies (D46):
    // FAVOURABLE — website policy, "Copyright/trademark": "Unless otherwise indicated, information on
    // Board's website is in the public domain and may be copied and distributed without permission.
    // Please cite to the Board as the source of the information."
    // NOT FETCHED AT RUNTIME: the FOMC meeting dates are copied by hand into lib/data/fomcCalendar.ts.
    // Registered because the app reuses the Board's information, and the registry answers "may we use
    // this website?", not only "may we fetch it?".
    domain: 'federalreserve.gov',
    name: 'Federal Reserve Board',
    verdict: 'approved',
    termsUrl: 'https://www.federalreserve.gov/disclaimer.htm',
    finding:
      'Website policy, "Copyright/trademark": information on the Board\'s website is in the public domain unless otherwise indicated and may be copied and distributed without permission; the Board asks to be cited as the source. Material marked as belonging to a non-Board party needs that party\'s permission. Used for the FOMC meeting schedule only, copied by hand; the Market Calendar cites the Board in its source line and provenance notice.',
    reviewedAt: '2026-10-03',
    review: 'seeded',
    confidence: 'high',
  },
  {
    // READ 2026-11-07 (T-456 d, D211) from a cloud session, not the owner's machine, so `seeded` until
    // the owner marks it read: "Linking and Copyright Information" (/bls/linksite.htm, last modified
    // 2016-08-05) and "BLS Copyright Information" (/opub/copyright-information.htm), which say the same.
    // READ AGAIN 2026-12-16 (T-485, D253), also from a cloud session: the BLS Public Data API Terms of
    // Service (/developers/termsOfService.htm, "Last Modified Date: August 30, 2023") and the API FAQs
    // (/developers/api_faqs.htm), because the API is now FETCHED AT RUNTIME: api.bls.gov serves the CPI
    // index and the unemployment rate to /live-data/economic-indicators. The release DATES are still
    // copied by hand into lib/data/releaseCalendar.ts, as before.
    domain: 'bls.gov',
    name: 'U.S. Bureau of Labor Statistics',
    verdict: 'conditional',
    termsUrl: 'https://www.bls.gov/developers/termsOfService.htm',
    finding:
      'Public domain with citation, as read 2026-11-07 ("everything that we publish … is in the public domain … we do ask that you cite the Bureau of Labor Statistics as the source"). API Terms of Service, read 2026-12-16: no commercial restriction; "Users of the public API should cite the date that data were accessed or retrieved", and users must state that "BLS.gov cannot vouch for the data or analyses derived from these data after the data have been retrieved" — the cycle page renders both (BLS_RETRIEVAL_NOTE). Exceeding or circumventing limits can be blocked. API FAQs: the unregistered v1 tier allows 25 queries a day; a free registered key (renewed yearly) allows 500. The 6-hour cache on /live-data/economic-indicators keeps two series inside the keyless allowance, which is shared per IP.',
    conditions: [
      'Cite the Bureau of Labor Statistics as the source, and the date the data was retrieved',
      'Display the statement that BLS.gov cannot vouch for the data after retrieval (BLS_RETRIEVAL_NOTE)',
      'Stay inside the API tier’s daily allowance — 25 queries keyless, 500 with a registered key renewed yearly',
    ],
    reviewedAt: '2026-12-16',
    review: 'seeded',
    confidence: 'high',
  },
  {
    // READ 2026-11-07 (T-456 d, D211) from a cloud session, so `seeded` until the owner marks it read:
    // the Linking Policy (/about/policies-and-information/linking, last modified 2018-05-09), the
    // Policies and Information page and the Guidelines for Citing BEA. Its copyright-policy address
    // answers 404; the linking policy carries the statement.
    // READ AGAIN 2026-12-16 (T-485, D253), also from a cloud session: the BEA API Terms of Service
    // Agreement (apps.bea.gov/API/_pdf/bea_api_tos.pdf, in full), because the API is now FETCHED AT
    // RUNTIME: apps.bea.gov serves real GDP growth (NIPA T10101) to /live-data/economic-indicators,
    // behind a free registered BEA_API_KEY. The release DATES are still copied by hand into
    // lib/data/releaseCalendar.ts, as before.
    domain: 'bea.gov',
    name: 'U.S. Bureau of Economic Analysis',
    verdict: 'conditional',
    termsUrl: 'https://apps.bea.gov/API/_pdf/bea_api_tos.pdf',
    finding:
      'Public domain with citation, as read 2026-11-07 ("the information posted on the BEA Web site is in the public domain and may be used or reproduced without specific permission"). API Terms of Service Agreement, read 2026-12-16: use is granted to "search, display, analyze, retrieve, view and otherwise ‘get’ information from BEA data", with no commercial restriction. CONDITION: "All services, which utilize or access the API, should display the following notice prominently within the application: ‘This product uses the Bureau of Economic Analysis (BEA) Data API but is not endorsed or certified by BEA.’" — rendered verbatim wherever BEA figures show (BEA_NOTICE, held by test). The BEA name must not imply endorsement; content must not be modified and still claimed as BEA’s; limits may apply and circumventing them can be blocked (none are stated numerically).',
    conditions: [
      'Display, prominently and verbatim: "This product uses the Bureau of Economic Analysis (BEA) Data API but is not endorsed or certified by BEA." (BEA_NOTICE)',
      'Never imply BEA endorsement; never modify content and still attribute it to BEA',
      'Register for the free BEA_API_KEY and respect any limits BEA sets',
    ],
    reviewedAt: '2026-12-16',
    review: 'seeded',
    confidence: 'high',
  },
  {
    // READ 2026-12-22 (T-486, D254) from a cloud session, so `seeded` until the owner marks it read:
    // the Terms and Conditions for Web APIs (/legal-information/developers/web-api-terms/) and the
    // general Terms & Conditions (/legal-information/terms/). The old securities-API doc page
    // (/webapis/webapisecurities.htm) now only points at api-community.fiscal.treasury.gov, which
    // renders nothing to a script; the TA_WS endpoint itself answers and its fields were read from a
    // live response. FETCHED AT RUNTIME: www.treasurydirect.gov/TA_WS serves auction results and
    // upcoming auctions to /live-data/treasury-auctions. The savings-bond rates and purchase limits
    // are NOT fetched: they are page text under the general terms, copied by hand into
    // lib/data/savingsBondRates.ts with the Bureau cited, the fedDecisions pattern.
    domain: 'treasurydirect.gov',
    name: 'TreasuryDirect (Bureau of the Fiscal Service)',
    verdict: 'conditional',
    termsUrl: 'https://www.treasurydirect.gov/legal-information/developers/web-api-terms/',
    finding:
      'Two documents with different reach. The Web API terms are permissive: the Fiscal Service APIs may be used "to develop a service or services to search, display, analyze, retrieve, view" its content, the Fiscal Service name may be used "to identify the source of the API content", content must not be modified "in any manner which could reasonably be interpreted" as misrepresenting it, access may be limited or blocked, and no key or registration is required. The GENERAL site terms are narrower for page material: "You may view, download and print material on this site for non-commercial personal use only", "you may not publicly display, perform, transmit, list, modify, reproduce, distribute", and "You should not assume anything on this site is necessarily in the public domain" — though government works "generally cannot be copyrighted" and the Bureau asks for credit. The auction feed rides the API terms; the hand-copied savings-bond rates (facts: the current I/EE rates, period and purchase limits) sit nearer the general terms, which is personal use before launch (D96) and a T-151 launch question after it.',
    conditions: [
      'Name TreasuryDirect / the Bureau of the Fiscal Service as the source wherever its figures show',
      'Never modify API content in a way that could misrepresent it; respect the right-to-limit (the route caches)',
      'Savings-bond rates are hand-copied page facts, never fetched by software; re-read the general-terms republication clause at launch (T-151)',
    ],
    reviewedAt: '2026-12-22',
    review: 'seeded',
    confidence: 'medium',
  },
  {
    // READ 2026-12-22 (T-486, D254) from a cloud session, so `seeded` until the owner marks it read:
    // the National Rates and Rate Caps page (/national-rates-and-rate-caps, monthly, third Monday) and
    // the website policies page (/about/website-policies). NOT FETCHED AT RUNTIME: the monthly national
    // deposit rates (CD terms 1–60 months) are copied by hand into lib/data/cdRates.ts, dated by the
    // publication's own as-of date, because the publication is an HTML table with no machine-readable
    // form and its figures carry a third-party source line.
    domain: 'fdic.gov',
    name: 'Federal Deposit Insurance Corporation',
    verdict: 'conditional',
    termsUrl: 'https://www.fdic.gov/about/website-policies',
    finding:
      'The National Rates and Rate Caps publication gives the national average deposit rate per CD term, published "every 3rd Monday of each month" from prior-month-end data. Its table carries, verbatim: "Source: S&P Capital IQ Pro; SNL Financial Data. Calculations: FDIC." — the averages are the FDIC\'s own calculation over licensed inputs. The policies page states no public-domain or reuse licence and no automated-access rule, and warns that "Permission to use copyrighted materials must be obtained from the original source and cannot be obtained from the FDIC." Nothing here is fetched by software: the figures are hand-copied monthly as dated facts with the FDIC named and its source line carried. Whether republishing the FDIC\'s published averages needs more than that credit is a counsel question (brief A18) — facts and government calculations are not copyrightable, but the inputs are licensed, so the cautious record is kept.',
    conditions: [
      'Never fetched by software — figures hand-copied from the monthly publication, dated by its own as-of date',
      "Carry the FDIC's name and its verbatim source line (S&P Capital IQ Pro; SNL Financial Data; Calculations: FDIC) beside the figures",
      'Counsel reviews the third-party-inputs question before launch (brief A18)',
    ],
    reviewedAt: '2026-12-22',
    review: 'seeded',
    confidence: 'medium',
  },
  {
    // READ 2026-12-23 (T-487, D256) from a cloud session, so `seeded` until the owner marks it read:
    // the FRED® API Terms of Use (fred.stlouisfed.org/docs/api/terms_of_use.html, in full) and the
    // ICE Data terms block that the ICE BofA series carry in their own `notes` field (read from a
    // live /fred/series response for BAMLC0A0CMEY). FETCHED AT RUNTIME: api.stlouisfed.org serves
    // the ICE BofA bond-index yields (effective yield + semi-annual yield to worst) to
    // /live-data/bond-yields, behind a free registered FRED_API_KEY.
    domain: 'stlouisfed.org',
    name: 'FRED® API (Federal Reserve Bank of St. Louis) — ICE BofA bond indices',
    verdict: 'conditional',
    termsUrl: 'https://fred.stlouisfed.org/docs/api/terms_of_use.html',
    finding:
      'Two layers with different reach. The FRED API terms require, verbatim and prominently: "This product uses the FRED® API but is not endorsed or certified by the Federal Reserve Bank of St. Louis." — rendered wherever the figures show (FRED_API_NOTICE, held by test); proprietary notices affixed to data must not be removed; an application for other users must link these terms in its own terms of use (a launch step for the (legal) pages); and "Before using data series owned by third parties for anything other than your own personal use, you must contact the data owner to obtain permission. The Federal Reserve Bank of St. Louis cannot give you such permission." The ICE BofA series are exactly such third-party series, and their notes state: "Copyright, 2023, ICE Data Indices. Reproduction of this data in any form is prohibited except with the prior written permission of ICE Data Indices." and that end-of-day index values and statistics ("Top Level Data") "are being provided for your internal use only and you are not authorized or permitted to publish, distribute or otherwise furnish Top Level Data to any third-party without prior written approval of ICE Data", with ICE enforceable as a third-party beneficiary. Before launch this is personal use (D96); AT LAUNCH the figures reach third parties, so the launch step is ICE Data Indices\u2019 prior written approval or the card is dropped — the Marketaux shape (T-151).',
    conditions: [
      'Display, prominently and verbatim: "This product uses the FRED® API but is not endorsed or certified by the Federal Reserve Bank of St. Louis." (FRED_API_NOTICE)',
      'Carry the ICE copyright line with the figures and never remove affixed proprietary notices (ICE_COPYRIGHT_NOTICE)',
      'ICE "Top Level Data" is internal-use-only: showing it to anyone but the owner needs ICE Data Indices\u2019 prior written approval — a hard launch step (T-151), or the surface is dropped at launch',
      'Free registered FRED_API_KEY; stay inside reasonable bandwidth; link the FRED API Terms of Use from the app\u2019s own terms at launch',
    ],
    reviewedAt: '2026-12-23',
    review: 'seeded',
    confidence: 'high',
  },
  {
    // READ 2026-12-09 (T-481, D250) from a cloud session, so `seeded` until the owner marks it read:
    // the Library of Congress legal page (loc.gov/legal) and congress.gov's robots.txt. congress.gov's
    // own help and legal pages answer a browser check to scripts ("Just a moment…"), so they could not
    // be opened here — read them in the owner's browser before ratifying.
    // FETCHED AT RUNTIME: the four public RSS feeds under congress.gov/rss (bills presented to the
    // President, the House and Senate floor, most-viewed bills) feed /live-data/congress-bills.
    domain: 'congress.gov',
    name: 'Congress.gov (Library of Congress)',
    verdict: 'approved',
    termsUrl: 'https://www.loc.gov/legal/',
    finding:
      'Public RSS feeds the Library of Congress publishes for syndication, carrying federal legislative information — bill numbers, titles, statuses and links — which as work of the United States government is not subject to copyright (17 U.S.C. §105; the LOC legal page\'s rights caveat concerns digitized collection items, not legislative data). robots.txt, read 2026-12-09, allows general agents outside the search paths with a 2-second crawl delay (the app reads only /rss/, four small cached feeds every half hour) and bars a list of named AI crawlers that does not cover this app\'s agent. Every surface names Congress.gov and links each bill to its own congress.gov page. The site\'s help and legal pages answer a browser check to scripts and are still to be read in the owner\'s browser.',
    reviewedAt: '2026-12-09',
    review: 'seeded',
    confidence: 'medium',
  },
  {
    // READ 2026-11-07 (T-445, D203) from this cloud session, not the owner's machine, so `seeded`
    // until the owner marks it read: the Disclaimer & Copyright page (verbatim) and the euro
    // reference rates page, plus the "Framework for the euro foreign exchange reference rates"
    // (23 June 2026 PDF). No terms document is specific to the reference rates.
    // NOT FETCHED AT RUNTIME: the rates arrive through Frankfurter (the next entry), which says
    // "The rates themselves fall under each provider’s terms." These are those terms.
    domain: 'ecb.europa.eu',
    name: 'European Central Bank (euro foreign exchange reference rates)',
    verdict: 'conditional',
    termsUrl: 'https://www.ecb.europa.eu/services/disclaimer/html/index.en.html',
    finding:
      'Disclaimer & Copyright, read 2026-11-07: "Subject to the exception below, users of this website may make free use of the information obtained directly from it subject to the following conditions:" "When such information is distributed or reproduced, it must appear accurately and the ECB must be cited as the source." "Where the information is incorporated in documents that are sold (regardless of the medium), the natural or legal person publishing the information must inform buyers, both before they pay any subscription or fee and each time they access the information taken from this website, that the information may be obtained free of charge through this website." "If the information is modified by the user (e.g. by seasonal adjustment of statistical data or calculation of growth rates) this must be stated explicitly." The exception covers documents bearing authors\' names (working papers), not the rates. The reference rates page: "The reference rates are published for information purposes only. Using the rates for transaction purposes is strongly discouraged." The Framework (23 June 2026): the rates are "not intended to be used in any market transactions" and "intended for information purposes only". Nothing on automated retrieval. The app reads the rates through Frankfurter, not the ECB\'s own site.',
    conditions: [
      'Cite the ECB as the source wherever the rates appear: every surface names the European Central Bank (lib/data/fxReference.ts, ECB_RATE_DESCRIPTION), and the agent tools return it with the figures.',
      'State modification explicitly. A pair without the euro (USD/JPY, GBP/USD …) and the change since the previous working day are worked out from the ECB\'s figures; every surface says how (pairRateBasis, and the methods page section "Currency pairs").',
      'Information only, not for transactions: shown as "for information only, not a dealable price", never as a quote to trade on.',
      '⚠ AT LAUNCH, IF THE MACRO MODULE IS SOLD: buyers must be told, before they pay and each time they see the rates, that the ECB publishes them free of charge. The "each time" half is on every surface already (ECB_FREE_OF_CHARGE); the "before they pay" half belongs on whatever page sells the module, which does not exist yet.',
    ],
    reviewedAt: '2026-11-07',
    review: 'seeded',
    confidence: 'high',
  },
  {
    // READ 2026-09-26 (T-005; docs/audits/terms-review-seeded-2026-09-26.md); marked verified 2026-10-04 (D54):
    // FAVOURABLE — "Is the API free for commercial use? Yes. The rates themselves fall under each
    // provider’s terms." No quotas; abuse rate-limiting; open source.
    // The ECB's own terms, which that sentence points to, are the entry above (read 2026-11-07).
    domain: 'frankfurter.dev',
    name: 'Frankfurter (ECB reference rates)',
    verdict: 'approved',
    termsUrl: 'https://frankfurter.dev/',
    finding:
      'Open-source, keyless API republishing the ECB\'s daily reference rates. Its site, read 2026-09-26: "Is the API free for commercial use? Yes. The rates themselves fall under each provider’s terms." and "There are no quotas. Requests are rate-limited to prevent abuse." The ECB\'s own reuse terms, which govern the rates, were not part of that reading.',
    reviewedAt: '2026-09-26',
    review: 'verified',
    confidence: 'high',
  },
  {
    // READ 2026-09-26 (T-005; docs/audits/terms-review-seeded-2026-09-26.md); marked verified 2026-10-04 (D54):
    // ⚠ RESTRICTIVE ON ITS FACE — the symbol-directory page has no terms; the site’s Copyright &
    // Disclaimer says Content "may not be copied, reproduced, transmitted, displayed … or otherwise
    // used" without written consent beyond fair use, and "Nasdaq stock symbols are proprietary to
    // Nasdaq, Inc." Whether a plain-text symbol list is "Content" is the T-407 class of judgement.
    // RULED 2026-09-30 (T-413): D41 — undecided; joins T-407 with CoinDesk and Investing.com. Kept in use meanwhile.
    domain: 'nasdaqtrader.com',
    name: 'Nasdaq Trader (symbol directory)',
    verdict: 'conditional',
    // termsUrl is the Copyright & Disclaimer page the reading quoted. Until 2026-10-04 it named the
    // symbol-directory definitions page, which carries no terms. The address was found by web search
    // that day (indexed as "Copyright & Disclaimer - Main", carrying the symbols clause quoted below),
    // not opened from the cloud session that recorded it.
    termsUrl: 'https://www.nasdaqtrader.com/Trader.aspx?id=CopyDisclaimMain',
    finding:
      'The symbol directory publishes nasdaqlisted.txt and otherlisted.txt, plain-text listing files (symbol, name, exchange; no quotes), on pages that carry no terms of their own. The site\'s Copyright & Disclaimer, read 2026-09-26, says its "Content" "may not be copied, reproduced, transmitted, displayed, performed, distributed, rented, sublicensed, altered, stored for subsequent use or otherwise used" without Nasdaq\'s prior written consent, beyond fair use and one temporary copy for personal and non-commercial use, and that "Nasdaq stock symbols are proprietary to Nasdaq, Inc." Whether the listing files are "Content" in that sense is open (T-407).',
    conditions: [
      '⚠ PERSONAL USE — satisfied PRE-LAUNCH, blocking AT LAUNCH (D96, 2026-10-09; extends D22). Everything done before launch is personal use, and the Copyright & Disclaimer allows "one temporary copy for personal and non-commercial use", so the owner\'s own fund discovery is inside it today. The FIRST NON-OWNER PAGE LOAD ends that. At launch: decide whether the plain-text symbol directory is "Content" (T-407, D41), or obtain Nasdaq\'s written consent, before the listing files feed anything others see.',
      'The site\'s Copyright & Disclaimer (read 2026-09-26) says its "Content" "may not be copied, reproduced, transmitted, displayed, performed, distributed, rented, sublicensed, altered, stored for subsequent use or otherwise used" without Nasdaq\'s prior written consent, and that "Nasdaq stock symbols are proprietary to Nasdaq, Inc." Used for fund discovery only.',
    ],
    reviewedAt: '2026-09-26',
    review: 'verified',
    confidence: 'medium',
  },
  {
    // READ 2026-09-26 (T-005; docs/audits/terms-review-seeded-2026-09-26.md); marked verified 2026-10-04 (D54):
    // FAVOURABLE — Terms of Service cover "their associated API services"; disclaimers, accelerator
    // terms and sanctions exclusions only; nothing restricts reading the API.
    domain: 'mempool.space',
    name: 'mempool.space',
    verdict: 'approved',
    termsUrl: 'https://mempool.space/docs/api/rest',
    finding:
      'Open-source Bitcoin explorer publishing a documented, keyless REST API (the page this entry links). Its Terms of Service, read 2026-09-26, cover "their associated API services" and consist of disclaimers, acceleration-service terms and sanctions exclusions; nothing in them restricts reading the API.',
    reviewedAt: '2026-09-26',
    review: 'verified',
    confidence: 'high',
  },
  {
    domain: 'bitget.com',
    name: 'Bitget (public market-data API)',
    verdict: 'prohibited',
    // RULED 2026-10-17 (T-407, owner decision D129): STOP CALLING IT. §1 lists the United
    // States among Prohibited Countries and the owner is US-resident. Whether that reaches a
    // keyless public call with no account stayed genuinely unclear (below), and D96's
    // personal-use rule cannot settle it: the clause is about where the user lives, not who
    // uses the data. The owner chose to stop rather than proceed on the narrow reading.
    // The withdraw-fee overlay was the app's only call (withdrawFeeAdapters.ts); its source
    // and parser were removed the same day, as Poloniex's were on 2026-09-15. Bitget's
    // rows in the hand-kept transferFees.ts table were left in place: they are checked by
    // hand now, on a page hidden from rollout (T-428 decides whether it returns). Lifting
    // this needs counsel's reading or Bitget's word that no-account API calls are outside §1.
    //
    // Was an API DOCUMENTATION page until 2026-09-13, not a terms document — and it
    // returned HTTP 200, so every probe scored it as 'terms reachable'. It never was.
    // Then /terms/legal turned out to be an INDEX of 17 documents, client-rendered, so
    // fetches got an empty shell. This is the operative document, read in a browser
    // 2026-09-14. Two findings, both in docs/audits/terms-review-apis-2026-09-14.md:
    //   10.1 licenses use "for non-commercial personal or internal business use" —
    //        the same internal-use shape as FMP, Twelve Data and Tiingo.
    //   ⚠ 1  lists the UNITED STATES among Prohibited Countries, and defines a
    //        Restricted Person as one who resides there. How far that reaches for a
    //        keyless public market-data call with no Account is genuinely unclear:
    //        "Platform" is defined to include API access and the preamble binds on
    //        access, but the Prohibited-Country clauses attach to Accounts and
    //        Services, which 3.1 gates behind registration. The owner is US-resident.
    //        This is the first source where a clause may bar use outright rather than
    //        limit its scope — it needs a real answer, not a maintainer's reading.
    // Until 2026-10-17 the app called this host: withdrawFeeAdapters.ts fetched
    // api.bitget.com/api/v2/spot/public/coins keylessly. Nothing calls it now (D129).
    termsUrl: 'https://www.bitget.com/terms/legal/360014944032',
    finding:
      'Terms of Use read in a browser on 2026-09-14 (docs/audits/terms-review-apis-2026-09-14.md). §10.1 licenses use "for non-commercial personal or internal business use"; §1 lists the United States among Prohibited Countries, and §2.8 makes not residing in one an eligibility condition. Whether that reaches a keyless public API call with no account is unclear: "Platform" includes API access and the preamble binds on access, but the country clauses attach to Accounts and Services, which §3.1 gates behind registration. The owner, who is US-resident, ruled on 2026-10-17 (D129) to stop calling the host rather than rely on the narrow reading; the withdraw-fee overlay, the only call, was removed that day.',
    // ══ ⚠ OWNER-FLAGGED 2026-09-23 — REVISIT PENDING, DO NOT TREAT AS SETTLED ══
    // Owner: "I have some concerns around coindesk which will require some additional
    // research, for now annotate and we will revisit this and any similar cases."
    //
    // This entry is one of FOUR in the same class — coindesk.com, investing.com,
    // publicnode.com and bitget.com — where the document's plain text does not permit
    // what the app does, and the entry is `conditional` because of an owner judgement
    // about SCOPE, not because a clause allows it. `conditional` here means "proceeding
    // on an unresolved question", which is NOT what it means on the other 20-odd
    // conditional entries, where conditions are simply obligations to honour.
    // Grouped and reasoned in docs/LEGAL-REVIEW.md §7. Tracked as T-407.
    // (Bitget left the class on 2026-10-17: owner decision D129 made it prohibited.)
    // (Investing.com left it the same day: owner decision D133 made it prohibited.)
    // ✅ SETTLED 2026-10-17 (D129): prohibited, as the top of this entry says. The rest of
    // this block is kept as the record of why it was open.
    // THIS ONE IS THE SHARPEST OF THE FOUR, on a question the others do not raise:
    // §1 lists the UNITED STATES among Prohibited Countries and defines a Restricted
    // Person as one who resides there. THE OWNER IS US-RESIDENT. This is the only source
    // where a clause may bar use OUTRIGHT rather than limit its scope.
    // ⚠ AND IT IS ALSO A D22 GAP. §10.1 licenses use "for non-commercial personal or
    // internal business use" — the same shape as FMP, Twelve Data and Tiingo — so it
    // belongs to the eight-source personal-vs-commercial set D22 answered. It did NOT
    // receive a D22 condition on 2026-09-23 because T-153 was scoped to only four of the
    // eight. Tiingo has the same gap ("Free tier is personal use — no redistribution").
    // Neither is covered by any open item; T-408 now covers both.
    //
    reviewedAt: '2026-09-14',
    review: 'verified',
    confidence: 'medium',
  },
  {
    domain: 'lbkex.com',
    name: 'LBank (public market-data API)',
    verdict: 'conditional',
    // ✅ READ 2026-09-15 on the owner's machine. The previous URL was API
    // DOCUMENTATION, not terms. The footer "Terms of Use" link points at a
    // support SECTION (a list of articles); the operative document is the User
    // Service Agreement article inside it, dated 2026-07-22.
    //
    // Two findings that pull in opposite directions, which is why confidence is
    // 'medium' on a document that was read end-to-end:
    //
    //  1. BY ITS OWN ACCEPTANCE CLAUSE IT DOES NOT REACH US. "By clicking
    //     'Agree and Register' on the LBank registration page and completing the
    //     full registration process to obtain an LBank account and password, the
    //     User is deemed to have… accepted all terms… This Agreement shall
    //     become effective immediately upon such completion." Registration is
    //     the ONLY trigger named. We never register. Contrast Bitfinex (binds on
    //     access) and Poloniex (binds on use of the Services) — three documents,
    //     three different trigger shapes. Do not generalise the trigger.
    //     There is NO API clause anywhere in the agreement.
    //
    //  2. THE IP CLAIM DOES NOT DEPEND ON THE CONTRACT. "All intellectual
    //     property rights in the content on the LBank platform, including but
    //     not limited to platform logos, DATABASES, website design, text…are
    //     owned by LBank. Users shall not reproduce, modify, copy, distribute,
    //     or use any of the foregoing materials or content for commercial
    //     purposes." And: "Any authorized browsing, copying, printing, or
    //     distribution of content on the LBank platform must not be used for
    //     commercial purposes."
    //
    // So there is no contractual bar on an anonymous keyless caller, but there
    // is a standing ownership claim over the data itself that survives the
    // absence of a contract. That lands in the same place as the other reads —
    // fine for internal/personal use, unresolved for public display — by a
    // different route. Full reading: docs/audits/terms-review-apis-2026-09-14.md
    termsUrl: 'https://www.lbank.com/support/articles/21436496711705',
    finding:
      'LBank User Service Agreement, dated 2026-07-22, read in full on the owner\'s machine 2026-09-15. It contains no API clause at all, and its acceptance clause is triggered only by completing registration ("By clicking \'Agree and Register\'… and completing the full registration process… This Agreement shall become effective immediately upon such completion"), so on its own terms it does not bind an anonymous keyless caller to api.lbkex.com. What does apply regardless of contract is the Intellectual Property section, which claims ownership of "databases" among the platform content and states that users "shall not reproduce, modify, copy, distribute, or use any of the foregoing materials or content for commercial purposes", adding that even authorised copying or distribution "must not be used for commercial purposes". Internal and personal use is untouched; public commercial display is the open question, as with every other source read.',
    conditions: [
      'Respect documented rate limits',
      'Keyless public endpoints only — no authenticated endpoints (RP-5)',
      'No commercial reproduction or distribution of the data: LBank claims database IP independently of the user agreement, and that claim binds without registration',
      '⚠ PERSONAL USE — satisfied PRE-LAUNCH, blocking AT LAUNCH (D96, 2026-10-09; extends D22). Everything done before launch is personal use, which the IP section leaves "untouched". The FIRST NON-OWNER PAGE LOAD ends that. At launch: ask LBank, or stop showing its fees to others. (Its only consumer, Transfer Fees, is hidden for launch, D89.)',
    ],
    reviewedAt: '2026-09-15',
    review: 'verified',
    confidence: 'medium',
  },
  {
    domain: 'bitfinex.com',
    name: 'Bitfinex (public conf API)',
    verdict: 'conditional',
    // ✅ READ 2026-09-14. The registered URL was an API REFERENCE page, not terms —
    // the same defect as Bitget's, and shared by all four withdraw-fee entries.
    // Two documents matter and the obvious one is not operative: the API Terms of
    // Service open "In order to use the Bitfinex API, you must first sign up for an
    // Account", which we do not (we call api-pub keylessly) — but they point onward
    // to the Market Data Terms for exactly what we consume. Those bind on ACCESS,
    // not on holding an account: "By accessing or using the Bitfinex Market Data, you
    // agree to be legally bound". Permitted Use is "personal and/or internal use",
    // "general informational purposes", or price/market analysis. Prohibited Use (g)
    // bars distributing or disseminating the data "to any party for any reason"
    // absent written consent. Also (b) and (c): no financial benchmark, reference
    // rate or index — nothing here does that, but a composite fee index would.
    // Full reading: docs/audits/terms-review-apis-2026-09-14.md
    termsUrl: 'https://www.bitfinex.com/legal/general/market-data/',
    finding:
      'Market Data Terms of Use (updated 2022-07-06) READ IN FULL on the owner\'s machine 2026-09-14. They are the operative document, not the API Terms of Service: the API Terms require an account we do not hold ("you must first sign up for an Account"), and point onward to the Market Data Terms for what we actually consume. Those bind on ACCESS rather than on holding an account — "By accessing or using the Bitfinex Market Data, you agree to be legally bound". Permitted Use is "personal and/or internal use", "general informational purposes", or price/market analysis; Prohibited Use (g) bars distributing or disseminating the data "to any party for any reason" absent written consent, and (b)/(c) bar building a financial benchmark, reference rate or index. Internal use is expressly permitted; whether showing the data to the app\'s own users is "disseminating to a party" is the open question shared with every other source. `review` was ratified `verified` on 2026-09-18, recording that the document has been read; that open question is unaffected and remains the owner\'s.',
    conditions: [
      'Respect documented rate limits',
      'Keyless public endpoints only — no authenticated endpoints (RP-5)',
      '⚠ PERSONAL USE — satisfied PRE-LAUNCH, blocking AT LAUNCH (D96, 2026-10-09; extends D22). The Market Data Terms permit "personal and/or internal use", and everything done before launch is personal use. The FIRST NON-OWNER PAGE LOAD ends that: Prohibited Use (g) bars distributing the data "to any party for any reason" without written consent. At launch: obtain Bitfinex\'s consent or stop showing its fees. (Its only consumer, Transfer Fees, is hidden for launch, D89.)',
    ],
    reviewedAt: '2026-09-14',
    review: 'verified',
    confidence: 'medium',
  },
  {
    // READ 2026-09-26 (T-005; docs/audits/terms-review-seeded-2026-09-26.md) — review stays seeded until the owner ratifies:
    // UNREAD — the site serves an "Important Tips" interstitial to every path; /en/terms is 404.
    // Behind the hidden Transfer Fees surface; not load-bearing.
    domain: 'xt.com',
    name: 'XT.com (public market-data API)',
    verdict: 'prohibited',
    // RULED 2026-10-17 (owner decision D131, beside T-407): STOP CALLING IT. No terms
    // document can be found (below), and XT's own site refuses service to the owner's
    // region, so there is nothing to rest a narrow reading on. The withdraw-fee overlay
    // was the only call; its source and parser were removed that day, as Bitget's were
    // (D129). `review` stays `seeded`: this verdict is the owner's choice on what XT does,
    // not a reading of a document, and no document has been read. XT's rows in the
    // hand-kept transferFees.ts table stay, checked by hand.
    //
    // ⚠ STILL UNREAD, and `reviewedAt` is deliberately LEFT at the 2026-08-21
    // seed date. The entry text below was rewritten 2026-09-15 with new
    // first-hand observations, but no terms document was read, and bumping the
    // date would buy another 180 days of silence from the staleness report on
    // the strength of a search that FAILED. That is precisely the laundering
    // this file's header exists to prevent.
    //
    // ⚠ XT GEO-BLOCKS THIS REGION OUTRIGHT. Observed 2026-09-15 from the owner's
    // clean residential US egress, VPN off: https://www.xt.com/ redirects to
    // /en/restrict — "We have detected that your IP is located in a restricted
    // area for XT services. Due to relevant laws and regulations, XT does not
    // provide services in your country or region." The page offers a
    // "click here to attempt logging in" bypass. It was NOT used.
    //
    // This was a harder case than Bitget's US prohibition, which is written but
    // not enforced at the edge. XT's is enforced. Both fed the same owner question,
    // and both were answered the same way on 2026-10-17: stop calling it (D129 for
    // Bitget, D131 here; docs/decisions/2026-10-17-owner-decisions.md).
    //
    // NO TERMS DOCUMENT IS REACHABLE. Five approaches, all exhausted 2026-09-15:
    //   1. www.xt.com footer          → geo-redirect, zero anchors rendered
    //   2. doc.xt.com (this URL)      → Docusaurus API docs, zero legal links
    //   3. /sitemap/en.xml            → 33,246 URLs, 4,697 of them non-price,
    //                                   and NOT ONE terms/legal/privacy page
    //   4. /en/accounts/register      → i18n keys only (register.terms,
    //                                   register.agreeTermsAndPolicy); the URLs
    //                                   resolve client-side from a locale bundle
    //   5. 12 conventional paths      → /en/terms, /en/legal, /en/agreement,
    //                                   /en/userAgreement … all 404
    // robots.txt is fully permissive ("User-agent: * / Allow: /"), which is a
    // machine-readable signal and not a licence.
    //
    // The termsUrl below remains API documentation. It is KNOWN-WRONG and kept
    // only because XT publishes no document to replace it with — the registry
    // has no null state for "this operator publishes no reachable terms". Treat
    // its HTTP 200 as meaningless; that false signal is the exact defect the
    // 2026-09-14 pass found across all five withdraw-fee entries.
    termsUrl: 'https://doc.xt.com/',
    finding:
      'Publishes a documented public REST API; the public wallet-support currency endpoint is documented as unauthenticated. Seeded from the published API documentation — the exchange ToS have NOT been read, and as of 2026-09-15 no terms document is reachable at all: XT publishes none in its 33k-URL sitemap, twelve conventional paths 404, and the docs site carries no legal links. Separately and more importantly, XT geo-blocks the owner\'s US residential egress outright ("XT does not provide services in your country or region"), which made it a second and stronger instance of the Bitget US-prohibition question rather than a pure terms matter. The owner ruled on 2026-10-17 (D131): stop calling it. The withdraw-fee overlay was the only call, and it was removed that day; this verdict records that choice, not a reading of a document.',
    reviewedAt: '2026-08-21',
    review: 'seeded',
    confidence: 'low',
  },
  {
    domain: 'publicnode.com',
    name: 'PublicNode (Allnodes) — free public RPC gateways',
    verdict: 'conditional',
    termsUrl: 'https://www.publicnode.com/terms', // the document (confirmed to carry the quoted clause, 2026-09-24); was the homepage
    finding:
      'Operates free, keyless public JSON-RPC gateways for ~75 chains, advertised for open public use with no signup or API key. Used here for a single eth_gasPrice read per chain per revalidate window — far inside any reasonable public-endpoint budget. TERMS READ on the owner\'s machine 2026-09-14, and they are the broadest clause found in any source: the user agrees not to "modify, copy, frame, scrape, rent, lease, loan, sell, re-use, display, distribute, transmit, publish, re-publish, distribute or create derivative works based on the Service or the Service Content commercially and non-commercially". Read literally that prohibits using the service at all, since an RPC provider\'s entire product is answering RPC calls and any consumer necessarily re-uses the response — which cannot be the intent, and is exactly why this is an owner judgement rather than a maintainer\'s reading. Scope limits the exposure: one route (/live-data/wallet/eth), and /wallets is already hidden from rollout. `review` was ratified `verified` on 2026-09-18 to record that the document HAS been read; the judgement above is still outstanding and is the owner\'s.',
    conditions: [
      'Read-only public JSON-RPC methods only',
      'One request per chain per revalidate window — do not poll',
      'Degrade to the static estimate rather than retrying on failure',
    ],
    // ⚠ READ 2026-09-14 — the broadest clause found in any source, and it needs an
    // owner judgement rather than a code change. Verbatim: "you agree not to modify,
    // copy, frame, scrape, rent, lease, loan, sell, re-use, display, distribute,
    // transmit, publish, re-publish, distribute or create derivative works based on the
    // Service or the Service Content commercially and non-commercially". Read literally
    // that prohibits any use at all, since an RPC provider's product IS answering calls
    // and every consumer re-uses the response. That cannot be the intent — but it is
    // what the document says, and narrowing it is not a maintainer's call to make.
    // Scope: one route (/live-data/wallet/eth), first rung of the EVM ladder, behind a
    // page hidden from rollout since 2026-08-22.
    // ══ ⚠ OWNER-FLAGGED 2026-09-23 — REVISIT PENDING, DO NOT TREAT AS SETTLED ══
    // Owner: "I have some concerns around coindesk which will require some additional
    // research, for now annotate and we will revisit this and any similar cases."
    //
    // This entry is one of FOUR in the same class — coindesk.com, investing.com,
    // publicnode.com and bitget.com — where the document's plain text does not permit
    // what the app does, and the entry is `conditional` because of an owner judgement
    // about SCOPE, not because a clause allows it. `conditional` here means "proceeding
    // on an unresolved question", which is NOT what it means on the other 20-odd
    // conditional entries, where conditions are simply obligations to honour.
    // Grouped and reasoned in docs/LEGAL-REVIEW.md §7. Tracked as T-407.
    // (Bitget left the class on 2026-10-17: owner decision D129 made it prohibited.)
    // (Investing.com left it the same day: owner decision D133 made it prohibited.)
    // THIS ONE: the broadest clause in the registry — barring re-use "commercially and
    // non-commercially", which read literally prohibits consuming an RPC provider at all,
    // since answering calls IS the product. `review: verified` records only that the
    // document was READ; the judgement has been outstanding since 2026-09-18.
    // ⚠ SMALLER AND FIXABLE: termsUrl points at the HOMEPAGE, not the document the
    // finding quotes. A verified entry should link what was read.
    // ── DECIDED 2026-09-24 (D25, T-251): KEEP THE NARROW READING — owner: "Keep the narrow
    // reading for saftey". The clause is read as a bar on redistributing or re-serving the
    // service, not on answering a call. Exposure that makes this safe to hold: one route
    // on a hidden page, plus keyless gas for four chains where the fallback is a labelled
    // estimate. Verdict stays conditional; the judgement is recorded as a judgement. The
    // OWNER-FLAGGED note above now applies to the OTHER THREE in its class (T-407).
    //
    reviewedAt: '2026-09-14',
    review: 'verified',
    confidence: 'medium',
  },
  {
    // READ 2026-09-26 (T-005; docs/audits/terms-review-seeded-2026-09-26.md); marked verified 2026-10-04 (D54):
    // ⚠ CONDITIONAL-PERSONAL — Terms of Use (09/24/2026) Article 91: no "commercial use of the
    // Platform or any content", no "data collection robots … for other commercial interests", no
    // systematic collection into "databases" without written permission. A personal run reads inside
    // it; a deployed product does not → ⚠ SINGLE-USER ONLY + D22 trigger.
    // RULED 2026-09-30 (T-413): D42 — personal use only (D22); the ToS were read 2026-09-26.
    domain: 'kucoin.com',
    name: 'KuCoin (public market-data API)',
    verdict: 'conditional',
    // termsUrl is the Terms of Use the reading quoted. Until 2026-10-04 it named the API documentation.
    // The address was found by web search that day (the top result for the Article 91 text), not
    // opened from the cloud session that recorded it. Opened on the owner's machine 2026-10-14: it
    // serves the 09/29/2026 version, quoted below.
    termsUrl: 'https://www.kucoin.com/legal/terms-of-use',
    finding:
      'KuCoin publishes a documented public REST API (www.kucoin.com/docs); the currencies endpoint (incl. per-chain withdrawal fees) is unauthenticated, under public rate limits. The exchange Terms of Use (09/24/2026), read 2026-09-26, Article 91: "The Users are not allowed to resell or make commercial use of the Platform or any content thereof"; they may not "use any data collection robots or similar data collection and extraction tools for other commercial interests"; and "Without the written permission of the Platform, it is strictly prohibited to systematically obtain the content of the Platform to directly or indirectly create or edit collections, compilations, databases". Read again 2026-10-14 (version "Last updated: 09/29/2026"): Article 91 unchanged, and Article 17(5), not recorded before, has the user undertake that it "is not a resident of or registered in, any of the Restricted Locations", where "“Restricted Locations” shall include the United States". The undertaking binds on registration (Article 14); the app never registers, and the keyless API answered from the owner\'s US residential IP.',
    conditions: [
      'Respect documented rate limits', 'Keyless public endpoints only — no authenticated endpoints (RP-5)',
      '⚠ SINGLE-USER ONLY — satisfied TODAY, blocking AT RELEASE (D22, 2026-09-23; applied 2026-09-30 under T-413 / D42). Nobody but the owner can load a page today, so this licence is currently met. The FIRST NON-OWNER PAGE LOAD — a private beta, a demo link, a shared staging URL — puts the app outside it. To operate beyond that: Terms of Use Article 91 bars commercial use of the Platform or its content, and systematic collection "without the written permission of the Platform" — ask KuCoin for that permission. The one surface it feeds, Transfer Fees, is already hidden from rollout. See docs/decisions/2026-09-30-owner-decisions.md.',
      'JUDGEMENT, not a clause that allows it (T-407, owner decision D130, 2026-10-17): Article 17(5) has a user undertake not to reside in the Restricted Locations, which include the United States, and the undertaking binds on registering an account (Article 14). The app never registers, so the keyless currencies call is kept until launch, read as D25 read publicnode. Bitget was stopped instead (D129) because its terms bind on access to the Platform, API included. LAUNCH STEP: put this question to counsel or KuCoin together with the written permission Article 91 needs (D42); the one surface it feeds, Transfer Fees, is hidden',
    ],
    reviewedAt: '2026-09-26',
    review: 'verified',
    confidence: 'medium',
  },
  {
    // READ 2026-09-26 (T-005; docs/audits/terms-review-seeded-2026-09-26.md) — review stays seeded until the owner ratifies:
    // UNREAD — the registry names the API docs; the Terms link redirects to a support landing page
    // under both fetch paths. Behind the hidden Transfer Fees surface.
    domain: 'huobi.pro',
    name: 'HTX / Huobi (public market-data API)',
    verdict: 'conditional',
    termsUrl: 'https://huobiapi.github.io/docs/spot/v1/en/',
    finding:
      'HTX publishes a documented public REST API; v2/reference/currencies (incl. per-chain withdrawal fees) is unauthenticated. Seeded from the published API documentation — the exchange ToS have not been read for this project.',
    conditions: ['Respect documented rate limits', 'Keyless public endpoints only — no authenticated endpoints (RP-5)'],
    reviewedAt: '2026-08-21',
    review: 'seeded',
    confidence: 'medium',
  },
  {
    // READ 2026-09-26 (T-005; docs/audits/terms-review-seeded-2026-09-26.md) — review stays seeded until the owner ratifies:
    // NO DOCUMENT — the registered URL now returns an OpenAPI spec whose x-guidance reads "Free
    // endpoints under /public/* … no payment required" (contact api@blockchain.com). The site’s own
    // Terms were not read.
    domain: 'blockchain.info',
    name: 'Blockchain.com (explorer)',
    verdict: 'approved',
    termsUrl: 'https://www.blockchain.com/explorer/api',
    finding: 'Documented keyless explorer API published for public use; used here only as a fallback for chain stats.',
    reviewedAt: '2026-08-06',
    review: 'seeded',
    confidence: 'medium',
  },
  {
    // READ 2026-09-26 (T-005; docs/audits/terms-review-seeded-2026-09-26.md); marked verified 2026-10-04 (D54):
    // CONDITIONAL — "Commercial use is allowed as long as the attribution is given right next to the
    // display of the data"; "You may not use our data to impersonate us". The condition is beside the
    // number, not on a sources page. Both Fear & Greed surfaces credit it beside the figure (checked
    // 2026-10-04, when the Market Structure row gained its credit). The verdict moved approved →
    // conditional the same day: the reading is conditional on that attribution, which is what
    // `conditional` means here. Nothing is fetched differently.
    domain: 'alternative.me',
    name: 'alternative.me (Fear & Greed)',
    verdict: 'conditional',
    termsUrl: 'https://alternative.me/crypto/fear-and-greed-index/',
    finding:
      'Publishes the Fear & Greed Index over a documented keyless API. Its terms, read 2026-09-26: "Commercial use is allowed as long as the attribution is given right next to the display of the data", and "You may not use our data to impersonate us".',
    conditions: [
      'Credit alternative.me right next to every display of the index, beside the figure itself, not only on a sources page',
      'Do not use the data to impersonate alternative.me',
    ],
    reviewedAt: '2026-09-26',
    review: 'verified',
    confidence: 'medium',
  },
  {
    // READ 2026-09-26 (T-005; docs/audits/terms-review-seeded-2026-09-26.md); marked verified 2026-10-04 (D54):
    // NO API DOCUMENT — the docs landing carries no terms; the Lido DAO Terms of Use govern the web
    // interface and say nothing about eth-api.lido.fi; protocol code "freely licensed to the public".
    domain: 'lido.fi',
    name: 'Lido',
    verdict: 'approved',
    termsUrl: 'https://docs.lido.fi/',
    finding:
      'Protocol publishes documented keyless APR endpoints (eth-api.lido.fi). Read 2026-09-26: the docs carry no terms, and the Lido Terms of Use govern the web interface and say nothing about the data endpoints; they state the protocol code is "freely licensed to the public". No document restricts the endpoints the app reads.',
    reviewedAt: '2026-09-26',
    review: 'verified',
    confidence: 'medium',
  },
  {
    // READ 2026-09-26 (T-005; docs/audits/terms-review-seeded-2026-09-26.md); marked verified 2026-10-04 (D54):
    // NO API DOCUMENT — the docs landing carries no terms; the Terms of Use govern the website and say
    // nothing about api.marinade.finance; "APY figures displayed are estimates".
    domain: 'marinade.finance',
    name: 'Marinade',
    verdict: 'approved',
    termsUrl: 'https://docs.marinade.finance/',
    finding:
      'Protocol publishes documented keyless APY endpoints (api.marinade.finance). Read 2026-09-26: the docs carry no terms, and the Marinade Terms of Use govern the website and say nothing about the data endpoints; they state that "any yield, return, or APY figures displayed are estimates". No document restricts the endpoints the app reads.',
    reviewedAt: '2026-09-26',
    review: 'verified',
    confidence: 'medium',
  },
  {
    // READ 2026-09-26 (T-005; docs/audits/terms-review-seeded-2026-09-26.md); marked verified 2026-10-04 (D55):
    // ⚠ AMBIGUOUS — Terms of Use (via footer) bar "data mining tools, robots, crawlers … to scrape or
    // otherwise remove data from the Interfaces or Features"; kobe.mainnet.jito.network is a
    // documented API, not a listed Interface. Recommend the narrow reading (D25 precedent).
    // RULED 2026-09-30 (T-413): D45 — the narrow (website-only) reading, as D25 took for publicnode.
    domain: 'jito.network',
    name: 'Jito',
    verdict: 'conditional',
    termsUrl: 'https://docs.jito.network/',
    finding:
      'Protocol publishes documented keyless APY endpoints (kobe.mainnet.jito.network). Its Terms of Use, read 2026-09-26 (reached from the site footer), bar using "data mining tools, robots, crawlers, or similar data gathering and extraction tools to scrape or otherwise remove data from the Interfaces or Features". The documented API is not listed as an Interface, and D45 reads the clause as governing the web interface.',
    conditions: [
      'API only (D45, 2026-09-30 — the narrow reading D25 took for publicnode). The Terms of Use bar data-mining tools, robots, crawlers or scrapers used "to scrape or otherwise remove data from the Interfaces or Features"; read as governing the web interface, not the documented APY endpoint this app calls. A judgement about scope, recorded as one: never fetch or scrape the website itself.',
    ],
    reviewedAt: '2026-09-26',
    review: 'verified',
    confidence: 'medium',
  },

  {
    domain: 'googleapis.com',
    name: 'Google APIs (YouTube Data API v3)',
    verdict: 'conditional',
    termsUrl: 'https://developers.google.com/youtube/terms/api-services-terms-of-service',
    finding:
      'Reached only for the YouTube Data API v3 search endpoint, under the YouTube API Services Terms: a registered project key, a 10,000-unit daily quota (100 per search), and no storing of API data beyond the permitted caching window.',
    conditions: [
      'Registered API key required',
      'Search only on an explicit user action — 100 quota units each',
      'Do not persist API responses beyond the permitted cache window',
    ],
    reviewedAt: '2026-09-14',
    review: 'verified',
    confidence: 'medium',
  },
  {
    // READ 2026-09-26 (T-005; docs/audits/terms-review-seeded-2026-09-26.md) — review stays seeded until the owner ratifies:
    // NO DATA CLAUSE — the site Terms (June 2017) are generic boilerplate; the developer page the
    // registry names renders only in a browser and was not read. Keyed, optional.
    domain: 'cryptopanic.com',
    name: 'CryptoPanic',
    verdict: 'conditional',
    termsUrl: 'https://cryptopanic.com/developers/api/',
    finding:
      'Commercial news-aggregation API. Keyed access under a plan licence; the free tier ended April 2026, so any use now is under a paid plan\'s terms.',
    conditions: ['Paid API key required', 'Attribute CryptoPanic and link back to source articles'],
    reviewedAt: '2026-08-06',
    review: 'seeded',
    confidence: 'medium',
  },
  {
    // READ 2026-09-26 (T-005; docs/audits/terms-review-seeded-2026-09-26.md); marked verified 2026-10-04 (D54):
    // ⚠ INTERNAL USE ONLY — Terms of Service: use "is for your internal use only … may not be resold,
    // shared, redistributed, published, posted publicly", republishing only via portions "expressly
    // marked as permissible to share publicly". Keyed, optional; personal today, a public deployment
    // needs the marked widgets or an agreement.
    // RULED 2026-09-30 (T-413): D43 — personal use only (D22).
    domain: 'messari.io',
    name: 'Messari',
    verdict: 'conditional',
    termsUrl: 'https://messari.io/terms-of-service',
    finding:
      'Commercial research and data API, keyed. Terms of Service, read 2026-09-26: "your use of any and all Services … is for your internal use only and only by one end user, and may not be resold, shared, redistributed, published, posted publicly or remarketed", except portions "clearly, prominently, and expressly marked as permissible to share publicly (i.e., certain of our APIs or widgets…)".',
    conditions: [
      'Valid API key required', 'Display with attribution — no redistribution of research content',
      '⚠ SINGLE-USER ONLY — satisfied TODAY, blocking AT RELEASE (D22, 2026-09-23; applied 2026-09-30 under T-413 / D43). Nobody but the owner can load a page today, so this licence is currently met. The FIRST NON-OWNER PAGE LOAD — a private beta, a demo link, a shared staging URL — puts the app outside it. To operate beyond that: the Terms of Service limit use to "your internal use only and only by one end user", with no publishing or sharing, except portions "clearly, prominently, and expressly marked as permissible to share publicly (i.e., certain of our APIs or widgets…)" — use only those, or get an agreement. See docs/decisions/2026-09-30-owner-decisions.md.',
    ],
    reviewedAt: '2026-09-26',
    review: 'verified',
    confidence: 'medium',
  },
  {
    // READ 2026-09-26 (T-005; docs/audits/terms-review-seeded-2026-09-26.md); marked verified 2026-10-04 (D54):
    // CONDITIONAL — User Agreement §4.1: licence "solely for purposes approved by LunarCrush";
    // Appendix 1 bars "data mining, robots, scraping … from the Interface" (keyed API use is not
    // that). No redistribution clause found. Keyed, optional.
    domain: 'lunarcrush.com',
    name: 'LunarCrush',
    verdict: 'conditional',
    termsUrl: 'https://lunarcrush.com/about/terms',
    finding:
      'Commercial social-analytics API, keyed. User Agreement, read 2026-09-26: §4.1 grants a licence "solely for purposes approved by LunarCrush from time to time"; Appendix 1 bars "data mining, robots, scraping, or similar data gathering methods of content or information from the Interface", which keyed API use is not. No redistribution clause was found. Separately, and not a terms matter: LunarCrush blocks datacenter IPs.',
    conditions: [
      'Valid API key required', 'Attribute LunarCrush on any surface showing its scores',
      'Use only for purposes LunarCrush approves (User Agreement §4.1)',
    ],
    reviewedAt: '2026-09-26',
    review: 'verified',
    confidence: 'medium',
  },
  {
    // READ 2026-09-26 (T-005; docs/audits/terms-review-seeded-2026-09-26.md); marked verified 2026-10-04 (D54):
    // ⚠ PERSONAL-ONLY — T&C (July 2023) §10.3: "solely for your own private use and not for resale or
    // other transfer to, or use by or for the benefit of, any third party"; nothing "that could
    // compete with the business of Santiment". Keyed, optional.
    // RULED 2026-09-30 (T-413): D43 — personal use only (D22).
    domain: 'santiment.net',
    name: 'Santiment',
    verdict: 'conditional',
    termsUrl: 'https://santiment.net/terms-and-conditions/',
    finding:
      'Commercial on-chain and social analytics GraphQL API, keyed. Terms and Conditions (July 2023), read 2026-09-26, §10.3: "You shall use the Services solely for your own private use and not for resale or other transfer to, or use by or for the benefit of, any third party. You agree not to use, transfer, distribute, or dispose of any data or information contained in the Services in any manner that could compete with the business of Santiment."',
    conditions: [
      'Valid API key required', 'Stay within the plan\'s metric and history entitlements',
      '⚠ SINGLE-USER ONLY — satisfied TODAY, blocking AT RELEASE (D22, 2026-09-23; applied 2026-09-30 under T-413 / D43). Nobody but the owner can load a page today, so this licence is currently met. The FIRST NON-OWNER PAGE LOAD — a private beta, a demo link, a shared staging URL — puts the app outside it. To operate beyond that: Terms and Conditions (July 2023) §10.3 — "solely for your own private use and not for resale or other transfer to, or use by or for the benefit of, any third party" — name no route to broader rights: ask Santiment directly and treat it as long-lead. See docs/decisions/2026-09-30-owner-decisions.md.',
    ],
    reviewedAt: '2026-09-26',
    review: 'verified',
    confidence: 'medium',
  },

  // ── DeFi protocol APIs (staking / yield discovery) ─────────────────────────
  // All four are protocol-operated, keyless, documented endpoints published so
  // integrators can display the protocol's own rates. Same shape as Lido and
  // Marinade above, and the same standing condition: these are the protocol's
  // published figures, to be shown as theirs and not re-derived into something
  // that looks like an independent measurement.
  {
    // READ 2026-09-26 (T-005; docs/audits/terms-review-seeded-2026-09-26.md); marked verified 2026-10-04 (D55):
    // ⚠ AMBIGUOUS — Terms of Service (PDF) bar "any robot, spider, crawler, scraper, or other
    // automated means or interface not provided by us, to access the Site to extract data";
    // api.rocketpool.net is an interface provided by them. Recommend the narrow reading.
    // RULED 2026-09-30 (T-413): D45 — the narrow (website-only) reading, as D25 took for publicnode.
    domain: 'rocketpool.net',
    name: 'Rocket Pool',
    verdict: 'conditional',
    termsUrl: 'https://docs.rocketpool.net/',
    finding:
      'Protocol publishes documented keyless network-stats endpoints (api.rocketpool.net). Its Terms of Service (PDF), read 2026-09-26, bar using "any robot, spider, crawler, scraper, or other automated means or interface not provided by us, to access the Site to extract data". api.rocketpool.net is an interface they provide, and D45 reads the clause as governing the Site.',
    conditions: [
      'API only (D45, 2026-09-30 — the narrow reading D25 took for publicnode). The Terms of Service (PDF) bar "any robot, spider, crawler, scraper, or other automated means or interface not provided by us, to access the Site to extract data"; api.rocketpool.net is an interface they provide, so the clause is read as governing the Site. A judgement about scope, recorded as one: never scrape the Site itself.',
    ],
    reviewedAt: '2026-09-26',
    review: 'verified',
    confidence: 'medium',
  },
  {
    // READ 2026-09-26 (T-005; docs/audits/terms-review-seeded-2026-09-26.md) — review stays seeded until the owner ratifies:
    // NO DOCUMENT EXISTS — no terms on the site, in the docs, or at any conventional path.
    // NOT FETCHED since 2026-10-14: Stride is winding down (v35, 2026-10-06, "freezes liquid
    // staking"), edge.stride.zone no longer resolves, and docs.stride.zone no longer does
    // either. Kept as the record of its verdict.
    domain: 'stride.zone',
    name: 'Stride',
    verdict: 'approved',
    termsUrl: 'https://docs.stride.zone/',
    finding: 'Protocol publishes documented keyless liquid-staking APY endpoints for public/integrator use. Superseded 2026-10-14: Stride is winding down, its liquid staking is closed, and the endpoint is gone; nothing in the app fetches it.',
    reviewedAt: '2026-08-06',
    review: 'seeded',
    confidence: 'medium',
  },
  {
    // READ 2026-09-26 (T-005; docs/audits/terms-review-seeded-2026-09-26.md) — review stays seeded until the owner ratifies:
    // NO DOCUMENT EXISTS — beefy.com/terms is 404; the docs carry none.
    domain: 'beefy.finance',
    name: 'Beefy Finance',
    verdict: 'approved',
    termsUrl: 'https://docs.beefy.finance/',
    finding: 'Protocol publishes a documented keyless vault/APY API for public/integrator use.',
    reviewedAt: '2026-08-06',
    review: 'seeded',
    confidence: 'medium',
  },
  {
    // No longer fetched since 2026-09-26 (T-399): api.yearn.finance stopped resolving and
    // the discovery rung was dropped rather than repointed (its vaults are in DefiLlama's
    // feed). Entry kept as the record of the verdict; nothing in dataSources.ts names it.
    // READ 2026-09-26 (T-005; docs/audits/terms-review-seeded-2026-09-26.md) — review stays seeded until the owner ratifies:
    // NOT READ — the discovery rung was dropped the same day (T-399); nothing fetches this host.
    domain: 'yearn.finance',
    name: 'Yearn Finance',
    verdict: 'approved',
    termsUrl: 'https://docs.yearn.fi/',
    finding: 'Protocol publishes a documented keyless vault/APY API for public/integrator use.',
    reviewedAt: '2026-08-06',
    review: 'seeded',
    confidence: 'medium',
  },
  {
    // READ 2026-09-26 (T-005; docs/audits/terms-review-seeded-2026-09-26.md); marked verified 2026-10-04 (D55):
    // ⚠ AMBIGUOUS — Terms of Use (docs) bar users from "copy, reproduce, republish … resell, or
    // distribute in any way, any data, content, or any part of Pendle Protocol except as expressly
    // permitted by applicable laws"; written for the Website/Protocol, with the API separately
    // documented for developers. Recommend the narrow reading.
    // RULED 2026-09-30 (T-413): D45 — the narrow (website-only) reading, as D25 took for publicnode.
    domain: 'pendle.finance',
    name: 'Pendle',
    verdict: 'conditional',
    termsUrl: 'https://docs.pendle.finance/Developers/Overview',
    finding:
      'Protocol publishes a documented keyless market and yield API for developers. Its Terms of Use, read 2026-09-26 in the docs, say users shall not "copy, reproduce, republish, upload, post, transmit, resell, or distribute in any way, any data, content, or any part of Pendle Protocol except as expressly permitted by applicable laws". D45 reads that as governing the app interface and its content, not the documented API.',
    conditions: [
      'API only (D45, 2026-09-30 — the narrow reading D25 took for publicnode). The Terms of Use bar users from copying, republishing or distributing "any data, content, or any part of Pendle Protocol" except as law permits; read as governing the app interface and its content, not the documented public API this app queries for pool discovery. A judgement about scope, recorded as one: show pool figures only, never republish Pendle\'s interface content.',
    ],
    reviewedAt: '2026-09-26',
    review: 'verified',
    confidence: 'medium',
  },

  // ── Publisher RSS ──────────────────────────────────────────────────────────
  // RSS is a syndication format: publishing a feed is an invitation to read it
  // programmatically. The condition every one of these carries is the same, and
  // it is the line the app must not cross — headline, link and summary as the
  // publisher chose to syndicate them, linking back to the origin. Reproducing
  // full article text is a different act with different terms.
  {
    domain: 'coindesk.com',
    name: 'CoinDesk',
    verdict: 'conditional',
    termsUrl: 'https://www.coindesk.com/terms',
    finding:
      'READ 2026-09-20 (Terms Of Use, Effective Date 2025-11-14). ⚠ THE DOCUMENT NEVER MENTIONS A ' +
      'FEED: “rss”, “syndicat” and “feed” return ZERO hits across 300 lines, so there is no ' +
      'syndication policy in it and none is linked from it. What it does say, under Copyright, ' +
      'Trademark and Ownership: “you are only authorized to view, play, print and download ' +
      'documents, audio and video found on our Services for personal, informational, and ' +
      'non-commercial purposes only. You may not use, copy, reproduce, republish, upload, post, ' +
      'transmit, distribute, or modify the Content or the Company’s trademarks in any way … without ' +
      'Company’s prior written consent.” Attribution is SILENT, and the silence cuts the wrong way: ' +
      'the Advertising Rights clause reserves “attribution, links, promotional and distribution ' +
      'rights” to CoinDesk as rights it sells.',
    conditions: [
      '⚠ NO DISPLAY PERMISSION IS GRANTED. The Terms permit viewing/printing/downloading for personal, non-commercial purposes and bar republication without prior written consent — they do not grant headline-and-link, and they do not grant headline-plus-summary',
      'Do not remove copyright, trademark or other proprietary notices from the material',
      'Do not use the CoinDesk mark as a hyperlink — the Terms bar it without prior written approval',
      'Personal, non-commercial use only',
      '⚠ PERSONAL USE — satisfied PRE-LAUNCH, blocking AT LAUNCH (D96, 2026-10-09; extends D22). Everything done before launch is personal use, and the Terms authorise viewing "for personal, informational, and non-commercial purposes", so the owner reading CoinDesk headlines in the app is inside them today. The FIRST NON-OWNER PAGE LOAD ends that. At launch: the Terms grant no display to others — obtain CoinDesk\'s written consent or stop showing its headlines (T-407).',
    ],
    // ✅ READ 2026-09-20 from a structure-preserving capture; every quote verified verbatim
    // AND contiguous by an adversarial pass, which sustained the reading.
    //
    // ⚠ THE PRIOR FINDING WAS INVENTED. It asserted that “syndication of
    // headline/link/summary with attribution and a link back is the intended use”, with
    // matching conditions. The document grants none of that. It was written from
    // documented posture and read for six weeks as though someone had checked it — the
    // exact failure the seeded/verified split exists to expose. (This entry was also
    // ratified 'verified' by mistake on 2026-09-18 and reverted on 2026-09-19.)
    //
    // ⚠ WHY THIS IS STILL `conditional` AND NOT `prohibited` — owner decision 2026-09-20,
    // and it is a judgement about EVIDENCE, not about convenience. The reading proposed
    // `prohibited` and the adversarial check sustained it. What it could not settle is
    // SCOPE: unlike Dow Jones, no clause here binds by content rather than host, and the
    // document never reaches feeds at all. Two readings stay open — the feed is inside the
    // expansively defined “Services”, or a ToS that never mentions feeds does not reach
    // one the publisher deliberately publishes. The text closes neither.
    //
    // `whatMayBeDisplayed` is recorded as UNCLEAR rather than headline-and-link-only (a real
    // field since 2026-09-26, T-247 — before that this sentence described prose only). That
    // distinction is the point: recording the latter would read a grant of headline display
    // into a document that grants none.
    //
    // robots.txt PERMITS the feed path (/arc/outboundfeeds/rss/ is absent from its targeted
    // Disallow list, observed 2026-09-20). That is a robots observation, not a terms
    // verdict, and it does not resolve the question above.
    //
    // Full reading: docs/audits/terms-review-news-2026-09-20.md
    // ══ ⚠ OWNER-FLAGGED 2026-09-23 — REVISIT PENDING, DO NOT TREAT AS SETTLED ══
    // Owner: "I have some concerns around coindesk which will require some additional
    // research, for now annotate and we will revisit this and any similar cases."
    //
    // This entry is one of FOUR in the same class — coindesk.com, investing.com,
    // publicnode.com and bitget.com — where the document's plain text does not permit
    // what the app does, and the entry is `conditional` because of an owner judgement
    // about SCOPE, not because a clause allows it. `conditional` here means "proceeding
    // on an unresolved question", which is NOT what it means on the other 20-odd
    // conditional entries, where conditions are simply obligations to honour.
    // Grouped and reasoned in docs/LEGAL-REVIEW.md §7. Tracked as T-407.
    // (Bitget left the class on 2026-10-17: owner decision D129 made it prohibited.)
    // (Investing.com left it the same day: owner decision D133 made it prohibited.)
    // THIS ONE: the reading proposed `prohibited` and an adversarial pass sustained it.
    // Scope is what is unresolved — the ToU never mentions feeds, so either the feed is
    // inside the expansively defined "Services", or a document that never reaches feeds
    // does not govern one the publisher deliberately publishes. Live: `coindesk-rss` in
    // /live-data/news renders headline + a 280-char summary today.
    //
    whatMayBeDisplayed: 'unclear',
    reviewedAt: '2026-09-20',
    review: 'verified',
    confidence: 'medium',
  },
  {
    domain: 'cointelegraph.com',
    name: 'Cointelegraph',
    verdict: 'conditional',
    termsUrl: 'https://cointelegraph.com/terms-and-privacy',
    finding: 'Publishes a public RSS feed for syndication of headline/link/summary with attribution.',
    conditions: ['Headline, link and feed summary only', 'Attribute and link back to the origin article'],
    whatMayBeDisplayed: 'headline-link-summary',
    reviewedAt: '2026-09-14',
    review: 'verified',
    confidence: 'medium',
  },
  {
    domain: 'decrypt.co',
    name: 'Decrypt',
    verdict: 'conditional',
    termsUrl: 'https://decrypt.co/terms',
    finding: 'Publishes a public RSS feed for syndication of headline/link/summary with attribution.',
    conditions: ['Headline, link and feed summary only', 'Attribute and link back to the origin article'],
    whatMayBeDisplayed: 'headline-link-summary',
    reviewedAt: '2026-09-14',
    review: 'verified',
    confidence: 'medium',
  },
  {
    domain: 'bitcoinmagazine.com',
    name: 'Bitcoin Magazine',
    verdict: 'conditional',
    termsUrl: 'https://bitcoinmagazine.com/terms-of-use',
    finding: 'Publishes a public RSS feed for syndication of headline/link/summary with attribution.',
    conditions: ['Headline, link and feed summary only', 'Attribute and link back to the origin article'],
    whatMayBeDisplayed: 'headline-link-summary',
    reviewedAt: '2026-09-14',
    review: 'verified',
    confidence: 'medium',
  },
  {
    domain: 'dowjones.io',
    name: 'Dow Jones (MarketWatch feed delivery)',
    verdict: 'prohibited',
    // CORRECTED 2026-09-20. The old URL (marketwatch.com/terms-of-use) returns a
    // "Page Not Found" page — it had been recorded for both entries since 2026-08-06
    // and never resolved. marketwatch.com's own robots.txt names the live document.
    termsUrl: 'https://www.dowjones.com/terms-of-use/',
    finding:
      'READ 2026-09-20 (Dow Jones Terms of Use, Effective Date 2026-06-30). §9.1: “The Services ' +
      'are for your individual, personal and non-commercial use only. Thus, you may not access or ' +
      'use the Content, including without limitation, any Content made available through one of our ' +
      'RSS feeds, in any commercial product or service, without our express written consent.” ' +
      '§9.4.1: “You shall not access, view, retrieve, refresh, reload, scrape, text or data mine, ' +
      'index, process, store, harvest, or otherwise ingest the Services or any Content, whether ' +
      'directly or through an intermediary, using any automated means, webcrawler, spider, script, ' +
      'site search/retrieval application, extension, bot, browser automation tool, API client, AI ' +
      'agent or assistant, or other manual or automated device, tool, process, software or other ' +
      'means, without our prior written consent.” A server-side RSS fetcher is squarely inside that.',
    // ⚠ NO CONDITIONS, because a prohibited verdict is not conditional on anything.
    //
    // ⚠ THE PRIOR FINDING WAS INVENTED, AND THAT IS THE LESSON HERE. Until today this
    // entry asserted the terms were “personal, non-commercial use with attribution”, with
    // conditions “Headline, link and feed summary only / Attribute MarketWatch and link
    // back”. The document grants NONE of that. There is no headline-and-link permission,
    // no summary permission and no attribution regime — it is a flat bar on automated
    // ingestion absent prior written consent. That finding was written from documented
    // posture and read, for six weeks, as though someone had checked it. This entry was
    // also ratified 'verified' by mistake on 2026-09-18 and reverted on 2026-09-19.
    //
    // ⚠ THE HOST DISTINCTION DOES NOT SAVE IT, and that distinction is this entry's whole
    // history. www.marketwatch.com/robots.txt is “User-agent: * / Disallow: /” plus a
    // notice requiring express written permission — but the app fetched
    // feeds.content.dowjones.io, a DIFFERENT origin with no robots.txt (403 AccessDenied,
    // an S3 missing-key error) serving 200 publicly. robots.txt is per-origin, so that
    // argument was sound as far as robots goes. It does not survive the Terms: §9.1 binds
    // by CONTENT (“any Content made available through one of our RSS feeds”), not by host,
    // and §9.4.1 says “whether directly or through an intermediary”.
    //
    // WHAT REMAINS OPEN, narrowly: the document never states that mw_topstories and
    // mw_bulletins ARE “one of our RSS feeds”. That is an inference from MarketWatch
    // branding on a dowjones.io domain — strong, but an inference. It is the only doubt,
    // and it is not enough to keep fetching on.
    //
    // CONSEQUENCE, and it is a code change rather than a label: the fetchers were REMOVED
    // in the same commit (market-news, macro-news, the provider registry, the config
    // liveness probe). sourceTerms.test.ts fails while a prohibited host remains in
    // DATA_SOURCES, which is the guard forcing the code to match the verdict instead of
    // letting a label drift. Equity news falls back to CNBC alone; macro news keeps 7 of 8
    // feeds. Both degrade rather than break, which is what D21 asks for.
    //
    // REVERSIBLE BY ONE THING ONLY: prior written consent from Dow Jones. Drafted at
    // docs/licensing/2026-09-20-provider-enquiries.md. Full reading:
    // docs/audits/terms-review-news-2026-09-20.md
    reviewedAt: '2026-09-20',
    review: 'verified',
    confidence: 'high',
  },
  {
    domain: 'marketwatch.com',
    name: 'MarketWatch',
    verdict: 'prohibited',
    termsUrl: 'https://www.dowjones.com/terms-of-use/',
    finding:
      'READ 2026-09-20 via the operative Dow Jones Terms of Use (Effective Date 2026-06-30) — see ' +
      'the dowjones.io entry for the quoted clauses. MarketWatch is a Dow Jones property and the ' +
      'same §9.1 and §9.4.1 govern it. Its own robots.txt is additionally explicit: “Collection of ' +
      'content and other data on https://www.marketwatch.com/ through automated means is prohibited ' +
      'unless you have express written permission from Dow Jones & Company, Inc.”, followed by ' +
      '“User-agent: * / Disallow: /” with an allowlist of named search-engine bots only.',
    // The website is a stricter case than the feed host, not a laxer one: robots.txt bars
    // it outright, and the host 403s every user-agent tried (project UA, curl, and a
    // browser UA alike — so unlike FMP this is not UA filtering).
    //
    // `robotsDisallowed` is recorded separately from the verdict on purpose: robots.txt is
    // an instruction we either honour or do not, while a terms verdict is an
    // interpretation. Recording one must not launder the other into looking reviewed —
    // same split applied to Reddit on 2026-08-29.
    robotsDisallowed: {
      observedAt: '2026-09-20',
      note:
        'robots.txt reads “User-agent: * / Disallow: /” with an allowlist of named search-engine ' +
        'bots (googlebot, bingbot, yandex, duckduckbot and similar), and opens with a notice that ' +
        'automated collection is prohibited without express written permission from Dow Jones & ' +
        'Company, Inc. Observed first-hand from the owner’s residential connection. Separately, the ' +
        'host returned 403 to every user-agent tried — the project UA, curl’s default and a browser ' +
        'UA alike — so this is not user-agent filtering the way FMP’s is.',
    },
    // Full reading: docs/audits/terms-review-news-2026-09-20.md
    reviewedAt: '2026-09-20',
    review: 'verified',
    confidence: 'high',
  },
  {
    domain: 'cnbc.com',
    name: 'CNBC',
    verdict: 'conditional',
    termsUrl: 'https://www.nbcuniversal.com/terms',
    finding: 'Publishes public RSS feeds per desk for syndication of headline/link/summary with attribution and a link back.',
    conditions: ['Headline, link and feed summary only', 'Attribute CNBC and link back'],
    whatMayBeDisplayed: 'headline-link-summary',
    reviewedAt: '2026-09-14',
    review: 'verified',
    confidence: 'medium',
  },
  {
    domain: 'investing.com',
    name: 'Investing.com',
    verdict: 'prohibited',
    // RULED 2026-10-17 (owner decision D133, T-407): STOP READING IT. Limitations on Use
    // (c) forbid automated extraction "for any purpose", and the pre-launch personal-use
    // rule (D96) never reopens a ban on automated access. The macro-news route's three
    // feeds (commodities, bonds, forex) and their provider rows were removed that day;
    // every pillar keeps another source. `review` stays `verified`: the document was read
    // on 2026-09-20, and this verdict follows that reading. Restoring the feeds needs
    // Fusion Media's written permission (§20); the enquiry is on T-425. The notes below
    // are the record of the tension that kept it `conditional` until this ruling.
    termsUrl: 'https://www.investing.com/about-us/terms-and-conditions',
    finding:
      'READ 2026-09-20. The Terms and Conditions are a 21-page PDF at ' +
      'cdn.investing.com/about-us/terms_and_conditions.pdf (the HTML page embeds it; the CDN 403s ' +
      'any request without a Referer). ⚠ THE DOCUMENT NEVER MENTIONS RSS OR SYNDICATION. Limitations ' +
      'on Use (c): “You are expressly forbidden from employing any automated system or software to ' +
      'extract data for content from this website for any purpose. This includes, but is not limited ' +
      'to, scraping, data mining, robot or spider programs, and other automatic devices, tools, or ' +
      'processes to access, extract, download, or copy any data or information from the website.” ' +
      '§20 adds that reproducing or distributing protected material needs “the prior written consent ' +
      'of Fusion Media (on a case by case basis)”.',
    conditions: [
      '⚠ NO DISPLAY PERMISSION IS GRANTED, and automated extraction is expressly forbidden — the prior condition claiming “headline, link and summary with attribution” was invented, not read',
      'RSS feed paths only — the site HTML is squarely inside the Limitations on Use (c) bar, and robots.txt disallows /content, /charts_xml and similar',
      'Reproducing or distributing protected material requires prior written consent of Fusion Media',
    ],
    // ✅ READ 2026-09-20 on the owner's machine.
    //
    // ⚠ THIS ENTRY CARRIES A REAL, UNRESOLVED TENSION, and it must not be collapsed by
    // quoting one side. Investing.com PUBLISHES the RSS feeds this app reads, and its
    // robots.txt PERMITS /rss/ (observed 2026-09-20 — the Disallow list names /content,
    // /charts_xml, /admin and similar, not /rss/). Publishing a feed and allowing it in
    // robots is an invitation to automated consumption. The ToS forbids automated
    // extraction "for any purpose" in general terms. Both are true at once, and this
    // document does not reconcile them because it never mentions feeds.
    //
    // ⚠ Kept `conditional` on that basis (owner, 2026-09-20), NOT because the clause is
    // weak. Compare Dow Jones, now `prohibited`: there an express RSS clause binds by
    // content and names intermediaries, so there is no tension to resolve.
    //
    // ⚠ FIDELITY CAVEAT on the quotes above. There is no poppler on the owner's machine,
    // so they come from a PDF text extractor written for this reading. It is readable but
    // choppy — justified text emerges word-per-line in places. RE-CHECK ANY QUOTE AGAINST
    // THE PDF PAGE before using it in correspondence with Fusion Media.
    //
    // Blast radius if this later goes prohibited: 3 of 8 macro-news feeds. Every pillar
    // keeps a non-Investing source (commodities → OilPrice, bonds → CNBC Economy, forex →
    // FXStreet), so it degrades rather than removes. D21-compliant.
    //
    // Full reading: docs/audits/terms-review-news-2026-09-20.md
    // ══ ⚠ OWNER-FLAGGED 2026-09-23 — REVISIT PENDING, DO NOT TREAT AS SETTLED ══
    // Owner: "I have some concerns around coindesk which will require some additional
    // research, for now annotate and we will revisit this and any similar cases."
    //
    // This entry is one of FOUR in the same class — coindesk.com, investing.com,
    // publicnode.com and bitget.com — where the document's plain text does not permit
    // what the app does, and the entry is `conditional` because of an owner judgement
    // about SCOPE, not because a clause allows it. `conditional` here means "proceeding
    // on an unresolved question", which is NOT what it means on the other 20-odd
    // conditional entries, where conditions are simply obligations to honour.
    // Grouped and reasoned in docs/LEGAL-REVIEW.md §7. Tracked as T-407.
    // (Bitget left the class on 2026-10-17: owner decision D129 made it prohibited.)
    // (This one left it the same day: owner decision D133 made it prohibited.)
    // THIS ONE: no display permission, and automated extraction expressly forbidden —
    // yet Investing.com publishes the feeds this app reads and robots.txt permits /rss/.
    // Both true at once; the document never mentions feeds, so it reconciles neither.
    // Live: 3 of the macro-news feeds. Every pillar keeps a non-Investing source, so a
    // prohibited outcome degrades rather than removes (D21-compliant).
    // ⚠ The quotes come from a hand-written PDF extractor, not poppler — RE-CHECK ANY
    // QUOTE against the PDF page before using it in correspondence with Fusion Media.
    //
    whatMayBeDisplayed: 'unclear',
    reviewedAt: '2026-09-20',
    review: 'verified',
    confidence: 'medium',
  },
  {
    domain: 'oilprice.com',
    name: 'OilPrice.com',
    verdict: 'conditional',
    // Was /terms-of-use until 2026-09-13 — that returns a SOFT 404 (93KB of page
    // with a 404 status), so a status-blind probe would have scored it reachable.
    termsUrl: 'https://oilprice.com/terms-and-conditions',
    finding: 'Publishes a public RSS feed and permits syndication of headline/link/summary with attribution and a link back.',
    conditions: ['Headline, link and feed summary only', 'Attribute and link back'],
    whatMayBeDisplayed: 'headline-link-summary',
    reviewedAt: '2026-09-14',
    review: 'verified',
    confidence: 'medium',
  },
  {
    domain: 'fxstreet.com',
    name: 'FXStreet',
    verdict: 'conditional',
    termsUrl: 'https://www.fxstreet.com/about/terms-of-service',
    finding: 'Publishes a public RSS feed for syndication with attribution and a link back to the origin article.',
    conditions: ['Headline, link and feed summary only', 'Attribute and link back'],
    whatMayBeDisplayed: 'headline-link-summary',
    reviewedAt: '2026-09-14',
    review: 'verified',
    confidence: 'medium',
  },

  // ── Wallet balance endpoints (T-432, 2026-10-13) ───────────────────────────
  //
  // The five /live-data/wallet/* routes read balances from public RPCs and explorers.
  // Until T-432 their dataSources.ts entry named no host, and the drift check did not
  // open their folder, so none of these had ever been checked against this file.
  // publicnode.com, the first rung on every EVM chain, has its own entry above (D25).
  //
  // Each operator's terms and public-endpoint page were READ on the owner's machine on
  // 2026-10-13 (residential egress, not a proxy). Where a document could not be opened,
  // or none exists, the entry says so: "couldn't read it" is not permission.
  //
  // Owner, 2026-10-14 (D105): the five clean readings are verified (Blockstream, Solana,
  // Ripple, Base, Optimism), and so are dRPC and Arbitrum on the narrow reading, as D25
  // read publicnode. cloudflare-eth.com is dropped from the Ethereum ladder. Tronscan is
  // called only with a key. The four with no governing document (1RPC, polygon-rpc.com,
  // bsc-dataseed, api.avax.network) stay seeded, as D54 left DefiLlama and the others.
  //
  // The pattern across them: an operator offers its public endpoint for development and
  // light use, and its own page says to run a node or pay a provider for production.
  // Before launch that is personal use (D96). It becomes a launch step only if the
  // Wallets page returns: it has been hidden since 2026-08-22, and it is these routes'
  // only caller.
  {
    domain: 'blockstream.info',
    name: 'Blockstream Esplora (blockstream.info)',
    verdict: 'conditional',
    termsUrl: 'https://blockstream.com/terms/',
    finding:
      'Blockstream’s Terms of Use cover "any other websites of Blockstream" and "the services and resources available or enabled via the website", which takes in the keyless Esplora API at blockstream.info/api (documented openly in github.com/Blockstream/esplora, API.md). Read 2026-10-13: no clause speaks to the API’s rate, volume or commercial use, and the User Conduct clause bars only a purpose "prohibited by the Agreement or by applicable law". No non-commercial or automated-access restriction was found.',
    conditions: ['One address lookup per user request: no polling, no bulk crawling', 'Keyless public endpoint only'],
    reviewedAt: '2026-10-13',
    review: 'verified',
    confidence: 'medium',
  },
  {
    domain: 'api.mainnet-beta.solana.com',
    name: 'Solana public RPC (mainnet-beta)',
    verdict: 'conditional',
    termsUrl: 'https://solana.com/tos',
    finding:
      'Solana’s clusters page (solana.com/docs/references/clusters) says "The Solana Labs organization operates a public RPC endpoint for each Cluster", that these "are subject to rate limits, but are available for users and developers", and "For production infrastructure, use the RPC provider guide". The Solana Foundation’s EULA covers the Foundation’s services "including the www.solana.com website", grants "a personal, limited, revocable, non-transferable license to access and use the Service solely for your own use", and says the Service "may not be used in connection with any commercial endeavors except those that are specifically endorsed or approved by us". It does not say whether it reaches an endpoint Solana Labs operates. Both read 2026-10-13.',
    conditions: [
      'Personal use before launch (D96)',
      'Launch step: a production RPC provider, as Solana’s own page advises, unless the EULA is read as not reaching this endpoint',
    ],
    reviewedAt: '2026-10-13',
    review: 'verified',
    confidence: 'medium',
  },
  {
    // tronscan.org and docs.tronscan.org answered 403 to a script on 2026-10-13; both read
    // in the owner's browser on 2026-10-14.
    domain: 'tronscanapi.com',
    name: 'Tronscan API (TRON explorer)',
    verdict: 'conditional',
    termsUrl: 'https://tronscan.org/aboutUs/termsOfService',
    finding:
      'Tronscan’s Terms of Service (updated 2022-01-04, read 2026-10-14) say "You must create an account with Company to access the Services", and bar "any robot, spider, crawler, scraper or other automated means or interface not provided by us"; its API is an interface it provides. Its API docs put a key in the TRON-PRO-API-KEY header and say "If your request does not include the correct API Key, TRONSCAN will limit the rate of your request", and its homepage carries an announcement of a mandatory API key. Keyless, the endpoint refused with "request rate exceeded the allowed_rps(3)" on 2026-10-13, and every keyless call from the owner’s IP on 2026-10-14 got HTTP 429.',
    conditions: [
      'Called only with a Tronscan API key, sent as TRON-PRO-API-KEY (owner, 2026-10-14, D105). Without TRONSCAN_API_KEY the route does not call Tronscan and says why',
      'The account and key are the owner’s to create',
    ],
    reviewedAt: '2026-10-14',
    review: 'seeded',
    confidence: 'medium',
  },
  {
    domain: 's1.ripple.com',
    name: 'Ripple public XRP Ledger server (s1)',
    verdict: 'conditional',
    termsUrl: 'https://xrpl.org/docs/tutorials/public-servers',
    finding:
      'xrpl.org lists s1.ripple.com among its "Non-Commercial" public servers, with Ripple’s footnote: "Ripple’s public servers are not for sustained or business use, and they may become unavailable at any time. For regular use, you should run your own xrpld server or contract someone you trust to do so." The same page lists commercial operators. Read 2026-10-13; no separate terms document was found.',
    conditions: [
      'Personal use before launch (D96): "not for sustained or business use"',
      'Launch step: run an xrpld server or contract an operator, as the page says',
    ],
    reviewedAt: '2026-10-13',
    review: 'verified',
    confidence: 'medium',
  },
  {
    // Same class as publicnode (D25) and the three T-407 entries: the document does not
    // plainly permit what the app does, and which reading holds is the owner's call.
    domain: 'drpc.org',
    name: 'dRPC (public Ethereum endpoint)',
    verdict: 'conditional',
    termsUrl: 'https://drpc.org/terms-of-use',
    finding:
      'dRPC advertises keyless public endpoints (eth.drpc.org, listed at drpc.org/chainlist/ethereum-mainnet-rpc), and Polygon’s own docs name polygon.drpc.org as Polygon’s mainnet RPC. Its Terms of Use, read 2026-10-13, grant the Client "a non-transferable, non-exclusive, non-sublicensable limited term worldwide right and license to access and use the Services", and also say "Account registration is required to use the Services". Read literally, the keyless endpoint sits outside that grant; read narrowly, the account clause governs the paid platform.',
    conditions: [
      'Narrow reading (owner, 2026-10-14, D105): "Account registration is required to use the Services" governs dRPC’s account platform, not the keyless endpoint it advertises. A judgement, recorded as one, as D25 was for publicnode',
      'Second rung on Ethereum only; read-only calls',
    ],
    reviewedAt: '2026-10-13',
    review: 'verified',
    confidence: 'low',
  },
  {
    // DROPPED 2026-10-14 (owner, D105): no longer on the Ethereum wallet ladder. Kept as
    // the record of its verdict, as Binance's entries are.
    domain: 'cloudflare-eth.com',
    name: 'Cloudflare Ethereum Gateway (legacy public endpoint)',
    verdict: 'conditional',
    termsUrl: 'https://developers.cloudflare.com/web3/reference/migration-guide/',
    finding:
      'Cloudflare "is deprecating legacy hostnames that point to our public gateway endpoints at cloudflare-eth.com" (migration guide, last updated 2026-05-05). Its current Ethereum Gateway needs a Cloudflare account and a gateway of your own, with usage-based billing past the requests a plan includes. No document read on 2026-10-13 grants keyless use of the legacy endpoint. It still answered eth_chainId from the owner’s machine that day.',
    conditions: ['NOT FETCHED since 2026-10-14: the owner dropped it from the Ethereum wallet ladder (D105), being deprecated and with no document granting keyless use'],
    reviewedAt: '2026-10-13',
    review: 'seeded',
    confidence: 'low',
  },
  {
    // NO DOCUMENT: 1rpc.io links only a privacy policy, /terms-of-service is a 404, and
    // docs.1rpc.io carries none (2026-10-13).
    domain: '1rpc.io',
    name: 'Automata 1RPC',
    verdict: 'conditional',
    termsUrl: 'https://www.1rpc.io/',
    finding:
      'Automata’s 1RPC is a free, keyless relay in front of other providers’ nodes ("1RPC will always be free"), and Polygon’s docs list https://1rpc.io/matic among Polygon’s public RPCs. No terms document exists to read: the site links only a privacy policy, www.1rpc.io/terms-of-service is a 404, and docs.1rpc.io carries none (all checked 2026-10-13).',
    conditions: ['Fair use: one balance read per user request', 'Second rung on Polygon only'],
    reviewedAt: '2026-10-13',
    review: 'seeded',
    confidence: 'medium',
  },
  {
    // NO DOCUMENT governs the endpoint (read 2026-10-14, T-439, D113). The staking collector
    // fetched Injective's LCD for years with no entry here: it lives in lib/server, and the
    // drift check read only route files until the same day. It also called lcd.injective.network,
    // a host Injective's docs do not list, which answered 502 or timed out all that day; it now
    // calls the documented sentry.lcd.injective.network.
    domain: 'injective.network',
    name: 'Injective public LCD (sentry.lcd.injective.network)',
    verdict: 'conditional',
    termsUrl: 'https://docs.injective.network/infra/public-endpoints',
    finding:
      'Injective’s docs list https://sentry.lcd.injective.network:443 as the public mainnet Chain LCD and say: "We do not recommend using these in production for applications having high usage/traffic. There are thousands of developers using the public infrastructure and we cannot promise 100% uptime and reliability." They point to Premium Endpoints for heavier use. No terms document governs the endpoints: the Injective Foundation’s Terms of Use (2026-04-16) cover only “the Site”, https://injective.com/, and say nothing of an API, an endpoint or a node; they do bar UK and Canadian persons and sanctioned persons from the Site and related services. Read on the owner’s machine 2026-10-14.',
    conditions: [
      'One inflation read per staking-rates refresh; never a sweep',
      'Personal use before launch (D96). At launch the docs’ own advice applies: a premium endpoint or our own node for production traffic',
      'UNRESOLVED: no document governs the public endpoints themselves',
    ],
    reviewedAt: '2026-10-14',
    review: 'seeded',
    confidence: 'medium',
  },
  {
    // NO DOCUMENT FOUND that governs this host, and its operator is not stated anywhere read.
    domain: 'polygon-rpc.com',
    name: 'polygon-rpc.com (Polygon public RPC, no longer listed)',
    verdict: 'conditional',
    termsUrl: 'https://docs.polygon.technology/pos/reference/rpc-endpoints',
    finding:
      'Polygon’s RPC page, read 2026-10-13, no longer lists polygon-rpc.com: it names https://polygon.drpc.org as the mainnet endpoint, and lists publicnode and 1rpc.io/matic among the public ones. Polygon Labs’ Terms of Use cover software it "operates or hosts" and grant "a personal, limited, revocable" licence, but nothing read says who operates polygon-rpc.com. From the owner’s machine on 2026-10-13 it failed the TLS handshake (ERR_SSL_WRONG_VERSION_NUMBER); the wallet route records a 403 "tenant disabled" from 2026-09. One egress only, so not evidence the host is gone.',
    conditions: ['Third rung on Polygon only', 'UNRESOLVED: no document found that governs this host, and its own network’s docs no longer list it'],
    reviewedAt: '2026-10-13',
    review: 'seeded',
    confidence: 'low',
  },
  {
    // BNB Chain's public node, NOT the Binance exchange T-423 removed (binance.com and
    // binance.us are their own entries above).
    domain: 'bsc-dataseed.binance.org',
    name: 'BNB Smart Chain public RPC (bsc-dataseed)',
    verdict: 'conditional',
    termsUrl: 'https://docs.bnbchain.org/bnb-smart-chain/developers/json_rpc/json-rpc-endpoint/',
    finding:
      'BNB Chain’s RPC page, read 2026-10-13, says "The rate limit of BSC endpoint on Testnet and Mainnet is 10K/5min" and lists its mainnet endpoints under bnbchain.org (bsc-dataseed.bnbchain.org first); the binance.org hostname this app calls is not among them. bnbchain.org/en/terms redirects to a Disclaimer covering the Website only, which bars automated tools used "in a manner that imposes unreasonable load". No document governs the RPC endpoints. From the owner’s machine on 2026-10-13 this host failed the TLS handshake (ERR_SSL_WRONG_VERSION_NUMBER); one egress only.',
    conditions: ['Under the documented 10,000 requests per five minutes', 'Second rung on BNB Chain only'],
    reviewedAt: '2026-10-13',
    review: 'seeded',
    confidence: 'low',
  },
  {
    // NO DOCUMENT FOUND for this endpoint.
    domain: 'api.avax.network',
    name: 'Avalanche public API (C-Chain RPC)',
    verdict: 'conditional',
    termsUrl: 'https://www.avalanche.com/legal/terms-of-use',
    finding:
      'The Terms of Use at avax.network/terms-of-use (now avalanche.com/legal/terms-of-use) govern "the https://wallet.avax.network/ website and related features and services" and license that Site "solely for your personal, non-commercial use". Nothing read on 2026-10-13 governs the public API at api.avax.network; the docs’ RPC-provider page now redirects to an integrations directory.',
    conditions: ['Second rung on Avalanche only', 'UNRESOLVED: no document found that governs this endpoint'],
    reviewedAt: '2026-10-13',
    review: 'seeded',
    confidence: 'low',
  },
  {
    // arbitrum.io/tos answered 403 to a script on 2026-10-13; read in the owner's browser
    // on 2026-10-14.
    domain: 'arb1.arbitrum.io',
    name: 'Arbitrum One public RPC',
    verdict: 'conditional',
    termsUrl: 'https://arbitrum.io/tos',
    finding:
      'Arbitrum’s docs describe https://arb1.arbitrum.io/rpc as a "General-purpose read/write endpoint, useful for development and low-volume reads" with "No uptime, latency, or rate-limit guarantees" (read 2026-10-13). Offchain Labs’ Terms of Service (arbitrum.io/tos, last revised 2026-03-11, read 2026-10-14) govern its Sites and the Offerings in Appendix I, which include "Application program interfaces and software development kits offered by us", so they plausibly reach this endpoint. They set no commercial, volume or automated-access limit. Their broadest clause: users "agree not to modify, copy, frame, scrape, rent, lease, loan, sell, distribute, or create derivative works based on the Services or the Service Content".',
    conditions: [
      'Low-volume reads, as the docs describe it',
      'Narrow reading (owner, 2026-10-14, D105): the copy/scrape/distribute clause bars re-serving the service, not answering a read, as D25 read publicnode’s',
      'Second rung on Arbitrum only',
    ],
    reviewedAt: '2026-10-14',
    review: 'verified',
    confidence: 'medium',
  },
  {
    domain: 'mainnet.base.org',
    name: 'Base public RPC (Coinbase)',
    verdict: 'conditional',
    termsUrl: 'https://docs.base.org/terms-of-service',
    finding:
      'Coinbase’s Base terms (last updated 2026-04-08) govern "the Coinbase Sequencer, Base Testnet, Basenames Interface, Basenames Profile Pages, and Dashboard" and say "To use any parts of the contents of the Services other than for personal and non-commercial use, you must seek permission from Coinbase in writing." They do not say whether the public RPC at mainnet.base.org is part of the Sequencer service. Read 2026-10-13.',
    conditions: [
      'Personal, non-commercial use before launch (D96)',
      'Launch step: Coinbase’s written permission or a third-party RPC, unless the terms are read as not reaching this endpoint',
      'Second rung on Base only',
    ],
    reviewedAt: '2026-10-13',
    review: 'verified',
    confidence: 'medium',
  },
  {
    domain: 'mainnet.optimism.io',
    name: 'OP Mainnet public RPC',
    verdict: 'conditional',
    termsUrl: 'https://docs.optimism.io/app-developers/reference/rpc-providers',
    finding:
      'Optimism’s docs say its public endpoints "are rate-limited and not suitable for production use, but are perfect for development, testing, and proof-of-concept work". The Optimism Foundation’s Terms of Service (optimism.io/terms, last updated 2024-03-05) license its Services "solely for your own personal, non-commercial use". Both read 2026-10-13.',
    conditions: [
      'Personal use before launch (D96): "not suitable for production use"',
      'Launch step: a production RPC provider',
      'Second rung on Optimism only',
    ],
    reviewedAt: '2026-10-13',
    review: 'verified',
    confidence: 'medium',
  },

  // ── Keyed news fallbacks (T-433, 2026-10-13) ───────────────────────────────
  //
  // /live-data/news falls back to these when a key is saved, and the Integrations page
  // tests the NewsAPI key. Neither host had an entry: the news entry in dataSources.ts
  // named them as one hostless "GNews / NewsAPI", which the drift check skipped. Both
  // documents were READ on the owner's machine on 2026-10-13, and the owner verified both
  // on 2026-10-14 (D106), each with its launch step.
  {
    domain: 'newsapi.org',
    name: 'NewsAPI',
    verdict: 'conditional',
    termsUrl: 'https://newsapi.org/terms',
    finding:
      'NewsAPI’s terms, read 2026-10-13, offer a free Developer plan that "may be used for development and testing in a development environment only, and cannot be used in a staging or production environment (including internally)"; once the Service is "integrated outside of a development environment, license to use the Developer plan will be revoked and a paid subscription will be required". Its data licence says the API’s content "may also be subject to intellectual property rights", and forbids misrepresenting "the ownership or the source" or removing copyright notices; the use licence forbids using the service "to reproduce or republish copyrighted material".',
    conditions: [
      'Developer plan: a development environment only. The owner’s machine before launch qualifies; any staging or production deployment does not',
      'Launch step: a paid subscription, or drop the rung',
      'Keep each article’s source and notices; never republish article text',
    ],
    reviewedAt: '2026-10-13',
    review: 'verified',
    confidence: 'high',
  },
  {
    domain: 'gnews.io',
    name: 'GNews API',
    verdict: 'conditional',
    termsUrl: 'https://gnews.io/legal/terms-of-service',
    finding:
      'GNews’s Terms of Service (last updated 2026-10-11), read 2026-10-13: without an active paid subscription, "including while using the Free plan", data may be used "for personal, academic, evaluation, and other non-commercial purposes only"; "Developing, testing, and evaluating an integration that has not been published or put into production is not a commercial purpose." Commercial use needs an active paid plan and ends when it lapses. "Reasonable caching of API responses for application performance is permitted." Attribution is "appreciated but not required unless specified in your subscription plan". The Free plan truncates content to a short excerpt, with a 12-hour delay and 100 requests a day (pricing page).',
    conditions: [
      'Free plan: personal, non-commercial use, which development before launch is (D96)',
      'Launch step: an active paid plan for commercial use, or drop the rung',
      'Do not misrepresent the source of the data',
    ],
    reviewedAt: '2026-10-13',
    review: 'verified',
    confidence: 'high',
  },
]

// ─── Lookup + evaluation ──────────────────────────────────────────────────────

/** Lowercase host, no port, no trailing dot. Returns null for an unparseable URL. */
export function hostOf(url: string): string | null {
  try {
    return new URL(url).hostname.toLowerCase().replace(/\.$/, '')
  } catch {
    return null
  }
}

/**
 * Registry entry governing `host`, or null.
 *
 * Matches the host itself or any subdomain of `entry.domain`, and when several
 * entries match, the MOST SPECIFIC wins. That ordering is the whole point: it
 * lets a broad `conditional` grant coexist with a narrow carve-out, in either
 * direction, without the file order deciding the answer.
 *
 * Suffix matching is on a label boundary — `notyahoo.com` must not match
 * `yahoo.com`, and a plain `endsWith` would say it does.
 */
export function matchTermsEntry(host: string): SourceTermsEntry | null {
  const h = host.toLowerCase().replace(/\.$/, '')
  let best: SourceTermsEntry | null = null
  for (const entry of SOURCE_TERMS) {
    const d = entry.domain.toLowerCase()
    if (h !== d && !h.endsWith(`.${d}`)) continue
    if (!best || d.length > best.domain.length) best = entry
  }
  return best
}

/**
 * May a feed item's SUMMARY be shown for this article/feed URL?
 *
 * False only when the governing entry says `headline-link`. An unregistered host,
 * an entry without the field, and `unclear` all answer true — the last on purpose:
 * `unclear` is the owner's recorded decision to proceed (LEGAL-REVIEW §7), and
 * this helper enforces the registry, it does not second-guess it. Flipping a
 * source to `headline-link` is therefore a one-field change that reaches all
 * three news routes at once — which is the point of T-247.
 *
 * `entries` is injectable so the rule is testable against a fixture.
 */
export function summaryPermitted(url: string, entries: readonly SourceTermsEntry[] = SOURCE_TERMS): boolean {
  const host = hostOf(url)
  if (!host) return true
  let best: SourceTermsEntry | null = null
  for (const entry of entries) {
    const d = entry.domain.toLowerCase()
    if (host !== d && !host.endsWith(`.${d}`)) continue
    if (!best || d.length > best.domain.length) best = entry
  }
  return best?.whatMayBeDisplayed !== 'headline-link'
}

export interface SourceTermsDecision {
  /** May the app fetch this URL? */
  allowed: boolean
  host: string
  /** `null` when no registry entry governs the host. */
  entry: SourceTermsEntry | null
  /** `'unreviewed'` when there is no entry — distinct from a verdict. */
  status: TermsVerdict | 'unreviewed'
  /**
   * Whether the entry backing this decision was actually read. `null` when
   * there is no entry. A caller showing the verdict should show this too — a
   * seeded `approved` is a working assumption, not a clearance.
   */
  review: ReviewState | null
  /** Days since `reviewedAt`; null when unreviewed. */
  ageDays: number | null
  /** Verdict older than the review window. Stale ≠ disallowed — it is a prompt. */
  stale: boolean
  /** One sentence a human (or an error message) can act on. */
  reason: string
}

/**
 * Evaluate a URL against the registry.
 *
 * `now` is injectable so staleness is testable without freezing the clock —
 * same convention as every provenance helper in lib/data.
 *
 * An unreviewed host is `allowed: false`. Deny-by-default is the only setting
 * that makes this a safeguard rather than a label: the failure mode it exists
 * to prevent is a source getting used because nobody got round to checking it.
 */
export function checkSourceTerms(url: string, now: Date = new Date()): SourceTermsDecision {
  const host = hostOf(url)
  if (!host) {
    return { allowed: false, host: '', entry: null, status: 'unreviewed', review: null, ageDays: null, stale: false, reason: 'Not a parseable URL.' }
  }

  const entry = matchTermsEntry(host)
  if (!entry) {
    return {
      allowed: false,
      host,
      entry: null,
      status: 'unreviewed',
      review: null,
      ageDays: null,
      stale: false,
      reason: `No terms review on record for ${host}. Check the site's terms of use, then add an entry to SOURCE_TERMS before Finance Now fetches from it.`,
    }
  }

  const ageDays = Math.floor((now.getTime() - Date.parse(`${entry.reviewedAt}T00:00:00Z`)) / 86_400_000)
  const stale = ageDays > SOURCE_TERMS_REVIEW_AFTER_DAYS

  if (entry.verdict === 'prohibited') {
    return {
      allowed: false,
      host,
      entry,
      status: 'prohibited',
      review: entry.review,
      ageDays,
      stale,
      reason: `${entry.name}'s terms do not permit this use, so Finance Now does not fetch from ${host}. ${entry.finding}`,
    }
  }

  // A seeded entry says so in the reason itself. Anything rendering this string
  // — an error message, a log line, the Integrations panel — then carries the
  // caveat automatically, instead of it living only in a field nobody reads.
  const caveat = entry.review === 'seeded'
    ? ' ⚠ Seeded entry — the terms document has not been read for this project; treat as a working assumption, not a clearance.'
    : ''

  return {
    allowed: true,
    host,
    entry,
    status: entry.verdict,
    review: entry.review,
    ageDays,
    stale,
    reason: (entry.verdict === 'approved'
      ? `${entry.name}: terms permit programmatic use.`
      : `${entry.name}: permitted subject to ${entry.conditions?.length ?? 0} condition(s) — ${(entry.conditions ?? []).join('; ')}.`) + caveat,
  }
}

/** Thrown by `assertSourceAllowed`. Distinguishable from a transport failure. */
export class SourceTermsError extends Error {
  readonly decision: SourceTermsDecision
  constructor(decision: SourceTermsDecision) {
    super(`Blocked by source terms policy: ${decision.reason}`)
    this.name = 'SourceTermsError'
    this.decision = decision
  }
}

/**
 * Throw unless the registry positively permits fetching `url`.
 *
 * The STRICT form — an unreviewed host fails. Use it where "nobody has checked
 * this" should stop the build or the request: the repo-wide test over
 * DATA_SOURCES, and any future route that wants to refuse to ship a source
 * silently. It is deliberately NOT what the transport layer uses; see
 * `assertSourceNotProhibited`.
 */
export function assertSourceAllowed(url: string, now: Date = new Date()): SourceTermsDecision {
  const decision = checkSourceTerms(url, now)
  if (!decision.allowed) throw new SourceTermsError(decision)
  return decision
}

/**
 * Throw only when the registry says this host is off-limits.
 *
 * The RUNTIME form, used by pinnedFetch. It is looser than
 * `assertSourceAllowed` on purpose, and the split is the whole design:
 *
 *   • `prohibited` is a decision about someone else's terms. It binds every
 *     request, forever, with no override — that is what makes the Yahoo removal
 *     stick rather than being a code change someone can undo by pasting a URL
 *     into the Integrations page.
 *   • `unreviewed` is a decision about US — nobody has looked yet. Blocking it
 *     at the socket would break a source the user was explicitly shown the
 *     terms for and explicitly approved, since acknowledging a feed doesn't add
 *     a registry entry. So it is gated where the human is: at save time in
 *     /live-data/config, via probeSiteTerms and `termsAcknowledged`.
 *
 * Collapsing the two would either let a prohibited host through or make the
 * acknowledgement flow a lie. Keep them separate.
 */
/** Thrown when robots.txt disallows us and no credential lifts it. */
export class RobotsDisallowedError extends Error {
  constructor(public readonly host: string, public readonly note: string) {
    super(`robots.txt disallows ${host}: ${note}`)
    this.name = 'RobotsDisallowedError'
  }
}

/**
 * Refuse a fetch to a host whose robots.txt disallows our agent, unless the
 * entry names a credential and that credential is configured.
 *
 * Separate from the terms check on purpose: this one is not interpretation.
 * Either the file says we may not, or it does not.
 */
export function assertRobotsPermits(url: string, env: NodeJS.ProcessEnv = process.env): void {
  let host: string
  try { host = new URL(url).hostname } catch { return }
  const entry = SOURCE_TERMS.find(
    (e) => host === e.domain || host.endsWith(`.${e.domain}`),
  )
  const rd = entry?.robotsDisallowed
  if (!rd) return
  if (rd.liftedBy && (env[rd.liftedBy] ?? '').trim()) return
  throw new RobotsDisallowedError(host, rd.note)
}

/** True when this host may be fetched — the non-throwing form, for callers that degrade. */
export function robotsPermits(url: string, env: NodeJS.ProcessEnv = process.env): boolean {
  try { assertRobotsPermits(url, env); return true } catch { return false }
}

export function assertSourceNotProhibited(url: string, now: Date = new Date()): SourceTermsDecision {
  const decision = checkSourceTerms(url, now)
  if (decision.status === 'prohibited') throw new SourceTermsError(decision)
  return decision
}

/**
 * Registry-level provenance, in the same shape the data catalogs use, so the
 * /data-sources page can render it with the existing <ProvenanceNotice>.
 */
export function getSourceTermsProvenance(now: Date = new Date()): {
  source: string
  reviewedAt: string
  ageDays: number
  stale: boolean
  confidence: TermsConfidence
  total: number
  prohibited: number
  /** Entries past the review window. */
  needsReview: number
  /** Entries whose terms document has actually been read. */
  verified: number
  /** Entries written from documented posture, never read. The work queue. */
  seeded: number
} {
  const ages = SOURCE_TERMS.map((e) => Math.floor((now.getTime() - Date.parse(`${e.reviewedAt}T00:00:00Z`)) / 86_400_000))
  // Date the registry by its OLDEST entry, not its newest. Re-reading one site's
  // terms does not refresh the other forty — same rule as the data catalogs.
  const oldest = ages.length > 0 ? Math.max(...ages) : 0
  const oldestEntry = SOURCE_TERMS[ages.indexOf(oldest)]
  const seeded = SOURCE_TERMS.filter((e) => e.review === 'seeded').length
  return {
    source: 'Finance Now source terms registry (lib/server/sourceTerms.ts)',
    reviewedAt: oldestEntry?.reviewedAt ?? SOURCE_TERMS_SEEDED,
    ageDays: oldest,
    stale: oldest > SOURCE_TERMS_REVIEW_AFTER_DAYS,
    // Registry-level confidence is bounded by its weakest entry, and while
    // anything is seeded that bound is 'low'. Averaging would let 47 unread
    // entries hide behind one real review.
    confidence: seeded > 0 || SOURCE_TERMS.some((e) => e.confidence === 'low') ? 'low' : 'medium',
    total: SOURCE_TERMS.length,
    prohibited: SOURCE_TERMS.filter((e) => e.verdict === 'prohibited').length,
    needsReview: ages.filter((a) => a > SOURCE_TERMS_REVIEW_AFTER_DAYS).length,
    verified: SOURCE_TERMS.length - seeded,
    seeded,
  }
}
