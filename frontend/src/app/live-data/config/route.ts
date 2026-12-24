import { NextRequest, NextResponse } from 'next/server'
import {
  getAllProviders,
  saveProviderConfig,
  addCustomProvider,
  removeCustomProvider,
  updateCustomProvider,
  providerConfigStatus,
  type CustomProviderDef,
} from '@/lib/api/live/providers'
import { guardSensitiveRoute } from '@/lib/server/apiGuard'
import { validatePublicHttpUrl } from '@/lib/server/urlSafety'
import { pinnedFetch } from '@/lib/server/pinnedFetch'
import { termsGatedFetch } from '@/lib/server/termsGatedFetch'
import { probeSiteTerms, type TermsProbeReport } from '@/lib/server/termsProbe'
import { describeThrottle } from '@/lib/server/coingeckoThrottle'
import { coingeckoBase } from '@/lib/api/live/coingecko'
import { EXTERNAL_FETCH_TIMEOUT_MS } from '@/lib/server/fetchBudget'
import { providerRefusal } from '@/lib/server/providerRefusal'
import { DEFAULT_ANTHROPIC_MODEL } from '@/lib/agents/prompts'

export const dynamic = 'force-dynamic'

// GET /live-data/config
export async function GET() {
  const providers = getAllProviders().map((p) => ({
    ...p,
    config: {
      ...p.config,
      hasKey: !!(p.config.apiKey),
      apiKey: undefined, // never send raw key to browser
    },
  }))
  // Whether saved keys are encrypted at rest, and why they cannot be read if not (T-437).
  return NextResponse.json({ providers, secrets: providerConfigStatus() })
}

