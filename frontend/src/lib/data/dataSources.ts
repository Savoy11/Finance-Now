// ─────────────────────────────────────────────────────────────────────────────
// Finance Now DATA SOURCE REGISTRY — single source of truth for "where does this data
// come from?". Consumed by three things so nothing drifts:
//   1. scripts/gen-data-sources.ts  → generates DATA-SOURCES.md (repo root)
//   2. /data-sources page           → in-app, human-readable catalog
//   3. <SourceLine route="…"/>      → per-page provenance badge (getSource())
//
// Provider hosts here were verified against the actual fetch() calls in each
// /live-data route (see scripts/gen-data-sources.ts --verify, which diffs this
// registry against the hosts hardcoded in the route files). Statuses mirror
// DATA-AVAILABILITY.md — update both when a source changes, then run the audit.
// ─────────────────────────────────────────────────────────────────────────────

// The gas-chain count is DERIVED, not typed: this string is copied verbatim into
// DATA-SOURCES.md at the repo root by the generator, so a hardcoded number goes stale in a
// doc nobody re-reads. It said "16 chains" while NETWORK_GAS carried 18.
import { NETWORK_GAS } from './networkFees'

export type SourceStatus =
  | 'live'         // real external provider at request time
  | 'partial'      // some fields live, others static/estimate
  | 'key-gated'    // needs an API key / paid plan the project may not have
  | 'derived'      // computed from other live data, not a single upstream
  | 'unavailable'  // no free real-time source; UI shows an explicit notice

export type ProviderRole = 'primary' | 'fallback' | 'aggregator' | 'derived'
export type ProviderAuth = 'none' | 'key' | 'paid'

export interface SourceProvider {
  /** Display name, e.g. "CoinGecko". */
  name: string
  /** Hostname the route actually calls, e.g. "api.coingecko.com". */
  host?: string
  /** Link to the provider (site or docs) for the UI. */
  url?: string
  role: ProviderRole
  auth: ProviderAuth
  /**
   * An attribution the provider's terms REQUIRE, verbatim.
   *
   * Distinct from the provenance line's own wording. `describeSource` explains
   * where a figure came from — our choice, phrased for the reader. This is a
   * string a licence obliges us to display, and the licence usually specifies
   * the words, the prominence and sometimes the size. CoinGecko's API Terms
   * clause 4 is the example that prompted this: "displaying prominently the
   * message 'Powered by CoinGecko' in a legible font ... no smaller than font
   * size 10". Paraphrasing that to "Source: CoinGecko" does not satisfy it.
   */
  attribution?: {
    /** The exact words the licence names. Do not reword. */
    text: string
    /** Where the licence says to link, when it says to. */
    href?: string
    /** Minimum rendered size in CSS px, when the licence sets one. */
    minFontPx?: number
    /**
     * The licence itself, when it must be named beside the credit: Creative Commons
     * BY-NC asks for "a notice that refers to this Public License" (Coin Metrics, D108).
     */
    license?: { text: string; href: string }
  }
  /**
   * What this provider cannot serve that others on the same surface can (T-439, D112). Set only
   * where a limit exists. The coverage matrix reads it to find a range one vendor alone carries,
   * which a per-surface count misses: DefiLlama was the only source of crypto history past 365
   * days until D108 while CoinGecko served the rest of the charts.
   */
  limits?: {
    /** Serves history only this many days back (CoinGecko's free service: 365). */
    historyDays?: number
    /** Serves only these intervals, e.g. ['1d', '1w'] for a daily price series. */
    intervals?: string[]
  }
}

export interface DataSourceEntry {
  /** Stable id — usually the /live-data route folder. Used by getSource(). */
  id: string
  /** User-facing surface this powers. */
  surface: string
  module: 'crypto' | 'equities' | 'funds' | 'macro' | 'shared'
  /** The internal route, if there is a single one. */
  route?: string
  /** Sibling route folders folded into this surface (for the drift checker). */
  covers?: string[]
  status: SourceStatus
  providers: SourceProvider[]
  /** Refresh cadence, human-readable. */
  cadence?: string
  /** Static/reference data files that back or fall back this surface. */
  staticData?: string[]
  notes?: string
}

// Convenience provider presets (kept inline where one-off).
const SEC_EDGAR: SourceProvider = { name: 'SEC EDGAR', host: 'data.sec.gov', url: 'https://www.sec.gov/edgar', role: 'primary', auth: 'none' }
/** A credit a licence requires on screen, verbatim. */
export type RequiredCredit = NonNullable<SourceProvider['attribution']>

// Attribution per CoinGecko API Terms clause 4 (read 2026-08-29): the message
// is prescribed, as is a minimum font size of 10. Exported for the agent API,
// whose /api/v1/prices calls CoinGecko itself and has no registry entry (D100).
export const COINGECKO_ATTRIBUTION: RequiredCredit = {
  text: 'Powered by CoinGecko', href: 'https://www.coingecko.com/en/api', minFontPx: 10,
}
const COINGECKO: SourceProvider = {
  name: 'CoinGecko', host: 'api.coingecko.com', url: 'https://www.coingecko.com/en/api',
  role: 'primary', auth: 'none',
  attribution: COINGECKO_ATTRIBUTION,
}
const DEFILLAMA = (host: string): SourceProvider => ({ name: 'DefiLlama', host, url: 'https://defillama.com/docs/api', role: 'primary', auth: 'none' })
// Yahoo Finance was the `YAHOO` preset here — the keyless primary on six of the
// entries below — until 2026-08-06, when it was removed as a data source on
// terms grounds (lib/server/sourceTerms.ts hard-blocks *.yahoo.com). What
// replaced it, per surface, is spelled out in each entry's notes; several
// surfaces have no keyless source any more, and one has no source at all.
const TIINGO: SourceProvider = { name: 'Tiingo', host: 'api.tiingo.com', url: 'https://www.tiingo.com/documentation/general/overview', role: 'primary', auth: 'key' }
const FMP: SourceProvider = { name: 'FMP', host: 'financialmodelingprep.com', url: 'https://site.financialmodelingprep.com/developer/docs', role: 'fallback', auth: 'key' }

