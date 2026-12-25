import { useEffect, useRef, useState } from 'react'
import { Star } from 'lucide-react'
import { BobigoMascot } from '@/components/BobigoMascot'
import { useTeam } from '@/hooks/useTeam'
import { useTranslation } from '@/i18n/react-i18next-compat'
import { phaseOf, seatsOf, type SquadRun } from '@/lib/squadRun'
import { presetOf, type TeamLang } from '@/lib/team'
import { cn } from '@/lib/utils'

type TableSeat = {
  id: string
  name: string
  isLead: boolean
  mood: 'idle' | 'thinking' | 'talking'
  bubble?: string
  status?: string
  task?: string
}

/** Everyone behind one table; the others turn to whoever is working. */
function Table({
  caption,
  seats,
  activeId,
  onPick,
}: {
  caption: string
  seats: TableSeat[]
  activeId?: string
  onPick?: (id: string) => void
}) {
  const mascots = useTeam((s) => s.mascots)
  const active = seats.findIndex((s) => s.id === activeId)
  return (
    <section className="rounded-2xl border bg-card px-3 pb-4 pt-3">
      <p className="text-center text-sm text-muted-foreground" role="status">
        {caption}
      </p>
      <div className="mt-20 flex items-start justify-center gap-1">
        {seats.map((seat, i) => {
          const gaze = active < 0 || active === i ? undefined : active > i ? 'right' : 'left'
          const body = (
            <>
              {seat.bubble && (
                <span className="absolute bottom-full left-1/2 z-10 mb-1 w-max max-w-44 -translate-x-1/2 rounded-xl border bg-popover px-2.5 py-1.5 text-left text-xs text-popover-foreground">
                  <span className="line-clamp-3">{seat.bubble}</span>
                </span>
              )}
              <BobigoMascot
                size={92}
                person={mascots[seat.id] ?? presetOf(seat.id)?.mascot}
                mood={seat.mood}
                gaze={gaze}
              />
            </>
          )
          return (
            <div key={seat.id} className="flex min-w-0 max-w-40 flex-1 flex-col items-center text-center">
              {onPick ? (
                <button
                  type="button"
                  className="relative rounded-2xl outline-none focus-visible:ring-2 focus-visible:ring-ring"
                  aria-label={seat.name}
                  onClick={() => onPick(seat.id)}
                >
                  {body}
                </button>
              ) : (
                <span className="relative">{body}</span>
              )}
              <span className="-mt-1 h-1 w-full bg-border" aria-hidden="true" />
              <span className="mt-2 flex max-w-full items-center gap-1 text-sm font-medium">
                {seat.isLead && <Star className="size-3 shrink-0 fill-primary text-primary" />}
                <span className="truncate" title={seat.name}>{seat.name}</span>
              </span>
              {seat.status && (
                <span
                  className={cn(
                    'text-xs text-muted-foreground',
                    seat.id === activeId && 'text-primary'
                  )}
                >
                  {seat.status}
                </span>
              )}
              {seat.task && (
                <span
                  className="mt-1.5 rounded-lg bg-secondary px-2 py-1 text-left text-xs text-muted-foreground"
                  title={seat.task}
                >
                  <span className="line-clamp-3">{seat.task}</span>
                </span>
              )}
            </div>
          )
        })}
      </div>
    </section>
  )
}

/** Seats ids in table order, so the lead ends up in the middle. */
const arrange = <T extends { id: string }>(people: T[], order: string[]) =>
  order.flatMap((id) => people.find((p) => p.id === id) ?? [])

/** The table while a job is being done, or as it ended. */
export function RunTable({ run }: { run: SquadRun }) {
  const { t } = useTranslation()
  const phase = phaseOf(run)
  const people = seatsOf(run)
  const active = people.find((p) => p.state === 'writing' || p.state === 'thinking')
  const live = run.status === 'running'
  const lastDone = live ? [...people].reverse().find((p) => !p.isLead && p.state === 'done') : undefined

  const seats = people.map((p): TableSeat => {
    let bubble: string | undefined
    if (p.state === 'writing') bubble = p.snippet
    else if (p.state === 'thinking') bubble = '…'
    // The lead hands each part over; whoever just finished says so.
    else if (p.isLead && active && active.state === 'thinking')
      bubble = active.task
        ? t('bobigo:squad.handoff', { name: active.name, task: active.task })
        : t('bobigo:squad.handoffNoTask', { name: active.name })
    else if (p.id === lastDone?.id && active?.state === 'thinking')
      bubble = t('bobigo:squad.doneSay')
    return {
      id: p.id,
      name: p.name,
      isLead: p.isLead,
      mood: p.state === 'writing' ? 'talking' : p.state === 'thinking' ? 'thinking' : 'idle',
      bubble,
      status: t(`bobigo:squad.state.${p.state}`),
      task: p.task,
    }
  })
  const half = Math.ceil(run.members.length / 2)
  const ids = run.members.map((m) => m.id)
  return (
    <Table
      caption={t(`bobigo:squad.caption.${phase}`, {
        lead: run.leadName,
        name: active?.name ?? run.leadName,
      })}
      seats={arrange(seats, [...ids.slice(0, half), run.leadId, ...ids.slice(half)])}
      activeId={active?.id}
    />
  )
}

const BANTER_LINES = 5
const pick = <T,>(list: T[]): T => list[Math.floor(Math.random() * list.length)]

/** Between jobs: the team at the table, chatting among themselves. */
export function LoungeTable({
  people,
  leadId,
  lang,
}: {
  people: Assistant[]
  leadId: string
  lang: TeamLang
}) {
  const { t } = useTranslation()
  const [speaking, setSpeaking] = useState<{ id: string; text: string } | null>(null)
  const hush = useRef<ReturnType<typeof setTimeout>>(undefined)

  const say = (id: string, about: boolean) => {
    const preset = presetOf(id)?.[lang]
    const lines = preset && [
      ...preset.strengths.map((x) => t('bobigo:squad.line.strength', { x })),
      ...preset.starters.map((x) => t('bobigo:squad.line.ask', { x })),
    ]
    const banter = t(`bobigo:squad.banter.${1 + Math.floor(Math.random() * BANTER_LINES)}`)
    setSpeaking({ id, text: lines && (about || Math.random() < 0.5) ? pick(lines) : banter })
    clearTimeout(hush.current)
    hush.current = setTimeout(() => setSpeaking(null), 3600)
  }
  const latest = useRef(() => {})
  latest.current = () => {
    if (!document.hidden && people.length) say(pick(people).id, false)
  }
  useEffect(() => {
    let next = setTimeout(function chat() {
      latest.current()
      next = setTimeout(chat, 6500 + Math.random() * 4000)
    }, 1600)
    return () => {
      clearTimeout(next)
      clearTimeout(hush.current)
    }
  }, [])

  return (
    <Table
      caption={t('bobigo:squad.lounge')}
      activeId={speaking?.id}
      onPick={(id) => say(id, true)}
      seats={people.map((p) => ({
        id: p.id,
        name: p.name,
        isLead: p.id === leadId,
        mood: speaking?.id === p.id ? 'talking' : 'idle',
        bubble: speaking?.id === p.id ? speaking.text : undefined,
      }))}
    />
  )
}