// POST /live-data/config
export async function POST(req: NextRequest) {
  const denied = guardSensitiveRoute(req, 'provider-config', 30)
  if (denied) return denied

  // The store declines every write it cannot make safely (T-437) and never throws, because
  // data routes write through it too. Here a person pressed Save, so say why instead of
  // reporting a success that did not happen.
  const secrets = providerConfigStatus()
  if (secrets.error) {
    return NextResponse.json({ error: `Not saved. ${secrets.error}` }, { status: 409 })
  }

  const body = (await req.json()) as {
    providerId?: string
    action: 'save' | 'test' | 'toggle' | 'add-custom' | 'update-custom' | 'remove'
    apiKey?: string
    enabled?: boolean
    customDef?: Omit<CustomProviderDef, 'id'>
    /**
     * Set by the UI once the user has been shown the terms report and confirmed
     * they have read the site's terms. Only ever unblocks a `requiresAcknowledgement`
     * outcome — a `hardBlock` ignores it entirely.
     */
    termsAcknowledged?: boolean
  }

  const { providerId, action } = body

  /**
   * Terms gate for user-added sources.
   *
   * Returns a response to send when the source must not be saved (yet), or null
   * to proceed. Three outcomes, in order of how much they cost the user:
   *
   *  - hard block  → 403, no override. The registry says prohibited, or the
   *                  site's own robots.txt disallows the path. There is no
   *                  checkbox for this, deliberately.
   *  - needs ack   → 409 carrying the full report, so the UI can show what the
   *                  terms actually say and ask. Re-POST with termsAcknowledged.
   *  - clear       → null.
   *
   * Note the probe is skipped once acknowledged: it is a live outbound fetch of
   * someone else's site, and running it a second time to reach the same answer
   * is a request we do not need to make. The hard-block half is NOT skipped —
   * it re-runs from the registry, which is local and free.
   */
  async function gateSourceTerms(url: string): Promise<NextResponse | null> {
    const report: TermsProbeReport = await probeSiteTerms(url)
    if (report.hardBlock) {
      return NextResponse.json(
        { error: report.summary, termsReport: report, blockedBy: 'source-terms' },
        { status: 403 }
      )
    }
    if (report.requiresAcknowledgement && !body.termsAcknowledged) {
      return NextResponse.json(
        { error: report.summary, termsReport: report, needsAcknowledgement: true },
        { status: 409 }
      )
    }
    return null
  }

  // ── Update custom provider ─────────────────────────────────────────────────
  if (action === 'update-custom') {
    if (!providerId) return NextResponse.json({ error: 'providerId required' }, { status: 400 })
    const def = body.customDef
    if (!def || !def.name || !def.url || !def.category || !def.format) {
      return NextResponse.json({ error: 'name, url, category and format are required' }, { status: 400 })
    }
    const urlError = validatePublicHttpUrl(def.url)
    if (urlError) return NextResponse.json({ error: urlError }, { status: 400 })
    // Edits go through the same gate as adds — otherwise "add an approved feed,
    // then edit the URL" is a hole straight through the safeguard.
    const blocked = await gateSourceTerms(def.url)
    if (blocked) return blocked
    updateCustomProvider(providerId, def as Omit<CustomProviderDef, 'id' | 'isCustom'>)
    if (body.apiKey !== undefined) {
      saveProviderConfig(providerId, { apiKey: body.apiKey || undefined })
    }
    return NextResponse.json({ ok: true })
  }

  // ── Add custom provider ────────────────────────────────────────────────────
  if (action === 'add-custom') {
    const def = body.customDef
    if (!def || !def.name || !def.url || !def.category || !def.format) {
      return NextResponse.json({ error: 'name, url, category and format are required' }, { status: 400 })
    }
    const urlError = validatePublicHttpUrl(def.url)
    if (urlError) return NextResponse.json({ error: urlError }, { status: 400 })
    const blocked = await gateSourceTerms(def.url)
    if (blocked) return blocked
    const id = `custom-${Date.now()}`
    addCustomProvider({ ...def, id, isCustom: true } as CustomProviderDef)
    return NextResponse.json({ ok: true, id })
  }

  // ── Remove custom provider ─────────────────────────────────────────────────
  if (action === 'remove') {
    if (!providerId) return NextResponse.json({ error: 'providerId required' }, { status: 400 })
    removeCustomProvider(providerId)
    return NextResponse.json({ ok: true })
  }

  // All remaining actions require providerId
  if (!providerId) return NextResponse.json({ error: 'providerId required' }, { status: 400 })

  const all = getAllProviders()
  const provider = all.find((p) => p.id === providerId)
  if (!provider) return NextResponse.json({ error: 'Unknown provider' }, { status: 400 })

  // ── Toggle ────────────────────────────────────────────────────────────────
  if (action === 'toggle') {
    saveProviderConfig(providerId, { enabled: body.enabled ?? false })
    return NextResponse.json({ ok: true })
  }

  // ── Save key ──────────────────────────────────────────────────────────────
  if (action === 'save') {
    const update: Record<string, unknown> = {}
    if (body.apiKey !== undefined) update.apiKey = body.apiKey || undefined
    if (body.enabled !== undefined) update.enabled = body.enabled
    saveProviderConfig(providerId, update)
    return NextResponse.json({ ok: true })
  }

  // ── Test ──────────────────────────────────────────────────────────────────
  if (action === 'test') {
    const key = body.apiKey ?? provider.config.apiKey
    try {
      const result = await testProvider(provider, key)
      // "No test available" is a neutral outcome, NOT a provider failure —
      // recording it as 'error' would silently bench the provider (getNews/
      // SocialProviders exclude error-status providers from the data pipeline).
      const untestable = !result.ok && result.error === 'No test available for this provider'
      saveProviderConfig(providerId, {
        lastTested: new Date().toISOString(),
        lastStatus: result.ok ? 'active' : untestable ? undefined : 'error',
        lastError: result.ok || untestable ? undefined : result.error,
        ...(body.apiKey ? { apiKey: body.apiKey } : {}),
      })
      return NextResponse.json(result)
    } catch (e) {
      const msg = e instanceof Error ? e.message : 'Unknown error'
      saveProviderConfig(providerId, { lastTested: new Date().toISOString(), lastStatus: 'error', lastError: msg })
      return NextResponse.json({ ok: false, error: msg })
    }
  }

  return NextResponse.json({ error: 'Unknown action' }, { status: 400 })
}

// ─── Provider test functions ──────────────────────────────────────────────────

type TestResult = { ok: boolean; error?: string; detail?: string }