export const DATA_SOURCES: DataSourceEntry[] = [
  // ── CRYPTO — market data ───────────────────────────────────────────────────
  {
    id: 'markets', surface: 'Crypto prices, market cap, volume, 24h change', module: 'crypto',
    route: '/live-data/markets', status: 'live',
    providers: [COINGECKO, { name: 'CoinMarketCap', host: 'pro-api.coinmarketcap.com', url: 'https://coinmarketcap.com/api', role: 'fallback', auth: 'paid', attribution: { text: 'Data by CoinMarketCap', href: 'https://coinmarketcap.com/api' } }],
    cadence: '30s client poll · sequential fallback ladder', staticData: ['lib/data/assetCatalog.ts (metadata)'],
    notes: 'Prices live; coin metadata (name, chain, contract) is static reference data, not fabricated. Binance was the middle rung until 2026-10-12 (T-423, D102).',
  },
  {
    id: 'ohlcv', surface: 'Crypto OHLCV / candlestick charts', module: 'crypto',
    route: '/live-data/ohlcv', status: 'partial',
    // Coin Metrics carries no `attribution` here on purpose: its CC BY-NC credit is sent
    // with the responses it served (`attributions`) and shown by the page that read them,
    // so a chart DefiLlama served does not credit Coin Metrics (owner, D108).
    // `limits` (D112): CoinGecko's free service refuses history past 365 days, and Coin Metrics
    // serves daily prices only (weekly ranges are built from them), so the matrix can see which
    // range rests on one vendor.
    providers: [
      { ...COINGECKO, limits: { historyDays: 365 } },
      DEFILLAMA('coins.llama.fi'),
      { name: 'Coin Metrics Community Data', host: 'community-api.coinmetrics.io', url: 'https://docs.coinmetrics.io/packages/coin-metrics-community-data', role: 'fallback', auth: 'none', limits: { intervals: ['1d', '1w'] } },
    ],
    cadence: 'on demand · 60s–15m stale by range',
    notes: 'Candles from CoinGecko, closing prices from DefiLlama (T-423, D103), and from Coin Metrics’ Community API when DefiLlama does not answer a daily or weekly range (T-434, D108), credited on the responses it served (CC BY-NC 4.0); `source=coinmetrics` asks for it alone, which the audit does. CoinGecko’s free service serves no history older than 365 days and sends 4-day candles past 30 days. DefiLlama answers only callers that compute from closes and ask for them (`closes=1`: the Coins screener, Cycle Context, the Crypto Scanner and the multi-timeframe grid, which run only the setups and signal votes that read a close; the TA and coin-page charts where candles are missing or 4-day, drawn as a line; and the assistant’s price history where candles are refused, which then reports the highest and lowest close), marked `bars: "close"`; it carries no high, low or volume. Binance and Binance.US were the first candle rungs until 2026-10-13 (T-423, D102). `granularity` is measured from the candles.',
  },
  {
    id: 'coin-list', surface: 'Coin list / search / discovery', module: 'crypto',
    route: '/live-data/coin-list', covers: ['coin-search'], status: 'live',
    providers: [COINGECKO],
    cadence: 'on demand',
    notes: 'Market-cap rank order. Binance.US listings were sorted first until 2026-10-12 (T-423, D102).',
  },
  {
    // Added 2026-08-30: this route shipped in #120 with no registry entry, so
    // the CI drift gate went red and — more to the point — it was fetching
    // CoinGecko outside the source-terms check, and rendering project
    // descriptions with none of the attribution CoinGecko's API Terms clause 4
    // requires. Both follow from being registered.
    id: 'coin-profile', surface: 'Coin project profile (website, description)', module: 'crypto',
    route: '/live-data/coin-profile', status: 'live',
    providers: [
      { name: 'CoinMarketCap', host: 'pro-api.coinmarketcap.com', url: 'https://coinmarketcap.com/api', role: 'primary', auth: 'paid', attribution: { text: 'Data by CoinMarketCap', href: 'https://coinmarketcap.com/api' } },
      COINGECKO,
    ],
    cadence: 'on demand · 24h cache',
    notes: 'Two-rung ladder: CoinMarketCap when keyed (bulk, 1 credit/100 coins, identity resolved by lib/utils/coinIdentity.ts which declines rather than guesses), else CoinGecko per coin. The keyless rung is switchable off with FN_ALLOW_KEYLESS_COIN_PROFILES=false. Descriptions are sanitized to plain text, never rendered as HTML.',
  },
  {
    // Added 2026-08-30, same reason as coin-profile: shipped in #118 unregistered.
    id: 'global', surface: 'Global crypto aggregates (BTC dominance, total cap)', module: 'crypto',
    route: '/live-data/global', status: 'live',
    providers: [COINGECKO],
    cadence: '10m revalidate',
    notes: 'Feeds the Cycle Context tab\'s dominance card. Nullable field by field, so a partial upstream answer serves what it carries.',
  },
  {
    id: 'coin-discovery', surface: 'Coin discovery candidates', module: 'crypto',
    route: '/live-data/coin-discovery', status: 'live', providers: [COINGECKO], cadence: 'on demand',
    notes: 'Since 2026-10-07 (TS-3) tokenized securities are left out of the candidates and listed on the page: members of CoinGecko’s tokenized stock, ETF, Treasury, money-market, credit, private-credit and pre-IPO categories (lib/server/tokenizedSecurities.ts, refreshed daily). If those categories cannot be read, nothing is left out and the page says the check did not run.',
  },
  {
    id: 'fear-greed', surface: 'Fear & Greed Index', module: 'crypto',
    route: '/live-data/fear-greed', status: 'live',
    providers: [{ name: 'alternative.me', host: 'api.alternative.me', url: 'https://alternative.me/crypto/fear-and-greed-index/', role: 'primary', auth: 'none' }],
  },
  {
    id: 'funding-rates', surface: 'Perp funding rates + open interest', module: 'crypto',
    route: '/live-data/funding-rates', status: 'unavailable',
    providers: [{ name: 'None — no source cleared for this use', role: 'primary', auth: 'none' }],
    notes: 'OKX was the only source and was withdrawn on terms grounds 2026-09-30 (owner decision D40): its API Agreement §9.4 limits Market Data — funding rates included, public endpoints expressly — to "your own personal, non-commercial trading and account management purposes" and bars using it in any "analytics platform". Binance futures (fapi) answers 451 from US hosts. The route answers ok:false with the reason, and the Market Structure panel shows funding and open interest as not available.',
  },
  {
    id: 'defi-tvl', surface: 'DeFi TVL', module: 'crypto',
    route: '/live-data/defi-tvl', status: 'live', providers: [DEFILLAMA('api.llama.fi')],
  },
  {
    id: 'btc-stats', surface: 'Bitcoin network stats (height, hashrate, mempool)', module: 'crypto',
    route: '/live-data/btc-stats', status: 'live',
    providers: [{ name: 'mempool.space', host: 'mempool.space', url: 'https://mempool.space/docs/api', role: 'primary', auth: 'none' }, { name: 'blockchain.info', host: 'blockchain.info', role: 'fallback', auth: 'none' }],
  },
  {
    id: 'reserves', surface: 'Stablecoin reserves / collateralization', module: 'crypto',
    route: '/live-data/reserves', status: 'live', providers: [DEFILLAMA('stablecoins.llama.fi')],
    notes: 'Supply is live; composition breakdown is approximate / derived from chain distribution, not issuer attestation.',
  },
  {
    id: 'alerts', surface: 'Alerts (depegs, large moves)', module: 'crypto',
    route: '/live-data/alerts', status: 'derived', providers: [COINGECKO],
    notes: 'Generated from live price/peg movement thresholds, not a stored backend.',
  },
  {
    // Added 2026-10-12 (T-424). The route reaches CoinGecko through coingeckoBase(), so no
    // CoinGecko URL appears in its source, and it sits one folder down, where the drift check
    // (scripts/gen-data-sources.ts --verify) does not look. So it had no entry, and the signal
    // block it feeds had no provenance line of its own.
    id: 'pump-report-metrics', surface: 'Pump Report price and volume signal (coin tab)', module: 'crypto',
    route: '/live-data/pump-report/metrics', status: 'derived',
    providers: [
      { name: 'Finance Now pump heuristic (computeSignal in the route)', role: 'derived', auth: 'none' },
      COINGECKO,
    ],
    cadence: '2 min client poll · 120s revalidate',
    notes: 'A 0–10 signal and a collapse-risk grade worked out from CoinGecko’s 24h price change, volume and market cap, for the fixed list of coins in the route. Kept outside D64’s risk-ratings switch under D70. The Pump Report’s AI investigation and chat are separate routes and not part of this entry.',
  },
  {
    id: 'network-fees', surface: `Network / gas fees (${Object.keys(NETWORK_GAS).length} chains)`, module: 'crypto',
    route: '/live-data/network-fees', status: 'partial',
    providers: [
      { name: 'mempool.space', host: 'mempool.space', role: 'primary', auth: 'none' },
      { name: 'PublicNode (eth_gasPrice)', host: 'publicnode.com', url: 'https://www.publicnode.com/', role: 'primary', auth: 'none' },
      COINGECKO,
    ],
    staticData: ['lib/data/networkFees.ts (gas limits + fallback amounts)'],
    notes: 'Live: Bitcoin (mempool.space sat/vByte) and the four EVM L1s — Ethereum, BNB Chain, Polygon, Avalanche — via keyless eth_gasPrice, priced at an assumed 65k-gas token transfer (live PRICE × assumed LIMIT, same shape as BTC’s live rate × assumed 250 vBytes). Arbitrum/Optimism/Base are deliberately NOT live: on OP-stack chains the L1 data fee usually dominates and eth_gasPrice reports only L2 execution, so a live-looking number would understate the true cost — they stay honest estimates. The remaining chains are a static gas amount × live token price, labeled `estimate` per network.',
  },
  {
    id: 'withdraw-fees', surface: 'Live exchange withdrawal fees (Transfer Fee Calculator overlay)', module: 'crypto',
    route: '/live-data/withdraw-fees', status: 'partial',
    providers: [
      { name: 'KuCoin', host: 'api.kucoin.com', url: 'https://www.kucoin.com/docs', role: 'primary', auth: 'none' },
      { name: 'HTX', host: 'api.huobi.pro', url: 'https://huobiapi.github.io/docs/spot/v1/en/', role: 'primary', auth: 'none' },
      { name: 'LBank', host: 'api.lbkex.com', url: 'https://www.lbank.com/support/articles/21436496711705', role: 'primary', auth: 'none' },
      { name: 'Bitfinex', host: 'api-pub.bitfinex.com', url: 'https://docs.bitfinex.com/reference/rest-public-conf', role: 'primary', auth: 'none' },
    ],
    cadence: '15m revalidate', staticData: ['lib/data/transferFees.ts (the table being overlaid)'],
    notes: 'Keyless public endpoints only (RP-5: no exchange API-key custody). Overlay-only — live rows update fees on routes the curated table already carries, never add routes. Rows are labeled live per-hop; the exchanges without a feed stay static with the staleness banner. Owner probe 2026-08-21: KuCoin + HTX confirmed live; Bybit removed (its endpoint 403s — authenticated, not public). Batch 2 (Bitget, Poloniex, LBank, Bitfinex, XT.com) was added the same day and PROBED 2026-08-22: all five answered keyless with rows parsed (bitget 42, poloniex 31, lbank 51, bitfinex 14, xtcom 41 — 280 live rows with KuCoin+HTX, 123 matching a curated route). Every entry in WITHDRAW_FEE_SOURCES now carries probed: true. Poloniex removed 2026-09-15 on TERMS, not on a probe: its User Agreement §9 licenses the API "solely for the purposes of trading on Poloniex", so the overlay was never inside the grant — see sourceTerms.ts, where the host is now prohibited. Bitget removed 2026-10-17 on TERMS too (D129, T-407): its Terms of Use §1 list the United States among Prohibited Countries, the owner is US-resident, and the owner chose to stop calling it rather than rely on the reading that a no-account API call falls outside that clause; bitget.com is now prohibited and its table rows are checked by hand. XT.com removed the same day (D131): it publishes no terms document anyone could find and its site refuses service to the owner\'s region, so xt.com is now prohibited and its table rows are checked by hand. KuCoin stays (D130): its Article 17(5) US undertaking binds on registering an account, which the app never does; that is a recorded judgement, for counsel or KuCoin to confirm at launch. Also feeds withdrawal AVAILABILITY: a live-reported suspension blocks the route with attribution, while static rows are disclosed as assumed-open (availabilityExchangeIds is narrower than the live-fee source list — Bitfinex reports fees with no status field). Shared with /api/v1/transfer/routes via lib/server/withdrawFeeOverlay.ts.',
  },
  {
    id: 'staking-rates', surface: 'Staking APR/APY', module: 'crypto',
    route: '/live-data/staking-rates', status: 'partial',
    providers: [
      { name: 'DefiLlama Yields', host: 'yields.llama.fi', url: 'https://defillama.com/yields', role: 'aggregator', auth: 'none' },
      { name: 'Lido', host: 'eth-api.lido.fi', role: 'primary', auth: 'none' },
      { name: 'Rocket Pool', host: 'api.rocketpool.net', role: 'primary', auth: 'none' },
      { name: 'Marinade', host: 'api.marinade.finance', role: 'primary', auth: 'none' },
      { name: 'Jito', host: 'kobe.mainnet.jito.network', role: 'primary', auth: 'none' },
      { name: 'Injective LCD (chain inflation)', host: 'sentry.lcd.injective.network', url: 'https://docs.injective.network/infra/public-endpoints', role: 'primary', auth: 'none' },
    ],
    // Stride went 2026-10-14: winding down, liquid staking closed, endpoint gone.
    cadence: '20m client poll · 6 parallel upstreams', staticData: ['lib/data/stakingProviders.ts (provider terms, fallback APRs)'],
    notes: 'Liquid-staking/restaking protocols + native network rates are live (DefiLlama + protocol APIs + chain inflation). CeFi exchange rates are static estimates. Each rate carries sources[key] = "live" | "estimate".',
  },
  {
    id: 'staking-discovery', surface: 'Staking / yield discovery', module: 'crypto',
    route: '/live-data/staking-discovery', status: 'live',
    providers: [DEFILLAMA('yields.llama.fi'), { name: 'Pendle', host: 'api-v2.pendle.finance', role: 'primary', auth: 'none' }, { name: 'Beefy', host: 'api.beefy.finance', role: 'primary', auth: 'none' }],
    // 3 upstreams since the Yearn rung was dropped (T-399, 2026-09-26), and the latency
    // is measured, not inherited: 0.6-1.6s on the owner's machine after the 6s per-fetch
    // budget landed. The old '~18s (4 upstreams)' predated both.
    cadence: 'on demand · under 2s (3 upstreams)',
  },

  {
    id: 'chart', surface: 'Crypto price chart (legacy, internal)', module: 'crypto',
    route: '/live-data/chart', status: 'derived', providers: [COINGECKO],
    notes: 'Synthesises zero-range OHLC from a price-only series (marked synthetic:true). No app consumers — /live-data/ohlcv provides real candles.',
  },

  // ── CRYPTO — news / social / video ─────────────────────────────────────────
  {
    id: 'news', surface: 'Crypto news + sentiment', module: 'crypto',
    route: '/live-data/news', status: 'live',
    // Hosts named one by one since T-433 (2026-10-13): "GNews / NewsAPI" and "RSS feeds" had no
    // host, which exempted this entry from the drift check and kept newsapi.org and gnews.io
    // out of the terms registry.
    providers: [
      { name: 'CryptoPanic', host: 'cryptopanic.com', role: 'primary', auth: 'key' },
      { name: 'Messari', host: 'data.messari.io', role: 'primary', auth: 'key' },
      { name: 'CoinDesk RSS', host: 'www.coindesk.com', role: 'primary', auth: 'none' },
      { name: 'Cointelegraph RSS', host: 'cointelegraph.com', role: 'primary', auth: 'none' },
      { name: 'Decrypt RSS', host: 'decrypt.co', role: 'primary', auth: 'none' },
      { name: 'Bitcoin Magazine RSS', host: 'bitcoinmagazine.com', role: 'primary', auth: 'none' },
      { name: 'NewsAPI', host: 'newsapi.org', url: 'https://newsapi.org/docs', role: 'fallback', auth: 'key' },
      { name: 'GNews', host: 'gnews.io', url: 'https://gnews.io/docs', role: 'fallback', auth: 'key' },
      { name: 'Feeds added on the Integrations page (terms checked when saved)', role: 'primary', auth: 'none' },
    ],
    cadence: '1m', notes: 'Multi-provider RSS/JSON merge. Sentiment/category are heuristic classifiers (labeled derived).',
  },
  {
    id: 'social', surface: 'Crypto social sentiment', module: 'crypto',
    route: '/live-data/social', status: 'partial',
    providers: [{ name: 'Reddit (Atom/RSS)', host: 'www.reddit.com', role: 'primary', auth: 'none' }, { name: 'Santiment', host: 'api.santiment.net', role: 'primary', auth: 'key' }, { name: 'LunarCrush', host: 'lunarcrush.com', role: 'fallback', auth: 'key' }],
    notes: 'What is live vs derived, since the row said only "partial": Reddit POST CONTENT is live — title, body, author, permalink and timestamp come straight off the Atom feed — as are the SOCIAL VOLUME/MENTION COUNTS from Santiment (mentionsCount) and LunarCrush (social_volume_24h, galaxy_score), and both of those are KEY-GATED, so without a key those signals are absent, not zero. EVERY SENTIMENT LABEL is derived, and the three are derived DIFFERENTLY — this note used to call all of them “a keyword classifier over the post text”, which is true only of Reddit and quietly vouched for the other two. Reddit’s label is two regexes over the post’s own text; LunarCrush’s is a threshold on galaxy score (≥60 positive, ≤35 negative) and NOT the provider’s own `sentiment` field, which the route does receive and print in the body line but never classifies on; Santiment’s is hardcoded neutral on every point. The per-asset sentimentScore aggregates those labels, so it is derived twice over. The Reddit score/upvote figure is neither live nor derived — Reddit’s Atom feed carries no score or upvote ratio at all, so the route sets a literal 0 as its “no score available” sentinel and leaves upvoteRatio undefined; both pages then render those badges only when present, so nothing displays rather than a fake zero. Reddit itself is doubly constrained: its JSON API 403s server-side, the .rss feeds 429 aggressively, and since the 2026-08-29 terms review its robots.txt disallows this app’s agent, so the route checks robotsPermits and skips reddit.com unless REDDIT_CLIENT_ID is set.',
  },
  {
    id: 'videos', surface: 'Videos / video search', module: 'crypto',
    route: '/live-data/videos', covers: ['video-search', 'video-analyze'], status: 'key-gated',
    providers: [{ name: 'YouTube Data API', host: 'www.googleapis.com', url: 'https://developers.google.com/youtube/v3', role: 'primary', auth: 'key' }, { name: 'YouTube RSS', host: 'www.youtube.com', role: 'fallback', auth: 'none' }],
    notes: 'RSS video list works keyless; search/analyze report configured:false without a key rather than fabricating.',
  },

  // ── CRYPTO — portfolio / wallets ───────────────────────────────────────────
  {
    id: 'portfolio-prices', surface: 'Portfolio prices', module: 'crypto',
    route: '/live-data/portfolio-prices', status: 'live',
    providers: [COINGECKO, DEFILLAMA('coins.llama.fi')], cadence: 'on demand',
  },
  {
    id: 'portfolio-history', surface: 'Portfolio history', module: 'crypto',
    route: '/live-data/portfolio-history', status: 'live', providers: [COINGECKO],
    notes: 'Requires ids + date; returns HTTP 400 on missing/invalid params.',
  },
  {
    id: 'wallet', surface: 'On-chain wallet balances (BTC/ETH/SOL/TRON/XRP + EVM)', module: 'crypto',
    route: '/live-data/wallet/*', status: 'live',
    // One provider per operator, so sourceTerms.test.ts walks every host (T-432). Until
    // 2026-10-13 this was a single hostless "Public explorers + JSON-RPC ladders", which
    // exempted the entry from the drift check and kept thirteen hosts out of the terms
    // registry; the drift check now also reads the nested wallet/* route folders.
    providers: [
      { name: 'Blockstream Esplora (Bitcoin)', host: 'blockstream.info', url: 'https://github.com/Blockstream/esplora/blob/master/API.md', role: 'primary', auth: 'none' },
      { name: 'Solana public RPC', host: 'api.mainnet-beta.solana.com', url: 'https://solana.com/docs/references/clusters', role: 'primary', auth: 'none' },
      { name: 'Tronscan API (TRON)', host: 'apilist.tronscanapi.com', url: 'https://docs.tronscan.org/en/api/api-keys', role: 'primary', auth: 'key' },
      { name: 'Ripple public XRP Ledger server', host: 's1.ripple.com', url: 'https://xrpl.org/docs/tutorials/public-servers', role: 'primary', auth: 'none' },
      { name: 'PublicNode (first rung on every EVM chain)', host: 'publicnode.com', url: 'https://www.publicnode.com/', role: 'primary', auth: 'none' },
      { name: 'dRPC (Ethereum)', host: 'eth.drpc.org', role: 'fallback', auth: 'none' },
      { name: 'Automata 1RPC (Polygon)', host: '1rpc.io', role: 'fallback', auth: 'none' },
      { name: 'polygon-rpc.com (Polygon)', host: 'polygon-rpc.com', role: 'fallback', auth: 'none' },
      { name: 'BNB Chain public RPC', host: 'bsc-dataseed.binance.org', url: 'https://docs.bnbchain.org/bnb-smart-chain/developers/json_rpc/json-rpc-endpoint/', role: 'fallback', auth: 'none' },
      { name: 'Avalanche public API', host: 'api.avax.network', role: 'fallback', auth: 'none' },
      { name: 'Arbitrum One public RPC', host: 'arb1.arbitrum.io', url: 'https://docs.arbitrum.io/arbitrum-essentials/reference/node-providers', role: 'fallback', auth: 'none' },
      { name: 'Base public RPC', host: 'mainnet.base.org', role: 'fallback', auth: 'none' },
      { name: 'OP Mainnet public RPC', host: 'mainnet.optimism.io', url: 'https://docs.optimism.io/app-developers/reference/rpc-providers', role: 'fallback', auth: 'none' },
    ],
    notes: 'Bitcoin, Solana and XRP each read one keyless endpoint. TRON reads Tronscan only with a Tronscan API key (TRONSCAN_API_KEY): its terms require an account and its API rate-limits keyless requests, so without a key the route says so and calls nothing (D105). The EVM chains walk a ladder, PublicNode first and then that chain’s other public endpoints in order, and report the endpoint that answered in `rpc`. Most of these operators offer their public endpoints for development and light use and say to move to your own node or a paid provider for production: personal use before launch (D96), and a launch step only if the Wallets page, hidden since 2026-08-22 and these routes’ only caller, returns. Each host’s terms reading is in sourceTerms.ts.',
  },

  // ── EQUITIES ───────────────────────────────────────────────────────────────
  {
    id: 'security-quotes', surface: 'Stock / ETF / fund quotes', module: 'equities',
    route: '/live-data/security-quotes', status: 'key-gated',
    providers: [
      { name: 'FMP', host: 'financialmodelingprep.com', url: 'https://site.financialmodelingprep.com/developer/docs', role: 'primary', auth: 'key' },
      // Named one by one since T-433 (2026-10-13). As a single hostless "Finnhub / Twelve Data
      // / Tiingo / Alpha Vantage" they never reached sourceTerms.test.ts, and finnhub.io was
      // named by no entry at all.
      { name: 'Finnhub', host: 'finnhub.io', url: 'https://finnhub.io/docs/api', role: 'fallback', auth: 'key' },
      { name: 'Twelve Data', host: 'api.twelvedata.com', url: 'https://twelvedata.com/docs', role: 'fallback', auth: 'key' },
      { ...TIINGO, role: 'fallback' },
      { name: 'Alpha Vantage', host: 'www.alphavantage.co', url: 'https://www.alphavantage.co/documentation/', role: 'fallback', auth: 'key' },
      { name: 'Catalog reference prices', role: 'fallback', auth: 'none' },
    ],
    staticData: ['lib/data/equityCatalog.ts', 'lib/data/fundCatalog.ts'],
    notes: 'Registry-driven provider ladder (Integrations page). EVERY live rung needs an API key since the keyless one was withdrawn on terms grounds (2026-08-06) — with no key, funds fall to catalog reference prices behind an amber `ref` tag, and stocks (since D170, 2026-10-25) and macro instruments show a dash.',
  },
  {
    id: 'security-ohlcv', surface: 'Stock OHLCV / TA / backtests', module: 'equities',
    route: '/live-data/security-ohlcv', status: 'key-gated',
    providers: [TIINGO, FMP],
    notes: 'Both rungs are keyed. Without one the route returns source:"none" and the TA, backtest and candlestick surfaces show their no-live-source state rather than synthetic candles.',
  },
  {
    id: 'security-returns', surface: 'Trailing returns (1M to 5Y)', module: 'equities',
    route: '/live-data/security-returns', status: 'key-gated', providers: [TIINGO, FMP],
    notes: 'One request per symbol now (the batched source was withdrawn), so the route serves up to 60 named symbols and REFUSES whole-universe requests rather than silently truncating. Screening and sorting funds by trailing return is off as a result; the Returns columns are still live for the visible page. FMP backs Tiingo up per symbol since T-470 (D242), on the dividend-adjusted reader so the basis matches — fallback traffic only (free tier: 250 calls a day), and on free FMP keys it serves stocks while most funds answered 402 (measured 2026-09-18), so funds largely still rest on Tiingo.',
  },
  {
    id: 'market-news', surface: 'Stock market news', module: 'equities',
    route: '/live-data/market-news', status: 'partial',
    providers: [
      { name: 'CNBC RSS', host: 'search.cnbc.com', role: 'primary', auth: 'none' },
      { name: 'Marketaux (company news, keyed)', host: 'api.marketaux.com', url: 'https://www.marketaux.com/documentation', role: 'primary', auth: 'key' },
    ],
    notes: 'Since 2026-10-07 (T-430), with a Marketaux key, a stock page’s company news also asks Marketaux for that ticker’s articles (headline, snippet and link, credited to each article’s own publisher), cached six hours to stay inside the free plan’s 100 requests a day; the general Market News page does not spend requests on it. Marketaux’s terms allow personal, non-commercial use and need its written approval for a public app (lib/server/sourceTerms.ts). ONE general market wire. Two feeds have now gone on terms grounds, not availability: Yahoo’s per-ticker RSS (2026-08-06) and MarketWatch (2026-09-20 — Dow Jones ToU §9.4.1 bars automated ingestion "whether directly or through an intermediary" without prior written consent). Symbol news is CNBC filtered to articles that actually name the company, and an empty result is the honest answer when they haven’t covered it. ⚠ This surface is now single-sourced: losing CNBC would empty it rather than thin it.',
  },
  {
    id: 'stock-social', surface: 'Stock social sentiment', module: 'equities',
    route: '/live-data/stock-social', status: 'partial',
    providers: [{ name: 'StockTwits', host: 'api.stocktwits.com', role: 'primary', auth: 'none' }, { name: 'Reddit (Atom/RSS)', host: 'www.reddit.com', role: 'primary', auth: 'none' }],
    notes: 'Reddit 403s from datacenter IPs without OAuth — expect StockTwits-heavy results server-side. Budget allocated round-robin so one active source still fills the limit.',
  },
  {
    id: 'sec-filings', surface: 'SEC filings (10-K/10-Q/8-K)', module: 'equities',
    route: '/live-data/sec-filings', status: 'live', providers: [SEC_EDGAR, { name: 'SEC archives', host: 'www.sec.gov', role: 'primary', auth: 'none' }],
  },
  {
    id: 'company-facts', surface: 'Company fundamentals / ratios', module: 'equities',
    route: '/live-data/company-facts', status: 'live', providers: [{ ...SEC_EDGAR, name: 'SEC EDGAR XBRL' }],
    notes: 'AAPL rev/net-margin sanity-checked against reported figures. Since T-461 (2026-11-11) it also gives the last eight quarters from the same file, the fourth quarter worked out as the full year less the first nine months; the audit checks AAPL’s.',
  },
  {
    id: 'company-profile', surface: 'Company profile', module: 'equities',
    route: '/live-data/company-profile', status: 'live',
    providers: [SEC_EDGAR, { name: 'Wikipedia', host: 'en.wikipedia.org', role: 'fallback', auth: 'none' }],
  },
  {
    id: 'stock-holders', surface: 'Who holds a stock (institutions + funds)', module: 'equities',
    route: '/live-data/stock-holders', status: 'live',
    providers: [
      { name: 'SEC Form 13F data set', host: 'www.sec.gov', url: 'https://www.sec.gov/data-research/sec-markets-data/form-13f-data-sets', role: 'primary', auth: 'none' },
      { ...SEC_EDGAR, name: 'SEC N-PORT filings (catalog funds)', host: 'www.sec.gov' },
    ],
    staticData: ['stockHolders.generated.json'],
    notes: 'Built offline by `npm run holders:build` over every NYSE & Nasdaq common stock on the SEC exchange list — the search’s own T-450 universe (T-471; widened same day, D244): institutional totals from the quarterly 13F structured data set, fund rows from each catalog fund’s newest N-PORT filing, joined on CUSIPs derived under scripts/lib/stockCusips.ts’ independent-filer rules (two fund families, or enough 13F filers naming the company) and pinned in the generated file. Since 2026-11-25 (T-472, D245) the build reads TWO quarterly sets — the newest and the one before (isPriorQuarter refuses anything else) — and each stock carries its quarter-over-quarter change: prior totals and the largest increases, reductions, new stakes and exits, withheld on D170’s split band and marked “not in the prior quarter” for a CUSIP absent from it. The route fetches nothing at request time. Treasury/outstanding share figures come from /live-data/company-facts, not this route.',
  },
  {
    id: 'stock-universe', surface: 'Stock Registry universe', module: 'equities',
    route: '/live-data/stock-universe', status: 'partial',
    providers: [{ name: 'FMP company-screener', host: 'financialmodelingprep.com', role: 'primary', auth: 'paid' }, { name: 'Curated catalog', role: 'fallback', auth: 'none' }, { ...SEC_EDGAR, name: 'SEC XBRL frames (P/E backfill)', role: 'aggregator' }, { ...SEC_EDGAR, name: 'SEC company tickers & exchanges (the wider list)', host: 'www.sec.gov', url: 'https://www.sec.gov/search-filings/edgar-application-programming-interfaces', role: 'primary' }],
    staticData: ['lib/data/equityCatalog.ts (~79 names)'],
    notes: 'FMP screener is PAID-only; without a key the registry’s main list falls back to ~79 curated names. Since 2026-11-07 (T-450, D205) the registry also has “Every NYSE & Nasdaq stock”: every NYSE and Nasdaq common stock in the SEC’s company_tickers_exchange.json, keyless, which also lets search and a stock page find any listed stock with no FMP key. It has no sector outside the 79, and price-based screens are refused over it (only the 50 rows on screen have a quote). On every path the route serves each company’s SEC per-share figures (D167) and cover-page share count (D170) from the SEC’s XBRL frames, and no price: pages work out P/E, yield and market cap against live quotes.',
  },
  {
    id: 'stock-outliers', surface: 'Equity screener / outliers', module: 'equities',
    route: '/live-data/stock-outliers', status: 'partial',
    providers: [{ name: 'Derived from stock-universe', role: 'derived', auth: 'none' }],
    notes: 'Sector z-scores over whatever universe stock-universe returns, with P/E and yield worked out against a live quote for every stock (D170); a stock with no quote is left out and counted. Inherits the universe’s narrowness on the catalog fallback.',
  },
  {
    id: 'ipo-calendar', surface: 'IPO calendar', module: 'equities',
    route: '/live-data/ipo-calendar', status: 'key-gated',
    providers: [{ name: 'Alpha Vantage', host: 'www.alphavantage.co', url: 'https://www.alphavantage.co/documentation/', role: 'primary', auth: 'key' }],
    notes: 'IPO_CALENDAR is on Alpha Vantage’s free tier — the only free source publishing forward listing DATES (SEC S-1 filings show intent, not timing). Reports configured:false without a key. Its 25 requests/day is a terms CONDITION, so the route caches 6h. Price ranges arrive as 0 when the issuer has not set one and are rendered as “not set”, never $0.',
  },
  {
    id: 'market-calendar', surface: 'Market calendar (earnings / econ / FOMC)', module: 'equities',
    route: '/live-data/market-calendar', status: 'key-gated',
    providers: [
      { name: 'FMP', host: 'financialmodelingprep.com', role: 'primary', auth: 'key' },
      // T-458 (D213): earnings for companies FMP does not list, and for all of them when FMP is gone.
      // One request a day, its whole three-month list.
      { name: 'Alpha Vantage', host: 'www.alphavantage.co', url: 'https://www.alphavantage.co/documentation/#earnings-calendar', role: 'fallback', auth: 'key' },
      // Not fetched: the host is named so the source-terms test holds the Board's reuse terms
      // to the same check as every other source. The dates are a hand-copied table.
      { name: 'Federal Reserve Board', host: 'www.federalreserve.gov', url: 'https://www.federalreserve.gov/monetarypolicy/fomccalendars.htm', role: 'primary', auth: 'none' },
      // Not fetched either (T-456 d): CPI and jobs-report dates from BLS, GDP and PCE dates from BEA,
      // copied by hand into lib/data/releaseCalendar.ts.
      { name: 'U.S. Bureau of Labor Statistics', host: 'www.bls.gov', url: 'https://www.bls.gov/schedule/news_release/cpi.htm', role: 'primary', auth: 'none' },
      { name: 'U.S. Bureau of Economic Analysis', host: 'www.bea.gov', url: 'https://www.bea.gov/news/schedule/full', role: 'primary', auth: 'none' },
    ],
    staticData: [
      'lib/data/fomcCalendar.ts (FOMC meeting dates, copied from the Board’s calendar; 90-day review clock)',
      'lib/data/releaseCalendar.ts (CPI, jobs report, GDP and PCE release dates, copied from the BLS and BEA schedules; 90-day review clock)',
    ],
    notes: 'Earnings need a free FMP key or a free Alpha Vantage key: FMP first, and Alpha Vantage’s earnings calendar (one request a day, three months ahead) fills in companies FMP does not list, or all of them without FMP (T-458). Other US economic releases need a paid FMP plan, except the CPI, jobs-report, GDP and PCE dates, which are keyless and not fetched: a dated table copied from the BLS and BEA schedules (both public domain; each asks to be cited), shown on every plan like the FOMC rows (T-456). FOMC meeting dates are KEYLESS and NOT FETCHED: a dated table copied by hand from the Federal Reserve Board’s calendar (public domain; the Board asks to be cited), returned on every plan — including with no FMP key, where the route still reports configured:false — and never counted against the 40-row FMP cap, which keeps high-impact rows first. `ok` counts keyed rows only (earnings and FMP economic releases), so dead keyed legs still read ok:false.',
  },
  {
    id: 'earnings-dates', surface: 'Next earnings date (stock pages, watchlists)', module: 'equities',
    route: '/live-data/earnings-dates', status: 'key-gated',
    providers: [
      { name: 'FMP', host: 'financialmodelingprep.com', role: 'primary', auth: 'key' },
      { name: 'Alpha Vantage', host: 'www.alphavantage.co', url: 'https://www.alphavantage.co/documentation/#earnings-calendar', role: 'fallback', auth: 'key' },
    ],
    notes: 'T-458 (D213): each stock’s next expected report in the next 90 days, from the same two-source list as the Market Calendar (lib/server/earningsCalendar.ts). FMP’s dates stand where FMP lists a company; Alpha Vantage’s fill in the rest. Alpha Vantage’s whole list is one request a day, so asking about more stocks costs nothing more. Every date is labelled expected.',
  },

  // ── FUNDS ──────────────────────────────────────────────────────────────────
  {
    id: 'fund-universe', surface: 'Fund universe', module: 'funds',
    route: '/live-data/fund-universe', status: 'live',
    providers: [{ ...SEC_EDGAR, name: 'SEC', host: 'www.sec.gov' }, { name: 'NASDAQ Trader', host: 'www.nasdaqtrader.com', role: 'primary', auth: 'none' }],
    cadence: 'daily-cached',
    staticData: ['lib/data/fundFacts.generated.json (SEC N-PORT net assets and filing trust for ~25,000 fund tickers, built by scripts/build-fund-facts.mjs; 120-day review clock in lib/data/fundNetAssets.ts). Filled on symbol lookups and searches for funds outside the catalog (T-449 c)'],
    notes: 'Discovered funds ship as compact {symbol,name} rows (2026-07-30, audit follow-up F3). PAGINATION WAS CONSIDERED AND REJECTED in item 11, not deferred: the registry screens client-side, so a page-at-a-time API would filter as though it had seen the whole universe when it had seen fifty rows. The earlier ~11s / 14MB figure predates the compact shape and is not a current measurement — payload re-measured on the owner’s machine 2026-09-19: 2,274,590 bytes (2.27 MB), carrying 29,009 discovered funds (5,593 ETFs + 23,416 mutual funds).',
  },
  {
    id: 'fund-holdings', surface: 'ETF / fund holdings', module: 'funds',
    route: '/live-data/fund-holdings', status: 'live',
    providers: [{ ...SEC_EDGAR, name: 'SEC N-PORT' }, { name: 'FMP', host: 'financialmodelingprep.com', role: 'fallback', auth: 'key' }, { name: 'Catalog', role: 'fallback', auth: 'none' }],
    notes: 'N-PORT is keyless and authoritative, and holdings are unaffected by the Yahoo removal. Two side panels are: SECTOR WEIGHTS now need an FMP key (N-PORT carries no GICS classification), and the stock/bond/cash ASSET MIX is DERIVED FROM N-PORT’s assetCat field (NT9) rather than having no source — the earlier "no source at all" note was overtaken by that work. It is therefore keyless and unaffected by the Yahoo removal, but absent for filers that publish no N-PORT (UITs such as SPY), where the section correctly does not render. UITs (e.g. SPY) file no N-PORT and correctly fall back to indicative top holdings.',
  },
  {
    id: 'fund-prospectus', surface: 'Fund prospectus link', module: 'funds',
    route: '/live-data/fund-prospectus', status: 'live',
    providers: [{ ...SEC_EDGAR, name: 'SEC EDGAR (497K / 485BPOS)', host: 'www.sec.gov' }],
    cadence: '24h cache',
    notes: 'T-420 item 2 (D92). The summary prospectus filed with the share class’s latest annual 485BPOS, else that 485BPOS; looked up by class, since a series lists one 497K per share class. Trusts outside the SEC’s mutual-fund map (SPY, GLD) file neither form and correctly get no link.',
  },
  {
    id: 'fund-returns', surface: 'Fund returns and money in and out (as filed)', module: 'funds',
    route: '/live-data/fund-returns', status: 'live',
    providers: [{ ...SEC_EDGAR, name: 'SEC N-PORT (Items B.5, B.6)', host: 'www.sec.gov' }],
    cadence: 'Filings are immutable (24h cache); a new one appears about 60 days after each quarter ends',
    notes: 'T-459 (D222, D223). Each share class’s monthly total returns and the whole fund’s money in and out, from the same NPORT-P filings the holdings come from. A 12-month return only where the last four quarters join up. Trusts that file no N-PORT (SPY, GLD) answer filer: false. Not read by the Fund Registry: every fund’s filing ends on a different month.',
  },
  {
    id: 'fund-holdings-history', surface: 'Holdings quarter-over-quarter diff', module: 'funds',
    route: '/live-data/fund-holdings-history', status: 'partial',
    providers: [{ ...SEC_EDGAR, name: 'SEC N-PORT' }, { name: 'FMP', host: 'financialmodelingprep.com', role: 'fallback', auth: 'key' }],
    notes: 'Works where an N-PORT series exists.',
  },

  // ── MACRO ──────────────────────────────────────────────────────────────────
  {
    id: 'fx-rates', surface: 'FX rates (official tier)', module: 'macro',
    route: '/live-data/fx-rates', status: 'live',
    providers: [{ name: 'ECB via Frankfurter', host: 'api.frankfurter.dev', url: 'https://frankfurter.dev', role: 'primary', auth: 'none' }],
    notes: 'ECB’s complete published set of ~30 reference currencies. The ECB’s own reuse terms are registered under ecb.europa.eu (read 2026-11-07, T-445); the Bank is not fetched directly, so it is not named here as a provider, which would count it as a second vendor in the coverage matrix.',
  },
  {
    id: 'fx-reference-pairs', surface: 'FX pairs at the ECB’s daily reference rate', module: 'macro',
    route: '/live-data/fx-reference-pairs', status: 'live',
    providers: [{ name: 'ECB via Frankfurter', host: 'api.frankfurter.dev', url: 'https://frankfurter.dev', role: 'primary', auth: 'none' }],
    cadence: '1h revalidate (the ECB publishes once a working day, around 16:00 CET)',
    notes: 'T-445 (D203). Every catalog pair but the Dollar Index at the ECB’s newest reference rate, with the change since its previous working day. A pair without the euro is worked out from the two euro rates of the same day, and the pages say so (an ECB condition on modified figures). The pages show a live quote first where the keyed ladder has one; this is what replaces the dash.',
  },
  {
    id: 'fx-pair-history', surface: 'FX pair history (ECB reference rates)', module: 'macro',
    route: '/live-data/fx-pair-history', status: 'live',
    providers: [{ name: 'ECB via Frankfurter', host: 'api.frankfurter.dev', url: 'https://frankfurter.dev', role: 'primary', auth: 'none' }],
    cadence: '1h revalidate (up to a year); 6h (5 and 10 years)',
    notes: 'T-445 (D203). One pair’s daily reference rate over 1 month to 10 years, each week’s last rate over a span longer than a year. Charts every pair page and feeds the Macro TA page and scanner as closing figures only.',
  },
  {
    id: 'fx-rates-extended', surface: 'FX rates (extended tier, +126)', module: 'macro',
    route: '/live-data/fx-rates-extended', status: 'live',
    providers: [{ name: 'currency-api (community)', host: 'cdn.jsdelivr.net', url: 'https://github.com/fawazahmed0/currency-api', role: 'primary', auth: 'none' }],
    notes: 'Community-sourced, not ECB — the UI shows a distinct disclosure and never blends the two tiers without attribution.',
  },
  {
    id: 'treasury-yield-curve', surface: 'Treasury par yield curve', module: 'macro',
    route: '/live-data/treasury-yield-curve', status: 'live',
    providers: [{ name: 'U.S. Treasury', host: 'home.treasury.gov', url: 'https://home.treasury.gov', role: 'primary', auth: 'none' }],
    cadence: '4h revalidate', notes: 'Official 13-maturity daily par curve (XML), and since T-446 the real (inflation-protected) par curve for expected inflation.',
  },
  {
    id: 'treasury-yield-history', surface: 'Treasury yield history and expected inflation', module: 'macro',
    route: '/live-data/treasury-yield-history', status: 'live',
    providers: [{ name: 'U.S. Treasury', host: 'home.treasury.gov', url: 'https://home.treasury.gov', role: 'primary', auth: 'none' }],
    cadence: '4h revalidate (current year); 1 day (earlier years)',
    notes: 'One maturity’s daily history from the official par curve, one file per calendar year, with the real yield and expected inflation (ordinary minus real yield, same day) at 5Y, 7Y, 10Y, 20Y and 30Y (T-446).',
  },
  {
    id: 'treasury-spread-history', surface: 'Treasury yield gaps over time (2s10s, 3m10y)', module: 'macro',
    route: '/live-data/treasury-spread-history', status: 'live',
    providers: [{ name: 'U.S. Treasury', host: 'home.treasury.gov', url: 'https://home.treasury.gov', role: 'primary', auth: 'none' }],
    cadence: '4h revalidate (current year); 1 day (earlier years)',
    notes: 'The 10-year minus 2-year and minus 3-month yields from the same yearly par curve files as the yield history, each stretch below zero dated from the daily readings, reading earlier years (up to ten) until each gap’s most recent stretch below zero is dated (T-464).',
  },
  {
    id: 'macro-news', surface: 'Macro news (commodities/bonds/FX)', module: 'macro',
    route: '/live-data/macro-news', status: 'live',
    providers: [
      { name: 'OilPrice RSS', host: 'oilprice.com', role: 'primary', auth: 'none' },
      { name: 'FXStreet RSS', host: 'www.fxstreet.com', role: 'primary', auth: 'none' },
      { name: 'CNBC RSS', host: 'search.cnbc.com', role: 'primary', auth: 'none' },
    ],
    // Until T-433 (2026-10-13) this was one hostless provider still naming "Dow Jones RSS",
    // whose MarketWatch feed went on terms on 2026-09-20, with a note counting 8 feeds.
    // Investing.com's three feeds went on terms on 2026-10-17 (D133, T-407).
    notes: 'Keyless RSS feeds from the publishers above, with a content-first pillar classifier. MarketWatch’s feed was removed on terms on 2026-09-20 (Dow Jones ToU §9.4.1), and Investing.com’s three on 2026-10-17 (its Limitations on Use (c), owner decision D133).',
  },
  {
    id: 'congress-bills', surface: 'Bills moving through Congress', module: 'macro',
    route: '/live-data/congress-bills', status: 'live',
    providers: [
      { name: 'Congress.gov RSS (Library of Congress)', host: 'www.congress.gov', url: 'https://www.congress.gov/rss', role: 'primary', auth: 'none' },
    ],
    cadence: '30m revalidate',
    notes: 'Congress.gov’s own public feeds (T-481, D250): bills presented to the President, bills on the House and Senate floor, and the week’s most-viewed bills. Bill events with links, not news articles — the news routes’ legislation tagging (T-480) is a separate, text-only classifier. Each bill links to its congress.gov page and every surface names Congress.gov.',
  },
  {
    id: 'economic-indicators', surface: 'Economic indicators (cycle page)', module: 'macro',
    route: '/live-data/economic-indicators', status: 'live',
    providers: [
      { name: 'U.S. Bureau of Labor Statistics', host: 'api.bls.gov', url: 'https://www.bls.gov/developers/', role: 'primary', auth: 'none' },
      { name: 'U.S. Bureau of Economic Analysis', host: 'apps.bea.gov', url: 'https://apps.bea.gov/API/signup/', role: 'primary', auth: 'key' },
      // Not fetched: the Fed's rate decisions are a hand-copied table
      // (lib/data/fedDecisions.ts), named so the Board's reuse terms stay under
      // the same check as every fetched source — the market-calendar pattern.
      { name: 'Federal Reserve Board', host: 'www.federalreserve.gov', url: 'https://www.federalreserve.gov/newsevents/pressreleases.htm', role: 'primary', auth: 'none' },
    ],
    staticData: [
      'lib/data/fedDecisions.ts (every scheduled FOMC outcome since 2022 + the March 2020 anchor, copied from the Board’s releases; 90-day review clock)',
      'lib/data/pastCycles.ts (named past periods with dated, sourced figures; yearly review clock)',
    ],
    cadence: '6h revalidate — the keyless BLS tier is 25 queries a day per IP, a terms condition (D253)',
    notes: 'T-485 (D253). The CPI index and the unemployment rate from the BLS Public Data API (keyless v1; a free registered BLS_API_KEY moves to v2 and 500 queries a day), real GDP growth from the BEA Data API (BEA_API_KEY, free registration, required for every BEA request). The 12-month inflation figure is worked out here from the CPI index, the BLS’s own headline convention; unemployment and GDP growth are shown as published. BLS asks API users to cite the retrieval date and carry its cannot-vouch statement; BEA requires its verbatim notice — both render on the cycle page. The three legs are independent (allSettled), so a spent BLS allowance leaves GDP and the hand-kept Fed table standing.',
  },
  {
    id: 'treasury-auctions', surface: 'Treasury auction results + upcoming auctions', module: 'macro',
    route: '/live-data/treasury-auctions', status: 'live',
    providers: [
      { name: 'TreasuryDirect securities Web API (Bureau of the Fiscal Service)', host: 'www.treasurydirect.gov', url: 'https://www.treasurydirect.gov/legal-information/developers/web-api-terms/', role: 'primary', auth: 'none' },
    ],
    cadence: '1h revalidate',
    notes: 'T-486 (D254). The TA_WS securities endpoints: recent auction results (high rate or yield, CUSIP, issue and maturity dates) and upcoming auctions by security type. Keyless under the Fiscal Service Web API terms, which ask that the source be named and content not be misrepresented; the Fiscal Service is cited wherever the figures show.',
  },
  {
    id: 'treasury-securities', surface: 'Outstanding individual Treasuries (CUSIP, coupon, maturity, last auction)', module: 'macro',
    route: '/live-data/treasury-securities', status: 'live',
    providers: [
      { name: 'TreasuryDirect securities Web API (Bureau of the Fiscal Service)', host: 'www.treasurydirect.gov', url: 'https://www.treasurydirect.gov/legal-information/developers/web-api-terms/', role: 'primary', auth: 'none' },
    ],
    cadence: '1h, memoized in the collector — the ~6 MB feed is past Next\u2019s 2 MB data-cache entry limit',
    notes: 'D258. The TA_WS search endpoint, maturities from today on: one record per auction, collapsed to one row per outstanding security whose figures are its latest completed auction\u2019s (a dated auction result, never today\u2019s market yield — the label travels with the number). Feeds the individual-Treasuries browser on Bond Ladders and the compact card on Bonds & Rates; same keyless source and citation condition as treasury-auctions.',
  },
  {
    id: 'bond-yields', surface: 'Bond index yields by type (effective yield + yield to worst)', module: 'macro',
    route: '/live-data/bond-yields', status: 'live',
    providers: [
      { name: 'FRED® API (ICE BofA bond indices)', host: 'api.stlouisfed.org', url: 'https://fred.stlouisfed.org/docs/api/terms_of_use.html', role: 'primary', auth: 'key' },
    ],
    cadence: '6h revalidate — the indices publish one reading a working day',
    notes: 'T-487 (D256). ICE BofA index effective yield and semi-annual yield to worst for investment-grade corporate (overall, AA, BBB, and six maturity buckets 1–3Y to 15+Y), high yield (overall, BB, B, CCC & lower) and emerging-market corporate bonds, from the FRED API behind a free registered FRED_API_KEY (env-only). Each figure is dated by its own observation. The FRED endorsement notice and the ICE copyright line render with the figures; ICE’s notes grant the data for internal use only, so the launch step is ICE Data Indices’ written approval or the card is dropped (sourceTerms entry; T-151). Municipal indices have no free series there — stated on the card; muni funds carry their own figures.',
  },
  {
    id: 'bond-ladder', surface: 'Bond ladder planner · savings bonds · CD rates', module: 'macro',
    route: '/macro/bond-ladder (page; reads treasury-yield-curve + treasury-auctions + the tables below)', status: 'live',
    providers: [
      // Not fetched: the savings-bond rates are page text under TreasuryDirect's general terms,
      // and the FDIC's national deposit rates are an HTML table over licensed inputs (S&P/SNL).
      // Both are hand-copied, dated tables — named so their reuse terms stay under the same
      // check as every fetched source, the market-calendar pattern.
      { name: 'TreasuryDirect savings-bond pages (I/EE rates, hand-copied)', host: 'www.treasurydirect.gov', url: 'https://www.treasurydirect.gov/savings-bonds/i-bonds/', role: 'primary', auth: 'none' },
      { name: 'FDIC National Rates and Rate Caps (CD rates, hand-copied)', host: 'www.fdic.gov', url: 'https://www.fdic.gov/national-rates-and-rate-caps', role: 'primary', auth: 'none' },
    ],
    staticData: [
      'lib/data/savingsBondRates.ts (current I/EE rates, period and purchase limits, copied from TreasuryDirect; clock fires before each 1 May / 1 Nov rate reset)',
      'lib/data/cdRates.ts (FDIC national average deposit rate per CD term, monthly publication, dated by its own as-of date; ~45-day clock)',
    ],
    cadence: 'hand-kept — savings-bond rates reset each 1 May / 1 Nov; FDIC rates publish the 3rd Monday monthly',
    notes: 'T-486 (D254). The ladder planner prices Treasury rungs off the official par curve and the latest auction yields, CD rungs off the FDIC monthly national average or a rate the user types from their own bank or broker, and maturity-ETF rungs off the fund catalog. Savings bonds are covered as facts (purchase-only, said on-page). No figure is fetched from these two hosts by software.',
  },
  {
    id: 'futures-curve', surface: 'Futures term structure (forward curve)', module: 'macro',
    route: '/live-data/futures-curve', status: 'unavailable',
    providers: [{ name: 'None — no reachable source quotes dated contract months', role: 'primary', auth: 'none' }],
    notes: 'Dated contract months (CLZ26.NYM style) priced through Yahoo’s v8 chart API, verified 9/9 across NYMEX/COMEX/CBOT by the P2-O1 audit (2026-08-05). Yahoo was withdrawn on terms grounds 2026-08-06 and nothing else the app can reach quotes a dated month — FMP/Tiingo/Finnhub/Twelve Data/Alpha Vantage carry continuous front-months at best, exchange settlement files are licensed. The route resolves the contract months and returns ok:false with the reason; the card states it on-page. Front-month prices are unaffected.',
  },
  {
    id: 'macro-quotes', surface: 'Commodity / FX / rate quotes + charts', module: 'macro',
    route: '/live-data/security-quotes · security-chart · security-ohlcv', status: 'key-gated',
    providers: [
      FMP,
      // Named one by one since 2026-10-14 (D113), as security-quotes' were under T-433. The single
      // hostless "Finnhub / Twelve Data / Alpha Vantage" named no host, and once the drift check
      // followed security-chart into lib/api/live/marketData.ts it found these fetched there.
      { name: 'Finnhub', host: 'finnhub.io', url: 'https://finnhub.io/docs/api', role: 'fallback', auth: 'key' },
      { name: 'Twelve Data', host: 'api.twelvedata.com', url: 'https://twelvedata.com/docs', role: 'fallback', auth: 'key' },
      { ...TIINGO, role: 'fallback' },
      { name: 'Alpha Vantage', host: 'www.alphavantage.co', url: 'https://www.alphavantage.co/documentation/', role: 'fallback', auth: 'key' },
    ],
    staticData: ['lib/data/commodityCatalog.ts', 'lib/data/currencyCatalog.ts', 'lib/data/ratesCatalog.ts'],
    notes: 'FUTURES and FX PAIRS still price through the equity quote/chart routes (no separate plumbing). The four YIELD INDICES no longer do: since D3 (2026-09-03) ^IRX/^FVX/^TNX/^TYX read the official treasury.gov par curve via lib/data/ratesFromCurve.ts — keyless, plain percent, published daily — after a probe found no free provider quotes them at all (FMP paywalls, Finnhub empty, Twelve Data 404, Alpha Vantage empty, Tiingo has no index space). ⚠ Of what remains, this is still the surface the Yahoo removal hit hardest: GC=F and EURUSD=X were quoted keylessly and are NOT covered by Tiingo, so coverage depends on the keyed provider you configure and is expected to be partial. Catalogs carry no reference prices, so anything unpriced renders an honest dash rather than a stale number. The FX converter and Treasury yield curve are keyless and unaffected.',
  },

  // ── SHARED / OTHER ─────────────────────────────────────────────────────────
  {
    id: 'headlines', surface: 'Headlines (cross-module landing feed)', module: 'shared',
    route: '/live-data/news + /live-data/market-news + /live-data/macro-news', status: 'live',
    providers: [{ name: 'Crypto, equity and macro news feeds (merged client-side)', role: 'aggregator', auth: 'none' }],
  },
  {
    id: 'watchlist', surface: 'Watchlist (cross-module live prices)', module: 'shared',
    route: '/live-data/portfolio-prices + /live-data/security-quotes', status: 'live',
    providers: [
      COINGECKO,
      { name: 'Equity quote ladder (FMP → Finnhub → Twelve Data → Tiingo → Alpha Vantage)', role: 'primary', auth: 'key' },
    ],
    notes: 'Prices split by instrument class: CoinGecko ids price through portfolio-prices, sec:-keyed stocks/funds/macro through the security-quotes ladder. Lists themselves are user data (Postgres), not a provider feed.',
  },
  {
    id: 'tracked-portfolios', surface: 'Tracked portfolios (trade history, FIFO gains)', module: 'shared',
    route: '/live-data/portfolio-prices + /live-data/security-quotes', status: 'derived',
    providers: [
      { name: 'Finance Now engine (lib/data/costBasis.ts)', role: 'derived', auth: 'none' },
      COINGECKO,
      { name: 'Equity quote ladder (FMP → Finnhub → Twelve Data → Tiingo → Alpha Vantage)', role: 'fallback', auth: 'key' },
    ],
    notes: 'Trades are user data (Postgres, /api/user/tracked-portfolios). Cost, average cost and realized gains are Finance Now’s own FIFO computation over those trades, not provider figures and not tax figures (D65). Live prices enter only for value and unrealized gain; a holding with no live price is left out of the totals, never valued at cost.',
  },
  {
    id: 'compare', surface: 'Compare (growth-of-100, window stats, correlation)', module: 'shared',
    route: '/live-data/security-chart + /live-data/chart', status: 'derived',
    providers: [
      TIINGO,
      FMP,
      COINGECKO,
      { name: 'Twelve Data', host: 'api.twelvedata.com', url: 'https://twelvedata.com/docs', role: 'fallback', auth: 'key' },
      { name: 'Finance Now computation (alignment, stats, correlation)', role: 'derived', auth: 'none' },
    ],
    notes: 'Price series are provider data (Tiingo, FMP or Twelve Data for stocks/funds — the third rung added 2026-09-18 to catch FMP’s 402s on ETFs and mutual funds; CoinGecko closes for crypto); the growth-of-100 normalization, window statistics, and correlation matrix are computed by Finance Now, not published figures. Comparing a stock against a macro instrument may now come back one-sided — the equity leg is keyed and the macro leg often uncovered since the Yahoo removal.',
  },
  {
    id: 'brief', surface: 'AI Daily Brief', module: 'shared',
    route: '/api/agents/research', status: 'derived',
    providers: [
      { name: 'Finance Now AI agent (LLM, BYOK)', role: 'derived', auth: 'key' },
      { name: 'Live-data routes (same feeds the UI reads)', role: 'aggregator', auth: 'none' },
    ],
    notes: 'AI-generated text grounded in the user’s holdings and the same /live-data routes the UI reads. This is Finance Now’s own computation — not a publisher’s analysis — and inherits the freshness of whatever feeds the agent’s tools returned.',
  },
  {
    id: 'options-score', surface: 'Trade Risk Scorer (options)', module: 'equities',
    route: '/api/v1/options/score', status: 'derived',
    providers: [
      { name: 'Finance Now risk engine (lib/risk/profiles/optionsTrade.ts)', role: 'derived', auth: 'none' },
      { name: 'User-entered option quotes (from their broker chain)', role: 'primary', auth: 'none' },
      FMP,
    ],
    cadence: 'on demand',
    notes: 'SWITCHED OFF 2026-10-04 (D64): the endpoint answers 503 and the page redirects, with every other risk rating, until the risk engine is rebuilt and reviewed. When on: every option-level figure is entered by the user — Finance Now carries NO options chain, because no source it may use publishes one (Cboe’s terms prohibit auto-extraction; Yahoo’s options endpoint required auth and Yahoo is now blocked outright on terms grounds). See docs/assessments/P2-O1-options-data.md. Only the underlying price is fetched, through the shared quote ladder, which is keyed. The score itself is this app’s computation, not any provider’s figure.',
  },
  {
    id: 'options-calculator', surface: 'Options Calculator (payoff, breakevens, Greeks)', module: 'equities',
    route: '/live-data/security-quotes (underlying price only)', status: 'derived',
    providers: [
      { name: 'Finance Now arithmetic (lib/options/payoff.ts, lib/options/greeks.ts)', role: 'derived', auth: 'none' },
      { name: 'User-entered strikes, premiums and volatility (from their broker chain)', role: 'primary', auth: 'none' },
      FMP,
    ],
    cadence: 'on demand',
    notes: 'Added 2026-10-07 (D93, T-420 item 4). Arithmetic only: payoff at expiry, maximum gain and loss, breakevens, and Black-Scholes Greeks from the volatility the user enters. No grade or score; the graded Trade Risk Scorer stays switched off (D64, D92). Finance Now carries no options chain (docs/assessments/P2-O1-options-data.md), so every option figure is typed in by the user. Only the underlying price is fetched, through the shared quote ladder, which is keyed.',
  },
  {
    id: 'coin-rating', surface: 'Measured-risk rating (coin pages)', module: 'crypto',
    route: '/live-data/coin-rating', status: 'derived',
    providers: [
      { name: 'Finance Now rating engine (lib/risk/assetRating.ts)', role: 'derived', auth: 'none' },
      COINGECKO,
    ],
    cadence: 'daily, from the previous day’s data',
    notes: 'HIDDEN until ASSET_PAGE_RATINGS_SHOWN is turned on (lib/risk/visibility.ts; T-420, D92): counsel’s confirmation, the owner’s holdings policy and the owner’s word come first. When on: a 1–7 class and its 0–100 score, worked out by Finance Now from CoinGecko’s daily chart (closes, volume across all exchanges, market cap), under the method published at /about/risk-ratings. The rating is Finance Now’s computation, not CoinGecko’s figure. Single-sourced on purpose: without CoinGecko’s volume and market cap no rating is possible (docs/architecture/risk-ratings-methodology.md §3).',
  },
  {
    id: 'stock-rating', surface: 'Measured-risk rating (stock pages)', module: 'equities',
    route: '/live-data/stock-rating', status: 'derived',
    providers: [
      { name: 'Finance Now rating engine (lib/risk/assetRating.ts)', role: 'derived', auth: 'none' },
      TIINGO,
      FMP,
      SEC_EDGAR,
    ],
    cadence: 'daily, from the previous day’s data',
    staticData: ['lib/data/equityCatalog.ts'],
    notes: 'HIDDEN until ASSET_PAGE_RATINGS_SHOWN is turned on (lib/risk/visibility.ts; T-420, D92). When on: a 1–7 class and its 0–100 score for the curated catalog’s stocks, worked out by Finance Now from daily candles (Tiingo, then FMP; keyed), SEC filings, and the catalog’s dated reference market cap, under the method published at /about/risk-ratings. Never cached across requests, under Tiingo’s Starter terms §1.6(a). With no Tiingo or FMP key no stock is rated.',
  },
  {
    id: 'portfolio-builder', surface: 'Portfolio Builder (allocations, drift, suitability)', module: 'shared',
    route: '/live-data/portfolio-prices + /live-data/security-quotes (drift monitoring)', status: 'derived',
    providers: [
      { name: 'Finance Now engine (lib/data/portfolioBuilder.ts)', role: 'derived', auth: 'none' },
      COINGECKO,
      { name: 'Equity quote ladder (FMP → Finnhub → Twelve Data → Tiingo → Alpha Vantage)', role: 'fallback', auth: 'key' },
    ],
    staticData: ['lib/data/portfolioBuilder.ts', 'lib/data/fundCatalog.ts'],
    notes: 'Allocations, bond ladders, diversification and suitability scores are Finance Now’s own computation (pure engine, vitest-tested) — not provider figures. Live prices enter only for drift-vs-actual monitoring; unpriced positions are excluded, never valued at cost.',
  },
  {
    id: 'config', surface: 'Integrations connectivity test', module: 'shared',
    route: '/live-data/config', status: 'derived',
    providers: [{ name: 'Every configured provider (crypto + equity + LLM)', role: 'aggregator', auth: 'key' }],
    notes: 'Not a data surface — it pings each provider from the Integrations page to report reachability/utilization.',
  },
]

