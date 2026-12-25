import { streamText, type LanguageModel } from 'ai'
import { create } from 'zustand'
import { ulid } from 'ulidx'
import { BACKGROUND_THREAD_ID, CHAT_SLOT_ID } from '@/constants/models'
import { useModelProvider } from '@/hooks/useModelProvider'
import { useTeam } from '@/hooks/useTeam'
import { renderInstructions } from '@/lib/instructionTemplate'
import { ModelFactory } from '@/lib/model-factory'
import {
  extractAssignments,
  planPrompt,
  synthPrompt,
  taskPrompt,
  type SquadRun,
  type SquadStep,
} from '@/lib/squadRun'
import type { Squad, TeamLang } from '@/lib/team'

/**
 * Runs a squad: the lead plans, each member does their part in turn, the lead
 * concludes. A run lives here rather than in the page, so it keeps going while
 * the user is elsewhere; only `stopSquad` ends it early.
 */

// Local models are often loaded with an 8K context, and the conclusion has to
// read every member's answer. Only llama.cpp gets these limits: elsewhere
// reasoning cannot be turned off, and would use them up before any answer.
const STEP_TOKENS = 1200
const ANSWER_TOKENS = 2000
/** Streamed text reaches the screen at most this often. */
const FLUSH_MS = 80

/** Runs in progress, by squad id. Finished ones move to `useTeam`. */
export const useActiveRuns = create<Record<string, SquadRun>>()(() => ({}))
const controllers = new Map<string, AbortController>()

export class SquadError extends Error {
  constructor(readonly code: 'noModel' | 'noMembers' | 'busy' | 'noAnswer') {
    super(code)
  }
}

export const stopSquad = (squadId: string) => controllers.get(squadId)?.abort()

const messageOf = (error: unknown) =>
  error instanceof Error ? error.message : String(error)

async function currentModel(): Promise<LanguageModel> {
  const { selectedModel, selectedProvider, getProviderByName } =
    useModelProvider.getState()
  const provider = selectedProvider && getProviderByName(selectedProvider)
  if (!selectedModel || !provider) throw new SquadError('noModel')
  // Members answer directly: reasoning is never shown at the table. Like other
  // background work they share the chat's slot under their own identity, so
  // the engine parks the chat's cache instead of losing it.
  const params =
    selectedProvider === 'llamacpp'
      ? {
          chat_template_kwargs: { enable_thinking: false },
          id_slot: CHAT_SLOT_ID,
          thread_id: BACKGROUND_THREAD_ID,
        }
      : {}
  return ModelFactory.createModel(selectedModel.id, provider, params)
}

/** Drops reasoning that a model writes into its answer. */
export const withoutReasoning = (text: string) =>
  text
    .replace(/<think>[\s\S]*?(<\/think>|$)/gi, '')
    .replace(/^[\s\S]*?<\/think>/i, '')
    .trimStart()

async function ask(
  model: LanguageModel,
  system: string,
  prompt: string,
  maxOutputTokens: number | undefined,
  signal: AbortSignal,
  onText: (text: string) => void
): Promise<string> {
  let raw = ''
  let shownAt = 0
  let failure: unknown
  const result = streamText({
    model,
    system,
    prompt,
    maxOutputTokens,
    abortSignal: signal,
    // The stream ends quietly on an error; this is the only place it surfaces.
    onError: ({ error }) => {
      failure = error
    },
  })
  for await (const delta of result.textStream) {
    raw += delta
    if (Date.now() - shownAt >= FLUSH_MS) {
      shownAt = Date.now()
      onText(withoutReasoning(raw))
    }
  }
  signal.throwIfAborted()
  if (failure) throw failure
  const text = withoutReasoning(raw).trim()
  if (!text) throw new SquadError('noAnswer')
  onText(text)
  return text
}

/** Starts a run and resolves with it once it has ended, however it ended. */
export async function runSquad(
  squad: Squad,
  prompt: string,
  assistants: Assistant[],
  lang: TeamLang
): Promise<SquadRun> {
  if (controllers.has(squad.id)) throw new SquadError('busy')
  const byId = new Map(assistants.map((a) => [a.id, a]))
  const lead = byId.get(squad.leadId)
  const members = squad.memberIds.flatMap((id) => byId.get(id) ?? [])
  if (!lead || members.length === 0) throw new SquadError('noMembers')
  if (!useModelProvider.getState().selectedModel) throw new SquadError('noModel')

  const limited = useModelProvider.getState().selectedProvider === 'llamacpp'
  const controller = new AbortController()
  const { signal } = controller
  controllers.set(squad.id, controller)

  let run: SquadRun = {
    id: ulid(),
    squadId: squad.id,
    prompt,
    status: 'running',
    leadId: lead.id,
    leadName: lead.name,
    members: members.map(({ id, name }) => ({ id, name })),
    steps: [],
    answer: '',
    startedAt: Date.now(),
  }
  const update = (patch: Partial<SquadRun>) => {
    run = { ...run, ...patch }
    useActiveRuns.setState({ [squad.id]: run })
  }
  const updateStep = (memberId: string, patch: Partial<SquadStep>) =>
    update({
      steps: run.steps.map((s) => (s.memberId === memberId ? { ...s, ...patch } : s)),
    })
  const step = async (who: Assistant, model: LanguageModel, text: string) => {
    update({
      steps: [
        ...run.steps,
        { memberId: who.id, name: who.name, content: '', status: 'running', startedAt: Date.now() },
      ],
    })
    try {
      const content = await ask(
        model,
        renderInstructions(who.instructions),
        text,
        limited ? STEP_TOKENS : undefined,
        signal,
        (partial) => updateStep(who.id, { content: partial })
      )
      updateStep(who.id, { content, status: 'done', finishedAt: Date.now() })
      return content
    } catch (error) {
      updateStep(who.id, { status: 'error', finishedAt: Date.now() })
      throw error
    }
  }

  update({})
  useTeam.getState().saveRun(run)
  try {
    const model = await currentModel()
    signal.throwIfAborted()
    const plan = await step(lead, model, planPrompt(prompt, members.map((m) => m.name), lang))
    const tasks = extractAssignments(plan, run.members)

    const answers: { name: string; content: string }[] = []
    let lastError: unknown
    for (const member of members) {
      try {
        const content = await step(member, model, taskPrompt(prompt, plan, tasks[member.id] ?? '', lang))
        answers.push({ name: member.name, content })
      } catch (error) {
        // One colleague failing must not sink the others' work.
        signal.throwIfAborted()
        lastError = error
      }
    }
    if (answers.length === 0) throw lastError

    update({ answerStartedAt: Date.now() })
    const answer = await ask(
      model,
      renderInstructions(lead.instructions),
      synthPrompt(prompt, answers, lang),
      limited ? ANSWER_TOKENS : undefined,
      signal,
      (partial) => update({ answer: partial })
    )
    update({ answer, status: 'done' })
  } catch (error) {
    update(
      signal.aborted
        ? { status: 'stopped' }
        : { status: 'failed', error: messageOf(error) }
    )
  } finally {
    controllers.delete(squad.id)
    run = { ...run, finishedAt: Date.now() }
    // A squad deleted mid-run takes its history with it.
    if (useTeam.getState().squads.some((s) => s.id === squad.id))
      useTeam.getState().saveRun(run)
    const active = { ...useActiveRuns.getState() }
    delete active[squad.id]
    useActiveRuns.setState(active, true)
  }
  return run
}