async function testProvider(provider: { id: string; isCustom?: boolean; url?: string }, key?: string): Promise<TestResult> {
  if ((provider as { isCustom?: boolean }).isCustom) {
    return testCustomProvider((provider as { url?: string }).url ?? '', key)
  }
  switch (provider.id) {
    case 'coingecko':     return testCoinGecko(key)
    case 'coinmarketcap': return testCoinMarketCap(key)
    case 'cryptopanic':   return testCryptoPanic(key)
    case 'messari':       return testMessari(key)
    case 'newsapi':       return testNewsAPI(key)
    case 'fmp':           return testFmp(key)
    case 'finnhub':       return testFinnhub(key)
    case 'twelve-data':   return testTwelveData(key)
    case 'tiingo':        return testTiingo(key)
    case 'alpha-vantage': return testAlphaVantage(key)
    case 'yt-bloomberg':      return testYouTubeChannel('UCIALMKvObZNtJ6AmdCLP7Lg', 'Bloomberg Television')
    case 'yt-cnbc':           return testYouTubeChannel('UCrp_UI8XtuYfpiqluWLD7Lw', 'CNBC Television')
    case 'yt-ft':             return testYouTubeChannel('UCoUxsWakJucWg46KW5RsvPw', 'Financial Times')
    case 'yt-wsj':            return testYouTubeChannel('UCK7tptUDHh-RYDsdxO1-5QQ', 'The Wall Street Journal')
    case 'yt-coin-bureau':    return testYouTubeChannel('UCqK_GSMbpiV8spgD3ZGloSw', 'Coin Bureau')
    case 'yt-bankless':       return testYouTubeChannel('UCAl9Ld79qaZxp9JzEOwd3aA', 'Bankless')
    case 'yt-benjamin-cowen': return testYouTubeChannel('UCRvqjQPSeaWn-uEx-w0XOIg', 'Benjamin Cowen')
    case 'yt-altcoin-daily':  return testYouTubeChannel('UCbLhGKVY-bJPcawebgtNfbw', 'Altcoin Daily')
    case 'yt-cnbc-intl':      return testYouTubeChannel('UCo7a6riBFJ3tkeHjvkXPn1g', 'CNBC International')
    case 'yt-reuters':        return testYouTubeChannel('UChqUTb7kYRX8-EiaN3XFrSQ', 'Reuters')
    case 'yt-economist':      return testYouTubeChannel('UC0p5jTq6Xx_DosDFxVXnWaQ', 'The Economist')
    case 'yt-unchained':      return testYouTubeChannel('UCWiiMnsnw5Isc2PP1to9nNw', 'Unchained')
    case 'yt-the-defiant':    return testYouTubeChannel('UCL0J4MLEdLP0-UyLu0hCktg', 'The Defiant')
    case 'yt-crypto-banter':  return testYouTubeChannel('UCN9Nj4tjXbVTLYWN0EKly_Q', 'Crypto Banter')
    case 'youtube-search':    return testYouTubeSearch(key)
    // 'marketwatch' / 'marketwatch-macro' liveness probes removed 2026-09-20 ON TERMS
    // (dowjones.io is `prohibited`). Probing a prohibited host is still fetching it.
    // This said pinnedFetch "would refuse at the socket anyway", but these probes used the
    // platform fetch and nothing refused them; since 2026-10-13 every built-in probe goes
    // through termsGatedFetch, which runs the same prohibited and robots checks.
    case 'cnbc':          return testRssFeed('https://search.cnbc.com/rs/search/combinedcms/view.xml?partnerId=wrss01&id=100003114', 'CNBC')
    case 'reddit-stocks': return testRedditStocks()
    case 'stocktwits':    return testStocktwits()
    case 'fred':          return testFred(key)
    case 'anthropic':     return testAnthropic(key)
    case 'openai': case 'google': case 'groq': case 'xai':
    case 'deepseek': case 'mistral': case 'together': case 'cohere':
      return testLlmProvider(provider.id, key)
    default:              return { ok: false, error: 'No test available for this provider' }
  }
}

async function testCustomProvider(url: string, key?: string): Promise<TestResult> {
  if (!url) return { ok: false, error: 'No URL configured for this provider' }
  // This one fetches, so it validates, resolves, AND pins. The two save-time
  // checks above stay string-level on purpose — a config shouldn't be rejected
  // because DNS was down when the user hit Save (see urlSafety.ts).
  try {
    // Simple reachability check — don't follow redirects (a redirect could
    // point at an internal address); a 2xx/3xx counts as reachable.
    const res = await pinnedFetch(url.replace('{asset}', 'bitcoin').replace(/\{symbols?\}/g, 'AAPL'), {
      headers: { Accept: 'application/json, application/rss+xml, */*' },
      signal: AbortSignal.timeout(8000),
      redirect: 'manual',
    })
    if (res.status >= 400) return { ok: false, error: `HTTP ${res.status}` }
    return { ok: true, detail: `Endpoint reachable (HTTP ${res.status})` }
  } catch (e) {
    return { ok: false, error: e instanceof Error ? e.message : 'Connection failed' }
  }
}

