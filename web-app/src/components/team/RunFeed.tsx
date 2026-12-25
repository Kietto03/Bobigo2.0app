import type { ReactNode } from 'react'
import { Check } from 'lucide-react'
import { AvatarEmoji } from '@/containers/AvatarEmoji'
import { CopyButton } from '@/containers/CopyButton'
import { RenderMarkdown } from '@/containers/RenderMarkdown'
import { usePictureOf } from '@/hooks/useTeam'
import { useAssistant } from '@/hooks/useAssistant'
import { useTranslation } from '@/i18n/react-i18next-compat'
import { phaseOf, type SquadRun } from '@/lib/squadRun'
import { cn } from '@/lib/utils'

const PHASES = ['plan', 'work', 'synth', 'done'] as const

/** Plan → specialists → conclusion → done, or how the run ended early. */
export function PhaseSteps({ run }: { run: SquadRun }) {
  const { t } = useTranslation()
  const phase = phaseOf(run)
  const at = PHASES.findIndex((p) => p === phase)
  return (
    <ol className="flex flex-wrap items-center gap-x-4 gap-y-1 text-sm">
      {PHASES.map((p, i) => {
        const done = at > i || phase === 'done'
        return (
          <li
            key={p}
            aria-current={at === i ? 'step' : undefined}
            className={cn(
              'flex items-center gap-1.5 text-muted-foreground',
              at === i && 'font-medium text-foreground'
            )}
          >
            <span
              className={cn(
                'flex size-5 items-center justify-center rounded-full border text-xs',
                at === i && !done && 'border-primary text-primary',
                done && 'border-transparent bg-primary text-primary-foreground'
              )}
            >
              {done ? <Check className="size-3" /> : i + 1}
            </span>
            {t(`bobigo:squad.phase.${p}`)}
          </li>
        )
      })}
      {at < 0 && <li className="font-medium text-destructive">{t(`bobigo:squad.phase.${phase}`)}</li>}
    </ol>
  )
}

const seconds = (from: number, to?: number) => {
  if (!to) return ''
  const s = Math.max(1, Math.round((to - from) / 1000))
  return s < 60 ? `${s}s` : `${Math.floor(s / 60)}m ${s % 60}s`
}

function Message({
  avatar,
  name,
  label,
  time,
  text,
  streaming,
  highlight,
  children,
}: {
  avatar?: ReactNode
  name: string
  label: string
  time?: string
  text: string
  streaming?: boolean
  highlight?: boolean
  children?: ReactNode
}) {
  return (
    <article className="flex gap-3">
      <span className="flex size-8 shrink-0 items-center justify-center rounded-full bg-secondary">
        <AvatarEmoji avatar={avatar} imageClassName="size-7 object-contain" />
      </span>
      <div className={cn('min-w-0 flex-1 rounded-xl border bg-card px-4 py-3', highlight && 'border-primary/40')}>
        <header className="mb-1.5 flex items-center gap-2 text-sm">
          <b className="font-medium">{name}</b>
          <span className="text-muted-foreground">{label}</span>
          <span className="ml-auto flex items-center gap-1 text-xs text-muted-foreground">
            {time}
            {text && !streaming && <CopyButton text={text} />}
          </span>
        </header>
        {text ? (
          <RenderMarkdown content={text} isStreaming={streaming} />
        ) : (
          streaming && <span className="text-muted-foreground">…</span>
        )}
        {children}
      </div>
    </article>
  )
}

/** The job as a group chat: the brief, the plan, each part, the conclusion. */
export function RunFeed({ run }: { run: SquadRun }) {
  const { t } = useTranslation()
  const assistants = useAssistant((s) => s.assistants)
  const pictureOf = usePictureOf()
  const avatarOf = (id: string) => pictureOf(id, assistants.find((a) => a.id === id))
  return (
    <div className="space-y-4">
      <div className="ml-auto w-fit max-w-[85%] whitespace-pre-wrap rounded-2xl bg-secondary px-4 py-2.5">
        {run.prompt}
      </div>
      {run.steps.map((step) => (
        <Message
          key={step.memberId}
          avatar={avatarOf(step.memberId)}
          name={step.name}
          label={t(step.memberId === run.leadId ? 'bobigo:squad.plan' : 'bobigo:squad.member')}
          time={seconds(step.startedAt, step.finishedAt)}
          text={step.content}
          streaming={step.status === 'running'}
        >
          {step.status === 'error' && (
            <p className="mt-1 text-sm text-destructive">{t('bobigo:squad.state.error')}</p>
          )}
        </Message>
      ))}
      {run.answerStartedAt && (
        <Message
          highlight
          avatar={avatarOf(run.leadId)}
          name={run.leadName}
          label={t('bobigo:squad.answer')}
          time={seconds(run.answerStartedAt, run.finishedAt)}
          text={run.answer}
          streaming={run.status === 'running'}
        />
      )}
      {run.error && (
        <p role="alert" className="rounded-xl border border-destructive/30 bg-destructive/10 px-4 py-3 text-sm text-destructive">
          {run.error === 'noAnswer' ? t('bobigo:squad.noAnswer') : run.error}
        </p>
      )}
    </div>
  )
}
