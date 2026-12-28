'use client'

import { useMemo, useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { Layers, Plus, X } from 'lucide-react'
import { FeatureNotice } from '@/components/legal/FeatureNotice'
import type { YieldCurveResponse } from '@/app/live-data/treasury-yield-curve/route'
import {
  buildLadderPlan,
  LADDER_KIND_LABELS,
  LADDER_RUNG_KINDS,
  targetMaturityYears,
  type CurvePoint,
  type LadderRungChoice,
  type LadderRungKind,
} from '@/lib/data/bondLadderPlanner'

// The bond-ladder calculator (T-486, D254) — the options-calculator posture
// (D93): arithmetic on what the reader chose, every figure labeled with where
// it came from, no rung kind recommended over another.

const BASIS_LABELS: Record<string, string> = {
  typed: 'typed by you',
  'par-curve': 'official par curve',
  'par-curve-interpolated': 'interpolated from the official curve',
  'fdic-average': 'FDIC national average',
}

function defaultRungs(currentYear: number): LadderRungChoice[] {
  return [1, 2, 3, 4, 5].map((n) => ({ year: currentYear + n, kind: 'treasury' as LadderRungKind }))
}

export function BondLadderBuilder() {
  const currentYear = new Date().getFullYear()
  const [amountText, setAmountText] = useState('50000')
  const [rungs, setRungs] = useState<LadderRungChoice[]>(() => defaultRungs(currentYear))

  const { data: curveData } = useQuery<YieldCurveResponse>({
    queryKey: ['treasury-yield-curve'],
    queryFn: () => fetch('/live-data/treasury-yield-curve').then((r) => r.json()),
    staleTime: 1000 * 60 * 60,
  })

  const curve: CurvePoint[] = useMemo(
    () => (curveData?.latest?.points ?? []).map((p) => ({ years: p.years, parYieldPct: p.yieldPct })),
    [curveData],
  )

  const amountUsd = Number(amountText.replace(/[,$\s]/g, ''))
  const plan = useMemo(
    () => buildLadderPlan({ amountUsd, rungs, curve, currentYear }),
    [amountUsd, rungs, curve, currentYear],
  )

  const yearOptions = Array.from({ length: 15 }, (_, i) => currentYear + 1 + i)

  const setRung = (i: number, patch: Partial<LadderRungChoice>) =>
    setRungs((rs) => rs.map((r, j) => (j === i ? { ...r, ...patch } : r)))

  return (
    <section aria-labelledby="ladder-builder-heading" className="rounded-card border border-border bg-bg-card p-4 space-y-4">
      <div className="flex items-center gap-2">
        <Layers size={15} className="text-accent-blue" aria-hidden />
        <h2 id="ladder-builder-heading" className="text-sm font-semibold text-text-primary">Lay out a ladder</h2>
      </div>
      <p className="text-xs leading-relaxed text-text-muted">
        One rung per year, the amount split evenly. Pick each rung&apos;s kind yourself — a Treasury priced off
        the official curve, a maturity ETF from the fund registry, or a CD at the FDIC&apos;s national average —
        and type a rate wherever you have a real quote, which always replaces the published figure.
      </p>

      <div className="flex flex-wrap items-end gap-3">
        <label className="text-xs text-text-secondary">
          Amount to spread (USD)
          <input
            type="text" inputMode="decimal" value={amountText}
            onChange={(e) => setAmountText(e.target.value)}
            className="mt-1 block w-36 rounded border border-border bg-bg-elevated px-2 py-1.5 text-sm text-text-primary"
          />
        </label>
        <button
          type="button"
          onClick={() => setRungs((rs) => {
            const last = rs[rs.length - 1]
            const nextYear = last ? last.year + 1 : currentYear + 1
            return [...rs, { year: Math.min(nextYear, currentYear + 15), kind: last?.kind ?? 'treasury' }]
          })}
          className="flex items-center gap-1 rounded border border-border bg-bg-elevated px-2.5 py-1.5 text-xs text-text-secondary hover:border-border-hover"
        >
          <Plus size={13} aria-hidden /> Add a rung
        </button>
      </div>

      <div className="space-y-2">
        {rungs.map((r, i) => (
          <div key={i} className="flex flex-wrap items-center gap-2 rounded border border-border bg-bg-elevated px-3 py-2">
            <select
              aria-label={`Rung ${i + 1} year`} value={r.year}
              onChange={(e) => setRung(i, { year: Number(e.target.value) })}
              className="rounded border border-border bg-bg-card px-2 py-1 text-xs text-text-primary"
            >
              {yearOptions.map((y) => <option key={y} value={y}>{y}</option>)}
            </select>
            <select
              aria-label={`Rung ${i + 1} kind`} value={r.kind}
              onChange={(e) => setRung(i, { kind: e.target.value as LadderRungKind })}
              className="min-w-0 flex-1 rounded border border-border bg-bg-card px-2 py-1 text-xs text-text-primary"
            >
              {LADDER_RUNG_KINDS.map((k) => {
                const years = targetMaturityYears(k)
                const unavailable = years.length > 0 && !years.includes(r.year)
                return (
                  <option key={k} value={k}>
                    {LADDER_KIND_LABELS[k]}{unavailable ? ' — no fund for this year' : ''}
                  </option>
                )
              })}
            </select>
            <input
              type="text" inputMode="decimal" placeholder="rate %"
              aria-label={`Rung ${i + 1} typed rate, percent`}
              value={r.typedRatePct ?? ''}
              onChange={(e) => {
                const v = e.target.value.trim()
                setRung(i, { typedRatePct: v === '' ? null : Number(v) })
              }}
              className="w-20 rounded border border-border bg-bg-card px-2 py-1 text-xs text-text-primary"
            />
            <button
              type="button" aria-label={`Remove rung ${i + 1}`}
              onClick={() => setRungs((rs) => rs.filter((_, j) => j !== i))}
              className="text-text-muted hover:text-text-secondary"
            >
              <X size={13} aria-hidden />
            </button>
          </div>
        ))}
      </div>

      {!plan.ok && plan.reason && (
        <p className="text-xs text-amber-400">{plan.reason}</p>
      )}

      {plan.ok && (
        <>
          <div className="flex flex-wrap gap-4 rounded border border-border bg-bg-elevated px-3 py-2 text-xs">
            <span className="text-text-secondary">
              Total <span className="font-semibold text-text-primary">${plan.totalUsd.toLocaleString()}</span>
            </span>
            <span className="text-text-secondary">
              Average of the figured rungs{' '}
              <span className="font-semibold text-text-primary">
                {plan.weightedAvgPct != null ? `${plan.weightedAvgPct.toFixed(2)}%` : '—'}
              </span>{' '}
              covering {plan.figuredPct}% of the money
            </span>
          </div>

          <ul className="space-y-2">
            {/* The index belongs in the key: two rungs can share year and kind. */}
            {plan.rungs.map((rung, i) => (
              <li key={`${rung.year}-${rung.kind}-${i}`} className="rounded border border-border bg-bg-elevated p-3 text-xs space-y-1.5">
                <div className="flex flex-wrap items-baseline gap-2">
                  <span className="text-sm font-semibold text-text-primary">{rung.year}</span>
                  <span className="text-text-secondary">{rung.kindLabel}</span>
                  <span className="ml-auto font-medium text-text-primary">${rung.amountUsd.toLocaleString()}</span>
                </div>
                {rung.figure ? (
                  <p className="text-text-secondary">
                    <span className="font-semibold text-text-primary">{rung.figure.valuePct.toFixed(2)}%</span>{' '}
                    — {rung.figure.label}
                    <span className="ml-1 rounded bg-bg-card px-1.5 py-0.5 text-[10px] text-text-muted">
                      {BASIS_LABELS[rung.figure.basis] ?? rung.figure.basis}
                    </span>
                    {rung.figure.sourceLine && (
                      <span className="block text-[10px] text-text-muted">{rung.figure.sourceLine}</span>
                    )}
                  </p>
                ) : (
                  <p className="text-text-muted">{rung.figureUnavailable}</p>
                )}
                {rung.fund && (
                  <p className="text-text-secondary">
                    Fund:{' '}
                    <a href={`/funds/${rung.fund.symbol}`} className="text-accent-blue hover:underline">
                      {rung.fund.symbol}
                    </a>{' '}
                    {rung.fund.name} — expense ratio {rung.fund.expenseRatioPct}%
                  </p>
                )}
                <p className="text-text-muted">{rung.atMaturity}</p>
                <details>
                  <summary className="cursor-pointer text-text-muted">Tax character</summary>
                  <ul className="mt-1 list-disc space-y-0.5 pl-4 text-text-muted">
                    {rung.taxCharacter.map((line) => <li key={line}>{line}</li>)}
                  </ul>
                </details>
              </li>
            ))}
          </ul>

          <details className="text-xs text-text-muted">
            <summary className="cursor-pointer">How each figure is worked out</summary>
            <ul className="mt-1 list-disc space-y-0.5 pl-4">
              {plan.methodNotes.map((n) => <li key={n}>{n}</li>)}
            </ul>
          </details>
        </>
      )}

      <FeatureNotice feature="calculators" />
    </section>
  )
}