async function testCoinGecko(key?: string): Promise<TestResult> {
  const headers: Record<string, string> = { Accept: 'application/json' }
  if (key) headers['x-cg-demo-api-key'] = key
  const res = await termsGatedFetch(`${coingeckoBase()}/ping`, { signal: AbortSignal.timeout(EXTERNAL_FETCH_TIMEOUT_MS), headers })
  // A 429 on the connection test is the one place a user can act on the stated
  // limit directly, so report it rather than a bare status. The other providers'
  // tests below keep the plain form — this is the CoinGecko call site, and
  // widening it to every provider is a separate change.
  if (!res.ok) return { ok: false, error: `HTTP ${res.status}${await describeThrottle(res)}` }
  const data = await res.json()
  return { ok: !!data.gecko_says, detail: 'CoinGecko ping successful' }
}

async function testCoinMarketCap(key?: string): Promise<TestResult> {
  if (!key) return { ok: false, error: 'API key required' }
  const res = await termsGatedFetch('https://pro-api.coinmarketcap.com/v1/key/info', { signal: AbortSignal.timeout(EXTERNAL_FETCH_TIMEOUT_MS),
    headers: { 'X-CMC_PRO_API_KEY': key, Accept: 'application/json' },
  })
  if (!res.ok) return { ok: false, error: `HTTP ${res.status} — check your key` }
  const data = await res.json()
  const plan = data.data?.plan?.credit_limit_monthly_reset_timestamp ? 'Pro' : 'Basic'
  return { ok: true, detail: `Connected — ${plan} plan` }
}

async function testCryptoPanic(key?: string): Promise<TestResult> {
  if (!key) return { ok: false, error: 'Paid API key required — CryptoPanic discontinued its free tier in April 2026' }
  const res = await termsGatedFetch(`https://cryptopanic.com/api/v1/posts/?auth_token=${key}&public=true&limit=1`, { signal: AbortSignal.timeout(EXTERNAL_FETCH_TIMEOUT_MS),
    headers: { Accept: 'application/json' },
  })
  if (!res.ok) return { ok: false, error: `HTTP ${res.status} — check your key` }
  const data = await res.json()
  return { ok: Array.isArray(data.results), detail: 'CryptoPanic feed connected' }
}

async function testMessari(key?: string): Promise<TestResult> {
  if (!key) return { ok: false, error: 'API key required' }
  const res = await termsGatedFetch('https://data.messari.io/api/v1/news?limit=1', { signal: AbortSignal.timeout(EXTERNAL_FETCH_TIMEOUT_MS),
    headers: { 'x-messari-api-key': key, Accept: 'application/json' },
  })
  if (!res.ok) return { ok: false, error: `HTTP ${res.status} — check your key` }
  return { ok: true, detail: 'Messari API connected' }
}

// ─── Equity quote provider tests ─────────────────────────────────────────────

async function testFmp(key?: string): Promise<TestResult> {
  if (!key) return { ok: false, error: 'API key required' }
  // FMP /stable API (the legacy /api/v3 endpoints are retired → 403).
  const res = await termsGatedFetch(`https://financialmodelingprep.com/stable/quote?symbol=AAPL&apikey=${key}`, { signal: AbortSignal.timeout(EXTERNAL_FETCH_TIMEOUT_MS) })
  if (res.status === 401 || res.status === 403) return { ok: false, error: `HTTP ${res.status} — check your key` }
  if (!res.ok) return { ok: false, error: `HTTP ${res.status}` }
  const data = await res.json() as Array<{ price?: number }>
  return Array.isArray(data) && data[0]?.price != null
    ? { ok: true, detail: `Connected — AAPL $${data[0].price} (free tier: quotes/profile/history/earnings; screener & batch are paid)` }
    : { ok: false, error: 'Unexpected response — check your key/plan' }
}

