import { useEffect, useRef } from 'react'
import { useAssistant } from '@/hooks/useAssistant'
import { useGeneralSetting } from '@/hooks/useGeneralSetting'
import { useTeam } from '@/hooks/useTeam'
import {
  COLLEAGUES,
  colleagueFromPreset,
  localizeColleague,
  localizeSquad,
  presetSquads,
  teamLang,
} from '@/lib/team'

/**
 * Creates the company team on the first launch, and afterwards keeps the text
 * the user never edited in the app's language.
 */
export function useTeamSync() {
  const loading = useAssistant((s) => s.loading)
  const lang = teamLang(useGeneralSetting((s) => s.currentLanguage))
  const busy = useRef(Promise.resolve())

  useEffect(() => {
    if (loading) return
    // One pass at a time: a language switch during seeding waits its turn.
    busy.current = busy.current
      .then(async () => {
        const { assistants, addAssistant, updateAssistant } = useAssistant.getState()
        const team = useTeam.getState()
        if (!team.seeded) {
          const have = new Set(assistants.map((a) => a.id))
          for (const preset of COLLEAGUES) {
            const colleague = colleagueFromPreset(preset, lang)
            if (!have.has(colleague.id)) await addAssistant(colleague)
          }
          // Last, so a failed write above is tried again on the next launch.
          team.setSeeded(presetSquads(lang))
          return
        }
        for (const assistant of assistants) {
          const next = localizeColleague(assistant, lang)
          if (next) await updateAssistant(next)
        }
        const squads = team.squads.map((s) => localizeSquad(s, lang))
        if (squads.some((s, i) => s !== team.squads[i])) team.setSquads(squads)
      })
      .catch((error) => console.warn('Failed to prepare the team:', error))
  }, [loading, lang])
}
