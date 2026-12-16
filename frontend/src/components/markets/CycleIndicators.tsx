'use client'

import { useMemo } from 'react'
import Link from 'next/link'
import { useQuery } from '@tanstack/react-query'
import { Landmark, TrendingUp, Briefcase, Factory, Waypoints } from 'lucide-react'
import { SourceLine } from '@/components/ui/SourceLine'
import { ProvenanceNotice } from '@/components/ui/ProvenanceNotice'
import { useIsClient } from '@/hooks/useIsClient'
import {
  BEA_NOTICE,
  BLS_RETRIEVAL_NOTE,
  indicatorPeriodLabel,
  type IndicatorSeries,
} from '@/lib/data/economicIndicators'
import type { EconomicIndicatorsResponse } from '@/app/live-data/economic-indicators/route'
import {
  FED_DECISIONS_SOURCE_URL,
  currentFedDecision,
  fedRangeLabel,
  fedTargetRangeSeries,
  getFedDecisionsProvenance,
  recentFedDecisions,
  type FedDecision,
} from '@/lib/data/fedDecisions'
import type { YieldCurveResponse } from '@/app/live-data/treasury-yield-curve/route'
import { STALE_TIME_LONG } from '@/lib/constants'

// The cycle page's readings (T-485, D253): what the Fed decided (hand-kept
// table, nothing fetched), and the three agency readings from
// /live-data/economic-indicators. Facts with sources and dates — no phase
// verdict, no grade, no instruction.

const INDICATORS_STALE_MS = 1000 * 60 * 30 // monthly data; a half-hour is plenty

function Spark({ values, className, step = false }: { values: number[]; className: string; step?: boolean }) {
  if (values.length < 2) return null
  const w = 220
  const h = 44
  const min = Math.min(...values)
  const max = Math.max(...values)
  const span = max - min || 1
  const x = (i: number) => (i / (values.length - 1)) * w
  const y = (v: number) => h - 4 - ((v - min) / span) * (h - 8)
  const parts: string[] = []
  values.forEach((v, i) => {
    if (i === 0) parts.push(`M${x(0).toFixed(1)},${y(v).toFixed(1)}`)
    else {
      if (step) parts.push(`L${x(i).toFixed(1)},${y(values[i - 1]).toFixed(1)}`)
      parts.push(`L${x(i).toFixed(1)},${y(v).toFixed(1)}`)
    }
  })
  return (
    <svg viewBox={`0 0 ${w} ${h}`} className="w-full h-11" aria-hidden>
      <path d={parts.join(' ')} fill="none" strokeWidth="1.75" strokeLinecap="round" className={className} />
    </svg>
  )
}

function deltaLabel(series: IndicatorSeries, unit: 'pp' | 'pct-pt'): string | null {
  if (!series.latest || !series.previous) return null
  const d = Math.round((series.latest.value - series.previous.value) * 10) / 10
  const word = d > 0 ? 'up' : d < 0 ? 'down' : 'unchanged'
  if (d === 0) return `${word} from ${indicatorPeriodLabel(series.previous.period)}`
  return `${word} ${Math.abs(d).toFixed(1)} ${unit === 'pp' ? 'points' : 'percentage points'} from ${indicatorPeriodLabel(series.previous.period)}`
}

