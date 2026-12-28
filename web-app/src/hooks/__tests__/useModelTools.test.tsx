import { act, renderHook } from '@testing-library/react'
import { beforeEach, expect, it, vi } from 'vitest'

const local = vi.hoisted(() => ({ value: false }))
vi.mock('@/lib/utils', async (original) => ({
  ...(await original<typeof import('@/lib/utils')>()),
  isLocalProvider: () => local.value,
}))

import { useModelProvider } from '../useModelProvider'
import { useModelTools } from '../useModelTools'

const model = { id: 'qwen', capabilities: ['completion'] }
beforeEach(() => {
  local.value = false
  useModelProvider.setState({
    providers: [
      { provider: 'mine', active: true, settings: [], models: [model, { id: 'other' }] },
    ],
    selectedProvider: 'mine',
    selectedModel: model,
  } as never)
})

it('turns tools on for a model on a server the user added', () => {
  const { result } = renderHook(() => useModelTools())
  expect(result.current).toMatchObject({ supported: false, canEnable: true })
  act(() => result.current.enable())
  expect(result.current).toMatchObject({ supported: true, canEnable: false })
  const [first, second] = useModelProvider.getState().providers[0].models
  expect(first.capabilities).toEqual(['completion', 'tools'])
  expect(second).toEqual({ id: 'other' })
})

it('does not override what was detected for a model the app runs', () => {
  local.value = true
  const { result } = renderHook(() => useModelTools())
  expect(result.current.canEnable).toBe(false)
})
