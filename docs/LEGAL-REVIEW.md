# Legal review — standing note

**Opened 2026-09-20 at the owner's request**, after four provider terms were read and four
licensing enquiries were drafted. Its purpose is to stop this from being rediscovered: the
legal questions in this project are spread across the task queue, several audits, and now a
drafts folder, and no single place said what they add up to.

> ⚠ **None of this is legal advice, and none of it was written by a lawyer.** The terms
> readings are careful, quoted verbatim and adversarially checked — they are still
> readings. Anything that becomes a signed agreement, a filed entity, or a published
> disclosure deserves a professional.

> **For a lawyer, start with `docs/assessments/counsel-brief-2026-10-26.md` (T-289).** It puts
> every question this project has left for counsel in one document, grouped by T-289's six areas,
> each tagged by whether it touches a live feature, unblocks parked work or matters only at launch,
> with what each answer would release. This note stays the working record behind it. Its sections
> that showed publicnode, Bitget and Investing.com as open, which D25, D129 and D133 settled, carry
> dated corrections since 2026-10-26.

---

## 1. What is drafted and unsent

`docs/licensing/2026-09-20-provider-enquiries.md` holds seven enquiries: the four in the table
below, which ask for a licence or for the governing instrument, and three about content feeds
(Dow Jones/MarketWatch, CoinDesk and Investing.com, its §5 to §7). This said four until
2026-10-26. **Nothing has been sent and no vendor has been contacted.** Sending is the owner's act.

| Provider | Asks for | Status |
|---|---|---|
| FMP | Order Form under §2.1; also flags that §2.6.2's Acceptable Data Use Policy URL 404s | drafted |
| Finnhub | written approval; also requests two referenced documents nobody can locate | **dropped (D241, 2026-11-21)** — the owner chose not to send it; at launch Finnhub comes off the quote ladder unless approval arrives some other way (launch step on its sourceTerms.ts entry) |
| Twelve Data | Redistribution Rights Add-On; also asks where §2.3(g)'s cache limits actually live | drafted |
| Binance.US | *not* a permission request — it names no route. Asks which instrument governs API access at all | drafted; moot since 2026-10-13, when the app stopped fetching Binance.US (§10) |

Drafted since, each in its own file in `docs/licensing/`, none sent:

| Provider | File | Asks for | Status |
|---|---|---|---|
| Marketaux | `marketaux-enquiry-2026-10-07.md` | approval for a public app; whether the "no automated means" clause reaches its own API | drafted |
| Kraken | `kraken-enquiry-2026-10-12.md` | permission to display chart data, including through the AI assistant; whether the automation clause reaches the public API; longer daily history (T-423) | drafted |

**Two of the questions are not about launch.** They bear on the app as it runs today, solo:

- **Twelve Data** — "Internal Use" is defined as internal *business* purposes. Whether an
  individual's unpaid project qualifies is unresolved, so the app may already sit outside
  the only permitted-use category.
- **Binance.US** — the IP licence does not permit "the modification or derivative uses of
  the Materials", and computing indicators from price data is arguably exactly that.

Sending these discloses the project's existence and plans to vendors. Normal, low-risk, and
still the owner's disclosure to make.

---

## 2. The keystone question

> ## ✅ ANSWERED 2026-09-23 — D22
>
> **Owner: *"The goal will be commercial; currently it is personal but we are building with
> the goal of it being public."*** See `docs/decisions/2026-09-23-owner-decisions.md`.
>
> Measured against the test this section states below, that resolves into two states:
>
> - **Today — inside every one of the four licences.** Verified in the tree, not assumed:
>   `STAGING_DEPLOY_ENABLED` has never been set, production deploy is `workflow_dispatch`
>   only, and there is no `.tfstate` anywhere. Nobody but the owner can load a page, so
>   nothing is owed today.
> - **At release — outside all four, and no tier cures it.** The table below is unchanged
>   and is now a launch checklist rather than an open question.
>
> ⚠ **The trigger is the FIRST NON-OWNER PAGE LOAD** — not a launch date, not monetisation,
> not incorporation. A private beta, a demo link and a shared staging URL all cross it while
> feeling nothing like "going commercial".
>
> Two consequences worth carrying forward: the seven enquiries in
> `docs/licensing/2026-09-20-provider-enquiries.md` are now **launch-blocking and still
> unsent**, and **Binance.US is the longest-lead of the four** because it is the only one
> naming no route at all.
>
> The section below is left as written — it is the reasoning the answer was given against.