// ─── Lookup helpers ──────────────────────────────────────────────────────────

const BY_ID = new Map(DATA_SOURCES.map(e => [e.id, e]))

/** Get the registry entry for a route/surface id (used by <SourceLine/>). */
export function getSource(id: string): DataSourceEntry | undefined {
  return BY_ID.get(id)
}

/**
 * The entry that owns a /live-data route, given the path a caller fetched
 * ("/live-data/pump-report/metrics?x=1"): the entry with that id, else the one that
 * covers it, else the one whose `route` names it. Undefined for anything else. The
 * agent tools use it to find the credits their answers carry (D101), and the credit
 * guard to check that every CoinGecko route has an owner naming CoinGecko.
 */
export function sourceForRoute(fetchedPath: string): DataSourceEntry | undefined {
  const m = fetchedPath.match(/^\/live-data\/([a-z0-9-]+(?:\/[a-z0-9-]+)*)/)
  if (!m) return undefined
  const route = m[1]
  const named = new RegExp(`/live-data/${route.replace(/[-/]/g, (c) => `\\${c}`)}(?![a-z0-9/-])`)
  return BY_ID.get(route)
    ?? DATA_SOURCES.find((e) => e.covers?.includes(route))
    ?? DATA_SOURCES.find((e) => named.test(e.route ?? ''))
}

