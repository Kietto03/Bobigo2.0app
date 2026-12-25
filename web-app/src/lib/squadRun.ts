import type { TeamLang } from '@/lib/team'

/** Squad runs: their data, prompts and what the meeting table shows of them. */

export type RunStatus = 'running' | 'done' | 'failed' | 'stopped' | 'interrupted'
export type SquadStep = {
  memberId: string
  /** Kept with the run so history still reads after a colleague is deleted. */
  name: string
  content: string
  status: 'running' | 'done' | 'error'
  startedAt: number
  finishedAt?: number
}
export type SquadRun = {
  id: string
  squadId: string
  prompt: string
  status: RunStatus
  /** The lead's plan is the first step; the others follow in turn. */
  leadId: string
  leadName: string
  members: { id: string; name: string }[]
  steps: SquadStep[]
  answer: string
  answerStartedAt?: number
  startedAt: number
  finishedAt?: number
  error?: string
}

export type Phase = 'plan' | 'work' | 'synth' | Exclude<RunStatus, 'running'>

export function phaseOf(run: SquadRun): Phase {
  if (run.status !== 'running') return run.status
  if (run.answerStartedAt) return 'synth'
  const plan = run.steps.find((s) => s.memberId === run.leadId)
  return !plan || plan.status === 'running' ? 'plan' : 'work'
}

/** A run left `running` by an app that has since closed can never finish. */
export function markInterrupted(run: SquadRun): SquadRun {
  if (run.status !== 'running') return run
  return {
    ...run,
    status: 'interrupted',
    steps: run.steps.map((s) =>
      s.status === 'running' ? { ...s, status: 'error' as const } : s
    ),
  }
}

const fold = (s: string) =>
  s
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/đ/gi, 'd')
    .toLowerCase()
