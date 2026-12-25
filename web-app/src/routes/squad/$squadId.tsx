/* eslint-disable @typescript-eslint/no-explicit-any */
import { createFileRoute, Link, useNavigate, useParams } from '@tanstack/react-router'
import { useState } from 'react'
import { ArrowLeft, Pencil, Play, Plus, Square, Trash2 } from 'lucide-react'
import { toast } from 'sonner'
import { ConfirmDialog } from '@/components/team/ConfirmDialog'
import { LoungeTable, RunTable } from '@/components/team/MeetingTable'
import { PhaseSteps, RunFeed } from '@/components/team/RunFeed'
import { SquadDialog } from '@/components/team/SquadDialog'
import { Button } from '@/components/ui/button'
import { Textarea } from '@/components/ui/textarea'
import ComposerModelPicker from '@/containers/ComposerModelPicker'
import HeaderPage from '@/containers/HeaderPage'
import { route } from '@/constants/routes'
import { useAssistant } from '@/hooks/useAssistant'
import { useGeneralSetting } from '@/hooks/useGeneralSetting'
import { useTeam } from '@/hooks/useTeam'
import { useTranslation } from '@/i18n/react-i18next-compat'
import { SquadError, runSquad, stopSquad, useActiveRuns } from '@/lib/squadRunner'
import { seating, squadBriefs, teamLang, type Squad } from '@/lib/team'

export const Route = createFileRoute(route.squad as any)({
  component: SquadPage,
})

function SquadPage() {
  const { t } = useTranslation()
  const { squadId } = useParams({ strict: false }) as { squadId: string }
  const squad = useTeam((s) => s.squads.find((q) => q.id === squadId))
  return (
    <div className="flex h-svh w-full flex-col">
      <HeaderPage>
        <Button variant="ghost" size="sm" asChild>
          <Link to={route.team as any}>
            <ArrowLeft /> {t('bobigo:team.back')}
          </Link>
        </Button>
      </HeaderPage>
      {squad ? (
        <SquadRoom key={squad.id} squad={squad} />
      ) : (
        <p className="m-auto text-muted-foreground">{t('bobigo:squad.notFound')}</p>
      )}
    </div>
  )
}

