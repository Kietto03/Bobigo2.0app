/* eslint-disable @typescript-eslint/no-explicit-any */
import { createFileRoute, Link, useNavigate, useParams } from '@tanstack/react-router'
import { useEffect, useMemo, useState } from 'react'
import { ArrowLeft, Pencil, RotateCcw, Trash2 } from 'lucide-react'
import { toast } from 'sonner'
import { BobigoMascot } from '@/components/BobigoMascot'
import { ConfirmDialog } from '@/components/team/ConfirmDialog'
import { Button } from '@/components/ui/button'
import { SidebarMenu } from '@/components/ui/sidebar'
import { AvatarEmoji } from '@/containers/AvatarEmoji'
import ChatInput from '@/containers/ChatInput'
import HeaderPage from '@/containers/HeaderPage'
import ThreadList from '@/containers/ThreadList'
import AddEditAssistant from '@/containers/dialogs/AddEditAssistant'
import { route } from '@/constants/routes'
import { useAssistant } from '@/hooks/useAssistant'
import { useGeneralSetting } from '@/hooks/useGeneralSetting'
import { useMascotOf, useTeam } from '@/hooks/useTeam'
import { useThreads } from '@/hooks/useThreads'
import { useTranslation } from '@/i18n/react-i18next-compat'
import { startColleagueChat } from '@/lib/colleagueChat'
import {
  MASCOT_PEOPLE,
  colleagueFromPreset,
  mascotImage,
  presetOf,
  teamLang,
} from '@/lib/team'
import { cn } from '@/lib/utils'

export const Route = createFileRoute(route.colleague as any)({
  component: ColleaguePage,
})

function ColleaguePage() {
  const { colleagueId } = useParams({ strict: false }) as { colleagueId: string }
  // Keyed: a different colleague starts with a fresh composer and dialogs.
  return <Colleague key={colleagueId} id={colleagueId} />
}