**T-151 — "Is Finance Now personal/internal or commercial?"** Everything below bends around
it, and as of 2026-09-20 it is better informed than it has ever been but still unanswered.

Four independent documents, read on the owner's machine, now say the same thing:

| Source | Multi-user deployment | Route it names |
|---|---|---|
| FMP §2.2.2 | barred | Order Form / specific agreement |
| Finnhub | barred | written approval |
| Twelve Data §2.2(e) | barred | Redistribution Rights Add-On or written agreement |
| Binance.US | barred | **none stated** |

**A deployment other people can reach is outside every one of those default licences, and
buying a higher tier does not change that.** That is not a pricing problem, so D21 — which
defers *paid* decisions — does not defer it. The operative half of D21 here is the other
one: *no provider may be load-bearing.*

Answering T-151 does not require answering whether the product is ever monetised. It
requires answering whether **anyone other than the owner will be able to load a page**,
because that is the line every one of these documents draws.

---

## 3. The rest, grouped

Counts below are from the **2026-09-07 queue sweep snapshot** and were accurate then; the
snapshot is stale by design (it is a dated record, not a live index). Re-derive before
relying on any number. 65 open or blocked items matched a legal/licensing filter.

**A. Data licensing.** ~20 items. The source-terms registry is **22 `verified` / 34
`seeded` of 56** as of 2026-09-20. The eight on the personal-vs-commercial question are now
all read. The remaining cluster is the **news publishers** (T-140–T-150) — CLAUDE.md calls
them the priority because they are the only keyless content sources and their permission
rests on a syndication policy rather than an API licence. T-247 is the sharp one: if any
publisher permits headline-and-link only, the app must stop rendering feed summaries — a
code change, not a note.

> **⚠ UPDATED 2026-09-23 — all three claims above have been overtaken.** Left as written
> because the paragraph is dated and is the reasoning §7 was reached from.
>
> - **The registry is 26 `verified` / 30 `seeded` of 56**, measured on 2026-09-23.
> - **The news-publisher cluster is CLOSED.** T-140–T-150 are all read, verified and
>   closed; so are T-240, T-242, T-244 and T-249. What remains seeded is infrastructure
>   and API hosts, a different character of risk — mostly a rate limit or an attribution
>   line rather than a syndication licence. **T-243 (CoinGecko) is the one to watch**: its
>   finding still ends "the remainder of the document was not [read]", it is the app's
>   most-used keyless source, and at `reviewedAt: 2026-08-29` it is the registry's oldest
>   entry.
> - **T-247's premise did not survive the readings.** No publisher is headline-and-link-only
>   and none will be. Instead, two grant **no display permission at all** — a state the
>   item's model had no slot for. It is re-scoped and the four affected sources are §7.

**B. Entity formation.** T-284 to T-288, plus T-295 and T-297. One entity or two, LLC and
whether S-Corp election is worth the payroll overhead, registered agent, EIN, operating
agreement, bank account, annual filings calendar. Sequential — T-287 and T-288 are blocked
on the first three.

**C. Disclosure documents.** T-291 to T-294, plus T-119. What must be disclosed, where it
sits (footer versus point of relevance), and keeping one canonical copy of each shared
document rather than several drifting ones.

**D. Advice-adjacent features.** T-058 and T-059 — the owner's own item-16 legality
question, unrecorded since 2026-08-17: does advice-adjacent tooling (a federal sale-tax
estimator over user-supplied basis and holding period) cross into regulated advice? This is
the same line RP-3 and RP-6 already drew for risk scores — *ranking versus explanation* —
applied to a different feature. It blocks the tax estimator outright.

