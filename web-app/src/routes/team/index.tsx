/* eslint-disable @typescript-eslint/no-explicit-any */
import { createFileRoute, Link } from '@tanstack/react-router'
import { useState } from 'react'
import { Plus } from 'lucide-react'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import { SquadDialog } from '@/components/team/SquadDialog'
import { AvatarEmoji } from '@/containers/AvatarEmoji'
import HeaderPage from '@/containers/HeaderPage'
import AddEditAssistant from '@/containers/dialogs/AddEditAssistant'
import { route } from '@/constants/routes'
import { defaultAssistant, useAssistant } from '@/hooks/useAssistant'
import { useGeneralSetting } from '@/hooks/useGeneralSetting'
import { usePictureOf, useTeam } from '@/hooks/useTeam'
import { useTranslation } from '@/i18n/react-i18next-compat'
import {
  COLLEAGUES,
  DEPARTMENTS,
  colleagueFromPreset,
  colleagueId,
  presetOf,
  seating,
  teamLang,
} from '@/lib/team'

export const Route = createFileRoute(route.team as any)({
  component: TeamPage,
})

const CARD =
  'flex items-center gap-3 rounded-xl border bg-card p-3 text-left transition-colors hover:border-foreground/25'

function TeamPage() {
  const { t } = useTranslation()
  const lang = teamLang(useGeneralSetting((s) => s.currentLanguage))
  const assistants = useAssistant((s) => s.assistants)
  const addAssistant = useAssistant((s) => s.addAssistant)
  const pictureOf = usePictureOf()
  const { seeded, squads, saveSquad } = useTeam()
  const [adding, setAdding] = useState(false)
  const [addingSquad, setAddingSquad] = useState(false)

  const deptOf = (a: Assistant) => presetOf(a.id)?.dept ?? 'custom'
  const colleagues = assistants
    .filter((a) => a.id !== defaultAssistant.id)
    .sort((a, b) => DEPARTMENTS.indexOf(deptOf(a)) - DEPARTMENTS.indexOf(deptOf(b)))
  const have = new Set(assistants.map((a) => a.id))
  const removed = seeded ? COLLEAGUES.filter((p) => !have.has(colleagueId(p.id))) : []

  return (
    <div className="flex h-svh w-full flex-col">
      <HeaderPage>
        <span className="font-medium">{t('bobigo:team.title')}</span>
      </HeaderPage>
      <div className="h-full overflow-y-auto px-4 pb-10 md:px-8">
        <div className="mx-auto w-full max-w-5xl">
          <p className="mb-6 text-muted-foreground">{t('bobigo:team.subtitle')}</p>

          <div className="mb-3 flex items-center justify-between">
            <h2 className="text-lg font-semibold">{t('bobigo:team.squads')}</h2>
            <Button variant="outline" size="sm" onClick={() => setAddingSquad(true)}>
              <Plus /> {t('bobigo:team.addSquad')}
            </Button>
          </div>
          <div className="mb-8 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {squads.map((squad) => (
              <Link
                key={squad.id}
                to={route.squad as any}
                params={{ squadId: squad.id } as any}
                className={CARD}
              >
                <span className="text-2xl" aria-hidden="true">{squad.emoji}</span>
                <span className="min-w-0 flex-1">
                  <span className="block truncate font-medium">{squad.name}</span>
                  <span className="line-clamp-2 text-sm text-muted-foreground">
                    {squad.description}
                  </span>
                  <span className="mt-1.5 flex items-center -space-x-1.5">
                    {seating(squad).map((id) => {
                      const member = assistants.find((a) => a.id === id)
                      return (
                        member && (
                          <span
                            key={id}
                            title={member.name}
                            className="flex size-7 items-center justify-center rounded-full border bg-secondary"
                          >
                            <AvatarEmoji avatar={pictureOf(id, member)} imageClassName="size-6 object-contain" />
                          </span>
                        )
                      )
                    })}
                  </span>
                </span>
              </Link>
            ))}
          </div>

          <div className="mb-3 flex items-center justify-between">
            <h2 className="text-lg font-semibold">{t('bobigo:team.colleagues')}</h2>
            <Button variant="outline" size="sm" onClick={() => setAdding(true)}>
              <Plus /> {t('bobigo:team.add')}
            </Button>
          </div>
          <div className="mb-8 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {colleagues.map((a) => (
              <Link
                key={a.id}
                to={route.colleague as any}
                params={{ colleagueId: a.id } as any}
                className={CARD}
              >
                <span className="flex size-14 shrink-0 items-center justify-center">
                  <AvatarEmoji
                    avatar={pictureOf(a.id, a)}
                    imageClassName="size-14 object-contain"
                    textClassName="text-4xl"
                  />
                </span>
                <span className="min-w-0">
                  <span className="block truncate text-xs text-muted-foreground">
                    {t(`bobigo:team.dept.${deptOf(a)}`)}
                  </span>
                  <span className="block truncate font-medium">{a.name}</span>
                  <span className="line-clamp-2 text-sm text-muted-foreground">
                    {a.description}
                  </span>
                </span>
              </Link>
            ))}
          </div>

          {removed.length > 0 && (
            <section>
              <h3 className="mb-2 text-sm text-muted-foreground">{t('bobigo:team.removed')}</h3>
              <ul className="flex flex-wrap gap-2">
                {removed.map((p) => (
                  <li key={p.id} className="flex items-center gap-2 rounded-full border py-1 pl-3 pr-1 text-sm">
                    {p[lang].name}
                    <Button
                      variant="secondary"
                      size="xs"
                      onClick={() =>
                        addAssistant(colleagueFromPreset(p, lang)).catch((error) =>
                          toast.error(t('bobigo:team.saveFailed', { error: String(error) }))
                        )
                      }
                    >
                      {t('bobigo:team.restore')}
                    </Button>
                  </li>
                ))}
              </ul>
            </section>
          )}
        </div>
      </div>

      {adding && (
        <AddEditAssistant open onOpenChange={setAdding} editingKey={null} onSave={addAssistant} />
      )}
      {addingSquad && (
        <SquadDialog onClose={() => setAddingSquad(false)} onSave={saveSquad} />
      )}
    </div>
  )
}
