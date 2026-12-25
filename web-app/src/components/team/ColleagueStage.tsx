import { BobigoMascot } from '@/components/BobigoMascot'
import { ConversationColumn } from '@/components/ai-elements/conversation-column'
import { useMascotOf } from '@/hooks/useTeam'
import { usePrompt } from '@/hooks/usePrompt'
import { useTranslation } from '@/i18n/react-i18next-compat'
import { presetOf } from '@/lib/team'

type StageProps = {
  assistant?: Assistant
  /** Status of the chat, as `useChat` reports it. */
  status: string
  /** Whether the reply being streamed already has text. */
  hasText: boolean
}

/** The colleague at the top of their chat, showing what they are doing. */
export function ColleagueStage({ assistant, status, hasText }: StageProps) {
  const { t } = useTranslation()
  const person = useMascotOf(assistant?.id)
  const typing = usePrompt((s) => s.prompt.trim().length > 0)
  if (!assistant || !person) return null

  const dept = presetOf(assistant.id)?.dept
  const deptLabel = dept && t(`bobigo:team.dept.${dept}`)
  const working = status === 'submitted' || status === 'streaming'
  const doing = working
    ? hasText
      ? 'answering'
      : 'thinking'
    : status === 'error'
      ? 'error'
      : typing
        ? 'listening'
        : 'ready'
  return (
    <ConversationColumn reserveScrollGutter>
      <div className="flex items-center gap-3 border-b pb-2" data-testid="colleague-stage">
      <BobigoMascot
        size={56}
        person={person}
        mood={doing === 'answering' ? 'talking' : doing === 'thinking' ? 'thinking' : 'idle'}
      />
      <div className="min-w-0">
        <p className="truncate font-medium">
          {assistant.name}
          {deptLabel && deptLabel !== assistant.name && (
            <span className="ml-2 text-xs font-normal text-muted-foreground">
              {deptLabel}
            </span>
          )}
        </p>
        <p className="text-xs text-muted-foreground" role="status">
          {t(`bobigo:team.status.${doing}`)}
        </p>
      </div>
      </div>
    </ConversationColumn>
  )
}