function ReadingCard({
  icon: Icon,
  title,
  what,
  series,
  sourceName,
  footer,
}: {
  icon: typeof TrendingUp
  title: string
  what: string
  series: IndicatorSeries | undefined
  sourceName: string
  footer?: string
}) {
  return (
    <div className="rounded-card border border-border bg-bg-card p-4 space-y-2">
      <div className="flex items-center gap-2">
        <Icon size={15} className="text-accent-blue" aria-hidden />
        <h3 className="text-sm font-semibold text-text-primary">{title}</h3>
      </div>
      {!series ? (
        <p className="text-xs text-text-muted">Loading…</p>
      ) : series.ok && series.latest ? (
        <>
          <p className="text-2xl font-semibold text-text-primary">
            {series.latest.value.toFixed(1)}%
            <span className="ml-2 text-xs font-normal text-text-muted">{indicatorPeriodLabel(series.latest.period)}</span>
          </p>
          <p className="text-xs text-text-secondary">{deltaLabel(series, 'pct-pt') ?? what}</p>
          <Spark values={series.points.map((p) => p.value)} className="stroke-accent-blue" />
        </>
      ) : (
        <p className="text-xs text-amber-400/90">Not available: {series.reason}</p>
      )}
      <p className="text-[11px] text-text-muted">
        {what} · {sourceName}
        {footer ? <span className="block mt-1">{footer}</span> : null}
      </p>
    </div>
  )
}

function actionWord(d: FedDecision): string {
  return d.action === 'raise' ? 'Raised to' : d.action === 'cut' ? 'Cut to' : 'Held at'
}

function FedPolicyCard({ now }: { now: Date }) {
  const current = currentFedDecision(now)
  const recent = recentFedDecisions(5, now)
  const series = fedTargetRangeSeries(now)
  const prov = getFedDecisionsProvenance(now)
  return (
    <section aria-labelledby="fed-policy-heading" className="rounded-card border border-border bg-bg-card p-4 space-y-3">
      <div className="flex items-center gap-2">
        <Landmark size={15} className="text-red-400" aria-hidden />
        <h2 id="fed-policy-heading" className="text-sm font-semibold text-text-primary">What the Fed has decided</h2>
      </div>
      <p className="text-2xl font-semibold text-text-primary">
        {fedRangeLabel(current)}
        <span className="ml-2 text-xs font-normal text-text-muted">target range since {current.date}</span>
      </p>
      <Spark values={series.map((s) => s.midPct)} className="stroke-red-400" step />
      <p className="text-[11px] text-text-muted">The range&rsquo;s midpoint across every decision listed since March 2020 — each step is one decision, not one month.</p>
      <ul className="space-y-1">
        {recent.map((d) => (
          <li key={d.date} className="text-xs text-text-secondary">
            <span className="font-medium text-text-primary">{d.date}</span> · {actionWord(d)} {fedRangeLabel(d)}
            {d.note ? <span className="text-text-muted"> — {d.note}</span> : null}
          </li>
        ))}
      </ul>
      <ProvenanceNotice
        label="Fed decisions: Federal Reserve Board"
        staleLabel="Fed decisions may be missing a meeting"
        confidence={prov.confidence}
        stale={prov.stale}
      >
        Copied by hand from the Board&rsquo;s{' '}
        <a href={FED_DECISIONS_SOURCE_URL} target="_blank" rel="noreferrer" className="underline hover:text-slate-200">press releases</a>, last
        checked against them in full on {prov.verifiedAt}. Scheduled meetings from 2022; the two unscheduled March 2020 cuts anchor the series.
      </ProvenanceNotice>
    </section>
  )
}

const SHAPE_WORDS: Record<NonNullable<YieldCurveResponse['shape']>, { label: string; color: string; blurb: string }> = {
  normal: { label: 'Normal', color: 'text-emerald-400', blurb: 'long yields above short — the usual upward slope' },
  flat: { label: 'Flat', color: 'text-amber-400', blurb: 'little slope between 2Y and 10Y — a transition state' },
  inverted: { label: 'Inverted', color: 'text-red-400', blurb: 'short yields above long — the classic recession signal, with false alarms on record' },
}

