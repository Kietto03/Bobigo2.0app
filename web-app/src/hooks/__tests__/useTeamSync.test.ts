import { act, renderHook, waitFor } from '@testing-library/react'
import { beforeEach, expect, it, vi } from 'vitest'

const service = vi.hoisted(() => ({ createAssistant: vi.fn(), deleteAssistant: vi.fn() }))
vi.mock('@/hooks/useServiceHub', () => ({
  getServiceHub: () => ({ assistants: () => service }),
}))

import { defaultAssistant, useAssistant } from '../useAssistant'
import { useGeneralSetting } from '../useGeneralSetting'
import { useTeam } from '../useTeam'
import { useTeamSync } from '../useTeamSync'

beforeEach(() => {
  service.createAssistant.mockReset().mockResolvedValue(undefined)
  service.deleteAssistant.mockReset().mockResolvedValue(undefined)
  useAssistant.setState({ assistants: [defaultAssistant], loading: false })
  useGeneralSetting.setState({ currentLanguage: 'vn' })
  useTeam.setState({ seeded: false, squads: [], runs: [], mascots: {} })
})

const nameOf = (id: string) => useAssistant.getState().assistants.find((a) => a.id === id)?.name

it('waits for the saved assistants, then creates the team once', async () => {
  useAssistant.setState({ loading: true })
  const first = renderHook(() => useTeamSync())
  expect(service.createAssistant).not.toHaveBeenCalled()
  act(() => useAssistant.setState({ loading: false }))
  await waitFor(() => expect(useTeam.getState().seeded).toBe(true))
  expect(useAssistant.getState().assistants).toHaveLength(13)
  expect(useTeam.getState().squads).toHaveLength(5)
  first.unmount()

  await useAssistant.getState().deleteAssistant('bobigo-hr')
  service.createAssistant.mockClear()
  renderHook(() => useTeamSync())
  await act(async () => {})
  expect(service.createAssistant).not.toHaveBeenCalled()
  expect(nameOf('bobigo-hr')).toBeUndefined()
})

it('tries again next time when a colleague could not be saved', async () => {
  const warn = vi.spyOn(console, 'warn').mockImplementation(() => {})
  service.createAssistant.mockResolvedValueOnce(undefined).mockRejectedValueOnce(new Error('disk'))
  const first = renderHook(() => useTeamSync())
  await waitFor(() => expect(warn).toHaveBeenCalled())
  expect(useTeam.getState().seeded).toBe(false)
  first.unmount()
  renderHook(() => useTeamSync())
  await waitFor(() => expect(useTeam.getState().seeded).toBe(true))
  expect(useAssistant.getState().assistants).toHaveLength(13)
  warn.mockRestore()
})

it('follows the app language', async () => {
  renderHook(() => useTeamSync())
  await waitFor(() => expect(nameOf('bobigo-legal')).toBe('Pháp chế'))
  act(() => useGeneralSetting.setState({ currentLanguage: 'en' }))
  await waitFor(() => expect(nameOf('bobigo-legal')).not.toBe('Pháp chế'))
  await waitFor(() => expect(useTeam.getState().squads[0].name).toBe('Leadership desk'))
})
