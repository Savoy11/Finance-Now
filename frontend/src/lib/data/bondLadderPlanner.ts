// Bond-ladder planner engine — pure, tested (T-486, D254, 2026-12-22).
//
// Lays out a CALENDAR-MATURITY ladder: one rung per year, each rung an
// instrument kind the user picked — an individual Treasury (priced off the
// official par curve), a defined-maturity bond ETF from the catalog (its fee
// travels with it), or a CD (the FDIC's national average for the exact term,
// or a rate the user typed from their own bank or broker, which always wins).
//
// This is a CALCULATOR in the options-calculator posture (D93): it computes
// arithmetic on what the user chose and states where every figure comes from.
// It never recommends a kind, never orders rungs by attractiveness, and its
// tax lines state the KIND of treatment with no rates or dollar figures —
// lib/data/taxCharacter.ts discipline, held by test.
//
// Distinct from the Portfolio Builder's bondLadder(), which spreads a plan's
// bond sleeve across DURATION funds (SHY→IEF→BND→TLT). This one is about
// money coming back in a named year.

import { FUND_CATALOG, type FundEntry } from './fundCatalog'
import { cdNationalRateForMonths, CD_RATES_AS_OF, CD_RATES_SOURCE_LINE } from './cdRates'

export const LADDER_RUNG_KINDS = [
  'treasury',
  'treasury-etf',
  'corporate-etf',
  'municipal-etf',
  'cd',
] as const
export type LadderRungKind = (typeof LADDER_RUNG_KINDS)[number]

export const LADDER_KIND_LABELS: Record<LadderRungKind, string> = {
  treasury: 'US Treasury (bought at auction or secondhand)',
  'treasury-etf': 'Treasury maturity ETF',
  'corporate-etf': 'Corporate maturity ETF',
  'municipal-etf': 'Municipal maturity ETF',
  cd: 'Certificate of deposit',
}

/** One point of the official Treasury par curve, as the page already has it. */
export interface CurvePoint {
  years: number
  parYieldPct: number
}

export interface LadderRungChoice {
  year: number
  kind: LadderRungKind
  /** A rate the user typed from their own bank, broker or fund page. Wins over any published figure. */
  typedRatePct?: number | null
}

export interface LadderInputs {
  amountUsd: number
  rungs: LadderRungChoice[]
  /** The official par curve, passed in so the engine stays pure. */
  curve: CurvePoint[]
  /** The year "now" is in — rung horizons are measured from it. Injectable for tests. */
  currentYear: number
}

export interface RungFigure {
  valuePct: number
  label: string
  basis: 'typed' | 'par-curve' | 'par-curve-interpolated' | 'fdic-average'
  /** What the figure's source asks to be said beside it, where applicable. */
  sourceLine: string | null
}

export interface LadderRung {
  year: number
  kind: LadderRungKind
  kindLabel: string
  amountUsd: number
  /** Whole years from the current year to the rung (its horizon). */
  horizonYears: number
  figure: RungFigure | null
  /** Why there is no figure, in plain words. Null when figure is set. */
  figureUnavailable: string | null
  /** The catalog fund backing an ETF rung. */
  fund: { symbol: string; name: string; expenseRatioPct: number } | null
  /** What happens when the rung matures — a fact, not advice. */
  atMaturity: string
  /** Tax character of the rung's income, as KINDS — no rates, no dollar figures. */
  taxCharacter: string[]
}

export interface LadderPlan {
  ok: boolean
  reason: string | null
  rungs: LadderRung[]
  totalUsd: number
  /**
   * Average of the rung figures weighted by amount, over the rungs that HAVE a
   * figure — figuredPct says how much of the money that covers, so a partial
   * average is never read as the whole ladder's.
   */
  weightedAvgPct: number | null
  figuredPct: number
  /** The methods behind the figures, one line each — rendered with the plan. */
  methodNotes: string[]
}

// ─── Target-maturity fund lookup ─────────────────────────────────────────────

const ETF_BOND_KIND: Record<string, 'treasury' | 'corporate' | 'municipal'> = {
  'treasury-etf': 'treasury',
  'corporate-etf': 'corporate',
  'municipal-etf': 'municipal',
}

/** The catalog's defined-maturity fund for a year and kind, or null. */
export function targetMaturityFund(
  year: number,
  kind: LadderRungKind,
): FundEntry | null {
  const bondKind = ETF_BOND_KIND[kind]
  if (!bondKind) return null
  return (
    FUND_CATALOG.find((f) => f.terminationYear === year && f.bondKind === bondKind) ?? null
  )
}

/** Every year the catalog can ladder for a kind — drives the page's pickers. */
export function targetMaturityYears(kind: LadderRungKind): number[] {
  const bondKind = ETF_BOND_KIND[kind]
  if (!bondKind) return []
  return FUND_CATALOG.filter((f) => f.terminationYear && f.bondKind === bondKind)
    .map((f) => f.terminationYear as number)
    .sort((a, b) => a - b)
}