async function testFinnhub(key?: string): Promise<TestResult> {
  if (!key) return { ok: false, error: 'API key required' }
  const res = await termsGatedFetch(`https://finnhub.io/api/v1/quote?symbol=AAPL&token=${key}`, { signal: AbortSignal.timeout(EXTERNAL_FETCH_TIMEOUT_MS) })
  if (!res.ok) return { ok: false, error: `HTTP ${res.status} — check your key` }
  const data = await res.json() as { c?: number }
  return data.c ? { ok: true, detail: `Connected — AAPL $${data.c}` } : { ok: false, error: 'No quote returned' }
}

async function testTwelveData(key?: string): Promise<TestResult> {
  if (!key) return { ok: false, error: 'API key required' }
  const res = await termsGatedFetch(`https://api.twelvedata.com/quote?symbol=AAPL&apikey=${key}`, { signal: AbortSignal.timeout(EXTERNAL_FETCH_TIMEOUT_MS) })
  if (!res.ok) return { ok: false, error: `HTTP ${res.status} — check your key` }
  const data = await res.json() as { close?: string; message?: string }
  return data.close
    ? { ok: true, detail: `Connected — AAPL $${parseFloat(data.close).toFixed(2)}` }
    : { ok: false, error: data.message ?? 'No quote returned' }
}

// ⚠ `revalidate: 0` is EXPLICIT here for a licence reason, not a style preference.
// Tiingo Starter ToS §1.6(a) forbids retaining Tiingo Data in durable storage, and
// Next's Data Cache is on disk. Next 15 happens to default fetch to uncached — but
// that default is exactly what changed between Next 14 and 15, so leaving a licence
// constraint resting on it is a framework upgrade away from a silent breach.
// Stated, not inherited. See live-data/security-ohlcv/route.ts for the full reading.
//
// Note this is the IEX endpoint, a different Tiingo product from the daily prices the
// other two routes use, with its own exchange-derived limits; it is called only to
// validate a key from the Integrations page and the quote is never stored.
async function testTiingo(key?: string): Promise<TestResult> {
  if (!key) return { ok: false, error: 'API key required' }
  const res = await termsGatedFetch(`https://api.tiingo.com/iex/?tickers=aapl&token=${key}`, { signal: AbortSignal.timeout(EXTERNAL_FETCH_TIMEOUT_MS), headers: { Accept: 'application/json' }, next: { revalidate: 0 } })
  if (!res.ok) return { ok: false, error: `HTTP ${res.status} — check your key` }
  const data = await res.json() as Array<{ last?: number; tngoLast?: number }>
  const px = data[0]?.last ?? data[0]?.tngoLast
  return px != null ? { ok: true, detail: `Connected — AAPL $${px}` } : { ok: false, error: 'No quote returned' }
}

async function testFred(key?: string): Promise<TestResult> {
  if (!key) return { ok: false, error: 'API key required' }
  // One observation of the IG corporate effective yield — the Bond Index
  // Yields card's first row, so the test reads what the card reads.
  const res = await termsGatedFetch(
    `https://api.stlouisfed.org/fred/series/observations?series_id=BAMLC0A0CMEY&api_key=${encodeURIComponent(key)}&file_type=json&sort_order=desc&limit=1`,
    { signal: AbortSignal.timeout(EXTERNAL_FETCH_TIMEOUT_MS), next: { revalidate: 0 } },
  )
  if (!res.ok) return { ok: false, error: `HTTP ${res.status} — check your key` }
  const data = await res.json() as { observations?: Array<{ date?: string; value?: string }> }
  const obs = data.observations?.[0]
  const v = obs?.value && obs.value !== '.' ? parseFloat(obs.value) : NaN
  return Number.isFinite(v)
    ? { ok: true, detail: `Connected — IG corporate effective yield ${v}% (${obs?.date})` }
    : { ok: false, error: 'No observation returned — check your key' }
}

async function testAlphaVantage(key?: string): Promise<TestResult> {
  if (!key) return { ok: false, error: 'API key required' }
  const res = await termsGatedFetch(`https://www.alphavantage.co/query?function=GLOBAL_QUOTE&symbol=AAPL&apikey=${key}`, { signal: AbortSignal.timeout(EXTERNAL_FETCH_TIMEOUT_MS) })
  if (!res.ok) return { ok: false, error: `HTTP ${res.status}` }
  const data = await res.json() as { 'Global Quote'?: Record<string, string>; Note?: string; Information?: string }
  const px = data['Global Quote']?.['05. price']
  if (px) return { ok: true, detail: `Connected — AAPL $${parseFloat(px).toFixed(2)}` }
  return { ok: false, error: data.Note ?? data.Information ?? 'No quote returned — check your key or daily limit' }
}

