import type { ReactNode } from 'react'

/**
 * P90-1B · Orb Experience, ported from the approved prototype (e8c771b, prototipo/orbe.tsx).
 *
 * In PROYECTOS the reading card only leads somewhere (it writes nothing), so its main action is a LINK
 * shaped as an orb, not a button: keyboard, focus ring and screen readers see an ordinary link.
 * Rest: a slow luminous breathing. Press: an immediate compression. Reduced movement: still.
 * The prototype's proximity effect and ring of light (which needed a button and its own state) are
 * not ported: they were tied to the sprint scenes, which stay out of P90-1B.
 */

export function OrbLink({ href, children, testId, size = 64 }: { href: string; children: ReactNode; testId?: string; size?: number }) {
  return (
    <a href={href} data-testid={testId} className="hit orbe">
      {children}
      <span className="orbe-cuerpo" style={{ width: size, height: size }} aria-hidden>
        <span className="orbe-halo" />
        <span className="orbe-esfera pl-orb">
          <svg viewBox="0 0 16 16" className="size-5">
            <path d="M6 3.5 10.5 8 6 12.5" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
        </span>
      </span>
    </a>
  )
}

/** Tasks of an area by the way the map draws them: closed (ink), needing you (amber), the rest open. */
export interface RingCounts {
  cerradas: number
  tuyas: number
  abiertas: number
}

/** Progress around a pearl: closed tasks (ink) and those waiting for a decision of yours (amber). Never «achieved». */
export function Ring({ counts, size }: { counts: RingCounts; size: number }) {
  const total = counts.cerradas + counts.tuyas + counts.abiertas || 1
  const r = size / 2 - 2
  const c = 2 * Math.PI * r
  const done = (counts.cerradas / total) * c
  const mine = (counts.tuyas / total) * c
  return (
    <svg aria-hidden width={size} height={size} className="pointer-events-none absolute -inset-[3px] -rotate-90" style={{ width: size, height: size }}>
      <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke="rgba(91,97,120,.16)" strokeWidth={2} />
      {done > 0 && <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke="#3e4560" strokeWidth={2} strokeDasharray={`${done} ${c}`} strokeLinecap="round" />}
      {mine > 0 && <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke="#c28a2c" strokeWidth={2} strokeDasharray={`${mine} ${c}`} strokeDashoffset={-done} strokeLinecap="round" />}
    </svg>
  )
}

/** A pearl node of the map: one area, with its ring and a number inside (its open tasks). */
export function Pearl({ size = 52, on, counts, children, nodeRef }: { size?: number; on?: boolean; counts?: RingCounts; children?: ReactNode; nodeRef?: (el: HTMLElement | null) => void }) {
  return (
    <span ref={nodeRef} className="pl-node relative inline-grid shrink-0 place-items-center text-[#2c3350]" data-on={on ? 'true' : 'false'} style={{ width: size, height: size }}>
      {counts && <Ring counts={counts} size={size + 6} />}
      {children}
    </span>
  )
}

/** The project's central orb on its map, with its two rings of light. */
export function HeroOrb({ size = 112, children, nodeRef, testId }: { size?: number; children?: ReactNode; nodeRef?: (el: HTMLElement | null) => void; testId?: string }) {
  return (
    <span className="pl-hero" aria-hidden data-testid={testId}>
      <span className="pl-halo" data-i="1" />
      <span className="pl-halo" data-i="2" />
      <span ref={nodeRef} className="pl-orb pl-orb-hero grid place-items-center text-[#4b5270]" style={{ width: size, height: size }}>
        {children}
      </span>
    </span>
  )
}

/** The project's own mark inside its orb: a neutral target, the same for every project (no invented illustration). */
export function ProjectMark({ className = 'size-9' }: { className?: string }) {
  return (
    <svg aria-hidden viewBox="0 0 24 24" className={className}>
      <path d="M12 20a8 8 0 1 0 0-16 8 8 0 0 0 0 16Zm0-4a4 4 0 1 0 0-8 4 4 0 0 0 0 8Zm0-3.5a.5.5 0 1 0 0-1 .5.5 0 0 0 0 1Z" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  )
}