> **Update 2026-09-30.** "Unrecorded since 2026-08-17" stopped being true on 2026-09-14:
> D4 answered *how* the question gets settled — a qualified legal review before launch —
> for build-by-allocation, S5 contribution modeling and the tax estimator. On 2026-09-30
> the owner took build-by-allocation out of that set: *"A lawyer doesn't need to review
> this"* (D47). It stays live, and T-059 is closed. The review still gates the tax
> estimator (T-058) and contribution modeling (T-067). Neither is built, and no reviewer
> is engaged (D30).
>
> **Update 2026-10-04 (D67).** The tax estimator (T-058) is parked with the Transfer Fees
> page, which is hidden from the suite (T-028): the question comes back when that page is
> restored. D4's review still gates building it.

**E. Affiliate programmes.** T-119, T-120, T-124, T-125. FTC disclosure and other
jurisdictions (UK FCA), plus per-programme terms on placement, comparison tables and
ranking. Nothing here ships before B and C.
**2026-10-04 update:** none of it ships at launch either. D49 (2026-09-30) ruled out paid and
affiliate links at launch on both products and parked T-120 and T-125; D69 parked T-123 (referral
sign-ups on the Coins pages) and T-124 beside them. T-119 closed on 2026-10-04 (D50's About page
carries its launch copy). All four parked items come back together after launch.

**F. Enterprise and SOC 2.** T-196, T-203, T-210, T-211, T-216. All blocked behind the
2026-09-05 "not ready for rollout" ruling and the hosting decision. Deliberately parked —
listed so it is not rediscovered as new.
**2026-10-04 update:** the whole group now waits on one trigger, D5's: the first paying
customer or the first conversation with a business buyer. The SOC 2 items were parked under
it on 2026-09-30; D71 parked T-216 there too, with T-190 (company sign-in), T-212 (an uptime
guarantee), T-213 (data residency) and T-214 (separate customer environments), beside T-217.
D72 added T-195 (running in more than one region), which data residency would need.

**G. Tokenized securities** (opened 2026-09-21). Full record:
`docs/assessments/tokenized-securities-2026-09-21.md`. The SEC's five-year "innovation
exemption" for on-chain trading of tokenized listed US stocks took effect on 2026-09-17;
Nasdaq's and NYSE's same-CUSIP tokenized trading rules were approved in March–April 2026;
Dinari sells tokenized US stocks to US persons, while Kraken, Coinbase, Robinhood and Ondo
sell them only outside the US. None of it touches an information service — the exemption
relieves venues and liquidity providers, not publishers — so the app's posture holds **as
long as it stays analytics-only and labels truthfully**. Five questions are open, none
answered:

1. Whether showing a security the viewer cannot lawfully buy, with an eligibility label,
   creates any obligation for a public deployment (rides on T-151).
2. Whether on-chain price data for a security is "market data" in the licensed sense — it
   is not exchange data, but each venue's and feed operator's terms govern redistribution,
   including the trade feeds the exemption compels venues to publish.
3. Whether a premium/discount figure between a token and its underlying stays on the
   explanation side of RP-3 (working answer: yes — it is arithmetic on two published
   prices, the D14 line — if labelled derived and never framed as cheap/expensive).
4. Affiliate placements (E above) for products that exclude US persons — proposed rule:
   none, ever.
5. Anything called "trading" — order routing, buy buttons, key custody — is a
   broker-dealer / introducing-broker question, barred today by RP-5 and unresolved by
   T-151. Not proposed.

The app already carries one tokenized security misfiled as a stablecoin (Ondo USDY, coin
registry); that is an engineering item in the assessment, listed here only because the
misfile is also a disclosure defect. *(Fixed: its false depeg alert went on 2026-09-22, and
since 2026-10-07 it is filed as `assetType: 'tokenized'` (TS-1, TS-2). Which other tokens are
securities is still counsel's question, A6 in `docs/assessments/counsel-brief-2026-10-26.md`.)*

**H. Risk ratings by asset type** (opened 2026-10-07, T-419). Full record:
`docs/assessments/risk-ratings-by-asset-type-2026-10-07.md`. D64 switched every risk rating
off until the engine is rebuilt (T-420), and asked first whether and how risk can be rated for
each asset type. The memo's answer, from public sources: in US law the line is personal versus
impersonal, and the asset type only decides which regulator draws it. A rating that is the
same for every reader, published regularly, with its method shown and no paid interest, is the
publisher's form (*Lowe v. SEC*, 1985; *Lingley v. Seeking Alpha*, S.D.N.Y. 2024, which covered
ratings). A figure worked out from the user's own holdings is the personal form, outside that
exclusion and outside the CFTC's matching exemption for futures and forex (Rule 4.14(a)(9)).
For crypto that is not a security under the SEC's 2026-03-17 interpretation, neither
registration system reaches an impersonal rating. Recommended: an impersonal rating on the
asset's own page for crypto coins and stocks only, facts everywhere else, never a rating of a
portfolio as a whole. **The owner took every recommendation on 2026-10-07 (D92)**; its twelve
questions go to the review before launch (D4), as the investment-adviser part of T-289's brief.
Nothing is shown until counsel confirms the impersonal form. Like G, it was written without
opening the primary documents.

