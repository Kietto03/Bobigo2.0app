import { useCallback, useEffect, useRef, useState, type CSSProperties } from 'react'
import { useTranslation } from '@/i18n/react-i18next-compat'
import type { MascotPerson } from '@/lib/team'
import { cn } from '@/lib/utils'
import {
  DIRECTIONS,
  ORBIT,
  REACTIONS,
  cellPosition,
  directionFor,
  orbitStep,
  timeSlot,
  type Direction,
  type OrbitState,
  type Reaction,
} from '@/lib/mascot'

const SHEETS = '/images/mascots/'
const GLANCES: Direction[] = ['left', 'right', 'left', 'right', 'up-left', 'up-right', 'down', 'up']
const SLEEP_AFTER_MS = 90_000
const POKE_LINES = 5

const random = (min: number, max: number) => min + Math.random() * (max - min)
const pick = <T,>(list: readonly T[]): T => list[Math.floor(Math.random() * list.length)]
const prefersReducedMotion = () =>
  window.matchMedia?.('(prefers-reduced-motion: reduce)')?.matches ?? false

type Mood = 'idle' | 'thinking' | 'talking'
type State = Mood | 'asleep' | 'dizzy'

interface BobigoMascotProps {
  /** Side of the square, in px. */
  size?: number
  /** One of the colleagues; the Bobigo robot when omitted. */
  person?: MascotPerson
  /** `thinking` / `talking` while the model works; otherwise it idles on its own. */
  mood?: Mood
  /** Keeps looking this way, e.g. at whoever is speaking. */
  gaze?: Direction
  /** Reacts to a click and to the pointer circling it. */
  interactive?: boolean
  className?: string
}

/**
 * The Bobigo robot, or a colleague. It breathes, blinks and glances around, dozes off when
 * nobody is there, looks up while the model works, and answers a poke.
 */