/** Reachability check for a keyless YouTube channel feed. */
async function testYouTubeChannel(channelId: string, label: string): Promise<TestResult> {
  const res = await termsGatedFetch(`https://www.youtube.com/feeds/videos.xml?channel_id=${channelId}`, { signal: AbortSignal.timeout(EXTERNAL_FETCH_TIMEOUT_MS),
    headers: { 'User-Agent': 'Mozilla/5.0 (compatible; FinanceNow/1.0)' },
  })
  if (!res.ok) return { ok: false, error: `HTTP ${res.status}` }
  const entries = ((await res.text()).match(/<entry>/g) ?? []).length
  if (entries === 0) return { ok: false, error: 'Feed reachable but returned no videos' }
  return { ok: true, detail: `${label} — ${entries} recent videos` }
}

/**
 * Verify a YouTube Data API key with the cheapest possible call.
 *
 * Uses videos.list (1 quota unit) rather than search.list (100), so testing a
 * key doesn't burn 1% of the daily allowance.
 */
async function testYouTubeSearch(key: string | undefined): Promise<TestResult> {
  if (!key) return { ok: false, error: 'No API key set' }
  const url = `https://www.googleapis.com/youtube/v3/videos?part=id&id=dQw4w9WgXcQ&key=${encodeURIComponent(key)}`
  const res = await termsGatedFetch(url, { signal: AbortSignal.timeout(EXTERNAL_FETCH_TIMEOUT_MS), headers: { Accept: 'application/json' } })
  if (res.status === 403) {
    return { ok: false, error: 'Rejected (403) — key restricted, quota exhausted, or Data API not enabled' }
  }
  if (!res.ok) return { ok: false, error: `HTTP ${res.status}` }
  return { ok: true, detail: 'YouTube Data API key valid (verified with a 1-unit call)' }
}

// Verify an LLM key by listing models on the provider's (OpenAI-compatible) endpoint.
// Anthropic is tested with a real request instead: see testAnthropic.
const LLM_TEST_ENDPOINTS: Record<string, { url: string; auth: 'bearer' }> = {
  openai:    { url: 'https://api.openai.com/v1/models', auth: 'bearer' },
  google:    { url: 'https://generativelanguage.googleapis.com/v1beta/openai/models', auth: 'bearer' },
  groq:      { url: 'https://api.groq.com/openai/v1/models', auth: 'bearer' },
  xai:       { url: 'https://api.x.ai/v1/models', auth: 'bearer' },
  deepseek:  { url: 'https://api.deepseek.com/v1/models', auth: 'bearer' },
  mistral:   { url: 'https://api.mistral.ai/v1/models', auth: 'bearer' },
  together:  { url: 'https://api.together.xyz/v1/models', auth: 'bearer' },
  cohere:    { url: 'https://api.cohere.com/compatibility/v1/models', auth: 'bearer' },
}

async function testLlmProvider(id: string, key?: string): Promise<TestResult> {
  if (!key) return { ok: false, error: 'API key required' }
  const endpoint = LLM_TEST_ENDPOINTS[id]
  if (!endpoint) return { ok: false, error: 'No test available for this provider' }
  const res = await termsGatedFetch(endpoint.url, { signal: AbortSignal.timeout(EXTERNAL_FETCH_TIMEOUT_MS), headers: { Authorization: `Bearer ${key}` } })
  if (res.ok) return { ok: true, detail: 'API key valid — models endpoint reachable' }
  return refused(res, key)
}

/** The provider's reason, not just its status: "HTTP 400" alone could not say what was wrong. */
async function refused(res: Response, key: string): Promise<TestResult> {
  const reason = providerRefusal(await res.json().catch(() => null), key)
  const status = res.status === 401 || res.status === 403 ? `HTTP ${res.status} — invalid key` : `HTTP ${res.status}`
  return { ok: false, error: reason ? `${status}: ${reason}` : status }
}

/** Room for a one-word answer, and for a model that thinks first to stop early without failing. */
const ANTHROPIC_TEST_MAX_TOKENS = 16
/**
 * The API version the Test button sends, the one @anthropic-ai/sdk 1.x sends for the agents (D215),
 * so the button tests what the agents run on. It sends no temperature, which 2026-10-21 refuses.
 */
