import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { beforeEach, expect, it, vi } from 'vitest'

const h = vi.hoisted(() => ({
  picked: '/Users/me/app' as unknown,
  setFolderPath: vi.fn(),
  tools: { model: { id: 'qwen' }, supported: false, canEnable: true, enable: vi.fn() },
}))
vi.mock('@/i18n/react-i18next-compat', () => ({ useTranslation: () => ({ t: (k: string) => k }) }))
vi.mock('@/hooks/useServiceHub', () => ({
  useServiceHub: () => ({ dialog: () => ({ open: async () => h.picked }) }),
}))
vi.mock('@/hooks/useThreadManagement', () => ({
  useThreadManagement: () => ({ setFolderPath: h.setFolderPath }),
}))
vi.mock('@/hooks/useModelTools', () => ({ useModelTools: () => h.tools }))
vi.mock('@/lib/coworkSync', () => ({ supportsCowork: () => true }))

import { ProjectFolder } from '../ProjectFolder'

const project = { id: 'p', name: 'P', updated_at: 1 }
beforeEach(() => {
  h.picked = '/Users/me/app'
  h.setFolderPath.mockReset().mockResolvedValue(undefined)
})

it('saves the chosen folder on the project, and nothing when cancelled', async () => {
  render(<ProjectFolder project={project} />)
  h.picked = null
  fireEvent.click(screen.getByText('common:workspace.attach'))
  await Promise.resolve()
  expect(h.setFolderPath).not.toHaveBeenCalled()
  h.picked = '/Users/me/app'
  fireEvent.click(screen.getByText('common:workspace.attach'))
  await waitFor(() => expect(h.setFolderPath).toHaveBeenCalledWith('p', '/Users/me/app'))
})

it('removes the folder and offers to turn on tools', () => {
  render(<ProjectFolder project={{ ...project, path: '/Users/me/app' }} />)
  fireEvent.click(screen.getByText('bobigo:projectFolder.enableTools'))
  expect(h.tools.enable).toHaveBeenCalled()
  fireEvent.click(screen.getByText('common:workspace.detach'))
  expect(h.setFolderPath).toHaveBeenCalledWith('p', undefined)
})
