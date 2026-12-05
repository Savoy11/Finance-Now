// 'other' is never in the catalog and has no filter chip: it is a coin added
// from Coin Discovery whose kind the four types do not name (OP, a Layer 2), so
// it shows under "All" with its own `typeLabel` rather than as Layer 1 (T-129 A).
export type AssetType = 'stablecoin' | 'tokenized' | 'cbdc' | 'defi' | 'layer1' | 'other'
// Single source of truth for the band vocabulary is lib/risk/types.ts. Imported
// locally (used below) and re-exported so existing `@/types/asset` importers work.
import type { RiskBand } from '@/lib/risk/types'
export type { RiskBand }
export type Blockchain =
  | 'ethereum' | 'solana' | 'polygon' | 'avalanche' | 'tron' | 'bitcoin'
  | 'bnb-chain' | 'cardano' | 'polkadot' | 'ton' | 'bitcoin-cash' | 'litecoin'
  | 'monero' | 'zcash' | 'hedera' | 'sui' | 'near' | 'internet-computer'
  | 'etc' | 'kaspa' | 'algorand' | 'filecoin' | 'aptos' | 'injective'
  | 'vechain' | 'tezos' | 'iota' | 'other'

export interface Asset {
  id: string
  symbol: string
  name: string
  assetType: AssetType
  /** Shown in place of the type's own label, where it is more exact ("Layer 2"). */
  typeLabel?: string
  blockchain: Blockchain
  contractAddress: string
  isActive: boolean
  // Live-sourced numeric fields are null when no live quote is available.
  marketCap: number | null
  price: number | null
  volume24h: number | null
  priceChange24h?: number | null
  priceChangePercent24h?: number | null
  // Valuation / technical fields used by the Coins screener. Null whenever the
  // serving provider did not carry them — never derived from partial data.
  fdv?: number | null
  priceChange7d?: number | null
  priceChange30d?: number | null
  /** Negative: percent below the all-time high. */
  athChangePct?: number | null
  /** All-time extremes with the dates CoinGecko records for them (D248). */
  athPrice?: number | null
  athDate?: string | null
  atlPrice?: number | null
  atlDate?: string | null
  circulatingSupply?: number | null
  totalSupply?: number | null
  maxSupply?: number | null
  marketCapRank?: number | null
  // Technical factors, attached by the shared OHLCV sweep (lib/technicals) and
  // ONLY when a screener rule asks for them. Absent — not zero — for a coin the
  // sweep could not fetch, so the screener counts it as not tested.
  rsi14?: number | null
  vsSma50Pct?: number | null
  vsSma200Pct?: number | null
  /**
   * Annualised realised volatility over the last 30 daily closes, percent.
   * A description of past price movement — deliberately NOT a risk score, which
   * RP-6 forbids publishing per coin.
   */
  realisedVol30dPct?: number | null
  // Derived metrics have no free live source — strict N/A (always null in live mode).
  pegDeviation: number | null // fractional, e.g. 0.0001 = 1 bps
  pegDeviationBps?: number | null // alias in basis points
  pegTarget?: number
  // riskScore / riskBand were REMOVED 2026-08-29 (RP-6): per-coin risk scoring
  // is no longer published anywhere, and the live composite was the only thing
  // that ever populated them. Keeping permanently-null fields would invite a
  // future surface to render "N/A" as though a score were merely missing.
  reserveRatio: number | null
  createdAt: string
  updatedAt: string
  // Optional enrichment fields
  description?: string
  issuer?: string
  website?: string
  whitepaper?: string
  coingeckoId?: string
  // Layer 1 specific fields
  consensusMechanism?: string
  stakingAPY?: number
  validatorCount?: number
  maxTPS?: number
  marketDominance?: number
}

export interface ScoreBreakdown {
  reserveScore: number
  reserveWeight: number
  pegScore: number
  pegWeight: number
  networkScore: number
  networkWeight: number
  securityScore: number
  securityWeight: number
}

export interface MarketData {
  id: string
  assetId: string
  price: number | null
  marketCap: number | null
  volume24h: number | null
  pegDeviation: number | null
  priceChange24h: number | null
  priceChangePercent24h: number | null
  high24h: number | null
  low24h: number | null
  circulatingSupply: number | null
  totalSupply: number | null
  timestamp: string
}

export interface ReserveAttestation {
  id: string
  assetId: string
  attestationDate: string
  totalReserves: number
  totalLiabilities: number
  reserveRatio: number
  attestor: string
  reportUrl: string | null
  composition: ReserveCompositionItem[]
  isVerified: boolean
}

export interface ReserveCompositionItem {
  category: string
  amount: number
  percentage: number
  description: string
}


// AnalyticsBundle, LiquidityDepthItem, WalletConcentrationData and VelocityDataPoint were
// removed 2026-09-14 with the CR6 cut (owner decision D11), along with the four panel
// components that consumed them. `AssetDetail.analyticsBundle` went too — it was
// hardcoded null in lib/api/live/overlay.ts for every asset, so the field was
// permanently null. That is the shape RP-6 deleted `Asset.riskScore`/`riskBand` for:
// a permanently-null field invites a future surface to render "N/A" as though the data
// were merely missing rather than deliberately not collected.

export interface AssetDetail extends Asset {
  latestMarketData: MarketData
  latestReserve: ReserveAttestation | null
}

/**
 * The Coins page's type chips and search box. Every other filter, market cap and
 * liquidity included, is a rule in the stackable screener (lib/data/coinFilters.ts),
 * held as page state. The single minimum-market-cap, minimum-liquidity and
 * blockchain fields that sat here served the screener bar removed on 2026-08-22
 * and went on 2026-10-19 (T-129): nothing could set them.
 */
export interface AssetFilters {
  assetType: AssetType | 'all'
  search: string
}

export interface AssetSortConfig {
  key: keyof Asset
  direction: 'asc' | 'desc'
}