function Colleague({ id }: { id: string }) {
  const { t } = useTranslation()
  const navigate = useNavigate()
  const lang = teamLang(useGeneralSetting((s) => s.currentLanguage))
  const { assistants, loading, updateAssistant, deleteAssistant } = useAssistant()
  const threads = useThreads((s) => s.threads)
  const setCurrentThreadId = useThreads((s) => s.setCurrentThreadId)
  const setMascot = useTeam((s) => s.setMascot)
  const person = useMascotOf(id)
  const [editing, setEditing] = useState(false)
  const [deleting, setDeleting] = useState(false)
  const [starting, setStarting] = useState(false)

  const colleague = assistants.find((a) => a.id === id)
  const preset = presetOf(id)
  const text = preset?.[lang]
  const history = useMemo(
    () => Object.values(threads).filter((thread) => thread.assistants?.[0]?.id === id),
    [threads, id]
  )

  // The composer below starts a new chat, like the one on the home page.
  useEffect(() => {
    setCurrentThreadId(undefined)
  }, [setCurrentThreadId])

  const failed = (error: unknown) =>
    toast.error(
      t('bobigo:team.saveFailed', {
        error: error instanceof Error ? error.message : String(error),
      })
    )

  const header = (
    <HeaderPage>
      <Button variant="ghost" size="sm" asChild>
        <Link to={route.team as any}>
          <ArrowLeft /> {t('bobigo:team.back')}
        </Link>
      </Button>
    </HeaderPage>
  )
  if (!colleague) {
    return (
      <div className="flex h-svh w-full flex-col">
        {header}
        {!loading && (
          <p className="m-auto text-muted-foreground">{t('bobigo:team.notFound')}</p>
        )}
      </div>
    )
  }

  const askNow = async (question: string) => {
    if (starting) return
    setStarting(true)
    try {
      const threadId = await startColleagueChat(colleague, question)
      if (threadId) navigate({ to: route.threadsDetail, params: { threadId } })
      else toast.error(t('bobigo:team.noModel'))
    } catch (error) {
      failed(error)
    } finally {
      setStarting(false)
    }
  }

  return (
    <div className="flex h-svh w-full flex-col">
      {header}
      <div className="h-full overflow-y-auto px-4 pb-10 md:px-8">
        <div className="mx-auto w-full max-w-3xl">
          <div className="flex flex-col items-center text-center">
            {person ? (
              <BobigoMascot size={128} person={person} />
            ) : (
              <AvatarEmoji
                avatar={colleague.avatar ?? '👤'}
                imageClassName="size-28 object-contain"
                textClassName="text-7xl"
              />
            )}
            <h1 className="mt-2 text-2xl font-semibold">{colleague.name}</h1>
            <p className="mt-1 text-muted-foreground">{colleague.description}</p>
            {text && <p className="mt-3 max-w-xl text-sm text-muted-foreground">{text.bio}</p>}
            <div className="mt-3 flex flex-wrap justify-center gap-1">
              <Button variant="ghost" size="sm" onClick={() => setEditing(true)}>
                <Pencil /> {t('bobigo:team.edit')}
              </Button>
              {preset && (
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={() =>
                    updateAssistant({
                      ...colleagueFromPreset(preset, lang),
                      created_at: colleague.created_at,
                    })
                      .then(() => setMascot(id, preset.mascot))
                      .catch(failed)
                  }
                >
                  <RotateCcw /> {t('bobigo:team.reset')}
                </Button>
              )}
              <Button variant="ghost" size="sm" onClick={() => setDeleting(true)}>
                <Trash2 /> {t('bobigo:team.delete')}
              </Button>
            </div>
          </div>

          <div className="mt-6">
            <ChatInput showSpeedToken={false} initialMessage projectAssistantId={id} />
          </div>

          {text && (
            <section className="mt-6">
              <h2 className="mb-2 text-sm text-muted-foreground">
                {t('bobigo:team.askAbout', { name: colleague.name })}
              </h2>
              <div className="grid gap-2 sm:grid-cols-2">
                {text.starters.map((question) => (
                  <button
                    key={question}
                    type="button"
                    disabled={starting}
                    onClick={() => askNow(question)}
                    className="rounded-xl border bg-card px-3 py-2.5 text-left text-sm transition-colors hover:border-foreground/25 disabled:opacity-60"
                  >
                    {question}
                  </button>
                ))}
              </div>
            </section>
          )}

          {history.length > 0 && (
            <section className="mt-6">
              <h2 className="mb-2 text-sm text-muted-foreground">{t('bobigo:team.history')}</h2>
              <SidebarMenu>
                <ThreadList threads={history} />
              </SidebarMenu>
            </section>
          )}

          <section className="mt-6">
            <h2 className="mb-2 text-sm text-muted-foreground">{t('bobigo:team.character')}</h2>
            <div className="flex flex-wrap gap-1.5" role="radiogroup" aria-label={t('bobigo:team.character')}>
              {MASCOT_PEOPLE.map((p) => (
                <button
                  key={p}
                  type="button"
                  role="radio"
                  aria-checked={p === person}
                  aria-label={p}
                  onClick={() => setMascot(id, p)}
                  className={cn(
                    'rounded-xl border border-transparent p-1 transition-colors hover:border-border',
                    p === person && 'border-primary bg-secondary'
                  )}
                >
                  <img src={mascotImage(p)} alt="" className="size-10 object-contain" loading="lazy" />
                </button>
              ))}
            </div>
          </section>
        </div>
      </div>

      {editing && (
        <AddEditAssistant
          open
          onOpenChange={setEditing}
          editingKey={id}
          initialData={colleague}
          onSave={updateAssistant}
        />
      )}
      <ConfirmDialog
        open={deleting}
        onOpenChange={setDeleting}
        title={t('bobigo:team.deleteTitle', { name: colleague.name })}
        body={t('bobigo:team.deleteBody')}
        onConfirm={() =>
          deleteAssistant(id)
            .then(() => navigate({ to: route.team as any }))
            .catch(failed)
        }
      />
    </div>
  )
}