// ─── Par-curve pricing ───────────────────────────────────────────────────────

/**
 * The par yield at a horizon, from the official curve: the published point
 * when the horizon lands on one, else a straight line between the two nearest
 * published maturities — and the basis says which, because an interpolated
 * figure presented as a published one would overstate its authority. Outside
 * the curve's range there is no figure, never an extrapolation.
 */
export function parYieldAtYears(
  curve: CurvePoint[],
  years: number,
): { valuePct: number; interpolated: boolean } | null {
  const pts = [...curve].filter((p) => Number.isFinite(p.years) && Number.isFinite(p.parYieldPct)).sort((a, b) => a.years - b.years)
  if (pts.length === 0 || years < pts[0].years || years > pts[pts.length - 1].years) return null
  const exact = pts.find((p) => p.years === years)
  if (exact) return { valuePct: exact.parYieldPct, interpolated: false }
  const hi = pts.findIndex((p) => p.years > years)
  const a = pts[hi - 1]
  const b = pts[hi]
  const t = (years - a.years) / (b.years - a.years)
  const v = a.parYieldPct + t * (b.parYieldPct - a.parYieldPct)
  return { valuePct: Math.round(v * 100) / 100, interpolated: true }
}

// ─── Tax character (facts only — tests ban rates and dollar figures) ─────────

export const RUNG_TAX_CHARACTER: Record<LadderRungKind, string[]> = {
  treasury: [
    'Interest is taxable as ordinary income on your federal return.',
    'Interest is exempt from state and local income tax.',
  ],
  'treasury-etf': [
    'Distributions passing through US Treasury interest are generally exempt from state and local income tax; the fund reports the share each year.',
    'Selling shares, and the terminating distribution, can realize capital gains or losses.',
  ],
  'corporate-etf': [
    'Distributions are taxable as ordinary income, federal and state.',
    'Selling shares, and the terminating distribution, can realize capital gains or losses.',
  ],
  'municipal-etf': [
    'Distributions of municipal interest are generally exempt from federal income tax (the index is AMT-free); your state may still tax interest from other states.',
    'Selling shares, and the terminating distribution, can realize capital gains or losses.',
  ],
  cd: [
    'Interest is fully taxable as ordinary income, federal and state, in the year it is credited.',
  ],
}

const AT_MATURITY: Record<LadderRungKind, string> = {
  treasury: 'The Treasury repays the face value on the maturity date.',
  'treasury-etf': 'The fund terminates in December of its year and pays out its value as a final distribution.',
  'corporate-etf': 'The fund terminates in December of its year and pays out its value as a final distribution.',
  'municipal-etf': 'The fund terminates in December of its year and pays out its value as a final distribution.',
  cd: 'The bank repays the deposit with any remaining interest; cashing a CD early usually forfeits interest under its own terms.',
}

// ─── The planner ─────────────────────────────────────────────────────────────

/** Split an amount into equal cent-exact parts; the remainder cents go to the earliest rungs. */
export function splitAmountUsd(totalUsd: number, parts: number): number[] {
  if (parts <= 0 || !Number.isFinite(totalUsd) || totalUsd <= 0) return []
  const totalCents = Math.round(totalUsd * 100)
  const base = Math.floor(totalCents / parts)
  const extra = totalCents - base * parts
  return Array.from({ length: parts }, (_, i) => (base + (i < extra ? 1 : 0)) / 100)
}

function rungFigure(
  choice: LadderRungChoice,
  horizonYears: number,
  curve: CurvePoint[],
): { figure: RungFigure | null; unavailable: string | null } {
  if (choice.typedRatePct != null && Number.isFinite(choice.typedRatePct)) {
    return {
      figure: {
        valuePct: choice.typedRatePct,
        label: 'Rate you typed',
        basis: 'typed',
        sourceLine: null,
      },
      unavailable: null,
    }
  }
  if (choice.kind === 'treasury') {
    const par = parYieldAtYears(curve, horizonYears)
    if (!par) return { figure: null, unavailable: 'The official par curve has no published point at this horizon.' }
    return {
      figure: {
        valuePct: par.valuePct,
        label: par.interpolated ? 'Par yield (interpolated from the official curve)' : 'Par yield (official curve)',
        basis: par.interpolated ? 'par-curve-interpolated' : 'par-curve',
        sourceLine: 'US Department of the Treasury daily par yield curve',
      },
      unavailable: null,
    }
  }
  if (choice.kind === 'cd') {
    const months = horizonYears * 12
    const rate = cdNationalRateForMonths(months)
    if (!rate) {
      return {
        figure: null,
        unavailable: `The FDIC publishes no national average for a ${months}-month CD — type the rate your bank or broker quotes.`,
      }
    }
    return {
      figure: {
        valuePct: rate.nationalDepositRatePct,
        label: `FDIC national average, ${months}-month CD (as of ${CD_RATES_AS_OF}) — actual offers usually sit well above it`,
        basis: 'fdic-average',
        sourceLine: CD_RATES_SOURCE_LINE,
      },
      unavailable: null,
    }
  }
  // ETF rungs: no yield is shown unless typed — iShares' pages are not readable
  // by software (D141), so under D166 only the link travels with the fund.
  return {
    figure: null,
    unavailable:
      'No yield is shown for a fund whose own page cannot be read here (D166) — the fund link has the current figure, which you can type in.',
  }
}

