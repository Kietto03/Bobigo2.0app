import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { act, fireEvent, render, screen } from '@testing-library/react'
import { BobigoMascot } from '../BobigoMascot'

vi.mock('@/i18n/react-i18next-compat', () => ({
  useTranslation: () => ({ t: (key: string) => key }),
}))

beforeEach(() => {
  vi.useFakeTimers()
})
afterEach(() => {
  vi.useRealTimers()
})

describe('BobigoMascot', () => {
  it('is decoration unless interactive', () => {
    const { container } = render(<BobigoMascot mood="thinking" />)
    expect(screen.queryByRole('button')).toBeNull()
    expect(container.firstChild).toHaveAttribute('aria-hidden', 'true')
    expect(container.firstChild).toHaveAttribute('data-state', 'thinking')
  })

  it('answers a poke, then goes quiet', () => {
    vi.setSystemTime(new Date(2026, 0, 5, 9, 0))
    render(<BobigoMascot interactive />)
    fireEvent.click(screen.getByRole('button', { name: 'Bobigo' }))
    expect(screen.getByRole('status')).toHaveTextContent('bobigo:mascot.morning')
    act(() => {
      vi.advanceTimersByTime(2900)
    })
    expect(screen.queryByRole('status')).toBeNull()
  })

  it('dozes off when nobody is there and wakes on activity', () => {
    render(<BobigoMascot interactive />)
    const robot = screen.getByRole('button')
    act(() => {
      vi.advanceTimersByTime(110_000)
    })
    expect(robot).toHaveAttribute('data-state', 'asleep')
    act(() => {
      fireEvent.keyDown(window, { key: 'a' })
    })
    expect(robot).toHaveAttribute('data-state', 'idle')
  })

  it('leaves no timers behind', () => {
    const { unmount } = render(<BobigoMascot interactive />)
    fireEvent.click(screen.getByRole('button'))
    unmount()
    expect(vi.getTimerCount()).toBe(0)
  })
})
