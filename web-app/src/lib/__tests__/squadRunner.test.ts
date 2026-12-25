import { beforeEach, describe, expect, it, vi } from 'vitest'

const h = vi.hoisted(() => ({ streamText: vi.fn(), createModel: vi.fn(), model: {} as unknown }))
vi.mock('ai', () => ({ streamText: h.streamText }))
vi.mock('@/lib/model-factory', () => ({ ModelFactory: { createModel: h.createModel } }))
vi.mock('@/hooks/useModelProvider', () => ({
  useModelProvider: {
    getState: () => ({
      selectedModel: h.model,
      selectedProvider: 'llamacpp',
      getProviderByName: () => ({ provider: 'llamacpp' }),
    }),
  },
}))

import { useTeam, MAX_RUNS_PER_SQUAD } from '@/hooks/useTeam'
import { runSquad, stopSquad, useActiveRuns, withoutReasoning } from '../squadRunner'
import type { Squad } from '../team'

const squad: Squad = { id: 's', name: 'S', emoji: '', description: '', leadId: 'lead', memberIds: ['a', 'b'] }
const people = ['lead', 'a', 'b'].map((id) => ({
  id, name: id.toUpperCase(), instructions: `I am ${id}`, created_at: 0, parameters: {},
}))
type Call = { system: string; prompt: string; abortSignal: AbortSignal; onError: (e: { error: unknown }) => void }
const answerWith = (reply: (call: Call) => string | Error) =>
  h.streamText.mockImplementation((call: Call) => ({
    textStream: (async function* () {
      const text = reply(call)
      if (text instanceof Error) call.onError({ error: text })
      else yield text
    })(),
  }))

beforeEach(() => {
  h.model = { id: 'm' }
  h.createModel.mockReset().mockResolvedValue({})
  h.streamText.mockReset()
  useTeam.setState({ squads: [squad], runs: [] })
})

describe('runSquad', () => {
  it('plans, gives each member their task in turn, then concludes', async () => {
    answerWith(({ prompt }) =>
      prompt.includes('Các chuyên gia:') ? '- A: đếm\n- B: vẽ' : prompt.includes('tổng hợp') ? 'KẾT LUẬN' : 'phần của tôi'
    )
    const run = await runSquad(squad, 'Việc', people, 'vi')
    expect(run).toMatchObject({ status: 'done', answer: 'KẾT LUẬN' })
    const calls = h.streamText.mock.calls.map(([c]) => c as Call)
    expect(calls.map((c) => c.system)).toEqual(['I am lead', 'I am a', 'I am b', 'I am lead'])
    expect(calls[1].prompt).toContain('Phần việc của bạn: đếm')
    expect(calls[2].prompt).toContain('Phần việc của bạn: vẽ')
    expect(calls[3].prompt).toContain('[A]\nphần của tôi')
    expect(useTeam.getState().runs).toEqual([run])
    expect(useActiveRuns.getState()).toEqual({})
  })

  it('goes on when one member fails', async () => {
    answerWith(({ system, prompt }) => (system === 'I am a' ? new Error('boom') : prompt.includes('tổng hợp') ? 'ok' : 'x'))
    const run = await runSquad(squad, 'Việc', people, 'vi')
    expect(run.status).toBe('done')
    expect(run.steps.map((s) => s.status)).toEqual(['done', 'error', 'done'])
  })

  it('reports why it failed when the model cannot answer', async () => {
    answerWith(() => new Error('engine down'))
    expect(await runSquad(squad, 'Việc', people, 'vi')).toMatchObject({ status: 'failed', error: 'engine down' })
    expect(h.streamText).toHaveBeenCalledTimes(1)
  })

  it('treats an empty answer as a failure, not as work done', async () => {
    answerWith(({ system }) => (system === 'I am b' ? '<think>chỉ nghĩ' : 'x'))
    const run = await runSquad(squad, 'Việc', people, 'vi')
    expect(run.steps.map((s) => s.status)).toEqual(['done', 'done', 'error'])
    answerWith(() => '')
    expect(await runSquad(squad, 'Việc', people, 'vi')).toMatchObject({ status: 'failed', error: 'noAnswer' })
  })

  it('stops on request and can run again', async () => {
    answerWith(({ system }) => {
      if (system === 'I am a') stopSquad('s')
      return 'x'
    })
    const run = await runSquad(squad, 'Việc', people, 'vi')
    expect(run.status).toBe('stopped')
    expect(h.streamText).toHaveBeenCalledTimes(2)
    answerWith(() => 'x')
    expect((await runSquad(squad, 'Việc', people, 'vi')).status).toBe('done')
  })

  it('refuses to start without a model, without members, or twice', async () => {
    answerWith(() => 'x')
    await expect(runSquad(squad, 'p', people.slice(0, 1), 'vi')).rejects.toMatchObject({ code: 'noMembers' })
    const first = runSquad(squad, 'p', people, 'vi')
    await expect(runSquad(squad, 'p', people, 'vi')).rejects.toMatchObject({ code: 'busy' })
    await first
    h.model = null
    await expect(runSquad(squad, 'p', people, 'vi')).rejects.toMatchObject({ code: 'noModel' })
  })

  it('keeps a bounded history and none for a deleted squad', async () => {
    answerWith(() => 'x')
    for (let i = 0; i < MAX_RUNS_PER_SQUAD + 2; i++) await runSquad(squad, `p${i}`, people, 'vi')
    expect(useTeam.getState().runs).toHaveLength(MAX_RUNS_PER_SQUAD)
    const last = runSquad(squad, 'late', people, 'vi')
    useTeam.getState().deleteSquad('s')
    await last
    expect(useTeam.getState().runs).toEqual([])
  })
})

it('hides reasoning, finished or not', () => {
  expect(withoutReasoning('<think>a</think>\nXin chào')).toBe('Xin chào')
  expect(withoutReasoning('<think>đang nghĩ')).toBe('')
  expect(withoutReasoning('nghĩ</think>Đáp')).toBe('Đáp')
})