*Open, 2026-10-10 (T-420 item 4): a stored score derived from Tiingo prices.* The stability
rule keeps one weekly reading per stock (`asset_rating_readings`): the score and its classes,
never a price. On Tiingo's Starter plan that score is computed partly from Tiingo's daily
prices, and §1.6(a) bars keeping "Tiingo Data" in persistent storage past the calculation. The
build treats a Finance Now score as our own output, not Tiingo Data, and stores it; the prices
themselves are never cached, matching `security-ohlcv`. Whether a derived score counts is the
owner's or counsel's reading, not the build's. If it does, the cure is to read stock prices from
FMP for ratings, or to stop storing stock readings and drop the stability rule for stocks.

---

## 4. When to revisit

This note is not on a timer, because the triggers are events rather than dates:

1. **Before any decision that lets a second person load the app.** That is the moment every
   licence in §2 bites, and the enquiries have unknown lead time — so the conversation
   starts before the decision, not at it.
2. **When a vendor replies.** Record the reply as evidence, not ratification: a dated audit
   document with verbatim quotes, then the registry entry, then the `review`/`verdict`
   flags as a separate deliberate act. **An email saying "that's fine" is not a licence
   amendment** and must not be recorded as one.
3. **When answering T-151.** Re-read §2 first; the four readings are the evidence base.
4. **On the source-terms staleness window.** Verdicts go stale at 180 days. The oldest
   entries date to 2026-08-06, so the first wave falls due **2027-02-02** — 135 days from
   this note. T-250 already tracks it.
5. **On the tokenized-securities dates** in the assessment's §3.3: DTC's pilot rollout
   (October 2026, reported), Nasdaq's 23-hour trading launch (2026-12-06, reported), the
   GENIUS Act taking effect (2027-01-18), and the innovation exemption's expiry
   (2031-09-17). Each changes what a truthful label has to say, not whether one is owed.
6. **On the four sources in §7** (added 2026-09-23). Not a date and not a re-read — those
   documents have been read and will not say anything different next time. The trigger is
   whichever comes first: taking professional advice (CoinDesk and Investing.com turn on
   one shared question a lawyer can answer once for both), or trigger 1 above, since three
   of the four are questions about what may be *displayed* and bite when a second person
   can load a page. **Bitget is the exception and does not wait for either** — its §1
   Prohibited-Countries clause names the United States while the owner is US-resident, and
   that is a question about whether the app may call the host at all, today.
   *(Overtaken 2026-10-17: the app stopped calling Bitget (D129) and stopped reading
   Investing.com (D133). publicnode was decided on 2026-09-24 (D25: narrow reading kept).
   CoinDesk is the one of the four left, as a launch step and D1 in the counsel brief.)*

7. **Before any risk rating returns** (added 2026-10-07). Group H's answers, the owner's (D92)
   and then the lawyer's, are what T-420 rebuilds to and what decides whether anything shows. Check the Second Circuit's
   decision in the Seeking Alpha appeal (No. 24-2437) first: the memo could not confirm it.

⚠ `npm run staleness:check` does **not** watch any of this. It watches curated *data*
tables (`*_LAST_VERIFIED`), not terms verdicts or legal workstreams. Extending it to the
registry's 180-day window is a real option and is not currently built — do not assume the
guard has this covered.

---

## 5. What changed on 2026-09-20

