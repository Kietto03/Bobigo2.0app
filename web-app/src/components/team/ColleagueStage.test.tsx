import { render, screen } from '@testing-library/react'
import { beforeEach, expect, it } from 'vitest'
import { usePrompt } from '@/hooks/usePrompt'
import { COLLEAGUES, colleagueFromPreset } from '@/lib/team'
import { ColleagueStage } from './ColleagueStage'

const legal = colleagueFromPreset(COLLEAGUES.find((p) => p.id === 'legal')!, 'vi')
beforeEach(() => usePrompt.setState({ prompt: '' }))

it('follows the reply from thinking to done', () => {
  const { rerender } = render(<ColleagueStage assistant={legal} status="submitted" hasText={false} />)
  const now = () => screen.getByRole('status').textContent
  const thinking = now()
  rerender(<ColleagueStage assistant={legal} status="streaming" hasText />)
  const answering = now()
  rerender(<ColleagueStage assistant={legal} status="ready" hasText />)
  expect(new Set([thinking, answering, now()]).size).toBe(3)
})

it('stays out of chats without a colleague', () => {
  const { container } = render(
    <ColleagueStage assistant={{ ...legal, id: 'jan' }} status="ready" hasText={false} />
  )
  expect(container).toBeEmptyDOMElement()
})