/**
 * How a surface's provenance should READ, given its status.
 *
 * The distinction this exists to enforce: a derived value is Finance Now's own
 * computation, and rendering it as "Source: DefiLlama, CoinGecko" credits a
 * provider with a number they never published. A risk score, a correlation
 * matrix, a drift report and an AI brief are all things this app worked out —
 * from provider inputs, but not *from* a provider. The house policy
 * (docs/ROADMAP.md, "Label every data source on screen") requires derived
 * values be marked as our own computation, never as a provider's figure.
 *
 * So `derived` surfaces read "Computed by Finance Now from <inputs>", and
 * everything else reads "Source: <providers>".
 *
 * Pure and separately tested — the wording is the point of the feature, not an
 * implementation detail of one component.
 */
export interface SourceDescription {
  /** "Source:" or "Computed by Finance Now from" — the honest lead-in. */
  lead: string
  /** Provider names to list after the lead. Empty when there is nothing to name. */
  names: string[]
  /** True when this is our own computation rather than a provider's figure. */
  isDerived: boolean
}

/**
 * The attributions this surface is OBLIGED to display, deduplicated by text.
 *
 * Returned separately from `describeSource` because they answer different
 * questions: that one says where the number came from, this one lists what a
 * licence requires on screen regardless of how we phrase our own provenance.
 */