const ANTHROPIC_API_VERSION = '2026-10-21'

/**
 * Anthropic is tested with the kind of request the agents make, not by listing models.
 * Listing models passed for a key no agent could use (2026-10-19): a key not scoped to a
 * workspace may list models but not run one. A one-word request on the agents' default
 * model proves what they need, the key, its workspace, its credit and its access to the
 * model, for a fraction of a cent a press.
 */
async function testAnthropic(key?: string): Promise<TestResult> {
  if (!key) return { ok: false, error: 'API key required' }
  const res = await termsGatedFetch('https://api.anthropic.com/v1/messages', {
    method: 'POST',
    signal: AbortSignal.timeout(EXTERNAL_FETCH_TIMEOUT_MS),
    headers: { 'x-api-key': key, 'anthropic-version': ANTHROPIC_API_VERSION, 'content-type': 'application/json' },
    body: JSON.stringify({
      model: DEFAULT_ANTHROPIC_MODEL,
      max_tokens: ANTHROPIC_TEST_MAX_TOKENS,
      messages: [{ role: 'user', content: 'Reply with OK.' }],
    }),
  })
  if (res.ok) return { ok: true, detail: `API key works: ${DEFAULT_ANTHROPIC_MODEL} answered a one-word request` }
  return refused(res, key)
}

async function testRssFeed(url: string, name: string): Promise<TestResult> {
  const res = await termsGatedFetch(url, { signal: AbortSignal.timeout(EXTERNAL_FETCH_TIMEOUT_MS),
    headers: { 'User-Agent': 'Mozilla/5.0 (compatible; FinanceNow/1.0)', Accept: 'application/rss+xml, application/xml, text/xml' },
  })
  if (!res.ok) return { ok: false, error: `HTTP ${res.status}` }
  const xml = await res.text()
  const items = xml.match(/<item[\s>]/gi)?.length ?? 0
  return items > 0
    ? { ok: true, detail: `${name} feed serving ${items} items` }
    : { ok: false, error: 'Feed reachable but contained no items' }
}

// reddit.com's robots.txt disallows this app's agent, so until REDDIT_CLIENT_ID is set
// termsGatedFetch refuses this before it opens anything and the Test button reports why.
// Until 2026-10-13 it fetched regardless, on every click.
async function testRedditStocks(): Promise<TestResult> {
  const res = await termsGatedFetch('https://www.reddit.com/r/stocks/hot.json?limit=1&raw_json=1', { signal: AbortSignal.timeout(EXTERNAL_FETCH_TIMEOUT_MS),
    headers: { 'User-Agent': 'Mozilla/5.0 (compatible; FinanceNow/1.0; market research)' },
  })
  if (!res.ok) return { ok: false, error: `HTTP ${res.status}` }
  const data = await res.json() as { data?: { children?: unknown[] } }
  return (data.data?.children?.length ?? 0) > 0
    ? { ok: true, detail: 'Reddit finance subreddits reachable' }
    : { ok: false, error: 'Reddit returned no posts' }
}

async function testStocktwits(): Promise<TestResult> {
  const res = await termsGatedFetch('https://api.stocktwits.com/api/2/streams/trending.json', { signal: AbortSignal.timeout(EXTERNAL_FETCH_TIMEOUT_MS),
    headers: { 'User-Agent': 'Mozilla/5.0 (compatible; FinanceNow/1.0; market research)' },
  })
  if (!res.ok) return { ok: false, error: `HTTP ${res.status}` }
  const data = await res.json() as { messages?: unknown[] }
  return (data.messages?.length ?? 0) > 0
    ? { ok: true, detail: 'StockTwits stream reachable' }
    : { ok: false, error: 'StockTwits returned no messages' }
}

async function testNewsAPI(key?: string): Promise<TestResult> {
  if (!key) return { ok: false, error: 'API key required' }
  const res = await termsGatedFetch(
    `https://newsapi.org/v2/everything?q=cryptocurrency&pageSize=1&apiKey=${key}`,
    { signal: AbortSignal.timeout(EXTERNAL_FETCH_TIMEOUT_MS), headers: { Accept: 'application/json' } }
  )
  if (!res.ok) return { ok: false, error: `HTTP ${res.status} — check your key` }
  const data = await res.json()
  return { ok: data.status === 'ok', detail: `Connected — ${data.totalResults ?? 0} articles available` }
}
