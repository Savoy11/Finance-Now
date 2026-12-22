// The bond-types sweep — pure copy, tested (T-486, D254, 2026-12-22).
//
// Owner: "expand the macro section to consider all types of bonds". One entry
// per kind of bond a US reader can actually hold, stating WHO borrows, what
// stands behind repayment, the KIND of tax treatment (no rates, no dollar
// figures — taxCharacter.ts discipline, held by test) and where this app
// already covers it. Facts only: no kind is ranked above another, and no entry
// says what to do (RP-3). CDs and annuities close the sweep because readers
// shop them against bonds; the entry says how each DIFFERS from a bond.

export interface BondTypeEntry {
  id: string
  name: string
  whoBorrows: string
  backing: string
  /** Tax character as KINDS — no rates, no dollar figures. */
  incomeTax: string
  /** Where this app already covers the kind. Hrefs must be live routes (tested). */
  inApp: { label: string; href: string }[]
  /** One load-bearing fact a first reader needs, if any. */
  note: string | null
}

export const BOND_TYPES: BondTypeEntry[] = [
  {
    id: 'treasury',
    name: 'US Treasuries (bills, notes, bonds)',
    whoBorrows: 'The US federal government.',
    backing: 'Full faith and credit of the United States — the reference point every other yield is compared against.',
    incomeTax: 'Interest is federally taxable and exempt from state and local income tax.',
    inApp: [
      { label: 'Bonds & Rates — the daily par curve', href: '/macro/rates' },
      { label: 'Ladder them by year', href: '/macro/bond-ladder' },
    ],
    note: 'Bills are sold at a discount instead of paying coupons; the auction card shows both figures.',
  },
  {
    id: 'tips',
    name: 'Inflation-protected Treasuries (TIPS)',
    whoBorrows: 'The US federal government.',
    backing: 'Same full faith and credit; the principal follows the Consumer Price Index, so the yield quoted is a REAL yield, on top of inflation.',
    incomeTax: 'Interest is state-exempt like other Treasuries, but each year\u2019s inflation adjustment to principal is taxable in the year it accrues, before any cash arrives.',
    inApp: [
      { label: 'Expected inflation, read off the two curves', href: '/macro/rates' },
      { label: 'TIP and VTIP in the fund registry', href: '/funds?category=bond' },
    ],
    note: null,
  },
  {
    id: 'savings',
    name: 'US savings bonds (Series I and EE)',
    whoBorrows: 'The US federal government.',
    backing: 'Full faith and credit — but unlike every other kind here, a savings bond cannot be traded: it is bought from and redeemed by the Treasury only.',
    incomeTax: 'Interest is state-exempt, and federal tax can be deferred until the bond is cashed.',
    inApp: [{ label: 'Current rates and rules, on the ladder page', href: '/macro/bond-ladder' }],
    note: 'Purchase-only at TreasuryDirect, with yearly purchase limits; the card on the ladder page carries the figures and their dates.',
  },
  {
    id: 'agency-mbs',
    name: 'Agency and mortgage-backed bonds',
    whoBorrows: 'US government agencies and pools of home mortgages they guarantee.',
    backing: 'The agency\u2019s guarantee covers the credit; the payment TIMING is not guaranteed — homeowners repay early when rates fall, which is when reinvesting hurts most.',
    incomeTax: 'Interest is ordinary income, federal and state — agency paper does not inherit the Treasury state exemption as a rule.',
    inApp: [{ label: 'VMBS in the fund registry', href: '/funds?category=bond' }],
    note: 'Monthly payments mix interest with returned principal, so the cash flow is not a coupon.',
  },
  {
    id: 'corporate',
    name: 'Investment-grade corporate bonds',
    whoBorrows: 'Companies rated investment grade by the rating agencies.',
    backing: 'The company\u2019s promise to pay — the yield above Treasuries is the market\u2019s price on that credit.',
    incomeTax: 'Interest is ordinary income, federal and state; bond interest is never a qualified dividend.',
    inApp: [
      { label: 'LQD and VCSH in the fund registry', href: '/funds?category=bond' },
      { label: 'Corporate maturity ETFs as ladder rungs', href: '/macro/bond-ladder' },
    ],
    note: null,
  },
  {
    id: 'high-yield',
    name: 'High-yield (below investment grade)',
    whoBorrows: 'Companies rated below investment grade.',
    backing: 'The same corporate promise with a weaker rating — the higher stated yield is the market\u2019s price on a higher chance of default.',
    incomeTax: 'Interest is ordinary income, federal and state.',
    inApp: [{ label: 'HYG in the fund registry', href: '/funds?category=bond' }],
    note: 'In a crisis these trade more like stocks than like Treasuries — the Portfolio Builder says the same when a plan reaches for them.',
  },
  {
    id: 'municipal',
    name: 'Municipal bonds',
    whoBorrows: 'States, cities and their agencies.',
    backing: 'The issuer\u2019s taxes or a named project\u2019s revenue, depending on the bond.',
    incomeTax: 'Interest is generally exempt from federal income tax; your own state may exempt only its own issuers, and some munis are taxable under the alternative minimum tax — the maturity-ETF index here is AMT-free.',
    inApp: [
      { label: 'MUB, VTEB and TFI in the fund registry', href: '/funds?category=bond' },
      { label: 'Municipal maturity ETFs as ladder rungs', href: '/macro/bond-ladder' },
    ],
    note: 'The tax-equivalent-yield calculator on the muni fund pages is the arithmetic that makes a muni yield comparable to a taxable one.',
  },
  {
    id: 'international',
    name: 'International and emerging-market bonds',
    whoBorrows: 'Foreign governments and companies, in dollars or their own currencies.',
    backing: 'The issuer\u2019s promise under its own law; a local-currency bond adds the currency\u2019s moves on top of the bond\u2019s.',
    incomeTax: 'Interest is ordinary income; foreign withholding may be taken first, with a credit or deduction possibly available on your return.',
    inApp: [{ label: 'BNDX, EMB, VWOB and EMLC in the fund registry', href: '/funds?category=bond' }],
    note: null,
  },
  {
    id: 'cd',
    name: 'Certificates of deposit (CDs)',
    whoBorrows: 'A bank — a CD is a deposit, not a bond.',
    backing: 'FDIC insurance up to its per-depositor, per-bank limit, which no bond of any kind carries.',
    incomeTax: 'Interest is fully taxable as ordinary income, federal and state, in the year it is credited.',
    inApp: [{ label: 'CD rungs on the ladder page', href: '/macro/bond-ladder' }],
    note: 'There is no market price day to day — cashing one early forfeits interest under the CD\u2019s own terms instead.',
  },
  {
    id: 'annuity',
    name: 'Annuities',
    whoBorrows: 'An insurer — an annuity is an insurance contract, not debt.',
    backing: 'The insurer\u2019s solvency, with state guaranty associations behind it up to state limits; there is no FDIC insurance.',
    incomeTax: 'Growth is tax-deferred and comes out as ordinary income; the annuities section below has the kinds.',
    inApp: [{ label: 'The annuities section of the ladder page', href: '/macro/bond-ladder' }],
    note: 'A life annuity pools longevity — payments for as long as you live — which no bond or ladder can promise.',
  },
]