export function requiredAttributions(entry: DataSourceEntry): NonNullable<SourceProvider['attribution']>[] {
  const seen = new Set<string>()
  const out: NonNullable<SourceProvider['attribution']>[] = []
  for (const p of entry.providers) {
    if (!p.attribution || seen.has(p.attribution.text)) continue
    seen.add(p.attribution.text)
    out.push(p.attribution)
  }
  return out
}

/**
 * Credits read from a response body: the agent API's `attributions` (D100), the agent
 * routes' `credits` (D101). Anything not shaped like a credit is dropped, never shown.
 */
export function parseCredits(value: unknown): RequiredCredit[] {
  if (!Array.isArray(value)) return []
  return value.filter((c): c is RequiredCredit => {
    if (!c || typeof c !== 'object') return false
    const credit = c as RequiredCredit
    const license = credit.license as unknown
    return typeof credit.text === 'string'
      && (credit.href === undefined || typeof credit.href === 'string')
      && (license === undefined || (!!license && typeof license === 'object'
        && typeof (license as { text?: unknown }).text === 'string'
        && typeof (license as { href?: unknown }).href === 'string'))
  })
}

/** `into` plus the credits in `more` it does not already hold, matched by text. */
export function mergeCredits(into: readonly RequiredCredit[], more: readonly RequiredCredit[]): RequiredCredit[] {
  const seen = new Set(into.map((c) => c.text))
  return [...into, ...more.filter((c) => !seen.has(c.text) && seen.add(c.text))]
}