const words = (s: string) => ` ${fold(s).replace(/[^a-z0-9]+/g, ' ').trim()} `
const unmark = (line: string) =>
  line.replace(/^[\s>*\-•\d.)#@]+/, '').replace(/\*\*|__|`/g, '').trim()

const MAX_TASK = 180

/**
 * Each member's task, read from the lead's plan. Lines addressed to a member
 * ("- Pháp chế: …", and up to two indented or bulleted lines below) are
 * trusted first; a member never addressed that way gets the line that mentions
 * only them.
 */
export function extractAssignments(
  plan: string,
  members: { id: string; name: string }[]
): Record<string, string> {
  const out: Record<string, string> = {}
  const add = (id: string, text: string) => {
    if (text) out[id] = out[id] ? `${out[id]} ${text}` : text
  }
  const afterName = (line: string) => {
    const text = unmark(line)
    const at = text.search(/[:–—-]\s/)
    return at >= 0 && at < 60 ? text.slice(at + 1).trim() : ''
  }
  const lines = plan.split(/\n+/).filter((l) => l.trim())
  // Longest name first, so "Kế toán trưởng" is not taken for "Kế toán".
  const byLength = [...members].sort((a, b) => b.name.length - a.name.length)

  let current: string | null = null
  let follow = 0
  for (const line of lines) {
    const start = words(unmark(line))
    const owner = byLength.find((m) => m.name && start.startsWith(words(m.name)))
    if (owner) {
      current = owner.id
      follow = 0
      add(owner.id, afterName(line))
    } else if (current && follow < 2 && /^(\s+|[-*•]\s)/.test(line)) {
      add(current, unmark(line))
      follow += 1
    } else {
      current = null
    }
  }
  for (const line of lines) {
    const hits = members.filter((m) => m.name && words(line).includes(words(m.name)))
    if (hits.length === 1 && !out[hits[0].id])
      add(hits[0].id, afterName(line) || unmark(line))
  }
  for (const id of Object.keys(out)) {
    const text = out[id].replace(/\s+/g, ' ').trim()
    out[id] = text.length > MAX_TASK ? `${text.slice(0, MAX_TASK - 1)}…` : text
  }
  return out
}

/** The end of a streaming answer as one line of plain text. */
export function snippet(text: string, max = 90): string {
  const plain = text
    .replace(/```[\s\S]*?(```|$)/g, ' ⌗ ')
    .replace(/[#*_`>|]/g, '')
    .replace(/\s+/g, ' ')
    .trim()
  return plain.length > max ? `…${plain.slice(-max)}` : plain
}

export type SeatState =
  | 'waiting' | 'queued' | 'thinking' | 'writing' | 'watching'
  | 'done' | 'error' | 'idle'
export type Seat = {
  id: string
  name: string
  isLead: boolean
  state: SeatState
  task: string
  snippet: string
}

/** What each person at the table is doing right now, lead first. */
export function seatsOf(run: SquadRun): Seat[] {
  const phase = phaseOf(run)
  const plan = run.steps.find((s) => s.memberId === run.leadId)
  const tasks = extractAssignments(plan?.content ?? '', run.members)
  const people = [{ id: run.leadId, name: run.leadName }, ...run.members]
  return people.map(({ id, name }) => {
    const isLead = id === run.leadId
    const step = run.steps.find((s) => s.memberId === id)
    const text = isLead && phase === 'synth' ? run.answer : (step?.content ?? '')
    let state: SeatState
    if (isLead && phase === 'synth') state = text ? 'writing' : 'thinking'
    else if (!step)
      state = run.status !== 'running' ? 'idle' : phase === 'plan' ? 'waiting' : 'queued'
    else if (step.status === 'running') state = step.content ? 'writing' : 'thinking'
    else if (step.status === 'error') state = 'error'
    else state = isLead && phase === 'work' ? 'watching' : 'done'
    return {
      id,
      name,
      isLead,
      state,
      task: isLead ? '' : (tasks[id] ?? ''),
      snippet: snippet(text),
    }
  })
}

export const planPrompt = (prompt: string, names: string[], lang: TeamLang) =>
  lang === 'en'
    ? `Request: ${prompt}\n\nSpecialists available: ${names.join(', ')}\n\nProvide a brief delegation plan. Write one line per specialist in the form "- <Name>: <task>", then at most one line of shared context. Do not do the specialists' work yourself.`
    : `Yêu cầu: ${prompt}\n\nCác chuyên gia: ${names.join(', ')}\n\nĐưa ra kế hoạch phân công ngắn gọn. Viết mỗi chuyên gia một dòng theo dạng "- <Tên>: <việc cần làm>", sau đó tối đa một dòng bối cảnh chung. Không làm thay phần việc của chuyên gia.`

export const taskPrompt = (
  prompt: string,
  plan: string,
  task: string,
  lang: TeamLang
) =>
  lang === 'en'
    ? `Delegation plan:\n${plan}\n\nOriginal request: ${prompt}${task ? `\n\nYour part: ${task}` : ''}\n\nDo only your part and answer directly, without asking questions.`
    : `Kế hoạch phân công:\n${plan}\n\nYêu cầu gốc: ${prompt}${task ? `\n\nPhần việc của bạn: ${task}` : ''}\n\nChỉ làm phần việc của bạn và trả lời thẳng, không hỏi lại.`

export const synthPrompt = (
  prompt: string,
  answers: { name: string; content: string }[],
  lang: TeamLang
) => {
  const all = answers.map((a) => `[${a.name}]\n${a.content}`).join('\n\n')
  return lang === 'en'
    ? `Original request: ${prompt}\n\nSpecialist answers:\n${all}\n\nCombine them into one clear final answer. Resolve overlaps and contradictions, and do not add facts nobody gave.`
    : `Yêu cầu gốc: ${prompt}\n\nCâu trả lời của các chuyên gia:\n${all}\n\nHãy tổng hợp thành một câu trả lời cuối cùng rõ ràng. Xử lý phần trùng hoặc mâu thuẫn, không thêm thông tin mà không ai đưa ra.`
}
