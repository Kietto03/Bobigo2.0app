import { describe, expect, it } from 'vitest'
import {
  DIRECTIONS,
  REACTIONS,
  cellPosition,
  directionFor,
  orbitStep,
  timeSlot,
  type OrbitState,
} from '../mascot'

describe('mascot', () => {
  it('maps sprite cells to background positions', () => {
    expect(cellPosition(DIRECTIONS.indexOf('up-left'))).toBe('0% 0%')
    expect(cellPosition(DIRECTIONS.indexOf('center'))).toBe('50% 50%')
    expect(cellPosition(REACTIONS.indexOf('delighted'))).toBe('100% 100%')
  })

  it('looks toward a point, and straight ahead when it is on the face', () => {
    expect(directionFor(100, 0, 100)).toBe('right')
    expect(directionFor(-100, 0, 100)).toBe('left')
    expect(directionFor(0, -100, 100)).toBe('up')
    expect(directionFor(100, 100, 100)).toBe('down-right')
    expect(directionFor(5, 5, 100)).toBe('center')
  })

  it('counts turns around it but not wiggles or paused circles', () => {
    const circle: OrbitState = { sum: 0, last: null, lastAt: 0 }
    let turns = 0
    for (let i = 0; i <= 16; i++) turns = orbitStep(circle, (i * Math.PI) / 8, i * 50)
    expect(turns).toBeCloseTo(1)
    expect(orbitStep(circle, 0, 5000)).toBe(0)

    const wiggle: OrbitState = { sum: 0, last: null, lastAt: 0 }
    for (let i = 0; i <= 20; i++) turns = orbitStep(wiggle, i % 2 ? 0.4 : 0, i * 50)
    expect(turns).toBeLessThan(0.1)
  })

  it('knows the time of day', () => {
    expect([6, 11, 15, 20, 2].map(timeSlot)).toEqual([
      'morning', 'lunch', 'afternoon', 'evening', 'late',
    ])
  })
})