/**
 * A source's required attributions as one line of plain text, for a surface that cannot
 * render <SourceLine/>: a toast, a browser notification (T-424). Empty when no licence
 * behind the source asks for wording, and for an unknown id; the credit guard
 * (__tests__/coingeckoCredit.test.ts) checks that every id passed here resolves.
 */
export function attributionText(id: string): string {
  const entry = getSource(id)
  return entry ? requiredAttributions(entry).map((a) => a.text).join(' · ') : ''
}

export function describeSource(entry: DataSourceEntry): SourceDescription {
  if (entry.status !== 'derived') {
    return { lead: 'Source:', names: entry.providers.map((p) => p.name), isDerived: false }
  }
  // Drop the `role: 'derived'` rows — they name our own engine, which the
  // lead-in has already said. Listing "Finance Now engine (…)" after
  // "Computed by Finance Now from" would be saying it twice.
  const inputs = entry.providers.filter((p) => p.role !== 'derived').map((p) => p.name)
  return {
    lead: inputs.length > 0 ? 'Computed by Finance Now from' : 'Computed by Finance Now',
    names: inputs,
    isDerived: true,
  }
}

/** All entries for a module, in registry order. */
export function sourcesForModule(module: DataSourceEntry['module']): DataSourceEntry[] {
  return DATA_SOURCES.filter(e => e.module === module)
}

export const SOURCE_STATUS_META: Record<SourceStatus, { label: string; cls: string }> = {
  live:        { label: 'Live',          cls: 'text-emerald-300 border-emerald-500/30 bg-emerald-500/10' },
  partial:     { label: 'Partial',       cls: 'text-amber-300 border-amber-500/30 bg-amber-500/10' },
  'key-gated': { label: 'Key-gated',     cls: 'text-sky-300 border-sky-500/30 bg-sky-500/10' },
  derived:     { label: 'Derived',       cls: 'text-violet-300 border-violet-500/30 bg-violet-500/10' },
  unavailable: { label: 'Not available', cls: 'text-slate-400 border-slate-500/30 bg-slate-500/10' },
}

export const PROVIDER_AUTH_META: Record<ProviderAuth, { label: string; cls: string }> = {
  none: { label: 'Keyless', cls: 'text-emerald-400/80' },
  key:  { label: 'API key', cls: 'text-amber-400/80' },
  paid: { label: 'Paid',    cls: 'text-orange-400/80' },
}