export function buildLadderPlan(inputs: LadderInputs): LadderPlan {
  const { amountUsd, rungs, curve, currentYear } = inputs
  if (!Number.isFinite(amountUsd) || amountUsd <= 0) {
    return { ok: false, reason: 'Enter an amount above zero.', rungs: [], totalUsd: 0, weightedAvgPct: null, figuredPct: 0, methodNotes: [] }
  }
  if (rungs.length === 0) {
    return { ok: false, reason: 'Pick at least one rung year.', rungs: [], totalUsd: 0, weightedAvgPct: null, figuredPct: 0, methodNotes: [] }
  }
  const badYear = rungs.find((r) => r.year <= currentYear)
  if (badYear) {
    return {
      ok: false,
      reason: `A rung must mature after this year — ${badYear.year} is not ahead of ${currentYear}.`,
      rungs: [], totalUsd: 0, weightedAvgPct: null, figuredPct: 0, methodNotes: [],
    }
  }

  const ordered = [...rungs].sort((a, b) => a.year - b.year)
  const amounts = splitAmountUsd(amountUsd, ordered.length)

  const built: LadderRung[] = ordered.map((choice, i) => {
    const horizonYears = choice.year - currentYear
    const fund = targetMaturityFund(choice.year, choice.kind)
    const needsFund = choice.kind in ETF_BOND_KIND
    const fundMissing = needsFund && !fund
    const { figure, unavailable } = rungFigure(choice, horizonYears, curve)
    // A fund rung in a year the shelf does not cover: the D166 line would point
    // at a fund link that does not exist, so the missing fund is the reason —
    // stated once, in the line that renders whether or not a rate was typed.
    const kindInSentence =
      LADDER_KIND_LABELS[choice.kind].charAt(0).toLowerCase() + LADDER_KIND_LABELS[choice.kind].slice(1)
    const shelf = targetMaturityYears(choice.kind)
    return {
      year: choice.year,
      kind: choice.kind,
      kindLabel: LADDER_KIND_LABELS[choice.kind],
      amountUsd: amounts[i],
      horizonYears,
      figure,
      figureUnavailable: figure
        ? null
        : fundMissing
          ? 'No fund, so no published figure for this rung.'
          : unavailable,
      fund:
        needsFund && fund
          ? { symbol: fund.symbol, name: fund.name, expenseRatioPct: fund.expenseRatioPct }
          : null,
      atMaturity: fundMissing
        ? `The catalog has no ${kindInSentence} terminating in ${choice.year} — its defined-maturity funds run ${shelf[0]}–${shelf[shelf.length - 1]}.`
        : AT_MATURITY[choice.kind],
      taxCharacter: RUNG_TAX_CHARACTER[choice.kind],
    }
  })

  const figured = built.filter((r) => r.figure !== null)
  const figuredUsd = figured.reduce((s, r) => s + r.amountUsd, 0)
  const weightedAvgPct =
    figuredUsd > 0
      ? Math.round(
          (figured.reduce((s, r) => s + r.amountUsd * (r.figure as RungFigure).valuePct, 0) /
            figuredUsd) *
            100,
        ) / 100
      : null

  const methodNotes = [
    'Treasury rungs read the official daily par yield curve; a horizon between published maturities is a straight line between them, and says so.',
    `CD rungs read the FDIC's monthly national average for the exact term (as of ${CD_RATES_AS_OF}), which sits below most actual offers — a rate you type replaces it.`,
    'Fund rungs carry the fund and its expense ratio; a figure you type from the fund\u2019s own page replaces the blank.',
    'The average is over the rungs with a figure only, weighted by amount — the coverage says how much of the money that is.',
  ]

  return {
    ok: true,
    reason: null,
    rungs: built,
    totalUsd: Math.round(built.reduce((s, r) => s + r.amountUsd, 0) * 100) / 100,
    weightedAvgPct,
    figuredPct: Math.round((figuredUsd / amountUsd) * 1000) / 10,
    methodNotes,
  }
}
