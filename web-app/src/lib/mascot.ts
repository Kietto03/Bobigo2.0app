/** Behaviour of the Bobigo robot, kept free of React so it can be tested. */

/** Head directions, in sprite order (3x3 sheet, row by row). */
export const DIRECTIONS = [
  'up-left', 'up', 'up-right',
  'left', 'center', 'right',
  'down-left', 'down', 'down-right',
] as const
export type Direction = (typeof DIRECTIONS)[number]

/** Reactions, in sprite order. */
export const REACTIONS = [
  'blink', 'heart', 'sparkle',
  'surprised', 'wink', 'bashful',
  'sleepy', 'dizzy', 'delighted',
] as const
export type Reaction = (typeof REACTIONS)[number]

/** `background-position` of cell `index` in a 3x3 sheet shown at 300%. */
export const cellPosition = (index: number): string =>
  `${(index % 3) * 50}% ${Math.floor(index / 3) * 50}%`

const SECTORS: Direction[] = [
  'right', 'down-right', 'down', 'down-left', 'left', 'up-left', 'up', 'up-right',
]

/** The head direction that looks at a point (dx, dy) away from the face. */
export function directionFor(dx: number, dy: number, size: number): Direction {
  if (Math.hypot(dx, dy) < size * 0.35) return 'center'
  const sector = Math.round(Math.atan2(dy, dx) / (Math.PI / 4))
  return SECTORS[(sector + 8) % 8]
}

/** Circling the pointer: watched after 3/4 turn, dizzy after 2.5 turns. */
export const ORBIT = { watchTurns: 0.75, dizzyTurns: 2.5, gapMs: 500, idleMs: 1400 }

export interface OrbitState {
  sum: number
  last: number | null
  lastAt: number
}

/**
 * Adds the pointer's new angle (radians) and returns the turns made so far.
 * Back-and-forth wiggles cancel out; a pause longer than `gapMs` starts over.
 */
export function orbitStep(state: OrbitState, angle: number, now: number): number {
  if (state.last !== null && now - state.lastAt <= ORBIT.gapMs) {
    let delta = angle - state.last
    if (delta > Math.PI) delta -= 2 * Math.PI
    if (delta < -Math.PI) delta += 2 * Math.PI
    state.sum += delta
  } else {
    state.sum = 0
  }
  state.last = angle
  state.lastAt = now
  return Math.abs(state.sum) / (2 * Math.PI)
}

export type TimeSlot = 'morning' | 'lunch' | 'afternoon' | 'evening' | 'late'

export function timeSlot(hour: number): TimeSlot {
  if (hour >= 5 && hour < 11) return 'morning'
  if (hour >= 11 && hour < 13) return 'lunch'
  if (hour >= 13 && hour < 18) return 'afternoon'
  if (hour >= 18 && hour < 22) return 'evening'
  return 'late'
}