- FMP, Finnhub, Twelve Data and Binance.US read and ratified — registry 18 → 22 `verified`.
- The reading half of the eight-source personal-vs-commercial question **closed**. The
  decision half (T-151) is open.
- Four enquiries drafted, none sent.
- Corrected a misattribution: FMP's terms page 403s on **user-agent**, not egress, so
  `npm run terms:report` will report it unreadable from every network forever. The cure is
  a browser, not a different connection.
- Established that both large "terms review" worksheets in `docs/audits/` are *unfilled
  generated checklists*, not readings. One is now in `docs/audits/archive/` saying so.

---

## 6. What changed on 2026-09-21

- Opened §3.G (tokenized securities) and revisit trigger 5, on the strength of
  `docs/assessments/tokenized-securities-2026-09-21.md`. Research only; no code changed;
  no vendor contacted; nothing sent. The assessment's primary documents were **not opened**
  from the session that wrote it (sandbox egress), which its banner says in as many words —
  read the SEC order and any venue terms on the owner's machine before acting on a clause.

---

## 7. Sources kept `conditional` on an unresolved judgement (opened 2026-09-23)

**Owner, 2026-09-23:** *"I have some concerns around coindesk which will require some
additional research, for now annotate and we will revisit this and any similar cases."*

Chasing "similar cases" through the registry turned up **four**, and they are a genuinely
different animal from the other conditional entries. Everywhere else, `conditional` means
*permitted while conditions hold* and the conditions are obligations to honour —
attribution, a rate limit, a link back. In these four it means **we are proceeding on a
question the document does not answer.** Same word, different claim, and the registry has
no field that distinguishes them.

| Source | What the document actually says | Why it is not `prohibited` | Live surface |
|---|---|---|---|
| **CoinDesk** | No display permission. View/print/download for personal, non-commercial use; republication needs prior written consent. "rss", "syndicat", "feed" return **zero hits** in 300 lines | Reading proposed `prohibited` and an adversarial pass sustained it; **scope** could not be settled — either the feed is inside the expansive "Services", or a ToU that never reaches feeds does not govern one the publisher deliberately publishes | `coindesk-rss` → `/live-data/news`, headline + 280-char summary |
| **Investing.com** | No display permission; Limitations on Use (c) expressly forbids automated extraction "for any purpose" | It **publishes** the feeds this app reads and robots.txt permits `/rss/`. Publishing a feed and allowing it in robots is an invitation; the ToS bars extraction in general terms. Both true, and the document reconciles neither | Was 3 of the macro-news feeds. ✅ **DECIDED 2026-10-17 (D133): stopped** — the owner chose to stop reading it rather than read the published feeds as an invitation; `investing.com` is `prohibited` and the three feeds are gone. Restoring them needs Fusion Media's written permission (T-425) |
| **publicnode.com** | Bars re-use "commercially **and non-commercially**" — the broadest clause in the registry | Read literally it prohibits consuming an RPC provider at all, since answering calls *is* the product. That cannot be the intent, and narrowing it is not a maintainer's call | `/live-data/wallet/eth`; `/wallets` already hidden from rollout. ✅ **DECIDED 2026-09-24 (D25): narrow reading kept** — owner, *"for safety"*; three of the four remain |
| **Bitget** | §1 lists the **UNITED STATES** among Prohibited Countries; a Restricted Person is one who resides there. §10.1 licenses "non-commercial personal or internal business use" | The Prohibited-Country clauses attach to **Accounts and Services**, which §3.1 gates behind registration — and this is a keyless call with no account. "Platform" is defined to include API access. Unclear, not obviously either way | Was `withdrawFeeAdapters.ts` → `api.bitget.com`, keyless. ✅ **DECIDED 2026-10-17 (D129): stopped** — the owner chose to stop calling it rather than rely on the narrow reading; `bitget.com` is `prohibited` and the feed is gone |

### ⚠ Bitget is the sharpest, and for a reason the other three do not raise

It is **the only source where a clause may bar use outright rather than limit its scope**,
and **the owner is US-resident**. Everything else in this document is a question about what
may be *shown*; this is a question about whether the app may *call the host at all*.

