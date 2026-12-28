// Fund tax structure + purchase minimums — pure data, tested (T-486, D254, 2026-12-22).
//
// Owner: "For all of the fund pages I want to ensure that fees and tax structure
// are being considered" and "we should also see minimum requirements". Fees were
// already carried (expense ratios verified against SEC filings, loads under the
// SalesCharge rules); this module adds the other two as FACTS:
//
//  · the fund's legal WRAPPER, which decides the tax form a holder receives and
//    the KIND of tax treatment — stated as kinds, never rates or dollar figures
//    (lib/data/taxCharacter.ts discipline, held by test), and
//  · the minimum to invest, read from each mutual fund's own prospectus with the
//    accession kept; an ETF has no stated minimum because it is bought by the
//    share, and "not read" is never shown as 0.
//
// Every wrapper below was verified against primary SEC sources on 2026-12-22:
//  · N-PORT presence measured for every candidate via fundFacts.generated.json —
//    PDBC, OILK and USDU file N-PORT, so they are ordinary 1940-Act funds with
//    no K-1, whatever their commodity/currency category suggests
//  · one representative 10-K read per issuer family: DBC (0001193125-26-083563),
//    USO (0001104659-26-021501) and CORN (0001437749-26-006385) say "treated/
//    classified as a partnership"; GLD (0001437749-26-038190), FXE
//    (0001193125-26-083564) and IBIT (0001437749-26-006058) say "grantor trust";
//    PSLV's 40-F (0001999371-26-005829) carries the PFIC/QEF language
//  · family membership (UUP is an Invesco DB fund, SIVR an abrdn trust…) is the
//    issuer's own naming, carried in each catalog row

import type { FundEntry } from './fundCatalog'

export type FundWrapper =
  | 'ric'
  | 'grantor-metals'
  | 'grantor-crypto'
  | 'grantor-currency'
  | 'partnership-k1'
  | 'canadian-trust-pfic'

/**
 * Funds whose wrapper is NOT the default 1940-Act fund (RIC). A new fund in the
 * commodity, crypto or currency category fails the test until it is classified
 * here or deliberately listed in WRAPPER_DEFAULT_CONFIRMED — guessing a wrapper
 * is how a K-1 surprise gets published as a 1099 fund.
 */
export const WRAPPER_EXCEPTIONS: Record<string, FundWrapper> = {
  // Physical metal grantor trusts (GLD's 10-K wording, family per issuer)
  GLD: 'grantor-metals', IAU: 'grantor-metals', GLDM: 'grantor-metals',
  SGOL: 'grantor-metals', AAAU: 'grantor-metals', BAR: 'grantor-metals',
  OUNZ: 'grantor-metals', SLV: 'grantor-metals', SIVR: 'grantor-metals',
  PPLT: 'grantor-metals', PALL: 'grantor-metals',
  // Spot crypto grantor trusts (IBIT's 10-K wording)
  IBIT: 'grantor-crypto', ETHA: 'grantor-crypto',
  // CurrencyShares grantor trusts (FXE's 10-K wording)
  FXE: 'grantor-currency', FXB: 'grantor-currency', FXY: 'grantor-currency',
  FXF: 'grantor-currency', FXC: 'grantor-currency', FXA: 'grantor-currency',
  // Commodity-pool partnerships — Schedule K-1 (DBC/USO/CORN 10-K wording)
  DBC: 'partnership-k1',
  USO: 'partnership-k1', USL: 'partnership-k1', BNO: 'partnership-k1',
  UNG: 'partnership-k1', UNL: 'partnership-k1', UGA: 'partnership-k1',
  CPER: 'partnership-k1',
  CORN: 'partnership-k1', WEAT: 'partnership-k1', SOYB: 'partnership-k1',
  CANE: 'partnership-k1',
  UUP: 'partnership-k1', UDN: 'partnership-k1',
  // Canadian closed-end trust — PFIC for US holders (PSLV 40-F)
  PSLV: 'canadian-trust-pfic',
}

