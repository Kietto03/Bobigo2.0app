import { describe, expect, it } from 'vitest'
import {
  extractAssignments,
  markInterrupted,
  phaseOf,
  seatsOf,
  snippet,
  type SquadRun,
} from '../squadRun'

const members = [
  { id: 'legal', name: 'Pháp chế' },
  { id: 'data', name: 'Phân tích dữ liệu' },
]
const run = (patch: Partial<SquadRun> = {}): SquadRun => ({
  id: 'r', squadId: 's', prompt: 'p', status: 'running', leadId: 'lead', leadName: 'Nhân sự',
  members, steps: [], answer: '', startedAt: 1, ...patch,
})
const step = (memberId: string, status: 'running' | 'done' | 'error', content = 'x') => ({
  memberId, name: memberId, content, status, startedAt: 1,
})

describe('extractAssignments', () => {
  it('reads one line per member, whatever the markdown around the name', () => {
    expect(
      extractAssignments(
        '## Kế hoạch\n- **Pháp chế**: Rà soát hợp đồng\n2. Phân tích dữ liệu – Tổng hợp số liệu',
        members
      )
    ).toEqual({ legal: 'Rà soát hợp đồng', data: 'Tổng hợp số liệu' })
  })

  it('takes the bullets under a name', () => {
    expect(
      extractAssignments('Pháp chế:\n- Đọc hợp đồng\n- Ghi rủi ro\n\nChung: gấp', members)
    ).toEqual({ legal: 'Đọc hợp đồng Ghi rủi ro' })
  })

  it('falls back to a line that mentions a single member', () => {
    expect(extractAssignments('Nhờ Pháp chế xem giúp điều khoản phạt.', members).legal).toContain('điều khoản phạt')
    expect(extractAssignments('Pháp chế và Phân tích dữ liệu cùng họp', [...members].reverse()).data).toBeUndefined()
  })

  it('does not confuse names that start the same', () => {
    const similar = [{ id: 'a', name: 'Kế toán' }, { id: 'b', name: 'Kế toán trưởng' }]
    expect(extractAssignments('- Kế toán trưởng: Duyệt\n- Kế toán: Nhập', similar)).toEqual({ a: 'Nhập', b: 'Duyệt' })
  })
})

describe('the table', () => {
  const states = (r: SquadRun) => Object.fromEntries(seatsOf(r).map((s) => [s.id, s.state]))

  it('follows a run from plan to conclusion', () => {
    expect(states(run())).toEqual({ lead: 'waiting', legal: 'waiting', data: 'waiting' })
    const planning = run({ steps: [step('lead', 'running', '')] })
    expect(phaseOf(planning)).toBe('plan')
    expect(states(planning).lead).toBe('thinking')
    const working = run({ steps: [step('lead', 'done'), step('legal', 'error'), step('data', 'running')] })
    expect(phaseOf(working)).toBe('work')
    expect(states(working)).toEqual({ lead: 'watching', legal: 'error', data: 'writing' })
    const closing = run({ steps: working.steps, answerStartedAt: 2, answer: 'a' })
    expect(phaseOf(closing)).toBe('synth')
    expect(states(closing).lead).toBe('writing')
  })

  it('shows a run cut off by closing the app as interrupted', () => {
    const cut = markInterrupted(run({ steps: [step('lead', 'running')] }))
    expect(phaseOf(cut)).toBe('interrupted')
    expect(states(cut)).toEqual({ lead: 'error', legal: 'idle', data: 'idle' })
  })
})

it('shortens markdown to its last words', () => {
  expect(snippet('## **Xin** `chào`')).toBe('Xin chào')
  expect(snippet('a'.repeat(100), 10)).toBe(`…${'a'.repeat(10)}`)
})