function MarketSignalsCard() {
  const { data: curve } = useQuery<YieldCurveResponse>({
    queryKey: ['treasury-yield-curve'],
    queryFn: () => fetch('/live-data/treasury-yield-curve').then((r) => r.json()),
    staleTime: STALE_TIME_LONG,
  })
  const tenYear = curve?.expectedInflation?.rows.find((r) => /\b10\b|10\s*Yr|10Y/i.test(r.label) && !/30/.test(r.label))
  return (
    <section aria-labelledby="cycle-market-heading" className="rounded-card border border-border bg-bg-card p-4 space-y-2">
      <div className="flex items-center gap-2">
        <Waypoints size={15} className="text-accent-blue" aria-hidden />
        <h2 id="cycle-market-heading" className="text-sm font-semibold text-text-primary">What the Treasury market shows</h2>
      </div>
      {!curve ? (
        <p className="text-xs text-text-muted">Loading…</p>
      ) : !curve.ok ? (
        <p className="text-xs text-amber-400/90">The official yield curve could not be read: {curve.error}</p>
      ) : (
        <ul className="space-y-1 text-xs text-text-secondary">
          {curve.shape && (
            <li>
              Curve shape: <span className={`font-medium ${SHAPE_WORDS[curve.shape].color}`}>{SHAPE_WORDS[curve.shape].label}</span>
              <span className="text-text-muted"> — {SHAPE_WORDS[curve.shape].blurb}</span>
            </li>
          )}
          {typeof curve.spread2s10s === 'number' && (
            <li>10Y − 2Y gap: <span className="font-medium text-text-primary">{curve.spread2s10s.toFixed(2)} points</span></li>
          )}
          {typeof curve.spread3m10y === 'number' && (
            <li>10Y − 3M gap: <span className="font-medium text-text-primary">{curve.spread3m10y.toFixed(2)} points</span></li>
          )}
          {tenYear && (
            <li>
              Expected inflation at 10 years: <span className="font-medium text-text-primary">{tenYear.breakevenPct.toFixed(2)}%</span>
              <span className="text-text-muted"> (ordinary minus inflation-protected yield, {curve.expectedInflation?.date})</span>
            </li>
          )}
        </ul>
      )}
      <p className="text-[11px] text-text-muted">
        Daily readings from the official treasury.gov par curve. History and each stretch below zero:{' '}
        <Link href="/macro/rates" className="underline hover:text-slate-200">Bonds &amp; Rates</Link>.
      </p>
    </section>
  )
}

export function CycleIndicators() {
  const isClient = useIsClient()
  const now = useMemo(() => (isClient ? new Date() : null), [isClient])
  const { data } = useQuery<EconomicIndicatorsResponse>({
    queryKey: ['economic-indicators'],
    queryFn: () => fetch('/live-data/economic-indicators').then((r) => r.json()),
    staleTime: INDICATORS_STALE_MS,
  })
  const retrievedDay = data?.retrievedAt ? data.retrievedAt.slice(0, 10) : null

  return (
    <div className="space-y-4">
      <div className="grid gap-4 lg:grid-cols-2">
        {now ? <FedPolicyCard now={now} /> : <div className="rounded-card border border-border bg-bg-card p-4 text-xs text-text-muted">Loading…</div>}
        <MarketSignalsCard />
      </div>
      <div className="grid gap-4 md:grid-cols-3">
        <ReadingCard
          icon={TrendingUp}
          title="Inflation (CPI)"
          what="12-month change in consumer prices, worked out from the CPI-U index"
          series={data?.inflation}
          sourceName="U.S. Bureau of Labor Statistics"
        />
        <ReadingCard
          icon={Briefcase}
          title="Unemployment"
          what="Unemployment rate, seasonally adjusted, as published"
          series={data?.unemployment}
          sourceName="U.S. Bureau of Labor Statistics"
        />
        <ReadingCard
          icon={Factory}
          title="GDP growth"
          what="Real GDP, change from the preceding quarter at an annual rate, as published"
          series={data?.gdpGrowth}
          sourceName="U.S. Bureau of Economic Analysis"
          footer={BEA_NOTICE}
        />
      </div>
      <div className="space-y-1">
        <SourceLine id="economic-indicators" asOf={data?.updatedAt} />
        {retrievedDay && (
          <p className="text-[11px] text-text-muted">
            BLS data retrieved {retrievedDay}. {BLS_RETRIEVAL_NOTE}
          </p>
        )}
      </div>
    </div>
  )
}
