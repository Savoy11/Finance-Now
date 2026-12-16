import 'server-only'

// Topic detection for news articles (D251, 2026-12-09): the server half of
// lib/data/newsTopics.ts. One tagger reads every article on all three feeds
// (news, market-news, macro-news), so a story can never carry different topics
// on different pages — the tokenizedNews/legislationNews posture widened to a
// vocabulary. Unlike the feeds' category classifiers, which file a story under
// the FIRST pattern that matches, this returns EVERY topic the text touches.
//
// Two topics delegate to the existing shared classifiers rather than carrying
// their own patterns, so their verdicts cannot drift from the categories that
// already exist: 'legislation' is isLegislationStory (T-480) and 'tokenization'
// is isTokenizedSecuritiesStory (TS-13).
//
// A keyword read of a headline, like the sentiment and category classifiers
// beside it: indicative, not a filing system. Patterns favour precision over
// recall — a missed tag costs one chip, a wrong tag mislabels the story.

import type { NewsTopic } from '@/lib/data/newsTopics'
import { NEWS_TOPICS } from '@/lib/data/newsTopics'
import { isLegislationStory } from './legislationNews'
import { isTokenizedSecuritiesStory } from './tokenizedNews'

// Each topic matches when ANY of its patterns does, letting one pattern stay
// case-sensitive (AI) while the rest are case-insensitive.
const TOPIC_PATTERNS: Record<Exclude<NewsTopic, 'legislation' | 'tokenization'>, RegExp[]> = {
  // "fed" bare is a common verb ("fed up", "well-fed"), so the word only
  // counts beside its own nouns; the institution's other names stand alone.
  fed: [
    /\b(federal reserve|fomc|jerome powell|central bank(s|ers)?)\b/i,
    /\bfed(?:'s)? (chair|chief|official|governor|president|meeting|minutes|funds|rate|cut|hike|pivot|decision|policy)/i,
    /\bthe fed\b/i,
    /\b(rate (cut|hike|decision)s?|interest rates?|monetary policy|basis points?)\b/i,
  ],
  inflation: [/\b(inflation(ary)?|disinflation|deflation|cpi\b|ppi\b|pce\b|consumer prices|price pressures|cost of living)\b/i],
  jobs: [/\b(jobs report|payrolls?|unemployment|jobless claims|labor market|labour market|hiring (slow|surge|freeze)|layoffs?|job cuts)\b/i],
  // The equity feed's earnings category pattern, reused in substance.
  earnings: [/\b(earnings|quarterly results|q[1-4] (results|revenue)|eps\b|guidance|revenue (beat|miss)|reports? (q[1-4]|fiscal)|profit[s]? (jump|fall|rise|drop|beat|miss))\b/i],
  // Agency action, distinct from legislation (a bill before Congress): the
  // regulators themselves, rulemaking and enforcement.
  regulation: [
    /\b(sec\b|cftc|fincen|occ\b|fdic|ftc\b|doj\b|cfpb|finra|regulators?|regulatory|regulation|rulemaking|enforcement (action|case)|antitrust|crackdowns?)\b/i,
    /\b(lawsuits?|sues?\b|sued\b|settlements?|subpoenas?|probes?\b|investigations?)\b/i,
  ],
  taxes: [/\b(tax(es)?\b|tax (bill|cut|credit|hike|break|reform|policy|rate)s?|capital gains|irs\b|levy|levies)\b/i],
  trade: [/\b(tariffs?|trade (war|deal|talks|policy|agreement|deficit|dispute)s?|exports? (ban|curb|control)s?|import (dut(y|ies)|quota)s?|wto\b|sanctions?|export controls?)\b/i],
  energy: [/\b(oil\b|crude\b|opec\+?|natural gas|gasoline|diesel|energy (prices|crisis|sector|stocks)|electricity|power grid|solar|renewables?|nuclear|lng\b|barrels?)\b/i],
  ai: [
    /\b(artificial intelligence|openai|chatgpt|anthropic|nvidia|machine learning|genai|generative ai|ai (chip|chips|boom|race|spending|model|models|datacenter|data center|infrastructure|bubble|stocks?))\b/i,
    /\bAI\b/, // case-sensitive: the bare acronym, never "ai" inside a word
  ],
  etf: [/\b(etfs?\b|exchange[- ]traded funds?|mutual funds?|index funds?|fund (flows|launch(es)?)|spot (bitcoin|ether(eum)?) etf)\b/i],
  // The equity feed's M&A category pattern, reused in substance.
  ma: [/\b(acqui(res?|red|sition)|mergers?|takeovers?|buyouts?|deal to buy|stake in|spin-?offs?|ipos?\b|goes public)\b/i],
  stablecoins: [/\b(stablecoins?|usdt\b|tether|usdc\b|pyusd\b|frxusd\b|depeg(s|ged|ging)?)\b/i],
  // Bare "housing" has an engineering sense; the market sense carries a qualifier.
  housing: [/\b(housing (market|starts|prices|slump|boom|crisis|data|sector|shortage|affordability)|mortgage rates?|home (sales|prices|builders?|buyers?)|homeowners?|real estate|rental market|rents? (rise|fall|climb))\b/i],
  // The crypto feed excludes this topic — near-universal there, so it carries
  // no information (see the route's call).
  crypto: [/\b(crypto(currenc(y|ies))?\b|bitcoin|btc\b|ether(eum)?\b|eth\b|blockchain|digital assets?|coinbase|binance|stablecoins?|defi\b|nfts?\b|tokens?\b|altcoins?)\b/i],
}

/**
 * Every topic the text touches, in vocabulary order, minus `exclude`.
 *
 * `exclude` is scoping, not disagreement: the crypto feed drops 'crypto'
 * because a tag carried by nearly every article filters nothing.
 */
export function detectTopics(text: string, exclude: readonly NewsTopic[] = []): NewsTopic[] {
  const out: NewsTopic[] = []
  for (const { id } of NEWS_TOPICS) {
    if (exclude.includes(id)) continue
    const hit =
      id === 'legislation' ? isLegislationStory(text)
      : id === 'tokenization' ? isTokenizedSecuritiesStory(text)
      : TOPIC_PATTERNS[id].some((re) => re.test(text))
    if (hit) out.push(id)
  }
  return out
}
