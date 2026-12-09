import { afterEach, describe, expect, it, vi } from 'vitest'
import { CONGRESS_BILLS_TOOL_NOTES, runTool, toolsForAgent } from '../tools'
import { AGENT_DEFAULTS } from '../prompts'

// T-482 (D252): the agents can read the bills moving through Congress — the
// same /live-data/congress-bills route the In Congress card shows (T-481),
// nothing fetched that the UI does not fetch. The owner's scope choices, each
// pinned here: the tool reaches the MACRO and EQUITY toolsets (and the App
// Assistant through 'all'), never the crypto one; the result carries the
// card's own caveats beside the figures (the D136 lesson); and an agent
// explains what a bill touches, never what to do about it (RP-3).

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json' } })

function stubRoute(body: unknown) {
  vi.stubGlobal('fetch', vi.fn(async (input: string | URL) => {
    const url = String(input)
    if (url.includes('/live-data/congress-bills')) return json(body)
    return json({ ok: false, error: `no stub for ${url}` }, 404)
  }))
}

afterEach(() => { vi.unstubAllGlobals() })

const feed = () => ({
  ok: true,
  sections: [
    {
      id: 'presented', ok: true, asOf: '2026-12-08',
      bills: [{ number: 'H.R.1155', title: 'An Act about markets', url: 'https://www.congress.gov/bill/119th-congress/house-bill/1155', congress: 119, actedOn: null }],
    },
    {
      id: 'house-floor', ok: true, asOf: null,
      bills: [{ number: 'S.3897', title: '', url: 'https://www.congress.gov/bill/119th-congress/senate-bill/3897', congress: 119, actedOn: '2026-12-08' }],
    },
    { id: 'senate-floor', ok: true, asOf: null, bills: [] },
  ],
  mostViewed: { ok: false, weekOf: null, bills: [] },
  updatedAt: '2026-12-09T00:00:00Z',
  source: 'Congress.gov (Library of Congress)',
})

describe('get_congress_bills — who holds it (D252)', () => {
  it('is offered to the macro and equities toolsets, and once to the assistant, never to crypto', () => {
    const names = (set: Parameters<typeof toolsForAgent>[0]) => toolsForAgent(set).map((t) => t.name)
    expect(names('macro')).toContain('get_congress_bills')
    expect(names('equities')).toContain('get_congress_bills')
    expect(names('crypto')).not.toContain('get_congress_bills')
    expect(names('all').filter((n) => n === 'get_congress_bills')).toHaveLength(1)
  })

  it('tells the agent it reports events, not stories, and bars advice in its own description', () => {
    const tool = toolsForAgent('macro').find((t) => t.name === 'get_congress_bills')
    expect(tool?.description).toMatch(/bill EVENTS/)
    expect(tool?.description).toMatch(/never say what it means for any investment/i)
  })
})

describe('get_congress_bills — what it returns', () => {
  it('passes the bills through with their links, names each stage, and carries the caveats', async () => {
    stubRoute(feed())
    const out = (await runTool('get_congress_bills', {}, 'http://x')) as Record<string, any>
    expect(out.error).toBeUndefined()
    const stages = out.sections.map((s: any) => s.stage)
    expect(stages).toEqual([
      'Presented to the President (awaiting signature or veto)',
      'On the House floor today',
      'On the Senate floor today',
    ])
    expect(out.sections[0].bills[0]).toMatchObject({
      number: 'H.R.1155', congress: 119, actedOn: null,
      url: 'https://www.congress.gov/bill/119th-congress/house-bill/1155',
    })
    // A missing date travels as null, never invented (the T-481 rule).
    expect(out.sections[0].asOf).toBe('2026-12-08')
    expect(out.sections[1].bills[0].actedOn).toBe('2026-12-08')
    expect(out.notes).toEqual(CONGRESS_BILLS_TOOL_NOTES)
    expect(out.source).toBe('Congress.gov (Library of Congress)')
  })

  it('says an empty feed that answered is a real answer, and a failed feed says nothing', async () => {
    stubRoute(feed())
    const out = (await runTool('get_congress_bills', {}, 'http://x')) as Record<string, any>
    expect(out.sections[2].note).toMatch(/real answer/)
    expect(out.mostViewed.ok).toBe(false)
    expect(out.mostViewed.note).toMatch(/could not be read/)
  })

  it('refuses to guess when no feed could be read at all', async () => {
    stubRoute({ ok: false, sections: [], mostViewed: { ok: false, weekOf: null, bills: [] } })
    const out = (await runTool('get_congress_bills', {}, 'http://x')) as Record<string, any>
    expect(out.error).toMatch(/rather than guessing/)
  })
})

describe('the notes hold the lines the owner set', () => {
  it('events-not-stories, dates never invented, empty-feed-is-an-answer, and the RP-3 line', () => {
    const all = CONGRESS_BILLS_TOOL_NOTES.join(' ')
    expect(all).toMatch(/bill EVENTS/)
    expect(all).toMatch(/pillar=legislation/)
    expect(all).toMatch(/published none/)
    expect(all).toMatch(/never what it means for any investment/)
  })
})

describe('the retooled prompts (D252)', () => {
  const prompt = (id: string) => {
    const agent = AGENT_DEFAULTS.find((a) => a.id === id)
    expect(agent, `agent ${id} exists`).toBeDefined()
    return agent!.systemPrompt
  }

  it('macro-research names the tool and holds the facts-not-advice line', () => {
    const p = prompt('macro-research')
    expect(p).toMatch(/get_congress_bills/)
    expect(p).toMatch(/GOVERNMENT ACTIONS/)
    expect(p).toMatch(/never what the reader should do about it/)
    expect(p).toMatch(/never present passage as certain/)
  })

  it('macro-screener classifies a government driver and states it as fact', () => {
    const p = prompt('macro-screener')
    expect(p).toMatch(/government\/legislative/)
    expect(p).toMatch(/get_congress_bills/)
    expect(p).toMatch(/never as what to do about it/)
  })

  it('equity-research names the tool, the risk factor, and the facts-not-advice line', () => {
    const p = prompt('equity-research')
    expect(p).toMatch(/get_congress_bills/)
    expect(p).toMatch(/pending legislation/)
    expect(p).toMatch(/GOVERNMENT ACTIONS/)
    expect(p).toMatch(/never what the reader should do about it/)
  })

  it('the assistant knows the In Congress card and the no-advice line', () => {
    const p = prompt('app-assistant')
    expect(p).toMatch(/In Congress/)
    expect(p).toMatch(/get_congress_bills/)
    expect(p).toMatch(/never what the user should do about it/)
  })

  it('no crypto agent was retooled — their prompts do not name the tool', () => {
    for (const id of ['research-analyst', 'data-scraper', 'pump-report-investigator', 'pump-report-chat']) {
      expect(prompt(id)).not.toMatch(/get_congress_bills/)
    }
  })
})