/**
 * Funds in those categories that really ARE ordinary 1940-Act funds, measured by
 * their N-PORT filings on 2026-12-22 — listed so the classification test can
 * tell "confirmed default" from "nobody looked".
 */
export const WRAPPER_DEFAULT_CONFIRMED = ['PDBC', 'OILK', 'USDU'] as const

export interface WrapperInfo {
  label: string
  /** What the holder receives at tax time. */
  taxForm: string
  /** The KIND of treatment — no rates, no dollar figures (held by test). */
  lines: string[]
}

export const WRAPPER_INFO: Record<FundWrapper, WrapperInfo> = {
  ric: {
    label: 'Registered fund (1940 Act)',
    taxForm: 'Form 1099',
    lines: [
      'Distributions are reported on a 1099: income distributions as ordinary or qualified dividends, and any capital gains the fund realized and passed through.',
      'Selling shares realizes a capital gain or loss of your own.',
    ],
  },
  'grantor-metals': {
    label: 'Grantor trust holding physical metal',
    taxForm: 'Form 1099 with a grantor trust letter',
    lines: [
      'You are treated as owning a share of the metal itself; gains are taxed under the rules for collectibles, not the usual capital-gains rule.',
      'The trust sells small amounts of metal to pay its expenses, which creates small taxable events each year even when you yourself made no sale.',
    ],
  },
  'grantor-crypto': {
    label: 'Grantor trust holding coins',
    taxForm: 'Form 1099 with a grantor trust letter',
    lines: [
      'You are treated as owning a share of the coins directly, under the property rules that apply to crypto.',
      'The trust sells small amounts to pay its expenses, which creates small taxable events each year even when you yourself made no sale.',
    ],
  },
  'grantor-currency': {
    label: 'Grantor trust holding foreign currency',
    taxForm: 'Form 1099 with a grantor trust letter',
    lines: [
      'Interest earned on the deposits and gain from the currency moving are both taxed as ordinary income — currency gain does not get the capital-gains kind of treatment here.',
    ],
  },
  'partnership-k1': {
    label: 'Commodity pool (partnership)',
    taxForm: 'Schedule K-1, not a 1099',
    lines: [
      'The fund is a partnership: it sends a Schedule K-1, which arrives separately from brokerage 1099s and can complicate filing.',
      'Its futures are marked to market at year end and taxed under a blended long- and short-term rule set by law, so taxable income can arrive in a year you sold nothing and received nothing.',
    ],
  },
  'canadian-trust-pfic': {
    label: 'Canadian trust (PFIC for US holders)',
    taxForm: 'Form 1099 plus PFIC reporting',
    lines: [
      'For US holders this is a passive foreign investment company: the default treatment is punitive, and the trust publishes a yearly statement so holders can make the QEF election that changes it.',
      'That election and its reporting are filed with your own return — a step no US fund requires.',
    ],
  },
}

export function fundWrapper(f: FundEntry): FundWrapper {
  return WRAPPER_EXCEPTIONS[f.symbol] ?? 'ric'
}

/** The income-character line a bond fund's bondKind adds — kinds only. */
export const BOND_KIND_TAX_LINES: Record<NonNullable<FundEntry['bondKind']>, string> = {
  treasury: 'Distributions passing through US Treasury interest are generally exempt from state and local income tax; the fund reports the share each year.',
  municipal: 'Distributions of municipal interest are generally exempt from federal income tax; your state may still tax interest from other states.',
  corporate: 'Distributions of bond interest are ordinary income — bond interest is never a qualified dividend.',
  'high-yield': 'Distributions of bond interest are ordinary income — bond interest is never a qualified dividend.',
  inflation: 'Inflation adjustments to the bonds\u2019 principal are taxable in the year they accrue, on top of the interest distributions.',
  international: 'Foreign withholding may be taken from the underlying interest; a credit or deduction may be available on your return.',
  aggregate: 'Distributions of bond interest are ordinary income — bond interest is never a qualified dividend.',
  mbs: 'Distributions of mortgage interest are ordinary income — bond interest is never a qualified dividend.',
  loan: 'Distributions of loan interest are ordinary income.',
}

