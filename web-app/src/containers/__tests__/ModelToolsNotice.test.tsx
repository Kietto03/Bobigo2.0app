import { fireEvent, render, screen } from '@testing-library/react'
import { beforeEach, expect, it, vi } from 'vitest'

const h = vi.hoisted(() => ({
  tools: { model: { id: 'qwen' }, supported: false, canEnable: true, enable: vi.fn() },
}))
vi.mock('@/i18n/react-i18next-compat', () => ({ useTranslation: () => ({ t: (k: string) => k }) }))
vi.mock('@/hooks/useModelTools', () => ({ useModelTools: () => h.tools }))

import { ModelToolsNotice } from '../ModelToolsNotice'

beforeEach(() => Object.assign(h.tools, { supported: false, canEnable: true }))

it('turns tools on from the chat', () => {
  render(<ModelToolsNotice />)
  fireEvent.click(screen.getByText('bobigo:projectFolder.enableTools'))
  expect(h.tools.enable).toHaveBeenCalledOnce()
})

it('is silent once tools are on, and offers no button when they cannot be', () => {
  h.tools.canEnable = false
  const { rerender, container } = render(<ModelToolsNotice />)
  expect(screen.getByText('bobigo:projectFolder.toolsUnsupported')).toBeTruthy()
  expect(screen.queryByRole('button')).toBeNull()
  h.tools.supported = true
  rerender(<ModelToolsNotice key="2" />)
  expect(container).toBeEmptyDOMElement()
})
