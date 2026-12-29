import { describe, expect, it } from 'vitest'
import { isValid, parseISO } from 'date-fns'
import backlogRaw from '../docs/BACKLOG.md?raw'
import journalRaw from '../docs/JOURNAL.md?raw'

// Schema guard for the structured docs that the backlog/ship skills read and
// edit. If you deliberately evolve a format, change it here in the same commit.

const planFiles = Object.keys(import.meta.glob('../docs/plans/*.md')).map(
  (p) => p.replace('../docs/', ''),
)

/** Split a markdown table line into trimmed cell contents. */
function cells(line: string): string[] {
  return line.split('|').slice(1, -1).map((c) => c.trim())
}

/** Remove fenced code blocks so format examples don't parse as entries. */
function stripFences(md: string): string {
  return md.replace(/^```[\s\S]*?^```$/gm, '')
}

const DATE = /^\d{4}-\d{2}-\d{2}$/

function expectValidDate(s: string, context: string) {
  expect(s, context).toMatch(DATE)
  expect(isValid(parseISO(s)), `${context}: ${s} is not a real date`).toBe(true)
}

describe('BACKLOG.md schema', () => {
  // Biryani writes this page from docs/backlog/ (see "backlog" in .github/biryani.json)
  // and checks those files itself. The build workflow reads the Open table with a few lines of awk, so its
  // shape matters: see "Decide what to do" in Biryani's decide.sh.
  const section = (name: string) =>
    backlogRaw.split(/^## /m).find((s) => s.startsWith(`${name}\n`)) ?? ''
  const rows = (name: string) =>
    section(name).split('\n').filter((l) => /^\| B-/.test(l)).map(cells)
  const header = (name: string) =>
    cells(section(name).split('\n').find((l) => l.startsWith('| ID ')) ?? '')
  const open = rows('Open')
  const done = rows('Done')

  function expectPlan(plan: string, id: string) {
    if (plan === '') return
    const link = plan.match(/^\[Plan(?: \d+)?\]\((plans\/[a-z0-9-]+\.md)\)$/)
    expect(link, `${id}: plan cell "${plan}" must be blank or a link such as [Plan](plans/slug.md)`).not.toBeNull()
    expect(planFiles, `${id}: linked plan file missing`).toContain(link![1])
  }

  it('has an Open and a Done table with the expected columns', () => {
    expect(header('Open')).toEqual(['ID', 'Title', 'Size', 'Plan', 'Feedback', 'Needs you'])
    expect(header('Done')).toEqual(['ID', 'Title', 'Plan', 'Done'])
  })

  it('keeps every item in one of the two tables, with a unique id', () => {
    const all = backlogRaw.split('\n').filter((l) => /^\| B-/.test(l))
    expect(open.length + done.length).toBe(all.length)
    expect(all.length).toBeGreaterThanOrEqual(28)
    const ids = [...open, ...done].map((r) => r[0])
    for (const id of ids) expect(id).toMatch(/^B-\d{2,}$/)
    expect(new Set(ids).size, 'duplicate id').toBe(ids.length)
  })

  it('open rows are well-formed', () => {
    for (const row of open) {
      expect(row.length, row[0]).toBe(6)
      const [id, title, size, plan, feedback] = row
      expect(title, `${id}: empty title`).not.toBe('')
      expect(size, id).toMatch(/^[SML]$/)
      expect(['', 'ask'], `${id}: Feedback must be blank or "ask"`).toContain(feedback)
      expectPlan(plan, id)
    }
  })

  it('done rows are well-formed', () => {
    for (const row of done) {
      expect(row.length, row[0]).toBe(4)
      const [id, title, plan, status] = row
      expect(title, `${id}: empty title`).not.toBe('')
      expectPlan(plan, id)
      const shipped = status.match(/^✅ (\d{4}-\d{2}-\d{2})$/)
      expect(shipped !== null || status.startsWith('✂️'), `${id}: "${status}" must be "✅ YYYY-MM-DD" or start with ✂️`).toBe(true)
      if (shipped) expectValidDate(shipped[1], `${id} done`)
    }
  })
})

describe('JOURNAL.md schema', () => {
  const body = stripFences(journalRaw)
  const lines = body.split('\n')
  const headings = lines.filter((l) => l.startsWith('## '))

  it('has entries and each heading is "## YYYY-MM-DD — Title"', () => {
    expect(headings.length).toBeGreaterThanOrEqual(4)
    for (const h of headings) {
      const m = h.match(/^## (\d{4}-\d{2}-\d{2}) — .+$/)
      expect(m, `bad journal heading: "${h}"`).not.toBeNull()
      expectValidDate(m![1], h)
    }
  })

  it('entries are in reverse-chronological order', () => {
    const dates = headings.map((h) => h.slice(3, 13))
    for (let i = 1; i < dates.length; i++) {
      expect(dates[i] <= dates[i - 1], `entry ${dates[i]} appears below newer ${dates[i - 1]}`).toBe(true)
    }
  })

  it('Refs lines only appear directly under an entry heading', () => {
    for (let i = 0; i < lines.length; i++) {
      if (lines[i].startsWith('Refs:')) {
        expect(lines[i - 1]?.startsWith('## '), `stray Refs line: "${lines[i]}"`).toBe(true)
      }
    }
  })
})