export interface FundTaxFacts {
  wrapper: FundWrapper
  label: string
  taxForm: string
  lines: string[]
}

export function fundTaxFacts(f: FundEntry): FundTaxFacts {
  const w = fundWrapper(f)
  const info = WRAPPER_INFO[w]
  const lines = [...info.lines]
  if (w === 'ric' && f.bondKind) lines.push(BOND_KIND_TAX_LINES[f.bondKind])
  return { wrapper: w, label: info.label, taxForm: info.taxForm, lines }
}

// ─── Minimum investment ──────────────────────────────────────────────────────

export interface StatedMinimum {
  initialUsd: number
  /** The prospectus's own qualifications, shortened — IRA figures, add-on minimums. */
  note: string
  /** The filing it was read from, 2026-12-22. */
  accession: string
}

/**
 * Minimum initial investments, each read from the fund's own latest summary
 * prospectus (497K/485BPOS) on 2026-12-22 — the accession is the evidence.
 * A catalog mutual fund missing here fails the test: "not read" must render as
 * "see the prospectus", never as a zero.
 */
export const MUTUAL_FUND_MINIMUMS: Record<string, StatedMinimum> = {
  VTSAX: { initialUsd: 3000, note: 'Admiral Shares; adding to the account is generally $1.', accession: '0000036405-26-000214' },
  VFIAX: { initialUsd: 3000, note: 'Admiral Shares; adding to the account is generally $1.', accession: '0000036405-26-000182' },
  VTIAX: { initialUsd: 3000, note: 'Admiral Shares; adding to the account is generally $1.', accession: '0001193125-26-077508' },
  VBTLX: { initialUsd: 3000, note: 'Admiral Shares; adding to the account is generally $1.', accession: '0000794105-26-000113' },
  VWELX: { initialUsd: 3000, note: 'Investor Shares; Admiral Shares open at $50,000.', accession: '0000105563-26-000104' },
  VWINX: { initialUsd: 3000, note: 'Investor Shares; Admiral Shares open at $50,000.', accession: '0001193125-26-024979' },
  FXAIX: { initialUsd: 0, note: 'The prospectus states there is no purchase minimum.', accession: '0000819118-26-000073' },
  FCNTX: { initialUsd: 0, note: 'The prospectus states there is no purchase minimum.', accession: '0000024238-26-000030' },
  PRGFX: { initialUsd: 2500, note: '$1,000 for IRAs and some other accounts; additions generally $100.', accession: '0001999371-26-004347' },
  AGTHX: { initialUsd: 250, note: '$25 through payroll or 529 plans; additions $50. Class A also carries a sales charge — see the fee section.', accession: '0000051931-26-001098' },
  DODGX: { initialUsd: 2500, note: '$1,000 for IRAs; $500 opening directly with an automatic investment plan; additions $100.', accession: '0001193125-26-197960' },
  PIMIX: { initialUsd: 1_000_000, note: 'Institutional class; financial firms ordering for their customers may have different terms. Other share classes of the same fund open far lower.', accession: '0001193125-26-321564' },
}

export type FundMinimum =
  | { kind: 'etf-shares' }
  | ({ kind: 'stated' } & StatedMinimum)
  | { kind: 'not-read' }

export const ETF_MINIMUM_LINE =
  'No stated minimum — an ETF is bought by the share on an exchange, so the entry cost is one share\u2019s price (or less where your broker sells fractions).'

export const MINIMUM_NOT_READ_LINE =
  'The fund sets a minimum initial investment in its prospectus; it has not been read here.'

export function fundMinimum(f: FundEntry): FundMinimum {
  if (f.type === 'etf') return { kind: 'etf-shares' }
  const stated = MUTUAL_FUND_MINIMUMS[f.symbol]
  return stated ? { kind: 'stated', ...stated } : { kind: 'not-read' }
}
