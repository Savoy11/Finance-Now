'use client'

// The visual aid T-485 asked for, in the shape D253 decided: the textbook
// four-phase cycle curve, labeled as the convention it is, with NO "you are
// here" marker — a phase is a judgment the NBER makes only in hindsight, so
// the reader places themselves and the app never does. cyclePage.test.ts
// holds the page to rendering the caption below.

export const CYCLE_DIAGRAM_CAPTION =
  'The textbook four-phase convention: expansion, peak, contraction, trough. It is a teaching shape, not a measurement — real cycles differ in length and depth, and phases are only dated in hindsight (the NBER dated the 2020 recession’s end in July 2021, fifteen months after the fact). This page shows readings; it does not place today on the curve.'

const PHASES = [
  { label: 'Expansion', x: 70 },
  { label: 'Peak', x: 190 },
  { label: 'Contraction', x: 300 },
  { label: 'Trough', x: 415 },
] as const

export function CycleDiagram() {
  return (
    <section aria-labelledby="cycle-diagram-heading" className="rounded-card border border-border bg-bg-card p-4 space-y-3">
      <h2 id="cycle-diagram-heading" className="text-sm font-semibold text-text-primary">
        The cycle, as the textbook draws it
      </h2>
      <svg viewBox="0 0 480 170" role="img" aria-label="A smooth curve rising through expansion to a peak, falling through contraction to a trough, then rising again" className="w-full">
        {/* Long-run trend line the curve oscillates around. */}
        <line x1="10" y1="118" x2="470" y2="62" className="stroke-border" strokeDasharray="4 4" strokeWidth="1" />
        {/* The cycle curve: up to a peak, down to a trough, turning up again. */}
        <path
          d="M10,130 C70,118 120,50 190,42 C240,38 260,78 300,106 C340,132 380,140 415,122 C440,109 455,92 470,76"
          fill="none"
          className="stroke-accent-blue"
          strokeWidth="2.5"
          strokeLinecap="round"
        />
        {PHASES.map((p) => (
          <text key={p.label} x={p.x} y={162} textAnchor="middle" className="fill-text-muted" fontSize="11">
            {p.label}
          </text>
        ))}
        <text x="472" y="56" textAnchor="end" className="fill-text-muted" fontSize="10">
          long-run trend
        </text>
      </svg>
      <p className="text-xs leading-relaxed text-text-muted">{CYCLE_DIAGRAM_CAPTION}</p>
    </section>
  )
}
