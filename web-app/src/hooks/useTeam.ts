import { create } from 'zustand'
import { persist, createJSONStorage } from 'zustand/middleware'
import { backendStorage } from '@/lib/backendStorage'
import { localStorageKey } from '@/constants/localStorage'
import { markInterrupted, type SquadRun } from '@/lib/squadRun'
import { mascotImage, presetOf, type MascotPerson, type Squad } from '@/lib/team'

/** Finished runs kept per squad. */
export const MAX_RUNS_PER_SQUAD = 12

type TeamState = {
  /** The team is created once; a colleague deleted later stays deleted. */
  seeded: boolean
  /** Characters chosen by the user, by assistant id. */
  mascots: Record<string, MascotPerson>
  squads: Squad[]
  /** Newest first, across all squads. */
  runs: SquadRun[]
  setSeeded: (squads: Squad[]) => void
  setMascot: (assistantId: string, person: MascotPerson) => void
  saveSquad: (squad: Squad) => void
  deleteSquad: (id: string) => void
  setSquads: (squads: Squad[]) => void
  saveRun: (run: SquadRun) => void
  deleteRun: (id: string) => void
}

export const useTeam = create<TeamState>()(
  persist(
    (set) => ({
      seeded: false,
      mascots: {},
      squads: [],
      runs: [],
      setSeeded: (squads) => set({ seeded: true, squads }),
      setMascot: (assistantId, person) =>
        set((s) => ({ mascots: { ...s.mascots, [assistantId]: person } })),
      saveSquad: (squad) =>
        set((s) => ({
          squads: s.squads.some((q) => q.id === squad.id)
            ? s.squads.map((q) => (q.id === squad.id ? squad : q))
            : [...s.squads, squad],
        })),
      deleteSquad: (id) =>
        set((s) => ({
          squads: s.squads.filter((q) => q.id !== id),
          runs: s.runs.filter((r) => r.squadId !== id),
        })),
      setSquads: (squads) => set({ squads }),
      saveRun: (run) =>
        set((s) => {
          let kept = 0
          return {
            runs: [run, ...s.runs.filter((r) => r.id !== run.id)].filter(
              (r) => r.squadId !== run.squadId || ++kept <= MAX_RUNS_PER_SQUAD
            ),
          }
        }),
      deleteRun: (id) => set((s) => ({ runs: s.runs.filter((r) => r.id !== id) })),
    }),
    {
      name: localStorageKey.team,
      storage: createJSONStorage(() => backendStorage),
      // Async storage: rehydrated in hydrateBackendStores().
      skipHydration: true,
      merge: (persisted, current) => {
        const saved = (persisted ?? {}) as Partial<TeamState>
        return {
          ...current,
          ...saved,
          runs: (saved.runs ?? []).map(markInterrupted),
        }
      },
    }
  )
)

/** The character of a colleague: chosen, else the preset's, else none. */
export const useMascotOf = (assistantId?: string): MascotPerson | undefined =>
  useTeam((s) => (assistantId ? s.mascots[assistantId] : undefined)) ??
  presetOf(assistantId)?.mascot

/** Gives an assistant's picture: their character, else their own avatar. */
export function usePictureOf() {
  const mascots = useTeam((s) => s.mascots)
  return (id: string, assistant?: Assistant) => {
    const person = mascots[id] ?? presetOf(id)?.mascot
    return person ? mascotImage(person) : (assistant?.avatar ?? '👤')
  }
}
