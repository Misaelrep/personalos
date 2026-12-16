import { createContext, useContext, useEffect, useState, type CSSProperties, type ReactNode } from 'react'
import { useMotion } from '../../../../motion/MotionLevel'

/**
 * P90-1B · Sequential appearance, ported from the approved prototype (e8c771b, prototipo/aparicion.tsx).
 * Information comes in the order it has to be understood, with a small rise, 0,14 s apart.
 *
 * Rules (unchanged from the prototype):
 *  - Never obligatory: everything can be touched from the first moment, and touching the screen
 *    during a sequence shows everything at once.
 *  - Not repeated: a screen already revealed in this visit appears directly (memory only, nothing stored).
 *  - Reduced movement (the system setting or ELYUM's own level): everything is there from the start.
 *  - Presentation only: nothing here reads or writes states, dependencies or decisions.
 */

/** Seconds between related elements. */
export const GAP = 0.14

/** Screens already revealed in this visit. In memory only: reloading starts over. */
const revealed = new Set<string>()

/** Whether movement is reduced: ELYUM's level (inside the app) or the system setting (anywhere, also the demo). */
export function useStill(): boolean {
  const { level } = useMotion()
  if (level === 'reducido') return true
  try {
    return typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches
  } catch {
    return false
  }
}

interface Seq {
  running: boolean
}
const SeqContext = createContext<Seq>({ running: false })

/** Wraps one screen. `length`: seconds until everything has appeared. */
export function Sequence({ id, length, children, className = '', testId }: { id: string; length: number; children: ReactNode; className?: string; testId?: string }) {
  const still = useStill()
  // On the server (unit tests render to a string) nothing plays.
  const [running, setRunning] = useState(() => typeof window !== 'undefined' && !still && !revealed.has(id))
  useEffect(() => {
    revealed.add(id)
    if (!running) return
    const t = setTimeout(() => setRunning(false), length * 1000 + 450)
    return () => clearTimeout(t)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])
  useEffect(() => {
    if (still) setRunning(false)
  }, [still])
  return (
    <SeqContext.Provider value={{ running }}>
      <div className={className} data-sequence={running ? 'running' : 'done'} data-testid={testId} onPointerDownCapture={running ? () => setRunning(false) : undefined}>
        {children}
      </div>
    </SeqContext.Provider>
  )
}

/** Props for an element that appears at `at` seconds into the sequence. */
export function useReveal() {
  const { running } = useContext(SeqContext)
  return (at: number, className = ''): { className: string; style?: CSSProperties } =>
    running ? { className: `${className} pl-in`.trim(), style: { animationDelay: `${Math.round(at * 1000)}ms` } } : { className }
}

/** The same, as a wrapper. */
export function Step({ at, children, className = '', testId }: { at: number; children: ReactNode; className?: string; testId?: string }) {
  const reveal = useReveal()
  return (
    <div {...reveal(at, className)} data-testid={testId}>
      {children}
    </div>
  )
}

/** Whether the surrounding sequence is still playing (for lines that draw themselves while it runs). */
export const useRunning = () => useContext(SeqContext).running