function SquadRoom({ squad }: { squad: Squad }) {
  const { t } = useTranslation()
  const navigate = useNavigate()
  const lang = teamLang(useGeneralSetting((s) => s.currentLanguage))
  const assistants = useAssistant((s) => s.assistants)
  const allRuns = useTeam((s) => s.runs)
  const { saveSquad, deleteSquad, deleteRun } = useTeam.getState()
  const active = useActiveRuns((s) => s[squad.id])
  const [shownId, setShownId] = useState<string | null>(null)
  const [prompt, setPrompt] = useState('')
  const [editing, setEditing] = useState(false)
  const [deleting, setDeleting] = useState(false)

  const runs = allRuns.filter((r) => r.squadId === squad.id && r.id !== active?.id)
  const shown = active ?? runs.find((r) => r.id === shownId)
  const people = seating(squad).flatMap((id) => assistants.find((a) => a.id === id) ?? [])
  const ready = people.length > 1 && people.some((p) => p.id === squad.leadId)

  const start = async (brief: string) => {
    if (!brief.trim()) return
    try {
      const running = runSquad(squad, brief.trim(), assistants, lang)
      setPrompt('')
      const run = await running
      setShownId(run.id)
      if (run.status === 'stopped') return
      // The run may have finished while the user was on another page.
      const here = window.location.pathname.endsWith(`/squad/${squad.id}`)
      if (here && !document.hidden) return
      const open = {
        label: t('bobigo:squad.open'),
        onClick: () =>
          navigate({ to: route.squad as any, params: { squadId: squad.id } as any }),
      }
      if (run.status === 'done')
        toast.success(t('bobigo:squad.finished', { name: squad.name }), { action: open })
      else
        toast.error(t('bobigo:squad.failedToast', {
          name: squad.name,
          error: run.error === 'noAnswer' ? t('bobigo:squad.noAnswer') : run.error,
        }), {
          action: open,
        })
    } catch (error) {
      setPrompt(brief)
      if (!(error instanceof SquadError)) throw error
      if (error.code === 'noModel') toast.error(t('bobigo:team.noModel'))
      else if (error.code === 'noMembers') toast.error(t('bobigo:squad.missing'))
    }
  }

  return (
    <div className="h-full overflow-y-auto px-4 pb-10 md:px-8">
      <div className="mx-auto w-full max-w-4xl space-y-5">
        <div className="flex flex-wrap items-center gap-3">
          <span className="text-3xl" aria-hidden="true">{squad.emoji}</span>
          <div className="min-w-0 flex-1">
            <h1 className="truncate text-xl font-semibold">{squad.name}</h1>
            <p className="text-sm text-muted-foreground">{squad.description}</p>
          </div>
          <Button variant="ghost" size="sm" disabled={!!active} onClick={() => setEditing(true)}>
            <Pencil /> {t('bobigo:team.edit')}
          </Button>
          <Button variant="ghost" size="sm" disabled={!!active} onClick={() => setDeleting(true)}>
            <Trash2 /> {t('bobigo:team.delete')}
          </Button>
        </div>

        {shown ? (
          <>
            <div className="flex flex-wrap items-center justify-between gap-3">
              <PhaseSteps run={shown} />
              {active ? (
                <Button variant="outline" size="sm" onClick={() => stopSquad(squad.id)}>
                  <Square /> {t('bobigo:squad.stop')}
                </Button>
              ) : (
                <Button variant="outline" size="sm" onClick={() => setShownId(null)}>
                  <Plus /> {t('bobigo:squad.newBrief')}
                </Button>
              )}
            </div>
            <RunTable run={shown} />
            <RunFeed run={shown} />
          </>
        ) : ready ? (
          <>
            <LoungeTable people={people} leadId={squad.leadId} lang={lang} />
            <form
              className="rounded-2xl border bg-card p-3"
              onSubmit={(e) => {
                e.preventDefault()
                void start(prompt)
              }}
            >
              <Textarea
                className="min-h-20 resize-none border-0 bg-transparent shadow-none focus-visible:ring-0 dark:bg-transparent"
                aria-label={t('bobigo:squad.placeholder')}
                placeholder={t('bobigo:squad.placeholder')}
                value={prompt}
                onChange={(e) => setPrompt(e.target.value)}
                onKeyDown={(e) => {
                  // Enter also confirms a word in Vietnamese and other IMEs.
                  if (e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing) {
                    e.preventDefault()
                    void start(prompt)
                  }
                }}
              />
              <div className="flex items-center justify-end gap-2">
                <ComposerModelPicker useLastUsedModel />
                <Button type="submit" size="sm" disabled={!prompt.trim()}>
                  <Play /> {t('bobigo:squad.run')}
                </Button>
              </div>
            </form>
            {squadBriefs(squad, lang).length > 0 && (
              <section>
                <h2 className="mb-2 text-sm text-muted-foreground">{t('bobigo:squad.briefs')}</h2>
                <div className="grid gap-2 sm:grid-cols-3">
                  {squadBriefs(squad, lang).map((brief) => (
                    <button
                      key={brief}
                      type="button"
                      onClick={() => void start(brief)}
                      className="rounded-xl border bg-card px-3 py-2.5 text-left text-sm transition-colors hover:border-foreground/25"
                    >
                      {brief}
                    </button>
                  ))}
                </div>
              </section>
            )}
          </>
        ) : (
          <p className="rounded-xl border bg-card p-6 text-center text-muted-foreground">
            {t('bobigo:squad.missing')}
          </p>
        )}

        {!active && runs.length > 0 && (
          <section>
            <h2 className="mb-2 text-sm text-muted-foreground">{t('bobigo:squad.runs')}</h2>
            <ul className="space-y-1">
              {runs.map((run) => (
                <li key={run.id} className="flex items-center gap-1">
                  <button
                    type="button"
                    aria-current={run.id === shown?.id}
                    onClick={() => setShownId(run.id)}
                    className="flex min-w-0 flex-1 items-center gap-3 rounded-lg px-3 py-2 text-left hover:bg-secondary aria-[current=true]:bg-secondary"
                  >
                    <span className="min-w-0 flex-1 truncate">{run.prompt}</span>
                    <span className="shrink-0 text-xs text-muted-foreground">
                      {t(`bobigo:squad.phase.${run.status}`)} · {new Date(run.startedAt).toLocaleString(lang === 'vi' ? 'vi-VN' : undefined, { dateStyle: 'short', timeStyle: 'short' })}
                    </span>
                  </button>
                  <Button
                    variant="ghost"
                    size="icon-sm"
                    aria-label={t('bobigo:squad.deleteRun')}
                    title={t('bobigo:squad.deleteRun')}
                    onClick={() => deleteRun(run.id)}
                  >
                    <Trash2 />
                  </Button>
                </li>
              ))}
            </ul>
          </section>
        )}
      </div>

      {editing && (
        <SquadDialog squad={squad} onClose={() => setEditing(false)} onSave={saveSquad} />
      )}
      <ConfirmDialog
        open={deleting}
        onOpenChange={setDeleting}
        title={t('bobigo:squad.deleteTitle', { name: squad.name })}
        body={t('bobigo:squad.deleteBody')}
        onConfirm={() => {
          deleteSquad(squad.id)
          navigate({ to: route.team as any })
        }}
      />
    </div>
  )
}