**Answered 2026-10-17 (D129): it no longer does.** The owner chose to stop calling Bitget rather
than rely on the reading that a no-account API call falls outside §1. The withdraw-fee overlay was
the only call; its feed and parser were removed and `bitget.com` is `prohibited`. Bitget's rows in
the hand-kept fee table stay, checked by hand, on a page hidden from rollout. Calling it again
needs counsel's reading or Bitget's word.

**KuCoin and XT.com, which raised the same residence question, were answered the same day.**

- **KuCoin: kept until launch (D130).** Article 17(5) has a user undertake not to reside in the
  Restricted Locations, which include the United States. That undertaking binds on registering an
  account (Article 14), and the app never registers, so the keyless currencies call stays, read as
  D25 read publicnode. Bitget differs because its terms bind on access to the Platform, API
  included. This is a judgement, not a clause that allows it, and it is written on KuCoin's
  entry as a condition. **Launch step:** put it to counsel or KuCoin together with the written
  permission Article 91 needs (D42).
- **XT.com: stopped (D131).** XT publishes no terms document anyone could find, and its own site
  refuses service to the owner's region, so there was nothing to rest a narrow reading on. The
  withdraw-fee overlay was the only call; its feed and parser were removed and `xt.com` is
  `prohibited`. Its entry stays `seeded`: no document was read, and the verdict is the owner's
  choice.

Both feed only Transfer Fees, which is hidden from rollout. The withdraw-fee overlay now has four
feeds: KuCoin, HTX, LBank and Bitfinex.

### ⚠ A D22 gap, found while annotating this section

D22 (2026-09-23) answered the personal-vs-commercial question for the **eight** sources
CLAUDE.md names: FMP, Finnhub, Twelve Data, Tiingo, Binance.US, YouTube, OilPrice and
Bitget. An explicit D22 condition was written onto **four** of them, because T-153 — the
item that carried the work — was scoped to four by name. Of the remaining four:

- **OilPrice** correctly needs none. Its reading records no personal-use restriction at
  all: "permits syndication of headline/link/summary with attribution and a link back."
- **YouTube** correctly needs none. Its "personal, non-commercial use" clause came from the
  **consumer site terms**, and the entry already records that this does not describe Data
  API v3 use, which `termsUrl` governs separately.
- **Tiingo** and **Bitget** are real gaps. Tiingo's condition reads "Free tier is personal
  use — no redistribution"; Bitget's §10.1 licenses "non-commercial personal or internal
  business use". Both are the shape D22 speaks to, and **no open item covered either** —
  they fell in the gap between T-153's four and the set's eight.

**T-408** now covers both. The lesson is narrower than "T-153 was wrong": an item scoped by
*naming members* silently stops covering a set that is defined elsewhere, and nothing fails
when the two drift apart.

### What "revisit" means here

Not a re-read — all four documents have been read, carefully, and re-reading them will not
produce a different text. What is owed is a **decision on each**, and they do not all need
the same one:

