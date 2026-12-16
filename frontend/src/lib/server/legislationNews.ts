import 'server-only'

// T-480 (D249, 2026-12-08): which stories are about LEGISLATION — a bill
// before Congress whose outcome would move markets, taxes, banks, Social
// Security or another lever the government holds over investing. One module
// answers the question for the equity feed (market-news) and the macro feed
// (macro-news) alike, so the two cannot drift apart — the same split as
// tokenizedNews.ts, and legislationNews.test.ts reads both routes' wiring.
//
// The line this draws: a story about a BILL — something Congress votes on —
// is legislation. Deliberately NOT matched, each for a reason:
//   - Central-bank action ("Fed raises rates"): monetary policy, not a vote
//     in Congress; the equity feed's `macro` category already files it.
//   - Confirmations and hearings with no bill in them ("Senate confirms Fed
//     nominee", "Senate hearing grills bank CEOs"): Congress at work, but
//     nothing is being legislated.
//   - Court rulings and agency rulemaking ("Supreme Court weighs tariff
//     case", "SEC proposes disclosure rule"): government, not legislation.
//   - A "deal" with no bill noun ("lawmakers reach spending deal"): a deal
//     can be executive or informal; the story tags once a bill is in it.
// A keyword read of a headline, like the sentiment and pillar classifiers
// beside it: indicative, not a filing system. Known residual miss, accepted:
// "tax bills set to rise" (amounts owed, plural, no pronoun) reads as a bill.

// Named bills, hand-kept. Only bills durable enough to outlive one news
// cycle belong here — the generic rules below carry the rest. GENIUS and
// CLARITY are the two the crypto feed already maps to coins
// (newsRegulatoryImpact.ts); SECURE and the 2025 tax law still shape
// retirement and tax coverage. No staleness clock, the same posture as
// newsRegulatoryImpact's patterns: these are classifier inputs, not
// displayed figures. (List written 2026-12-08.)
const NAMED_BILLS_RE = new RegExp(
  String.raw`\b(?:` +
    [
      String.raw`genius act`,
      String.raw`clarity act`,
      String.raw`secure (?:act|2\.0)`,
      String.raw`one big beautiful bill`,
    ].join('|') +
    String.raw`)\b`,
  'i',
)

// A bill cited by number. Dotted forms only: bare "hr 45" collides with
// hours ("1 hr 45 min") and "s 500" with too much else. The lookbehind on
// the Senate form keeps "U.S. 30-year" out; "vs. 10" never matches because
// the s sits inside a word.
const HOUSE_BILL_RE = /\bh\.r\.\s?\d{1,5}\b/i
const SENATE_BILL_RE = /(?<!u\.)\bs\.\s?\d{1,5}\b/i

// Congress doing something + a legislative noun in the same text. The body
// alone is not enough (hearings, confirmations), and bare "act" is not a
// noun here — too many idioms carry it; a named act belongs in the registry
// above or the topic rule below.
const CONGRESS_RE =
  /\b(?:congress|congressional|senate|senators?|house of representatives|house (?:speaker|majority|minority|republicans|democrats|committee|panel|floor|vote)|lawmakers?|capitol hill)\b/i
const BILL_NOUN_RE = /\b(?:bills?|legislation)\b/i

// "Bill" the first name reads as the noun once lowercased, and finance
// coverage is full of Bills who talk about Congress. Stripped before the
// noun test; the body test runs on the original text. Hand-kept like the
// named bills: the frequent finance Bills, not a census.
const BILL_NAME_RE = /\bbill\s+(?:ackman|gross|gates|dudley|clinton)\b/gi

// Two subjects that ARE legislation whatever the sentence around them: the
// debt limit is a statute only Congress can move, and a government shutdown
// is an appropriations bill that did not pass.
const FISCAL_STANDOFF_RE = /\b(?:debt[ -](?:ceiling|limit)|government shutdown)\b/i

// A governed topic right next to a legislative noun, with at most one word
// between ("tax reform bill", "budget reconciliation package"). This is what
// catches a bill story with no body named in it ("Social Security reform
// bill gains support"). The possessive-pronoun lookbehind keeps "your tax
// bill" — an amount owed, a CNBC personal-finance staple — out; "energy" is
// deliberately absent from the topic list because "energy bills" are
// household costs far more often than legislation.
const TOPIC_BILL_RE =
  /(?<!\b(?:your|my|his|her|their|our)\s)\b(?:tax|spending|budget|appropriations|stimulus|infrastructure|bank(?:ing)?|crypto(?:currency)?|stablecoin|digital[ -]asset|retirement|social security|medicare|housing|defense|farm|trade|tariff|immigration)\s+(?:[a-z-]+\s+)?(?:bills?|legislation|package|act)\b/i

/** Is this story about a bill before Congress that touches money? */
export function isLegislationStory(text: string): boolean {
  if (NAMED_BILLS_RE.test(text)) return true
  if (HOUSE_BILL_RE.test(text) || SENATE_BILL_RE.test(text)) return true
  if (FISCAL_STANDOFF_RE.test(text)) return true
  const withoutNames = text.replace(BILL_NAME_RE, ' ')
  if (CONGRESS_RE.test(withoutNames) && BILL_NOUN_RE.test(withoutNames)) return true
  return TOPIC_BILL_RE.test(withoutNames)
}
