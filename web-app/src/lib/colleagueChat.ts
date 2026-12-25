import { SESSION_STORAGE_PREFIX } from '@/constants/chat'
import { useModelProvider } from '@/hooks/useModelProvider'
import { useThreads } from '@/hooks/useThreads'
import { applyAssistantModel } from '@/lib/assistantModel'

/**
 * Opens a chat with a colleague that already has its first message, the way
 * the composer does. Resolves to the thread id, or null when no model is chosen.
 */
export async function startColleagueChat(
  colleague: Assistant,
  text: string
): Promise<string | null> {
  applyAssistantModel(colleague)
  const { selectedModel, selectedProvider } = useModelProvider.getState()
  if (!selectedModel) return null
  const thread = await useThreads
    .getState()
    .createThread({ id: selectedModel.id, provider: selectedProvider }, text, colleague)
  sessionStorage.setItem(
    `${SESSION_STORAGE_PREFIX.INITIAL_MESSAGE}${thread.id}`,
    JSON.stringify({ text, draft: text, files: [] })
  )
  return thread.id
}