export function BobigoMascot({
  size = 48,
  person,
  mood = 'idle',
  gaze,
  interactive = false,
  className,
}: BobigoMascotProps) {
  const { t } = useTranslation()
  const [direction, setDirection] = useState<Direction>('center')
  const [reaction, setReaction] = useState<Reaction | null>(null)
  const [state, setState] = useState<State>(mood)
  const [line, setLine] = useState<string | null>(null)
  const root = useRef<HTMLElement | null>(null)
  const timers = useRef(new Set<ReturnType<typeof setTimeout>>())
  const lastActivity = useRef(Date.now())
  const pokes = useRef({ count: 0, at: 0 })
  const tick = useRef<() => void>(() => {})

  const later = useCallback((ms: number, run: () => void) => {
    const id = setTimeout(() => {
      timers.current.delete(id)
      run()
    }, ms)
    timers.current.add(id)
  }, [])

  const clearTimers = useCallback(() => {
    timers.current.forEach(clearTimeout)
    timers.current.clear()
  }, [])

  const flash = useCallback(
    (name: Reaction, ms: number) => {
      setReaction(name)
      later(ms, () => setReaction(null))
    },
    [later]
  )

  // One idle beat, which schedules the next.
  useEffect(() => {
    const next = (ms: number) => later(ms, () => tick.current())
    let up: Direction = 'up-left'
    tick.current = () => {
      if (document.hidden) return next(2000)
      if (mood === 'thinking') {
        setReaction(null)
        up = up === 'up-left' ? 'up-right' : 'up-left'
        setDirection(up)
        return next(random(900, 1400))
      }
      const still = prefersReducedMotion()
      if (gaze || mood === 'talking') {
        setDirection(gaze ?? 'center')
        flash('blink', 130)
        return next(random(2200, 4600))
      }
      if (!still && Date.now() - lastActivity.current > SLEEP_AFTER_MS) {
        setDirection('center')
        setReaction('sleepy')
        setState('asleep')
        return // the next activity wakes it
      }
      if (still || Math.random() < 0.5) {
        setDirection('center')
        flash('blink', 130)
        return next(random(2200, 4600))
      }
      if (Math.random() < 0.8) {
        setDirection(pick(GLANCES))
        const hold = random(900, 1800)
        later(hold, () => setDirection('center'))
        return next(hold + random(1400, 3000))
      }
      setDirection('center')
      flash(pick(['wink', 'bashful', 'sparkle', 'delighted'] as const), 900)
      return next(random(3000, 5000))
    }
    setState(mood)
    setReaction(null)
    setDirection(gaze ?? 'center')
    next(mood === 'thinking' ? 0 : random(600, 2200))
    return clearTimers
  }, [mood, gaze, later, flash, clearTimers])

  // Activity keeps it awake; circling the pointer makes it look, then dizzy.
  useEffect(() => {
    if (!interactive || mood !== 'idle') return
    const orbit: OrbitState = { sum: 0, last: null, lastAt: 0 }
    let watching = false
    let dizzy = false
    let stopWatching: ReturnType<typeof setTimeout> | undefined
    const rest = () => {
      watching = false
      orbit.sum = 0
      setDirection('center')
      later(1200, () => tick.current())
    }
    const onActivity = () => {
      const wasAsleep = Date.now() - lastActivity.current > SLEEP_AFTER_MS
      lastActivity.current = Date.now()
      if (!wasAsleep) return
      clearTimers()
      setState('idle')
      flash('surprised', 420)
      later(1600, () => tick.current())
    }
    const onMove = (event: PointerEvent) => {
      onActivity()
      const box = root.current?.getBoundingClientRect()
      if (!box || dizzy) return
      const dx = event.clientX - (box.left + box.width / 2)
      const dy = event.clientY - (box.top + box.height * 0.42)
      if (Math.hypot(dx, dy) > Math.min(360, box.width * 3)) {
        orbit.last = null
        return
      }
      const turns = orbitStep(orbit, Math.atan2(dy, dx), performance.now())
      if (turns >= ORBIT.dizzyTurns) {
        dizzy = true
        watching = false
        clearTimeout(stopWatching)
        clearTimers()
        setDirection('center')
        setReaction('dizzy')
        setState('dizzy')
        later(2300, () => {
          dizzy = false
          orbit.sum = 0
          setState('idle')
          flash('surprised', 420)
          later(1600, () => tick.current())
        })
        return
      }
      if (!watching && turns >= ORBIT.watchTurns) {
        watching = true
        clearTimers()
        setReaction(null)
      }
      if (watching) {
        setDirection(directionFor(dx, dy, box.width))
        clearTimeout(stopWatching)
        stopWatching = setTimeout(rest, ORBIT.idleMs)
      }
    }
    window.addEventListener('pointermove', onMove, { passive: true })
    window.addEventListener('keydown', onActivity)
    return () => {
      clearTimeout(stopWatching)
      window.removeEventListener('pointermove', onMove)
      window.removeEventListener('keydown', onActivity)
    }
  }, [interactive, mood, later, flash, clearTimers])

  const poke = () => {
    const now = Date.now()
    lastActivity.current = now
    clearTimers()
    setState(mood)
    setDirection('center')
    const { count, at } = pokes.current
    pokes.current = { count: now - at < 1600 ? count + 1 : 1, at: now }
    const nth = pokes.current.count
    if (nth >= 4) {
      pokes.current.count = 0
      flash('dizzy', 1100)
    } else {
      flash((['heart', 'sparkle', 'delighted'] as const)[nth - 1], 900)
    }
    // The first poke gets a line for the time of day, the next ones banter.
    setLine(
      nth === 1
        ? t(`bobigo:mascot.${timeSlot(new Date().getHours())}`)
        : t(`bobigo:mascot.poke${1 + Math.floor(Math.random() * POKE_LINES)}`)
    )
    later(2800, () => setLine(null))
    later(3000, () => tick.current())
    const el = root.current
    if (el) {
      el.classList.remove('is-squash')
      void el.offsetWidth // restart the keyframes
      el.classList.add('is-squash')
    }
  }

  const sheet = SHEETS + (person ? `people/${person}` : 'bobigo')
  const frames = (
    <>
      <span className="bobigo-mascot-shadow" />
      <span className="bobigo-mascot-body">
        <span
          className={cn('bobigo-mascot-frame', !reaction && 'is-shown')}
          style={{
            backgroundImage: `url(${sheet}-directions.webp)`,
            backgroundPosition: cellPosition(DIRECTIONS.indexOf(direction)),
          }}
        />
        <span
          className={cn('bobigo-mascot-frame', reaction && 'is-shown')}
          style={{
            backgroundImage: `url(${sheet}-reactions.webp)`,
            backgroundPosition: cellPosition(REACTIONS.indexOf(reaction ?? 'blink')),
          }}
        />
      </span>
    </>
  )
  const style = { '--mascot-size': `${size}px` } as CSSProperties

  if (!interactive) {
    return (
      <span
        aria-hidden="true"
        className={cn('bobigo-mascot', className)}
        data-state={state}
        style={style}
      >
        {frames}
      </span>
    )
  }
  return (
    <button
      type="button"
      ref={(el) => {
        root.current = el
      }}
      aria-label="Bobigo"
      className={cn('bobigo-mascot', className)}
      data-state={state}
      style={style}
      onClick={poke}
    >
      {frames}
      {line && (
        <span role="status" className="bobigo-say">
          {line}
        </span>
      )}
    </button>
  )
}
