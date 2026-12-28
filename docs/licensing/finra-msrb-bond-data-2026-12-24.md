# FINRA and MSRB bond data — what listing individual corporate and municipal bonds would take

**Date:** 2026-12-24 · **Decision:** D258 · **Status: groundwork only — nothing registered, nothing fetched, no agreement entered.**

The owner asked for individual bonds for readers building their own ladders. Individual
**Treasuries** shipped the same day from the Fiscal Service's own API (keyless, already a
registered source). Individual **corporate** and **municipal** bonds have no free per-bond
source — the D254 line — and the two bodies that publish the trade data are FINRA (corporate,
TRACE) and the MSRB (municipal, EMMA/RTRS). The owner chose to pursue both rather than stop at
Treasuries. This memo is what that pursuit involves, found from the bodies' own public pages on
2026-12-24, and the questions only the owner can answer by reading the governing documents.
**Nothing here is a terms reading** — the sourceTerms rule stands: a verdict needs the document
opened and read, on the owner's machine.

## 1. FINRA — corporate and agency bonds (TRACE)

What the public pages say:

- FINRA's **Corporate and Agency Bond Data** product offers up to ten years of end-of-day data,
  **free for non-commercial use**, behind agreement to its **Fixed Income Data User Agreement**
  ([about the data](https://www.finra.org/finra-data/fixed-income/about-cna-data),
  [about the trade activity](https://www.finra.org/finra-data/fixed-income/about-cna-trade/)).
- The **paid** route is the End-of-Day Transaction File (listed at $750/month, $250/month for
  tax-exempt organizations) under a Non-Real-Time TRACE Data Agreement; the
  [pricing page](https://www.finra.org/filing-reporting/trace/pricing) states **redistribution
  of data is not permitted** under those terms.
- FINRA runs an API platform (api.finra.org, the FINRA Developer Center) with its own
  **API Terms of Service and Fee Schedule**; whether end-of-day TRACE data is reachable there
  free, and under what grant, was not established from search results alone.

**The documents the owner must read before anything is fetched:**

1. The **Fixed Income Data User Agreement** (the free web product's grant). The questions:
   does "non-commercial" cover Finance Now before launch (D96 reads pre-launch as personal
   use — likely yes) and after (the T-151 keystone — likely no without more)? Does it permit
   automated retrieval at all, or only a person at the website? What may be **displayed** to a
   reader (the `whatMayBeDisplayed` question)?
2. The **FINRA API Terms of Service** at the Developer Center, if the API route is preferred:
   what registration binds the account holder to, and whether displaying per-CUSIP figures in
   an app is "redistribution".

## 2. MSRB — municipal bonds (EMMA / RTRS)

What the public pages say:

- There is **no free API**. The [Data Access Fee Policy](https://msrb.org/node/13302) draws the
  line at "computer-to-computer, automated data feeds or similar services", which require a
  **subscription agreement**. The
  [subscription price list](https://www.MSRB.org/sites/default/files/2022-09/MSRBSubscriptionServicesPriceList.pdf)
  (dated 2017 — pricing needs confirming with the MSRB) listed real-time trade data at
  $11,000/year and requires a **CUSIP Global Services License**, a Subscriber Access Form and a
  Subscription Agreement; automated access authenticates through MSRB Gateway.
- The free EMMA **website** is for people, under
  [MyEMMA terms](https://emma.msrb.org/Account/MyEmmaPrivacyPolicy) the MSRB can revise and
  under which it can block any user — the same shape as sites this project has ruled
  Not allowed for software reading (D141's line: the site's permission is the site's to give).
- Side routes that do not fit: academic access (WRDS partnership) is for researchers, not an
  app; ICE resells MSRB data as a licensed vendor product.

**The practical reading:** municipal per-bond data is a paid, licensed route with a CUSIP
licensing question attached (CUSIP identifiers themselves are licensed by CGS). Unless the
owner wants to take on a subscription and that license, munis stay honestly absent — the pages
already say so, now with the reason named.

## 3. What was built meanwhile, and what was not

- Individual **Treasuries** browser: shipped (D258) — Fiscal Service securities API, keyless.
- **No** FINRA registration, API key, or fetch of finra.org data exists in the app. No MSRB
  account, subscription, or fetch of emma.msrb.org exists. Neither host is in `sourceTerms.ts`
  yet, deliberately: an entry is written when a fetch is proposed, against a reading.
- The on-page wording (Bond Ladders browser footer, Bonds & Rates footer) names the gap and
  that the FINRA/MSRB question is open.

## 4. Next steps, in order (all the owner's)

1. Open and read the FINRA Fixed Income Data User Agreement (free web product) on the owner's
   machine; record the reading as a `sourceTerms.ts` entry if any fetch is to be proposed.
2. If the free grant looks workable pre-launch: decide whether a registered FINRA API account
   is wanted, and read the API Terms of Service before creating one.
3. For munis: decide whether a paid MSRB subscription (plus the CUSIP Global Services License)
   is worth pursuing at all; if not, record "stays absent" and close that half.
4. Whatever is read lands in `docs/LEGAL-REVIEW.md` §3 beside the other provider permissions,
   with T-151's commercial question applied to it.
