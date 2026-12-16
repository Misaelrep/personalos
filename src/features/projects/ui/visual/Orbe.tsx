import { useEffect, useRef, type ReactNode, type RefObject } from 'react'
import { useStill } from './Aparicion'

/**
 * P90-1B · Orb Experience, ported from the approved prototype (e8c771b, prototipo/orbe.tsx).
 *
 * In PROYECTOS the reading card only leads somewhere (it writes nothing), so its main action is a LINK
 * shaped as an orb, not a button: keyboard, focus ring and screen readers see an ordinary link.
 * Rest: a slow luminous breathing. Press: an immediate compression. Reduced movement: still.
 * The sprint scenes add the prototype's proximity effect and ring of light (OrbButton, OrbNav below).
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

// ── The sprint's orbs (prototype orbe.tsx: Orb, StarOrb, PillarNode) ─────────────────────────────

const finePointer = () => {
  try {
    return window.matchMedia('(hover: hover) and (pointer: fine)').matches
  } catch {
    return false
  }
}

/** The ring of light, outside React so it survives the scene that launched it. Never with reduced movement. */
function wave(from: HTMLElement) {
  const r = from.getBoundingClientRect()
  const d = document.createElement('span')
  d.className = 'orbe-onda'
  d.setAttribute('aria-hidden', 'true')
  d.style.left = `${r.left + r.width / 2}px`
  d.style.top = `${r.top + r.height / 2}px`
  d.style.width = d.style.height = `${r.width}px`
  ;(document.querySelector('.proyectos-platino') ?? document.body).appendChild(d)
  const done = () => d.remove()
  d.addEventListener('animationend', done)
  setTimeout(done, 1400)
}

/** Proximity, only with a real hovering pointer (mouse, trackpad): --near goes from 0 (far) to 1 (on the orb). */
function useNear(still: boolean) {
  const body = useRef<HTMLSpanElement>(null)
  useEffect(() => {
    const el = body.current
    if (!el || still || !finePointer()) return
    let raf = 0
    const on = (e: PointerEvent) => {
      if (e.pointerType !== 'mouse' && e.pointerType !== 'pen') return
      cancelAnimationFrame(raf)
      raf = requestAnimationFrame(() => {
        const r = el.getBoundingClientRect()
        const dist = Math.hypot(e.clientX - (r.left + r.width / 2), e.clientY - (r.top + r.height / 2))
        el.style.setProperty('--near', Math.max(0, Math.min(1, 1 - (dist - r.width / 2) / 170)).toFixed(3))
      })
    }
    const leave = () => el.style.setProperty('--near', '0')
    window.addEventListener('pointermove', on, { passive: true })
    document.addEventListener('pointerleave', leave)
    return () => {
      window.removeEventListener('pointermove', on)
      document.removeEventListener('pointerleave', leave)
      cancelAnimationFrame(raf)
    }
  }, [still])
  return body
}

function OrbBody({ size, bodyRef, children }: { size: number; bodyRef: RefObject<HTMLSpanElement | null>; children?: ReactNode }) {
  return (
    <span ref={bodyRef} className="orbe-cuerpo" style={{ width: size, height: size }} aria-hidden>
      <span className="orbe-halo" />
      <span className="orbe-esfera pl-orb">
        {children ?? (
          <svg viewBox="0 0 16 16" className="size-5">
            <path d="M6 3.5 10.5 8 6 12.5" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
        )}
      </span>
    </span>
  )
}

/**
 * Orb Experience · the main forward action of a scene, as a button (the demonstration's sprint design).
 * Rest: breathing. Proximity: only with a hovering pointer, up to 12 %. Press: an immediate compression.
 * Confirmation: a ring of light leaves the orb while the next scene comes in; the action runs on the same tap.
 * The whole block is one button: Tab, a visible focus ring, Enter or Space. Reduced movement: still, no ring.
 */
export function OrbButton({ label, hint, onPress, testId, size = 88, children }: { label: ReactNode; hint?: ReactNode; onPress: () => void; testId?: string; size?: number; children?: ReactNode }) {
  const still = useStill()
  const body = useNear(still)
  const press = (on: boolean) => body.current?.setAttribute('data-pressed', on ? 'true' : 'false')
  return (
    <button
      type="button"
      className="orbe orbe-col"
      data-testid={testId}
      data-quieto={still ? 'true' : 'false'}
      onPointerDown={() => press(true)}
      onPointerUp={() => press(false)}
      onPointerCancel={() => press(false)}
      onPointerLeave={() => press(false)}
      onClick={() => {
        if (!still && body.current) wave(body.current)
        onPress()
      }}
    >
      <OrbBody size={size} bodyRef={body}>
        {children}
      </OrbBody>
      <span className="orbe-texto">{label}</span>
      {hint && <span className="orbe-pista">{hint}</span>}
    </button>
  )
}

/** The same orb as a link, for the app's read-only scenes: it only leads to the next scene. */
export function OrbNav({ href, label, hint, testId, size = 88 }: { href: string; label: ReactNode; hint?: ReactNode; testId?: string; size?: number }) {
  const still = useStill()
  const body = useNear(still)
  return (
    <a href={href} className="hit orbe orbe-col" data-testid={testId} data-quieto={still ? 'true' : 'false'}>
      <OrbBody size={size} bodyRef={body} />
      <span className="orbe-texto">{label}</span>
      {hint && <span className="orbe-pista">{hint}</span>}
    </a>
  )
}

/**
 * The north star as an orb: a seed (Descubrir), then grown (Estrella polar), then the source of the paths.
 * The prototype moved it between scenes with framer-motion's layoutId; here each scene brings it in with a
 * soft scale (CSS), the fallback the Orb Experience report proposed for Safari.
 */
export function StarOrb({ size, seed, halo }: { size: number; seed?: boolean; halo?: boolean }) {
  return (
    <span className="pl-hero relative inline-grid shrink-0" style={{ width: size, height: size }} aria-hidden data-testid="star-orb" data-seed={seed ? 'true' : 'false'}>
      {halo && (
        <>
          <span className="pl-halo" data-i="1" />
          <span className="pl-halo" data-i="2" />
        </>
      )}
      <span className="pl-orb pl-orb-hero grid size-full place-items-center">
        <svg viewBox="0 0 24 24" className={`transition-opacity duration-500 ${seed ? 'opacity-0' : 'opacity-100'}`} style={{ width: size * 0.36, height: size * 0.36 }}>
          <path d="M12 2.8l2.4 6.3 6.8.4-5.3 4.3 1.8 6.6L12 16.7l-5.7 3.7 1.8-6.6-5.3-4.3 6.8-.4z" fill="rgba(255,255,255,0.92)" stroke="#5d5893" strokeWidth="1.1" strokeLinejoin="round" />
        </svg>
      </span>
    </span>
  )
}

/** A pillar as a small metal node with its number. */
export function PillarNode({ i, size = 40, on, label }: { i: number; size?: number; on?: boolean; label?: string }) {
  return (
    <span className="pl-node grid shrink-0 place-items-center text-[16px] font-semibold text-[#2c3350]" data-on={on ? 'true' : 'false'} style={{ width: size, height: size }} aria-hidden>
      {label ?? i + 1}
    </span>
  )
}