1. **CoinDesk and Investing.com** turn on one shared question: *does a terms document that
   never mentions feeds govern a feed the publisher deliberately publishes and permits in
   robots.txt?* Answer it once and both resolve. It is a question for a professional, not
   for another careful reading. *(Investing.com was answered 2026-10-17, D133: the app
   stopped reading it. CoinDesk's question remains, as a launch step under D96.)*
2. **publicnode** needs only a judgement on whether to keep reading an absurdly broad
   clause narrowly. Exposure is one route on a hidden page. *(Decided 2026-09-24, D25: narrow
   reading kept, "for safety".)*
3. **Bitget** needs its own answer, because the question is different in kind. *(Answered
   2026-10-17, D129: the app stopped calling it.)*

Until then the annotation on each entry is the control, and `T-407` is the tracking item.

**The switch exists (2026-09-26, T-247).** `whatMayBeDisplayed` is a real registry field —
CoinDesk and Investing.com carry `unclear` (Investing.com is `prohibited` since D133, so its
field is a record and no longer gates anything), the six publishers that grant summaries carry
`headline-link-summary` — and `summaryPermitted()` gates every summary site in the three news
routes on the article's host. If either scope question resolves toward headline-and-link, the
change is one field and the summaries go dark on every route at once, with the tests updated
to match. Nothing is withheld today; this is the mechanism, not a decision.
**Nothing here is an emergency and nothing here should be quietly closed.** Three of the
four were the owner's deliberate 2026-09-20 calls made *with* the readings in hand; this
section exists so those calls stay visible rather than ageing into apparent settledness.

## 8. What changed on 2026-10-09 (D96)

The owner ruled that **anything done before launch is personal use, for every source**, not only
the eight D22 named. Launch is still the first page load by anyone other than the owner.

Every source was re-read under the rule: `docs/assessments/source-terms-prelaunch-2026-10-09.md`.

- **Fine before launch, with a named launch step (15, plus Marketaux in #313):** the eleven D22
  already marked, and CoinDesk, Nasdaq Trader, LBank and Bitfinex, now marked too. Their launch
  steps, with CoinGecko's §7 user agreement and privacy policy, are the launch list.
- **Unchanged, blocked whatever the user:** Yahoo, Cboe, Poloniex, Dow Jones, MarketWatch.
- **Unchanged, kept blocked by the owner:** OKX (§9.4 bars building an analytics platform).
- **§7's four sources:** CoinDesk becomes a launch step. Investing.com, publicnode and Bitget's US
  clause stay open, because personal use does not answer them. *(Bitget's was answered on
  2026-10-17, D129: the app stopped calling it. Investing.com's the same day, D133: the app
  stopped reading it. publicnode's had been decided before this section was written, on
  2026-09-24 (D25: narrow reading kept), so listing it as open here was an error.)*

## 9. What changed on 2026-10-12 (D102, T-423)

- **Binance left the crypto price backup and the coin list** (D102). The charts keep their two
  Binance rungs until a second chart source is approved; that is now a launch step on T-423.
- **Five keyless chart feeds were read** (`docs/audits/terms-review-chart-feeds-2026-10-12.md`):
  Kraken, Coinbase, Bitstamp, Gemini, CoinPaprika. None allows public display on its default
  terms, which makes eleven exchanges read with the same answer. Coinbase's market data terms
  also bar any AI use, which would reach the app's assistant even before launch.
- **A letter to Kraken is drafted, not sent** (`docs/licensing/kraken-enquiry-2026-10-12.md`).
  Kraken fits best on measurement: 58 of the 80 coins and 720 daily candles.

## 10. What changed on 2026-10-13 (D103, T-423)

- **Charts launch on CoinGecko's candles and DefiLlama's closing prices** (D103). Owner: *"Lets
  use the other two options; remember anything we do pre launch is considered personal use"*.
  No licence is pursued first, and the Kraken letter stays drafted and unsent.
- **Binance and Binance.US are out of the app.** The chart route was their last caller; nothing
  fetches either host now. That makes the Binance.US enquiry in §1 moot rather than unsent, and
  it leaves FMP, Finnhub and Twelve Data as the three default licences in §2's table that bar a
  deployment others can reach.
- **The weight moves to DefiLlama**, which now carries every closes-only reader of the chart route
  and is the only free-tier source of crypto price history older than 365 days. Its registry
  entry stays `seeded`: the 2026-09-26 reading found no terms-of-use document anywhere, so there
  is still nothing to read or ratify.

## 11. What changed on 2026-12-24 (D258)

- **Individual bonds entered the Macro module, and only the Treasuries half is free.** The owner
  asked for individual bonds for DIY ladder builders. Individual Treasuries shipped from the
  Fiscal Service's own securities API (keyless; the treasurydirect.gov entry already carries
  the T-486 reading, seeded). Individual **corporate** (FINRA/TRACE) and **municipal**
  (MSRB/EMMA) bonds did not: FINRA's free web product sits behind a Fixed Income Data User
  Agreement nobody has read, its paid files bar redistribution, and the MSRB offers no free
  automated route at all — a subscription plus a CUSIP Global Services License. The owner chose
  to pursue the question rather than drop it (D258, "Also pursue FINRA/MSRB").
- **The groundwork memo is `docs/licensing/finra-msrb-bond-data-2026-12-24.md`**: what each
  body's public pages say, the documents the owner must read, and the questions T-151 applies
  to them. Nothing is registered, fetched or entered into; neither host has a `sourceTerms.ts`
  entry yet, deliberately — an entry is written against a reading when a fetch is proposed.
