// Annuity facts + quote arithmetic — pure, tested (T-486, D254, 2026-12-22).
//
// There is no keyless annuity-rate feed anywhere: quotes are personalized by
// age and state, and the aggregators are commercial. So annuities are covered
// as FACTS (the kinds, how they differ from bonds and CDs, their tax character
// as kinds), plus a CALCULATOR over a quote the user already has — arithmetic
// on their own figures in the options-calculator posture (D93), with no
// verdict. Counsel reviews the shape before launch (brief A18).
//
// ⚠ THE ONE NUMBER PEOPLE MISREAD: an annuity's "payout rate" is not a yield.
// A par yield is interest on money you still own; a payout rate counts your
// own premium coming back inside each payment. Every surface showing the
// implied rate carries that sentence (ANNUITY_RATE_NOT_YIELD), held by test.

export const ANNUITY_RATE_NOT_YIELD =
  'A payout rate is not a yield: part of each payment is your own premium coming back, while a bond yield is interest on money you still own.'

export interface AnnuityKindFact {
  id: 'fixed' | 'fixed-indexed' | 'variable' | 'immediate' | 'deferred-income'
  name: string
  what: string
}

export const ANNUITY_KINDS: AnnuityKindFact[] = [
  {
    id: 'fixed',
    name: 'Fixed annuity (MYGA)',
    what: 'The insurer credits a rate it guarantees for a set number of years — the shape closest to a CD, backed by the insurer rather than FDIC insurance.',
  },
  {
    id: 'fixed-indexed',
    name: 'Fixed-indexed annuity',
    what: 'Credits interest by a formula tied to an index, with caps and participation limits set by the insurer; the formula, not the index, decides what is credited.',
  },
  {
    id: 'variable',
    name: 'Variable annuity',
    what: 'The value rides investment subaccounts and can fall; variable annuities are securities, regulated by the SEC, unlike the other kinds.',
  },
  {
    id: 'immediate',
    name: 'Immediate annuity (SPIA)',
    what: 'A premium paid once buys payments that start now and usually run for life; payments pool longevity across buyers, which no bond or CD does.',
  },
  {
    id: 'deferred-income',
    name: 'Deferred income annuity',
    what: 'A premium paid now buys payments that start at a chosen later age; deferral buys a higher payment than an immediate annuity would.',
  },
]

/** How annuities differ from bond and CD rungs — facts, not advice. */
export const ANNUITY_FACTS: string[] = [
  'An annuity is an insurance contract, not a security (variable annuities excepted) — it is regulated by your state insurance department.',
  'Payments depend on the insurer staying solvent: there is no FDIC insurance. State guaranty associations cover claims up to limits that vary by state.',
  'Most contracts charge surrender fees for withdrawals in the early years, so money in an annuity is not liquid the way a fund is.',
  'A life annuity pools longevity: payments continue however long you live, which no ladder can promise — and stop at death unless a guarantee period or survivor option says otherwise.',
  'Quotes are personal — they depend on your age, state and the options chosen — so no general rate table can stand in for one.',
]

/** Tax character as KINDS — no rates, no dollar figures (taxCharacter.ts discipline). */
export const ANNUITY_TAX_CHARACTER: string[] = [
  'Growth inside an annuity is tax-deferred; gains come out as ordinary income, never as capital gains.',
  'Payments from an immediate annuity bought with after-tax money are split by an exclusion ratio: the part returning your own premium is not taxed, the rest is ordinary income.',
  'Taking gains out before the age federal law sets for retirement accounts can add an early-withdrawal tax on top of ordinary income tax.',
  'In an IRA or 401(k), an annuity adds no extra tax deferral — the account is already deferred.',
]

export interface AnnuityQuoteInputs {
  /** The single premium the quote is for. */
  premiumUsd: number
  /** The quoted payment, monthly. */
  monthlyPayoutUsd: number
  /** How many years of payments to lay out in the schedule. */
  scheduleYears?: number
}

export interface AnnuityScheduleYear {
  yearNumber: number
  cumulativePaidUsd: number
  /** Cumulative payments as a share of the premium, percent. */
  pctOfPremium: number
}

export interface AnnuityQuoteResult {
  ok: boolean
  reason: string | null
  annualPayoutUsd: number
  /** Annual payout over premium, percent — a payout rate, NOT a yield. */
  impliedPayoutRatePct: number
  /** Years of payments until cumulative payouts equal the premium. */
  yearsToReturnPremium: number
  schedule: AnnuityScheduleYear[]
  /** The sentence every surface showing the rate must carry. */
  rateNote: string
}

const EMPTY: Omit<AnnuityQuoteResult, 'ok' | 'reason'> = {
  annualPayoutUsd: 0,
  impliedPayoutRatePct: 0,
  yearsToReturnPremium: 0,
  schedule: [],
  rateNote: ANNUITY_RATE_NOT_YIELD,
}

export function computeAnnuityQuote(inputs: AnnuityQuoteInputs): AnnuityQuoteResult {
  const { premiumUsd, monthlyPayoutUsd } = inputs
  if (!Number.isFinite(premiumUsd) || premiumUsd <= 0) {
    return { ok: false, reason: 'Enter the quoted premium, above zero.', ...EMPTY }
  }
  if (!Number.isFinite(monthlyPayoutUsd) || monthlyPayoutUsd <= 0) {
    return { ok: false, reason: 'Enter the quoted monthly payment, above zero.', ...EMPTY }
  }
  const annual = Math.round(monthlyPayoutUsd * 12 * 100) / 100
  const rate = Math.round((annual / premiumUsd) * 10000) / 100
  const breakeven = Math.round((premiumUsd / annual) * 10) / 10
  const years = Math.max(1, Math.min(60, Math.round(inputs.scheduleYears ?? 30)))
  const schedule: AnnuityScheduleYear[] = Array.from({ length: years }, (_, i) => {
    const cum = Math.round(annual * (i + 1) * 100) / 100
    return {
      yearNumber: i + 1,
      cumulativePaidUsd: cum,
      pctOfPremium: Math.round((cum / premiumUsd) * 1000) / 10,
    }
  })
  return {
    ok: true,
    reason: null,
    annualPayoutUsd: annual,
    impliedPayoutRatePct: rate,
    yearsToReturnPremium: breakeven,
    schedule,
    rateNote: ANNUITY_RATE_NOT_YIELD,
  }
}
