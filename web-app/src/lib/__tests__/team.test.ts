import { existsSync } from 'node:fs'
import { resolve } from 'node:path'
import { describe, expect, it } from 'vitest'
import {
  COLLEAGUES,
  DEPARTMENTS,
  MASCOT_PEOPLE,
  colleagueFromPreset,
  localizeColleague,
  localizeSquad,
  mascotImage,
  presetOf,
  presetSquads,
  seating,
  squadBriefs,
} from '../team'

const PUBLIC = resolve(__dirname, '../../../public')

describe('team presets', () => {
  it('describes every colleague completely in both languages', () => {
    expect(COLLEAGUES).toHaveLength(12)
    for (const p of COLLEAGUES) {
      expect(DEPARTMENTS).toContain(p.dept)
      expect(MASCOT_PEOPLE).toContain(p.mascot)
      for (const text of [p.vi, p.en]) {
        for (const value of Object.values(text)) expect(value.length).toBeGreaterThan(0)
        expect(text.starters).toHaveLength(6)
      }
    }
  })

  it('ships the pictures of every character', () => {
    for (const p of MASCOT_PEOPLE) {
      const still = mascotImage(p)
      for (const file of [still, still.replace('.webp', '-directions.webp'), still.replace('.webp', '-reactions.webp')])
        expect(existsSync(PUBLIC + file), file).toBe(true)
    }
  })

  it('builds squads only from colleagues that exist', () => {
    for (const squad of presetSquads('vi')) {
      for (const id of [squad.leadId, ...squad.memberIds]) expect(presetOf(id)).toBeDefined()
      expect(squad.memberIds).not.toContain(squad.leadId)
      expect(squadBriefs(squad, 'vi')).toHaveLength(3)
    }
  })
})

describe('language switch', () => {
  const hr = COLLEAGUES.find((p) => p.id === 'hr')!

  it('translates a colleague and back without loss', () => {
    const vi = colleagueFromPreset(hr, 'vi')
    const en = localizeColleague(vi, 'en')!
    expect(en.name).toBe(hr.en.name)
    expect(en.instructions).toContain(hr.en.instructions)
    expect(localizeColleague(en, 'vi')).toEqual(vi)
    expect(localizeColleague(vi, 'vi')).toBeNull()
  })

  it('keeps what the user edited', () => {
    const mine = { ...colleagueFromPreset(hr, 'vi'), name: 'Chị Lan', instructions: 'Riêng' }
    const next = localizeColleague(mine, 'en')!
    expect(next).toMatchObject({ name: 'Chị Lan', instructions: 'Riêng', description: hr.en.tagline })
  })

  it('leaves assistants and squads that are not presets alone', () => {
    expect(localizeColleague({ ...colleagueFromPreset(hr, 'vi'), id: 'x' }, 'en')).toBeNull()
    const own = { ...presetSquads('vi')[0], presetId: undefined }
    expect(localizeSquad(own, 'en')).toBe(own)
  })
})

it('seats the lead in the middle', () => {
  const squad = { ...presetSquads('vi')[0], leadId: 'L', memberIds: ['a', 'b', 'c'] }
  expect(seating(squad)).toEqual(['a', 'b', 'L', 'c'])
})
